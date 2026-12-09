-- Matrículas · 0005 · Ligas, Puntos de Liga, progresión, rankings por liga y rachas (SPEC.md §13–§15).
-- Contrarreloj es el único modo que puntúa. Clásico y Combo de vocales quedan como eventos desactivados.
-- La lógica de progresión se calcula en el servidor (Netlify Function, mismo código que el cliente)
-- y se guarda aquí de forma atómica con bloqueo optimista (columna version).

-- ── Ligas ────────────────────────────────────────────────────────────────────
create or replace function public.is_league(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p in ('novato', 'bronce', 'plata', 'oro', 'platino', 'diamante', 'leyenda');
$$;

-- ── Progresión por jugador ───────────────────────────────────────────────────
create table public.player_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  league_points integer not null default 0 constraint player_progress_points_nonneg check (league_points >= 0),
  current_league text not null default 'novato' constraint player_progress_league check (public.is_league(current_league)),
  -- Totales, días jugados, racha, récords y trofeos (formato Progress de src/game/progression.ts).
  data jsonb not null default '{}'::jsonb constraint player_progress_data_object check (jsonb_typeof(data) = 'object'),
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index player_progress_points_idx on public.player_progress (league_points desc, updated_at asc);
create index player_progress_league_idx on public.player_progress (current_league);
create trigger player_progress_updated_at before update on public.player_progress
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_progress (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
create trigger on_profile_created after insert on public.profiles
  for each row execute function public.handle_new_profile();
insert into public.player_progress (user_id) select id from public.profiles on conflict (user_id) do nothing;

-- ── Partidas: liga en la que empezó ──────────────────────────────────────────
alter table public.games add column league text not null default 'novato'
  constraint games_league check (public.is_league(league));

-- ── Rankings: solo Contrarreloj, por liga; diario, semanal y mensual ─────────
delete from public.leaderboard_entries where mode <> 'contrarreloj' or period_type = 'alltime';
alter table public.leaderboard_entries add column league text not null default 'novato'
  constraint leaderboard_league check (public.is_league(league));
alter table public.leaderboard_entries drop constraint leaderboard_unique;
alter table public.leaderboard_entries add constraint leaderboard_unique unique (mode, period_type, period_key, league, user_id);
alter table public.leaderboard_entries drop constraint leaderboard_mode_period;
alter table public.leaderboard_entries add constraint leaderboard_mode_period
  check (mode = 'contrarreloj' and period_type in ('daily', 'weekly', 'monthly'));
drop index if exists public.leaderboard_rank_idx;
create index leaderboard_rank_idx
  on public.leaderboard_entries (mode, period_type, period_key, league, best_score desc, achieved_at asc);

create or replace function public.period_key(p_type public.period_type, p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'daily' then to_char(p_at at time zone 'Europe/Madrid', 'YYYY-MM-DD')
    when 'weekly' then to_char(p_at at time zone 'Europe/Madrid', 'IYYY-"W"IW')
    when 'monthly' then to_char(p_at at time zone 'Europe/Madrid', 'YYYY-MM')
    else 'all'
  end;
$$;

create or replace function public.mode_periods(p_mode public.game_mode)
returns public.period_type[]
language sql
immutable
set search_path = ''
as $$
  select case p_mode
    when 'contrarreloj' then array['daily', 'weekly', 'monthly']::public.period_type[]
    else array[]::public.period_type[]
  end;
$$;

-- ── Trofeos: categoría ───────────────────────────────────────────────────────
alter table public.achievements add column if not exists category text not null default 'habilidad';

-- ── Inicio de partida (con liga) ─────────────────────────────────────────────
drop function if exists public.start_game(uuid, public.game_mode, bigint, jsonb);
create or replace function public.start_game(
  p_user uuid,
  p_mode public.game_mode,
  p_seed bigint,
  p_plates jsonb,
  p_league text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;
  if not public.is_league(p_league) then
    raise exception 'invalid_league' using errcode = '22023';
  end if;
  if (select count(*) from public.games where user_id = p_user and started_at > now() - interval '1 minute') >= 8
     or (select count(*) from public.games where user_id = p_user and started_at > now() - interval '1 hour') >= 200 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  update public.games set status = 'expired'
  where user_id = p_user and status = 'active' and started_at < now() - interval '24 hours';
  insert into public.games (user_id, mode, seed, plates, league)
  values (p_user, p_mode, p_seed, p_plates, p_league)
  returning id into v_id;
  return v_id;
end;
$$;

-- ── Lectura de progreso ──────────────────────────────────────────────────────
-- Servidor (service_role): progreso + versión para el bloqueo optimista.
create or replace function public.get_progress(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object('data', pp.data, 'league_points', pp.league_points, 'version', pp.version, 'current_league', pp.current_league)
       from public.player_progress pp where pp.user_id = p_user),
    jsonb_build_object('data', '{}'::jsonb, 'league_points', 0, 'version', 0, 'current_league', 'novato')
  );
$$;

-- Cliente: su propio progreso (los Puntos de Liga salen de la columna, no del JSON).
create or replace function public.get_my_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select pp.data || jsonb_build_object('leaguePoints', pp.league_points)
       from public.player_progress pp where pp.user_id = (select auth.uid())),
    jsonb_build_object('leaguePoints', 0)
  );
$$;

-- ── Cierre de partida: progreso, rankings y trofeos en UNA transacción ───────
create or replace function public.get_game_for_submit(p_game_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'user_id', g.user_id, 'mode', g.mode, 'status', g.status,
    'plates', g.plates, 'started_at', g.started_at, 'league', g.league,
    'server_now', now(),
    'rare_config', coalesce((select jsonb_object_agg(r.consonant, r.bonus) from public.rare_consonant_config r where r.bonus > 0), '{}'::jsonb),
    'recent_submits', (select count(*) from public.games x where x.user_id = g.user_id and x.submitted_at > now() - interval '1 minute')
  )
  from public.games g
  where g.id = p_game_id;
$$;

drop function if exists public.finalize_game(uuid, uuid, jsonb);
create or replace function public.finalize_game(
  p_game_id uuid,
  p_user uuid,
  p_result jsonb,
  p_progress jsonb default null,
  p_expected_version integer default null,
  p_achievements jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.games%rowtype;
  pp public.player_progress%rowtype;
  v_score integer := coalesce((p_result ->> 'score')::int, 0);
  v_points integer;
  v_league_after text := coalesce(p_result ->> 'league_after', 'novato');
  v_period public.period_type;
  v_key text;
  v_daily_pos bigint;
  v_alltime_pos bigint;
begin
  select * into g from public.games where id = p_game_id for update;
  if not found then raise exception 'game_not_found' using errcode = 'P0002'; end if;
  if g.user_id <> p_user then raise exception 'forbidden' using errcode = '42501'; end if;
  if g.status <> 'active' then raise exception 'already_submitted' using errcode = 'P0003'; end if;

  if p_result ->> 'status' = 'rejected' then
    update public.games
      set status = 'rejected', rejection_reason = coalesce(p_result ->> 'reason', 'desconocido'), submitted_at = now(),
          client_elapsed_ms = (p_result ->> 'client_elapsed_ms')::int, server_elapsed_ms = (p_result ->> 'server_elapsed_ms')::int
      where id = p_game_id;
    return jsonb_build_object('status', 'rejected', 'reason', p_result ->> 'reason');
  end if;

  -- Bloqueo optimista del progreso: si otra partida se guardó a la vez, la función reintenta.
  insert into public.player_progress (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into pp from public.player_progress where user_id = p_user for update;
  if p_expected_version is distinct from pp.version then
    raise exception 'progress_conflict' using errcode = 'P0004';
  end if;
  v_points := coalesce((p_progress ->> 'leaguePoints')::int, pp.league_points);
  if v_points < pp.league_points then
    raise exception 'points_decrease' using errcode = '22023'; -- los Puntos de Liga nunca bajan
  end if;
  if not public.is_league(v_league_after) then
    raise exception 'invalid_league' using errcode = '22023';
  end if;

  insert into public.game_rounds (
    game_id, round_index, pattern, challenge, outcome, word, points, vowel_points,
    length_bonus, rare_bonus, combo_bonus, challenge_bonus, failed_attempts, at_ms
  )
  select p_game_id, r.round_index, r.pattern, r.challenge, r.outcome, r.word, r.points, r.vowel_points,
         r.length_bonus, r.rare_bonus, r.combo_bonus, r.challenge_bonus, r.failed_attempts, r.at_ms
  from jsonb_to_recordset(coalesce(p_result -> 'rounds', '[]'::jsonb)) as r(
    round_index smallint, pattern text, challenge text, outcome public.round_outcome, word text,
    points smallint, vowel_points smallint, length_bonus smallint, rare_bonus smallint,
    combo_bonus smallint, challenge_bonus smallint, failed_attempts smallint, at_ms integer
  );

  update public.games
    set status = 'finished', submitted_at = now(), score = v_score,
        solved_count = (p_result ->> 'solved')::smallint, passed_count = (p_result ->> 'passed')::smallint,
        best_word = p_result ->> 'best_word', best_combo = (p_result ->> 'best_combo')::smallint,
        client_elapsed_ms = (p_result ->> 'client_elapsed_ms')::int, server_elapsed_ms = (p_result ->> 'server_elapsed_ms')::int
    where id = p_game_id;

  if p_progress is not null then
    update public.player_progress
      set data = p_progress - 'leaguePoints', league_points = v_points, current_league = v_league_after, version = pp.version + 1
      where user_id = p_user;
  end if;

  -- Rankings por liga de INICIO de la partida: solo la mejor partida de cada periodo.
  foreach v_period in array public.mode_periods(g.mode) loop
    v_key := public.period_key(v_period, g.started_at);
    insert into public.leaderboard_entries (user_id, mode, period_type, period_key, league, best_score, game_id, achieved_at)
    values (p_user, g.mode, v_period, v_key, g.league, v_score, p_game_id, now())
    on conflict (mode, period_type, period_key, league, user_id) do update
      set best_score = excluded.best_score, game_id = excluded.game_id, achieved_at = excluded.achieved_at
      where excluded.best_score > public.leaderboard_entries.best_score;
  end loop;

  -- Trofeos (no acumulables: una fila por trofeo con nº de veces). Solo ids del catálogo.
  insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_game_id)
  select p_user, x.id, coalesce(x.first, now()), coalesce(x.last, now()), greatest(coalesce(x.times, 1), 1), p_game_id
  from jsonb_to_recordset(coalesce(p_achievements, '[]'::jsonb)) as x(id text, first timestamptz, last timestamptz, times integer)
  join public.achievements a on a.id = x.id and a.kind = 'progress'
  on conflict (user_id, achievement_id) do update
    set first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at),
        last_unlocked_at = greatest(public.user_achievements.last_unlocked_at, excluded.last_unlocked_at),
        times_won = greatest(public.user_achievements.times_won, excluded.times_won),
        last_game_id = excluded.last_game_id;

  -- Posiciones actuales: diario (solo si sigue en la liga de la partida) e histórico.
  if v_league_after = g.league then
    select 1 + count(*) into v_daily_pos
    from public.leaderboard_entries o
    join public.player_progress op on op.user_id = o.user_id
    join public.leaderboard_entries me
      on me.user_id = p_user and me.mode = 'contrarreloj' and me.period_type = 'daily'
     and me.period_key = public.period_key('daily', g.started_at) and me.league = g.league
    where o.mode = 'contrarreloj' and o.period_type = 'daily' and o.period_key = me.period_key
      and o.league = g.league and op.current_league = g.league
      and (o.best_score > me.best_score or (o.best_score = me.best_score and o.achieved_at < me.achieved_at));
  end if;
  select 1 + count(*) into v_alltime_pos from public.player_progress o
    where o.league_points > v_points or (o.league_points = v_points and o.updated_at < (select updated_at from public.player_progress where user_id = p_user));

  return jsonb_build_object(
    'status', 'finished', 'score', v_score, 'league_points', v_points,
    'ranks', jsonb_build_object('daily', v_daily_pos, 'alltime', v_alltime_pos)
  );
end;
$$;

-- ── Rankings públicos (solo alias, puntuación/puntos, liga, periodo y posición) ──
create or replace function public.get_daily_ranking(p_league text, p_day text default null, p_limit integer default 20)
returns table ("position" bigint, alias text, score integer, league text, period_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by e.best_score desc, e.achieved_at asc),
    p.alias, e.best_score, e.league, e.period_key
  from public.leaderboard_entries e
  join public.profiles p on p.id = e.user_id
  join public.player_progress pp on pp.user_id = e.user_id
  where e.mode = 'contrarreloj' and e.period_type = 'daily'
    and e.period_key = coalesce(p_day, public.period_key('daily', now()))
    and e.league = p_league
    and pp.current_league = p_league -- solo aparece en el diario de su liga ACTUAL
  order by e.best_score desc, e.achieved_at asc
  limit least(greatest(coalesce(p_limit, 20), 1), 1000);
$$;

create or replace function public.get_alltime_ranking(p_limit integer default 20)
returns table ("position" bigint, alias text, league_points integer, league text)
language sql
stable
security definer
set search_path = ''
as $$
  select row_number() over (order by pp.league_points desc, pp.updated_at asc), p.alias, pp.league_points, pp.current_league
  from public.player_progress pp
  join public.profiles p on p.id = pp.user_id
  where pp.league_points > 0
  order by pp.league_points desc, pp.updated_at asc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

create or replace function public.get_my_ranks()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select pp.* from public.player_progress pp where pp.user_id = (select auth.uid())
  ), mine as (
    select e.best_score, e.achieved_at from public.leaderboard_entries e, me
    where e.user_id = me.user_id and e.mode = 'contrarreloj' and e.period_type = 'daily'
      and e.period_key = public.period_key('daily', now()) and e.league = me.current_league
  )
  select jsonb_build_object(
    'league', me.current_league,
    'league_points', me.league_points,
    'daily_score', (select best_score from mine),
    'daily_position', case when (select best_score from mine) is null then null else (select 1 + count(*) from public.leaderboard_entries o
        join public.player_progress op on op.user_id = o.user_id, mine
        where o.mode = 'contrarreloj' and o.period_type = 'daily' and o.period_key = public.period_key('daily', now())
          and o.league = me.current_league and op.current_league = me.current_league
          and (o.best_score > mine.best_score or (o.best_score = mine.best_score and o.achieved_at < mine.achieved_at))) end,
    'alltime_position', case when me.league_points > 0 then (select 1 + count(*) from public.player_progress o
        where o.league_points > me.league_points or (o.league_points = me.league_points and o.updated_at < me.updated_at)) end
  )
  from me;
