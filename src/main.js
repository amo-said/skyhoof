// Menus, saving progress, and controls (swipes on phones, arrows on keyboards and TV remotes).
import { Game } from './game.js';
import { getTheme } from './themes.js';
import { START_HEARTS } from './level.js';
import { sfx, startMusic, stopMusic, setMuted, isMuted, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'skyhoof.save.v1';
const LEVELS_SHOWN = 18;

// ------------------------------------------------------------ save data
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.heaven && s.hell) return s;
  } catch (e) { /* ignore */ }
  return { heaven: { unlocked: 1, best: {} }, hell: { unlocked: 1, best: {} }, muted: false };
}
const save = loadSave();
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const totalOf = (m) => Object.values(save[m].best).reduce((a, b) => a + b, 0);
setMuted(!!save.muted);

// ------------------------------------------------------------ game
let mode = 'heaven';
let levelNum = 1;
let lastInput = 'touch';
let hintTimer = null;

const game = new Game($('game'), {
  onCollect(n) {
    $('hud-count').textContent = n;
    const pill = $('hud-stars');
    pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
  },
  onHearts(h, lost) {
    $('hud-hearts').textContent = '❤️'.repeat(Math.max(0, h)) + '🤍'.repeat(Math.max(0, START_HEARTS - h));
    if (lost) {
      const f = $('flash'); f.style.opacity = 0.45;
      setTimeout(() => { f.style.opacity = 0; }, 120);
      if (navigator.vibrate) navigator.vibrate(120);
    }
  },
  onProgress(p) { $('hud-progress').style.width = (p * 100).toFixed(1) + '%'; },
  onHint(kind) { showHint(hintText(kind), 2200); },
  onComplete(count, total, hearts) {
    stopMusic();
    const b = save[mode];
    b.best[levelNum] = Math.max(b.best[levelNum] || 0, count);
    b.unlocked = Math.max(b.unlocked, levelNum + 1);
    writeSave();
    const th = getTheme(mode);
    $('complete-title').textContent = `Level ${levelNum} complete!`;
    $('complete-score').textContent = `${th.collectIcon} ${count} / ${total}   ${'❤️'.repeat(hearts)}`;
    showScreen('scr-complete');
  },
  onGameOver() {
    stopMusic();
    sfx.lose();
    showScreen('scr-over');
  },
});

function hintText(kind) {
  const touch = lastInput === 'touch';
  const up = touch ? 'Swipe ⬆' : 'Press ⬆';
  const down = touch ? 'Swipe ⬇' : 'Press ⬇';
  const side = touch ? 'Swipe ⬅ ➡' : 'Press ⬅ ➡';
  const hell = mode === 'hell';
  switch (kind) {
    case 'fence': return `${up} to jump!`;
    case 'gate': return `${down} to slide!`;
    case 'cloud': return hell ? `${up}: jump on the smoke!` : `${up}: jump on the cloud!`;
    case 'spring': return 'Run onto the springboard!';
    case 'hazard': return hell ? `Lava! ${side}` : `Giant plant! ${side}`;
    default: return '';
  }
}

function showHint(text, ms) {
  const h = $('hint');
  h.textContent = text;
  h.classList.remove('hidden');
  h.style.animation = 'none'; void h.offsetWidth; h.style.animation = '';
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.classList.add('hidden'), ms);
}

// ------------------------------------------------------------ screens
const SCREENS = ['scr-title', 'scr-levels', 'scr-how', 'scr-pause', 'scr-complete', 'scr-over'];
let current = 'scr-title';

function showScreen(id) {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  current = id;
  const playing = id === null;
  $('hud').classList.toggle('hidden', !(playing || ['scr-pause', 'scr-complete', 'scr-over'].includes(id)));
  if (id) focusFirst();
}

function focusFirst() {
  const scr = $(current);
  const btn = scr.querySelector('[data-autofocus]') || scr.querySelector('.btn:not([disabled])');
  if (btn) btn.focus({ preventScroll: true });
}

function setMode(m) {
  mode = m;
  document.body.classList.toggle('theme-hell', m === 'hell');
  document.body.classList.toggle('theme-heaven', m !== 'hell');
  document.querySelector('meta[name=theme-color]').content = m === 'hell' ? '#1a0606' : '#8fd3ff';
}

function refreshTitle() {
  $('tot-heaven').textContent = totalOf('heaven');
  $('tot-hell').textContent = totalOf('hell');
  $('btn-sound').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
}

function openLevels(m) {
  setMode(m);
  const th = getTheme(m);
  $('levels-title').textContent = th.title;
  const grid = $('level-grid');
  grid.innerHTML = '';
  const b = save[m];
  const shown = Math.max(LEVELS_SHOWN, b.unlocked + 2);
  for (let n = 1; n <= shown; n++) {
    const btn = document.createElement('button');
    btn.className = 'btn level-btn';
    const locked = n > b.unlocked;
    if (locked) {
      btn.classList.add('locked');
      btn.innerHTML = `🔒<small>${n}</small>`;
    } else {
      btn.innerHTML = `${n}<small>${b.best[n] !== undefined ? th.collectIcon + ' ' + b.best[n] : '&nbsp;'}</small>`;
    }
    btn.addEventListener('click', () => {
      if (locked) { sfx.lose(); return; }
      startLevel(n);
    });
    if (n === Math.min(b.unlocked, shown)) btn.dataset.autofocus = '1';
    grid.appendChild(btn);
  }
  showScreen('scr-levels');
}

