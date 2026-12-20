import {
  DEFAULT_LEVEL,
  LEVELS,
  activateShield,
  chordCell,
  createGame,
  getElapsedSeconds,
  getProgress,
  revealCell,
  scanArea,
  toggleFlag,
} from './game.js';
import { CHARACTERS, getCharacter, portraitSVG } from './portraits.js';

const byId = (id) => document.getElementById(id);
const elements = {
  board: byId('board'),
  boardViewport: byId('board-viewport'),
  characterList: byId('character-list'),
  selectedCharacter: byId('selected-character'),
  levelList: byId('level-list'),
  newGame: byId('new-game-button'),
  face: byId('face-button'),
  mineCount: byId('mine-count'),
  timer: byId('timer'),
  levelName: byId('level-name'),
  progressLabel: byId('progress-label'),
  progressBar: byId('progress-bar'),
  status: byId('status-text'),
  shield: byId('shield-button'),
  shieldCount: byId('shield-count'),
  scan: byId('scan-button'),
  scanCount: byId('scan-count'),
  scanBanner: byId('scan-banner'),
  cancelScan: byId('cancel-scan-button'),
  feed: byId('event-feed'),
  bestTime: byId('best-time'),
  sound: byId('sound-button'),
  disco: byId('disco-button'),
  help: byId('help-button'),
  helpDialog: byId('help-dialog'),
  resultDialog: byId('result-dialog'),
  resultPortrait: byId('result-portrait'),
  resultKicker: byId('result-kicker'),
  resultTitle: byId('result-title'),
  resultDescription: byId('result-description'),
  resultStats: byId('result-stats'),
  resultRetry: byId('result-retry'),
  resultShare: byId('result-share'),
  easterDialog: byId('easter-dialog'),
  easterPortrait: byId('easter-portrait'),
  easterHint: byId('easter-hint'),
  surprise: byId('surprise-button'),
  toast: byId('toast'),
  canvas: byId('fx-canvas'),
};

const EASTER_PHRASE = normalizeText('Bűnvadászok Van');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const storedCharacter = storageGet('akna-character');
const storedLevel = storageGet('akna-level');

let selectedCharacter = CHARACTERS.some((character) => character.id === storedCharacter)
  ? storedCharacter
  : 'orban';
let selectedLevel = LEVELS.some((level) => level.id === storedLevel) ? storedLevel : DEFAULT_LEVEL;
let game;
let scanMode = false;
let soundEnabled = storageGet('akna-sound') !== 'off';
let audioContext;
let toastTimeout;
let resultTimeout;
let pressTimeout;
let suppressClickUntil = 0;
let keywordBuffer = '';
let currentFocusIndex = 0;
let feedItems = [];
let lastResult = null;
let particles = [];
let animationFrame = null;

function init() {
  applyCharacterPalette();
  renderCharacterList();
  renderSelectedCharacter();
  renderLevelList();
  renderFace();
  bindEvents();
  resizeCanvas();
  updateSoundButton();
  byId('copyright-year').textContent = new Date().getFullYear();
  newGame();
  window.setInterval(() => {
    elements.timer.textContent = formatTime(getElapsedSeconds(game));
  }, 250);
}

function newGame() {
  window.clearTimeout(resultTimeout);
  window.clearTimeout(pressTimeout);
  if (elements.resultDialog.open) elements.resultDialog.close();
  game = createGame(selectedLevel, createSeed());
  scanMode = false;
  feedItems = [];
  lastResult = null;
  currentFocusIndex = 0;
  buildBoard();
  renderFace();
  addFeed(`${game.name} protocol initialized.`, 'system');
  setStatus('First click is always safe. Make it count.');
  renderAllCells();
  updateHUD();
}

