// Heaven and Hell: same game, different look. Each theme builds every object the
// course needs. Geometry and materials are shared between copies to stay fast on TV sticks.
import * as THREE from 'three';
import { buildUnicorn, buildCentaur } from './characters.js';

export const LANE_W = 2.3;
export const ROAD_W = 7.4;
export const CLOUD_TOP = 1.3;
export const GATE_BOTTOM = 1.35;

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function starShape(outer, inner, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  return s;
}

function arrowSign(bg, fg, glow, up) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); if (!up) g.rotate(Math.PI);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 18; }
    g.fillStyle = fg;
    g.beginPath(); g.moveTo(0, -46); g.lineTo(40, 2); g.lineTo(15, 2); g.lineTo(15, 44); g.lineTo(-15, 44); g.lineTo(-15, 2); g.lineTo(-40, 2); g.closePath(); g.fill();
    g.restore();
  }, false);
}

// ---------------------------------------------------------------------------
// HEAVEN
// ---------------------------------------------------------------------------
function heavenTheme() {
  const RB = ['#ff5a5a', '#ffa53b', '#ffe74a', '#5ee06b', '#4fb3ff', '#6b6bff', '#b46bff'];
  const roadTex = canvasTex(256, 256, (g, w, h) => {
    const sw = w / RB.length;
    RB.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * sw, 0, sw + 1, h); });
    // soft shine between stripes
    for (let i = 1; i < RB.length; i++) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(i * sw - 2, 0, 4, h); }
    // sparkles
    const r = rng(7);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.5})`;
      g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); g.fill();
    }
    // lane lines
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.setLineDash([26, 22]);
    for (const u of [0.5 - LANE_W / 2 / ROAD_W, 0.5 + LANE_W / 2 / ROAD_W]) { g.beginPath(); g.moveTo(u * w, 0); g.lineTo(u * w, h); g.stroke(); }
  });
  const roadTop = basic(0xffffff, { map: roadTex });
  const roadSide = lambert(0xffffff, { emissive: 0xf2e6ff, emissiveIntensity: 0.4 });

  const skyTex = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5fb8ff'); gr.addColorStop(0.55, '#bfe3ff'); gr.addColorStop(0.8, '#ffd6f0'); gr.addColorStop(1, '#fff2fb');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, false);

  // Collectible star
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.42, 0.19), { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
  starGeo.center();
  const starMat = lambert(0xffd23a, { emissive: 0xffb000, emissiveIntensity: 0.55 });

  // Wooden fence
  const wood = lambert(0xa8703a);
  const woodDark = lambert(0x7a4c22);
  const postGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
  const railGeo = new THREE.BoxGeometry(2.05, 0.16, 0.12);

  // Low gate (slide under): candy-striped panel with a down arrow
  const gateTex = canvasTex(256, 128, (g, w, h) => {
    for (let i = -4; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff7ac8'; g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 24, 0); g.lineTo(i * 24 + 24 + h, h); g.lineTo(i * 24 + h, h); g.fill(); }
    g.fillStyle = 'rgba(90,55,184,.9)'; g.beginPath(); g.arc(w / 2, h / 2, 44, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, h / 2 + 30); g.lineTo(w / 2 + 28, h / 2 - 2); g.lineTo(w / 2 + 11, h / 2 - 2); g.lineTo(w / 2 + 11, h / 2 - 28); g.lineTo(w / 2 - 11, h / 2 - 28); g.lineTo(w / 2 - 11, h / 2 - 2); g.lineTo(w / 2 - 28, h / 2 - 2); g.fill();
  }, false);
  const gateMat = lambert(0xffffff, { map: gateTex, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const gatePostMat = lambert(0xffe74a);

  // Clouds you jump onto
  const cloudMat = lambert(0xffffff, { emissive: 0xe8f2ff, emissiveIntensity: 0.45 });
  const puffGeo = new THREE.SphereGeometry(1, 12, 9);

  // Springboard
  const springTex = arrowSign('#ff7ac8', '#fff6a8', '#ffffff', true);
  const springTop = lambert(0xffffff, { map: springTex, emissive: 0xffffff, emissiveIntensity: 0.35 });
  const springSide = lambert(0xffe74a);
  const coilMat = lambert(0xbfbfd8);

  // Giant sweet pea vine
  const stalkMat = lambert(0x3fae3a);
  const leafMat = lambert(0x6edc4a, { side: THREE.DoubleSide });
  const podMat = lambert(0x8be05a);
  const flowerMat = lambert(0xff8fd0);

  // Background clouds
  const bgCloudMat = lambert(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.3, transparent: true, opacity: 0.92 });

  return {
    key: 'heaven',
    title: 'Heaven Mode',
    collectName: 'stars',
    collectIcon: '⭐',
    fog: 0xf3e6ff, fogNear: 45, fogFar: 150,
    background: skyTex,
    hemi: [0xffffff, 0xc9b6ff, 1.25],
    sun: [0xffffff, 1.6],
    buildRunner: buildUnicorn,
    roadMaterials: [roadSide, roadSide, roadTop, roadSide, roadSide, roadSide],
    edgeMaterial: basic(0xffffff),
    belowY: -10,
    makeBelow() {
      const tex = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#fdf6ff'; g.fillRect(0, 0, w, h);
        const r = rng(3);
        for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(220,205,255,${0.2 + r() * 0.3})`; g.beginPath(); g.arc(r() * w, r() * h, 8 + r() * 26, 0, 7); g.fill(); }
      });
      tex.repeat.set(30, 30);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), basic(0xffffff, { map: tex }));
      m.rotation.x = -Math.PI / 2;
      return { mesh: m, update() {} };
    },
    makeCollectible() { return new THREE.Mesh(starGeo, starMat); },
    makeFence() {
      const g = new THREE.Group();
      for (const x of [-0.95, 0.95]) { const p = new THREE.Mesh(postGeo, woodDark); p.position.set(x, 0.5, 0); g.add(p); }
      const r1 = new THREE.Mesh(railGeo, wood); r1.position.y = 0.78; g.add(r1);
      const r2 = new THREE.Mesh(railGeo, wood); r2.position.y = 0.42; g.add(r2);
      return g;
    },
    makeGate() {
      const g = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.25), gateMat);
      panel.position.y = GATE_BOTTOM + 0.75; g.add(panel);
      const pg = new THREE.CylinderGeometry(0.08, 0.08, GATE_BOTTOM + 1.5, 8);
      for (const s of [-1, 1]) { const p = new THREE.Mesh(pg, gatePostMat); p.position.set(s * 1.08, (GATE_BOTTOM + 1.5) / 2, 0); g.add(p); }
      return g;
    },
    makeCloud(len) {
      const g = new THREE.Group();
      const n = Math.max(3, Math.round(len / 1.3));
      const r = rng(len * 100);
      for (let i = 0; i < n; i++) {
        const z = -len / 2 + (i + 0.5) * (len / n);
        for (const x of [-0.45, 0.45]) {
          const s = new THREE.Mesh(puffGeo, cloudMat);
          const rad = 0.72 + r() * 0.18;
          s.scale.set(rad, rad * 0.8, rad * 1.1);
          s.position.set(x + (r() - 0.5) * 0.15, CLOUD_TOP - rad * 0.8, z);
          g.add(s);
        }
      }
      return g;
    },
    makeSpring() {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 2.0), [springSide, springSide, springTop, springSide, springSide, springSide]);
      top.position.y = 0.28; g.add(top);
      for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8), coilMat); c.position.set(x, 0.1, z); g.add(c);
      }
      g.userData.pad = top;
      return g;
    },
    makeHazard() {
      // Giant sweet pea: rises from the clouds below with leaves, pods and pink flowers
      const g = new THREE.Group();
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 22, 10), stalkMat);
      stalk.position.y = -4; g.add(stalk);
      const leafGeo = new THREE.SphereGeometry(0.7, 8, 6);
      const podGeo = new THREE.CapsuleGeometry(0.17, 0.6, 4, 8);
      for (let i = 0; i < 9; i++) {
        const y = -6 + i * 1.6;
        const a = i * 2.1;
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.scale.set(1.1, 0.12, 0.6);
        leaf.position.set(Math.cos(a) * 0.9, y, Math.sin(a) * 0.9);
        leaf.rotation.y = -a; leaf.rotation.z = 0.3;
        g.add(leaf);
        if (i % 2 === 0) {
          const pod = new THREE.Mesh(podGeo, podMat);
          pod.position.set(Math.cos(a + 1.5) * 0.55, y - 0.5, Math.sin(a + 1.5) * 0.55);
          pod.rotation.z = 0.5; g.add(pod);
        }
      }
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), flowerMat);
      flower.position.y = 7.1; flower.scale.set(1, 0.7, 1); g.add(flower);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lambert(0xffe74a));
      bud.position.y = 7.45; g.add(bud);
      g.userData.update = (t) => { g.rotation.y = t * 0.6; g.rotation.z = Math.sin(t * 1.7) * 0.05; };
      return g;
    },
    makeFinish() {
      const g = new THREE.Group();
      const cols = [0xff5a5a, 0xffa53b, 0xffe74a, 0x5ee06b, 0x4fb3ff, 0xa66bff];
      cols.forEach((c, i) => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(4.9 - i * 0.3, 0.16, 6, 32, Math.PI), basic(c));
        g.add(arc);
      });
      return g;
    },
    makeBackdrop(scene) {
      const puffs = [];
      const r = rng(11);
      for (let i = 0; i < 22; i++) {
        const c = new THREE.Group();
        const n = 3 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) {
          const s = new THREE.Mesh(puffGeo, bgCloudMat);
          const rad = 1.4 + r() * 1.8;
          s.scale.set(rad * 1.3, rad * 0.8, rad);
          s.position.set(k * 2.2 - n, r() * 1.2, (r() - 0.5) * 2);
          c.add(s);
        }
        c.userData.seed = r();
        scene.add(c);
        puffs.push(c);
      }
      const place = (c, zBase) => {
        const side = c.userData.seed < 0.5 ? -1 : 1;
        c.position.set(side * (12 + Math.random() * 30), -6 + Math.random() * 14, zBase - Math.random() * 40);
      };
      puffs.forEach((c, i) => place(c, -i * 10));
      return {
        update(pz) { for (const c of puffs) if (c.position.z > pz + 25) place(c, pz - 170); },
        dispose() { puffs.forEach((c) => scene.remove(c)); },
      };
    },
  };
}

