-- Matrículas · 0009 · Clasificación «Mejores partidas» (SPEC.md §7).
-- - Top 10 de PARTIDAS (un jugador puede aparecer varias veces), filtrable por periodo
--   (hoy, semana, mes, siempre) y por liga (o todas). Cada partida cuenta en la liga en
--   la que EMPEZÓ. Desaparece la regla «solo apareces en el diario de tu liga actual».
-- - Las insignias de campeón y Top 10 se calculan con exactamente las mismas partidas.
-- - «Total» (Puntos de Liga acumulados) no cambia: get_alltime_ranking.

create index if not exists games_best_idx
  on public.games (mode, score desc, submitted_at asc) where status = 'finished';

-- ── Mejores partidas (lectura pública: alias, liga, fecha, puntos) ───────────
create or replace function public.get_top_games(
  p_period text default 'alltime',
  p_league text default null,
  p_limit integer default 10
)
returns table ("position" bigint, alias text, league text, played_at timestamptz, score integer, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by g.score desc, g.submitted_at asc),
    p.alias,
    g.league,
    g.started_at,
    g.score,
    coalesce(g.user_id = (select auth.uid()), false)
  from public.games g
  join public.profiles p on p.id = g.user_id
  where g.mode = 'contrarreloj'
    and g.status = 'finished'
    and g.score > 0
    and p_period in ('daily', 'weekly', 'monthly', 'alltime')
    and (p_league is null or g.league = p_league)
    and (
      p_period = 'alltime'
      or public.period_key(p_period::public.period_type, g.started_at) = public.period_key(p_period::public.period_type, now())
    )
  order by g.score desc, g.submitted_at asc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- ── Posición de una partida en «Mejores partidas · Hoy · Todas» (solo servidor) ──
create or replace function public.get_game_positions(p_game_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'daily',
    case when g.score > 0 then (
      select 1 + count(*) from public.games o
      where o.mode = 'contrarreloj' and o.status = 'finished' and o.score > 0
        and public.period_key('daily', o.started_at) = public.period_key('daily', g.started_at)
        and (o.score > g.score or (o.score = g.score and o.submitted_at < g.submitted_at))
    ) end
  )
  from public.games g
  where g.id = p_game_id and g.status = 'finished';
$$;

-- ── Insignias competitivas: mismas partidas que «Mejores partidas» ───────────
-- Campeón diario/semanal/mensual: la partida nº 1 de ese periodo cerrado en una liga.
-- Top 10 de la liga: tener una partida en el top 10 de un día cerrado en una liga
-- (cuenta una vez por jugador y día). Idempotente: period_awards evita duplicados.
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
  v_ach text;
  v_top_user uuid;
  v_top_score integer;
  v_cur_user uuid;
  v_cur_points integer;
  v_holder uuid;
  v_today text := public.period_key('daily', p_now);
  v_week text := public.period_key('weekly', p_now);
  v_month text := public.period_key('monthly', p_now);
begin
  for rec in
    select distinct t.ptype, t.pkey, g.league
    from public.games g
    cross join lateral (values
      ('daily'::public.period_type, public.period_key('daily', g.started_at)),
      ('weekly'::public.period_type, public.period_key('weekly', g.started_at)),
      ('monthly'::public.period_type, public.period_key('monthly', g.started_at))
    ) as t(ptype, pkey)
    where g.mode = 'contrarreloj' and g.status = 'finished' and g.score > 0
      and g.started_at > p_now - interval '45 days'
      and ((t.ptype = 'daily' and t.pkey < v_today)
        or (t.ptype = 'weekly' and t.pkey < v_week)
        or (t.ptype = 'monthly' and t.pkey < v_month))
  loop
    v_ach := case rec.ptype when 'daily' then 'campeon_diario' when 'weekly' then 'campeon_semanal' else 'campeon_mensual' end;

    v_top_user := null;
    select g.user_id, g.score into v_top_user, v_top_score
    from public.games g
    where g.mode = 'contrarreloj' and g.status = 'finished' and g.score > 0
      and g.league = rec.league and public.period_key(rec.ptype, g.started_at) = rec.pkey
    order by g.score desc, g.submitted_at asc
    limit 1;

    if v_top_user is not null then
      insert into public.period_awards (achievement_id, period_key, user_id, score)
      values (v_ach, rec.pkey || ':' || rec.league, v_top_user, v_top_score)
      on conflict do nothing;
      if found then
        perform public.grant_competitive(v_top_user, v_ach, rec.pkey);
        v_awarded := v_awarded + 1;
      end if;
    end if;

    if rec.ptype = 'daily' then
      for w in
        select t.user_id, max(t.score) as score
        from (
          select g.user_id, g.score
          from public.games g
          where g.mode = 'contrarreloj' and g.status = 'finished' and g.score > 0
            and g.league = rec.league and public.period_key('daily', g.started_at) = rec.pkey
          order by g.score desc, g.submitted_at asc
          limit 10
        ) t
        group by t.user_id
      loop
        -- Una vez por jugador y día (también frente a registros con el formato anterior).
        continue when exists (
          select 1 from public.period_awards pa
          where pa.achievement_id = 'top10_liga' and pa.user_id = w.user_id
            and split_part(pa.period_key, ':', 1) = rec.pkey
        );
        insert into public.period_awards (achievement_id, period_key, user_id, score)
        values ('top10_liga', rec.pkey || ':' || w.user_id::text, w.user_id, w.score)
        on conflict do nothing;
        if found then
          perform public.grant_competitive(w.user_id, 'top10_liga', rec.pkey);
          v_awarded := v_awarded + 1;
        end if;
      end loop;
    end if;
  end loop;

  -- Primera posición histórica (clasificación «Total»): sin cambios.
  select pp.user_id, pp.league_points into v_cur_user, v_cur_points
  from public.player_progress pp
  where pp.league_points > 0
  order by pp.league_points desc, pp.updated_at asc
  limit 1;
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

-- ── Textos de las insignias (mismos que src/game/achievements.ts) ────────────
update public.achievements set description = 'Logra la mejor partida del día en una liga.' where id = 'campeon_diario';
update public.achievements set description = 'Logra la mejor partida de la semana en una liga.' where id = 'campeon_semanal';
update public.achievements set description = 'Logra la mejor partida del mes en una liga.' where id = 'campeon_mensual';
update public.achievements set description = 'Entra en el top 10 de mejores partidas del día en una liga.' where id = 'top10_liga';
update public.achievements set description = 'Nº 1 de la clasificación Total de Puntos de Liga.' where id = 'primero_historico';

-- ── Permisos ─────────────────────────────────────────────────────────────────
revoke execute on function public.get_top_games(text, text, integer) from public;
grant execute on function public.get_top_games(text, text, integer) to anon, authenticated, service_role;
revoke execute on function public.get_game_positions(uuid) from public, anon, authenticated;
grant execute on function public.get_game_positions(uuid) to service_role;
revoke execute on function public.award_period_champions(timestamptz) from public, anon, authenticated;
grant execute on function public.award_period_champions(timestamptz) to service_role;
