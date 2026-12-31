// The two runners, built from simple shapes so they stay light on TV sticks.
// Both face -Z (away from the camera). The root sits on the ground (y = 0).
import * as THREE from 'three';

const RAINBOW = [0xff5a5a, 0xffa53b, 0xffe74a, 0x5ee06b, 0x4fb3ff, 0xa66bff];

function mat(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, ...extra });
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

/** Horse body with four legs and a tail: shared by the unicorn and the centaur. */
function buildHorse({ coat, hoof, tailColors, maneColors }) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // everything that bobs while galloping
  root.add(body);
  const coatMat = mat(coat);
  const hoofMat = mat(hoof);

  const torso = mesh(new THREE.CapsuleGeometry(0.33, 0.85, 6, 12), coatMat, 0, 1.02, 0);
  torso.rotation.x = Math.PI / 2;
  body.add(torso);

  // Legs: pivot at the hip so they can swing
  const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.78, 8);
  const hoofGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8);
  const legs = [];
  for (const [x, z, front] of [[-0.17, -0.42, 1], [0.17, -0.42, 1], [-0.17, 0.42, 0], [0.17, 0.42, 0]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.88, z);
    pivot.add(mesh(legGeo, coatMat, 0, -0.39, 0));
    pivot.add(mesh(hoofGeo, hoofMat, 0, -0.82, 0));
    pivot.userData.front = front;
    pivot.userData.side = x < 0 ? 0 : 1;
    body.add(pivot);
    legs.push(pivot);
  }

  // Tail: a bunch of coloured strands
  const tail = new THREE.Group();
  tail.position.set(0, 1.18, 0.66);
  const strandGeo = new THREE.BoxGeometry(0.07, 0.07, 0.75);
  strandGeo.translate(0, 0, 0.37);
  tailColors.forEach((c, i) => {
    const s = mesh(strandGeo, mat(c));
    const a = (i / tailColors.length - 0.5) * 0.9;
    s.rotation.set(0.55 + Math.abs(a) * 0.3, a * 0.5, 0);
    s.position.x = a * 0.12;
    tail.add(s);
  });
  body.add(tail);

  // Neck
  const neck = mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.7, 10), coatMat, 0, 1.38, -0.62);
  neck.rotation.x = -0.55;
  body.add(neck);

  // Mane along the back of the neck
  if (maneColors) {
    const tuftGeo = new THREE.BoxGeometry(0.13, 0.26, 0.2);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const tuft = mesh(tuftGeo, mat(maneColors[i % maneColors.length]),
        0, 1.2 + t * 0.62, -0.25 - t * 0.42);
      tuft.rotation.x = -0.55;
      tuft.scale.setScalar(1.2 - t * 0.25);
      body.add(tuft);
      // hair falling on both sides of the neck
      for (const sx of [-1, 1]) {
        const side = mesh(tuftGeo, tuft.material, sx * 0.13, 1.1 + t * 0.6, -0.3 - t * 0.42);
        side.rotation.set(-0.55, 0, sx * 0.25);
        side.scale.set(0.6, 1.3, 1);
        body.add(side);
      }
    }
  }
  return { root, body, legs, tail, coatMat };
}

function addHorseHead(body, coatMat, { eye = 0x221133, ears = true } = {}) {
  const head = new THREE.Group();
  head.position.set(0, 1.72, -0.86);
  head.rotation.x = 0.35;
  head.add(mesh(new THREE.BoxGeometry(0.26, 0.28, 0.32), coatMat, 0, 0, 0));
  head.add(mesh(new THREE.BoxGeometry(0.22, 0.2, 0.3), coatMat, 0, -0.05, -0.26)); // snout
  const eyeGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const eyeMat = mat(eye);
  head.add(mesh(eyeGeo, eyeMat, -0.135, 0.05, -0.04));
  head.add(mesh(eyeGeo, eyeMat, 0.135, 0.05, -0.04));
  if (ears) {
    const earGeo = new THREE.ConeGeometry(0.05, 0.14, 6);
    head.add(mesh(earGeo, coatMat, -0.08, 0.2, 0.08));
    head.add(mesh(earGeo, coatMat, 0.08, 0.2, 0.08));
  }
  body.add(head);
  return head;
}