$$;

-- ── Insignias competitivas al cerrar cada periodo (tarea programada, idempotente) ──
-- Solo con ranking real: se calculan sobre periodos YA CERRADOS (Europe/Madrid).
create or replace function public.award_period_champions(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_awarded integer := 0;
  rec record;
  w record;
  v_cur_user uuid;
  v_cur_points integer;
  v_holder uuid;
  v_today text := public.period_key('daily', p_now);
  v_week text := public.period_key('weekly', p_now);
  v_month text := public.period_key('monthly', p_now);
begin
  for rec in
    select distinct e.period_type, e.period_key, e.league
    from public.leaderboard_entries e
    where e.mode = 'contrarreloj'
      and ((e.period_type = 'daily' and e.period_key < v_today)
        or (e.period_type = 'weekly' and e.period_key < v_week)
        or (e.period_type = 'monthly' and e.period_key < v_month))
  loop
    for w in
      select e.user_id, e.best_score, row_number() over (order by e.best_score desc, e.achieved_at asc) as pos
      from public.leaderboard_entries e
      where e.mode = 'contrarreloj' and e.period_type = rec.period_type and e.period_key = rec.period_key and e.league = rec.league
      order by pos
      limit case when rec.period_type = 'daily' then 10 else 1 end
    loop
      if w.pos = 1 then
        insert into public.period_awards (achievement_id, period_key, user_id, score)
        values (case rec.period_type when 'daily' then 'campeon_diario' when 'weekly' then 'campeon_semanal' else 'campeon_mensual' end,
                rec.period_key || ':' || rec.league, w.user_id, w.best_score)
        on conflict do nothing;
        if found then
          perform public.grant_competitive(w.user_id,
            case rec.period_type when 'daily' then 'campeon_diario' when 'weekly' then 'campeon_semanal' else 'campeon_mensual' end,
            rec.period_key);
          v_awarded := v_awarded + 1;
        end if;
      end if;
      if rec.period_type = 'daily' then
        insert into public.period_awards (achievement_id, period_key, user_id, score)
        values ('top10_liga', rec.period_key || ':' || rec.league || ':' || w.pos, w.user_id, w.best_score)
        on conflict do nothing;
        if found then
          perform public.grant_competitive(w.user_id, 'top10_liga', rec.period_key);
          v_awarded := v_awarded + 1;
        end if;
      end if;
    end loop;
  end loop;

  -- Primera posición histórica: se concede al nuevo líder de Puntos de Liga.
  select pp.user_id, pp.league_points into v_cur_user, v_cur_points from public.player_progress pp
    where pp.league_points > 0 order by pp.league_points desc, pp.updated_at asc limit 1;
  if v_cur_user is not null then
    select pa.user_id into v_holder from public.period_awards pa
      where pa.achievement_id = 'primero_historico' order by pa.awarded_at desc limit 1;
    if v_holder is distinct from v_cur_user then
      insert into public.period_awards (achievement_id, period_key, user_id, score)
      values ('primero_historico', v_today, v_cur_user, v_cur_points) on conflict do nothing;
      if found then
        perform public.grant_competitive(v_cur_user, 'primero_historico', v_today);
        v_awarded := v_awarded + 1;
      end if;
    end if;
  end if;

  return jsonb_build_object('awarded', v_awarded, 'today', v_today, 'week', v_week, 'month', v_month);
end;
$$;

-- ── Fusión de cuentas: nueva clave de ranking y progreso fusionado ───────────
drop function if exists public.merge_users(uuid, uuid);
create or replace function public.merge_users(p_from uuid, p_to uuid, p_progress jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_games integer;
begin
  if p_from = p_to then raise exception 'same_user' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_from and is_anonymous) then
    raise exception 'source_not_anonymous' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_to) then
    raise exception 'target_not_found' using errcode = 'P0002';
  end if;

  update public.games set user_id = p_to where user_id = p_from;
  get diagnostics v_games = row_count;

  insert into public.leaderboard_entries (user_id, mode, period_type, period_key, league, best_score, game_id, achieved_at)
  select p_to, e.mode, e.period_type, e.period_key, e.league, e.best_score, e.game_id, e.achieved_at
  from public.leaderboard_entries e where e.user_id = p_from
  on conflict (mode, period_type, period_key, league, user_id) do update
    set best_score = excluded.best_score, game_id = excluded.game_id, achieved_at = excluded.achieved_at
    where excluded.best_score > public.leaderboard_entries.best_score
       or (excluded.best_score = public.leaderboard_entries.best_score and excluded.achieved_at < public.leaderboard_entries.achieved_at);
  delete from public.leaderboard_entries where user_id = p_from;

  insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id)
  select p_to, ua.achievement_id, ua.first_unlocked_at, ua.last_unlocked_at, ua.times_won, ua.last_period_key, ua.last_game_id
  from public.user_achievements ua where ua.user_id = p_from
  on conflict (user_id, achievement_id) do update
    set first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at),
        last_unlocked_at = greatest(public.user_achievements.last_unlocked_at, excluded.last_unlocked_at),
        times_won = public.user_achievements.times_won + excluded.times_won;
  delete from public.user_achievements where user_id = p_from;

  if p_progress is not null then
    insert into public.player_progress (user_id) values (p_to) on conflict (user_id) do nothing;
    update public.player_progress
      set data = p_progress - 'leaguePoints',
          league_points = greatest(league_points, coalesce((p_progress ->> 'leaguePoints')::int, 0)),
          current_league = coalesce(p_progress ->> 'currentLeague', current_league),
          version = version + 1
      where user_id = p_to;
  end if;

  update public.period_awards set user_id = p_to where user_id = p_from;
  delete from public.profiles where id = p_from; -- borra también su player_progress (cascade)

  return jsonb_build_object('moved_games', v_games);
