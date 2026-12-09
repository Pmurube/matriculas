# Ligas, progresión, trofeos y rachas — guía de prueba y conexión

## Qué funciona ya sin Supabase (modo local)

- Contrarreloj completo (120 s, reglas, puntuación en la matrícula, combo, PASAR).
- Ligas y Puntos de Liga, ascensos (también varios de golpe) y consonantes de salida por liga.
- Trofeos de habilidad, palabras, constancia y racha; récords y estadísticas.
- Racha de conducción (días en hora de Madrid).
- Apartados JUGAR, LIGA y GARAJE.
- Todo se guarda en el navegador (`localStorage`). Es provisional: **no** cuenta para rankings.

## Qué necesita Supabase

- Rankings diario (por liga) e histórico reales.
- Validación en servidor de cada partida antes de sumar puntos.
- Insignias competitivas (campeón diario/semanal/mensual, top 10, primera posición histórica).
- Progreso ligado a la cuenta y fusión al vincular un email.

## Probar en local (Codespaces)

```bash
npm install
npm run dev        # abre el puerto 5173
npm test           # tests unitarios
npm run build      # build de producción
```

Para empezar de cero en el navegador: F12 → Application → Local Storage → borra `matriculas.progress.v2`.
Para probar un ascenso rápido, en la consola (F12):
```js
localStorage.setItem('matriculas.progress.v2', JSON.stringify({ version: 2, leaguePoints: 95 })); location.reload();
```

## Conectar Supabase (cuando quieras)

1. Aplica las migraciones en orden (`npx supabase db push` o pegándolas en el SQL Editor):
   `20261109000100_schema.sql`, `…000200_functions.sql`, `…000300_rls.sql`, **`20261207000100_weekly_period.sql`**, **`20261207000200_leagues_progress.sql`**.
   La `…07000100` debe ejecutarse sola antes de la `…07000200` (añade un valor de enum).
2. Ejecuta `supabase/seed.sql` (catálogo de trofeos). **Imprescindible**: sin él los trofeos no se guardan en la tabla.
3. Carga las palabras: `npm run words:push` o `supabase/seed/words.sql`.
4. Variables (las mismas de antes, sin cambios): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (build) y `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Functions).

Nuevas funciones SQL: `get_progress` (servidor), `get_my_progress`, `get_daily_ranking`, `get_alltime_ranking`, `get_my_ranks` (públicas/propias), `start_game` y `finalize_game` con liga y progreso, `award_period_champions` y `merge_users` actualizadas. Nueva tabla `player_progress` con RLS (solo lectura propia).

## Notas

- *Infinita* se ha eliminado (el diccionario no tiene palabras de 12+ letras). *Kilométrica* (10+) solo tiene 6 palabras posibles.
- Umbrales: Bronce 100 · Plata 200 · Oro 500 · Platino 1.000 · Diamante 3.500 · Leyenda 5.000. Consonantes raras: W, K, X +2 · Q, Y, Z +1.
- *Ni una marcha atrás* exige al menos un acierto, para que no se consiga dejando correr el reloj.
- La Ñ no aparece en ninguna palabra aceptada del listado actual; el filtro queda activo por si cambia el archivo.
- Las migraciones SQL no se han podido ejecutar en el entorno de desarrollo (sin PostgreSQL): revísalas al aplicarlas.
