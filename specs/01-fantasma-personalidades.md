# SPEC 01 — Fantasma con personalidad

> **Estado:** Aprobado
> **Depende de:** ninguno
> **Fecha:** 2026-12-14
> **Objetivo:** Los 4 fantasmas del juego (Blinky, Pinky, Inky, Clyde) actúan cada uno con su personalidad clásica del arcade, con Blinky como perseguidor agresivo.

## Alcance

**Dentro:**

- 4 fantasmas definidos en `GHOST_STARTS` (`src/js/maze.js`) con `kind`: `blinky`, `pinky`, `inky`, `clyde`.
- Personalidades clásicas en `decideGhost` (`src/js/game.js`):
  - `blinky`: persigue directo la celda de Pac-Man.
  - `pinky`: apunta a 4 celdas delante de Pac-Man según su dirección.
  - `inky`: apunta al punto reflejado 2 celdas delante de Pac-Man, duplicado desde Blinky (vector Blinky→reflejo).
  - `clyde`: persigue como Blinky si está a más de 8 celdas; si está a 8 o menos, va a su esquina de dispersión.
- Salida escalonada de la caseta por tiempo: 0s, 2s, 4s, 6s.
- Alternancia global scatter/chase: 7s dispersos hacia su esquina, 20s persiguiendo, cíclico.
- `blinky` algo más rápido: `speed` 0.11; los demás 0.1.
- Colores por `kind` en `render.js`: blinky rojo `#ff0000`, pinky rosa `#ffb8ff`, inky cian `#00ffff`, clyde naranja `#ffb852`.

**Fuera de alcance (para futuras specs):**

- Power-pellets y modo asustado (fantasmas comestibles).
- Frutas y bonus.
- Aumento de dificultad por nivel.

## Modelo de datos

```js
// maze.js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'blinky', exitDelay: 0 },   // dentro de la pen
  { x: 14, y: 14, kind: 'pinky',  exitDelay: 120 }, // frames (2s a 60fps)
  { x: 12, y: 14, kind: 'inky',   exitDelay: 240 },
  { x: 15, y: 14, kind: 'clyde',  exitDelay: 360 },
];
const SCATTER_CORNERS = {
  blinky: { x: 25, y: 0 }, pinky: { x: 2, y: 0 },
  inky:   { x: 27, y: 30 }, clyde: { x: 0, y: 30 },
};
```

```js
// game.js — por fantasma (ampliación del objeto existente)
{
  x, y, dir, speed, kind,
  inPen: true,        // aún dentro de la caseta
  exitTimer: exitDelay,
}

// game.js — estado global de la partida
{
  mode: 'scatter',    // 'scatter' | 'chase'
  modeTimer: 420,     // frames restantes del modo actual
}
```

## Plan de implementación

1. Ampliar `GHOST_STARTS` en `src/js/maze.js` con los 4 kinds, `exitDelay` y exportar `SCATTER_CORNERS`. Manual: al cargar no hay errores de consola.
2. En `createGame` (`src/js/game.js`): copiar `kind`, `speed` (blinky 0.11, resto 0.1), `inPen`, `exitTimer`; inicializar `game.mode` y `game.modeTimer`.
3. Implementar salida de la caseta: fantasmas con `inPen` no se mueven por el laberinto; al llegar `exitTimer` a 0 salen por la puerta (celda `3`, ya transitable para ghosts) y quedan libres. Manual: al iniciar se ve cómo salen uno a uno.
4. Implementar timer global scatter/chase en `update`: 420 frames scatter, 1200 frames chase, cíclico. Al cambiar de modo, cada fantasma invierte su dirección (como el arcade).
5. Reescribir `decideGhost`: target según modo y `kind` (greedy por distancia Manhattan sobre `choices`, igual que el `hunter` actual). Manual: Blinky acosa constantemente; Pinky corta el paso; Inky flanquea; Clyde alterna acoso y retirada.
6. Actualizar `resetPositions` para restaurar `inPen`/`exitTimer` al perder una vida, y reiniciar `mode`/`modeTimer`.
7. En `src/js/render.js`: color por `kind` (map `GHOST_COLORS` keyed por kind, no por índice).

## Criterios de aceptación

- [ ] No hay errores en la consola al cargar `src/index.html`.
- [ ] Se ven 4 fantasmas con colores rojo, rosa, cian y naranja.
- [ ] Los fantasmas salen de la caseta escalonados (uno cada ~2s), no los 4 a la vez.
- [ ] Blinky (rojo) persigue directamente a Pac-Man de forma persistente y es perceptiblemente más rápido.
- [ ] Pinky (rosa) tiende a cortar el paso apuntando delante de Pac-Man.
- [ ] Inky (cian) flanquea usando la posición de Blinky.
- [ ] Clyde (naranja) se aleja cuando está a menos de 8 celdas de Pac-Man.
- [ ] A intervalos visibles los 4 fantasmas se dispersan hacia sus esquinas y luego vuelven a perseguir.
- [ ] Perder una vida restaura fantasmas a la caseta con sus retardos y el ciclo de modos se reinicia.
- [ ] Ganar/perder el juego sigue funcionando igual (overlays GANASTE/PERDISTE).

## Decisiones

- **Sí:** personalidades clásicas del arcade. Comportamiento probado, diferencias visibles entre fantasmas.
- **Sí:** Blinky a 0.11 y resto a 0.1. Refuerza el rol agresivo pedido por el usuario sin desequilibrar.
- **Sí:** alternancia scatter/chase simple (7s/20s fija). Sin ella Blinky hace el juego injusto.
- **Sí:** salida escalonada por frames (0/120/240/360). Simple y fiel al arcade.
- **Sí:** color por `kind` en render. Inmune al orden del array.
- **No:** power-pellets y modo asustado. No existen hoy; van en su propia spec.
- **No:** temporizadores de scatter decrecientes por nivel ni fases avanzadas del arcade. Sobreingeniería para esta etapa.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Fantasmas atascados en la puerta o la pen al salir | Ruta de salida fija simple: subir a la celda sobre la puerta; los door-cells ya son transitables para ghosts. |
| Inky necesita referencia a Blinky dentro de `decideGhost` | Se accede vía `game.ghosts[0]` validando `kind === 'blinky'`. |
| Targets fuera del laberinto (esquinas, fila del túnel) | El greedy solo compara distancias Manhattan; nunca "entra" al target, no requiere que sea transitable. |

## Lo que **no** está en esta spec

- Power-pellets y fantasmas comestibles.
- Frutas, niveles progresivos, aumento de dificultad.
- Sonidos.

Cada uno de esos, si llega, va en su propia spec.
