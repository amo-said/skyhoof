// The runner game itself: world, physics, collisions and camera.
import * as THREE from 'three';
import { getTheme, LANE_W, ROAD_W, CLOUD_TOP } from './themes.js';
import { generateLevel, GRAVITY, JUMP_V, SUPER_V, START_HEARTS } from './level.js';
import { animateRunner } from './characters.js';
import { sfx } from './audio.js';

const VIEW_AHEAD = 150;
const VIEW_BEHIND = 15;
const ROAD_CHUNK = 30;
const laneX = (l) => (l - 1) * LANE_W;

export class Game {
  constructor(canvas, events) {
    this.events = events; // { onCollect, onHearts, onProgress, onComplete, onGameOver, onHint }
    const lowPower = /AFT|BRAVIA|SMART-TV|SmartTV|Android TV|\bTV\b/i.test(navigator.userAgent);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.75));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
    this.sun.position.set(4, 10, 6);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.state = 'idle'; // idle | play | paused | dying | done
    this.clock = new THREE.Clock();
    this.time = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w < h;
    this.camera.fov = this.portrait ? 80 : 60;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- setup
  load(mode, levelNum) {
    this.clearWorld();
    const th = getTheme(mode);
    this.theme = th;
    this.mode = mode;
    this.scene.background = th.background;
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]); this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.sun[0]); this.sun.intensity = th.sun[1];

    this.level = generateLevel(levelNum);
    this.world = new THREE.Group();
    this.scene.add(this.world);

    this.runner = th.buildRunner();
    this.scene.add(this.runner.root);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);

    this.below = th.makeBelow();
    this.below.mesh.position.y = th.belowY;
    this.scene.add(this.below.mesh);
    this.backdrop = th.makeBackdrop(this.scene);

    // Road pieces between holes, split into chunks so far parts can be culled
    this.roadPieces = [];
    const L = this.level.length + 60;
    const solids = [];
    let s = -20;
    for (const [a, b] of [...this.level.gaps].sort((p, q) => p[0] - q[0])) { solids.push([s, a]); s = b; }
    solids.push([s, L]);
    for (const [a, b] of solids) {
      for (let x = a; x < b; x += ROAD_CHUNK) this.roadPieces.push({ d: x, len: Math.min(ROAD_CHUNK, b - x), mesh: null });
    }

    // Finish gate
    this.finish = th.makeFinish();
    this.finish.position.set(0, 0, -this.level.length);
    this.world.add(this.finish);

    this.items = this.level.items.map((it) => ({ ...it, mesh: null, taken: false, hit: false }));
    this.spawnIdx = 0;
    this.live = [];

    // Player
    this.p = { d: 0, lane: 1, x: 0, y: 0, vy: 0, grounded: true, slide: 0, slideQueued: false, jumpBuffer: 0, coyote: 0, inv: 0, superJump: false, falling: false, speedMul: 1 };
    this.count = 0;
    this.hearts = START_HEARTS;
    this.seenHints = this.seenHints || {};
    this.hintedThisLevel = {};
    this.time = 0;
    this.camY = 3.4;
    this.events.onHearts(this.hearts);
    this.events.onCollect(0);
    this.events.onProgress(0);
    this.update(0);
    this.state = 'ready';
  }

  clearWorld() {
    if (this.world) this.scene.remove(this.world);
    if (this.runner) this.scene.remove(this.runner.root);
    if (this.shadow) this.scene.remove(this.shadow);
    if (this.below) this.scene.remove(this.below.mesh);
    if (this.backdrop) this.backdrop.dispose();
    this.world = this.runner = this.shadow = this.below = this.backdrop = null;
  }

  start() { this.state = 'play'; this.clock.getDelta(); }
  pause() { if (this.state === 'play') this.state = 'paused'; }
  resume() { if (this.state === 'paused') { this.state = 'play'; this.clock.getDelta(); } }

  // ---------------------------------------------------------------- input
  move(dir) {
    if (this.state !== 'play') return;
    const nl = Math.max(0, Math.min(2, this.p.lane + dir));
    if (nl !== this.p.lane) { this.p.lane = nl; sfx.lane(); }
  }
  jump() {
    if (this.state !== 'play') return;
    const p = this.p;
    if (p.grounded || p.coyote > 0) this.doJump(JUMP_V);
    else p.jumpBuffer = 0.18;
  }
  doJump(v) {
    const p = this.p;
    p.vy = v; p.grounded = false; p.coyote = 0; p.slide = 0; p.jumpBuffer = 0;
    p.superJump = v > JUMP_V;
    if (!p.superJump) sfx.jump();
  }
  slide() {
    if (this.state !== 'play') return;
    const p = this.p;
    if (p.grounded) { p.slide = 0.8; sfx.slide(); }
    else { p.vy = Math.min(p.vy, -20); p.slideQueued = true; }
  }

  // ---------------------------------------------------------------- world queries
  overGap(d) { return this.level.gaps.some(([a, b]) => d > a && d < b); }

  floorAt(d, x, y) {
    let floor = this.overGap(d) ? -Infinity : 0;
    for (const it of this.live) {
      if (it.type !== 'cloud') continue;
      if (Math.abs(x - laneX(it.lane)) < 1.05 && d >= it.d - 0.2 && d <= it.d + it.len && y >= CLOUD_TOP - 0.4) floor = Math.max(floor, CLOUD_TOP);
    }
    return floor;
  }

  // ---------------------------------------------------------------- streaming
  stream() {
    const pd = this.p.d;
    const th = this.theme;
    for (const rp of this.roadPieces) {
      const visible = rp.d < pd + VIEW_AHEAD && rp.d + rp.len > pd - VIEW_BEHIND;
      if (visible && !rp.mesh) {
        const geo = new THREE.BoxGeometry(ROAD_W, 0.5, rp.len);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * rp.len / 9);
        rp.mesh = new THREE.Mesh(geo, th.roadMaterials);
        rp.mesh.position.set(0, -0.25, -(rp.d + rp.len / 2));
        if (!this.edgeGeo) this.edgeGeo = new THREE.BoxGeometry(0.22, 0.14, 1);
        for (const s of [-1, 1]) {
          const e = new THREE.Mesh(this.edgeGeo, th.edgeMaterial);
          e.scale.z = rp.len; e.position.set(s * (ROAD_W / 2 + 0.05), 0.3, 0);
          rp.mesh.add(e);
        }
        this.world.add(rp.mesh);
      } else if (!visible && rp.mesh) {
        this.world.remove(rp.mesh); rp.mesh.geometry.dispose(); rp.mesh = null;
      }
    }
    while (this.spawnIdx < this.items.length && this.items[this.spawnIdx].d < pd + VIEW_AHEAD) {
      const it = this.items[this.spawnIdx++];
      let m;
      switch (it.type) {
        case 'star': m = th.makeCollectible(); m.position.y = it.y; break;
        case 'fence': m = th.makeFence(); break;
        case 'gate': m = th.makeGate(); break;
        case 'cloud': m = th.makeCloud(it.len); m.position.z = -it.len / 2; break;
        case 'spring': m = th.makeSpring(); break;
        case 'hazard': m = th.makeHazard(); break;
      }
      const holder = new THREE.Group();
      holder.add(m);
      holder.position.set(laneX(it.lane), 0, -it.d);
      it.mesh = m; it.holder = holder;
      this.world.add(holder);
      this.live.push(it);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      const end = it.d + (it.len || 0);
      if (end < pd - VIEW_BEHIND) { this.world.remove(it.holder); this.live.splice(i, 1); }
    }
  }

  // ---------------------------------------------------------------- loop
  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.state === 'play' || this.state === 'dying' || this.state === 'done') this.update(dt);
    else if (this.runner && this.state === 'ready') { this.time += dt; animateRunner(this.runner, this.time, 'run', 0.5); this.placeCamera(dt); }
    if (this.world && this.state !== 'idle') this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    const p = this.p;
    const lv = this.level;
    this.time += dt;
    const t = this.time;

    if (this.state === 'play' || this.state === 'done') {
      p.speedMul = Math.min(1, p.speedMul + dt * 0.8);
      const speed = this.state === 'done' ? Math.max(0, lv.speed * (1 - (p.d - lv.length) / 12)) : lv.speed * p.speedMul;
      p.d += speed * dt;
      p.x += (laneX(p.lane) - p.x) * Math.min(1, dt * 14);

      // vertical
      const wasGrounded = p.grounded;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      const floor = this.floorAt(p.d, p.x, p.y - p.vy * dt);
      if (p.y <= floor && p.vy <= 0) {
        p.y = floor; p.vy = 0;
        if (!p.grounded) {
          p.grounded = true; p.superJump = false;
          if (!wasGrounded) sfx.land();
          if (p.slideQueued) { p.slide = 0.8; p.slideQueued = false; sfx.slide(); }
          if (p.jumpBuffer > 0) this.doJump(JUMP_V);
        }
      } else if (p.y > floor + 0.01 || floor === -Infinity) {
        if (p.grounded) p.coyote = 0.1;
        p.grounded = false;
      }
      p.coyote = Math.max(0, p.coyote - dt);
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
      p.slide = Math.max(0, p.slide - dt);
      p.inv = Math.max(0, p.inv - dt);

      if (this.state === 'play') {
        this.collide();
        if (p.y < -3 && !p.falling) this.fellInHole();
        if (p.d >= lv.length) this.complete();
        this.events.onProgress(Math.min(1, p.d / lv.length));
        this.checkHints();
      }
      this.stream();
    } else if (this.state === 'dying') {
      p.y = Math.max(p.y + p.vy * dt, p.y > -0.5 ? 0 : p.y);
      p.vy -= GRAVITY * dt;
      this.runner.root.rotation.z = Math.min(Math.PI / 2, this.runner.root.rotation.z + dt * 5);
    }

    // animate objects
    for (const it of this.live) {
      if (it.type === 'star') {
        if (it.taken) {
          it.mesh.position.y += dt * 6; it.mesh.scale.multiplyScalar(0.9);
          if (it.mesh.scale.x < 0.05) it.mesh.visible = false;
        }
        it.mesh.rotation.y = t * 3 + it.d;
        if (it.mesh.userData.flicker) it.mesh.scale.y = (it.taken ? it.mesh.scale.x : 1) * (1 + Math.sin(t * 18 + it.d) * 0.12);
      } else if (it.type === 'hazard') {
        it.mesh.userData.update(t + it.d);
      } else if (it.type === 'spring' && it.boing > 0) {
        it.boing -= dt;
        it.mesh.userData.pad.position.y = 0.28 + Math.sin(it.boing * 30) * it.boing * 0.4;
      } else if (it.type === 'cloud') {
        it.mesh.position.y = Math.sin(t * 1.5 + it.d) * 0.04;
      }
    }
    this.below.update(t);
    this.backdrop.update(-p.d, t);

    // runner pose
    const r = this.runner;
    if (this.state !== 'dying') {
      r.root.position.set(p.x, p.y, -p.d);
      r.root.rotation.y = (laneX(p.lane) - p.x) * -0.12;
      r.root.rotation.z = 0;
      const pose = p.slide > 0 ? 'slide' : p.grounded ? 'run' : 'jump';
      animateRunner(r, t, pose, this.state === 'done' ? 0.6 : 1);
      r.root.visible = p.inv <= 0 || Math.floor(t * 12) % 2 === 0;
    } else {
      r.root.position.y = p.y;
      r.root.visible = true;
    }
    const fl = this.floorAt(p.d, p.x, p.y + 0.01);
    this.shadow.visible = fl > -Infinity;
    if (this.shadow.visible) {
      this.shadow.position.set(p.x, fl + 0.02, -p.d);
      const s = Math.max(0.3, 1 - (p.y - fl) * 0.15);
      this.shadow.scale.set(0.6 * s, 1.1 * s, 1);
    }
    this.placeCamera(dt);
  }

  placeCamera(dt) {
    const p = this.p;
    if (!p) return;
    const back = this.portrait ? 8.5 : 6.8;
    const wantY = 3.3 + Math.max(0, p.y) * 0.55;
    this.camY += (wantY - this.camY) * Math.min(1, dt * 5 || 1);
    this.camera.position.set(p.x * 0.55, this.camY, -p.d + back);
    this.camera.lookAt(p.x * 0.75, 1.1 + Math.max(0, p.y) * 0.5, -p.d - 9);
    this.sun.position.set(p.x + 5, 12, -p.d + 6);
    this.sun.target.position.set(p.x, 0, -p.d - 4);
  }

  // ---------------------------------------------------------------- rules
  collide() {
    const p = this.p;
    const bodyY = p.y + 0.9;
    for (const it of this.live) {
      const lx = laneX(it.lane);
      const inLane = Math.abs(p.x - lx) < 1.0;
      if (it.type === 'star') {
        if (!it.taken && Math.abs(p.d - it.d) < 0.9 && Math.abs(p.x - lx) < 1.0 && Math.abs(bodyY - it.y) < 1.15) {
          it.taken = true; this.count++;
          sfx.collect(this.mode);
          this.events.onCollect(this.count);
        }
        continue;
      }
      if (it.type === 'spring') {
        if (inLane && p.d > it.d - 1.1 && p.d < it.d + 1.1 && p.y < 0.4 && p.vy <= 0) {
          this.doJump(SUPER_V); it.boing = 0.6; sfx.spring();
        }
        continue;
      }
      if (p.inv > 0 || it.hit || !inLane) continue;
      let hit = false;
      if (it.type === 'fence') hit = Math.abs(p.d - it.d) < 0.45 && p.y < 0.88;
      else if (it.type === 'gate') hit = Math.abs(p.d - it.d) < 0.4 && !(p.slide > 0 && p.y < 0.3);
      else if (it.type === 'cloud') hit = p.d > it.d && p.d < it.d + it.len && p.y < CLOUD_TOP - 0.45;
      else if (it.type === 'hazard') hit = Math.abs(p.d - it.d) < 1.0 && p.y > -2;
      if (hit) { it.hit = true; this.crash(); if (this.state !== 'play') return; }
    }
  }

  crash() {
    const p = this.p;
    this.hearts--;
    this.events.onHearts(this.hearts, true);
    sfx.crash();
    if (this.hearts <= 0) return this.gameOver();
    p.inv = 2; p.speedMul = 0.45; p.slide = 0;
  }

  fellInHole() {
    const p = this.p;
    sfx.fall();
    this.hearts--;
    this.events.onHearts(this.hearts, true);
    if (this.hearts <= 0) { p.falling = true; return this.gameOver(); }
    // drop back onto the road just after the hole
    const gap = this.level.gaps.find(([a, b]) => p.d > a - 3 && p.d < b + 3) || [p.d, p.d];
    p.d = gap[1] + 1.5; p.y = 3; p.vy = 0; p.grounded = false; p.superJump = false;
    p.inv = 2; p.speedMul = 0.5;
    this.camY = 4;
  }

  gameOver() {
    this.state = 'dying';
    this.p.vy = this.p.y > 0 ? 4 : 0;
    setTimeout(() => { if (this.state === 'dying') { this.state = 'over'; this.events.onGameOver(); } }, 1300);
  }

  complete() {
    this.state = 'done';
    sfx.win();
    setTimeout(() => this.events.onComplete(this.count, this.level.starCount, this.hearts), 1200);
  }

  checkHints() {
    const p = this.p;
    for (const it of this.live) {
      if (it.d < p.d + 6 || it.d > p.d + 30) continue;
      const k = it.type;
      if (k === 'star' || this.hintedThisLevel[k]) continue;
      if ((this.seenHints[k] || 0) >= 2) continue;
      this.hintedThisLevel[k] = true;
      this.seenHints[k] = (this.seenHints[k] || 0) + 1;
      this.events.onHint(k);
      break;
    }
  }
}