function buildBoard() {
  elements.board.innerHTML = '';
  elements.board.style.setProperty('--cols', game.cols);
  elements.board.style.setProperty('--rows', game.rows);
  elements.board.style.setProperty('--cell-size', `${game.cellSize}px`);
  elements.board.setAttribute('aria-rowcount', game.rows);
  elements.board.setAttribute('aria-colcount', game.cols);
  elements.board.classList.remove('shake', 'nudge');
  const fragment = document.createDocumentFragment();

  for (const cell of game.cells) {
    const row = Math.floor(cell.index / game.cols) + 1;
    const col = (cell.index % game.cols) + 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cell';
    button.dataset.index = cell.index;
    button.setAttribute('role', 'gridcell');
    button.setAttribute('aria-rowindex', row);
    button.setAttribute('aria-colindex', col);
    button.tabIndex = cell.index === 0 ? 0 : -1;
    button.innerHTML = '<span class="cell-content"></span>';
    fragment.append(button);
  }

  elements.board.append(fragment);
  elements.boardViewport.scrollTo({ top: 0, left: 0 });
}

function renderAllCells() {
  for (const cell of game.cells) renderCell(cell);
}

function renderCell(cell) {
  const element = elements.board.children[cell.index];
  if (!element) return;
  const classes = ['cell'];
  if (cell.revealed) classes.push('is-revealed');
  if (cell.flagged) classes.push('is-flagged');
  if (cell.revealed && cell.mine) classes.push('is-mine');
  if (cell.exploded) classes.push('is-exploded');
  if (cell.defused) classes.push('is-defused');
  if (cell.wrong) classes.push('has-wrong-flag');
  if (cell.scan && !cell.revealed) classes.push('has-scan');

  let content = '';
  if (cell.exploded) {
    content = icon('bomb');
  } else if (cell.defused) {
    content = icon('shield');
  } else if (cell.flagged) {
    content = icon('flag');
  } else if (cell.revealed && cell.mine) {
    content = icon('bomb');
  } else if (cell.revealed && cell.adjacent > 0) {
    content = `<span class="number-n${cell.adjacent}">${cell.adjacent}</span>`;
  } else if (cell.scan && !cell.revealed) {
    content = `<span class="scan-badge" title="${cell.scan.count} mines in this 5×5 zone">${cell.scan.count}</span>`;
  }

  const renderKey = `${classes.join(' ')}|${content}`;
  if (element.dataset.renderKey !== renderKey) {
    element.className = classes.join(' ');
    element.innerHTML = `<span class="cell-content">${content}</span>`;
    element.dataset.renderKey = renderKey;
  }

  const row = Math.floor(cell.index / game.cols) + 1;
  const col = (cell.index % game.cols) + 1;
  element.setAttribute('aria-label', `${cellAriaLabel(cell)}, row ${row}, column ${col}`);
  element.setAttribute('aria-disabled', game.status === 'won' || game.status === 'lost' ? 'true' : 'false');
}

function cellAriaLabel(cell) {
  if (cell.exploded) return 'Exploded mine';
  if (cell.defused) return 'Defused mine';
  if (cell.wrong) return 'Incorrect flag';
  if (cell.flagged) return 'Flagged hidden cell';
  if (cell.revealed && cell.mine) return 'Mine';
  if (cell.revealed && cell.adjacent > 0) return `${cell.adjacent} adjacent mines. Activate to chord`;
  if (cell.revealed) return 'Clear cell';
  if (cell.scan) return `Hidden cell. Scan found ${cell.scan.count} mines in the surrounding 5 by 5 zone`;
  return 'Hidden cell';
}

function renderCharacterList() {
  elements.characterList.innerHTML = CHARACTERS
    .filter((character) => character.id !== 'toroczkai')
    .map((character) => `
      <button class="character-button" type="button" data-character="${character.id}"
        aria-pressed="${character.id === selectedCharacter}" aria-label="Select ${character.name}"
        style="--character-color:${character.color}" title="${character.name}">
        ${portraitSVG(character.id, true)}<span>${character.code}</span>
      </button>`).join('');
}

function renderSelectedCharacter() {
  const character = getCharacter(selectedCharacter);
  elements.selectedCharacter.innerHTML = `
    <div class="selected-portrait">${portraitSVG(character.id, true)}</div>
    <div class="selected-copy">
      <small>Cosmetic companion</small>
      <strong>${character.name}</strong>
      <span>${character.role}. Purely cosmetic; no real-world quotes or claims.</span>
    </div>`;
}

