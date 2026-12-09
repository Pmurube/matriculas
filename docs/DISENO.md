# Diseño visual (actualización de diciembre de 2026)

Solo afecta al aspecto. La lógica del juego, la puntuación, las ligas, los trofeos, las rachas, la persistencia y Supabase no cambian (salvo *Viajero incansable*, que pasa de 100 a 150 partidas a petición del cliente).

## Dónde está cada cosa
| Qué | Archivo |
|---|---|
| Colores, sombras, tarjetas (`card`, `panel`, `tile`), botones, pestaña activa, barra de progreso | `src/index.css` (bloque `@theme` y `@utility`) |
| Matrícula (chapa, banda azul, tamaño y centrado del texto) y matrícula con palabra (`PlateWord`) | `src/components/Plate.tsx` (bloque `PLATE`) |
| Rutas de iconos y color de la franja de cada trofeo | `src/components/brand.ts` |
| Iconos de trofeos · medallas de liga · iconos de tarjetas | `public/brand/trofeos/<id>.png` · `public/brand/ligas/<liga>.png` · `public/brand/iconos/` |

Para cambiar un icono basta con sustituir el PNG con el mismo nombre (fondo transparente, cuadrado o proporcional; se muestran a 56–72 px y se guardan a 160 px).

## Comportamiento visual
- **Trofeos pendientes** se muestran en blanco y negro (y algo atenuados); al conseguirlos pasan a color y la tarjeta muestra la franja lateral del color del icono.
- **Tarjeta Liga de Jugar** muestra la medalla de la liga actual del jugador (los mismos PNG de `public/brand/ligas/`).
- **Los 30 trofeos** usan su PNG (incluidos *Sin GPS* y el nuevo icono de *Vuelta al mundo*).

## Tipografía MESPREG
El archivo original tenía una tabla `cmap` (formato 12) dañada y valores `OS/2` inválidos. Chrome, Edge y Firefox lo rechazaban en silencio y mostraban otra fuente (en Mac, *DIN Condensed*). Se ha reparado con fontTools: se eliminan solo la subtabla dañada y se corrigen `sCapHeight`/`sxHeight`; los dibujos de las letras no cambian. La versión reparada está en `public/fonts/MESPREG.ttf` y `src/assets/fonts/MESPREG.ttf`.
