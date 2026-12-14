# SPEC — Matrículas

> **Fuente de verdad del producto.** Cualquier cambio de reglas, puntuación, datos o seguridad se hace primero aquí y después en el código. Si el código y este documento discrepan, manda este documento.

## 0. Resumen

Microjuego web de palabras, mobile-first, en una sola página (SPA). Se muestra una matrícula española `0027 · BRC`: las **tres letras** son el reto y los **cuatro números** son la puntuación de la partida (siempre 4 cifras, máximo `9999` en pantalla). El jugador escribe una palabra en un campo separado y pulsa **VALIDAR** o **PASAR**.

Tres apartados: **JUGAR** (protagonista, se puede arrancar al entrar), **LIGA** y **GARAJE**. Contrarreloj es el único modo permanente; con cada partida se acumulan **Puntos de Liga**, se sube de liga y se desbloquean consonantes de salida.

Stack: Vite + React + TypeScript + Tailwind CSS · Supabase (PostgreSQL + Auth) · Netlify (hosting + Functions + Scheduled Functions) · Vitest · Playwright.

## 1. Archivo de palabras

`data/source/Palabras.rtf`: RTF de una sola columna, sin cabecera, 16.677 filas. Cada fila acaba **aceptada** o **rechazada con motivo** (`scripts/lib/word-pipeline.ts`): fila vacía, varias palabras, afijo, caracteres no españoles, sigla/abreviatura, nombre propio, nº de consonantes ≠ 3, duplicado, bloqueada a mano. Avisos de posible plural o verbo conjugado para revisión manual (`data/blocklist.txt`, `data/allowlist.txt`).

Resultado actual: 15.635 aceptadas · 2.863 matrículas jugables · palabra más larga: 10 letras.

Normalización: NFC, minúsculas `es-ES`; `plain_key` sin tildes ni diéresis. Consonantes: b c d f g h j k l m n p q r s t v w x y z (**la Y es consonante**; `rr`, `ll`, `ch` cuentan como dos). **La Ñ queda excluida del juego**: las palabras con Ñ no se cargan en el diccionario de juego, no generan matrículas y se rechazan al validar (hoy no afecta a ninguna palabra aceptada).

## 2. Reglas lingüísticas

Una respuesta es válida si y solo si tiene exactamente las tres consonantes de la matrícula, una vez cada una y en el mismo orden (solo se añaden vocales, con o sin tilde o diéresis), y está en el diccionario procesado (sin nombres propios, siglas, plurales ni verbos conjugados; sí masculino/femenino singular, infinitivos, gerundios y participios singulares). Puede haber varias soluciones.

Ejemplos: BRC → BARCO ✓ · BARCA ✓ · ABARCA ✓ · BARRACA ✗ (repite R) · ABARCO ✗ (verbo conjugado). MNS → MONOS ✗ (plural).

## 3. Puntuación (src/game/scoring.ts)

| Concepto | Valor |
|---|---|
| A, E, O | +1 cada una |
| I, U (Ü = U) | +2 cada una |
| Longitud ≤4 · 5–6 · 7–8 · ≥9 letras | +0 · +1 · +2 · +3 |
| Consonantes raras | W, K, X = +2 · Q, Y, Z = +1 · resto 0 (`RARE_CONSONANTS` en `src/game/config.ts`; en Supabase, tabla `rare_consonant_config`) |
| Combo (Contrarreloj) | 1.º +0 · 2.º seguido +1 · 3.º y siguientes +2 |

Fallar o pasar rompe el combo. El servidor recalcula siempre la puntuación reproduciendo los eventos.

## 4. Modos

**Contrarreloj** (único modo permanente): 120 s, matrículas sucesivas aleatorias, intentos ilimitados, PASAR, combo, partidas ilimitadas. Cada partida terminada suma Puntos de Liga y cuenta para racha y rankings. Salir a mitad de partida no cuenta.

**Eventos temporales** (`src/game/events.ts`): Clásico (10 matrículas) y Combo de vocales (10 matrículas con condición, +3 si se cumple). Su código se conserva íntegro, pero están **desactivados**: no aparecen ni se pueden jugar (el servidor también los rechaza). Se activan cambiando `enabled`. No hay calendario, temporizadores ni recompensas de eventos. Los eventos no suman Puntos de Liga ni racha.