function renderLevelList() {
  elements.levelList.innerHTML = LEVELS.map((level) => `
    <button class="level-button" type="button" data-level="${level.id}" aria-pressed="${level.id === selectedLevel}">
      <strong>${level.name}</strong><span class="level-mines">${level.mines} MINES</span>
      <small>${level.rows}×${level.cols} • ${level.tagline}</small>
    </button>`).join('');
}

function renderFace() {
  elements.face.innerHTML = portraitSVG(selectedCharacter, true);
}

function applyCharacterPalette() {
  const character = getCharacter(selectedCharacter);
  document.documentElement.style.setProperty('--accent', character.color);
  document.documentElement.style.setProperty('--accent-2', character.accent);
  document.documentElement.style.setProperty('--accent-soft', hexToRgba(character.color, 0.12));
}

function selectCharacter(characterId) {
  selectedCharacter = characterId;
  storageSet('akna-character', characterId);
  applyCharacterPalette();
  renderCharacterList();
  renderSelectedCharacter();
  renderFace();
  playSound('click');
  const button = elements.characterList.querySelector(`[data-character="${characterId}"]`);
  button?.focus({ preventScroll: true });
}

function selectLevel(levelId) {
  selectedLevel = levelId;
  storageSet('akna-level', levelId);
  renderLevelList();
  newGame();
  playSound('click');
  const button = elements.levelList.querySelector(`[data-level="${levelId}"]`);
  button?.focus({ preventScroll: true });
}

function handleBoardClick(index) {
  if (Date.now() < suppressClickUntil) return;
  if (game.status === 'won' || game.status === 'lost') {
    showToast('This field is finished. Start a new game for more questionable decisions.');
    return;
  }

  const cell = game.cells[index];
  if (scanMode) {
    const events = scanArea(game, index);
    if (events.length === 0) {
      showToast('Scans work on hidden, unflagged cells after your first move.');
      playSound('error');
      return;
    }
    scanMode = false;
    setStatus(`Scan complete: ${events[0].count} mines in the 5×5 zone.`);
    processAction(events);
    return;
  }

  const events = cell.revealed && cell.adjacent > 0 && !cell.mine
    ? chordCell(game, index)
    : revealCell(game, index);
  processAction(events);
}

function handleFlag(index) {
  if (scanMode) {
    showToast('Cancel scan mode before placing flags.');
    return;
  }
  const events = toggleFlag(game, index);
  processAction(events);
}

function processAction(events) {
  if (events.length === 0) return;
  let scheduleResult = false;

  for (const event of events) {
    if (event.type === 'reveal') {
      playSound('reveal');
      if (event.indices.length > 1) addFeed(`Opened ${event.indices.length} connected cells.`, 'system');
    } else if (event.type === 'flag') {
      playSound('flag');
      addFeed('Flag planted. Confidence unknown.', 'system');
      setStatus('Flag planted. Right-click or press F to remove it.');
    } else if (event.type === 'unflag') {
      playSound('click');
      addFeed('Flag removed. The plot thickens.', 'system');
      setStatus('Flag removed. Choose wisely.');
    } else if (event.type === 'shield-armed') {
      playSound('power');
      addFeed('Veto Shield armed. One mine gets a second chance.', 'system');
      setStatus('Shield armed. Your next mine click will be defused.');
      showToast('VETO SHIELD ARMED — one detonation will be defused.');
    } else if (event.type === 'shield') {
      playSound('power');
      launchConfetti(65, boardOrigin(), ['#55e6ff', '#ffffff', getCharacter(selectedCharacter).color]);
      addFeed('Mine defused by the Veto Shield!', 'scan');
      setStatus('Mine defused! The shield is now spent.');
      showToast('CLOSE ONE — the Veto Shield defused that mine.');
    } else if (event.type === 'scan') {
      playSound('scan');
      addFeed(`Deep scan found ${event.count} mines in a 5×5 zone.`, 'scan');
      showToast(`DEEP SCAN: ${event.count} ${event.count === 1 ? 'MINE' : 'MINES'} IN THE 5×5 ZONE`);
    } else if (event.type === 'blocked') {
      playSound('error');
      setStatus('Chord blocked: adjacent flags must exactly match the number.');
      animateBoard('nudge');
    } else if (event.type === 'boom') {
      playSound('boom');
      launchConfetti(130, boardOrigin(), ['#ff5d73', '#ffcc66', '#ffffff']);
      addFeed('Mine detonated. The field wins this round.', 'danger');
      setStatus('Kaboom. The field wins this round.');
      animateBoard('shake');
    } else if (event.type === 'loss') {
      scheduleResult = true;
      lastResult = createResult(false);
    } else if (event.type === 'win') {
      playSound('win');
      launchConfetti(180, boardOrigin());
      addFeed('Field cleared! Excellent questionable decision-making.', 'system');
      setStatus('Field cleared! Absolutely unreasonable. Absolutely brilliant.');
      saveBestTime();
      scheduleResult = true;
      lastResult = createResult(true);
    }
  }

  renderAllCells();
  updateHUD();
  if (scheduleResult && lastResult) {
    resultTimeout = window.setTimeout(() => showResult(lastResult), reducedMotion ? 0 : 650);
  }
}