// ---------------------------------------------------------------------------
// HELL
// ---------------------------------------------------------------------------
function hellTheme() {
  const lavaTex = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#c41d00'); gr.addColorStop(0.5, '#ff6a00'); gr.addColorStop(1, '#c41d00');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,${200 + r() * 55},${60 + r() * 80},${0.25 + r() * 0.4})`;
      g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); g.fill();
    }
    // dark crust plates you run on
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(40,8,4,${0.55 + r() * 0.3})`;
      const x = r() * w, y = r() * h, s = 8 + r() * 20;
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y - s * 0.3); g.lineTo(x + s * 0.7, y + s); g.lineTo(x - s * 0.8, y + s * 0.6); g.lineTo(x - s, y - s * 0.4); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(255,230,140,.8)'; g.lineWidth = 4; g.setLineDash([26, 22]);
    for (const u of [0.5 - LANE_W / 2 / ROAD_W, 0.5 + LANE_W / 2 / ROAD_W]) { g.beginPath(); g.moveTo(u * w, 0); g.lineTo(u * w, h); g.stroke(); }
  });
  const roadTop = basic(0xffffff, { map: lavaTex });
  const roadSide = lambert(0x2a0a05, { emissive: 0x5a1000, emissiveIntensity: 0.6 });

  const skyTex = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0d0202'); gr.addColorStop(0.5, '#3a0805'); gr.addColorStop(0.8, '#8a1a05'); gr.addColorStop(1, '#ff5a1f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, false);

  // Collectible flame
  const flameOuterGeo = new THREE.ConeGeometry(0.32, 0.9, 10); flameOuterGeo.translate(0, 0.25, 0);
  const flameInnerGeo = new THREE.ConeGeometry(0.17, 0.55, 8); flameInnerGeo.translate(0, 0.12, 0);
  const flameBallGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const flameOuter = basic(0xff5a00, { transparent: true, opacity: 0.92 });
  const flameInner = basic(0xffe14a);

  const iron = lambert(0x221614);
  const ember = basic(0xff6a00);
  const postGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
  const railGeo = new THREE.BoxGeometry(2.05, 0.16, 0.12);
  const tipGeo = new THREE.ConeGeometry(0.11, 0.22, 4);

  const gateTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#2b1410'; g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.3})`; g.fillRect(r() * w, r() * h, 10 + r() * 30, 6 + r() * 14); }
    g.strokeStyle = '#ff6a00'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    g.shadowColor = '#ff8a00'; g.shadowBlur = 16; g.fillStyle = '#ffb000';
    g.beginPath(); g.moveTo(w / 2, h / 2 + 34); g.lineTo(w / 2 + 30, h / 2 - 2); g.lineTo(w / 2 + 12, h / 2 - 2); g.lineTo(w / 2 + 12, h / 2 - 32); g.lineTo(w / 2 - 12, h / 2 - 32); g.lineTo(w / 2 - 12, h / 2 - 2); g.lineTo(w / 2 - 30, h / 2 - 2); g.fill();
  }, false);
  const gateMat = lambert(0xffffff, { map: gateTex, emissive: 0x401000, emissiveIntensity: 0.6 });

  const smokeMat = lambert(0x8a8a8a, { emissive: 0x3c3c3c, emissiveIntensity: 0.8 });
  const puffGeo = new THREE.SphereGeometry(1, 12, 9);

  const springTex = arrowSign('#3a0d07', '#ffd000', '#ff6a00', true);
  const springTop = lambert(0xffffff, { map: springTex, emissive: 0xff4a00, emissiveIntensity: 0.5 });
  const rock = lambert(0x3a2420);

  const lavaGlow = basic(0xff5a00);
  const lavaHot = basic(0xffc23a);
  const blobGeo = new THREE.SphereGeometry(1, 10, 8);

  const volcanoMat = lambert(0x2a1410);
  const craterMat = basic(0xff4a00);

  return {
    key: 'hell',
    title: 'Hell Mode',
    collectName: 'flames',
    collectIcon: '🔥',
    fog: 0x3a0805, fogNear: 35, fogFar: 140,
    background: skyTex,
    hemi: [0xffb08a, 0x400800, 1.1],
    sun: [0xffa060, 1.5],
    buildRunner: buildCentaur,
    roadMaterials: [roadSide, roadSide, roadTop, roadSide, roadSide, roadSide],
    edgeMaterial: basic(0xffd23a),
    belowY: -8,
    roadTexture: lavaTex,
    makeBelow() {
      const tex = lavaTex.clone(); tex.needsUpdate = true; tex.repeat.set(40, 40);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), basic(0x7a2a14, { map: tex }));
      m.rotation.x = -Math.PI / 2;
      return { mesh: m, update(t) { tex.offset.set(t * 0.02, t * 0.05); } };
    },
    makeCollectible() {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(flameBallGeo, flameOuter));
      const o = new THREE.Mesh(flameOuterGeo, flameOuter); o.position.y = 0.1; g.add(o);
      const i = new THREE.Mesh(flameInnerGeo, flameInner); i.position.y = 0.05; g.add(i);
      g.userData.flicker = true;
      return g;
    },
    makeFence() {
      const g = new THREE.Group();
      for (const x of [-0.95, 0, 0.95]) {
        const p = new THREE.Mesh(postGeo, iron); p.position.set(x, 0.5, 0); g.add(p);
        const t = new THREE.Mesh(tipGeo, ember); t.position.set(x, 1.1, 0); g.add(t);
      }
      const r1 = new THREE.Mesh(railGeo, iron); r1.position.y = 0.78; g.add(r1);
      const r2 = new THREE.Mesh(railGeo, iron); r2.position.y = 0.42; g.add(r2);
      return g;
    },
    makeGate() {
      const g = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.3), gateMat);
      panel.position.y = GATE_BOTTOM + 0.75; g.add(panel);
      const pg = new THREE.BoxGeometry(0.2, GATE_BOTTOM + 1.5, 0.2);
      for (const s of [-1, 1]) { const p = new THREE.Mesh(pg, iron); p.position.set(s * 1.08, (GATE_BOTTOM + 1.5) / 2, 0); g.add(p); }
      return g;
    },
    makeCloud(len) {
      const g = new THREE.Group();
      const n = Math.max(3, Math.round(len / 1.3));
      const r = rng(len * 77);
      for (let i = 0; i < n; i++) {
        const z = -len / 2 + (i + 0.5) * (len / n);
        for (const x of [-0.45, 0.45]) {
          const s = new THREE.Mesh(puffGeo, smokeMat);
          const rad = 0.72 + r() * 0.18;
          s.scale.set(rad, rad * 0.8, rad * 1.1);
          s.position.set(x + (r() - 0.5) * 0.15, CLOUD_TOP - rad * 0.8, z);
          g.add(s);
        }
      }
      return g;
    },
    makeSpring() {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 2.0), [rock, rock, springTop, rock, rock, rock]);
      top.position.y = 0.28; g.add(top);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.2, 8), rock); base.position.y = 0.1; g.add(base);
      g.userData.pad = top;
      return g;
    },
    makeHazard() {
      // Lava bursting up from the lava sea below
      const g = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 16, 10, 1, true), lavaGlow);
      col.position.y = -1; g.add(col);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 16, 8), lavaHot);
      core.position.y = -1; g.add(core);
      const blobs = [];
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(blobGeo, i % 2 ? lavaHot : lavaGlow);
        b.userData.phase = i / 9;
        b.userData.dir = new THREE.Vector3(Math.cos(i * 2.4), 0, Math.sin(i * 2.4));
        g.add(b); blobs.push(b);
      }
      const head = new THREE.Mesh(blobGeo, lavaGlow); head.position.y = 7; head.scale.set(1.2, 0.8, 1.2); g.add(head);
      g.userData.update = (t) => {
        for (const b of blobs) {
          const p = (t * 0.7 + b.userData.phase) % 1;
          const s = 0.25 + (1 - p) * 0.3;
          b.scale.setScalar(s);
          b.position.set(b.userData.dir.x * p * 1.6, 6.5 + Math.sin(p * Math.PI) * 1.6 - p * 1.2, b.userData.dir.z * p * 1.6);
        }
        const k = 1 + Math.sin(t * 9) * 0.06;
        col.scale.set(k, 1, k);
        head.scale.set(1.2 * k, 0.8 + Math.sin(t * 7) * 0.12, 1.2 * k);
      };
      return g;
    },
    makeFinish() {
      const g = new THREE.Group();
      const pg = new THREE.BoxGeometry(0.8, 6, 0.8);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(pg, iron); p.position.set(s * 4.4, 3, 0); g.add(p);
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), lavaGlow); bowl.position.set(s * 4.4, 6.3, 0); g.add(bowl);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.7, 0.9), iron); lintel.position.y = 5.6; g.add(lintel);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.18, 0.95), lavaGlow); glow.position.y = 5.3; g.add(glow);
      return g;
    },
    makeBackdrop(scene) {
      const items = [];
      const r = rng(21);
      const coneGeo = new THREE.ConeGeometry(1, 1, 9, 1, true);
      const craterGeo = new THREE.CylinderGeometry(1, 1, 0.1, 9);
      for (let i = 0; i < 14; i++) {
        const v = new THREE.Group();
        const h = 10 + r() * 16, w = h * (0.8 + r() * 0.4);
        const cone = new THREE.Mesh(coneGeo, volcanoMat); cone.scale.set(w, h, w); cone.position.y = h / 2; v.add(cone);
        const crater = new THREE.Mesh(craterGeo, craterMat); crater.scale.set(w * 0.22, 1, w * 0.22); crater.position.y = h * 0.78; v.add(crater);
        v.userData.seed = r();
        scene.add(v); items.push(v);
      }
      // floating embers around the runner
      const N = 160;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 14 - 4; pos[i * 3 + 2] = -Math.random() * 80; }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const embers = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffa030, size: 0.18 }));
      scene.add(embers);
      const place = (v, zBase) => {
        const side = v.userData.seed < 0.5 ? -1 : 1;
        v.position.set(side * (32 + Math.random() * 45), -14, zBase - Math.random() * 50);
      };
      items.forEach((v, i) => place(v, -i * 14));
      return {
        update(pz, t) {
          for (const v of items) if (v.position.z > pz + 30) place(v, pz - 170);
          embers.position.z = pz;
          const a = pg.attributes.position;
          for (let i = 0; i < N; i++) {
            let y = a.array[i * 3 + 1] + 0.03;
            if (y > 10) y = -4;
            a.array[i * 3 + 1] = y;
          }
          a.needsUpdate = true;
          embers.rotation.y = Math.sin(t * 0.1) * 0.05;
        },
        dispose() { items.forEach((v) => scene.remove(v)); scene.remove(embers); },
      };
    },
  };
}

const cache = {};
export function getTheme(key) {
  if (!cache[key]) cache[key] = key === 'hell' ? hellTheme() : heavenTheme();
  return cache[key];
}
