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
import { part, bake, reduced, smooth, lerp, mulberry32, vcMat, points, mistTex, mixHex } from '../../core/helpers.js';
import { makePerson } from '../../core/characters.js';

// the washer (#469), in the eye-level style (#266): a blush blouse, a slate-lilac skirt with a white apron, a sea-green
// headscarf over a bun, deep brown skin; both hands raised to the line
export const HILL_LOOKS = {
  washer: { top: 0xe8a7b4, skirt: 0x7d8aa8, apron: 0xf4f0e6, stockings: 0xd9cbb8, boots: 0x5e4634, hat: 'headscarf', hatCol: 0x9cc4b8, hairStyle: 'bun', hair: 0x3b2a20, skin: 0xa86e4e, hold: 'peg' },
  // (#483) the beekeeper: a cream smock with a mustard scarf, sage trousers, a wide cream hat with its dark veil rolled up
  // round the crown, long dark hair, warm brown skin, and her smoker
  beekeeper: { top: 0xf2ecdc, legs: 0x7f9c86, boots: 0x5e4634, scarf: 0xe8c27a, hat: 'beehat', hatCol: 0xefe3c4, hairStyle: 'long', hair: 0x2a1f1a, skin: 0x9a6446, hold: 'smoker' },
  // (#483) the hedge mender: a rust waistcoat over a cream shirt, cord trousers, a tweed cap, a ginger beard, leather
  // gloves and his billhook
  hedgemender: { top: 0xefe3cf, vest: 0x9a5a3c, legs: 0x6b5a48, boots: 0x4a3a2e, hat: 'cap', hatCol: 0x5a5048, beard: 0xa8643a, hair: 0xa8643a, skin: 0xe8c4a0, gloves: 0x8a6a4e, hold: 'billhook' }
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angTo = (a, b, k) => a + wrap(b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createHillLife({ world, shapes, ground, LANE, FRONT, BACK, X0, X1, PH, POND_Y, walking, me, camera, getKey, getWind, isClear = () => true,
  getTod = () => 'morning', say = () => {}, OWL = [0, 0, 0] }) {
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
  const W = { out: true, down: false, downWait: 0, x: SLOTS[2], yaw: Math.PI, phase: 0, next: 2, env: 0, holdT: 0, talk: null, arms: 1.5, lean: 0 };
  shapes.push({ kind: 'b', x: (SLOTS[0] + SLOTS[5]) / 2, z: WZ, hx: (SLOTS[5] - SLOTS[0]) / 2 + 0.3, hz: 0.3, y0: -20, y1: ground(-4.3, WZ) + 1.3, cam: true, person: true, get off() { return !W.out; } });
  const _wp = new THREE.Vector3();
  function setWasher(on) { W.out = on; washer.g.visible = on; basketG.visible = on; garments.forEach((o) => { o.q.visible = on && o.shown > 0; }); }
  // pre: how many pieces are already up (two if she's been at it a while, none if she has only just come out)
  function resetWashing(pre = 2) {
    garments.forEach((o, i) => { o.shown = i < pre ? 1 : 0; o.k = o.shown; o.q.scale.setScalar(Math.max(0.001, o.k)); o.q.visible = W.out && o.shown > 0; });
    Object.assign(W, { x: SLOTS[Math.min(pre, SLOTS.length - 1)], down: false, downWait: pre >= SLOTS.length ? 4 : 0, yaw: Math.PI, phase: 0, next: pre, env: 0, holdT: 0, arms: 1.5, lean: 0 }); cloth.visible = false;
  }
  // One piece at a time (about 7 s): turn to the basket, bend and pick it up, turn back to the line, reach up and peg
  // it, lower the arms, then step along to the next place on the line (waiting if you're standing there).
  function stepWasher(t, dt, w) {
    // (#471) no washing until the rain has passed or the morning mist has cleared; then she starts on an empty line.
    // (#487) at golden hour she takes it all in: piece by piece back into the basket, then in she goes (only while
    // unseen); arriving at golden hour, the line is still full and she starts a few seconds later.
    const key = tod(), golden = key === 'golden';
    // (she finishes the piece in her hands first, then steps back to the last one up)
    if (golden && !W.down && W.out && (W.phase === 0 || W.next >= SLOTS.length)) {
      W.down = true; cloth.visible = false;
      const up = garments.filter((o) => o.shown).length;
      if (W.next >= SLOTS.length) { W.next = SLOTS.length - 1; W.phase = 0; W.downWait = Math.max(W.downWait, 3); }
      else { W.next = up; W.phase = 5.0; }
    }
    if (!golden && W.down && !W.out) W.down = false;
    const allIn = W.down && W.next < 0;
    // back to day again (the light picker) once it's all in: she starts pegging it out again
    if (key === 'morning' && allIn && W.out) { W.down = false; W.next = 0; W.phase = 0; }
    const want = key === 'morning' ? isClear() : golden ? W.out && !allIn : false;
    if (want !== W.out && W.talk !== 'washer' && !seen(_wp.set(-4.3, ground(-4.3, LZ) + 0.8, LZ + 0.2))) { setWasher(want); if (want) { W.down = false; resetWashing(0); } }
    if (!W.out) return;
    if (W.holdT > 0) W.holdT -= dt;
    const talk = W.talk === 'washer' || W.holdT > 0;
    W.env = clamp(W.env + (talk ? 1 : -1) * dt * sp() / 1.2, 0, 1);
    let yawT = Math.PI, armsT = 1.5, leanT = 0, wait = false;
    if (W.down) {
      // taking it in, from the last piece back to the first: reach up and unpeg it, turn to the basket, bend and lay
      // it in, straighten, then step back along to the next piece (waiting if you're standing just there)
      if (W.downWait > 0) { if (!talk) W.downWait -= dt * sp(); }
      else if (W.next >= 0) {
        const p = W.phase, toBasket = Math.atan2(BASKET[0] - W.x, BASKET[1] - WZ);
        if (p < 1.2) { yawT = Math.PI; armsT = 0; }
        else if (p < 2.0) { yawT = Math.PI; armsT = 1.5; }
        else if (p < 3.0) { yawT = toBasket; armsT = 1.5; }
        else if (p < 4.2) { yawT = toBasket; armsT = 2.0; leanT = 0.38; }
        else if (p < 5.0) { yawT = toBasket; armsT = 1.5; }
        else {
          yawT = Math.PI;
          const nx = SLOTS[Math.max(0, W.next - 1)];
          if (w && W.next > 0 && Math.hypot(w.x - nx, w.z - WZ) < 0.75) wait = true;
        }
        if (p >= 1.2 && p < 4.2) cloth.material.color.setHex(CLOTH[W.next]);
        if (!talk && !wait) {
          const before = W.phase; W.phase += dt * sp();
          if (before < 1.2 && W.phase >= 1.2) { garments[W.next].shown = 0; cloth.visible = true; }
          if (before < 4.2 && W.phase >= 4.2) cloth.visible = false;
          if (W.phase >= 5.0 && W.next > 0) { const f = smooth(clamp((W.phase - 5.0) / 1.0, 0, 1)); W.x = lerp(SLOTS[W.next], SLOTS[W.next - 1], f); }
          if (W.phase >= 6.0) { W.phase = 0; W.next--; }
        }
      } else if (w) {
        // all in: she stands by her full basket and glances your way if you're near, until she can slip indoors unseen
        const d = Math.hypot(w.x - W.x, w.z - WZ);
        yawT = Math.atan2(BASKET[0] - W.x, BASKET[1] - WZ);
        if (d < 3) yawT = angTo(yawT, Math.atan2(w.x - W.x, w.z - WZ), 0.55 * smooth((3 - d) / 1.2));
      }
    } else if (W.next < SLOTS.length) {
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
      if (!talk && !wait && !(golden && W.phase === 0)) {
        const before = W.phase; W.phase += dt * sp();
        if (before < 5.2 && W.phase >= 5.2) { garments[W.next].shown = 1; cloth.visible = false; }
        if (W.phase >= 6.0 && W.next + 1 < SLOTS.length) { const f = smooth(clamp((W.phase - 6.0) / 1.0, 0, 1)); W.x = lerp(SLOTS[W.next], SLOTS[W.next + 1], f); }
        if (W.phase >= 7.0) { W.phase = 0; W.next++; if (W.next >= SLOTS.length) W.x = SLOTS[SLOTS.length - 1]; }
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
    washer.g.position.set(W.x, ground(W.x, WZ) + (!W.down && W.phase > 6.0 && W.phase < 7.0 ? Math.abs(Math.sin((W.phase - 6.0) * Math.PI * 2)) * 0.02 : 0), WZ);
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

  // =====================================================================================================================
  // (#483) the second batch, the owner's picks (#482): the day's rhythm (at night an owl on
  // the windmill, and a fox in the far field), a beekeeper with two hives and her bees, and a
  // hedge mender by the gate. (The hens, the children and the miller belong to the hill itself: see hill.js.)
  // =====================================================================================================================
  const tod = () => getTod();                       // 'morning' (by day), 'golden' or 'night'
  const _sv = new THREE.Vector3();
  // seen: in view and not far off (people only come and go where you can't see them)
  const seenXZ = (x, z, y = 0.8) => { _sv.set(x, ground(x, z) + y, z); return seen(_sv) && camera.position.distanceTo(_sv) < 40; };
  const legOf = (pts) => { const P = pts.map(([x, z]) => new THREE.Vector2(x, z)), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1])); return { P, cum, L: cum[cum.length - 1] }; };
  const pointAt = (leg, s) => { const { P, cum } = leg; s = clamp(s, 0, leg.L); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return P[i - 1].clone().lerp(P[i], k); };
  // someone made like the hill's other people (#266), each with their own materials so they fade with the walking world
  const person = (look) => { const p = makePerson(look, PH); g.add(p.g); p.g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); o.castShadow = true; } }); return p; };
  const solidPerson = (get, r = 0.28, feet = true) => {
    if (feet) shapes.push({ kind: 'c', body: true, get x() { return get().x; }, get z() { return get().z; }, r, y0: -20, get y1() { return get().y + 1.1; }, get off() { return !get().on; } });
    shapes.push({ kind: 'c', get x() { return get().x; }, get z() { return get().z; }, r: r + 0.18, y0: -20, get y1() { return get().y + 1.3; }, cam: true, person: true, get off() { return !get().on; } });
  };
  let heldId = null, heldT = 0, talkId = null;
  const heldNow = (id) => talkId === id || (heldId === id && heldT > 0);

  // (#486) the hill's lamplighter was taken out: in the lesson the hill's lamps run on the windmill's power, so at golden
  // hour the miller lights them with a lever by the windmill's door instead (hill.js). The quay keeps its lamplighter.
  // ---------- (#483) an owl on the windmill at night ----------
  // It sits on the end of a beam of the windmill's stage, on the side towards the furnace house, well below the sails'
  // sweep and behind it; its head follows you, it blinks now and then, and shuffles when you come close.
  const owl = new THREE.Group(); owl.position.set(...OWL); g.add(owl);
  const owlBody = new THREE.Group(); owl.add(owlBody); const owlHead = new THREE.Group(); owlHead.position.y = 0.15; owlBody.add(owlHead);
  { const om = mat();
    bake([part(new THREE.SphereGeometry(0.085, 8, 6), 0x8a6a4e, { y: 0.075, sy: 1.2, n: 0.15, ns: 10 }), part(new THREE.SphereGeometry(0.06, 7, 5), 0xd9c39a, { y: 0.07, z: 0.045, sy: 1.2, sz: 0.6, n: 0.2, ns: 12 }),
      ...[-1, 1].map((sd) => part(new THREE.BoxGeometry(0.02, 0.012, 0.03), 0xc9a454, { x: sd * 0.03, y: 0.004, z: 0.04 }))], owlBody, { mat: om, cast: false });
    bake([part(new THREE.SphereGeometry(0.07, 8, 6), 0x8a6a4e, { sy: 0.9, n: 0.15, ns: 10 }), part(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 10), 0xe8dcc0, { z: 0.058, rx: Math.PI / 2, sx: 1.25 }),
      ...[-1, 1].map((sd) => part(new THREE.ConeGeometry(0.018, 0.05, 4), 0x6b5240, { x: sd * 0.045, y: 0.065, rz: -sd * 0.3 })),
      part(new THREE.ConeGeometry(0.01, 0.025, 4), 0xc9a454, { y: -0.01, z: 0.07, rx: Math.PI / 2 + 0.4 })], owlHead, { mat: om, cast: false }); }
  const owlEyes = new THREE.Group(); owlHead.add(owlEyes);
  bake([...[-1, 1].map((sd) => part(new THREE.SphereGeometry(0.016, 6, 5), 0xf5d36b, { x: sd * 0.025, y: 0.008, z: 0.062 })), ...[-1, 1].map((sd) => part(new THREE.SphereGeometry(0.009, 5, 4), 0x1d1a18, { x: sd * 0.025, y: 0.008, z: 0.075 }))], owlEyes, { mat: mat(), cast: false });
  owl.visible = false;
  const O = { yaw: 0, blink: 0, next: 3, hop: -1, near: false, spin: -1 };
  function stepOwl(t, dt, w) {
    const want = tod() === 'night';
    if (want !== owl.visible && !seen(_sv.copy(owl.position)) && Math.hypot(w.x - owl.position.x, w.z - owl.position.z) > 2.2) { owl.visible = want; O.spin = -1; }
    if (!owl.visible) return;
    const dx = w.x - owl.position.x, dz = w.z - owl.position.z, d = Math.hypot(dx, dz), s = sp();
    if (O.spin >= 0) {   // tapped: its head turns almost right round one way, then back the other, and it blinks slowly
      O.spin += dt * s; const k = clamp(O.spin / 2.4, 0, 1);
      owlHead.rotation.y = O.yaw + Math.sin(k * Math.PI) * 2.3;
      owlEyes.scale.y = k > 0.42 && k < 0.58 ? 0.1 : 1;
      if (k >= 1) O.spin = -1;
      return;
    }
    const goal = d < 9 ? clamp(wrap(Math.atan2(dx, dz)), -2.2, 2.2) : 0;
    O.yaw = angTo(O.yaw, goal, Math.min(1, dt * 1.6 * s)); owlHead.rotation.y = O.yaw;
    if ((O.next -= dt) <= 0) { O.blink = 0.18; O.next = 2.5 + rng() * 4; }
    O.blink = Math.max(0, O.blink - dt); owlEyes.scale.y = O.blink > 0 ? 0.1 : 1;
    if (d < 2.4 && !O.near) { O.near = true; O.hop = 0; } else if (d > 3.2) O.near = false;
    if (O.hop >= 0) { O.hop += dt * s; const k = O.hop / 0.9; owlBody.position.y = reduced ? 0 : Math.abs(Math.sin(k * Math.PI * 2)) * 0.03; owlHead.rotation.z = Math.sin(k * Math.PI * 2) * 0.35; if (k >= 1) { O.hop = -1; owlBody.position.y = 0; owlHead.rotation.z = 0; } }
  }

  // (#489) the hedgehog that snuffled along the front hedge at night was taken out at the owner's request

  // ---------- (#483) a fox trotting past the far field at night ----------
  // Beyond the front hedge, along z 11.6 (1.4 from the tree at (-6, 13), 2.4 from the one at (16, 14)), from the stone
  // edge on the left out past the hill's right-hand end, or back. It appears and goes only where you can't see, now and
  // then stops to look your way, and trots on.
  const FZ = 11.6, FX0 = -10.8, FX1 = 34;
  // (#485) with two cubs tumbling along behind her (her wish): the same fox, made smaller, rounder-headed and shorter-legged
  function makeFox(sc, cub) {
    const root = new THREE.Group(); g.add(root); root.visible = false;
    const body = new THREE.Group(); body.scale.setScalar(sc); root.add(body);
    const head = new THREE.Group(); head.position.set(0.2, 0.25, 0); body.add(head);
    const tail = new THREE.Group(); tail.position.set(-0.19, 0.2, 0); body.add(tail);
    const legs = [], fm = mat(), RUST = cub ? 0xcf7848 : 0xc4683a, DARK = 0x3b2f2a, CREAM = 0xf2e6d4;
    bake([part(new THREE.CapsuleGeometry(0.075, cub ? 0.16 : 0.24, 3, 8), RUST, { y: 0.2, rz: Math.PI / 2, sz: 0.85, n: 0.12, ns: 8 }), part(new THREE.SphereGeometry(0.06, 6, 5), CREAM, { x: 0.13, y: 0.18, sy: 0.9, sz: 0.8 })], body, { mat: fm });
    bake([part(new THREE.SphereGeometry(cub ? 0.085 : 0.07, 7, 5), RUST, { sx: 1.05, n: 0.1 }), part(new THREE.ConeGeometry(0.042, cub ? 0.08 : 0.11, 6), RUST, { x: cub ? 0.08 : 0.09, y: -0.015, rz: -Math.PI / 2 }), part(new THREE.SphereGeometry(0.035, 5, 4), CREAM, { x: 0.06, y: -0.035, sx: 1.4, sy: 0.6 }),
      part(new THREE.SphereGeometry(0.012, 4, 3), DARK, { x: cub ? 0.12 : 0.145, y: -0.012 }), ...[-1, 1].map((sd) => part(new THREE.ConeGeometry(cub ? 0.034 : 0.028, cub ? 0.08 : 0.07, 4), RUST, { x: -0.01, y: cub ? 0.08 : 0.07, z: sd * 0.042, rx: sd * 0.25 })),
      ...[-1, 1].map((sd) => part(new THREE.SphereGeometry(cub ? 0.014 : 0.01, 4, 3), DARK, { x: 0.06, y: 0.02, z: sd * 0.035 }))], head, { mat: fm });
    bake([part(new THREE.CapsuleGeometry(0.045, cub ? 0.12 : 0.2, 3, 7), RUST, { x: -0.12, y: -0.04, rz: Math.PI / 2 + 0.5, n: 0.12 }), part(new THREE.SphereGeometry(0.04, 6, 5), CREAM, { x: cub ? -0.2 : -0.25, y: cub ? -0.08 : -0.11, sx: 1.2 })], tail, { mat: fm });
    const lx = cub ? 0.1 : 0.13, ll = cub ? 0.13 : 0.17;
    [[lx, -0.045], [lx, 0.045], [-lx, -0.045], [-lx, 0.045]].forEach(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 0.17, z); body.add(l); bake([part(new THREE.BoxGeometry(0.03, ll, 0.03), DARK, { y: -ll / 2 })], l, { mat: fm }); legs.push(l); });
    return { root, body, head, tail, legs, cub, sc };
  }
  const VIXEN = makeFox(1, false), fox = VIXEN.root, foxBody = VIXEN.body, foxHead = VIXEN.head, foxTail = VIXEN.tail, foxLegs = VIXEN.legs;
  // the cubs: 0.55 her size, trotting about 0.6 and 1.05 behind her, a little to either side, bouncing more
  const CUBS = [makeFox(0.55, true), makeFox(0.55, true)].map((c, i) => ({ ...c, lag: i ? 1.05 : 0.6, dz: i ? -0.13 : 0.12, x: FX0, ph: i * 2, look: 0 }));
  fox.visible = false;
  const Fx = { st: 'away', x: FX0, dir: 1, wait: 9, look: 0, looked: false, ph: 0, said: false };
  function stepFox(t, dt, w) {
    const night = tod() === 'night';
    if (Fx.st === 'away') {
      if (!night) return;
      if ((Fx.wait -= dt) > 0) return;
      // set off from whichever end nobody can see
      const dir = rng() < 0.5 ? 1 : -1, x0 = dir > 0 ? FX0 : FX1;
      if (seenXZ(x0, FZ, 0.2)) { const x1 = dir > 0 ? FX1 : FX0; if (seenXZ(x1, FZ, 0.2)) { Fx.wait = 2; return; } Fx.dir = -dir; Fx.x = x1; } else { Fx.dir = dir; Fx.x = x0; }
      Fx.st = 'trot'; Fx.looked = false; fox.visible = true; CUBS.forEach((c) => { c.x = Fx.x - Fx.dir * c.lag; });
    }
    if (Fx.st === 'look') {   // stopped to look at you, tail swaying
      Fx.look -= dt;
      const want = clamp(wrap(Math.atan2(-(w.z - FZ), w.x - Fx.x) - fox.rotation.y), -1.2, 1.2);
      foxHead.rotation.y = angTo(foxHead.rotation.y, want, Math.min(1, dt * 3));
      foxTail.rotation.y = Math.sin(t * 2.2) * 0.25; foxLegs.forEach((l) => { l.rotation.z = 0; });
      if (Fx.look <= 0) Fx.st = 'trot';
    } else if (Fx.st === 'trot') {
      const v = 1.5 * sp(); Fx.x += Fx.dir * v * dt; Fx.ph += v * dt * 9;
      foxHead.rotation.y = angTo(foxHead.rotation.y, 0, Math.min(1, dt * 3));
      foxLegs.forEach((l, i) => { l.rotation.z = Math.sin(Fx.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55; });
      foxBody.position.y = reduced ? 0 : Math.abs(Math.sin(Fx.ph)) * 0.018; foxTail.rotation.y = Math.sin(Fx.ph * 0.5) * 0.12;
      // once a crossing, where it passes nearest you and you can see it, it stops to look your way
      if (!Fx.looked && Math.abs(Fx.x - w.x) < 1.5 && seenXZ(Fx.x, FZ, 0.2)) {
        Fx.looked = true; Fx.st = 'look'; Fx.look = 2.6;
        if (!Fx.said) { Fx.said = true; say('fox'); }
      }
      // gone at the far end once nobody can see it (if you're watching, it trots on a little further)
      const tailX = Fx.x - Fx.dir * 1.1, end = Fx.dir > 0 ? tailX > FX1 : tailX < FX0;   // (#485) once the last cub is past the end too
      if (end && ((!seenXZ(Fx.x, FZ, 0.2) && !seenXZ(tailX, FZ, 0.2)) || Math.abs(tailX - (Fx.dir > 0 ? FX1 : FX0)) > 14)) { Fx.st = 'away'; fox.visible = false; Fx.wait = 25 + rng() * 30; }
    }
    fox.rotation.y = Fx.dir > 0 ? 0 : Math.PI;
    fox.position.set(Fx.x, ground(Fx.x, FZ), FZ);
    // the cubs keep up behind her: closing in while she stops to look (and looking too), dropping back as she trots on
    for (const c of CUBS) {
      c.root.visible = fox.visible;
      if (!fox.visible) { c.x = Fx.x; continue; }
      const lag = Fx.st === 'look' ? c.lag * 0.6 : c.lag, want = Fx.x - Fx.dir * lag, dx = want - c.x;
      const v = clamp(dx * 3, -2.1, 2.1) * sp(); c.x += v * dt; c.ph += Math.abs(v) * dt * 13;
      const moving = Math.abs(v) > 0.15;
      c.legs.forEach((l, i) => { l.rotation.z = moving ? Math.sin(c.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 : 0; });
      c.body.position.y = moving && !reduced ? Math.abs(Math.sin(c.ph)) * 0.03 : 0;
      const lookAt = Fx.st === 'look' ? clamp(wrap(Math.atan2(-(w.z - FZ), w.x - c.x) - fox.rotation.y), -1.2, 1.2) : 0;
      c.head.rotation.y = angTo(c.head.rotation.y, lookAt, Math.min(1, dt * 4)); c.tail.rotation.y = Math.sin(t * 3 + c.ph * 0.3) * 0.2;
      c.root.rotation.y = fox.rotation.y; c.root.position.set(c.x, ground(c.x, FZ + c.dz) - 0.04 * c.sc, FZ + c.dz);   // (its shorter legs reach the ground)
    }
  }

  // ---------- (#483) the beekeeper, her two hives and her bees, in the cottage's front garden ----------
  // The hives stand on the grass across the path from the cottage, to the left of the washing line, their entrances
  // facing the path: 2.0 from the lamp at (-6.6, 2.0), 1.1 from the hen's way to her hiding place in the field, 2.4 from
  // the tree at (-8.4, 6.2). The beekeeper stands between them (0.37 from each), puffing her smoker at one hive, then
  // the other, and watching her bees. Out by day and at golden hour, and only once any rain or morning mist has cleared;
  // her bees too (#482). The hives stay out (and are solid) at night.
  const HIVES = [[-8.95, 3.6, 0xefe6cf, 0x9d8ab8], [-7.75, 3.6, 0xe8b7ae, 0x8fb5a3]], BK = [-8.35, 3.9];
  const hives = HIVES.map(([x, z, box, roof], i) => {
    const q = new THREE.Group(); q.position.set(x, ground(x, z), z); g.add(q);
    const P = [part(new THREE.BoxGeometry(0.36, 0.16, 0.36), 0x6b5240, { y: 0.08, n: 0.1 }), part(new THREE.BoxGeometry(0.44, 0.24, 0.44), box, { y: 0.28, n: 0.06 }), part(new THREE.BoxGeometry(0.445, 0.012, 0.445), mixHex(box, 0x6b5240, 0.25), { y: 0.405 }),
      part(new THREE.BoxGeometry(0.44, 0.16, 0.44), box, { y: 0.49, n: 0.06 }), part(new THREE.BoxGeometry(0.52, 0.06, 0.52), roof, { y: 0.6, n: 0.1 }), part(new THREE.BoxGeometry(0.42, 0.04, 0.42), roof, { y: 0.65, n: 0.1 }),
      part(new THREE.BoxGeometry(0.2, 0.025, 0.012), 0x2a2420, { y: 0.185, z: -0.222 }), part(new THREE.BoxGeometry(0.26, 0.014, 0.08), 0x8a6a4e, { y: 0.168, z: -0.25 })];
    bake(P, q, { mat: mat(), cast: true });
    shapes.push({ kind: 'b', x, z, hx: 0.24, hz: 0.25, y0: -20, y1: ground(x, z) + 0.68 });
    placed.push([x, z, 0.5]);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.35; hit.userData.roam = 'hive:' + i; q.add(hit);
    return { q, hit, x, z, door: new THREE.Vector3(x, ground(x, z) + 0.2, z - 0.27) };
  });
  const bk = person(HILL_LOOKS.beekeeper);
  const B = { on: false, x: BK[0], z: BK[1], y: ground(...BK), yaw: Math.PI, at: 0, phase: 0, lean: 0, env: 0 };
  bk.g.position.set(B.x, B.y, B.z); bk.g.rotation.y = B.yaw; bk.g.visible = false;
  solidPerson(() => B);
  // puffs of smoke from her smoker
  const puffs = Array.from({ length: 6 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xe9e6dc, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; g.add(s); mats.push(s.material); return { s, life: 0, v: new THREE.Vector3() }; });
  let puffNext = 0;
  const _sp = new THREE.Vector3();
  function puff() { const p = puffs[puffNext]; puffNext = (puffNext + 1) % puffs.length; bk.body.localToWorld(_sp.set(0.2, 0.84, 0.38)); p.s.position.copy(_sp); p.life = 1.6; p.s.visible = true;
    bk.g.getWorldDirection(p.v); p.v.multiplyScalar(0.18).setY(0.12); }
  // one hive, then the other: turn to it, lean in and puff twice, straighten and watch; now and then look out at the path
  const BK_YAW = [-Math.PI / 2, Math.PI / 2];
  function stepBeekeeper(t, dt, w) {
    const want = tod() !== 'night' && isClear();
    if (want !== B.on && talkId !== 'beekeeper' && !seenXZ(B.x, B.z) && Math.hypot(w.x - B.x, w.z - B.z) > 2.2) { B.on = want; bk.g.visible = want; B.phase = 0; }
    puffs.forEach((p) => { if (p.life <= 0) return; p.life -= dt; const k = 1 - p.life / 1.6; p.s.position.addScaledVector(p.v, dt * sp()); p.s.scale.setScalar(0.08 + k * 0.32); p.s.material.opacity = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.5; if (p.life <= 0) p.s.visible = false; });
    if (!B.on) return;
    const talk = heldNow('beekeeper');
    B.env = clamp(B.env + (talk ? 1 : -1) * dt * sp() / 1.0, 0, 1);
    let yawT = BK_YAW[B.at], leanT = 0;
    if (!talk) {
      const before = B.phase; B.phase += dt * sp();
      const p = B.phase;
      if (p >= 1.2 && p < 3.6) { leanT = 0.16; if ((before < 1.6 && p >= 1.6) || (before < 2.6 && p >= 2.6)) puff(); }
      if (p >= 6.5 && p < 9.5) yawT = Math.PI;            // looks out over the path, at her bees on the flowers
      if (p >= 10.5) { B.phase = 0; B.at = 1 - B.at; }
    }
    const toYou = Math.atan2(w.x - B.x, w.z - B.z), e = smooth(B.env);
    B.yaw += clamp(wrap(angTo(yawT, toYou, e) - B.yaw), -dt * 2.0 * sp(), dt * 2.0 * sp());
    B.lean += clamp(leanT * (1 - e) - B.lean, -dt * 0.8 * sp(), dt * 0.8 * sp());
    bk.g.rotation.y = B.yaw; bk.body.rotation.x = B.lean;
  }
  // the bees: little round yellow bodies with a dark band and pale wings, out to the flowers near the hives and back
  const BEES = 14;
  const beeGeo = mergeGeometries([part(new THREE.SphereGeometry(0.018, 6, 4), 0xf2c14e, { sx: 1.45 }), part(new THREE.CylinderGeometry(0.0185, 0.0185, 0.008, 8), 0x2a2420, { rz: Math.PI / 2 }),
    part(new THREE.BoxGeometry(0.022, 0.003, 0.05), 0xf4f8fa, { y: 0.014, x: -0.004 })], false);
  const beeMesh = new THREE.InstancedMesh(beeGeo, mat(), BEES); beeMesh.frustumCulled = false; beeMesh.castShadow = false; g.add(beeMesh);
  const near = flowers.filter((f) => Math.hypot(f.x - BK[0], f.z - BK[1]) < 6.5);
  // a bee's way is clear if it passes nothing tall but the hives (it flies low, over the grass)
  const clearFly = (ax, az, bx, bz) => { for (let u = 0.08; u < 0.95; u += 0.06) { const x = lerp(ax, bx, u), z = lerp(az, bz, u); if (shapes.some((s) => !s.off && !s.cam && !s.body && s.y1 !== undefined && !(s.kind === 'b' && hives.some((h) => h.x === s.x && h.z === s.z)) && shapeDist(s, x, z) < 0.3)) return false; } return true; };
  const beeFlowers = hives.map((h) => near.filter((f) => clearFly(h.door.x, h.door.z, f.x, f.z)));
  const bees = Array.from({ length: BEES }, (_, i) => ({ hive: i % 2, st: 'in', t: 0, dur: 1, wait: 1 + rng() * 8, from: new THREE.Vector3(), to: new THREE.Vector3(), f: null, ph: rng() * 6.28, pos: new THREE.Vector3(0, -99, 0), yaw: 0 }));
  const flowerTop = (f, v) => v.set(f.x, f.y + f.h + 0.07, f.z);
  function beeFly(b, to) { b.from.copy(b.pos); b.to.copy(to); b.t = 0; b.dur = b.from.distanceTo(b.to) / 0.45 + 0.6; }
  const _bq = new THREE.Vector3(), _bm = new THREE.Matrix4(), _bqt = new THREE.Quaternion(), _bs = new THREE.Vector3(1, 1, 1), _be = new THREE.Euler();
  function stepBees(t, dt) {
    const open = tod() !== 'night' && isClear();
    bees.forEach((b, i) => {
      const h = hives[b.hive], fl = beeFlowers[b.hive];
      if (b.st === 'in') {
        if (open && fl.length && (b.wait -= dt) <= 0) { b.pos.copy(h.door); b.f = fl[Math.floor(rng() * fl.length)]; beeFly(b, flowerTop(b.f, _bq)); b.st = 'out'; }
      } else if (b.st === 'hover') {
        b.t -= dt; const a = t * 2.2 + b.ph;
        flowerTop(b.f, b.pos).add(_bq.set(Math.cos(a) * 0.05, Math.sin(t * 3 + b.ph) * 0.02, Math.sin(a) * 0.05));
        b.yaw = -a;
        if (b.t <= 0 || !open) {
          // on to another flower close by, or home
          const next = open && rng() < 0.55 ? fl.filter((f) => f !== b.f && Math.hypot(f.x - b.f.x, f.z - b.f.z) < 2.2 && clearFly(b.f.x, b.f.z, f.x, f.z)) : [];
          if (next.length) { b.f = next[Math.floor(rng() * next.length)]; beeFly(b, flowerTop(b.f, _bq)); b.st = 'out'; } else { beeFly(b, h.door); b.st = 'home'; }
        }
      } else {
        b.t += dt * sp(); const u = clamp(b.t / b.dur, 0, 1), e = smooth(u);
        const dx = b.to.x - b.from.x, dz = b.to.z - b.from.z, Lq = Math.hypot(dx, dz) || 1, side = Math.sin(u * Math.PI * 3 + b.ph) * 0.14 * Math.sin(u * Math.PI);
        b.pos.set(lerp(b.from.x, b.to.x, e) - dz / Lq * side, lerp(b.from.y, b.to.y, e) + Math.sin(u * Math.PI) * 0.35 + Math.sin(t * 9 + b.ph) * 0.012, lerp(b.from.z, b.to.z, e) + dx / Lq * side);
        b.yaw = -Math.atan2(dz, dx);
        if (u >= 1) { if (b.st === 'home') { b.st = 'in'; b.wait = 2 + rng() * 7; } else { b.st = 'hover'; b.t = 2 + rng() * 3; } }
      }
      const show = b.st !== 'in';
      _bm.compose(show ? b.pos : _bq.set(0, -99, 0), _bqt.setFromEuler(_be.set(0, b.yaw, 0)), _bs.setScalar(show ? 1 : 0.001));
      beeMesh.setMatrixAt(i, _bm);
    });
    beeMesh.instanceMatrix.needsUpdate = true;
  }
  // tapping a hive: a few more bees hum out (by day)
  function hiveSurprise(i) {
    if (tod() === 'night' || !isClear()) return false;     // the bees are in for the night (or out of the rain): nothing to say
    let n = 0; bees.forEach((b) => { if (b.hive === i && b.st === 'in' && n < 4) { b.wait = 0.2 + n * 0.35; n++; } });
    return n > 0;
  }

  // ---------- (#483) the hedge mender, at work on the hedge by the gate ----------
  // He stands inside the field just to the front of the gate (z 4.95 or 5.65 along the right-hand hedge, 0.55 in front of
  // it), chopping at the hedge with his billhook, now and then stepping along to the next stretch (and waiting if you're
  // standing there). A heap of cut branches lies beside him and two new stakes stand in the hedge. He stands clear of
  // the gate and 0.57 from the curio's spot by the gate. By day and at golden hour, once any
  // rain or mist has cleared (her rule, #471), like the beekeeper.
  const HM = [[13.05, 4.95], [13.05, 5.65]], HEAP = [13.0, 6.4];
  // (#485) the heap is his day's work: it goes when he goes home (he clears up after himself), and is back when he's out
  const heapG = new THREE.Group(); g.add(heapG); heapG.visible = false;
  { const [hx, hz] = HEAP, hy = ground(hx, hz), Pb = [], Ph = [];
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.06 + (i % 3) * 0.05; Ph.push(part(new THREE.CylinderGeometry(0.012, 0.016, 0.6 - (i % 3) * 0.1, 4), 0x7a5a40, { x: hx + Math.cos(a) * r, y: hy + 0.05 + (i % 4) * 0.035, z: hz + Math.sin(a) * r, rz: Math.PI / 2, ry: a * 1.3, n: 0.1 })); }
    for (let i = 0; i < 6; i++) { const a = i * 1.1; Ph.push(part(new THREE.DodecahedronGeometry(0.07, 0), [0x6e9e55, 0x7aa65c, 0x648f4c][i % 3], { x: hx + Math.cos(a) * 0.17, y: hy + 0.09, z: hz + Math.sin(a) * 0.14, sy: 0.6, n: 0.12 })); }
    // two fresh hazel stakes in the hedge, where he has been laying it
    [4.65, 5.95].forEach((z) => Pb.push(part(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 5), 0x9a7a58, { x: 13.62, y: ground(13.62, z) + 0.42, z, n: 0.1 })));
    bake(Pb, g, { mat: mat(), cast: true }); bake(Ph, heapG, { mat: mat(), cast: true });
    shapes.push({ kind: 'c', x: hx, z: hz, r: 0.3, y0: -20, y1: hy + 0.3, get off() { return !heapG.visible; } }); placed.push([hx, hz, 0.5]); }
  const hm = person(HILL_LOOKS.hedgemender);
  const Hm = { on: false, at: 0, x: HM[0][0], z: HM[0][1], y: ground(...HM[0]), yaw: Math.PI / 2, phase: 0, arms: 0.5, lean: 0, env: 0, step: -1 };
  hm.g.position.set(Hm.x, Hm.y, Hm.z); hm.g.rotation.y = Hm.yaw; hm.g.visible = false;
  solidPerson(() => Hm);
  function stepMender(t, dt, w) {
    const want = tod() !== 'night' && isClear();
    if (want !== Hm.on && talkId !== 'hedgemender' && !seenXZ(Hm.x, Hm.z) && !seenXZ(HEAP[0], HEAP[1], 0.15) && Math.hypot(w.x - Hm.x, w.z - Hm.z) > 2.2 && Math.hypot(w.x - HEAP[0], w.z - HEAP[1]) > 1.2) { Hm.on = want; hm.g.visible = want; heapG.visible = want; Hm.phase = 0; }
    if (!Hm.on) return;
    const talk = heldNow('hedgemender');
    Hm.env = clamp(Hm.env + (talk ? 1 : -1) * dt * sp() / 1.0, 0, 1);
    let armsT = 0.5, leanT = 0;
    if (!talk) {
      Hm.phase += dt * sp(); const p = Hm.phase;
      // four slow strokes at the hedge (about a second each), a pause to look at his work, then along to the next stretch
      if (p < 4.4) { const k = (p % 1.1) / 1.1; armsT = k < 0.55 ? lerp(0.1, -0.55, smooth(k / 0.55)) : lerp(-0.55, 0.2, smooth((k - 0.55) / 0.45)); leanT = 0.12 + (k > 0.55 ? 0.06 : 0); }
      else if (p < 7.0) armsT = 0.5;
      else if (Hm.step < 0) {
        const to = HM[1 - Hm.at];
        if (Math.hypot(w.x - to[0], w.z - to[1]) < 0.75) Hm.phase = 6.9;   // you're standing there: he waits
        else Hm.step = 0;
      }
      if (Hm.step >= 0) {
        Hm.step += dt * sp() / 1.4; const k = smooth(clamp(Hm.step, 0, 1)), a = HM[Hm.at], b = HM[1 - Hm.at];
        Hm.x = lerp(a[0], b[0], k); Hm.z = lerp(a[1], b[1], k); Hm.y = ground(Hm.x, Hm.z) + (reduced ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * 0.02);
        if (Hm.step >= 1) { Hm.step = -1; Hm.at = 1 - Hm.at; Hm.phase = 0; }
      }
    }
    const toYou = Math.atan2(w.x - Hm.x, w.z - Hm.z), e = smooth(Hm.env);
    Hm.yaw += clamp(wrap(angTo(Math.PI / 2, toYou, e) - Hm.yaw), -dt * 2.0 * sp(), dt * 2.0 * sp());
    Hm.arms += clamp(lerp(armsT, 0.7, e) - Hm.arms, -dt * 3.0 * sp(), dt * 3.0 * sp());
    Hm.lean += clamp(leanT * (1 - e) - Hm.lean, -dt * 0.8 * sp(), dt * 0.8 * sp());
    hm.g.position.set(Hm.x, Hm.y, Hm.z); hm.g.rotation.y = Hm.yaw; if (hm.arms) hm.arms.rotation.x = Hm.arms; hm.body.rotation.x = Hm.lean;
  }
  let w0 = null;

  // ---------- each frame ----------
  let last = null, speed = 0, henSaidT = 0;
  function update(t, dt, night) {
    const w = walking() ? me() : null;
    if (w && last) { const v = Math.hypot(w.x - last.x, w.z - last.z) / Math.max(dt, 1e-3); speed += (v - speed) * Math.min(1, dt * 6); }
    last = w ? { x: w.x, z: w.z } : null;
    if (!w) return;
    w0 = w;
    if (heldT > 0) heldT -= dt;
    stepFlowers(t, dt, w, night);
    stepButterflies(t, dt, w, night);
    stepHoppers(t, dt, w);
    stepClocks(t, dt, w);
    stepSheep(t, dt, w);
    stepFrogs(t, dt, w, speed);
    stepWasher(t, dt, w);
    stepOwl(t, dt, w);
    stepFox(t, dt, w);
    stepBeekeeper(t, dt, w);
    stepBees(t, dt);
    stepMender(t, dt, w);
  }
  // (#483) on arriving, everyone is where the time of day has them, straight away (nobody is watching yet)
  function startRhythm() {
    const key = tod(), out = key !== 'night' && isClear();
    owl.visible = key === 'night'; O.spin = -1; O.yaw = 0;
    Fx.st = 'away'; fox.visible = false; Fx.wait = 8 + rng() * 8; Fx.said = false;
    B.on = out; bk.g.visible = out; B.phase = 0; B.at = 0; B.env = 0; B.lean = 0; B.yaw = BK_YAW[0]; bk.g.rotation.y = B.yaw;
    puffs.forEach((p) => { p.life = 0; p.s.visible = false; });
    bees.forEach((b) => { b.st = 'in'; b.wait = rng() * (out ? 4 : 8); });
    Hm.on = out; hm.g.visible = out; heapG.visible = out; Hm.phase = 0; Hm.step = -1; Hm.at = 0; Hm.x = HM[0][0]; Hm.z = HM[0][1]; Hm.y = ground(Hm.x, Hm.z); Hm.env = 0; Hm.yaw = Math.PI / 2;
    hm.g.position.set(Hm.x, Hm.y, Hm.z); hm.g.rotation.y = Hm.yaw;
    heldId = null; heldT = 0; talkId = null;
  }
  function start() {
    const out = tod() !== 'night' && isClear(); setWasher(out); resetWashing(tod() === 'golden' ? SLOTS.length : 2);
    flowers.forEach((f) => { f.open = 0; f.away = 99; });
    hoppers.forEach((h) => { h.x = h.hx; h.z = h.hz; h.st = 'sit'; });
    clocks.forEach((c) => { c.k = 1; });
    frogs.forEach((f) => { f.st = 'pad'; f.ringT = 9; });
    sheep.forEach((s) => { s.up = 0; s.away = 99; });
    butterflies.forEach((b) => { b.st = 'rest'; b.to = null; });
    seedS.forEach((s) => { s.life = 0; });
    last = null; speed = 0; W.talk = null; W.holdT = 0;
    startRhythm();
  }
  function fade(transparent, opacity) {
    mats.forEach((m) => { if (m.userData.tr0 === undefined) { m.userData.tr0 = m.transparent; m.userData.op0 = m.opacity; }
      const tr = transparent || m.userData.tr0; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m.userData.op0 * opacity; });
  }
  // for checking: how many of each found room, and the washer's line and spots against everything solid
  // (#483) and the new routes and places: the fox's
  // run, the beekeeper's spot, the hives, the hedge mender's two spots and his heap, and the bees' flowers
  function check() {
    const solid = shapes.filter((s) => !s.cam && s.y1 !== undefined && !s.off && s.kind !== 's' && !s.body);
    const wetToo = shapes.filter((s) => !s.cam && !s.off && !s.body && !(s.kind === 's' && s.y1 !== undefined));
    const worst = (pts, r, list = solid) => +Math.min(...pts.map(([x, z]) => Math.min(...list.map((s) => shapeDist(s, x, z))) - r)).toFixed(2);
    const along = (leg, r, list = wetToo) => { let best = { d: 9 }; for (let s0 = 0; s0 <= leg.L; s0 += 0.05) { const p = pointAt(leg, s0); list.forEach((sh) => { const d = shapeDist(sh, p.x, p.y) - r; if (d < best.d) best = { d: +d.toFixed(3), at: [+p.x.toFixed(2), +p.y.toFixed(2)], what: [sh.kind, +(sh.x ?? sh.ax).toFixed(2), +(sh.z ?? sh.az).toFixed(2)] }; }); } return best; };
    const notHive = (list) => list.filter((s) => !(s.kind === 'b' && hives.some((h) => h.x === s.x && h.z === s.z)));
    return { flowers: F, butterflies: butterflies.length, restSpots: restAt.length, hoppers: hoppers.length, clocks: clocks.length, frogs: frogs.length, sheep: sheep.length,
      washerClear: worst(SLOTS.map((x) => [x, WZ]), 0.28), basketClear: worst([BASKET], 0.2),
      fox: along(legOf([[FX0, FZ], [FX1, FZ]]), 0.25),
      beekeeper: worst([BK], 0.26, notHive(solid)), beekeeperToHives: +Math.min(...hives.map((h) => Math.max(Math.abs(BK[0] - h.x) - 0.24, Math.abs(BK[1] - h.z) - 0.25))).toFixed(2),
      hives: worst(HIVES.map(([x, z]) => [x, z]), 0.34, notHive(solid)), mender: worst(HM, 0.28), heap: worst([HEAP], 0.3, solid.filter((s) => !(s.kind === 'c' && s.x === HEAP[0] && s.z === HEAP[1]))),
      beeFlowers: beeFlowers.map((f) => f.length) };
  }
  return {
    update, start, fade, check, washer, garments, flowers, butterflies, hoppers, clocks, frogs, sheep, speed: () => speed,
    // (#483) for checking and the scene: the new people and animals
    owl, fox, Fx, cubs: CUBS, bees, hives, beekeeper: bk, B, mender: hm, Hm,
    movers: () => [...(W.out ? [{ x: W.x, z: WZ, r: 0.28 }] : [])],
    talkers: [{ id: 'washer', g: washer.g }, { id: 'beekeeper', g: bk.g }, { id: 'hedgemender', g: hm.g }],
    // the animals you can tap (the owl) and the hives
    spots: { owl }, hiveHits: hives.map((h) => h.hit),
    present: (id) => (id === 'washer' ? W.out : id === 'beekeeper' ? B.on : id === 'hedgemender' ? Hm.on : id === 'owl' ? owl.visible : /^hive/.test(id) ? tod() !== 'night' && isClear() : true),   // (the hives are listed only while the bees are out)
    hold(id) { if (id === 'washer') W.holdT = 10; else if (id) { heldId = id; heldT = 10; } },
    talk(id) { W.talk = id || null; if (!id) W.holdT = 0; talkId = id || null; if (!id) heldT = 0; },
    // a tap on an animal or a hive plays its little surprise
    surprise(id) {
      const [kind, n] = id.split(':');
      if (kind === 'owl' && owl.visible) { O.spin = 0; return true; }
      if (kind === 'hive') return hiveSurprise(+(n || 0));
      return false;
    }
  };
}
