import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHARACTERS, portraitSVG } from '../src/portraits.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('all local assets referenced by index.html exist', () => {
  const html = read('index.html');
  const references = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)]
    .map((match) => match[1])
    .filter((path) => path !== './');
  assert.ok(references.length >= 3);
  for (const path of references) {
    assert.equal(existsSync(new URL(path, root)), true, path);
  }
  assert.equal(/(?:src|href)="https?:\/\//.test(html), false, 'index.html should not load external assets');
});

test('the interface contains the board, controls, and accessible dialogs', () => {
  const html = read('index.html');
  for (const id of [
    'board',
    'character-list',
    'level-list',
    'shield-button',
    'scan-button',
    'help-dialog',
    'result-dialog',
    'easter-dialog',
    'fx-canvas',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /aria-labelledby="easter-title"/);
  assert.match(html, /BŰNVADÁSZOK/);
  assert.match(html, /Toroczkai László/);
});

test('the easter egg listens for the normalized Hungarian slogan', () => {
  const app = read('src/app.js');
  assert.match(app, /normalizeText\('Bűnvadászok Van'\)/);
  assert.match(app, /portraitSVG\('toroczkai'\)/);
  assert.match(app, /keywordBuffer/);
  assert.match(app, /showEasterEgg/);
});

test('all requested public figures have original vector portraits', () => {
  const expected = ['Orbán Viktor', 'Seszták Miklós', 'Gyurcsány Ferenc', 'Magyar Péter', 'Toroczkai László'];
  assert.deepEqual(CHARACTERS.map((character) => character.name), expected);
  for (const character of CHARACTERS) {
    const svg = portraitSVG(character.id);
    assert.match(svg, /^<svg/);
    assert.match(svg, new RegExp(character.name));
    assert.match(svg, /linearGradient/);
  }
  assert.notEqual(portraitSVG('orban'), portraitSVG('orban'), 'gradient IDs should be unique');
});

test('the game has no runtime package dependencies', () => {
  const packageJson = JSON.parse(read('package.json'));
  assert.equal(packageJson.dependencies, undefined);
  assert.equal(packageJson.devDependencies, undefined);
  assert.equal(packageJson.scripts.test, 'node --test tests/*.test.js');
});
