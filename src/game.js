export const LEVELS = Object.freeze([
  Object.freeze({
    id: 'quick',
    name: 'Coffee Break',
    tagline: 'Small field. Questionable confidence.',
    rows: 9,
    cols: 9,
    mines: 10,
    scans: 2,
    shields: 1,
    cellSize: 48,
  }),
  Object.freeze({
    id: 'classic',
    name: 'Parliament Panic',
    tagline: 'More debating. More detonating.',
    rows: 12,
    cols: 16,
    mines: 28,
    scans: 2,
    shields: 1,
    cellSize: 42,
  }),
  Object.freeze({
    id: 'expert',
    name: 'Total Meltdown',
    tagline: 'A serious lack of personal space.',
    rows: 16,
    cols: 24,
    mines: 70,
    scans: 1,
    shields: 1,
    cellSize: 36,
  }),
  Object.freeze({
    id: 'chaos',
    name: 'Absolute Chaos',
    tagline: 'For people who read terms and conditions.',
    rows: 20,
    cols: 30,
    mines: 160,
    scans: 1,
    shields: 1,
    cellSize: 32,
  }),
]);

export const DEFAULT_LEVEL = 'classic';

export function getLevel(levelId) {
  const level = LEVELS.find((item) => item.id === levelId);
  if (!level) throw new RangeError(`Unknown level: ${levelId}`);
  return level;
}

export function createGame(levelId = DEFAULT_LEVEL, seed = Date.now()) {
  return createCustomGame(getLevel(levelId), seed);
}

export function createCustomGame(config, seed = 1) {
  const { rows, cols, mines } = config;
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError('Board dimensions must be positive integers.');
  }
  if (!Number.isInteger(mines) || mines < 0 || mines >= rows * cols) {
    throw new RangeError('Mines must be a non-negative integer below the cell count.');
  }

  const normalizedSeed = Number(seed) >>> 0;
  return {
    id: config.id ?? 'custom',
    name: config.name ?? 'Custom field',
    rows,
    cols,
    mines,
    cellSize: config.cellSize ?? 42,
    initialScans: config.scans ?? 0,
    initialShields: config.shields ?? 0,
    scans: config.scans ?? 0,
    shields: config.shields ?? 0,
    shieldActive: false,
    seed: normalizedSeed,
    rngState: normalizedSeed,
    cells: Array.from({ length: rows * cols }, (_, index) => ({
      index,
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
      exploded: false,
      defused: false,
      wrong: false,
      scan: null,
    })),
    minesPlaced: false,
    status: 'ready',
    startedAt: null,
    endedAt: null,
    revealedCount: 0,
    flagsUsed: 0,
    moves: 0,
  };
}

export function getNeighbors(game, index) {
  assertIndex(game, index);
  const row = Math.floor(index / game.cols);
  const col = index % game.cols;
  const neighbors = [];

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let colOffset = -1; colOffset <= 1; colOffset += 1) {
      if (rowOffset === 0 && colOffset === 0) continue;
      const nextRow = row + rowOffset;
      const nextCol = col + colOffset;
      if (nextRow < 0 || nextRow >= game.rows || nextCol < 0 || nextCol >= game.cols) continue;
      neighbors.push(nextRow * game.cols + nextCol);
    }
  }

  return neighbors;
}

export function revealCell(game, index, now = Date.now()) {
  assertIndex(game, index);
  if (game.status === 'won' || game.status === 'lost') return [];
  const cell = game.cells[index];
  if (cell.revealed || cell.flagged) return [];

  if (!game.minesPlaced) placeMines(game, index);
  startGame(game, now);
  game.moves += 1;

  if (cell.mine) {
    if (game.shieldActive) {
      game.shieldActive = false;
      cell.revealed = true;
      cell.defused = true;
      return [{ type: 'shield', index }];
    }

    cell.revealed = true;
    cell.exploded = true;
    game.status = 'lost';
    game.endedAt = now;
    const mineIndices = [];

    for (const item of game.cells) {
      item.wrong = item.flagged && !item.mine;
      if (item.mine) {
        item.revealed = true;
        mineIndices.push(item.index);
      }
    }

    return [
      { type: 'boom', index },
      { type: 'loss', indices: mineIndices },
    ];
  }

  const revealed = revealSafeArea(game, index);
  const events = [{ type: 'reveal', indices: revealed }];
  if (checkWin(game)) {
    game.status = 'won';
    game.endedAt = now;
    for (const item of game.cells) {
      if (item.mine && !item.flagged) {
        item.flagged = true;
        game.flagsUsed += 1;
      }
    }
    events.push({ type: 'win', indices: revealed });
  }
  return events;
}