/** White unicorn with rainbow mane, tail and horn, and a little rider. */
export function buildUnicorn() {
  const h = buildHorse({
    coat: 0xffffff, hoof: 0xd9c6ff,
    tailColors: RAINBOW, maneColors: RAINBOW,
  });
  const head = addHorseHead(h.body, h.coatMat, { eye: 0x3b2a7a });

  // Rainbow horn: stacked rings of colour
  const horn = new THREE.Group();
  horn.position.set(0, 0.17, -0.1);
  horn.rotation.x = -0.55;
  let r = 0.06;
  RAINBOW.forEach((c, i) => {
    const seg = mesh(new THREE.CylinderGeometry(r - 0.009, r, 0.075, 8), mat(c, { emissive: c, emissiveIntensity: 0.25 }), 0, i * 0.075, 0);
    horn.add(seg);
    r -= 0.009;
  });
  horn.add(mesh(new THREE.ConeGeometry(r, 0.12, 8), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }), 0, RAINBOW.length * 0.075 + 0.02, 0));
  head.add(horn);

  // Rider: a little girl in a pink dress with pigtails
  const girl = new THREE.Group();
  girl.position.set(0, 1.33, -0.05);
  const skin = mat(0xffd9b8);
  const dress = mat(0xff7ac8);
  const hair = mat(0x8a4a1c);
  const skirt = mesh(new THREE.ConeGeometry(0.24, 0.26, 10), dress, 0, 0.08, 0);
  girl.add(skirt);
  girl.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 10), dress, 0, 0.3, 0));
  const legGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.32, 6);
  for (const s of [-1, 1]) {
    const leg = mesh(legGeo, skin, s * 0.2, -0.05, -0.05);
    leg.rotation.z = s * 0.5;
    girl.add(leg);
    const arm = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), skin, s * 0.13, 0.32, -0.12);
    arm.rotation.set(-1.1, 0, s * -0.3);
    girl.add(arm);
  }
  girl.add(mesh(new THREE.SphereGeometry(0.13, 12, 10), skin, 0, 0.58, 0));
  const hairCap = mesh(new THREE.SphereGeometry(0.145, 12, 10), hair, 0, 0.61, 0.025);
  girl.add(hairCap);
  const tailGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const pigL = mesh(tailGeo, hair, -0.16, 0.55, 0.07); pigL.scale.set(0.8, 1.5, 0.8);
  const pigR = mesh(tailGeo, hair, 0.16, 0.55, 0.07); pigR.scale.set(0.8, 1.5, 0.8);
  girl.add(pigL, pigR);
  // bows
  const bowMat = mat(0xffe74a);
  girl.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), bowMat, -0.15, 0.65, 0.07));
  girl.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), bowMat, 0.15, 0.65, 0.07));
  h.body.add(girl);
  h.rider = girl;
  return h;
}