function updateHUD() {
  const remaining = game.mines - game.flagsUsed;
  elements.mineCount.textContent = remaining < 0
    ? `−${String(Math.abs(remaining)).padStart(2, '0')}`
    : String(remaining).padStart(2, '0');
  elements.timer.textContent = formatTime(getElapsedSeconds(game));
  elements.levelName.textContent = `${game.name} / ${game.rows}×${game.cols}`;
  const progress = Math.round(getProgress(game) * 100);
  elements.progressLabel.textContent = `${progress}% CLEARED`;
  elements.progressBar.style.width = `${progress}%`;
  elements.shieldCount.textContent = game.shieldActive ? 'ON' : game.shields;
  elements.shield.setAttribute('aria-pressed', String(game.shieldActive));
  elements.shield.disabled = game.shieldActive || game.shields < 1 || game.status === 'won' || game.status === 'lost';
  elements.scanCount.textContent = game.scans;
  elements.scan.setAttribute('aria-pressed', String(scanMode));
  elements.scan.disabled = game.scans < 1 || game.status === 'won' || game.status === 'lost';
  elements.scanBanner.classList.toggle('hidden', !scanMode);
  elements.face.classList.toggle('is-won', game.status === 'won');
  elements.face.classList.toggle('is-lost', game.status === 'lost');
  updateBestTime();
}

function toggleScanMode() {
  if (game.status === 'ready') {
    showToast('Make your first move before using Deep Scan.');
    playSound('error');
    return;
  }
  if (game.status !== 'playing') return;
  if (game.scans < 1) {
    showToast('No scans remaining on this field.');
    return;
  }
  scanMode = !scanMode;
  setStatus(scanMode ? 'Scan mode: choose a hidden cell to inspect its 5×5 zone.' : 'Scan mode cancelled. Back to questionable decisions.');
  playSound('click');
  updateHUD();
}

function armShield() {
  const events = activateShield(game);
  if (events.length === 0) {
    showToast(game.shieldActive ? 'The shield is already armed.' : 'No shields available on this field.');
    return;
  }
  processAction(events);
}

function createResult(won) {
  return {
    won,
    seconds: getElapsedSeconds(game),
    level: game.name,
    seed: game.seed,
  };
}

function showResult(result) {
  const character = getCharacter(selectedCharacter);
  elements.resultPortrait.innerHTML = portraitSVG(character.id);
  elements.resultKicker.textContent = result.won ? 'MISSION ACCOMPLISHED / MODERATELY' : 'FIELD REPORT / STRUCTURAL OOPS';
  elements.resultTitle.textContent = result.won ? 'FIELD CLEARED!' : 'KABOOM. TRAGIC.';
  elements.resultDescription.textContent = result.won
    ? 'Every safe cell is clear. The mines have been formally asked to leave.'
    : 'The field has won this round. Your vector companion has requested a rematch.';
  elements.resultStats.innerHTML = `<span>${formatTime(result.seconds)} SEC</span><span>${result.level}</span><span>SEED ${result.seed}</span>`;
  if (!elements.resultDialog.open) elements.resultDialog.showModal();
}