export function toggleFlag(game, index) {
  assertIndex(game, index);
  if (game.status === 'won' || game.status === 'lost') return [];
  const cell = game.cells[index];
  if (cell.revealed) return [];

  cell.flagged = !cell.flagged;
  game.flagsUsed += cell.flagged ? 1 : -1;
  return [{ type: cell.flagged ? 'flag' : 'unflag', index }];
}

export function chordCell(game, index, now = Date.now()) {
  assertIndex(game, index);
  if (game.status !== 'playing') return [];
  const cell = game.cells[index];
  if (!cell.revealed || cell.mine || cell.adjacent === 0) return [];

  const neighbors = getNeighbors(game, index);
  const flagged = neighbors.filter((neighbor) => game.cells[neighbor].flagged).length;
  if (flagged !== cell.adjacent) return [{ type: 'blocked', index }];

  const events = [];
  for (const neighbor of neighbors) {
    const neighborCell = game.cells[neighbor];
    if (neighborCell.revealed || neighborCell.flagged) continue;
    events.push(...revealCell(game, neighbor, now));
    if (game.status === 'lost' || game.status === 'won') break;
  }
  return events;
}

export function activateShield(game) {
  if (game.status !== 'ready' && game.status !== 'playing') return [];
  if (game.shields < 1 || game.shieldActive) return [];
  game.shields -= 1;
  game.shieldActive = true;
  return [{ type: 'shield-armed' }];
}

export function scanArea(game, index) {
  assertIndex(game, index);
  if (game.status !== 'playing' || game.scans < 1) return [];
  const cell = game.cells[index];
  if (cell.revealed || cell.flagged) return [];

  const row = Math.floor(index / game.cols);
  const col = index % game.cols;
  const indices = [];
  let count = 0;

  for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
    for (let colOffset = -2; colOffset <= 2; colOffset += 1) {
      const nextRow = row + rowOffset;
      const nextCol = col + colOffset;
      if (nextRow < 0 || nextRow >= game.rows || nextCol < 0 || nextCol >= game.cols) continue;
      const nextIndex = nextRow * game.cols + nextCol;
      indices.push(nextIndex);
      if (game.cells[nextIndex].mine) count += 1;
    }
  }

  game.scans -= 1;
  game.moves += 1;
  cell.scan = { count };
  return [{ type: 'scan', index, count, indices }];
}

export function getElapsedSeconds(game, now = Date.now()) {
  if (game.startedAt === null) return 0;
  const end = game.endedAt ?? now;
  return Math.max(0, Math.floor((end - game.startedAt) / 1000));
}

export function getProgress(game) {
  const safeCells = game.rows * game.cols - game.mines;
  return safeCells === 0 ? 1 : game.revealedCount / safeCells;
}

function placeMines(game, safeIndex) {
  const safeZone = new Set([safeIndex, ...getNeighbors(game, safeIndex)]);
  let candidates = game.cells
    .map((cell) => cell.index)
    .filter((index) => !safeZone.has(index));

  if (candidates.length < game.mines) {
    candidates = game.cells.map((cell) => cell.index).filter((index) => index !== safeIndex);
  }
  if (candidates.length < game.mines) {
    throw new RangeError('Not enough cells to place mines while keeping the first click safe.');
  }

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random(game) * (index + 1));
    [candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]];
  }

  for (let index = 0; index < game.mines; index += 1) {
    game.cells[candidates[index]].mine = true;
  }
  game.minesPlaced = true;
  recomputeAdjacent(game);
}

function recomputeAdjacent(game) {
  for (const cell of game.cells) {
    cell.adjacent = getNeighbors(game, cell.index)
      .filter((index) => game.cells[index].mine).length;
  }
}

function revealSafeArea(game, startIndex) {
  const revealed = [];
  const queue = [startIndex];
  const queued = new Set(queue);

  while (queue.length > 0) {
    const index = queue.shift();
    const cell = game.cells[index];
    if (cell.revealed || cell.flagged || cell.mine) continue;

    cell.revealed = true;
    cell.scan = null;
    game.revealedCount += 1;
    revealed.push(index);

    if (cell.adjacent === 0) {
      for (const neighbor of getNeighbors(game, index)) {
        if (!queued.has(neighbor)) {
          queued.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
  }

  return revealed;
}

function checkWin(game) {
  return game.revealedCount === game.rows * game.cols - game.mines;
}

function startGame(game, now) {
  if (game.status !== 'ready') return;
  game.status = 'playing';
  game.startedAt = now;
}

function random(game) {
  game.rngState = (game.rngState + 0x6d2b79f5) >>> 0;
  let value = game.rngState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

function assertIndex(game, index) {
  if (!Number.isInteger(index) || index < 0 || index >= game.cells.length) {
    throw new RangeError(`Invalid cell index: ${index}`);
  }
}