function startLevel(n) {
  levelNum = n;
  $('hud-level').textContent = `Level ${n}`;
  $('hud-collect-ico').textContent = getTheme(mode).collectIcon;
  game.load(mode, n);
  showScreen(null);
  showHint(n === 1 ? (lastInput === 'touch' ? 'Swipe to play!' : 'Use the arrows!') : `Level ${n}: Go!`, 1400);
  startMusic(mode);
  setTimeout(() => { if (current === null) game.start(); }, 900);
}

function pauseGame() {
  if (current !== null) return;
  game.pause();
  stopMusic();
  showScreen('scr-pause');
}
function resumeGame() {
  showScreen(null);
  startMusic(mode);
  game.resume();
}
function toMenu() {
  stopMusic();
  game.state = 'idle';
  refreshTitle();
  openLevels(mode);
}

// ------------------------------------------------------------ buttons
document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => openLevels(b.dataset.mode)));
$('btn-how').addEventListener('click', () => showScreen('scr-how'));
$('btn-how-back').addEventListener('click', () => showScreen('scr-title'));
$('btn-sound').addEventListener('click', () => { setMuted(!isMuted()); save.muted = isMuted(); writeSave(); refreshTitle(); });
$('btn-levels-back').addEventListener('click', () => { setMode('heaven'); refreshTitle(); showScreen('scr-title'); });
$('btn-pause').addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart').addEventListener('click', () => startLevel(levelNum));
$('btn-pause-menu').addEventListener('click', toMenu);
$('btn-next').addEventListener('click', () => startLevel(levelNum + 1));
$('btn-replay').addEventListener('click', () => startLevel(levelNum));
$('btn-complete-menu').addEventListener('click', toMenu);
$('btn-retry').addEventListener('click', () => startLevel(levelNum));
$('btn-over-menu').addEventListener('click', toMenu);
document.addEventListener('click', (e) => { if (e.target.closest('.btn')) sfx.click(); }, true);

// ------------------------------------------------------------ touch: swipes and taps
let touch = null;
window.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (e.pointerType !== 'mouse') lastInput = 'touch';
  if (current !== null || e.target.closest('button')) return;
  touch = { x: e.clientX, y: e.clientY, t: performance.now(), fired: false, id: e.pointerId };
});
window.addEventListener('pointermove', (e) => {
  if (!touch || touch.fired || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  const min = Math.max(24, Math.min(window.innerWidth, window.innerHeight) * 0.05);
  if (Math.abs(dx) < min && Math.abs(dy) < min) return;
  touch.fired = true;
  if (Math.abs(dx) > Math.abs(dy)) game.move(dx > 0 ? 1 : -1);
  else if (dy < 0) game.jump();
  else game.slide();
});
window.addEventListener('pointerup', (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  if (!touch.fired && performance.now() - touch.t < 300) game.jump(); // a quick tap also jumps
  touch = null;
});
window.addEventListener('pointercancel', () => { touch = null; });

// ------------------------------------------------------------ keys: keyboard and TV remote
const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function moveFocus(key) {
  const scr = $(current);
  const btns = [...scr.querySelectorAll('.btn')].filter((b) => b.offsetParent !== null);
  if (!btns.length) return;
  const cur = document.activeElement && btns.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { btns[0].focus(); return; }
  const [dx, dy] = DIRS[key];
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const b of btns) {
    if (b === cur) continue;
    const r = b.getBoundingClientRect();
    const vx = r.left + r.width / 2 - ax, vy = r.top + r.height / 2 - ay;
    const along = vx * dx + vy * dy;
    if (along <= 4) continue;
    const across = Math.abs(vx * dy) + Math.abs(vy * dx);
    const score = along + across * 2.5;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  if (best) { best.focus(); sfx.click(); }
}

window.addEventListener('keydown', (e) => {
  lastInput = 'keys';
  unlockAudio();
  const k = e.key;
  if (current === null) {
    // playing
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') game.move(-1);
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') game.move(1);
    else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' || k === 'Enter') game.jump();
    else if (k === 'ArrowDown' || k === 's' || k === 'S') game.slide();
    else if (k === 'Escape' || k === 'p' || k === 'P' || k === 'MediaPlayPause' || k === 'ContextMenu' || k === 'GoBack') pauseGame();
    else return;
    e.preventDefault();
    return;
  }
  if (DIRS[k]) { e.preventDefault(); moveFocus(k); return; }
  if (k === 'Escape' || k === 'GoBack') { e.preventDefault(); goBack(); }
  if (k === 'MediaPlayPause' && current === 'scr-pause') resumeGame();
});

/** Remote / phone back button. Returns true when the game handled it (Android app asks this). */
function goBack() {
  switch (current) {
    case null: pauseGame(); return true;
    case 'scr-pause': resumeGame(); return true;
    case 'scr-levels': setMode('heaven'); refreshTitle(); showScreen('scr-title'); return true;
    case 'scr-how': showScreen('scr-title'); return true;
    case 'scr-complete': case 'scr-over': toMenu(); return true;
    default: return false; // on the title screen: let the app close
  }
}
window.skyhoofBack = goBack;

// Pause when the app goes to the background
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

refreshTitle();
showScreen('scr-title');

// Developer shortcut: ?mode=hell&level=4 jumps straight into a level
const params = new URLSearchParams(location.search);
if (params.get('level')) {
  setMode(params.get('mode') === 'hell' ? 'hell' : 'heaven');
  startLevel(parseInt(params.get('level'), 10) || 1);
}
if (import.meta.env.DEV) window.__skyhoof = game;