end;
$$;

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.player_progress enable row level security;
revoke insert, update, delete, truncate on public.player_progress from anon, authenticated;
grant select on public.player_progress to authenticated;
create policy player_progress_select_own on public.player_progress
  for select to authenticated using (user_id = (select auth.uid()));

-- ── Permisos de ejecución ────────────────────────────────────────────────────
revoke execute on function public.handle_new_profile() from public, anon, authenticated;
revoke execute on function public.start_game(uuid, public.game_mode, bigint, jsonb, text) from public, anon, authenticated;
revoke execute on function public.get_progress(uuid) from public, anon, authenticated;
revoke execute on function public.get_game_for_submit(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_game(uuid, uuid, jsonb, jsonb, integer, jsonb) from public, anon, authenticated;
revoke execute on function public.award_period_champions(timestamptz) from public, anon, authenticated;
revoke execute on function public.merge_users(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.start_game(uuid, public.game_mode, bigint, jsonb, text) to service_role;
grant execute on function public.get_progress(uuid) to service_role;
grant execute on function public.get_game_for_submit(uuid) to service_role;
grant execute on function public.finalize_game(uuid, uuid, jsonb, jsonb, integer, jsonb) to service_role;
grant execute on function public.award_period_champions(timestamptz) to service_role;
grant execute on function public.merge_users(uuid, uuid, jsonb) to service_role;

revoke execute on function public.get_my_progress() from public, anon;
revoke execute on function public.get_my_ranks() from public, anon;
revoke execute on function public.get_daily_ranking(text, text, integer) from public;
revoke execute on function public.get_alltime_ranking(integer) from public;
grant execute on function public.get_my_progress() to authenticated, service_role;
grant execute on function public.get_my_ranks() to authenticated, service_role;
grant execute on function public.get_daily_ranking(text, text, integer) to anon, authenticated, service_role;
grant execute on function public.get_alltime_ranking(integer) to anon, authenticated, service_role;
