// Tiny synthesised sounds and music (no audio files to download).
let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;
let musicMode = 'heaven';

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() { ensure(); }

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.6;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, dest = null } = {}) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.3, freq = 1200, delay = 0 } = {}) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}

let collectStep = 0;
export const sfx = {
  collect(mode) {
    const notes = [0, 2, 4, 7, 9, 12];
    const n = notes[collectStep++ % notes.length];
    if (mode === 'hell') {
      tone(330 * Math.pow(2, n / 12), 0.12, { type: 'triangle', vol: 0.18 });
      noise(0.08, { vol: 0.08, freq: 3000 });
    } else {
      tone(880 * Math.pow(2, n / 12), 0.18, { type: 'sine', vol: 0.2 });
      tone(1760 * Math.pow(2, n / 12), 0.12, { type: 'sine', vol: 0.06, delay: 0.03 });
    }
  },
  jump() { tone(300, 0.2, { type: 'triangle', vol: 0.18, slide: 300 }); },
  slide() { noise(0.25, { vol: 0.15, freq: 900 }); },
  lane() { tone(500, 0.06, { type: 'sine', vol: 0.06 }); },
  spring() { tone(180, 0.5, { type: 'square', vol: 0.12, slide: 700 }); tone(360, 0.4, { type: 'sine', vol: 0.15, slide: 900, delay: 0.05 }); },
  crash() { noise(0.35, { vol: 0.4, freq: 600 }); tone(200, 0.35, { type: 'sawtooth', vol: 0.15, slide: -140 }); },
  fall() { tone(600, 0.8, { type: 'triangle', vol: 0.2, slide: -500 }); },
  land() { noise(0.06, { vol: 0.08, freq: 500 }); },
  win() { [0, 4, 7, 12, 16].forEach((n, i) => tone(523 * Math.pow(2, n / 12), 0.3, { type: 'triangle', vol: 0.2, delay: i * 0.11 })); },
  lose() { [7, 4, 0, -5].forEach((n, i) => tone(392 * Math.pow(2, n / 12), 0.35, { type: 'triangle', vol: 0.18, delay: i * 0.16 })); },
  click() { tone(700, 0.05, { type: 'sine', vol: 0.1 }); },
};

// --- Background music: a gentle looping tune per mode ---
const SONGS = {
  heaven: { bpm: 132, root: 60, scale: [0, 2, 4, 7, 9], bass: [0, 0, 5, 5, 7, 7, 4, 4], lead: 'triangle', bassType: 'sine' },
  hell: { bpm: 138, root: 45, scale: [0, 3, 5, 7, 10], bass: [0, 0, 0, 3, 5, 5, 3, 1], lead: 'square', bassType: 'sawtooth' },
};
const MELODY = [0, 2, 4, 2, 3, 4, 1, -1, 0, 2, 4, 5, 4, 2, 1, -1, 2, 4, 5, 7, 5, 4, 2, -1, 4, 3, 2, 1, 0, -1, 0, -1];
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

function musicTick() {
  const s = SONGS[musicMode];
  const step = musicStep++;
  const beat = 60 / s.bpm / 2;
  const deg = MELODY[step % MELODY.length];
  if (deg >= 0) {
    const oct = Math.floor(deg / s.scale.length);
    const note = s.root + 12 + s.scale[deg % s.scale.length] + oct * 12;
    tone(midi(note), beat * 1.6, { type: s.lead, vol: musicMode === 'hell' ? 0.12 : 0.22, dest: musicGain });
  }
  if (step % 4 === 0) {
    const b = s.bass[(step / 4) % s.bass.length];
    tone(midi(s.root - 12 + b), beat * 3.5, { type: s.bassType, vol: musicMode === 'hell' ? 0.2 : 0.3, dest: musicGain });
  }
  if (musicMode === 'hell' && step % 2 === 0) noise(0.05, { vol: 0.06, freq: step % 8 === 0 ? 200 : 5000 });
}

export function startMusic(mode) {
  stopMusic();
  if (!ensure()) return;
  musicMode = mode;
  musicStep = 0;
  const beat = 60 / SONGS[mode].bpm / 2;
  musicTimer = setInterval(musicTick, beat * 1000);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