**Combo de vocales: generación sin retos imposibles.** Orden: 1) elegir condición; 2) consultar soluciones; 3) quedarse con matrículas compatibles; 4) elegir una al azar. Compatible = al menos una solución cumple la condición; en las condiciones «No uses X», además, al menos una solución la incumple. Las condiciones sin matrículas compatibles se excluyen. Respeta la liga del jugador. Sin bucles infinitos.

## 5. Generación de matrículas (src/game/plates.ts)

Pool = patrones de 3 consonantes con ≥1 solución, sin Ñ, cuya **primera consonante** esté desbloqueada por la liga del jugador. La 2.ª y la 3.ª pueden ser cualquiera. No se repite matrícula en una partida mientras haya alternativas. El RNG forma parte del juego; no hay partidas diarias predeterminadas.

## 6. Ligas y Puntos de Liga (src/game/leagues.ts — configuración centralizada)

| Liga | Desde | Desbloquea |
|---|---|---|
| Novato | 0 | B, C, D |
| Bronce | 100 | F, G, H |
| Plata | 200 | J, K, L |
| Oro | 500 | M, N, P |
| Platino | 1.000 | Q, R, S |
| Diamante | 3.500 | T, V, X |
| Leyenda | 5.000 | Y, Z |

- 1 punto de partida = 1 Punto de Liga. Acumulativos, sin límite, sin multiplicadores, **nunca se pierden** (el servidor rechaza cualquier bajada).
- La liga se calcula siempre a partir de los puntos; no se puede elegir. Puede subirse varias ligas en una partida.
- Desbloqueos acumulativos y permanentes. **W no figura en la tabla: ninguna matrícula empieza por W.**
- La progresión se actualiza al terminar la partida, sin interrumpirla. Una partida no puede sumar dos veces (id de partida registrado; en servidor, estado `active → finished` una sola vez).
- Matrículas disponibles por liga (diccionario actual): 564 · 972 · 1.315 · 1.875 · 2.359 · 2.695 · 2.860.

## 7. Clasificación (Supabase)

- **Mejores partidas**: las 10 partidas con más puntos (un jugador puede aparecer varias veces). Formato: usuario · liga · fecha · puntos. Filtros: periodo (**Hoy**, **Semana** lunes–domingo, **Mes** natural, **Siempre** por defecto; Europe/Madrid) y liga (**Todas** por defecto o una). Cada partida cuenta en la liga en la que **empezó**, así que lo jugado antes de ascender sigue visible filtrando por la liga anterior. Consulta: `get_top_games(periodo, liga, límite)`; marca las partidas propias (`is_me`).
- **Total**: Puntos de Liga acumulados; muestra la liga de cada jugador; no se reinicia (`get_alltime_ranking`).
- Tras cada partida el servidor devuelve su posición en «Mejores partidas · Hoy · Todas» (`get_game_positions`) y la posición en Total.
- Solo se exponen alias, liga, fecha, puntos y posición. Sin Supabase no se muestra ningún jugador ficticio; solo «tus datos en este dispositivo».

## 8. Trofeos e insignias (src/game/achievements.ts)

No acumulables: una insignia por id con contador de veces. Catálogo ampliable añadiendo entradas.

- **Habilidad**: Primera marcha · Sin calarse (10 seguidas) · A fondo / Turbo / Sin frenos (15 / 20 / 25 resueltas en Contrarreloj) · Matrícula de honor (≥100) · Leyenda del asfalto (≥150) · Ni una marcha atrás (sin PASAR y con ≥1 acierto).
- **Palabras**: Palabra larga (≥8) · Kilométrica (≥10; solo 6 palabras posibles) · Amante de la U / Rey de la I (100 acumuladas) · Vocalista (1.000 vocales) · Diccionario andante (500 palabras distintas).
- **Constancia**: Conductor habitual (7 días) · Kilómetro 100 / 1.000 · Viajero incansable (150 partidas) · Siempre en ruta (30 días) · Vuelta al mundo (10.000 matrículas).
- **Racha**: 3, 7, 14 y 30 días consecutivos (se conservan aunque la racha se rompa).
- **Competición** (solo servidor, al cerrar cada periodo, con las mismas partidas que «Mejores partidas»): Campeón diario/semanal/mensual = partida nº 1 de ese periodo en una liga · Top 10 de la liga = una partida en el top 10 del día de una liga (una vez por jugador y día) · Primera posición histórica = nº 1 de Total. Tarea programada `award-champions` (cron `15 0 * * *` UTC) → `award_period_champions()`, idempotente.
- Eliminados: Coleccionista e Infinita (12+ letras, imposible con el diccionario: máximo 10). Migrados: Hora punta → A fondo; Larga distancia → Kilométrica. Sin GPS se conserva como trofeo de evento (oculto si no se tiene).