function saveBestTime() {
  const key = `akna-best-${game.id}`;
  const previous = Number(storageGet(key));
  const seconds = getElapsedSeconds(game);
  if (!previous || seconds < previous) storageSet(key, String(seconds));
}

function updateBestTime() {
  const best = Number(storageGet(`akna-best-${game.id}`));
  elements.bestTime.textContent = best > 0 ? `${formatTime(best)}s` : '—';
}

async function shareResult() {
  const result = lastResult ?? createResult(game.status === 'won');
  const text = `AKNA! Overdrive — ${result.level}\n${result.won ? 'Field cleared' : 'Detonated'} in ${result.seconds}s\nSeed: ${result.seed}\n${window.location.href}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    showToast('Result copied. Go inspire someone to make better decisions.');
  } catch {
    showToast('Copy failed. The mines remain undefeated.');
  }
}

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Copy command failed');
}

function addFeed(message, type = 'system') {
  feedItems.unshift({ message, type, time: getElapsedSeconds(game) });
  feedItems = feedItems.slice(0, 5);
  elements.feed.innerHTML = feedItems.map((item) => `
    <li class="${item.type}"><time>T+${formatTime(item.time)}</time>${item.message}</li>`).join('');
}

function setStatus(message) {
  elements.status.textContent = message;
}

function showToast(message) {
  window.clearTimeout(toastTimeout);
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  toastTimeout = window.setTimeout(() => elements.toast.classList.remove('show'), 3400);
}

function animateBoard(className) {
  elements.board.classList.remove('shake', 'nudge');
  void elements.board.offsetWidth;
  elements.board.classList.add(className);
  window.setTimeout(() => elements.board.classList.remove(className), 500);
}

function focusCell(index) {
  const bounded = Math.max(0, Math.min(game.cells.length - 1, index));
  currentFocusIndex = bounded;
  for (const [cellIndex, element] of Array.from(elements.board.children).entries()) {
    element.tabIndex = cellIndex === bounded ? 0 : -1;
  }
  elements.board.children[bounded]?.focus();
}

function handleBoardKeydown(event) {
  const index = Number(event.target.dataset.index);
  if (!Number.isInteger(index)) return;
  const row = Math.floor(index / game.cols);
  const col = index % game.cols;
  let nextIndex = null;

  if (event.key === 'ArrowLeft' && col > 0) nextIndex = index - 1;
  if (event.key === 'ArrowRight' && col < game.cols - 1) nextIndex = index + 1;
  if (event.key === 'ArrowUp' && row > 0) nextIndex = index - game.cols;
  if (event.key === 'ArrowDown' && row < game.rows - 1) nextIndex = index + game.cols;
  if (event.key === 'Home') nextIndex = row * game.cols;
  if (event.key === 'End') nextIndex = row * game.cols + game.cols - 1;
  if (nextIndex !== null) {
    event.preventDefault();
    focusCell(nextIndex);
  } else if (event.key.toLowerCase() === 'f') {
    event.preventDefault();
    handleFlag(index);
  } else if (event.key === 'Escape' && scanMode) {
    event.preventDefault();
    toggleScanMode();
  }
}

function handleGlobalKeydown(event) {
  if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === ' ' && normalizeText(keywordBuffer).endsWith(normalizeText('Bűnvadászok'))) {
      event.preventDefault();
    }
    keywordBuffer = `${keywordBuffer}${event.key}`.slice(-80);
    if (normalizeText(keywordBuffer).includes(EASTER_PHRASE)) {
      keywordBuffer = '';
      showEasterEgg();
      return;
    }
  }

  const target = event.target;
  const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable;
  const dialogOpen = Boolean(document.querySelector('dialog[open]'));
  if (isTyping || dialogOpen || event.ctrlKey || event.metaKey || event.altKey) return;

  if (event.key.toLowerCase() === 'r') {
    event.preventDefault();
    newGame();
    focusCell(0);
    showToast('Fresh field. Same questionable confidence.');
  } else if (event.key === '?') {
    event.preventDefault();
    elements.helpDialog.showModal();
  }
}

function showEasterEgg() {
  storageSet('akna-easter-egg', 'unlocked');
  elements.easterPortrait.innerHTML = portraitSVG('toroczkai');
  if (!elements.easterDialog.open) elements.easterDialog.showModal();
  playSound('win');
  launchConfetti(220);
  addFeed('Secret protocol unlocked: Bűnvadászok Van.', 'scan');
}

function surpriseMe() {
  const characters = CHARACTERS.filter((character) => character.id !== 'toroczkai');
  const nextCharacter = characters[Math.floor(Math.random() * characters.length)];
  const nextLevel = LEVELS[Math.floor(Math.random() * LEVELS.length)];
  selectedCharacter = nextCharacter.id;
  selectedLevel = nextLevel.id;
  storageSet('akna-character', selectedCharacter);
  storageSet('akna-level', selectedLevel);
  applyCharacterPalette();
  renderCharacterList();
  renderSelectedCharacter();
  renderLevelList();
  newGame();
  document.body.classList.add('disco-mode');
  elements.disco.setAttribute('aria-pressed', 'true');
  window.setTimeout(() => {
    document.body.classList.remove('disco-mode');
    elements.disco.setAttribute('aria-pressed', 'false');
  }, 1800);
  launchConfetti(150);
  playSound('power');
  showToast(`CHAOS CHOSE: ${nextCharacter.name} + ${nextLevel.name}`);
}

function toggleDisco() {
  const enabled = document.body.classList.toggle('disco-mode');
  elements.disco.setAttribute('aria-pressed', String(enabled));
  if (enabled) launchConfetti(100);
  playSound('click');
  showToast(enabled ? 'DISCO MODE: scientifically unnecessary.' : 'Disco mode off. Dignity partially restored.');
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  storageSet('akna-sound', soundEnabled ? 'on' : 'off');
  updateSoundButton();
  if (soundEnabled) playSound('click');
}

function updateSoundButton() {
  elements.sound.setAttribute('aria-pressed', String(soundEnabled));
  elements.sound.innerHTML = `${icon(soundEnabled ? 'sound' : 'muted')}<span>${soundEnabled ? 'Sound' : 'Muted'}</span>`;
  elements.sound.title = soundEnabled ? 'Mute sound' : 'Enable sound';
}

function playSound(name) {
  if (!soundEnabled) return;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext ??= new AudioContextClass();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  const patterns = {
    click: [[240, 0.035, 'square', 0.018, 0]],
    reveal: [[360, 0.045, 'sine', 0.025, 0], [520, 0.055, 'sine', 0.018, 0.035]],
    flag: [[180, 0.06, 'square', 0.025, 0], [260, 0.05, 'square', 0.018, 0.06]],
    error: [[120, 0.12, 'sawtooth', 0.025, 0]],
    power: [[220, 0.09, 'sine', 0.03, 0], [440, 0.09, 'sine', 0.03, 0.08], [660, 0.14, 'sine', 0.025, 0.16]],
    scan: [[740, 0.08, 'sine', 0.02, 0], [920, 0.12, 'sine', 0.02, 0.08]],
    boom: [[75, 0.35, 'sawtooth', 0.06, 0], [42, 0.45, 'square', 0.04, 0.04]],
    win: [[392, 0.12, 'square', 0.025, 0], [523, 0.12, 'square', 0.025, 0.11], [659, 0.12, 'square', 0.025, 0.22], [784, 0.24, 'square', 0.025, 0.33]],
  };
  for (const [frequency, duration, type, volume, delay] of patterns[name] ?? patterns.click) {
    tone(frequency, duration, type, volume, delay);
  }
}

function tone(frequency, duration, type, volume, delay) {
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  elements.canvas.width = Math.floor(window.innerWidth * ratio);
  elements.canvas.height = Math.floor(window.innerHeight * ratio);
  elements.canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
}

function launchConfetti(count = 100, origin = null, colors = null) {
  if (reducedMotion) return;
  const palette = colors ?? ['#d9ff43', '#ff5d73', '#55e6ff', '#a98bff', '#ffffff'];
  const start = origin ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
  for (let index = 0; index < count; index += 1) {
    particles.push({
      x: start.x,
      y: start.y,
      vx: (Math.random() - 0.5) * 18,
      vy: Math.random() * -13 - 3,
      gravity: Math.random() * 0.18 + 0.2,
      drag: Math.random() * 0.015 + 0.985,
      size: Math.random() * 8 + 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      life: 1,
      decay: Math.random() * 0.009 + 0.006,
    });
  }
  if (animationFrame === null) animationFrame = requestAnimationFrame(drawParticles);
}

function drawParticles() {
  const context = elements.canvas.getContext('2d');
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter((particle) => particle.life > 0 && particle.y < window.innerHeight + 40);

  for (const particle of particles) {
    particle.vx *= particle.drag;
    particle.vy = particle.vy * particle.drag + particle.gravity;
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.rotation += particle.spin;
    particle.life -= particle.decay;
    context.save();
    context.globalAlpha = Math.max(0, particle.life);
    context.translate(particle.x, particle.y);
    context.rotate(particle.rotation);
    context.fillStyle = particle.color;
    context.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.66);
    context.restore();
  }

  if (particles.length > 0) {
    animationFrame = requestAnimationFrame(drawParticles);
  } else {
    animationFrame = null;
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

function boardOrigin() {
  const rect = elements.board.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function bindEvents() {
  elements.characterList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-character]');
    if (button) selectCharacter(button.dataset.character);
  });
  elements.levelList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-level]');
    if (button) selectLevel(button.dataset.level);
  });
  elements.newGame.addEventListener('click', newGame);
  elements.face.addEventListener('click', newGame);
  elements.resultRetry.addEventListener('click', () => {
    newGame();
    focusCell(0);
  });
  elements.resultShare.addEventListener('click', shareResult);
  elements.surprise.addEventListener('click', surpriseMe);
  elements.shield.addEventListener('click', armShield);
  elements.scan.addEventListener('click', toggleScanMode);
  elements.cancelScan.addEventListener('click', toggleScanMode);
  elements.sound.addEventListener('click', toggleSound);
  elements.disco.addEventListener('click', toggleDisco);
  elements.help.addEventListener('click', () => elements.helpDialog.showModal());
  elements.easterHint.addEventListener('click', () => showToast('Type “Bűnvadászok Van” anywhere on your keyboard.'));

  elements.board.addEventListener('click', (event) => {
    const cell = event.target.closest('[data-index]');
    if (cell) handleBoardClick(Number(cell.dataset.index));
  });
  elements.board.addEventListener('contextmenu', (event) => {
    const cell = event.target.closest('[data-index]');
    if (!cell) return;
    event.preventDefault();
    handleFlag(Number(cell.dataset.index));
  });
  elements.board.addEventListener('keydown', handleBoardKeydown);
  elements.board.addEventListener('focusin', (event) => {
    const cell = event.target.closest('[data-index]');
    if (!cell) return;
    currentFocusIndex = Number(cell.dataset.index);
    for (const [index, element] of Array.from(elements.board.children).entries()) {
      element.tabIndex = index === currentFocusIndex ? 0 : -1;
    }
  });
  elements.board.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const cell = event.target.closest('[data-index]');
    if (!cell) return;
    const index = Number(cell.dataset.index);
    window.clearTimeout(pressTimeout);
    pressTimeout = window.setTimeout(() => {
      if (!game.cells[index].revealed) {
        suppressClickUntil = Date.now() + 900;
        handleFlag(index);
        navigator.vibrate?.(35);
      }
    }, 550);
  });
  const cancelPress = () => window.clearTimeout(pressTimeout);
  elements.board.addEventListener('pointerup', cancelPress);
  elements.board.addEventListener('pointercancel', cancelPress);
  elements.board.addEventListener('pointerleave', cancelPress);

  document.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('resize', resizeCanvas);
  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => byId(button.dataset.close).close());
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
}

function createSeed() {
  if (window.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    window.crypto.getRandomValues(values);
    return values[0];
  }
  return Math.floor(Math.random() * 4294967295);
}

function formatTime(seconds) {
  return String(seconds).padStart(3, '0');
}

function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '');
  const number = Number.parseInt(value, 16);
  const red = (number >> 16) & 255;
  const green = (number >> 8) & 255;
  const blue = number & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function storageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return undefined;
  }
  return undefined;
}

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

init();
