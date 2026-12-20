import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  activateShield,
  chordCell,
  createCustomGame,
  createGame,
  getElapsedSeconds,
  getNeighbors,
  getProgress,
  revealCell,
  scanArea,
  toggleFlag,
} from '../src/game.js';

function manualGame({ rows = 3, cols = 3, mineIndices = [0], scans = 0, shields = 0 } = {}) {
  const game = createCustomGame({
    rows,
    cols,
    mines: mineIndices.length,
    scans,
    shields,
  }, 123);
  game.minesPlaced = true;
  game.status = 'playing';
  game.startedAt = 1000;
  for (const index of mineIndices) game.cells[index].mine = true;
  for (const cell of game.cells) {
    cell.adjacent = getNeighbors(game, cell.index)
      .filter((index) => game.cells[index].mine).length;
  }
  return game;
}

test('all levels have valid dimensions and mine counts', () => {
  for (const level of LEVELS) {
    assert.ok(level.rows > 0);
    assert.ok(level.cols > 0);
    assert.ok(level.mines > 0);
    assert.ok(level.mines < level.rows * level.cols);
    const game = createGame(level.id, 99);
    assert.equal(game.cells.length, level.rows * level.cols);
    assert.equal(game.mines, level.mines);
  }
});

test('first click and its neighbors are safe on every level', () => {
  for (const level of LEVELS) {
    const game = createGame(level.id, 12345);
    const index = Math.floor(game.cells.length / 2);
    revealCell(game, index, 1000);
    assert.equal(game.cells[index].mine, false, level.id);
    for (const neighbor of getNeighbors(game, index)) {
      assert.equal(game.cells[neighbor].mine, false, `${level.id} neighbor ${neighbor}`);
    }
    assert.equal(game.cells.filter((cell) => cell.mine).length, level.mines);
    assert.equal(game.minesPlaced, true);
    assert.equal(game.startedAt, 1000);
  }
});

test('the same seed and first click produce the same minefield', () => {
  const first = createGame('classic', 777);
  const second = createGame('classic', 777);
  revealCell(first, 50, 1000);
  revealCell(second, 50, 1000);
  const mines = (game) => game.cells.filter((cell) => cell.mine).map((cell) => cell.index);
  assert.deepEqual(mines(first), mines(second));
});

test('flags prevent reveals and can be removed', () => {
  const game = createGame('quick', 10);
  assert.equal(toggleFlag(game, 0)[0].type, 'flag');
  assert.equal(game.flagsUsed, 1);
  assert.deepEqual(revealCell(game, 0), []);
  assert.equal(game.minesPlaced, false);
  assert.equal(toggleFlag(game, 0)[0].type, 'unflag');
  assert.equal(game.flagsUsed, 0);
  revealCell(game, 0, 1000);
  assert.equal(game.cells[0].revealed, true);
});

test('zero-cell flood reveal clears all safe cells and wins', () => {
  const game = manualGame({ rows: 3, cols: 3, mineIndices: [8] });
  const events = revealCell(game, 0, 2000);
  assert.equal(game.revealedCount, 8);
  assert.equal(game.status, 'won');
  assert.equal(game.endedAt, 2000);
  assert.equal(game.cells[8].flagged, true);
  assert.equal(game.flagsUsed, 1);
  assert.equal(getProgress(game), 1);
  assert.ok(events.some((event) => event.type === 'win'));
});

test('hitting an unshielded mine loses and reveals the field', () => {
  const game = manualGame({ rows: 2, cols: 2, mineIndices: [3] });
  revealCell(game, 0, 1500);
  const events = revealCell(game, 3, 2500);
  assert.equal(game.status, 'lost');
  assert.equal(game.cells[3].exploded, true);
  assert.equal(game.cells[3].revealed, true);
  assert.equal(game.endedAt, 2500);
  assert.ok(events.some((event) => event.type === 'boom'));
  assert.ok(events.some((event) => event.type === 'loss'));
});

