// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const BLINKY_SPEED = 0.11;  // blinky, algo mas rapido que el resto

const SCATTER_FRAMES = 420; // 7s a 60fps
const CHASE_FRAMES = 1200;   // 20s a 60fps

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: g.kind === 'blinky' ? BLINKY_SPEED : GHOST_SPEED,
      kind: g.kind,
      inPen: true,
      exitTimer: g.exitDelay,
    } ) ),
    mode: 'scatter', // 'scatter' | 'chase'
    modeTimer: SCATTER_FRAMES,
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

// Target de un fantasma segun el modo global y su personalidad.
function ghostTarget( game, g ) {
  const p = game.pacman;
  const px = Math.round( p.x );
  const py = Math.round( p.y );

  if ( game.mode === 'scatter' ) return SCATTER_CORNERS[ g.kind ];

  switch ( g.kind ) {
    case 'blinky':
      // Persigue directo la celda de Pac-Man.
      return { x: px, y: py };
    case 'pinky': {
      // 4 celdas delante de Pac-Man segun su direccion.
      const d = DIRS[ p.dir ];
      return { x: px + d.x * 4, y: py + d.y * 4 };
    }
    case 'inky': {
      // Punto reflejado 2 celdas delante de Pac-Man, duplicado desde Blinky.
      const d = DIRS[ p.dir ];
      const ax = px + d.x * 2;
      const ay = py + d.y * 2;
      const blinky = game.ghosts.find( ( b ) => b.kind === 'blinky' );
      if ( !blinky ) return { x: ax, y: ay };
      const bx = Math.round( blinky.x );
      const by = Math.round( blinky.y );
      return { x: ax + ( ax - bx ), y: ay + ( ay - by ) };
    }
    case 'clyde': {
      // Persigue como Blinky a mas de 8 celdas; si no, va a su esquina.
      const dist =
        Math.abs( Math.round( g.x ) - px ) + Math.abs( Math.round( g.y ) - py );
      if ( dist > 8 ) return { x: px, y: py };
      return SCATTER_CORNERS.clyde;
    }
    default:
      return { x: px, y: py };
  }
}

function decideGhost( game, g ) {
  const grid = game.grid;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // Greedy por distancia Manhattan hacia el target del modo/kind.
  const target = ghostTarget( game, g );
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const nx = g.x + d.x;
    const ny = g.y + d.y;
    const dist = Math.abs( nx - target.x ) + Math.abs( ny - target.y );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

// Salida escalonada de la caseta. Mientras inPen, el fantasma espera su
// exitTimer; al llegar a 0 recorre una ruta fija: centrarse en la columna de
// la puerta (13) y subir hasta la celda sobre la puerta (fila 11).
function moveGhostInPen( game, g ) {
  if ( g.exitTimer > 0 ) {
    g.exitTimer--;
    return;
  }
  const DOOR_X = 13;
  const EXIT_Y = 11;
  if ( g.x < DOOR_X ) {
    g.dir = 'right';
    g.x = Math.min( DOOR_X, g.x + g.speed );
  } else if ( g.x > DOOR_X ) {
    g.dir = 'left';
    g.x = Math.max( DOOR_X, g.x - g.speed );
  } else if ( g.y > EXIT_Y ) {
    g.dir = 'up';
    g.y = Math.max( EXIT_Y, g.y - g.speed );
  } else {
    // Libre: entra al laberinto persiguiendo hacia la izquierda.
    g.inPen = false;
    g.dir = 'left';
  }
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( g.inPen ) {
    moveGhostInPen( game, g );
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.inPen = true;
    g.exitTimer = GHOST_STARTS[ i ].exitDelay;
  } );
  // Reiniciar el ciclo global de modos.
  game.mode = 'scatter';
  game.modeTimer = SCATTER_FRAMES;
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

// Alternancia global scatter/chase. Al cambiar de modo cada fantasma invierte
// su direccion (como el arcade).
function updateMode( game ) {
  game.modeTimer--;
  if ( game.modeTimer > 0 ) return;
  if ( game.mode === 'scatter' ) {
    game.mode = 'chase';
    game.modeTimer = CHASE_FRAMES;
  } else {
    game.mode = 'scatter';
    game.modeTimer = SCATTER_FRAMES;
  }
  for ( const g of game.ghosts ) {
    if ( !g.inPen ) g.dir = OPPOSITE[ g.dir ];
  }
}

function update( game ) {
  updateMode( game );
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