## 8 bis. Garaje, resultados y ayudas

- **Récords** en dos listas: *Mejores palabras* (10 palabras con más puntos: vocales + longitud + rareza, sin combo; una entrada por palabra) y *Mejores partidas* (10 partidas: fecha · liga · nº de resueltas, y la puntuación).
- **Mejor palabra** del resultado usa el mismo criterio (sin combo).
- **Sugerencia** al terminar: una matrícula pasada al azar y su mejor solución (más puntos; a igualdad, la más corta). Si no se pasó ninguna, la matrícula que quedó en pantalla al acabar el tiempo. Enlace a la RAE.
- **Palabra del día** (Garaje): una palabra al azar de la lista, la misma para todos ese día (Europe/Madrid), calculada con un hash del día (sin servidor). Muestra su matrícula y enlace a la RAE; el listado no tiene definiciones y no se inventan.
- **Liga**: primero la clasificación, después tu liga y al final las consonantes de salida.
- **Diseño visual**: ver `docs/DISENO.md` (iconos PNG de trofeos y ligas, tokens de color y tipografía MESPREG reparada).

## 9. Racha de conducción

Un día cuenta si se completa al menos una partida de Contrarreloj (Europe/Madrid). Días consecutivos suman; varias partidas el mismo día no duplican; si pasa un día completo sin jugar, la racha vuelve a empezar. Sin días de descanso, comodines, notificaciones ni misiones.

## 10. Persistencia

`src/game/progression.ts` es lógica pura compartida por cliente y servidor.
- **Sin Supabase**: progresión en `localStorage` (`matriculas.progress.v2`); los datos de la versión anterior (`matriculas.local.v1`) se migran una vez (estadísticas e insignias compatibles; los Puntos de Liga empiezan en 0). Es provisional y **no** pasa al ranking real.
- **Con Supabase**: el servidor valida la partida, aplica la progresión y guarda en una transacción (`finalize_game`) con bloqueo optimista (`player_progress.version`, hasta 3 reintentos). El navegador solo lee (`get_my_progress`).

## 11. Usuarios y cuentas

Inicio anónimo inmediato, alias público editable y vinculación por magic link. Fusión al vincular una cuenta existente (`POST /api/account/merge`): partidas, rankings (mejor puntuación por periodo y liga) e insignias se trasladan; la progresión se fusiona (`mergeProgress`: suma puntos y totales, une días, palabras y trofeos, recalcula la mejor racha).

## 12. Seguridad

RLS en todas las tablas de `public`. Escrituras de partidas, progreso, rankings e insignias solo vía funciones `security definer` ejecutables por `service_role` desde Netlify Functions. El servidor: comprueba usuario y propiedad, liga de inicio y consonantes de salida, tiempos (≤150 s tras el inicio, ningún evento ≥120 s, ≥0,8 s entre aciertos), reproduce los eventos, recalcula todo y rechaza duplicados (409), manipulaciones (422) y exceso de partidas (429). Limitación conocida: el cliente conoce la secuencia y su reloj; un bot perfecto dentro de esos límites no se detecta.

## 12 bis. Rendimiento y carga

- Las Netlify Functions llevan el diccionario incluido (`public/data/dictionary.json`, generado del mismo `Palabras.rtf` que se sube a Supabase): no lo descargan de la base de datos en cada arranque. `dictionary_snapshot` queda como respaldo. Si cambias `Palabras.rtf`, regenera con `npm run words:clean` **y** súbelo a Supabase con `npm run words:push`.
- Al empezar partida: progreso, consonantes raras y diccionario se obtienen en paralelo.
- Mientras el servidor prepara la partida se muestra «Cargando partida…». Si tarda más de 12 s, se juega igual sin sumar Puntos de Liga y se avisa.
- Móvil, durante la partida: sin el recordatorio de consonantes ni las tarjetas inferiores; tiempo, combo, matrícula y respuesta compactos y visibles con el teclado abierto.

## 13. Fuera de alcance

Puntos DGT, monedas, tienda, cosméticos, pase de batalla, carné mensual, misiones diarias, recompensas por iniciar sesión, comodines, nuevos modos, eventos activos, notificaciones push, pistas y vidas.
