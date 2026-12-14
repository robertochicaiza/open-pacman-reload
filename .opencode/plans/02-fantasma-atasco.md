# SPEC 02 — Fantasma sin atasco (borrador pendiente de guardar en specs/02-fantasma-atasco.md)

> **Estado:** Borrador
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-14
> **Objetivo:** Los fantasmas salen de la caseta y circulan por el laberinto sin congelarse ni re-entrar a su jaula.

## Por qué existe esta spec

SPEC 01 introdujo `BLINKY_SPEED = 0.11`. Como `decideGhost` solo se ejecuta cuando el fantasma está alineado en una celda entera (`aligned`), y 0.11 nunca hace aterrizar a Blinky en un entero, Blinky nunca decide giros: atraviesa paredes y termina congelado dentro de un muro (reproducido: quieto en la celda-pared `(2,11)` durante cientos de frames). Además, la puerta (`3`) no bloquea a los fantasmas libres, así que `decideGhost` puede mandarlos de vuelta dentro de la caseta.

Diagnóstico verificado en simulación (Node, ejecutando `src/js/maze.js` + `src/js/game.js` reales):

- La ruta de salida escalonada (`moveGhostInPen`) funciona: Blinky sale en ~32 frames.
- Blinky cruza los muros de la fila 11 (cols 7–8 y 0–5) y se congela en `(2,11)`, donde las 4 direcciones son pared y `choices` reduce a un giro de 180 bloqueado.
- Fantasmas libres re-entran a la caseta por la puerta (p. ej. Inky dentro de la pen en el frame ~360 de la simulación).

## Alcance

**Dentro:**

- `src/js/game.js`:
  - Igualar la velocidad de Blinky: eliminar `BLINKY_SPEED = 0.11` y usar `GHOST_SPEED = 0.1` para los 4 fantasmas.
  - Bloquear la puerta (`3`) para fantasmas libres: `isWall` trata la celda `3` como muro también para `ghost` (no solo para `pacman`).
- Verificación por simulación Node y prueba manual en navegador.

**Fuera de alcance (para futuras specs):**

- Blinky iniciando fuera de la caseta como el arcade original (se mantiene el arranque de los 4 dentro).
- Sistema de alineación general para velocidades arbitrarias (pasos hasta el borde de celda).
- Fantasmas comidos que regresan a la caseta (modo asustado / power-pellets).
- Velocidades diferenciales por fantasma.

## Modelo de datos

Esta feature no introduce estructuras nuevas. Reusa el modelo de SPEC 01; el único cambio de valor es la constante `BLINKY_SPEED`, que desaparece.

## Plan de implementación

1. En `src/js/game.js`: eliminar `BLINKY_SPEED` y asignar `speed: GHOST_SPEED` a los 4 fantasmas en `createGame`. Manual: Blinky gira en las intersecciones como los demás.
2. En `isWall` (`src/js/game.js`): devolver `true` para `v === 3` con cualquier actor (pacman y ghost). `moveGhostInPen` no usa `canMove` (mueve por ruta fija), así que la salida escalonada queda intacta. Manual: ningún fantasma libre re-entra por la puerta.
3. Verificación por simulación: ejecutar `maze.js` + `game.js` en Node con `update` durante 3000 frames y comprobar que ningún fantasma libre está inmóvil >60 frames ni ocupa una celda con valor `1`.

## Criterios de aceptación

- [ ] No hay errores en la consola al cargar `src/index.html`.
- [ ] `BLINKY_SPEED` ya no existe en `src/js/game.js`; los 4 fantasmas usan 0.1.
- [ ] En una simulación de 3000 frames, ningún fantasma pasa más de 60 frames consecutivos inmóvil fuera de la caseta.
- [ ] En la misma simulación, ningún fantasma libre ocupa una celda con valor `1` (pared) en `game.grid`.
- [ ] En la misma simulación, ningún fantasma con `inPen: false` entra en las filas 13–15, columnas 11–16 (interior de la caseta) tras completar su salida.
- [ ] La salida escalonada de la caseta (0s/2s/4s/6s) sigue funcionando igual que antes.
- [ ] En el navegador, Blinky recorre el laberinto girando en las intersecciones y nunca se congela ni atraviesa paredes.
- [ ] Perder una vida sigue restaurando fantasmas a la caseta con sus retardos.

## Decisiones

- **Sí:** igualar la velocidad de Blinky a 0.1. Mínimo cambio; alinea cada 10 frames como los demás; la diferencia 0.11 vs 0.1 es imperceptible y el "algo más rápido" de SPEC 01 es lo que rompía la alineación.
- **No:** arreglar la alineación con pasos hasta el borde de celda. Solución general correcta pero overkill hoy; nadie necesita velocidades no divisoras de 1.
- **Sí:** puerta (`3`) bloquea también a fantasmas libres. Sin ella, el greedy de `decideGhost` los manda de vuelta a la caseta; no hay mecánica que justifique re-entrar (no existen fantasmas comidos que regresen).
- **No:** permitir reentrada como el arcade. Requeriría la mecánica de ojos-regreso-a-casa que no existe en este juego.
- **No:** Blinky empezando fuera de la caseta. Cambiaría `GHOST_STARTS` y la salida inicial sin que el usuario lo pida; queda anotado para una futura spec.
- **Sí:** verificar con simulación Node además de prueba manual. El bug (congelarse en `(2,11)`) es determinista y se reproducía en 128 frames; la simulación lo convierte en un check binario.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Bloquear la puerta para ghosts rompe la ruta de salida escalonada | `moveGhostInPen` mueve por ruta fija sin consultar `canMove`; solo `decideGhost`/`canMove` se ven afectados. Verificar con el criterio de salida escalonada intacta. |
| Empatar distancias en el greedy ahora sin la opción "bajar por la puerta" | `choices` simplemente excluye esa dirección; el resto del greedy no cambia. |
| Congelamiento futuro por velocidades fraccionarias nuevas | Queda documentado como decisión descartada; si vuelve a pasar, la solución es el sistema de pasos hasta el borde de celda. |

## Lo que **no** está en esta spec

- Blinky iniciando fuera de la caseta (fiel al arcade).
- Alineación general para velocidades arbitrarias.
- Power-pellets, fantasmas comidos regresando a la caseta, modo asustado.
- Velocidades diferenciales entre fantasmas.

Cada uno de esos, si llega, va en su propia spec.
