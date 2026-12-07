// Life on the hill while walking about (#453, the owner's picks on review/life-ideas.html; the hill after the quay and
// the mangroves, #469). The world notices you as you pass, with no tap and nothing marked from afar:
//  - flowers by the path open as you come near and close again behind you (and stay closed at night)
//  - butterflies resting on the flowers lift off as you come near, flutter away and settle somewhere else (by day)
//  - grasshoppers in the grass spring away from your feet, and hop home once you've gone
//  - dandelion clocks by the path blow away in a puff of seeds as you brush past, and slowly grow back
//  - sheep grazing in the field look up at you and watch you go by, then put their heads back down
//  - frogs on the ponds' lily pads plop into the water if you hurry up to them; walk up slowly and they stay
//  - washing day at the cottage: a neighbour pegs out the washing on a line in front of it (by day and golden hour),
//    and says one line when tapped
// All of it only while walking about; it fades with the walking world as the lesson begins. Reduced motion slows it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, bake, reduced, smooth, lerp, mulberry32, vcMat, points } from '../../core/helpers.js';
import { makePerson } from '../../core/characters.js';

// the washer (#469), in the eye-level style (#266): a blush blouse, a slate-lilac skirt with a white apron, a sea-green
// headscarf over a bun, deep brown skin; both hands raised to the line
export const HILL_LOOKS = {
  washer: { top: 0xe8a7b4, skirt: 0x7d8aa8, apron: 0xf4f0e6, stockings: 0xd9cbb8, boots: 0x5e4634, hat: 'headscarf', hatCol: 0x9cc4b8, hairStyle: 'bun', hair: 0x3b2a20, skin: 0xa86e4e, hold: 'peg' }
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angTo = (a, b, k) => a + wrap(b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createHillLife({ world, shapes, ground, LANE, FRONT, BACK, X0, X1, PH, POND_Y, walking, me, camera, getKey, getWind, isClear = () => true }) {
  const g = new THREE.Group(); world.add(g);
  const mats = [];
  const mat = () => { const m = vcMat.clone(); mats.push(m); return m; };
  const sp = () => (reduced ? 0.5 : 1);
  const rng = mulberry32(469), R = (a, b) => a + rng() * (b - a);

  // ---------- where small things may go: clear of everything solid or wet, and off the worn track ----------
  function shapeDist(s, x, z) {
    if (s.kind === 'c') return Math.hypot(x - s.x, z - s.z) - s.r;
    if (s.kind === 'b') {
      const c = Math.cos(s.ry || 0), n = Math.sin(s.ry || 0), dx = x - s.x, dz = z - s.z, lx = dx * c - dz * n, lz = dx * n + dz * c;
      const qx = Math.abs(lx) - s.hx, qz = Math.abs(lz) - s.hz; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
    if (s.kind === 's') return segDist(x, z, s.ax, s.az, s.bx, s.bz) - s.r;
    return 9;
  }
  function segDist(x, z, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1, k = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1); return Math.hypot(ax + vx * k - x, az + vz * k - z); }
  // the worn track: along the front of the hill, then bending down past the bottom pond and away to the gate
  const TRACK = [[X0 + 0.5, LANE], [7.4, LANE], [8.0, 2.5], [9.2, 3.15], [14, 3.4]];
  const trackDist = (x, z) => { let d = 9; for (let i = 1; i < TRACK.length; i++) d = Math.min(d, segDist(x, z, ...TRACK[i - 1], ...TRACK[i])); return d; };
  const placed = [];   // [x, z, room] of everything this file puts down, so nothing lands on anything else
  function clearOf(x, z, r, { track = 0.45, others = true } = {}) {
    if (x < X0 + 0.6 || x > 13.2 || z < -8.2 || z > 8.2) return false;
    if (track && trackDist(x, z) < track + r) return false;
    if (shapes.some((s) => !s.off && !s.cam && shapeDist(s, x, z) < r)) return false;
    return !others || !placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + r);
  }
  const fr = new THREE.Frustum(), fm = new THREE.Matrix4();
  const seen = (v) => { fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(fm); return fr.containsPoint(v); };

  // ---------- the washing line and the washer, in front of the cottage, across the path ----------
  // The line runs from (-5.3, 3.9) to (-3.3, 3.9), 2.5 out from the path, 1.9 from the lamp at (-2.9, 2.0) and about a
  // metre from the hen hiding in the field (-6.0, 4.6) and her route there. The washer stands behind it (z 4.35), facing
  // the path, so you see her face over the washing; her basket waits behind her at (-4.3, 4.85). The line is solid, so
  // nobody walks through the washing.
  const LZ = 3.9, LX0 = -5.3, LX1 = -3.3, WZ = 4.35, BASKET = [-4.3, 4.85];
  const SLOTS = [-5.06, -4.74, -4.42, -4.1, -3.78, -3.5];
  const lineY = (x) => ground(x, LZ) + 1.08;
  const basketG = new THREE.Group(); g.add(basketG);
  {
    const W = [];
    [LX0, LX1].forEach((x) => { const y0 = ground(x, LZ); W.push(part(new THREE.CylinderGeometry(0.035, 0.045, 1.2, 6), 0x8a6a4e, { x, y: y0 + 0.6, z: LZ }), part(new THREE.BoxGeometry(0.16, 0.035, 0.035), 0x8a6a4e, { x, y: y0 + 1.12, z: LZ })); });
    // the line itself, a little slack in the middle
    { const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, x = lerp(LX0, LX1, u); pts.push(new THREE.Vector3(x, lineY(x) - Math.sin(u * Math.PI) * 0.04, LZ)); }
      W.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.007, 4), 0xefe6cf, { n: 0 })); }
    bake(W, g, { mat: mat() });
    // the willow basket, with folded washing in it (#480, the owner: "The washing bucket shouldn't be out when it's
    // raining": it is its own piece now, and goes in and comes out with her, so it's never out in the rain or at night)
    const [bx, bz] = BASKET, by = ground(bx, bz); W.length = 0;
    W.push(part(new THREE.CylinderGeometry(0.17, 0.13, 0.15, 10), 0xb08a5e, { x: bx, y: by + 0.075, z: bz, n: 0.2, ns: 9 }), part(new THREE.TorusGeometry(0.17, 0.014, 4, 12), 0x9a7650, { x: bx, y: by + 0.15, z: bz, rx: Math.PI / 2 }));
    [[0xefe3cf, -0.04], [0xe8a7b4, 0.04], [0x9cc4b8, 0]].forEach(([c, dx], i) => W.push(part(new THREE.BoxGeometry(0.16, 0.035, 0.12), c, { x: bx + dx, y: by + 0.13 + i * 0.03, z: bz + dx * 0.5, ry: i * 0.5 })));
    bake(W, basketG, { mat: mat() });
  }
  shapes.push({ kind: 's', ax: LX0, az: LZ, bx: LX1, bz: LZ, r: 0.16, y0: -20, y1: ground(-4.3, LZ) + 1.15 });
  shapes.push({ kind: 'c', x: BASKET[0], z: BASKET[1], r: 0.2, y0: -20, y1: ground(...BASKET) + 0.2, get off() { return !W.out; } });
  placed.push([(LX0 + LX1) / 2, LZ, 1.2], [(LX0 + LX1) / 2, WZ, 1.0], [...BASKET, 0.4]);
  // six pieces of washing, each made hanging down from its peg on the line
  const CLOTH = [0xefe3cf, 0x9cc4b8, 0xe8a7b4, 0xb7a3d6, 0xa9c6e0, 0xf6f1e4];
  const garments = SLOTS.map((x, i) => {
    const q = new THREE.Group(); q.position.set(x, lineY(x) - Math.sin(((x - LX0) / (LX1 - LX0)) * Math.PI) * 0.04, LZ); g.add(q);
    const c = CLOTH[i], P = [];
    if (i === 0) P.push(part(new THREE.BoxGeometry(0.28, 0.42, 0.012), c, { y: -0.21, n: 0.05 }));                       // a sheet
    if (i === 1) { P.push(part(new THREE.BoxGeometry(0.2, 0.26, 0.014), c, { y: -0.15 })); [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(0.1, 0.07, 0.014), c, { x: sd * 0.13, y: -0.06, rz: sd * -0.6 }))); }   // a shirt
    if (i === 2) { P.push(part(new THREE.BoxGeometry(0.22, 0.32, 0.012), c, { y: -0.16 })); P.push(part(new THREE.BoxGeometry(0.222, 0.03, 0.014), 0xf6f1e4, { y: -0.26 })); }   // a striped towel
    if (i === 3) [-0.05, 0.05].forEach((dx) => { P.push(part(new THREE.BoxGeometry(0.055, 0.16, 0.014), c, { x: dx, y: -0.08 })); P.push(part(new THREE.BoxGeometry(0.08, 0.05, 0.014), c, { x: dx + 0.015, y: -0.16 })); });   // socks
    if (i === 4) P.push(part(new THREE.CylinderGeometry(0.07, 0.15, 0.38, 4, 1), c, { y: -0.2, ry: Math.PI / 4, sz: 0.08 }));   // a little dress
    if (i === 5) P.push(part(new THREE.BoxGeometry(0.22, 0.18, 0.012), c, { y: -0.1 }));                                       // a pillowcase
    [-0.07, 0.07].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.018, 0.045, 0.02), 0xb08a5e, { x: i === 3 ? dx * 0.7 : dx, y: 0 })));   // its pegs
    bake(P, q, { mat: mat(), cast: true });
    return { q, shown: 0, k: 0 };
  });
  const washer = makePerson(HILL_LOOKS.washer, PH); g.add(washer.g);
  washer.g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); o.castShadow = true; } });
  // the piece of washing in her hands, between them
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.03), new THREE.MeshLambertMaterial({ color: CLOTH[2] })); mats.push(cloth.material);
  cloth.position.set(0, 0.19, 0.33); if (washer.arms) washer.arms.add(cloth); cloth.visible = false;
  const W = { out: true, x: SLOTS[2], yaw: Math.PI, phase: 0, next: 2, env: 0, holdT: 0, talk: null, arms: 1.5, lean: 0 };
  shapes.push({ kind: 'b', x: (SLOTS[0] + SLOTS[5]) / 2, z: WZ, hx: (SLOTS[5] - SLOTS[0]) / 2 + 0.3, hz: 0.3, y0: -20, y1: ground(-4.3, WZ) + 1.3, cam: true, person: true, get off() { return !W.out; } });
  const _wp = new THREE.Vector3();
  function setWasher(on) { W.out = on; washer.g.visible = on; basketG.visible = on; garments.forEach((o) => { o.q.visible = on && o.shown > 0; }); }
  // pre: how many pieces are already up (two if she's been at it a while, none if she has only just come out)
  function resetWashing(pre = 2) {
    garments.forEach((o, i) => { o.shown = i < pre ? 1 : 0; o.k = o.shown; o.q.scale.setScalar(Math.max(0.001, o.k)); o.q.visible = W.out && o.shown > 0; });
    Object.assign(W, { x: SLOTS[pre], yaw: Math.PI, phase: 0, next: pre, env: 0, holdT: 0, arms: 1.5, lean: 0 }); cloth.visible = false;
  }
  // One piece at a time (about 7 s): turn to the basket, bend and pick it up, turn back to the line, reach up and peg
  // it, lower the arms, then step along to the next place on the line (waiting if you're standing there).
  function stepWasher(t, dt, w) {
    // (#471) no washing until the rain has passed or the morning mist has cleared; then she starts on an empty line
    const want = getKey() !== 'night' && isClear();
    if (want !== W.out && W.talk !== 'washer' && !seen(_wp.set(-4.3, ground(-4.3, LZ) + 0.8, LZ + 0.2))) { setWasher(want); if (want) resetWashing(0); }
    if (!W.out) return;
    if (W.holdT > 0) W.holdT -= dt;
    const talk = W.talk === 'washer' || W.holdT > 0;
    W.env = clamp(W.env + (talk ? 1 : -1) * dt * sp() / 1.2, 0, 1);
    let yawT = Math.PI, armsT = 1.5, leanT = 0, wait = false;
    if (W.next < SLOTS.length) {
      const p = W.phase, toBasket = Math.atan2(BASKET[0] - W.x, BASKET[1] - WZ);
      if (p < 1.0) yawT = toBasket;
      else if (p < 2.2) { yawT = toBasket; armsT = 2.0; leanT = 0.38; }
      else if (p < 3.0) { yawT = toBasket; armsT = 1.5; cloth.visible = true; }
      else if (p < 4.0) { yawT = Math.PI; armsT = 1.5; }
      else if (p < 5.2) { yawT = Math.PI; armsT = 0; }
      else if (p < 6.0) { yawT = Math.PI; armsT = 1.5; }
      else {
        // step along to the next place, unless you're standing just there
        const nx = SLOTS[Math.min(SLOTS.length - 1, W.next + 1)];
        if (w && Math.hypot(w.x - nx, w.z - WZ) < 0.75 && W.next + 1 < SLOTS.length) wait = true;
      }
      if (p >= 2.2 && p < 5.2) cloth.material.color.setHex(CLOTH[W.next]);
      if (!talk && !wait) {
        const before = W.phase; W.phase += dt * sp();
        if (before < 5.2 && W.phase >= 5.2) { garments[W.next].shown = 1; cloth.visible = false; }
        if (W.phase >= 6.0 && W.next + 1 < SLOTS.length) { const f = smooth(clamp((W.phase - 6.0) / 1.0, 0, 1)); W.x = lerp(SLOTS[W.next], SLOTS[W.next + 1], f); }
        if (W.phase >= 7.0) { W.phase = 0; W.next++; }
      }
    } else if (w) {
      // all pegged out: she stands back to look at it, and glances your way if you're near
      const d = Math.hypot(w.x - W.x, w.z - WZ);
      if (d < 3) yawT = angTo(Math.PI, Math.atan2(w.x - W.x, w.z - WZ), 0.55 * smooth((3 - d) / 1.2));
    }
    // talking: arms down, facing you
    const toYou = w ? Math.atan2(w.x - W.x, w.z - WZ) : yawT, e = smooth(W.env);
    const goal = angTo(yawT, toYou, e);
    W.yaw += clamp(wrap(goal - W.yaw), -dt * 2.0 * sp(), dt * 2.0 * sp());
    W.arms += clamp(lerp(armsT, 1.5, e) - W.arms, -dt * 2.4 * sp(), dt * 2.4 * sp());
    W.lean += clamp(leanT * (1 - e) - W.lean, -dt * 0.9 * sp(), dt * 0.9 * sp());
    washer.g.position.set(W.x, ground(W.x, WZ) + (W.phase > 6.0 && W.phase < 7.0 ? Math.abs(Math.sin((W.phase - 6.0) * Math.PI * 2)) * 0.02 : 0), WZ);
    washer.g.rotation.y = W.yaw;
    if (washer.arms) washer.arms.rotation.x = W.arms;
    washer.body.rotation.x = W.lean;
    // the washing swings in the breeze; a newly pegged piece unfolds from the line
    const wind = getWind();
    garments.forEach((o, i) => {
      o.k = clamp(o.k + (o.shown - o.k) * Math.min(1, dt * 5), 0, 1); o.q.visible = o.k > 0.01; o.q.scale.set(1, Math.max(0.001, o.k), 1);
      o.q.rotation.x = Math.sin(t * (1.1 + i * 0.13) * sp() + i * 1.7) * (0.06 + wind * 0.14);
    });
  }

  // ---------- sheep in the field in front, grazing ----------
  // They stand still (no walking, so no routes to cross), turning slowly as they graze. Each is solid.
  const SHEEP = [[-1.4, 5.3, 0.4], [0.3, 4.6, 2.6], [4.9, 4.9, -0.6], [6.1, 6.4, 1.9]];
  const sheep = SHEEP.map(([x, z, ry], i) => {
    const s = 0.85, q = new THREE.Group(); q.position.set(x, ground(x, z), z); q.rotation.y = ry; g.add(q);
    const P = [part(new THREE.IcosahedronGeometry(0.3 * s, 1), 0xf4f0e6, { y: 0.38 * s, sx: 1.35, n: 0.1 })];
    [[-0.2, -0.12], [-0.2, 0.12], [0.2, -0.12], [0.2, 0.12]].forEach(([a, b]) => P.push(part(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.22 * s, 4), 0x3b3a40, { x: a * s, y: 0.11 * s, z: b * s })));
    bake(P, q, { mat: mat(), cast: true });
    const head = new THREE.Group(); head.rotation.order = 'YZX'; head.position.set(0.33 * s, 0.46 * s, 0); q.add(head);
    bake([part(new THREE.BoxGeometry(0.17 * s, 0.17 * s, 0.15 * s), 0x3b3a40, { x: 0.1 * s }), part(new THREE.SphereGeometry(0.07 * s, 6, 4), 0xf4f0e6, { x: 0.04 * s, y: 0.08 * s, sx: 1.4 }),
      ...[-1, 1].map((sd) => part(new THREE.BoxGeometry(0.03 * s, 0.03 * s, 0.09 * s), 0x3b3a40, { x: 0.05 * s, y: 0.05 * s, z: sd * 0.1 * s, ry: sd * 0.3 }))], head, { mat: mat() });
    shapes.push({ kind: 'c', x, z, r: 0.42, y0: -20, y1: ground(x, z) + 0.6 });
    placed.push([x, z, 0.8]);
    return { q, head, ry, up: 0, away: 99, ph: i * 1.9 };
  });
  function stepSheep(t, dt, w) {
    sheep.forEach((s) => {
      const d = w ? Math.hypot(w.x - s.q.position.x, w.z - s.q.position.z) : 99;
      s.away = d < 3.6 ? 0 : s.away + dt;
      const want = d < 3.6 || s.away < 2.5 ? 1 : 0;
      s.up = clamp(s.up + (want - s.up) * Math.min(1, dt * (want ? 2.2 : 0.9) * sp()), 0, 1);
      s.q.rotation.y = s.ry + Math.sin(t * 0.05 * sp() + s.ph) * 0.35;   // a slow turn as it grazes round its patch
      const rel = w ? clamp(wrap(Math.atan2(-(w.z - s.q.position.z), w.x - s.q.position.x) - s.q.rotation.y), -1.1, 1.1) : 0;
      const e = smooth(s.up), chew = Math.sin(t * 3.1 * sp() + s.ph) * 0.06 * (1 - e);
      s.head.rotation.z = lerp(-0.95 + chew, 0.12, e); s.head.rotation.y = rel * e;
    });
  }

  // ---------- flowers by the path, opening as you come ----------
  const FLOWER_COLS = [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6, 0xf2a7c8];
  const flowers = [];
  for (let tries = 0; tries < 4000 && flowers.length < 56; tries++) {
    // in little clumps along both sides of the path, on the slope and in the front field
    const front = rng() < 0.6, x = R(X0 + 1.2, front ? 12.5 : X1 - 0.5), z = front ? R(LANE + 0.6, FRONT + 3.0) : R(BACK + 0.35, LANE - 0.6);
    const n = 2 + Math.floor(R(0, 3));
    for (let k = 0; k < n && flowers.length < 56; k++) {
      const fx = x + R(-0.25, 0.25), fz = z + R(-0.25, 0.25);
      if (!clearOf(fx, fz, 0.12, { track: 0.5 })) continue;
      if (flowers.some((f) => Math.hypot(f.x - fx, f.z - fz) < 0.14)) continue;
      flowers.push({ x: fx, z: fz, y: ground(fx, fz), h: R(0.15, 0.22), col: FLOWER_COLS[flowers.length % 5], open: 0, away: 99, ry: R(0, 6.28) });
    }
  }
  flowers.forEach((f) => placed.push([f.x, f.z, 0.1]));
  const F = flowers.length;
  const stemG = part(new THREE.CylinderGeometry(0.006, 0.008, 1, 4), 0x6e9e55, { y: 0.5 });
  const budG = part(new THREE.ConeGeometry(0.035, 0.08, 5), 0xffffff, { y: 0.025 });
  const petalG = (() => { const P = []; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; P.push(part(new THREE.SphereGeometry(0.04, 5, 3), 0xffffff, { x: Math.cos(a) * 0.052, z: Math.sin(a) * 0.052, sy: 0.3, sx: 1.4, ry: -a })); } return P; })();
  const stems = new THREE.InstancedMesh(stemG, mat(), F), buds = new THREE.InstancedMesh(budG, mat(), F);
  const heads = new THREE.InstancedMesh(mergeGeometries(petalG, false), mat(), F), hearts = new THREE.InstancedMesh(part(new THREE.SphereGeometry(0.025, 5, 4), 0xf2c14e, { sy: 0.6 }), mat(), F);
  [stems, buds, heads, hearts].forEach((m) => { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; g.add(m); });
  flowers.forEach((f, i) => { const c = new THREE.Color(f.col); buds.setColorAt(i, c); heads.setColorAt(i, c); });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  function stepFlowers(t, dt, w, night) {
    flowers.forEach((f, i) => {
      const d = w ? Math.hypot(w.x - f.x, w.z - f.z) : 99;
      f.away = d < 1.6 ? 0 : f.away + dt;
      const want = night < 0.5 && (d < 1.6 || f.away < 2.5) ? 1 : 0;
      f.open = clamp(f.open + (want ? 1 / 0.8 : -1 / 1.6) * dt * sp(), 0, 1);
      const e = smooth(f.open), sway = Math.sin(t * 1.3 * sp() + f.ry * 3) * 0.04, top = f.y + f.h;
      _q.setFromEuler(_e.set(sway, 0, sway * 0.6));
      _m.compose(_p.set(f.x, f.y, f.z), _q, _s.set(1, f.h, 1)); stems.setMatrixAt(i, _m);
      _q.setFromEuler(_e.set(sway, f.ry, 0));
      _m.compose(_p.set(f.x + sway * f.h, top, f.z), _q, _s.setScalar(Math.max(0.001, 1 - e))); buds.setMatrixAt(i, _m);
      _m.compose(_p.set(f.x + sway * f.h, top + 0.01, f.z), _q, _s.set(Math.max(0.001, e), Math.max(0.001, e), Math.max(0.001, e))); heads.setMatrixAt(i, _m); hearts.setMatrixAt(i, _m);
    });
    [stems, buds, heads, hearts].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  }

  // ---------- butterflies resting on the flowers ----------
  const restAt = flowers.filter((f) => f.z > FRONT + 0.2);
  const BCOL = [0xf5d36b, 0xe8a7b4, 0xb7a3d6, 0xfff4d6, 0xa9c6e0];
  const butterflies = [0, 1, 2, 3, 4].map((k) => {
    const q = new THREE.Group(); g.add(q);
    const m = new THREE.MeshLambertMaterial({ color: BCOL[k], side: THREE.DoubleSide }); mats.push(m);
    const wings = [-1, 1].map((sd) => { const p = new THREE.Group(); const c = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), m); c.position.x = sd * 0.05; c.rotation.x = -Math.PI / 2; p.add(c); q.add(p); return p; });
    const f = restAt.length ? restAt[(k * 7 + 3) % restAt.length] : flowers[k];
    return { q, wings, at: f, from: null, to: null, st: 'rest', t: 0, dur: 1, ph: k * 1.3 };
  });
  function pickRest(b, w) {
    const opts = restAt.filter((f) => f !== b.at && !butterflies.some((o) => o !== b && (o.at === f || o.to === f)) && Math.hypot(f.x - b.at.x, f.z - b.at.z) > 2.5 && Math.hypot(f.x - b.at.x, f.z - b.at.z) < 7 && (!w || Math.hypot(f.x - w.x, f.z - w.z) > 3));
    // the way there is clear of everything tall (it flies low, over the grass)
    const ok = opts.filter((f) => { for (let u = 0.1; u < 1; u += 0.1) { const x = lerp(b.at.x, f.x, u), z = lerp(b.at.z, f.z, u); if (shapes.some((s) => !s.off && !s.cam && s.y1 !== undefined && shapeDist(s, x, z) < 0.3)) return false; } return true; });
    return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
  }
  function stepButterflies(t, dt, w, night) {
    butterflies.forEach((b) => {
      b.q.visible = night < 0.6;
      const atY = (f) => f.y + f.h + 0.03;
      if (b.st === 'rest') {
        const d = w ? Math.hypot(w.x - b.at.x, w.z - b.at.z) : 99;
        b.q.position.set(b.at.x, atY(b.at), b.at.z);
        const f = 1.25 + Math.sin(t * 1.2 * sp() + b.ph) * 0.25; b.wings[0].rotation.z = f; b.wings[1].rotation.z = -f;
        if (d < 1.8 && night < 0.6) { const to = pickRest(b, w); if (to) { b.st = 'fly'; b.t = 0; b.from = b.at; b.to = to; b.dur = Math.hypot(to.x - b.at.x, to.z - b.at.z) / 0.9 + 1.5; } }
      } else {
        b.t += dt * sp(); const u = clamp(b.t / b.dur, 0, 1), e = smooth(u), A = b.from, B = b.to;
        const side = Math.sin(u * Math.PI * 3 + b.ph) * 0.25 * Math.sin(u * Math.PI), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1;
        const x = lerp(A.x, B.x, e) - dz / L * side, z = lerp(A.z, B.z, e) + dx / L * side, y = lerp(atY(A), atY(B), e) + Math.sin(u * Math.PI) * (0.9 + b.ph * 0.1) + Math.sin(t * 6 + b.ph) * 0.04;
        b.q.position.set(x, y, z); b.q.rotation.y = -Math.atan2(dz, dx) + Math.PI / 2;
        const f = Math.sin(t * 16 + b.ph) * 0.9; b.wings[0].rotation.z = f; b.wings[1].rotation.z = -f;
        if (u >= 1) { b.st = 'rest'; b.at = B; b.to = null; }
      }
    });
  }

  // ---------- grasshoppers in the grass ----------
  const hopG = (() => { const P = [part(new THREE.BoxGeometry(0.1, 0.035, 0.035), 0x7fb04a, { y: 0.03 }), part(new THREE.BoxGeometry(0.035, 0.035, 0.035), 0x6e9e3e, { x: 0.06, y: 0.04 })];
    [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(0.08, 0.012, 0.012), 0x6e9e3e, { x: -0.02, y: 0.045, z: sd * 0.025, rz: 0.6 }))); return P; })();
  const hoppers = [];
  for (let tries = 0; tries < 3000 && hoppers.length < 12; tries++) {
    const x = R(X0 + 1, 12.5), z = rng() < 0.65 ? R(LANE + 0.55, FRONT + 2.6) : R(BACK + 0.3, LANE - 0.55);
    if (!clearOf(x, z, 0.12, { track: 0.4 })) continue;
    if (hoppers.some((h) => Math.hypot(h.hx - x, h.hz - z) < 1.2)) continue;
    const q = new THREE.Group(); bake(hopG, q, { mat: mat() }); g.add(q);
    hoppers.push({ q, hx: x, hz: z, x, z, ry: R(0, 6.28), st: 'sit', t: 0, from: null, to: null, wait: 0 });
  }
  hoppers.forEach((h) => placed.push([h.hx, h.hz, 0.15]));
  function hopTarget(h, awayFrom) {
    const base = awayFrom ? Math.atan2(h.z - awayFrom.z, h.x - awayFrom.x) : Math.atan2(h.hz - h.z, h.hx - h.x);
    for (const da of [0, 0.5, -0.5, 1.0, -1.0]) { const a = base + da, r = awayFrom ? R(0.55, 0.9) : Math.min(0.9, Math.hypot(h.hx - h.x, h.hz - h.z)), x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      if (clearOf(x, z, 0.08, { track: 0, others: false })) return [x, z]; }
    return null;
  }
  function stepHoppers(t, dt, w) {
    hoppers.forEach((h) => {
      const d = w ? Math.hypot(w.x - h.x, w.z - h.z) : 99;
      if (h.st === 'sit') {
        if (d < 1.2) { const to = hopTarget(h, w); if (to) { h.st = 'hop'; h.t = 0; h.from = [h.x, h.z]; h.to = to; } }
        else if (w && Math.hypot(w.x - h.hx, w.z - h.hz) > 5 && Math.hypot(h.x - h.hx, h.z - h.hz) > 0.05) { h.wait += dt; if (h.wait > 3) { const to = hopTarget(h, null); if (to) { h.st = 'hop'; h.t = 0; h.from = [h.x, h.z]; h.to = to; } h.wait = 0; } }
        h.q.position.set(h.x, ground(h.x, h.z), h.z); h.q.rotation.set(0, h.ry, 0);
      } else {
        h.t += dt * sp(); const u = clamp(h.t / 0.38, 0, 1);
        h.x = lerp(h.from[0], h.to[0], u); h.z = lerp(h.from[1], h.to[1], u);
        h.ry = -Math.atan2(h.to[1] - h.from[1], h.to[0] - h.from[0]);
        h.q.position.set(h.x, ground(h.x, h.z) + Math.sin(u * Math.PI) * 0.28, h.z); h.q.rotation.set(0, h.ry, Math.sin(u * Math.PI) * 0.5);
        if (u >= 1) h.st = 'sit';
      }
    });
  }

  // ---------- dandelion clocks by the path ----------
  const clocks = [];
  for (let tries = 0; tries < 3000 && clocks.length < 12; tries++) {
    const x = R(X0 + 1, 7.2), front = rng() < 0.55, z = front ? R(LANE + 0.55, LANE + 1.05) : R(LANE - 1.0, LANE - 0.55);
    if (!clearOf(x, z, 0.1, { track: 0 })) continue;
    if (clocks.some((c) => Math.hypot(c.x - x, c.z - z) < 1.4)) continue;
    clocks.push({ x, z, y: ground(x, z), h: R(0.2, 0.26), k: 1, blown: 0 });
  }
  clocks.forEach((c) => placed.push([c.x, c.z, 0.12]));
  { const P = []; clocks.forEach((c) => P.push(part(new THREE.CylinderGeometry(0.006, 0.008, c.h, 4), 0x7fae5e, { x: c.x, y: c.y + c.h / 2, z: c.z }))); bake(P, g, { mat: mat(), cast: false }); }
  const puffMat = new THREE.MeshLambertMaterial({ color: 0xf6f3ea, transparent: true, opacity: 0.92 }); mats.push(puffMat);
  clocks.forEach((c) => { c.m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 1), puffMat); c.m.position.set(c.x, c.y + c.h + 0.03, c.z); g.add(c.m); });
  const SEEDS = 120, seeds = points(SEEDS, 0xfbfaf4, 0.045, { opacity: 0.95 }); g.add(seeds.p); mats.push(seeds.p.material);
  const seedS = Array.from({ length: SEEDS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  let seedNext = 0;
  function stepClocks(t, dt, w) {
    const wind = getWind();
    clocks.forEach((c) => {
      const d = w ? Math.hypot(w.x - c.x, w.z - c.z) : 99;
      if (c.k > 0.95 && d < 0.8) {
        c.k = 0; c.blown = 0;
        for (let i = 0; i < 12; i++) { const s = seedS[seedNext]; seedNext = (seedNext + 1) % SEEDS;
          Object.assign(s, { life: R(3.5, 5.5), x: c.x + R(-0.04, 0.04), y: c.y + c.h + 0.03 + R(-0.03, 0.03), z: c.z + R(-0.04, 0.04), vx: R(0.15, 0.4) + wind * 0.3, vy: R(0.12, 0.3), vz: R(-0.2, 0.2) }); }
      }
      if (c.k < 1) { c.blown += dt; if (c.blown > 22 && d > 3) c.k = Math.min(1, c.k + dt * sp() / 3); }
      c.m.scale.setScalar(Math.max(0.001, c.k)); c.m.visible = c.k > 0.01;
    });
    for (let i = 0; i < SEEDS; i++) {
      const s = seedS[i];
      if (s.life > 0) { s.life -= dt; s.x += (s.vx + Math.sin(t * 2 + i) * 0.08) * dt * sp(); s.y += (s.vy * (s.life > 1 ? 1 : -0.3)) * dt * sp(); s.z += (s.vz + Math.cos(t * 1.7 + i) * 0.06) * dt * sp(); seeds.arr[i * 3] = s.x; seeds.arr[i * 3 + 1] = s.y; seeds.arr[i * 3 + 2] = s.z; }
      else seeds.arr[i * 3 + 1] = -999;
    }
    seeds.geo.attributes.position.needsUpdate = true;
  }

  // ---------- frogs on lily pads on the ponds ----------
  // POND_Y(x) is where each pond's water stands while walking. Two frogs on each pond, clear of the footbridge (z 0.94
  // to 1.86 over the top pond) and the stream's mouth.
  const FROGS = [[-0.9, -0.5], [0.45, 0.15], [8.8, -0.1], [9.8, 1.1]];
  const padMat = mat(), frogMat = mat();
  const frogs = FROGS.map(([x, z], i) => {
    const y = POND_Y(x);
    bake([part(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 12, 1, false, 0.3, Math.PI * 2 - 0.6), 0x5f9a4c, { x, y: y + 0.006, z, ry: i * 1.3, n: 0.08 })], g, { mat: padMat, cast: false });
    const q = new THREE.Group(); g.add(q);
    const P = [part(new THREE.SphereGeometry(0.05, 7, 5), 0x6f9e48, { y: 0.035, sx: 1.25, sy: 0.7, n: 0.08 }), part(new THREE.SphereGeometry(0.035, 6, 4), 0xd9d39a, { x: 0.02, y: 0.025, sx: 1.2, sy: 0.5 })];
    [-1, 1].forEach((sd) => { P.push(part(new THREE.SphereGeometry(0.016, 5, 4), 0x6f9e48, { x: 0.035, y: 0.07, z: sd * 0.022 }), part(new THREE.SphereGeometry(0.008, 4, 3), 0x1f1f1f, { x: 0.044, y: 0.075, z: sd * 0.022 }));
      P.push(part(new THREE.BoxGeometry(0.06, 0.016, 0.02), 0x6f9e48, { x: -0.04, y: 0.016, z: sd * 0.045, ry: sd * 0.5 })); });
    bake(P, q, { mat: frogMat });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 3, 20), new THREE.MeshBasicMaterial({ color: 0xe8f6f2, transparent: true, opacity: 0 })); ring.rotation.x = Math.PI / 2; g.add(ring); mats.push(ring.material);
    const ry = R(0, 6.28);
    q.position.set(x, y + 0.012, z); q.rotation.y = ry;
    return { q, ring, x, z, y, ry, st: 'pad', t: 0, still: 0, at: [x, z], ringT: 9, puff: R(0, 6) };
  });
  function stepFrogs(t, dt, w, speed) {
    frogs.forEach((f) => {
      const d = w ? Math.hypot(w.x - f.x, w.z - f.z) : 99, hurry = speed > 1.0;
      f.t += dt * sp();
      f.still = speed < 0.3 ? f.still + dt : 0;
      if (f.st === 'pad') {
        f.q.position.set(f.x, f.y + 0.012, f.z); f.q.visible = true;
        // now and then its throat puffs out
        const puff = Math.max(0, Math.sin(t * 2.4 + f.puff)) ** 8; f.q.scale.set(1, 1 + puff * 0.15, 1 + puff * 0.1);
        if (d < 2.3 && hurry) {
          const a = w ? Math.atan2(f.z - w.z, f.x - w.x) : 0; f.at = [f.x + Math.cos(a) * 0.32, f.z + Math.sin(a) * 0.32];
          f.st = 'leap'; f.t = 0; f.q.rotation.y = -a;
        }
      } else if (f.st === 'leap') {
        const u = clamp(f.t / 0.4, 0, 1);
        f.q.position.set(lerp(f.x, f.at[0], u), f.y + 0.012 + Math.sin(u * Math.PI) * 0.22 - u * 0.08, lerp(f.z, f.at[1], u)); f.q.scale.setScalar(1);
        if (u >= 1) { f.st = 'under'; f.t = 0; f.q.visible = false; f.ringT = 0; f.ring.position.set(f.at[0], f.y + 0.01, f.at[1]); }
      } else if (f.st === 'under') {
        if (f.t > 2.5 && (d > 4.5 || f.still > 2.5)) { f.st = 'peek'; f.t = 0; }
      } else if (f.st === 'peek') {
        // just its eyes over the water, looking about
        f.q.visible = true; f.q.position.set(f.at[0], f.y - 0.045, f.at[1]);
        if (hurry && d < 2.3) { f.st = 'under'; f.t = 0; f.q.visible = false; }
        else if (f.t > 1.4) { f.st = 'climb'; f.t = 0; f.q.rotation.y = -Math.atan2(f.z - f.at[1], f.x - f.at[0]); }
      } else if (f.st === 'climb') {
        const u = clamp(f.t / 0.4, 0, 1);
        f.q.position.set(lerp(f.at[0], f.x, u), lerp(f.y - 0.045, f.y + 0.012, u) + Math.sin(u * Math.PI) * 0.12, lerp(f.at[1], f.z, u));
        if (u >= 1) { f.st = 'pad'; f.t = 0; f.q.rotation.y = f.ry; }
      }
      // a ring spreads where it went in
      f.ringT += dt; const r = clamp(f.ringT / 1.2, 0, 1); f.ring.scale.setScalar(0.4 + r * 2.2); f.ring.material.opacity = f.ringT < 1.2 ? (1 - r) * 0.8 : 0; f.ring.visible = f.ringT < 1.2;
    });
  }

  // ---------- each frame ----------
  let last = null, speed = 0;
  function update(t, dt, night) {
    const w = walking() ? me() : null;
    if (w && last) { const v = Math.hypot(w.x - last.x, w.z - last.z) / Math.max(dt, 1e-3); speed += (v - speed) * Math.min(1, dt * 6); }
    last = w ? { x: w.x, z: w.z } : null;
    if (!w) return;
    stepFlowers(t, dt, w, night);
    stepButterflies(t, dt, w, night);
    stepHoppers(t, dt, w);
    stepClocks(t, dt, w);
    stepSheep(t, dt, w);
    stepFrogs(t, dt, w, speed);
    stepWasher(t, dt, w);
  }
  function start() {
    const out = getKey() !== 'night' && isClear(); setWasher(out); resetWashing();
    flowers.forEach((f) => { f.open = 0; f.away = 99; });
    hoppers.forEach((h) => { h.x = h.hx; h.z = h.hz; h.st = 'sit'; });
    clocks.forEach((c) => { c.k = 1; });
    frogs.forEach((f) => { f.st = 'pad'; f.ringT = 9; });
    sheep.forEach((s) => { s.up = 0; s.away = 99; });
    butterflies.forEach((b) => { b.st = 'rest'; b.to = null; });
    seedS.forEach((s) => { s.life = 0; });
    last = null; speed = 0; W.talk = null; W.holdT = 0;
  }
  function fade(transparent, opacity) {
    mats.forEach((m) => { if (m.userData.tr0 === undefined) { m.userData.tr0 = m.transparent; m.userData.op0 = m.opacity; }
      const tr = transparent || m.userData.tr0; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m.userData.op0 * opacity; });
  }
  // for checking: how many of each found room, and the washer's line and spots against everything solid
  function check() {
    const solid = shapes.filter((s) => !s.cam && s.y1 !== undefined && !s.off && s.kind !== 's');
    const worst = (pts, r) => +Math.min(...pts.map(([x, z]) => Math.min(...solid.map((s) => shapeDist(s, x, z))) - r)).toFixed(2);
    return { flowers: F, butterflies: butterflies.length, restSpots: restAt.length, hoppers: hoppers.length, clocks: clocks.length, frogs: frogs.length, sheep: sheep.length,
      washerClear: worst(SLOTS.map((x) => [x, WZ]), 0.28), basketClear: worst([BASKET], 0.2) };
  }
  return {
    update, start, fade, check, washer, garments, flowers, butterflies, hoppers, clocks, frogs, sheep, speed: () => speed,
    movers: () => (W.out ? [{ x: W.x, z: WZ, r: 0.28 }] : []),
    talkers: [{ id: 'washer', g: washer.g }],
    present: (id) => (id === 'washer' ? W.out : true),
    hold(id) { if (id === 'washer') W.holdT = 10; },
    talk(id) { W.talk = id || null; if (!id) W.holdT = 0; }
  };
}