/** Centaur: dark horse body with a human upper body, little horns and a fiery tail. */
export function buildCentaur() {
  const fire = [0xff3b00, 0xff7a00, 0xffb000, 0xff3b00, 0xffd23a, 0xff5a00];
  const h = buildHorse({
    coat: 0x4a2a1a, hoof: 0x1a0c06,
    tailColors: fire, maneColors: null,
  });
  h.tail.children.forEach((s) => { s.material.emissive = new THREE.Color(s.material.color); s.material.emissiveIntensity = 0.6; });
  // Hide the horse neck: the human body rises from the front
  h.body.children.filter((c) => c.geometry && c.geometry.type === 'CylinderGeometry' && c.position.z < -0.5).forEach((c) => { c.visible = false; });

  const skin = mat(0xc98a5c);
  const up = new THREE.Group();
  up.position.set(0, 1.15, -0.52);
  up.rotation.x = -0.12;
  // torso
  up.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.62, 10), skin, 0, 0.32, 0));
  // belt
  up.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10), mat(0x2a1208), 0, 0.04, 0));
  // shoulders + arms
  up.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), skin, -0.27, 0.58, 0));
  up.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), skin, 0.27, 0.58, 0));
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.5, 8), skin, s * 0.32, 0.38, -0.1);
    arm.rotation.set(-0.6, 0, s * 0.25);
    up.add(arm);
  }
  // spear in the right hand
  const spear = new THREE.Group();
  spear.position.set(0.36, 0.2, -0.3);
  spear.rotation.x = -1.2;
  spear.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), mat(0x3a2010), 0, 0, 0));
  spear.add(mesh(new THREE.ConeGeometry(0.06, 0.2, 6), mat(0xffa500, { emissive: 0xff5a00, emissiveIntensity: 0.8 }), 0, 0.74, 0));
  up.add(spear);
  // head
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0);
  head.add(mesh(new THREE.SphereGeometry(0.16, 12, 10), skin, 0, 0, 0));
  head.add(mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x140805), 0, 0.03, 0.02));
  const hornMat = mat(0xffe3c2);
  for (const s of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.035, 0.16, 6), hornMat, s * 0.1, 0.15, 0);
    horn.rotation.z = -s * 0.4;
    head.add(horn);
  }
  const eyeMat = mat(0xffd000, { emissive: 0xffb000, emissiveIntensity: 1 });
  head.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat, -0.06, 0.02, -0.14));
  head.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat, 0.06, 0.02, -0.14));
  // long hair down the back
  const hairBack = mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), mat(0x140805), 0, -0.14, 0.14);
  head.add(hairBack);
  up.add(head);
  // a small red cape
  const cape = mesh(new THREE.BoxGeometry(0.5, 0.55, 0.03), mat(0xb3120a, { side: THREE.DoubleSide }), 0, 0.33, 0.24);
  cape.rotation.x = 0.25;
  up.add(cape);
  h.body.add(up);
  h.rider = up;
  return h;
}

/**
 * Pose the runner every frame.
 * state: 'run' | 'jump' | 'slide' | 'fall'
 */
export function animateRunner(h, t, state, speedFactor = 1) {
  const f = t * 13 * speedFactor;
  if (state === 'run') {
    for (const leg of h.legs) {
      const phase = (leg.userData.front ? 0 : Math.PI) + leg.userData.side * 0.6;
      leg.rotation.x = Math.sin(f + phase) * 0.75;
    }
    h.body.position.y = Math.abs(Math.sin(f)) * 0.08;
    h.body.rotation.x = Math.sin(f * 2) * 0.03;
    h.tail.rotation.x = Math.sin(f) * 0.15;
  } else if (state === 'jump' || state === 'fall') {
    for (const leg of h.legs) leg.rotation.x = leg.userData.front ? -1.1 : 0.9;
    h.body.position.y = 0;
    h.body.rotation.x = -0.12;
    h.tail.rotation.x = 0.35;
  } else if (state === 'slide') {
    for (const leg of h.legs) leg.rotation.x = leg.userData.front ? -1.35 : 1.35;
    h.body.position.y = -0.35;
    h.body.rotation.x = 0;
    h.tail.rotation.x = 0.4;
  }
  if (h.rider) {
    if (h.riderBaseX === undefined) h.riderBaseX = h.rider.rotation.x;
    h.rider.rotation.z = Math.sin(f * 0.5) * 0.04;
    const lean = state === 'slide' ? -1.0 : 0;
    h.rider.rotation.x += (h.riderBaseX + lean - h.rider.rotation.x) * 0.35;
  }
  const sy = state === 'slide' ? 0.72 : 1;
  h.root.scale.y += (sy - h.root.scale.y) * 0.4;
}
