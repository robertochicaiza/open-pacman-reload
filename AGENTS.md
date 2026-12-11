# AGENTS.md

Vanilla JS/HTML/CSS Pac-Man clone. No build step, no bundler, no npm dependencies, no tests, no linter.

## Run

Open `src/index.html` directly in a browser, or serve the `src/` directory with any static server.

## Architecture (important)

Classic `<script>` tags, NOT ES modules. Files communicate via `window.*` globals, so script order in `src/index.html` is load-bearing and must stay:

1. `maze.js` — exports `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`
2. `game.js` — exports `createGame`, `update`, `DIRS`
3. `render.js` — exports `draw`
4. `main.js` — entry point; game loop, keyboard, overlay screens

Do not convert to ES modules or change load order without reason.

## Maze representation

- `MAZE_STR` in `maze.js` is 31 rows × 28 chars, parsed to a numeric grid: `1` wall, `2` dot, `3` ghost-pen door, `0` empty.
- `MAZE` is pristine and never mutated; each game copies it into `game.grid` (dots are eaten there). Keep this invariant.
- Door cells (`3`) block Pac-Man but not ghosts.
- Row 14 is the wrap-around tunnel.
- Maze is symmetric around the vertical axis between columns 13 and 14.

## Workflow

This repo is used to practice Spec Driven Development (see README.md). Repo-local skills `spec` and `spec-impl` live in `.agents/skills/` — for new features, prefer writing a spec before implementing.

Comments and UI text are in Spanish; keep that convention.
