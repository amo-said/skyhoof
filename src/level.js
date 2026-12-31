// Builds a level: a list of obstacles, collectibles and holes along the road.
// Distances are in metres from the start. The same level number always gives the same course.
import { CLOUD_TOP, GATE_BOTTOM } from './themes.js';

export const GRAVITY = 30;
export const JUMP_V = 11;          // normal jump: about 2 m high
export const SUPER_V = 15.5;       // springboard jump: about 4 m high
export const START_HEARTS = 3;

function rng(seed) {
  let s = (seed * 9301 + 49297) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function levelSpeed(n) { return Math.min(10.5 + (n - 1) * 0.9, 22); }
export function levelLength(n) { return Math.min(330 + (n - 1) * 55, 1000); }

/** What the level brings in, so kids meet one new thing at a time. */
export function levelFeatures(n) {
  return { cloud: true, gate: n >= 2, gap: n >= 3, hazard: n >= 4, triple: n >= 3 };
}

export function generateLevel(n) {
  const r = rng(n * 7919 + 13);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const speed = levelSpeed(n);
  const length = levelLength(n);
  const f = levelFeatures(n);
  const items = [];
  const gaps = [];
  const react = Math.max(0.75, 1.35 - n * 0.06); // seconds between patterns
  const lanesExcept = (l) => [0, 1, 2].filter((x) => x !== l);
  const shuffled = () => [0, 1, 2].sort(() => r() - 0.5);

  const stars = (d, lane, count, step = 2.5, y = 0.9) => {
    for (let i = 0; i < count; i++) items.push({ type: 'star', d: d + i * step, lane, y });
    return d + count * step;
  };
  const jumpArc = (center, lane, vy = JUMP_V, count = 5) => {
    const tApex = vy / GRAVITY;
    const span = speed * tApex * 1.4;
    for (let i = 0; i < count; i++) {
      const o = -span / 2 + (span * i) / (count - 1);
      const t = tApex + o / speed;
      const y = vy * t - 0.5 * GRAVITY * t * t;
      items.push({ type: 'star', d: center + o, lane, y: Math.max(0.9, y + 0.9) });
    }
  };

  const patterns = [];
  const add = (w, fn) => patterns.push({ w, fn });

  add(3, (d) => stars(d, Math.floor(r() * 3), 5 + Math.floor(r() * 4)));
  add(2, (d) => { // zig-zag of stars
    let lane = Math.floor(r() * 3);
    for (let i = 0; i < 3; i++) {
      d = stars(d, lane, 3, 2.2);
      lane = Math.max(0, Math.min(2, lane + (r() < 0.5 ? -1 : 1)));
    }
    return d;
  });
  add(4, (d) => { // fences
    const k = f.triple ? pick([1, 2, 2, 3]) : pick([1, 1, 2]);
    const lanes = shuffled().slice(0, k);
    lanes.forEach((l) => items.push({ type: 'fence', d, lane: l }));
    jumpArc(d, lanes[0]);
    const free = [0, 1, 2].filter((l) => !lanes.includes(l));
    if (free.length) stars(d - 4, free[0], 4);
    return d + 3;
  });
  add(3, (d) => { // cloud to jump on
    const lane = Math.floor(r() * 3);
    const len = 10 + Math.floor(r() * 7);
    items.push({ type: 'cloud', d, lane, len });
    stars(d + 1.5, lane, Math.floor(len / 2.2), 2.2, CLOUD_TOP + 0.9);
    if (r() < 0.5) {
      const other = pick(lanesExcept(lane));
      items.push({ type: 'fence', d: d + len / 2, lane: other });
    }
    return d + len + 2;
  });
  if (f.gate) {
    add(3, (d) => { // low gates
      const k = f.triple ? pick([1, 2, 3]) : pick([1, 2]);
      const lanes = shuffled().slice(0, k);
      lanes.forEach((l) => items.push({ type: 'gate', d, lane: l }));
      stars(d - 2, lanes[0], 3, 2, 0.6);
      return d + 3;
    });
    add(2, (d) => { // fence + gate mix
      const lanes = shuffled();
      items.push({ type: 'fence', d, lane: lanes[0] });
      items.push({ type: 'gate', d, lane: lanes[1] });
      stars(d - 5, lanes[2], 5);
      return d + 3;
    });
  }
  if (f.gap) {
    add(2.5, (d) => { // hole in the road with springboards
      const boards = n < 6 ? shuffled().slice(0, 2) : shuffled().slice(0, pick([1, 2]));
      boards.forEach((l) => items.push({ type: 'spring', d, lane: l }));
      stars(d - 8, boards[0], 3, 2.2);
      const air = (2 * SUPER_V) / GRAVITY;
      const flight = speed * air;
      const gapStart = d + 2.5;
      const gapEnd = d + flight * 0.88;
      gaps.push([gapStart, gapEnd]);
      let hazardLane = -1;
      if (f.hazard) {
        hazardLane = boards.length === 1 ? boards[0] : pick(boards);
        items.push({ type: 'hazard', d: d + flight / 2, lane: hazardLane });
      }
      for (const l of boards) {
        if (l === hazardLane) continue;
        for (let i = 1; i < 8; i++) {
          const t = (air * i) / 8;
          const y = SUPER_V * t - 0.5 * GRAVITY * t * t + 0.5;
          items.push({ type: 'star', d: d + speed * t, lane: l, y: y + 0.9 });
        }
      }
      return gapEnd + 3;
    });
  }

  const total = patterns.reduce((s, p) => s + p.w, 0);
  let d = 35;
  let last = null;
  while (d < length - 30) {
    let x = r() * total, p = patterns[0];
    for (const q of patterns) { x -= q.w; if (x <= 0) { p = q; break; } }
    if (p === last && r() < 0.6) continue;
    last = p;
    d = p.fn(d) + speed * react;
  }

  // Keep holes and objects away from each other: drop anything sitting over a hole
  const inGap = (x) => gaps.some(([a, b]) => x > a - 1.5 && x < b + 1.5);
  const kept = items.filter((it) => {
    if (it.type === 'hazard' || it.type === 'spring') return true;
    if (it.type === 'star') return it.y > 2 || !inGap(it.d);
    return !inGap(it.d) && !(it.type === 'cloud' && inGap(it.d + it.len));
  });
  kept.sort((a, b) => a.d - b.d);
  const starCount = kept.filter((i) => i.type === 'star').length;
  return { n, speed, length: Math.max(length, d + 10), items: kept, gaps, starCount };
}

export { CLOUD_TOP, GATE_BOTTOM };