test('incorrect flags are marked on a loss', () => {
  const game = manualGame({ rows: 2, cols: 2, mineIndices: [3] });
  toggleFlag(game, 0);
  revealCell(game, 1, 1500);
  revealCell(game, 3, 2500);
  assert.equal(game.cells[0].wrong, true);
  assert.equal(game.cells[3].wrong, false);
});

test('an armed shield defuses one mine and allows a later win', () => {
  const game = manualGame({ rows: 2, cols: 2, mineIndices: [3], shields: 1 });
  assert.equal(activateShield(game)[0].type, 'shield-armed');
  assert.equal(game.shields, 0);
  assert.equal(game.shieldActive, true);
  revealCell(game, 0, 1500);
  const events = revealCell(game, 3, 2000);
  assert.equal(events[0].type, 'shield');
  assert.equal(game.cells[3].defused, true);
  assert.equal(game.shieldActive, false);
  assert.equal(game.status, 'playing');
  revealCell(game, 1, 2500);
  revealCell(game, 2, 3000);
  assert.equal(game.status, 'won');
});

test('deep scan counts mines in a clipped 5x5 area and is limited', () => {
  const game = manualGame({ rows: 5, cols: 5, mineIndices: [0, 4, 20, 24], scans: 1 });
  const events = scanArea(game, 12);
  assert.equal(events[0].type, 'scan');
  assert.equal(events[0].count, 4);
  assert.equal(events[0].indices.length, 25);
  assert.equal(game.cells[12].scan.count, 4);
  assert.equal(game.scans, 0);
  assert.deepEqual(scanArea(game, 11), []);
});

test('deep scan counts only the visible area at an edge', () => {
  const game = manualGame({ rows: 5, cols: 5, mineIndices: [0, 4, 20, 24], scans: 1 });
  const events = scanArea(game, 0);
  assert.equal(events[0].count, 1);
  assert.equal(events[0].indices.length, 9);
});

test('chord is blocked until flags match and then reveals neighbors', () => {
  const game = manualGame({ rows: 3, cols: 3, mineIndices: [0] });
  game.cells[4].revealed = true;
  game.revealedCount = 1;
  assert.equal(chordCell(game, 4, 1500)[0].type, 'blocked');
  assert.equal(game.revealedCount, 1);
  toggleFlag(game, 0);
  const events = chordCell(game, 4, 2000);
  assert.equal(game.status, 'won');
  assert.ok(events.some((event) => event.type === 'reveal'));
  assert.ok(events.some((event) => event.type === 'win'));
});

test('chording with an incorrect flag can detonate a mine', () => {
  const game = manualGame({ rows: 2, cols: 2, mineIndices: [3] });
  game.cells[0].revealed = true;
  game.revealedCount = 1;
  toggleFlag(game, 1);
  chordCell(game, 0, 2000);
  assert.equal(game.status, 'lost');
  assert.equal(game.cells[3].exploded, true);
});

test('timer excludes time after a game ends', () => {
  const game = manualGame({ rows: 2, cols: 2, mineIndices: [3] });
  assert.equal(getElapsedSeconds(game, 3500), 2);
  game.status = 'lost';
  game.endedAt = 5000;
  assert.equal(getElapsedSeconds(game, 9000), 4);
  const fresh = createGame('quick', 1);
  assert.equal(getElapsedSeconds(fresh, 9000), 0);
});

test('invalid custom boards are rejected', () => {
  assert.throws(() => createCustomGame({ rows: 0, cols: 2, mines: 0 }), RangeError);
  assert.throws(() => createCustomGame({ rows: 2, cols: 2, mines: 4 }), RangeError);
  const game = createGame('quick', 1);
  assert.throws(() => revealCell(game, -1), RangeError);
  assert.throws(() => revealCell(game, game.cells.length), RangeError);
});
