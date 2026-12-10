-- Matrículas · Seed de trofeos y configuración (idempotente).
-- Generado desde src/game/achievements.ts y src/game/config.ts: si cambias allí, cambia aquí.
-- Las palabras se cargan aparte: supabase/seed/words.sql (generado) o `npm run words:push`.

insert into public.achievements (id, name, description, kind, category, sort_order) values
  ('primera_marcha', 'Primera marcha', 'Completa tu primera partida.', 'progress', 'habilidad', 10),
  ('sin_calarse', 'Sin calarse', 'Consigue 10 aciertos consecutivos.', 'progress', 'habilidad', 20),
  ('a_fondo', 'A fondo', 'Resuelve 15 matrículas en una partida Contrarreloj.', 'progress', 'habilidad', 30),
  ('turbo', 'Turbo', 'Resuelve 20 matrículas en una partida Contrarreloj.', 'progress', 'habilidad', 40),
  ('sin_frenos', 'Sin frenos', 'Resuelve 25 matrículas en una partida Contrarreloj.', 'progress', 'habilidad', 50),
  ('matricula_de_honor', 'Matrícula de honor', 'Consigue 100 puntos en una partida.', 'progress', 'habilidad', 60),
  ('leyenda_del_asfalto', 'Leyenda del asfalto', 'Consigue 150 puntos en una partida.', 'progress', 'habilidad', 70),
  ('ni_una_marcha_atras', 'Ni una marcha atrás', 'Termina una partida sin usar PASAR (con al menos un acierto).', 'progress', 'habilidad', 80),
  ('palabra_larga', 'Palabra larga', 'Usa una palabra de 8 letras o más.', 'progress', 'palabras', 90),
  ('kilometrica', 'Kilométrica', 'Usa una palabra de 10 letras o más.', 'progress', 'palabras', 100),
  ('amante_de_la_u', 'Amante de la U', 'Usa 100 letras U en total.', 'progress', 'palabras', 110),
  ('rey_de_la_i', 'Rey de la I', 'Usa 100 letras I en total.', 'progress', 'palabras', 120),
  ('vocalista', 'Vocalista', 'Introduce 1.000 vocales en respuestas válidas.', 'progress', 'palabras', 130),
  ('diccionario_andante', 'Diccionario andante', 'Usa 500 palabras válidas diferentes.', 'progress', 'palabras', 140),
  ('conductor_habitual', 'Conductor habitual', 'Juega 7 días diferentes.', 'progress', 'constancia', 150),
  ('kilometro_100', 'Kilómetro 100', 'Resuelve 100 matrículas.', 'progress', 'constancia', 160),
  ('kilometro_1000', 'Kilómetro 1.000', 'Resuelve 1.000 matrículas.', 'progress', 'constancia', 170),
  ('viajero_incansable', 'Viajero incansable', 'Completa 150 partidas.', 'progress', 'constancia', 180),
  ('siempre_en_ruta', 'Siempre en ruta', 'Juega 30 días diferentes.', 'progress', 'constancia', 190),
  ('vuelta_al_mundo', 'Vuelta al mundo', 'Resuelve 10.000 matrículas.', 'progress', 'constancia', 200),
  ('racha_3', 'Racha de 3 días', 'Juega 3 días consecutivos.', 'progress', 'rachas', 210),
  ('racha_7', 'Racha de 7 días', 'Juega 7 días consecutivos.', 'progress', 'rachas', 220),
  ('racha_14', 'Racha de 14 días', 'Juega 14 días consecutivos.', 'progress', 'rachas', 230),
  ('racha_30', 'Racha de 30 días', 'Juega 30 días consecutivos.', 'progress', 'rachas', 240),
  ('campeon_diario', 'Campeón diario', 'Logra la mejor partida del día en una liga.', 'competitive', 'competicion', 250),
  ('campeon_semanal', 'Campeón semanal', 'Logra la mejor partida de la semana en una liga.', 'competitive', 'competicion', 260),
  ('campeon_mensual', 'Campeón mensual', 'Logra la mejor partida del mes en una liga.', 'competitive', 'competicion', 270),
  ('top10_liga', 'Top 10 de la liga', 'Entra en el top 10 de mejores partidas del día en una liga.', 'competitive', 'competicion', 280),
  ('primero_historico', 'Primera posición histórica', 'Nº 1 de la clasificación Total de Puntos de Liga.', 'competitive', 'competicion', 290),
  ('sin_gps', 'Sin GPS', 'Completa Clásico sin pasar.', 'progress', 'eventos', 300)
on conflict (id) do update
  set name = excluded.name,
      description = excluded.description,
      kind = excluded.kind,
      category = excluded.category,
      sort_order = excluded.sort_order;

-- Trofeos de versiones anteriores: se trasladan al equivalente nuevo o se eliminan (Coleccionista, Infinita).
insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id)
select user_id, 'a_fondo', first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id
from public.user_achievements where achievement_id = 'hora_punta'
on conflict (user_id, achievement_id) do update
  set times_won = public.user_achievements.times_won + excluded.times_won,
      first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at);
insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id)
select user_id, 'kilometrica', first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id
from public.user_achievements where achievement_id = 'larga_distancia'
on conflict (user_id, achievement_id) do update
  set times_won = public.user_achievements.times_won + excluded.times_won,
      first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at);
insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id)
select user_id, 'campeon_diario', first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id
from public.user_achievements where achievement_id = 'campeon_diario_contrarreloj'
on conflict (user_id, achievement_id) do update
  set times_won = public.user_achievements.times_won + excluded.times_won,
      first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at);
insert into public.user_achievements (user_id, achievement_id, first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id)
select user_id, 'campeon_mensual', first_unlocked_at, last_unlocked_at, times_won, last_period_key, last_game_id
from public.user_achievements where achievement_id = 'campeon_mensual_contrarreloj'
on conflict (user_id, achievement_id) do update
  set times_won = public.user_achievements.times_won + excluded.times_won,
      first_unlocked_at = least(public.user_achievements.first_unlocked_at, excluded.first_unlocked_at);
delete from public.achievements where id in ('hora_punta', 'larga_distancia', 'coleccionista', 'campeon_diario_contrarreloj', 'campeon_mensual_contrarreloj', 'campeon_diario_clasico', 'campeon_historico_clasico', 'infinita');

-- Bonus de consonantes raras (mismos valores que RARE_CONSONANTS en src/game/config.ts):
-- W, K, X = +2 · Q, Y, Z = +1 · resto = 0.
-- Editable después en Supabase Studio, p. ej.: update public.rare_consonant_config set bonus = 3 where consonant = 'w';
insert into public.rare_consonant_config (consonant, bonus)
select c, case when c in ('w','k','x') then 2 when c in ('q','y','z') then 1 else 0 end
from unnest(array['b','c','d','f','g','h','j','k','l','m','n','ñ','p','q','r','s','t','v','w','x','y','z']) as c
on conflict (consonant) do nothing;
