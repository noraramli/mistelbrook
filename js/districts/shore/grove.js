// Inside the mangroves: a human-scale slice of forest, cut open at the front
// like a cake so the water, mud and soil layers show.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, mulberry32, lerp, clamp, smooth, ease, part, bake, glow, tubeArc, mistTex, rayTex, points, isPhone, reduced, tween, mixHex, vcMat, shadowArea } from '../../core/helpers.js';
import { viewFrame } from '../../core/helpers.js';
import { makeKeeper, makeChild, makeCrab } from '../../core/characters.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createOpenWalk } from '../../core/openwalk.js';
import { READY, personOf, eyeOf, SCALE, makeWalker } from '../../core/walker.js';
import { createGroveLife } from './grove-life.js';
import { createWeather, weatherOfDay } from '../../core/weather.js';
import { createCurioSpot } from '../../core/curios.js';

export function createGrove({ renderer, host, getLook, getMode, mkTag, lesson, childLook = null, getKey = () => 'morning' }) {
  const C = lesson.controls;
  // the root slider spans the measured range: from the smallest to the largest drop in wave height
  const RATIO_SPARSE = 1 - C.tangle.measuredDrop.least / 100, RATIO_DENSE = 1 - C.tangle.measuredDrop.most / 100;
  const RATIO_CLEARED = 0.97; // with the forest gone, waves arrive nearly as strong as at sea
  let tangle = C.tangle.start / 100, cleared = false, slowGrow = false, ratioNow = 0.5;
  const ratioTarget = () => cleared ? RATIO_CLEARED : lerp(RATIO_SPARSE, RATIO_DENSE, tangle);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd3e6df, 40, 90);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x6b8f7a, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun);
  const shade = shadowArea(sun, scene, { x0: -13, x1: 26.5, y0: -1, y1: 5, z0: -10.6, z1: 9.6 });   // (#362)
  // at night, soft moonlight from the visitor's side, so the cut-away layers and roots stay easy to see
  const fill = new THREE.DirectionalLight(0xb9c9ec, 0); fill.position.set(-4, 9, 30); scene.add(fill);

  const rng = mulberry32(23), R = (a, b) => a + rng() * (b - a);
  const X0 = -18, X1 = 18, Z0 = -12, Z1 = 6, FRONT = Z1;
  const F0 = -9, F1 = 8; // the forest belt
  const g8 = 0.12 + 0.06 * Math.sin(8 * 1.3);
  function gY(x) {
    if (x < -13) return -3.2;
    if (x < F0) return lerp(-3.2, -0.75, smooth((x + 13) / 4));
    if (x < F1) return lerp(-0.75, 0.12, (x - F0) / (F1 - F0)) + 0.06 * Math.sin(x * 1.3);
    if (x < 10.5) return lerp(g8, 1.1, smooth((x - F1) / 2.5));
    return 1.1;
  }
  const forestW = (x) => smooth((x - (F0 - 0.5)) / 1.5) * smooth(((F1 + 0.8) - x) / 1.5);
  const MUCK = (x) => 3.0 * forestW(x);
  const SKIN = 0.3;

  // the ground: a slice of shore cut open at the front like a cake
  function band(topFn, botFn, color, n = 0.12, ns = 0.9) {
    const s = new THREE.Shape(), xs = [];
    for (let x = X0; x <= X1 + 1e-6; x += 0.25) xs.push(x);
    s.moveTo(xs[0], topFn(xs[0])); xs.forEach((x) => s.lineTo(x, topFn(x)));
    for (let i = xs.length - 1; i >= 0; i--) s.lineTo(xs[i], botFn(xs[i]));
    const g = new THREE.ExtrudeGeometry(s, { depth: Z1 - Z0, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, Z0);
    return part(g, color, { n, ns });
  }
  const G = [];
  G.push(band((x) => gY(x), (x) => gY(x) - SKIN, (x) => x < F0 - 0.6 ? 0xcdbb93 : x > 9.6 ? 0x8a7356 : 0x7a6450, 0.12, 1.1));
  G.push(band((x) => gY(x) - SKIN, (x) => gY(x) - SKIN - Math.max(0.02, MUCK(x)), 0x4a3829, 0.25, 2.2));
  G.push(band((x) => gY(x) - SKIN - Math.max(0.02, MUCK(x)), () => -7, (x, y) => y < -5.5 ? 0x7d7062 : 0x8b7a66, 0.1, 0.8));
  { const s = new THREE.Shape(); s.moveTo(9.7, gY(9.7) - 0.12); for (let x = 9.7; x <= X1 + 1e-6; x += 0.25) s.lineTo(x, gY(x) + 0.08); for (let x = X1; x >= 9.7 - 1e-6; x -= 0.25) s.lineTo(x, gY(x) - 0.12);
    const g = new THREE.ExtrudeGeometry(s, { depth: Z1 - Z0 + 0.06, bevelEnabled: false }); g.translate(0.03, 0, Z0 - 0.03);   // (#369) the turf stands 3 cm proud of the soil: exactly level, the two flickered through each other
    G.push(part(g, 0x8fbb6c, { n: 0.14, ns: 1.0 })); }
  // the cut-away gets its own material, so it can be lifted a little at night
  const groundMat = vcMat.clone(); bake(G, scene, { cast: false, mat: groundMat });

  const P = [];
  for (let i = 0; i < 260; i++) { const x = R(10, 17.6), z = R(Z0 + 0.3, Z1 - 0.3); P.push(part(new THREE.ConeGeometry(0.05, R(0.25, 0.5), 3), [0x7aa65c, 0x6f9a52, 0x94bf70][i % 3], { x, y: gY(x) + 0.2, z, rz: R(-0.2, 0.2) })); }
  for (let i = 0; i < 70; i++) { const x = R(6, 9.5), z = R(Z0 + 0.3, Z1 - 0.3); P.push(part(new THREE.ConeGeometry(0.03, R(0.5, 1.0), 3), [0x8a9a54, 0x9aa860, 0xb0a868][i % 3], { x, y: gY(x) + 0.3, z, rz: R(-0.25, 0.25) })); }
  for (let i = 0; i < 40; i++) { const x = R(-16, -10), z = R(Z0 + 0.3, Z1 - 0.3); P.push(part(new THREE.DodecahedronGeometry(R(0.15, 0.5), 0), 0x9aa39a, { x, y: gY(x), z, rx: R(0, 3), n: 0.15 })); }

  const glows = [], RAIL_P = [];
  // boardwalk through the forest
  const PATH = [[12.6, 1.2], [10.5, 2.0], [6, 0.5], [2, 1.8], [-2, 0.2], [-6, 1.4], [-9.4, 0.6]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const DECK = 1.25;
  const pathCurve = new THREE.CatmullRomCurve3(PATH, false, 'catmullrom', 0.3);
  { const L = pathCurve.getLength(), n = Math.floor(L / 0.3);
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = pathCurve.getPointAt(u), tn = pathCurve.getTangentAt(u), ang = Math.atan2(tn.x, tn.z);
      P.push(part(new THREE.BoxGeometry(1.2, 0.07, 0.24), i % 4 ? 0x8c6b4b : 0x7a5d40, { x: p.x, y: DECK, z: p.z, ry: ang + R(-0.05, 0.05), n: 0.12, ns: 3 }));
      if (i % 5 === 0) [-0.58, 0.58].forEach((o) => { const px = p.x + Math.cos(ang) * o, pz = p.z - Math.sin(ang) * o; const hgt = DECK + 0.55 - gY(px) + 0.3; P.push(part(new THREE.CylinderGeometry(0.06, 0.07, hgt, 5), 0x5e4634, { x: px, y: DECK + 0.55 - hgt / 2, z: pz })); });
    }
    // (the rope rails are kept apart, so that while walking about a copy with gaps for the new boardwalks can stand in, #334)
    [-0.58, 0.58].forEach((o) => { const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80, p = pathCurve.getPointAt(u), tn = pathCurve.getTangentAt(u), ang = Math.atan2(tn.x, tn.z); pts.push(new THREE.Vector3(p.x + Math.cos(ang) * o, DECK + 0.5 - 0.06 * Math.abs(Math.sin(u * 60)), p.z - Math.sin(ang) * o)); } RAIL_P.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.018, 4), 0xc2a97c, {})); });
  }
  // the lookout at the sea end (#232): the boardwalk opens into a small square deck with rope rails and a lantern on a
  // tall post, so it ends somewhere rather than stopping in mid-air (the bench was taken out at the owner's request, #233)
  const END = pathCurve.getPointAt(1), ENDT = pathCurve.getTangentAt(1), endAng = Math.atan2(ENDT.x, ENDT.z);
  const LOOK = { half: 1.3, depth: 2.6 };
  // a point on the deck: `across` from side to side (as the boardwalk's posts are placed), `along` out from the boardwalk's end
  const deckAt = (across, along, y = DECK) => new THREE.Vector3(END.x + Math.cos(endAng) * across + ENDT.x * along, y, END.z - Math.sin(endAng) * across + ENDT.z * along);
  // ---------- more boardwalk for walking about (#334, the owner's picks A, B and C) ----------
  // Built only into the walking-about world, so the lesson's slice stays as it was. B: a branch off the seaward stretch
  // to a small square platform, the heron's hide. C: a loop out in front, through the trees and past the cut, that joins
  // the main boardwalk again further on (behind it, the trees stand too close: their roots would come up through the
  // planks). A: the grass round the hut and out over the fields, reached at the hut end, where the rails open on both sides (#336).
  const PATH_L0 = pathCurve.getLength(), POST_GAP = 5 * PATH_L0 / Math.floor(PATH_L0 / 0.3);
  // a junction (or a gap in the rail) sits midway between two of the main boardwalk's posts, so no post is in the way
  const gapNearX = (x) => { let best = null; for (let k = 0; (k + 0.5) * POST_GAP < PATH_L0; k++) { const u = (k + 0.5) * POST_GAP / PATH_L0, p = pathCurve.getPointAt(u); if (!best || Math.abs(p.x - x) < Math.abs(best.p.x - x)) best = { u, p }; } return best; };
  // which side of the main boardwalk a spot is on: +1 is the side of the rail at +0.58
  const sideOf = (u, x, z) => { const t = pathCurve.getTangentAt(u), p = pathCurve.getPointAt(u); return Math.sign((x - p.x) * t.z - (z - p.z) * t.x) || 1; };
  const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.3);
  const ptsOf = (c) => { const n = Math.ceil(c.getLength() / 0.1), out = []; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); out.push(p.x, p.z); } return out; };
  const minD = (pts, x, z) => { let d = 1e9; for (let i = 0; i < pts.length; i += 2) d = Math.min(d, (pts[i] - x) ** 2 + (pts[i + 1] - z) ** 2); return Math.sqrt(d); };
  const HIDE = { x: -4.95, z: -3.65, ry: -0.1, hx: 1.0, hz: 0.9 };
  const hideAt = (a, b) => new THREE.Vector3(HIDE.x + Math.cos(HIDE.ry) * a + Math.sin(HIDE.ry) * b, 0, HIDE.z - Math.sin(HIDE.ry) * a + Math.cos(HIDE.ry) * b);
  const hideLocal = (x, z) => { const dx = x - HIDE.x, dz = z - HIDE.z; return [dx * Math.cos(HIDE.ry) - dz * Math.sin(HIDE.ry), dx * Math.sin(HIDE.ry) + dz * Math.cos(HIDE.ry)]; };
  const JB = gapNearX(-4.2), JL1 = gapNearX(4.4), JL2 = gapNearX(-6.9);
  const SPUR = curveOf([[JB.p.x, JB.p.z], [-4.4, -0.8], [-4.8, -2.1], [hideAt(0, HIDE.hz).x, hideAt(0, HIDE.hz).z]]);
  const LOOP = curveOf([[JL1.p.x, JL1.p.z], [4.4, 3.0], [4.3, 5.0], [3.6, 6.8], [1.0, 7.5], [-2.0, 7.6], [-5.0, 7.3], [-6.6, 6.2], [-6.8, 4.2], [-6.9, 2.4], [JL2.p.x, JL2.p.z]]);
  const MAIN_PTS = ptsOf(pathCurve), SPUR_PTS = ptsOf(SPUR), LOOP_PTS = ptsOf(LOOP);
  // how far a spot is from the new boardwalks' middle lines (the hide counts from its edge, as if a boardwalk's)
  const distToNew = (x, z) => { const [a, b] = hideLocal(x, z); return Math.min(minD(SPUR_PTS, x, z), minD(LOOP_PTS, x, z), Math.hypot(Math.max(0, Math.abs(a) - HIDE.hx), Math.max(0, Math.abs(b) - HIDE.hz)) + 0.58); };
  { for (let a = 0.12; a < LOOK.depth; a += 0.3) { const q = deckAt(0, a); P.push(part(new THREE.BoxGeometry(LOOK.half * 2, 0.07, 0.24), (Math.round(a / 0.3)) % 4 ? 0x8c6b4b : 0x7a5d40, { x: q.x, y: DECK, z: q.z, ry: endAng, n: 0.12, ns: 3 })); }
    // two beams under the planks, so the deck reads as built
    [-1, 1].forEach((sd) => { const q = deckAt(sd * (LOOK.half - 0.15), LOOK.depth / 2, DECK - 0.09); P.push(part(new THREE.BoxGeometry(0.14, 0.12, LOOK.depth), 0x5e4634, { x: q.x, y: q.y, z: q.z, ry: endAng })); });
    const post = (across, along, top = DECK + 0.55) => { const q = deckAt(across, along); const hgt = top - gY(q.x) + 0.3; P.push(part(new THREE.CylinderGeometry(0.065, 0.075, hgt, 5), 0x5e4634, { x: q.x, y: top - hgt / 2, z: q.z })); return q; };
    const H = LOOK.half, D = LOOK.depth;
    const ring = [[0.58, 0], [H, 0], [H, D / 2], [H, D], [0, D], [-H, D], [-H, D / 2], [-H, 0], [-0.58, 0]];
    ring.forEach(([a, b], i) => { if (i === 3) return; post(a, b); });
    // the lantern post, taller, at the far corner on the forest side
    const lp = post(H, D, DECK + 1.75);
    const arm = deckAt(H - 0.3, D, DECK + 1.68);
    P.push(part(new THREE.BoxGeometry(0.05, 0.05, 0.36), 0x5e4634, { x: (lp.x + arm.x) / 2, y: DECK + 1.68, z: (lp.z + arm.z) / 2, ry: endAng + Math.PI / 2 }));
    P.push(part(new THREE.ConeGeometry(0.13, 0.1, 6), 0x4a4038, { x: arm.x, y: DECK + 1.5, z: arm.z }));
    P.push(part(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 6), 0x4a4038, { x: arm.x, y: DECK + 1.3, z: arm.z }));
    glows.push(part(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 6), 0xffd890, { x: arm.x, y: DECK + 1.4, z: arm.z, n: 0 }));
    // rope rails round three sides, sagging a little between posts
    for (let i = 0; i < ring.length - 1; i++) { const [a0, b0] = ring[i], [a1, b1] = ring[i + 1]; const pts = [];
      for (let k = 0; k <= 8; k++) { const f = k / 8; pts.push(deckAt(lerp(a0, a1, f), lerp(b0, b1, f), DECK + 0.5 - 0.06 * Math.sin(f * Math.PI))); }
      P.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.018, 4), 0xc2a97c, {})); }
  }

  // stilt hut at the land end
  // the rowing boat lies where it always has, pulled up on the bank by the hut, angled as before (#234). The bank is
  // steep there, so it is tipped to lie along the slope and set down until its hull just rests on the ground at every
  // point: nothing of it sinks into the bank (#233) and nothing floats.
  const BOAT = (() => {
    const x = 8.8, z = -4, ry = 0.6;
    const ground = (wx) => (wx > 9.7 ? gY(wx) + 0.08 : gY(wx));
    // points on the hull's underside: the curved keel line across its width, and the raised bow and stern
    const pts = [];
    for (let i = 0; i <= 20; i++) { const xl = -1 + i / 10; for (const zl of [-0.35, 0, 0.35]) pts.push(new THREE.Vector3(xl, -0.175 * (1 - xl * xl), zl)); }
    for (const xl of [-1.15, 1.15]) for (const zl of [-0.35, 0.35]) pts.push(new THREE.Vector3(xl, 0.25, zl));
    let best = null; const m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (let tilt = 0; tilt <= 0.7; tilt += 0.01) for (let roll = -0.25; roll <= 0.25; roll += 0.01) {
      m.makeRotationFromEuler(new THREE.Euler(roll, ry, tilt));
      let lift = -1e9; const at = pts.map((q) => { v.copy(q).applyMatrix4(m); return [v.x + x, v.y, v.z + z]; });
      at.forEach(([wx, wy]) => { lift = Math.max(lift, ground(wx) - wy); });     // how high it must sit so no point is underground
      const gap = at.slice(0, 63).reduce((a, [wx, wy]) => a + (wy + lift - ground(wx)), 0);   // how far the keel floats, in all
      if (!best || gap < best.gap) best = { gap, tilt, roll, y: lift };
    }
    return { x, z, ry, tilt: best.tilt, roll: best.roll, y: best.y };
  })();
  { const m = new THREE.Matrix4().makeRotationY(-0.35).setPosition(14.2, 0, -0.8);
    [[-1.2, -1.0], [1.2, -1.0], [-1.2, 1.0], [1.2, 1.0]].forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.09, 0.1, 1.6, 6), 0x5e4634, { x, y: 1.6, z, m })));
    P.push(part(new THREE.BoxGeometry(3.0, 0.16, 2.6), 0x8c6b4b, { y: 2.4, m, n: 0.15, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(2.3, 1.5, 2.0), 0xb08a5e, { y: 3.2, m, n: 0.2, ns: 5 }));
    P.push(part(new THREE.BoxGeometry(0.55, 0.95, 0.05), 0x4a3a2c, { x: -0.5, y: 2.95, z: 1.01, m }));
    P.push(part(new THREE.ConeGeometry(2.15, 1.5, 4), 0xcfae68, { y: 4.65, ry: Math.PI / 4, m, n: 0.18, ns: 3 }));
    P.push(part(new THREE.ConeGeometry(2.3, 0.45, 4, 1, true), 0xb8964f, { y: 4.0, ry: Math.PI / 4, m }));
    for (let i = 0; i < 5; i++) P.push(part(new THREE.BoxGeometry(0.5, 0.06, 0.12), 0x7a5d40, { x: -0.5, y: 2.2 - i * 0.32, z: 1.5 + i * 0.12, m }));
    // the ladder's two sides, so its steps no longer seem to float when seen side-on (#334: once you can walk round the hut)
    [-0.29, 0.29].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.05, 1.56, 0.09), 0x6e5340, { x: -0.5 + dx, y: 1.66, z: 1.74, rx: -0.39, m })));
    P.push(part(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), 0x5e4634, { x: 1.4, y: 2.9, z: 1.2, m }));
    // a woven basket hanging on the hut's side wall (the prototype left it floating over the forest)
    P.push(part(new THREE.SphereGeometry(0.42, 8, 6, 0, Math.PI), 0xc8bfa8, { x: 1.55, y: 3.3, z: -0.2, ry: Math.PI / 2, m, n: 0.2, ns: 8 }));
    glows.push(part(new THREE.BoxGeometry(0.5, 0.42, 0.05), 0xffd890, { x: 0.5, y: 3.35, z: 1.01, m, n: 0 }));
    glows.push(part(new THREE.SphereGeometry(0.1, 6, 5), 0xffc870, { x: 1.4, y: 2.95, z: 1.2, m, n: 0 }));
    const bs = new THREE.Shape(); bs.moveTo(-1, 0); bs.quadraticCurveTo(0, -0.35, 1, 0); bs.lineTo(1.15, 0.25); bs.lineTo(-1.15, 0.25); bs.lineTo(-1, 0);
    const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.7, bevelEnabled: false }); bg.translate(0, 0, -0.35);
    // a little rowing boat pulled up by the hut: open, with a wooden rim, a seat and its oars, so it reads as a boat (#177)
    const bm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(BOAT.roll, BOAT.ry, BOAT.tilt)).setPosition(BOAT.x, BOAT.y, BOAT.z);
    P.push(part(bg, 0x7c8fa0, { m: bm }));
    P.push(part(new THREE.BoxGeometry(2.0, 0.04, 0.56), 0x5e4634, { y: 0.235, m: bm, n: 0.12 }));                       // the dark inside
    [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(2.3, 0.06, 0.07), 0x8c6b4b, { y: 0.27, z: sd * 0.32, m: bm })));   // the rim
    [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(0.07, 0.06, 0.7), 0x8c6b4b, { x: sd * 1.12, y: 0.27, m: bm })));
    P.push(part(new THREE.BoxGeometry(0.16, 0.05, 0.6), 0xa07c58, { x: 0.1, y: 0.3, m: bm }));                            // the seat
    [-1, 1].forEach((sd) => { P.push(part(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 4), 0xa07c58, { x: -0.1, y: 0.33, z: sd * 0.14, rz: Math.PI / 2, ry: sd * 0.08, m: bm }));
      P.push(part(new THREE.BoxGeometry(0.32, 0.02, 0.1), 0xa07c58, { x: -0.92, y: 0.33, z: sd * 0.16, m: bm })); });
  }

  // the forest: each tree's roots come in four sets, so the tangle can thicken smoothly
  const trees = [];
  const leafC = [0x4f7d4a, 0x5d8f4f, 0x6fa05a, 0x557f47, 0x679a52];
  const ROOT_STEPS = [null, 0.08, 0.36, 0.64]; // when each extra set of roots starts to grow
  function distToPath(x, z) { let d = 1e9; for (let i = 0; i <= 120; i++) { const p = pathCurve.getPointAt(i / 120); d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; }
  // (#312) where you can walk: the boardwalk and the lookout deck. Leaves that hang over it sit clear above the eyes
  // of someone walking there (the walking eye is 1.75 above the deck), so you never walk face-first into a tree's crown.
  const DECK_PTS = []; for (let a = -1.3; a <= 1.3001; a += 0.43) for (let b = 0; b <= 2.6001; b += 0.43) DECK_PTS.push(deckAt(a, b));
  const distToWalk = (x, z) => Math.min(distToPath(x, z), distToNew(x, z), ...DECK_PTS.map((q) => Math.hypot(q.x - x, q.z - z)));
  // any boardwalk at all, old or new (#334)
  const distToAny = (x, z) => Math.min(distToPath(x, z), distToNew(x, z));
  const HEAD_CLEAR = DECK + 1.75 + 0.65;
  function tree(x, z, s, LIM = FRONT) {
    const base = gY(x), H = R(3.3, 4.2) * s, jb = base + 1.3 * s;
    const grp = new THREE.Group(); scene.add(grp);
    const core = [], sets = [[], [], []];
    // (#348) the trunk reaches 0.4 below the root junction, so roots that start a little below it (down to 0.3) grow out
    // of the trunk instead of hanging free under its end
    core.push(part(new THREE.CylinderGeometry(0.15 * s, 0.24 * s, H + 0.4 * s, 6), 0x6b5440, { x, y: jb - 0.4 * s + (H + 0.4 * s) / 2, z, n: 0.1, ns: 3 }));
    const nR = 16, roots = [], leaves = [];
    for (let i = 0; i < nR; i++) {
      const a = (i / nR) * Math.PI * 2 + R(-0.2, 0.2), out = R(1.0, 2.0) * s;
      const sy = R(-0.3, 0.8) * s, ex = Math.cos(a) * out, ez = Math.sin(a) * out;
      if (z + ez > LIM - 0.12) continue;
      roots.push({ a, sy, p: [[x + Math.cos(a) * 0.12, jb + sy, z + Math.sin(a) * 0.12], [x + ex * 0.72, jb + sy + 0.45 * s, z + ez * 0.72], [x + ex, gY(x + ex) - 0.15, z + ez]] });
      // built around the root junction, so a set can grow out from the trunk
      const geo = tubeArc(new THREE.Vector3(Math.cos(a) * 0.12, sy, Math.sin(a) * 0.12), new THREE.Vector3(ex * 0.72, sy + 0.45 * s, ez * 0.72), new THREE.Vector3(ex, gY(x + ex) - 0.15 - jb, ez), 0.055 * s, 8);
      const k = i % 4;
      if (k === 0) core.push(part(geo, 0x6b5440, { x, y: jb, z, n: 0.1, ns: 4 })); else sets[k - 1].push(part(geo, 0x6b5440, { n: 0.1, ns: 4 }));
    }
    for (let i = 0; i < 3; i++) { const a = R(0, 6.28); core.push(part(new THREE.CylinderGeometry(0.05, 0.08, 1.4 * s, 5), 0x6b5440, { x: x + Math.cos(a) * 0.45, y: jb + H - 0.2, z: z + Math.sin(a) * 0.45, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 })); }
    for (let i = 0; i < 9; i++) { const r = R(0.9, 1.45) * s, lx = x + R(-1.5, 1.5) * s; let ly = jb + H + R(-0.4, 1.0) * s; const lz = Math.min(LIM - 0.6, z + R(-1.5, 1.5) * s);   // (same order as before, so the forest is unchanged elsewhere)
      if (distToWalk(lx, lz) < r + 1.0) ly = Math.max(ly, HEAD_CLEAR + r);   // over the walk: lifted clear of a walker's head (#312)
      leaves.push([lx, ly, lz, r]); core.push(part(new THREE.IcosahedronGeometry(r, 0), leafC[i % 5], { x: lx, y: ly, z: lz, n: 0.16, ns: 1.4 })); }
    for (let i = 0; i < 10; i++) { const a = R(0, 6.28), r = R(0.6, 2.3), px = x + Math.cos(a) * r, pz = Math.min(LIM - 0.2, z + Math.sin(a) * r); core.push(part(new THREE.ConeGeometry(0.035, R(0.25, 0.5), 4), 0x7c6249, { x: px, y: gY(px) + 0.15, z: pz })); }
    bake(core, grp);
    const pivots = sets.map((set) => { const pv = new THREE.Group(); pv.position.set(x, jb, z); grp.add(pv); bake(set, pv); return pv; });
    const stump = bake([part(new THREE.CylinderGeometry(0.24 * s, 0.3 * s, 0.6, 7), 0x6b5440, { x, y: base + 0.25, z }), part(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.02, 7), 0xc4a37b, { x, y: base + 0.56, z })], scene);
    stump.visible = false;
    trees.push({ grp, pivots, stump, x, z, cut: 0, s, jb, H, roots, leaves });
  }
  { const placed = [];
    for (let tries = 0; tries < 3000 && placed.length < 20; tries++) {
      const x = R(F0 + 0.3, F1 - 0.6), z = R(Z0 + 1.2, FRONT - 1.0);
      if (distToPath(x, z) < 1.7) continue;
      if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.5)) continue;
      placed.push([x, z]); tree(x, z, R(0.85, 1.15));
    } }
  const sliceMesh = bake(P, scene, { mat: vcMat.clone() });   // (#465) its own copy, so the planks can dip under your steps
  const railsMesh = bake(RAIL_P, scene);
  bake(glows, scene, { mat: glow(0xffd890, 2.2), cast: false, receive: false });

  // water: a surface and a glassy front face that shows the wave profile
  const WX1 = 10.5, NX = 130, NZ = 18;
  const wGeo = new THREE.PlaneGeometry(WX1 - X0, Z1 - Z0, NX, NZ).rotateX(-Math.PI / 2).translate((WX1 + X0) / 2, 0, (Z1 + Z0) / 2);
  const wCol = new Float32Array(wGeo.attributes.position.count * 3); wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
  const waterMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.74, flatShading: true, side: THREE.DoubleSide, depthWrite: false });
  const water = new THREE.Mesh(wGeo, waterMat); water.receiveShadow = true; scene.add(water);
  const cN = 220, cGeo = new THREE.BufferGeometry(), cPos = new Float32Array((cN + 1) * 2 * 3), cColA = new Float32Array((cN + 1) * 2 * 3), cIdx = [];
  for (let i = 0; i < cN; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; cIdx.push(a, b, c, b, d, c); }
  cGeo.setIndex(cIdx); cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cGeo.setAttribute('color', new THREE.BufferAttribute(cColA, 3));
  const curtain = new THREE.Mesh(cGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  curtain.renderOrder = 2; curtain.frustumCulled = false; scene.add(curtain);
  // the wave's top edge, drawn as a thin ribbon so it reads clearly on any screen
  function ribbon(dashed, color, opacity, order) {
    const pos = new Float32Array((cN + 1) * 2 * 3), idx = [];
    for (let i = 0; i < cN; i++) { if (dashed && (i % 4) > 1) continue; const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
    return { mesh, pos, geo, set(i, x, y, z, w) { pos[i * 6] = x; pos[i * 6 + 1] = y + w; pos[i * 6 + 2] = z; pos[i * 6 + 3] = x; pos[i * 6 + 4] = y - w; pos[i * 6 + 5] = z; } };
  }
  const crest = ribbon(false, 0xf4faf6, 0.95, 3);
  // a dashed outline of the same wave with no forest, for comparison
  const ghost = ribbon(true, 0x2d4038, 0.8, 4);
  const crestLine = crest.mesh, ghostLine = ghost.mesh;
  // the height the forest takes away: a faint band between the real wave and the dashed one
  const gapPos = new Float32Array((cN + 1) * 2 * 3), gapGeo = new THREE.BufferGeometry();
  gapGeo.setIndex(cIdx); gapGeo.setAttribute('position', new THREE.BufferAttribute(gapPos, 3));
  const gapMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const gapBand = new THREE.Mesh(gapGeo, gapMat); gapBand.frustumCulled = false; gapBand.renderOrder = 3; scene.add(gapBand);

  // waves are drawn larger than in the prototype so the difference the roots make is easy to see
  const A0 = 0.8;
  let sunBase = 2.2;   // the sun's strength in the chosen light, before a shower softens it (#471)
  const ampAt = (x, ratio = ratioNow) => { if (x < F0) return A0; const d = -Math.log(ratio); return A0 * Math.exp(-d * Math.min(x - F0, F1 - F0) / (F1 - F0)); };
  const phase = (x, t) => 0.62 * x - 1.7 * t;
  // while walking, the sea is calmer (the lesson's waves are drawn large on purpose); it swells back as the lesson begins
  let calm = 1;
  const waveY = (x, z, t, ratio) => calm * ampAt(x, ratio) * Math.sin(phase(x, t) + Math.sin(z * 0.3) * 0.4) + 0.035 * Math.sin(z * 1.3 + t * 2 + x);

  // creatures
  const fishes = [];
  for (let i = 0; i < (isPhone() ? 12 : 18); i++) {
    const g = new THREE.Group(); const col = [0xe9b46a, 0xd7dde0, 0xf0c987, 0xd98f6a, 0xa9c4c8][i % 5];
    bake([part(new THREE.SphereGeometry(0.12, 7, 5), col, { sx: 1.8, sy: 0.8, sz: 0.55, n: 0.05 }), part(new THREE.ConeGeometry(0.09, 0.16, 4), col, { x: -0.27, rz: Math.PI / 2, sz: 0.4 }), part(new THREE.SphereGeometry(0.018, 4, 3), 0x1d1d1d, { x: 0.15, y: 0.03, z: 0.05, n: 0 })], g, { cast: false });
    scene.add(g);
    fishes.push({ g, x: R(-15.5, -2), z: R(-6, FRONT - 0.5), v: R(0.5, 1.1) * (i % 2 ? 1 : -1), p: R(0, 6), zv: R(-0.15, 0.15) });
  }
  // crabs on the mud, each with its burrow beside it (#232: a proper crab, and any of them can be tapped)
  const crabs = [];
  for (let i = 0; i < 10; i++) { const s = i === 0 ? 1.45 : 1.2; const g = makeCrab([0xd9643f, 0xe07a52, 0xb8503a][i % 3], s); const x = R(3, 8.5), z = R(Z0 + 1, FRONT - 0.5); g.position.set(x, gY(x) + 0.02, z); g.rotation.y = R(0, 6); scene.add(g); crabs.push({ g, s, x, z, ry: g.rotation.y, p: R(0, 6), wt: 0 }); }
  // free roam: one crab stays put just past the boardwalk's rail, so it's easy to find (#219, #232); it only turns a little
  const stillCrab = crabs[0];
  { let spot = null;
    for (let x = 6.4; x <= 7.9 && !spot; x += 0.2) for (let z = 1.6; z <= 4.6 && !spot; z += 0.2) if (distToAny(x, z) > 1.25) spot = [x, z];
    stillCrab.x = spot[0]; stillCrab.z = spot[1]; stillCrab.still = true; stillCrab.ry = 0.5; stillCrab.g.position.set(spot[0], gY(spot[0]) + 0.02, spot[1]); stillCrab.g.rotation.y = 0.5; }
  // the crabs to count (stage 5, #254, #255): the crowd on the mud by the hut thins to the big one that stays put; the
  // others are placed further on (see "the crabs to count", below). The crabs were made first, so the grove's seeded
  // layout stays exactly as it was.
  crabs.splice(1).forEach((c) => scene.remove(c.g));
  // each burrow lies a short scuttle to the crab's side (crabs walk sideways), on whichever side is further from the boardwalk
  { const H = [];
    crabs.forEach((c) => { const dx = Math.sin(c.ry), dz = Math.cos(c.ry), d = 0.55 * c.s;
      const a = [c.x + dx * d, c.z + dz * d], b = [c.x - dx * d, c.z - dz * d], h = distToAny(...a) >= distToAny(...b) ? a : b;
      c.hole = new THREE.Vector3(h[0], gY(h[0]) + 0.02, h[1]);
      H.push(part(new THREE.CylinderGeometry(0.075 * c.s, 0.06 * c.s, 0.012, 9), 0x2e241c, { x: h[0], y: gY(h[0]) + 0.012, z: h[1], n: 0 }));
      H.push(part(new THREE.TorusGeometry(0.095 * c.s, 0.028 * c.s, 4, 10), 0x8a7356, { x: h[0], y: gY(h[0]) + 0.01, z: h[1], rx: Math.PI / 2, sz: 0.6 })); });
    bake(H, scene, { cast: false }); }
  const skippers = [];
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(); bake([part(new THREE.CapsuleGeometry(0.06, 0.2, 3, 6), 0x7d7660, { rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.035, 4, 3), 0x3a4a6a, { x: 0.12, y: 0.06, z: 0.03 }), part(new THREE.SphereGeometry(0.035, 4, 3), 0x3a4a6a, { x: 0.12, y: 0.06, z: -0.03 })], g); const x = R(4.5, 8.3), z = R(Z0 + 1, FRONT - 0.6); g.position.set(x, gY(x) + 0.06, z); g.rotation.y = R(0, 6); scene.add(g); skippers.push({ g, base: g.position.clone(), p: R(0, 6) }); }
  // a little fish the heron or the kingfisher catches (hidden until then)
  const fishBit = (col) => { const g = new THREE.Group(); bake([part(new THREE.SphereGeometry(0.05, 6, 4), col, { sx: 1.8, sy: 0.8, sz: 0.55, n: 0.05 }), part(new THREE.ConeGeometry(0.04, 0.07, 4), col, { x: -0.11, rz: Math.PI / 2, sz: 0.4 })], g, { cast: false }); g.visible = false; return g; };
  // the heron wades at the forest's sea edge, behind the boardwalk, in water shallow enough that the waves never cover it
  // (#232: it used to stand further out, where the lesson's big waves washed right over it), clear of the trees' roots
  const heron = new THREE.Group(); heron.rotation.y = -0.6; scene.add(heron);
  { let best = null;
    for (let x = -9.4; x <= -7.4; x += 0.2) for (let z = -5; z <= -2.6; z += 0.2) {
      if (distToAny(x, z) < 2.2 || gY(x) + 1.1 < 0.42) continue;
      const room = Math.min(...trees.map((tr) => Math.hypot(tr.x - x, tr.z - z)));
      if (!best || room > best.room + 0.05 || (Math.abs(room - best.room) <= 0.05 && x < best.x)) best = { x, z, room };
    }
    heron.position.set(best.x, gY(best.x), best.z); heron.userData.room = best.room; }
  bake([part(new THREE.SphereGeometry(0.4, 8, 6), 0xf1f1ea, { y: 1.45, sx: 1.5, sy: 0.85, sz: 0.85 }), part(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 4), 0x3a3a34, { y: 0.65, z: -0.1 }), part(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 4), 0x3a3a34, { y: 0.65, z: 0.1 })], heron);
  const hNeck = new THREE.Group(); hNeck.position.set(0.45, 1.6, 0); heron.add(hNeck);
  bake([part(new THREE.CylinderGeometry(0.07, 0.09, 0.9, 6), 0xf1f1ea, { x: 0.1, y: 0.4, rz: -0.25 }), part(new THREE.SphereGeometry(0.14, 7, 6), 0xf1f1ea, { x: 0.22, y: 0.86 }), part(new THREE.ConeGeometry(0.05, 0.45, 5), 0xd9a63a, { x: 0.5, y: 0.84, rz: -Math.PI / 2 })], hNeck);
  const hFish = fishBit(0xe9b46a); hFish.position.set(0.64, 0.82, 0); hFish.rotation.y = Math.PI / 2; hFish.scale.setScalar(1.4); hNeck.add(hFish);
  const kingfisher = new THREE.Group(); scene.add(kingfisher);
  bake([part(new THREE.SphereGeometry(0.12, 7, 6), 0x2a8fc4, { y: 0.1, sx: 1.2 }), part(new THREE.SphereGeometry(0.08, 6, 5), 0xe8874a, { y: 0.03, x: 0.03 }), part(new THREE.SphereGeometry(0.08, 6, 5), 0x2a8fc4, { x: 0.12, y: 0.2 }), part(new THREE.ConeGeometry(0.025, 0.18, 4), 0x2a2a2a, { x: 0.28, y: 0.2, rz: -Math.PI / 2 }), part(new THREE.BoxGeometry(0.16, 0.02, 0.06), 0x1d6f9e, { x: -0.16, y: 0.08 }),
    part(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 3), 0xd9643f, { x: 0.02, y: -0.05, z: 0.03 }), part(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 3), 0xd9643f, { x: 0.02, y: -0.05, z: -0.03 })], kingfisher, { cast: false });
  kingfisher.scale.setScalar(1.25);
  const kfFish = fishBit(0xd7dde0); kfFish.position.set(0.3, 0.19, 0); kfFish.rotation.y = Math.PI / 2; kingfisher.add(kfFish);
  // it perches on top of a boardwalk post on the seaward stretch (#232: it used to sit on the sagging rope, in mid-air),
  // on the side and at the post where the water below is deep and the trees furthest away, so it has room to dive
  const KF = (() => {
    const L = pathCurve.getLength(), n = Math.floor(L / 0.3); let best = null;
    for (let i = 0; i <= n; i += 5) {
      const u = i / n; if (u < 0.55 || u > 0.92) continue;
      const p = pathCurve.getPointAt(u), tn = pathCurve.getTangentAt(u), ang = Math.atan2(tn.x, tn.z);
      for (const o of [-0.58, 0.58]) {
        const post = new THREE.Vector3(p.x + Math.cos(ang) * o, DECK + 0.55, p.z - Math.sin(ang) * o);
        const out = new THREE.Vector3(Math.cos(ang) * Math.sign(o), 0, -Math.sin(ang) * Math.sign(o));
        for (const reach of [0.9, 1.2, 1.5]) {
          const dive = post.clone().addScaledVector(out, reach); if (gY(dive.x) > -0.3) continue;
          const room = Math.min(...trees.map((tr) => Math.hypot(tr.x - dive.x, tr.z - dive.z)), ...trees.map((tr) => Math.hypot(tr.x - post.x, tr.z - post.z) + 0.6));
          if (!best || room > best.room) best = { post, out, dive, room };
        }
      }
    }
    return { ...best, yaw: Math.atan2(-best.out.z, best.out.x), perch: best.post.clone().setY(DECK + 0.55 + 0.075 * 1.25) };
  })();
  kingfisher.position.copy(KF.perch); kingfisher.rotation.y = KF.yaw;
  const dragonflies = [];
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), new THREE.MeshBasicMaterial({ color: 0x3f8fa0 })); body.rotation.z = Math.PI / 2; const wm = new THREE.MeshBasicMaterial({ color: 0xe8f4f4, transparent: true, opacity: 0.6, side: THREE.DoubleSide }); const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.28), wm); w1.rotation.x = Math.PI / 2; const w2 = w1.clone(); w2.position.x = 0.05; g.add(body, w1, w2); scene.add(g); dragonflies.push({ g, w1, w2, c: new THREE.Vector3(R(-8, 6), R(0.8, 1.6), R(-6, 4)), a: R(0, 6), s: R(0.6, 1.2) }); }

  // particles
  const fire = points(70, 0xffe39a, 0.12, { add: true });
  const fireSeed = Array.from({ length: 70 }, () => [R(F0, F1), R(3.5, 6.5), R(Z0 + 1, FRONT - 0.5), R(0, 6)]);
  scene.add(fire.p);
  const silt = points(160, 0xe0c890, 0.09);
  const siltS = Array.from({ length: 160 }, () => ({ x: R(X0, F0 + 6), y: R(-2.6, -0.1), z: R(-2, FRONT - 0.3), set: 0 }));
  scene.add(silt.p);
  const carbon = points(200, 0xffc56a, 0.11, { add: true });
  const carbS = Array.from({ length: 200 }, () => ({ x: R(F0 + 0.5, F1 - 0.5), z: R(FRONT + 0.03, FRONT + 0.09), d: R(0, 1), sp: R(0.01, 0.03), tw: R(0, 6) }));
  scene.add(carbon.p);
  const leaves = [];
  for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.08), new THREE.MeshLambertMaterial({ color: 0x7a9a4c, side: THREE.DoubleSide })); scene.add(m); leaves.push({ m, x: R(F0 + 1, F1 - 1), z: R(FRONT + 0.06, FRONT + 0.12), ph: R(0, 1), sp: R(0.0016, 0.0028) }); }
  const bubbles = points(120, 0xeef4f0, 0.13, { opacity: 0.85 });
  const bubS = Array.from({ length: 120 }, () => ({ x: R(F0 + 0.5, F1 - 0.5), y: R(-3, 0), z: R(FRONT + 0.04, FRONT + 0.12), sp: R(0.5, 1.2) }));
  scene.add(bubbles.p);
  const spray = points(60, 0xf6fbf8, 0.16);
  const sprS = Array.from({ length: 60 }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
  scene.add(spray.p);
  const rays = [];
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 9), new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(R(F0 + 1, F1 - 1), 2.6, R(Z0 + 2, FRONT - 2)); scene.add(m); rays.push({ m, p: R(0, 6) }); }
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.65, depthWrite: false })); s.position.set(R(X0 - 2, X1 + 2), R(-9, -6), R(Z0, Z1 + 2)); s.scale.setScalar(R(8, 13)); scene.add(s); }
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.5, depthWrite: false })); s.position.set(X0 - 4 + R(-1, 1), R(-1, 3), R(Z0, Z1)); s.scale.setScalar(R(7, 10)); scene.add(s); }

  // the keeper
  const keeper = makeKeeper(1.75); scene.add(keeper.g);
  keeper.marker.visible = false;
  const keeperSparks = points(30, 0xffe3a0, 0.07, { add: true }); keeper.g.add(keeperSparks.p);
  const kSeed = Array.from({ length: 30 }, () => [R(0, 6.28), R(0.3, 0.8), R(0.1, 1.6), R(0.4, 1.2)]);

  // labels in the world (words from the lesson file)
  const L = lesson.labels;
  const tags = {
    roots: { el: mkTag(L.roots, 'call'), pos: new THREE.Vector3(), anchor: 'call' },
    edge: { el: mkTag(L.edge, 'call'), pos: new THREE.Vector3(F0 + 0.4, 0.95, FRONT), anchor: 'call' },
    sea: { el: mkTag(L.sea, 'call'), pos: new THREE.Vector3(-12.8, 0.95, FRONT), anchor: 'call' },
    // (#380) alt: if the buttons cover the spot over its roof (a sideways iPad, stop 6), it points at the hut's front wall instead
    hut: { el: mkTag(L.hut, 'call'), pos: new THREE.Vector3(14.2, 5.6, -0.8), alt: new THREE.Vector3(13.9, 3.7, 0.1), anchor: 'call' },
    // over the forest, just above the dashed crests, where the gap between the two waves is clear
    ghost: { el: mkTag(L.ghost, 'call ghost'), pos: new THREE.Vector3(2.6, A0 + 0.12, FRONT), anchor: 'call' },
    silt: { el: mkTag(L.silt, 'call'), pos: new THREE.Vector3(-3.5, -0.35, FRONT - 0.3), anchor: 'call' },
    skin: { el: mkTag(L.skin, 'layer'), pos: new THREE.Vector3(), anchor: 'left' },
    muck: { el: mkTag(L.muck, 'layer'), pos: new THREE.Vector3(), anchor: 'left' },
    fish: { el: mkTag(L.fish, 'call'), pos: new THREE.Vector3(-11, -0.15, FRONT - 0.2), anchor: 'call' },
    d0: { el: mkTag('0 m', 'depth'), pos: new THREE.Vector3(), anchor: 'right' }, d1: { el: mkTag('1 m', 'depth'), pos: new THREE.Vector3(), anchor: 'right' },
    d2: { el: mkTag('2 m', 'depth'), pos: new THREE.Vector3(), anchor: 'right' }, d3: { el: mkTag('3 m', 'depth'), pos: new THREE.Vector3(), anchor: 'right' }
  };
  const RULER_X = 3.0;
  let rulerMesh;
  { const top = gY(RULER_X) - SKIN;
    [0, 1, 2, 3].forEach((m) => tags['d' + m].pos.set(RULER_X + 0.15, top - m, FRONT + 0.05));
    tags.skin.pos.set(-0.5, gY(-0.5) - 0.12, FRONT + 0.05);
    tags.muck.pos.set(-0.5, gY(-0.5) - 1.7, FRONT + 0.05);
    const ruler = [part(new THREE.BoxGeometry(0.05, 3, 0.02), 0xf4efe0, { x: RULER_X, y: top - 1.5, z: FRONT + 0.02, n: 0 })];
    for (let m = 0; m <= 3; m++) ruler.push(part(new THREE.BoxGeometry(0.3, 0.04, 0.02), 0xf4efe0, { x: RULER_X, y: top - m, z: FRONT + 0.02, n: 0 }));
    rulerMesh = bake(ruler, scene, { mat: new THREE.MeshBasicMaterial({ vertexColors: true }), cast: false, receive: false }); }
  const tagList = Object.entries(tags).map(([k, t]) => { t.key = k; t.on = false; return t; });

  let show = {};
  function setShow(s) { show = s || {}; tagList.forEach((t) => { t.on = (show.tags || []).includes(t.key) || (/^d\d$/.test(t.key) && !!show.ruler); }); rulerMesh.visible = !!show.ruler; ghostLine.visible = gapBand.visible = !!show.ghost; }

  // controls for the stops: the root slider, the wave meter and the clear button
  const box = $('dlgControls');
  box.innerHTML = `
    <div class="range-wrap" data-control="tangle"><label for="tangle">${C.tangle.label}</label><span>${C.tangle.min}</span><input type="range" id="tangle" min="0" max="100" value="${C.tangle.start}"><span>${C.tangle.max}</span></div>
    <div class="meter" data-control="meter"><div class="meter-label"><span>${C.meter.label}</span><b id="meterText">–</b></div><div class="meter-track"><div class="meter-fill" id="meterFill"></div></div></div>
    <div data-control="clear"><button class="btn warn small" id="clear" type="button">${C.clear.clear}</button></div>`;
  function updateMeter() {
    const r = ratioTarget();
    $('meterFill').style.width = (r * 100).toFixed(0) + '%';
    $('meterFill').classList.toggle('full', cleared);
    // (#317) words, not an exact figure: where the drop sits within the measured range (13% to 66%) picks the words
    const M = C.tangle.measuredDrop, k = ((1 - r) * 100 - M.least) / (M.most - M.least);
    $('meterText').textContent = cleared ? C.meter.cleared : k < 0.2 ? C.meter.low : k > 0.8 ? C.meter.high : C.meter.mid;
  }
  // slow: the trees grow back gently, as when the Tidewarden's last line plants them (it takes years)
  function setCleared(v, slow = false) {
    cleared = v; slowGrow = !v && slow;
    $('clear').textContent = cleared ? C.clear.plant : C.clear.clear;
    $('clear').classList.toggle('warn', !cleared);
    updateMeter();
  }
  $('tangle').addEventListener('input', (e) => { tangle = e.target.value / 100; updateMeter(); });
  $('clear').addEventListener('click', () => setCleared(!cleared));
  function setControls(list) {
    box.hidden = !list.length;
    box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = !list.includes(el.dataset.control); });
    if (!list.includes('clear') && cleared) setCleared(false);
    updateMeter();
  }

  const wpos = wGeo.attributes.position, wBaseArr = wpos.array.slice();
  const shallow = new THREE.Color(0x8fcfc4), deep = new THREE.Color(0x3b8790), foamC = new THREE.Color(0xf2faf6), tmpC = new THREE.Color();
  const cTop = new THREE.Color(0x7cc3c2), cBot = new THREE.Color(0x245f6b);
  let lastSpray = 0;
  function update(t, dt) {
    view.step(dt);
    if (walk.on) walkUpdate(t, dt);
    const look = getLook();
    ratioNow += (ratioTarget() - ratioNow) * Math.min(1, dt * 2.5);
    // at eye level (walking) the white crests are kept soft, so the sea reads as water rather than dunes
    seaU.uT.value = t; seaU.uCalm.value = calm; seaU.uLog.value = Math.log(ratioNow); seaU.uFoam.value = walk.on ? 0.25 : 0.85;
    for (let i = 0; i <= cN; i++) {
      const x = X0 + (WX1 - X0) * (i / cN), g = gY(x);
      let top = waveY(x, FRONT, t); if (top < g) top = g;
      cPos[i * 6] = x; cPos[i * 6 + 1] = top; cPos[i * 6 + 2] = FRONT + 0.01;
      cPos[i * 6 + 3] = x; cPos[i * 6 + 4] = g; cPos[i * 6 + 5] = FRONT + 0.01;
      cTop.toArray(cColA, i * 6); cBot.toArray(cColA, i * 6 + 3);
      // (#369) the line ends where the bank climbs out of the sea: it used to run on over dry grass and flicker in its edge
      const dry = x > 8 ? smooth((x - 8) / 0.6) * smooth((g - waveY(x, FRONT, t)) / 0.35) : 0;
      crest.set(i, x, top + 0.02, FRONT + 0.05, 0.035 * (1 - dry));
      if (show.ghost) {
        // only drawn over the forest: elsewhere the two waves are the same
        const inForest = x > F0 - 0.2 && x < F1 + 0.6;
        let gt = waveY(x, FRONT, t, 1); if (gt < g) gt = g;
        ghost.set(i, x, gt + 0.03, FRONT + 0.06, inForest ? 0.05 : 0);
        const lo = top + 0.02, hi = inForest ? Math.max(lo, gt + 0.03) : lo;
        gapPos[i * 6] = x; gapPos[i * 6 + 1] = hi; gapPos[i * 6 + 2] = FRONT + 0.05;
        gapPos[i * 6 + 3] = x; gapPos[i * 6 + 4] = lo; gapPos[i * 6 + 5] = FRONT + 0.05;
      }
    }
    cGeo.attributes.position.needsUpdate = true; cGeo.attributes.color.needsUpdate = true; crest.geo.attributes.position.needsUpdate = true;
    if (show.ghost) { ghost.geo.attributes.position.needsUpdate = true; gapGeo.attributes.position.needsUpdate = true; }

    trees.forEach((tr, i) => {
      tr.cut += ((cleared ? 1 : 0) - tr.cut) * Math.min(1, dt * (cleared ? 2.2 : slowGrow ? 0.45 : 1.4));
      const k = clamp(tr.cut * 1.6 - (i % 5) * 0.12, 0, 1);
      const sc = Math.max(0.001, 1 - k); tr.grp.scale.set(sc, sc, sc); tr.grp.visible = k < 0.99;
      tr.grp.position.set(tr.x * k, gY(tr.x) * k, tr.z * k); tr.stump.visible = k > 0.5;
      // each extra set of roots grows out smoothly as the tangle thickens
      tr.pivots.forEach((pv, j) => { const s = smooth((tangle - ROOT_STEPS[j + 1]) / 0.26); pv.visible = s > 0.01; pv.scale.setScalar(Math.max(0.001, s)); });
    });

    const wf = walk.on ? walkerGroup.position : null;
    fishes.forEach((f) => {
      // (#465) a fish darts away from you as you pass over it, quick for a moment, then swims on calmly
      if (wf && f.g.visible && !cleared && Math.hypot(f.x - wf.x, f.z - wf.z) < 2.4 && !(f.scare > 0.6)) {
        f.scare = 1; f.v = Math.abs(f.v) * Math.sign(f.x - wf.x || 1); f.zv = 0.35 * Math.sign(f.z - wf.z || 1);
      }
      if (f.scare > 0) { f.scare = Math.max(0, f.scare - dt * (reduced ? 0.4 : 0.8)); if (f.scare === 0) f.zv = Math.sign(f.zv) * Math.min(Math.abs(f.zv), 0.15); }
      const dart = 1 + 3.2 * (f.scare || 0) * (reduced ? 0.5 : 1);
      f.x += f.v * dt * (cleared ? 3 : 1) * dart; f.z += f.zv * dt * dart;
      if (!cleared && (f.x < -16 || f.x > -1.5)) f.v = -f.v;
      if (cleared && f.v > 0) f.v = -f.v;
      if (cleared && f.x < -22) f.x = -22;
      if (!cleared && f.x < -17) f.x = -16;
      if (f.z < -6 || f.z > FRONT - 0.4) f.zv *= -1;
      for (const c of mudCrabs) { const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz), R = 0.7; if (d < R) { const k = R / Math.max(d, 1e-3); f.x = c.x + dx * k; f.z = c.z + dz * k; } }
      const g = gY(f.x), lo = g + 0.15, hi = -0.15;
      const y = lo < hi ? lerp(lo, hi, 0.5 + 0.45 * Math.sin(t * 0.7 + f.p)) : hi;
      // always under the water, even in the trough of a big wave (#232: seen from the lookout, fish showed above it)
      f.g.position.set(f.x, Math.min(y + Math.sin(t * 3 + f.p) * 0.03, waveY(f.x, f.z, t) - 0.18), f.z); f.g.rotation.y = f.v > 0 ? 0 : Math.PI; f.g.rotation.z = Math.sin(t * 6 + f.p) * 0.08;
      f.g.visible = g < -0.35 && f.x > -17.8 && f.g.position.y > g + 0.08;
    });
    crabs.forEach((c, i) => { if (playing['crab:' + i]) return; if (c.quiet) { c.g.rotation.y = angTo(c.g.rotation.y, c.ry + Math.sin(t * 0.5 + c.p) * 0.15, Math.min(1, dt * 3)); return; } if (c.still) { c.g.rotation.y = angTo(c.g.rotation.y, c.ry + Math.sin(t * 0.6) * 0.12, Math.min(1, dt * 3)); return; } c.wt += dt; const nx = c.x + Math.sin(c.wt * 0.8 + c.p) * 0.35; c.g.position.set(nx, gY(nx) + 0.02, c.z); });
    life.stepSkippers(t, dt);   // (#465) they hop where they are, and skip away from you while you walk about
    life.update(t, dt, () => walk.rebuild());
    // idle poses are eased towards, so nothing snaps when a surprise or a look at the visitor ends
    if (!playing.heron) hNeck.rotation.z += ((Math.sin(t * 0.45) > 0.8 ? -1.0 : 0) - hNeck.rotation.z) * Math.min(1, dt * 5);
    if (!playing.kingfisher) kingfisher.rotation.y = angTo(kingfisher.rotation.y, KF.yaw + Math.sin(t * 0.3) * 0.6, Math.min(1, dt * 2));
    surprisesUpdate(t, dt);
    fliesUpdate(t, cleared ? 0 : look.night, dt);
    if (signGrow < 1) { signGrow = Math.min(1, signGrow + dt / (reduced ? 0.6 : 1.4)); sign.scale.setScalar(Math.max(0.001, ease(signGrow))); }
    dragonflies.forEach((d) => { d.a += dt * d.s; d.g.position.set(d.c.x + Math.cos(d.a) * 1.5, d.c.y + Math.sin(d.a * 3) * 0.2, d.c.z + Math.sin(d.a * 1.3) * 1.2); d.g.rotation.y = -d.a; const w = Math.sin(t * 40) * 0.4; d.w1.rotation.z = w; d.w2.rotation.z = -w; });
    for (let i = 0; i < 70; i++) { const [x, y, z, p] = fireSeed[i]; fire.arr[i * 3] = x + Math.sin(t * 0.5 + p) * 0.4; fire.arr[i * 3 + 1] = y + Math.sin(t * 0.8 + p * 2) * 0.3; fire.arr[i * 3 + 2] = z + Math.cos(t * 0.4 + p) * 0.4; }
    fire.geo.attributes.position.needsUpdate = true; fire.p.material.opacity = cleared ? 0 : Math.min(1, (0.5 + 0.4 * Math.sin(t * 2)) * (1 + look.night * 0.8));
    rays.forEach((r) => { r.m.material.opacity = (cleared ? 0.03 : 0.18 + Math.sin(t * 0.6 + r.p) * 0.06) * (1 - look.night * 0.85); r.m.lookAt(camera.position.x, r.m.position.y, camera.position.z); r.m.rotateZ(0.3); });

    silt.p.visible = !!show.silt;
    if (show.silt) siltS.forEach((s, i) => {
      if (s.set > 0) { s.set += dt; if (s.set > 4) Object.assign(s, { x: R(X0, X0 + 4), y: R(-2.6, -0.1), z: R(-2, FRONT - 0.3), set: 0 }); }
      else {
        const a = ampAt(s.x) / A0, sp = 0.6 + 2.6 * a * (s.x < F0 ? 1 : 0.55);
        s.x += sp * dt; s.y -= (s.x > F0 ? 0.32 : 0.05) * dt;
        const g = gY(s.x) + 0.04; if (s.y < g) { s.y = g; s.set = 0.001; }
        if (s.x > F1) s.set = 0.001;
      }
      silt.arr[i * 3] = s.x; silt.arr[i * 3 + 1] = s.y; silt.arr[i * 3 + 2] = s.z;
    });
    silt.geo.attributes.position.needsUpdate = true;
    carbon.p.visible = !!show.carbon && !cleared;
    if (carbon.p.visible) carbS.forEach((c, i) => {
      c.d = (c.d + c.sp * dt) % 1; const top = gY(c.x) - SKIN - 0.08, depth = MUCK(c.x) * 0.95;
      carbon.arr[i * 3] = c.x + Math.sin(t * 0.3 + c.tw) * 0.05; carbon.arr[i * 3 + 1] = top - c.d * depth; carbon.arr[i * 3 + 2] = c.z;
    });
    carbon.geo.attributes.position.needsUpdate = true; carbon.p.material.opacity = 0.55 + 0.35 * Math.sin(t * 1.5);
    leaves.forEach((l) => {
      l.m.visible = !!show.carbon && !cleared;
      if (!l.m.visible) return;
      l.ph = (l.ph + l.sp) % 1; const g = gY(l.x);
      const y = l.ph < 0.6 ? lerp(5.2, g + 0.05, l.ph / 0.6) : lerp(g - 0.1, g - SKIN - 0.6, (l.ph - 0.6) / 0.4);
      l.m.position.set(l.x + (l.ph < 0.6 ? Math.sin(t * 2 + l.x) * 0.4 : 0), y, l.z); l.m.rotation.set(t + l.x, t * 0.7, 0);
      l.m.material.color.setHex(l.ph < 0.6 ? 0x7a9a4c : 0x2a2018);
    });
    bubbles.p.visible = !!show.carbon && cleared;
    if (bubbles.p.visible) bubS.forEach((s, i) => {
      s.y += s.sp * dt; s.x += Math.sin(t * 2 + i) * 0.004;
      if (s.y > 2.5) s.y = gY(s.x) - SKIN - R(0, MUCK(s.x));
      bubbles.arr[i * 3] = s.x; bubbles.arr[i * 3 + 1] = s.y; bubbles.arr[i * 3 + 2] = s.z;
    });
    bubbles.geo.attributes.position.needsUpdate = true;
    // strong waves splash against the shore below the hut
    const sa = calm * ampAt(8.6) * Math.max(0, Math.sin(phase(8.6, t)));
    if (sa > 0.3 && t - lastSpray > 0.03) { lastSpray = t; const n = Math.round(sa * 4); for (let k = 0; k < n; k++) { const s = sprS.find((q) => q.life <= 0); if (s) Object.assign(s, { x: R(8.2, 9), y: gY(8.6) + 0.2, z: R(Z0 + 1, FRONT - 0.3), vx: R(0.5, 1.8), vy: R(1.8, 3.2) * (0.6 + sa * 0.6), vz: R(-0.4, 0.4), life: 1 }); } }
    sprS.forEach((s, i) => { if (s.life > 0) { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 6 * dt; s.life -= dt * 1.4; } else s.y = -50; spray.arr[i * 3] = s.x; spray.arr[i * 3 + 1] = s.y; spray.arr[i * 3 + 2] = s.z; });
    spray.geo.attributes.position.needsUpdate = true;

    keeper.light.intensity = 4 + Math.sin(t * 9) * 0.4 + Math.sin(t * 13) * 0.3;
    // free roam: the keeper's glowing marker turns gently, like in town; the child sways a little and looks about
    if (keeper.marker.visible) { keeper.marker.rotation.y = t; keeper.marker.position.y = 2.0 + Math.sin(t * 2.2) * 0.04; }
    if (child) { child.body.rotation.z = Math.sin(t * 0.9) * 0.025; child.body.rotation.y = Math.sin(t * 0.35) * 0.25; }
    keeper.lanternG.rotation.z = Math.sin(t * 1.6) * 0.12;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.025;
    const want = Math.atan2(me().x - keeper.g.position.x, me().z - keeper.g.position.z);
    let diff = want - keeper.g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    keeper.g.rotation.y += diff * Math.min(1, dt * 3);
    for (let i = 0; i < 30; i++) { const [a, r, h, sp] = kSeed[i]; const aa = a + t * sp * 0.5; keeperSparks.arr[i * 3] = Math.cos(aa) * r; keeperSparks.arr[i * 3 + 1] = (h + t * 0.2 * sp) % 1.8; keeperSparks.arr[i * 3 + 2] = Math.sin(aa) * r; }
    keeperSparks.geo.attributes.position.needsUpdate = true;
    if (tags.roots.on) { let best = trees[0], bd = 1e9; trees.forEach((tr) => { const d = Math.hypot(tr.x - keeper.g.position.x, tr.z - keeper.g.position.z) + Math.max(0, 2 - tr.z) * 0.6; if (d < bd) { bd = d; best = tr; } }); tags.roots.pos.set(best.x + 1.0, gY(best.x) + 0.8, best.z + 0.6); }
    if (walk.on) stirUpdate(dt);
    // (#471) while walking about, the day's weather: a breezy day's bigger waves, a still day's glassy water, a shower's
    // softer sun, a misty morning's nearer haze
    tNow = t; curio.update(dt);
    if (walk.on) { weather.update(t, dt, getKey()); sun.intensity = sunBase * (1 - weather.now.dim); scene.fog.near = 14 - 5 * weather.now.fog; scene.fog.far = 62 - 22 * weather.now.fog; }
    calm += ((walk.on ? 0.35 * weather.now.waves : 1) - calm) * Math.min(1, dt * 1.2);
    if (lens) { lens.t = Math.min(1, lens.t + dt / 1.6); camera.fov = lerp(lens.from, lens.to, ease(lens.t)); camera.updateProjectionMatrix(); if (lens.t >= 1) lens = null; }
  }

  // ---------- first person: characters stir as you come near (#227) ----------
  // Nothing is marked, so each character gives itself away: when the visitor is close and looking its way it turns
  // to look back (the heron also lifts its head, the kingfisher and the crab hop, the child looks up from the bucket),
  // then settles again. It plays once per approach and re-arms when the visitor walks away. Gentler with reduced motion.
  const STIR = [
    { id: 'heron', obj: () => heron, front: -Math.PI / 2, near: 9, hop: 0, base: -0.6 },
    { id: 'kingfisher', obj: () => kingfisher, front: -Math.PI / 2, near: 6, hop: 0.12, sid: 'kingfisher' },
    { id: 'crab', obj: () => stillCrab.g, front: -Math.PI / 2, near: 6, hop: 0.08, sid: 'crab:0' },
    { id: 'child', obj: () => child && child.body, front: 0, near: 7, hop: 0, lookUp: true }
  ].map((e) => ({ ...e, sid: e.sid || e.id, armed: true, env: 0, hopT: 0, y0: null }));
  const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3();
  const angTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  // Each one notices the visitor once per approach (a turn, and a hop or a look up), then keeps looking at them while
  // they stay close (#232: the child used to look and then turn away), and settles back once they have walked on.
  function stirUpdate(dt) {
    // they notice the visitor (your walker, or you, through your own eyes) when you're close and looking their way:
    // looking the way the view looks
    camera.getWorldDirection(_f); _f.y = 0; _f.normalize();
    for (const e of STIR) {
      const sp = roamSpots[e.id]; if (!sp) continue;
      const o = e.obj(); if (!o) continue;
      // a surprise is playing: it moves on its own. The heron turns from its resting pose, so it keeps how far it had
      // turned and carries on watching from there afterwards (#373: it used to snap back to its resting pose and turn again)
      if (playing[e.sid]) { if (e.base === undefined) e.env = 0; e.hopT = 0; e.y0 = null; continue; }
      sp.follow.getWorldPosition(_p); _d.copy(_p).sub(me()); _d.y = 0;
      const dist = _d.length(), facing = _d.normalize().dot(_f);
      if (e.armed && dist < e.near && facing > 0.8) { e.armed = false; e.hopT = 0.0001; }
      const watching = !e.armed && dist < e.near + 1.5;
      if (!e.armed && !watching && e.env < 0.02 && dist > e.near + 2.5) e.armed = true;
      e.env += ((watching ? 1 : 0) - e.env) * Math.min(1, dt * (watching ? 2.6 : 1.2) * (reduced ? 0.6 : 1));
      if (e.hopT > 0) {
        e.hopT += dt / 1.1;
        if (e.hop && !reduced) { if (e.y0 === null) e.y0 = o.position.y; o.position.y = e.y0 + Math.abs(Math.sin(e.hopT * Math.PI * 3)) * e.hop * (1 - e.hopT); }
        if (e.hopT >= 1) { e.hopT = 0; if (e.y0 !== null) o.position.y = e.y0; e.y0 = null; }
      }
      if (e.env < 0.002) continue;
      // turn to look at the visitor (their fronts face +x or +z)
      const want = Math.atan2(me().x - _p.x, me().z - _p.z) + e.front - (o.parent && o.parent !== scene ? o.parent.rotation.y : 0);
      // the heron otherwise stands still, so it turns from its own resting pose; the others idle and turn from where they are
      o.rotation.y = angTo(e.base ?? o.rotation.y, want, e.env * (reduced ? 0.6 : 1));
      if (e.lookUp) o.rotation.x = -0.22 * e.env;
      // the heron lifts its head to watch
      if (e.id === 'heron') hNeck.rotation.z += (0.15 - hNeck.rotation.z) * Math.min(1, dt * 4) * e.env;   // eased, so it lifts smoothly after the gulp too (#373)
    }
  }

  // ---------- surprises: tapping an animal or the boat plays a little scene once (#232) ----------
  // Only people talk; animals and things answer a tap like the town's surprises: no words on screen, a line for
  // screen readers (from the lesson file), and everything drifts back to how it was. Slower with reduced motion.
  const playing = {};          // what's playing: 'heron', 'kingfisher', 'boat' or 'crab:<n>', with its time so far
  const SPEED = reduced ? 0.65 : 1;
  function splash(x, y, z, n = 10, k = 1) {
    for (let i = 0; i < n; i++) { const q = sprS.find((s) => s.life <= 0); if (!q) return;
      Object.assign(q, { x: x + (Math.random() - 0.5) * 0.15, y, z: z + (Math.random() - 0.5) * 0.15, vx: (Math.random() - 0.5) * 1.2 * k, vy: (1.2 + Math.random()) * k, vz: (Math.random() - 0.5) * 1.2 * k, life: 1 }); }
  }
  // the heron's strike: how far down its neck must reach for the beak tip to touch the water
  const H_PIVOT = heron.position.y + 1.6;
  const H_STRIKE = (() => { for (let a = 0; a > -2.4; a -= 0.02) if (0.72 * Math.sin(a) + 0.84 * Math.cos(a) <= -H_PIVOT - 0.05) return a; return -1.6; })();
  // the kingfisher's flight: out and down from its post to the water, and back
  const KF_UP = KF.perch.clone().lerp(KF.dive, 0.5); KF_UP.y = KF.perch.y + 0.55;
  const bez = (a, b, c, f) => new THREE.Vector3().copy(a).multiplyScalar((1 - f) * (1 - f)).addScaledVector(b, 2 * f * (1 - f)).addScaledVector(c, f * f);
  // the boat's little crab, hidden under the boat's floor until it climbs out
  const boatG = new THREE.Group(); boatG.position.set(BOAT.x, BOAT.y, BOAT.z); boatG.rotation.set(BOAT.roll, BOAT.ry, BOAT.tilt); scene.add(boatG);
  const boatCrab = makeCrab(0xc8603e, 0.85); boatCrab.visible = false; boatCrab.rotation.y = -Math.PI / 2; boatG.add(boatCrab);
  const BC_IN = new THREE.Vector3(0.88, 0.04, 0.12), BC_PEEK = new THREE.Vector3(0.88, 0.2, 0.12), BC_RIM = new THREE.Vector3(0.88, 0.31, 0.3);
  const seg = (t, a, b) => smooth((t - a) / (b - a));
  const DUR = { heron: 3.4, kingfisher: 3.8, boat: 4.2, crab: 4.6 };
  function surprise(id) {
    if (id === 'crab') id = 'crab:0';
    const kind = id.split(':')[0]; if (!DUR[kind] || playing[id]) return false;
    const st = { t: 0, kind };
    if (kind === 'crab') { const c = crabs[+id.split(':')[1]]; if (!c) return false; st.c = c; st.from = c.g.position.clone(); st.from.y = gY(st.from.x) + 0.02; }
    playing[id] = st; return true;
  }
  function surprisesUpdate(time, dt) {
    for (const id of Object.keys(playing)) {
      const st = playing[id]; st.t += dt * SPEED; const t = st.t;
      if (st.kind === 'heron') {
        // eyes the water, strikes, comes up with a fish, tips its head back and gulps it down
        let a;
        if (t < 0.6) a = lerp(0, -0.5, seg(t, 0, 0.6));
        else if (t < 0.85) a = lerp(-0.5, H_STRIKE, ease((t - 0.6) / 0.25));
        else if (t < 1.15) a = H_STRIKE;
        else if (t < 1.6) a = lerp(H_STRIKE, 0.15, seg(t, 1.15, 1.6));
        else if (t < 2.6) a = lerp(0.15, 0.75, seg(t, 1.6, 2.1));
        else a = lerp(0.75, 0, seg(t, 2.6, 3.4));
        hNeck.rotation.z = a;
        if (t >= 0.85 && !st.splashed) { st.splashed = true; const tip = hNeck.localToWorld(new THREE.Vector3(0.72, 0.84, 0)); splash(tip.x, waveY(tip.x, tip.z, time) + 0.05, tip.z, reduced ? 4 : 12, 0.8); }
        hFish.visible = t > 1.15 && t < 2.55; hFish.scale.setScalar(1.4 * (t < 2.2 ? 1 : Math.max(0.05, 1 - (t - 2.2) / 0.35)));
      } else if (st.kind === 'kingfisher') {
        // crouches, dives into the water with a splash, flies back to its post with a fish, flips it and swallows it
        const k = kingfisher; let pitch = 0;
        k.visible = true; k.scale.set(1.25, 1.25, 1.25);
        if (t < 0.3) { k.position.copy(KF.perch); k.scale.y = 1.25 * (1 - 0.15 * seg(t, 0, 0.15) * (1 - seg(t, 0.2, 0.3))); pitch = -0.3 * seg(t, 0, 0.3); k.rotation.y = angTo(k.rotation.y, KF.yaw, Math.min(1, dt * 8)); }
        else if (t < 0.95) { const f = ease((t - 0.3) / 0.65); const d = KF.dive.clone(); d.y = waveY(d.x, d.z, time) - 0.15; k.position.copy(bez(KF.perch, KF_UP, d, f)); k.rotation.y = KF.yaw; pitch = lerp(0.2, -1.3, f); }
        else if (t < 1.2) { if (!st.splashed) { st.splashed = true; splash(k.position.x, waveY(k.position.x, k.position.z, time) + 0.05, k.position.z, reduced ? 4 : 10, 0.7); } k.visible = false; }
        else if (t < 2.0) { const f = ease((t - 1.2) / 0.8); const d = KF.dive.clone(); d.y = waveY(d.x, d.z, time) - 0.1; k.position.copy(bez(d, KF_UP, KF.perch, f)); k.rotation.y = KF.yaw + Math.PI; pitch = lerp(1.0, 0, f); kfFish.visible = true; }
        else if (t < 2.4) { k.position.copy(KF.perch); k.rotation.y = KF.yaw + Math.PI * (1 - seg(t, 2.0, 2.4)); }
        else { k.position.copy(KF.perch); k.rotation.y = KF.yaw; pitch = t > 2.9 && t < 3.3 ? 0.45 * Math.sin((t - 2.9) / 0.4 * Math.PI) : 0; kfFish.visible = t < 3.15; }
        k.rotation.z = pitch;
        if (t >= DUR.kingfisher) { k.rotation.z = 0; k.scale.setScalar(1.25); kfFish.visible = false; }
      } else if (st.kind === 'boat') {
        // a little crab climbs out from under the boat's floor, sits on the rim for a moment, then ducks back in
        const b = boatCrab; b.visible = t < 3.9;
        if (t < 0.8) b.position.lerpVectors(BC_IN, BC_PEEK, seg(t, 0, 0.8));
        else if (t < 1.3) b.position.lerpVectors(BC_PEEK, BC_RIM, seg(t, 0.8, 1.3));
        else if (t < 3.0) { b.position.copy(BC_RIM); b.position.x += Math.sin((t - 1.3) * 5) * 0.04 * (t < 2.6 ? 1 : 0); }
        else if (t < 3.4) b.position.lerpVectors(BC_RIM, BC_PEEK, seg(t, 3.0, 3.4));
        else b.position.lerpVectors(BC_PEEK, BC_IN, seg(t, 3.4, 3.9));
        b.rotation.y = -Math.PI / 2 + (t > 1.3 && t < 3.0 ? Math.sin((t - 1.3) * 3) * 0.25 : 0);
      } else if (st.kind === 'crab') {
        // scuttles to its burrow, goes down, then peeks its eyes out, climbs back out and scuttles home
        const c = st.c, s = c.s, H = c.hole, g = c.g, gAt = gY, gH = gAt(H.x);
        g.visible = !(t > 1.3 && t < 2.0);
        const walkTo = (a, b, f) => { g.position.lerpVectors(a, b, f); g.position.y = gAt(g.position.x) + 0.02 + (f > 0 && f < 1 && !reduced ? Math.abs(Math.sin(f * Math.PI * 6)) * 0.012 : 0); };
        if (t < 0.9) walkTo(st.from, H, seg(t, 0, 0.9));
        else if (t < 1.3) g.position.set(H.x, lerp(gH + 0.02, gH - 0.3 * s, seg(t, 0.9, 1.3)), H.z);
        else if (t < 2.0) g.position.set(H.x, gH - 0.3 * s, H.z);
        else if (t < 2.4) g.position.set(H.x, lerp(gH - 0.3 * s, gH - 0.145 * s, seg(t, 2.0, 2.4)), H.z);
        else if (t < 3.3) { g.position.set(H.x, gH - 0.145 * s, H.z); g.rotation.y = c.ry + Math.sin((t - 2.4) * 7) * 0.35 * (1 - seg(t, 3.0, 3.3)); }
        else if (t < 3.7) g.position.set(H.x, lerp(gH - 0.145 * s, gH + 0.02, seg(t, 3.3, 3.7)), H.z);
        else walkTo(H, st.from, seg(t, 3.7, 4.6));
        if (t >= DUR.crab) { g.visible = true; g.rotation.y = c.ry; g.position.copy(st.from); }
      }
      if (t >= DUR[st.kind]) { if (st.kind === 'heron') { hFish.visible = false; } delete playing[id]; }
    }
  }

  // keep the action in the space between the top bar and the dialogue box
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h = host.clientHeight, d = $('dialogue'), top = $('groveTop');
    const inside = getMode() === 'grove';
    camera.aspect = w / h;
    // on screens that are not wide (a small laptop, a tablet held sideways) the view widens, so the grove shows as much
    // from side to side as on a wide screen: the sea on the left and the hut on the right stay in view (review R15)
    if (walk.on) { camera.fov = walk.mode === 'self' ? (w / h < 0.8 ? 68 : 55) : (w / h < 0.8 ? 75 : 62); view.set(w, h, 0, 0, true); return; }
    const fov = w / h < 0.8 ? 60 : w / h < 1.6 ? 2 * Math.atan(Math.tan(20 * Math.PI / 180) * 1.6 / (w / h)) * 180 / Math.PI : 40;
    if (lens) lens.to = fov; else camera.fov = fov;
    view.set(w, h, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap);
  }
  function applyLook(Lk) {
    scene.background = new THREE.Color(Lk.bg); scene.fog.color.set(Lk.bg);
    sun.color.set(Lk.sun[0]); sun.intensity = Lk.sun[1]; sunBase = Lk.sun[1]; sun.position.set(6 - Lk.sunPos[0] * 0.5, Lk.sunPos[1] * 0.9, Math.abs(Lk.sunPos[2]) + 10); shade();
    // at night the grove's sky light is lifted and a moonlight fill lights the cut-away from the front
    const n = Lk.night, tint = mixHex(0xffffff, 0x60708e, n);
    hemi.color.set(mixHex(Lk.hemi[0], 0x8a9cc4, n)); hemi.groundColor.set(mixHex(Lk.hemi[1], 0x46506a, n)); hemi.intensity = Lk.hemi[2] * (1 + n * 0.6);
    fill.intensity = n * 1.5; groundMat.emissive.set(mixHex(0x000000, 0x2b2524, n));
    // at night, mist and foam turn blue-grey so nothing glows white, and the water darkens
    scene.traverse((o) => { if (o.isSprite) o.material.color.set(tint); });
    foamC.set(mixHex(0xf2faf6, 0x7d90aa, n));
    crestLine.material.color.set(mixHex(0xf4faf6, 0x8a9cb4, n)); ghostLine.material.color.set(mixHex(0x2d4038, 0xe6e0cc, n)); gapMat.color.set(mixHex(0xffe2a0, 0x9aa6b8, n)); gapMat.opacity = 0.55 - n * 0.15;
    spray.p.material.color.set(mixHex(0xf6fbf8, 0x8296b0, n));
    shallow.set(mixHex(0x8fcfc4, 0x3f6f82, n)); deep.set(mixHex(0x3b8790, 0x1d3b52, n));
    cTop.set(mixHex(0x7cc3c2, 0x3d6a84, n)); cBot.set(mixHex(0x245f6b, 0x14283a, n));
  }
  const keeperAt = (u) => { const p = pathCurve.getPointAt(u); return new THREE.Vector3(p.x, DECK + 0.04, p.z); };

  // fly the camera to a stop, while the keeper walks there along the boardwalk
  function flyTo(stop, viewOnly = false) {
    const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new THREE.Vector3(...stop.camera.position), t1 = new THREE.Vector3(...stop.camera.target);
    const k0 = keeper.g.position.clone(), k1 = keeperAt(stop.keeperAt), walking = k0.distanceTo(k1) > 0.5;
    controls.enabled = false;
    tween(reduced ? 0.01 : 1.6, (e, raw) => {
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); camera.lookAt(controls.target);
      if (viewOnly) return;   // (#366)
      const ke = clamp(raw * 1.4 - 0.2, 0, 1);
      keeper.g.position.lerpVectors(k0, k1, ease(ke)); keeper.g.position.y = k1.y + (walking && !reduced ? Math.abs(Math.sin(ke * Math.PI * 5)) * 0.14 : 0);
    }, () => {
      const sph = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
      controls.minAzimuthAngle = sph.theta - 1.1; controls.maxAzimuthAngle = sph.theta + 1.1;
      controls.minPolarAngle = Math.max(0.15, sph.phi - 0.7); controls.maxPolarAngle = Math.min(1.85, sph.phi + 0.45);
      controls.minDistance = sph.radius * 0.45; controls.maxDistance = sph.radius * 1.6;
      controls.update(); controls.enabled = getMode() === 'grove';
    });
  }
  // glide the camera to a view without moving the keeper (free roam), then let the visitor look around from there
  function viewTo(cam) {
    const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new THREE.Vector3(...cam.position), t1 = new THREE.Vector3(...cam.target);
    controls.enabled = false;
    tween(reduced ? 0.01 : 1.2, (e) => { camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); camera.lookAt(controls.target); }, () => {
      const sph = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
      controls.minAzimuthAngle = sph.theta - 1.1; controls.maxAzimuthAngle = sph.theta + 1.1;
      controls.minPolarAngle = Math.max(0.15, sph.phi - 0.7); controls.maxPolarAngle = Math.min(1.85, sph.phi + 0.45);
      controls.minDistance = sph.radius * 0.45; controls.maxDistance = sph.radius * 1.6;
      controls.update(); controls.enabled = getMode() === 'grove';
    });
  }

  // ---------- free roam: who and what can be tapped (#219, #220) ----------
  // Each spot has a point its glowing marker floats over, a soft invisible tap area, and a close-up view.
  // The words for each spot come from the lesson file (roam.characters and roam.objects).
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const roamSpots = {};
  function spot(id, follow, off, r, centre = off.clone().multiplyScalar(0.5), near = 0.5) {
    const hit = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pickMat); hit.position.copy(centre); hit.userData.roam = id; follow.add(hit);
    roamSpots[id] = { id, follow, off, hit, near, pos: new THREE.Vector3() };
  }
  spot('keeper', keeper.g, new THREE.Vector3(0, 2.25, 0), 0.6, new THREE.Vector3(0, 0.9, 0));
  spot('heron', heron, new THREE.Vector3(0.3, 2.9, 0), 0.9, new THREE.Vector3(0.3, 1.5, 0));
  spot('kingfisher', kingfisher, new THREE.Vector3(0, 0.55, 0), 0.65, new THREE.Vector3(0, 0.1, 0), 0.32);
  spot('crab', stillCrab.g, new THREE.Vector3(0, 0.55, 0), 0.32, new THREE.Vector3(0, 0.1, 0), 0.32);
  // ---------- the crabs to count (stage 5, #254–#256) ----------
  // Crabs live on the mud in the water, like the ones that used to crowd by the hut (owner, #256: not up the trees, not
  // on mud banks). Four are scattered on the mud among the roots in the shallower half of the forest, two to three and a
  // half metres from the boardwalk on alternating sides, so they take some finding (#255). A fifth sits
  // on the mud well back behind the boardwalk near the hut. Each one, and its burrow, keeps clear of every trunk and of
  // the roots where they come down into the mud, the heron, the kingfisher's dive, the mudskippers and the other crabs;
  // they stay where they are (turning a little), and the fish swim round them.
  const nearestOnPath = (x, z) => { let best = null, bd = 1e9; for (let i = 0; i <= 120; i++) { const p = pathCurve.getPointAt(i / 120), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return { d: bd, p: best }; };
  const bezAt = (p, f) => [0, 1, 2].map((k) => (1 - f) * (1 - f) * p[0][k] + 2 * f * (1 - f) * p[1][k] + f * f * p[2][k]);
  // no deeper than this: the water's surface hides a crab that lies right under it, so their shells reach the surface
  // and show (#256: one 40 cm down could hardly be seen). That keeps them to the shallower, landward half of the forest.
  const CRAB_DEEP = -0.2;
  const mudCrabs = [];
  function crabFits(x, z, hx, hz) {
    if (gY(x) < CRAB_DEEP || gY(hx) < CRAB_DEEP - 0.05) return false;
    for (const [px, pz] of [[x, z], [hx, hz]]) {
      if (trees.some((tr) => Math.hypot(tr.x - px, tr.z - pz) < 0.3 * tr.s + 0.5)) return false;
      for (const tr of trees) for (const r of tr.roots) for (let f = 0.5; f <= 1.0001; f += 0.04) { const [qx, qy, qz] = bezAt(r.p, f); if (qy < gY(px) + 0.4 && Math.hypot(qx - px, qz - pz) < 0.42) return false; }
    }
    if (Math.hypot(heron.position.x - x, heron.position.z - z) < 1.8) return false;
    if (Math.hypot(KF.dive.x - x, KF.dive.z - z) < 1.4) return false;
    if (skippers.some((sk) => Math.hypot(sk.base.x - x, sk.base.z - z) < 0.9)) return false;
    if (Math.hypot(stillCrab.x - x, stillCrab.z - z) < 2.0) return false;
    return !mudCrabs.some((c) => Math.hypot(c.x - x, c.z - z) < 1.9);
  }
  const holeParts = [], crabRng = mulberry32(55);
  const addHole = (h, s) => {
    holeParts.push(part(new THREE.CylinderGeometry(0.075 * s, 0.06 * s, 0.012, 9), 0x2e241c, { x: h.x, y: gY(h.x) + 0.012, z: h.z, n: 0 }));
    holeParts.push(part(new THREE.TorusGeometry(0.095 * s, 0.028 * s, 4, 10), 0x8a7356, { x: h.x, y: gY(h.x) + 0.01, z: h.z, rx: Math.PI / 2, sz: 0.6 })); };
  const addCrab = (x, z, s, ry, col, quiet) => {
    const g = makeCrab(col, s); g.rotation.y = ry; g.position.set(x, gY(x) + 0.02, z); scene.add(g);
    const dx = Math.sin(ry), dz = Math.cos(ry), d = 0.55 * s, a = [x + dx * d, z + dz * d], b = [x - dx * d, z - dz * d];
    const h = quiet ? a : distToAny(...a) >= distToAny(...b) ? a : b;
    const c = { g, s, x, z, ry, p: crabs.length * 1.7, wt: 0, quiet, hole: new THREE.Vector3(h[0], gY(h[0]) + 0.02, h[1]) };
    addHole(c.hole, s); crabs.push(c); mudCrabs.push(c); return c; };
  { // the one behind the boardwalk near the hut: on the mud, clear of the boat and the mudskippers
    let spot = null;
    for (let x = 6.6; x >= 5.0 && !spot; x -= 0.2) for (let z = -2.2; z >= -3.8 && !spot; z -= 0.2) if (distToAny(x, z) > 2.6 && Math.hypot(x - BOAT.x, z - BOAT.z) > 2.4 && skippers.every((sk) => Math.hypot(sk.base.x - x, sk.base.z - z) > 1.3)) spot = [x, z];
    // (should the new boardwalks ever leave no room there, it looks a little further back)
    for (let x = 6.6; x >= 4.0 && !spot; x -= 0.2) for (let z = -2.2; z >= -6.0 && !spot; z -= 0.2) if (distToAny(x, z) > 2.2 && Math.hypot(x - BOAT.x, z - BOAT.z) > 2.4 && skippers.every((sk) => Math.hypot(sk.base.x - x, sk.base.z - z) > 1.3)) spot = [x, z];
    addCrab(spot[0], spot[1], 1.1, 2.2, 0xb8503a, false).quiet = true; }
  [7.0, 5.2, 3.5, 2.0].forEach((tx, k) => {
    let best = null;
    const s = 1.1, ry = crabRng() * 6.28, dx = Math.sin(ry) * 0.55 * s, dz = Math.cos(ry) * 0.55 * s;
    // near its own stretch of the forest first; if nothing fits there, a little further along (#334: on a wide screen
    // one of them found no room beside a mudskipper, which left five crabs instead of six)
    for (const [reach, far] of [[1.8, 4.2], [3.2, 4.2], [6.0, 4.2], [6.0, 5.0]]) {
      for (let x = tx - reach; x <= Math.min(F1 - 0.4, tx + reach); x += 0.15) for (let z = Z0 + 1.2; z <= FRONT - 0.8; z += 0.15) {
        const np = nearestOnPath(x, z), dAll = distToAny(x, z); if (dAll < 1.7 || dAll > far) continue;
        if (!crabFits(x, z, x + dx, z + dz)) continue;
        // alternate sides of the boardwalk, so the visitor looks both ways
        const sideOk = (z > np.p.z) === (k % 2 === 0);
        const score = Math.abs(x - tx) + Math.abs(dAll - 2.8) * 0.5 + (sideOk ? 0 : 1.5);
        if (!best || score < best.score) best = { x, z, score };
      }
      if (best) break;
    }
    if (best) addCrab(best.x, best.z, s, ry, [0xd9643f, 0xe07a52, 0xb8503a, 0xd9643f][k], true);
  });
  bake(holeParts, scene, { cast: false });
  // ---------- fireflies at night (#257) ----------
  // The canopy's glowing motes sit up in the leaves, above a walker's eyes, so at night the forest floor felt dark.
  // These drift at eye level and below, among the trunks on both sides of the boardwalk, each blinking softly on its
  // own. They show only at night (they fade with the light). Each one wanders round its own spot, which keeps clear of
  // the trunks, the roots, the leaves, the boardwalk's rails and the water, so none ever passes through anything.
  const FLY_N = isPhone() ? 40 : 60, FLY_R = 0.32;
  const flies = points(FLY_N, 0xffe39a, 0.2, { add: true }); flies.p.material.opacity = 0;
  const flyCol = new Float32Array(FLY_N * 3); flies.geo.setAttribute('color', new THREE.BufferAttribute(flyCol, 3));
  flies.p.material.vertexColors = true; flies.p.material.needsUpdate = true; scene.add(flies.p);
  const flySeed = [];
  { const fr = mulberry32(91), FR = (a, b) => a + fr() * (b - a);
    const clearOf = (x, y, z) => {
      if (distToAny(x, z) < 0.58 + 0.35 + FLY_R) return false;          // off the boardwalk and its rails
      if (y < Math.max(0.35, gY(x)) + 0.45 + FLY_R) return false;                                // above the water and the mud
      // clear of the lookout deck (its rails and lantern post), the heron, the boat, the child and the crab sign
      { const rx = x - END.x, rz = z - END.z, along = rx * ENDT.x + rz * ENDT.z, across = rx * Math.cos(endAng) - rz * Math.sin(endAng);
        if (along > -0.6 && along < LOOK.depth + 0.6 && Math.abs(across) < LOOK.half + 0.6) return false; }
      if (Math.hypot(heron.position.x - x, heron.position.z - z) < 1.1 + FLY_R) return false;
      if (Math.hypot(BOAT.x - x, BOAT.z - z) < 1.6 + FLY_R) return false;
      if (Math.hypot(9.6 - x, 4.2 - z) < 0.7 + FLY_R || Math.hypot(8.75 - x, 5.05 - z) < 0.65 + FLY_R) return false;
      for (const tr of trees) {
        if (Math.hypot(tr.x - x, tr.z - z) < 0.3 * tr.s + FLY_R + 0.15) return false;
        if (tr.leaves.some(([lx, ly, lz, r]) => Math.hypot(lx - x, ly - y, lz - z) < r + FLY_R + 0.1)) return false;
        for (const r of tr.roots) for (let f = 0; f <= 1.0001; f += 0.08) { const [qx, qy, qz] = bezAt(r.p, f); if (Math.hypot(qx - x, qy - y, qz - z) < FLY_R + 0.15) return false; }
      }
      return true; };
    for (let tries = 0; tries < 6000 && flySeed.length < FLY_N; tries++) {
      const x = FR(F0 + 0.5, 9.4), z = FR(Z0 + 1.0, FRONT - 0.4), y = FR(1.0, 3.2);
      if (clearOf(x, y, z)) flySeed.push([x, y, z, FR(0, 6.28), FR(0.6, 1.4)]);
    }
    flies.placed = flySeed.length;
    for (let i = flySeed.length; i < FLY_N; i++) flySeed.push([0, -50, 0, 0, 1]);   // any left over stay out of sight
  }
  const flyC = new THREE.Color(0xffe39a);
  // (#465) at night, as you walk about, a few of the nearest fireflies drift over and circle slowly round your head, then
  // drift back to their own spots once you move on. Only ones whose way to you is clear of trunks, roots and leaves come.
  const flyK = new Float32Array(FLY_N), flyNear = new Set();
  let flyPick = 0;
  const flyWayClear = (x0, y0, z0, x1, y1, z1) => {
    for (let f = 0.1; f < 1; f += 0.1) { const x = lerp(x0, x1, f), y = lerp(y0, y1, f), z = lerp(z0, z1, f);
      for (const tr of trees) { if (Math.hypot(tr.x - x, tr.z - z) < 0.3 * tr.s + 0.2 && y < tr.jb + tr.H) return false;
        if (tr.leaves.some(([lx, ly, lz, r]) => Math.hypot(lx - x, ly - y, lz - z) < r + 0.1)) return false; } }
    return true; };
  function fliesUpdate(t, night, dt = 0.016) {
    flies.p.material.opacity = night;
    flies.p.visible = night > 0.01;
    if (!flies.p.visible) return;
    const sp = reduced ? 0.5 : 1;
    const wk = walk && walk.on ? walkerGroup.position : null, headY = wk ? wk.y + eyeOf(myLook) * K - 0.25 : 0;
    if ((flyPick -= dt) <= 0) {   // which ones come to you: up to five of the nearest, within 4.5 m
      flyPick = 0.6; flyNear.clear();
      if (wk) flySeed.map((q, i) => [Math.hypot(q[0] - wk.x, q[2] - wk.z), i]).filter(([d, i]) => d < 4.5 && i < flies.placed).sort((a, b) => a[0] - b[0]).slice(0, 8)
        .forEach(([, i]) => { const [x, y, z] = flySeed[i]; if (flyNear.size < 5 && flyWayClear(x, y, z, wk.x, headY, wk.z)) flyNear.add(i); });
    }
    for (let i = 0; i < FLY_N; i++) {
      const [x, y, z, p, k] = flySeed[i], tt = t * sp * k;
      let fx = x + Math.sin(tt * 0.5 + p) * FLY_R * 0.9, fy = y + Math.sin(tt * 0.7 + p * 2) * FLY_R * 0.6, fz = z + Math.cos(tt * 0.4 + p) * FLY_R * 0.9;
      flyK[i] += ((flyNear.has(i) ? 1 : 0) - flyK[i]) * Math.min(1, dt * 0.45 * sp);
      if (flyK[i] > 0.002 && wk) {
        const a = t * 0.45 * sp + i * 1.9, r = 0.75 + 0.12 * Math.sin(t * 0.6 + i);
        const e = smooth(flyK[i]); fx = lerp(fx, wk.x + Math.cos(a) * r, e); fy = lerp(fy, headY + Math.sin(t * 0.8 + i) * 0.18, e); fz = lerp(fz, wk.z + Math.sin(a) * r, e);
      }
      flies.arr[i * 3] = fx; flies.arr[i * 3 + 1] = fy; flies.arr[i * 3 + 2] = fz;
      // each one glows and dims on its own
      const b = 0.35 + 0.9 * Math.pow(Math.max(0, Math.sin(t * sp * (0.9 + k * 0.5) + p * 3)), 2);
      flyCol[i * 3] = flyC.r * b; flyCol[i * 3 + 1] = flyC.g * b; flyCol[i * 3 + 2] = flyC.b * b;
    }
    flies.geo.attributes.position.needsUpdate = true; flies.geo.attributes.color.needsUpdate = true;
  }

  // every crab can be tapped, not just the one by the boardwalk (#232: tapping the others did nothing)
  // crabs further from the boardwalk are a little easier to tap (#256: under the water, the tap reaches them through it)
  const crabHits = crabs.slice(1).map((c, i) => { const hit = new THREE.Mesh(new THREE.SphereGeometry(c.quiet ? 0.42 : 0.3, 8, 6), pickMat); hit.position.y = 0.1; hit.userData.roam = 'crab:' + (i + 1); c.g.add(hit); return hit; });
  { // the breathing roots: the spikes round the tree nearest the front of the slice
    const tr = trees.reduce((a, b) => (b.z > a.z ? b : a)); const x = tr.x + 0.9, z = Math.min(FRONT - 0.5, tr.z + 1.0);
    const anchor = new THREE.Object3D(); anchor.position.set(x, gY(x), z); scene.add(anchor);
    spot('roots', anchor, new THREE.Vector3(0, 0.9, 0), 0.8, new THREE.Vector3(0, 0.15, 0)); }
  { const anchor = new THREE.Object3D(); anchor.position.set(BOAT.x, BOAT.y, BOAT.z); scene.add(anchor);
    spot('boat', anchor, new THREE.Vector3(0, 1.0, 0), 1.2, new THREE.Vector3(0, 0.2, 0)); }
  // the child with a bucket stands in only once the owner has chosen their look (#219):
  // crouched at the mud's edge beside the boardwalk near the hut, clear of the Tidewarden's path, watching the crabs (#234:
  // back where they were). The bank is steep, so their bucket stays put on the mud when they turn to look at you,
  // rather than swinging round with them into the slope (#233)
  let child = null;
  if (childLook) {
    child = makeChild(childLook, 1.35); const x = 9.6; child.g.position.set(x, gY(x), 4.2); child.g.rotation.y = -0.9; scene.add(child.g);
    child.g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    spot('child', child.g, new THREE.Vector3(0, 1.2, 0.1), 0.45, new THREE.Vector3(0, 0.35, 0.05), 0.32);
  }
  // the child's crab sign, the reward for counting the crabs (stage 5, #254, the owner's pick C): a round driftwood
  // board on a post, with a painted crab and five pale shells pressed in a row, one for each crab. It stands on the mud
  // beside the child, clear of the boardwalk, the child, the big crab and the boat, and turns to face the boardwalk.
  const sign = new THREE.Group(); sign.visible = false; scene.add(sign);
  let signGrow = 1;
  { const SX = 8.75, SZ = 5.05, by = gY(SX); sign.position.set(SX, by, SZ);
    const near = pathCurve.getPointAt(0.16); sign.rotation.y = Math.atan2(near.x - SX, near.z - SZ);
    const P = [];
    P.push(part(new THREE.CylinderGeometry(0.05, 0.07, 1.75, 6), 0x9a8a72, { y: 0.6, n: 0.18 }));
    P.push(part(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16), 0xb3a284, { y: 1.5, rx: Math.PI / 2, n: 0.12, ns: 4 }));
    for (let i = 0; i < 5; i++) P.push(part(new THREE.SphereGeometry(0.055, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xf2e6d2, { x: -0.28 + i * 0.14, y: 1.2, z: 0.03, rx: Math.PI / 2, sy: 0.6, n: 0.06 }));
    bake(P, sign);
    // the crab, painted flat on the board's face with its claws up
    const outer = new THREE.Group(); outer.position.set(0, 1.58, 0.036); outer.rotation.z = Math.PI / 2; sign.add(outer);
    const mid = new THREE.Group(); mid.rotation.x = Math.PI / 2; outer.add(mid);
    const pc = makeCrab(0xd9643f, 0.7); pc.scale.y = 0.7 * 0.22; pc.position.y = -0.01; mid.add(pc);
    sign.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
  // show or hide the sign; when the child has just put it up, it rises gently out of the mud
  function setSign(on, grow = false) { sign.visible = on; signGrow = on && grow ? 0 : 1; sign.scale.setScalar(signGrow === 1 ? 1 : 0.001); }
  // a closer look at a spot: the same angle as the free-roam view, at half the distance (a third for small ones), so the camera
  // always stays out in front of the slice and never ends up inside the trees
  const closeView = (id, base) => {
    const p = roamSpots[id].follow.localToWorld(roamSpots[id].off.clone().multiplyScalar(0.6));
    const off = new THREE.Vector3(...base.position).sub(new THREE.Vector3(...base.target)).multiplyScalar(roamSpots[id].near);
    return { position: [p.x + off.x, p.y + off.y, p.z + off.z], target: [p.x, p.y, p.z] }; };
  function setRoam(on) { keeper.marker.visible = on; }

  // ---------- first person: walking the boardwalk at eye level (#226, #227) ----------
  // Free roam happens inside the forest, not above it. The slice is made whole: the shore, the water and the
  // mangroves carry on past the cut front and the edges, into the haze, and the cut-away pieces are put away.
  // Beginning the lesson fades this "whole world" out as the view rises into the cut-open slice.
  const world = new THREE.Group(); world.visible = false; scene.add(world);
  const landTrees = [];    // the trees and bushes on the land past the hut, for walking round them (#336)
  const worldMat = vcMat.clone();
  { // the ground, continuing in every direction a hair below the slice's own top (so the slice always wins where they meet)
    const geo = new THREE.PlaneGeometry(130, 100, 260, 50).rotateX(-Math.PI / 2).translate(-5, 0, -2.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = clamp(pos.getX(i), X0, X1); pos.setY(i, x > 9.7 ? gY(x) + 0.075 : gY(x) - 0.04); }   // (#348) on the land just 5 mm under the slice's grass (gY + 0.08): at 4 cm under, the slice's edge showed as a long dark line across the grass
    geo.computeVertexNormals();
    bake([part(geo, (x) => (x < F0 - 0.6 ? 0xcdbb93 : x > 9.7 ? 0x8fbb6c : x > 9.6 ? 0x8a7356 : 0x7a6450), { n: 0.12, ns: 1.1 })], world, { mat: worldMat, cast: false });
    // grass on the land beyond the slice, and stones on the sea floor
    const W = [];
    for (let i = 0; i < 700; i++) { const x = R(9.8, 40), z = R(-40, 40); if (x < X1 && z > Z0 && z < FRONT) continue; W.push(part(new THREE.ConeGeometry(0.05, R(0.25, 0.5), 3), [0x7aa65c, 0x6f9a52, 0x94bf70][i % 3], { x, y: gY(Math.min(x, X1)) + 0.2, z, rz: R(-0.2, 0.2) })); }
    for (let i = 0; i < 60; i++) { const x = R(-30, -10), z = R(-40, 40); if (x > X0 && z > Z0 && z < FRONT) continue; W.push(part(new THREE.DodecahedronGeometry(R(0.15, 0.5), 0), 0x9aa39a, { x, y: gY(Math.max(x, X0)), z, rx: R(0, 3), n: 0.15 })); }
    // round trees and shrubs on the land past the hut, kept clear of the hut and the slice
    for (let i = 0; i < 46; i++) {
      const x = R(13, 44), z = R(-40, 38); if (x < X1 + 1.5 && z > Z0 - 1.5 && z < FRONT + 1.5) continue; if (Math.hypot(x - 14.2, z + 0.8) < 4) continue;
      const y = gY(Math.min(x, X1)), s = R(0.8, 1.4), big = i % 3 !== 0;
      landTrees.push({ x, z, y, s, big });
      if (big) { W.push(part(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.6 * s, 6), 0x6e5745, { x, y: y + 0.8 * s, z }));
        [[0, 2.0, 0, 1.0], [0.5, 1.7, 0.3, 0.75], [-0.45, 1.8, -0.25, 0.8]].forEach(([dx, dy, dz, r], k) => W.push(part(new THREE.IcosahedronGeometry(r * s, 0), [0x6fa05a, 0x7cad62, 0x5d8f4f, 0x8fbb6c][(i + k) % 4], { x: x + dx * s, y: y + dy * s, z: z + dz * s, n: 0.1 }))); }
      else W.push(part(new THREE.IcosahedronGeometry(0.6 * s, 0), [0x7cad62, 0x94bf70, 0xe8a7b4][i % 3], { x, y: y + 0.35 * s, z, sy: 0.7, n: 0.12 }));
    }
    bake(W, world, { mat: worldMat });
  }
  // the mangroves carry on in front of the old cut and behind the slice, so the forest feels whole
  const worldTrees = [];    // the mangroves past the slice, kept for the camera to keep out of (#334)
  { const placed = [];
    const ok = (x, z) => !placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.6) && distToNew(x, z) > 2.3;   // (and clear of the loop out in front, #334)
    for (const [z0, z1, n] of [[FRONT + 0.8, FRONT + 18, 18], [Z0 - 20, Z0 - 0.8, 16]]) {
      for (let tries = 0, k = 0; tries < 2000 && k < n; tries++) {
        const x = R(F0 + 0.3, F1 - 0.6), z = R(z0, z1); if (!ok(x, z)) continue;
        placed.push([x, z]); k++; tree(x, z, R(0.85, 1.15), Infinity); worldTrees.push(trees[trees.length - 1]);
        const tr = trees.pop();
        // (#360) these never grow or get cleared, so each is one piece, with its roots: far fewer things to draw
        const gs = []; tr.grp.updateMatrixWorld(true); tr.grp.traverse((o) => { if (o.isMesh) gs.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
        scene.remove(tr.grp); bake(gs, world, { mat: worldMat });
      } } }
  // water past the slice: in front, behind, and out to sea on the left, moving with the same waves
  const strips = [];
  function waterStrip(x0, x1, z0, z1, nx, nz) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const m = new THREE.Mesh(geo, waterMat.clone()); m.receiveShadow = true; m.frustumCulled = false; world.add(m);
    strips.push({ geo, mesh: m, mat: m.material });
  }
  waterStrip(X0, WX1, FRONT, 47.5, NX, 24);
  waterStrip(X0, WX1, -52.5, Z0, NX, 24);
  waterStrip(-70, X0, -52.5, 47.5, 40, 100);
  // the boardwalk as something to tap: tap ahead on the planks to walk there
  const deckHit = new THREE.BoxGeometry(LOOK.half * 2, 0.3, LOOK.depth).rotateY(endAng); { const c = deckAt(0, LOOK.depth / 2, 0); deckHit.translate(c.x, 0, c.z); }
  const planks = new THREE.Mesh(mergeGeometries([new THREE.TubeGeometry(pathCurve, 160, 0.75, 6), deckHit]), pickMat); planks.position.y = DECK; planks.userData.planks = true; scene.add(planks);

  // ---------- walking in the grove (#334, step 2): anywhere on the boardwalks, the hide, the lookout and round the hut ----------
  // Open walking, as up the hill: tap a spot (or hold the arrows), and see yourself or see through your own eyes. Only
  // the boardwalks and the grass round the hut can be walked on: everything else is water and deep mud. The grove is at full human
  // size, 1.9 times the hill's, so a walker's eyes are 1.75 above the planks, as before.
  const K = 1.75 / 0.92;
  const RAIL = 0.58;    // the rails, either side of the boardwalk's middle line
  const PATH_PTS = []; { const n = Math.ceil(pathCurve.getLength() / 0.1); for (let i = 0; i <= n; i++) { const p = pathCurve.getPointAt(i / n); PATH_PTS.push(p.x, p.z); } }
  const nearLine = (pts, x, z, lim) => { const l2 = lim * lim; for (let i = 0; i < pts.length; i += 2) if ((pts[i] - x) ** 2 + (pts[i + 1] - z) ** 2 <= l2) return true; return false; };
  // ---------- the new boardwalks, the hide and the ways onto the grass (#334, #336), for walking about only ----------
  const TOP = DECK + 0.5;    // where the rope rails run
  // a rope between two posts, sagging a little in the middle
  const span = (a, b) => { const q = []; for (let k = 0; k <= 8; k++) { const f = k / 8; q.push(new THREE.Vector3(lerp(a.x, b.x, f), TOP - 0.06 * Math.sin(f * Math.PI), lerp(a.z, b.z, f))); } return part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 12, 0.018, 4), 0xc2a97c, {}); };
  const sideAt = (curve, u, o) => { const p = curve.getPointAt(clamp(u, 0, 1)), tn = curve.getTangentAt(clamp(u, 0, 1)), ang = Math.atan2(tn.x, tn.z); return new THREE.Vector3(p.x + Math.cos(ang) * o, TOP, p.z - Math.sin(ang) * o); };
  // the gaps in the main boardwalk's rope rail while walking about, as [from, to (metres along), side]: where each new
  // boardwalk joins (from the post before it to the post after), and both sides of the hut end, where you step on and
  // off the grass (#336: from the grass the rail was in the way)
  const sAt = (J) => J.u * PATH_L0;
  const RAIL_GAPS = [[JB, -4.4, -0.8], [JL1, 4.4, 3.0], [JL2, -6.9, 2.4]].map(([J, x, z]) => [sAt(J) - POST_GAP / 2, sAt(J) + POST_GAP / 2, sideOf(J.u, x, z)])
    .concat([[0, POST_GAP, 1], [0, POST_GAP, -1]]);
  // ways from the planks to the grass, at the hut end: along a stretch of the main boardwalk, out to either side
  const STEPS = [[POST_GAP / 2, POST_GAP / 2 - 0.04, 1], [POST_GAP / 2, POST_GAP / 2 - 0.04, -1]];
  { const BW = [];
    // planks and posts of a new boardwalk, with its posts every 1.5 m from just past where it leaves the main one; and
    // its ropes from post to post, joined at each end to the posts it meets, so no rope ends in the air (#336)
    const boardwalk = (curve, endPosts) => {
      const len = curve.getLength(), n = Math.floor(len / 0.3), posts = [];
      for (let i = 0; i <= n; i++) { const u = i / n, p = curve.getPointAt(u), tn = curve.getTangentAt(u), ang = Math.atan2(tn.x, tn.z), jit = R(-0.05, 0.05);
        // (#338) no planks where it lies over the main boardwalk or the hide: two floors at one height flickered
        // (#338) where it meets the main boardwalk or the hide, its planks tuck just under theirs: two floors at one
        // height flickered, and leaving them out left a strip of water
        const dm = minD(MAIN_PTS, p.x, p.z), [ha, hb] = hideLocal(p.x, p.z), underHide = Math.abs(ha) < HIDE.hx + 0.2 && Math.abs(hb) < HIDE.hz + 0.15;
        if (dm < 0.45 || (underHide && Math.abs(hb) < HIDE.hz - 0.15)) continue;
        BW.push(part(new THREE.BoxGeometry(1.2, 0.07, 0.24), i % 4 ? 0x8c6b4b : 0x7a5d40, { x: p.x, y: DECK - (dm < 0.85 || underHide ? 0.02 : 0), z: p.z, ry: ang + jit, n: 0.12, ns: 3 })); }
      for (let sp = 0.9; sp <= len - (endPosts ? 0.5 : 0.9); sp += 1.5) posts.push(sp);
      const sides = [-0.58, 0.58].map((o) => posts.map((sp) => sideAt(curve, sp / len, o)));
      sides.forEach((row) => row.forEach((q) => { const hgt = DECK + 0.55 - gY(q.x) + 0.3; BW.push(part(new THREE.CylinderGeometry(0.06, 0.07, hgt, 5), 0x5e4634, { x: q.x, y: DECK + 0.55 - hgt / 2, z: q.z })); }));
      sides.forEach((row) => { for (let k = 0; k < row.length - 1; k++) BW.push(span(row[k], row[k + 1])); });
      return { first: sides.map((r) => r[0]), last: sides.map((r) => r[r.length - 1]) };
    };
    // join a new boardwalk's end posts to the two posts it meets, whichever way round is shorter
    const corner = (ends, a, b) => { const [p, q] = ends; if (p.distanceTo(a) + q.distanceTo(b) <= p.distanceTo(b) + q.distanceTo(a)) { BW.push(span(p, a), span(q, b)); } else { BW.push(span(p, b), span(q, a)); } };
    const mainPost = (sp, side) => sideAt(pathCurve, sp / PATH_L0, 0.58 * side);
    const joinMain = (ends, J, x, z) => { const sd = sideOf(J.u, x, z); corner(ends, mainPost(sAt(J) - POST_GAP / 2, sd), mainPost(sAt(J) + POST_GAP / 2, sd)); };
    const spur = boardwalk(SPUR, true), loop = boardwalk(LOOP, false);
    joinMain(spur.first, JB, -4.4, -0.8); joinMain(loop.first, JL1, 4.4, 3.0); joinMain(loop.last, JL2, -6.9, 2.4);
    { const e = [hideAt(-0.58, HIDE.hz), hideAt(0.58, HIDE.hz)]; e.forEach((q) => q.setY(TOP)); corner(spur.last, e[0], e[1]); }
    // the hide: a small square platform with posts at its corners and rope rails on three sides, open to the branch
    { const m = new THREE.Matrix4().makeRotationY(HIDE.ry).setPosition(HIDE.x, 0, HIDE.z);
      for (let b = -HIDE.hz + 0.12; b < HIDE.hz; b += 0.3) BW.push(part(new THREE.BoxGeometry(HIDE.hx * 2, 0.07, 0.24), 0x8c6b4b, { z: b, y: DECK, m, n: 0.12, ns: 3 }));
      [-1, 1].forEach((sd) => BW.push(part(new THREE.BoxGeometry(0.14, 0.12, HIDE.hz * 2), 0x5e4634, { x: sd * (HIDE.hx - 0.15), y: DECK - 0.09, m })));
      const ring = [[-0.58, HIDE.hz], [-HIDE.hx, HIDE.hz], [-HIDE.hx, -HIDE.hz], [HIDE.hx, -HIDE.hz], [HIDE.hx, HIDE.hz], [0.58, HIDE.hz]].map(([a, b]) => hideAt(a, b).setY(TOP));
      ring.forEach((w) => { const hgt = DECK + 0.55 - gY(w.x) + 0.3; BW.push(part(new THREE.CylinderGeometry(0.065, 0.075, hgt, 5), 0x5e4634, { x: w.x, y: DECK + 0.55 - hgt / 2, z: w.z })); });
      for (let k = 0; k < ring.length - 1; k++) BW.push(span(ring[k], ring[k + 1])); }
    // the main boardwalk's rope rails as they are, sampled the same way, but open at the gaps, each piece ending at a post
    [-0.58, 0.58].forEach((o) => {
      const sd = Math.sign(o), gaps = RAIL_GAPS.filter((g) => g[2] === sd).map(([a, b]) => [a / PATH_L0, b / PATH_L0]);
      const us = [...new Set([...Array.from({ length: 81 }, (_, i) => i / 80), ...gaps.flat().map((u) => clamp(u, 0, 1))])].sort((a, b) => a - b);
      const at = (u) => { const p = pathCurve.getPointAt(u), tn = pathCurve.getTangentAt(u), ang = Math.atan2(tn.x, tn.z); return new THREE.Vector3(p.x + Math.cos(ang) * o, DECK + 0.5 - 0.06 * Math.abs(Math.sin(u * 60)), p.z - Math.sin(ang) * o); };
      let q = []; const flush = () => { if (q.length > 1) BW.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), q.length * 3, 0.018, 4), 0xc2a97c, {})); q = []; };
      for (let k = 0; k < us.length; k++) {
        const u = us[k], open = k < us.length - 1 && gaps.some(([a, b]) => (u + us[k + 1]) / 2 > a && (u + us[k + 1]) / 2 < b);
        q.push(at(u)); if (open) flush();
      }
      flush(); });
    bake(BW, world, { mat: worldMat });
  }
  // where you can stand: the boardwalks (keeping `pad` inside their rails), the hide, the lookout, the steps, and the
  // grass round the hut and out over the fields (#336: further out than first built)
  const bbox = (pts) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } return { x0, x1, z0, z1 }; };
  const LINES = [[PATH_PTS, bbox(PATH_PTS)], [SPUR_PTS, bbox(SPUR_PTS)], [LOOP_PTS, bbox(LOOP_PTS)]];
  const onLines = (x, z, lim) => LINES.some(([pts, b]) => x > b.x0 - lim && x < b.x1 + lim && z > b.z0 - lim && z < b.z1 + lim && nearLine(pts, x, z, lim));
  const MAIN_BOX = LINES[0][1];
  const nearMain = (x, z, lim) => x > MAIN_BOX.x0 - lim && x < MAIN_BOX.x1 + lim && z > MAIN_BOX.z0 - lim && z < MAIN_BOX.z1 + lim && nearLine(PATH_PTS, x, z, lim);
  function onHide(x, z, pad) { const [a, b] = hideLocal(x, z); return (Math.abs(a) <= HIDE.hx - pad && Math.abs(b) <= HIDE.hz - pad) || (Math.abs(a) <= RAIL - pad && b >= 0 && b <= HIDE.hz + 0.6); }
  function onStep(x, z, pad) {
    return STEPS.some(([sp, half, sd, at]) => { const { p, t } = at || (STEPS.find((q) => q[0] === sp && q[2] === sd)[3] = { p: pathCurve.getPointAt(sp / PATH_L0), t: pathCurve.getTangentAt(sp / PATH_L0) }), dx = x - p.x, dz = z - p.z;
      const along = dx * t.x + dz * t.z, across = (dx * t.z - dz * t.x) * sd; return Math.abs(along) <= half - pad * 0.2 && across >= 0 && across <= RAIL + pad + 0.5; });   // (the whole gap between the two posts: the Tidewarden stands at the end)
  }
  const GRASS = { x1: 26, z0: -10, z1: 9 };
  function onGrass(x, z, pad) {
    if (x > GRASS.x1 - pad || z < GRASS.z0 + pad || z > GRASS.z1 - pad) return false;
    if (x < 10.2 + pad && !(z < -2.4 && z > -5.6 && x >= 9.5 + pad)) return false;
    return !nearMain(x, z, RAIL + pad);   // never through the main boardwalk's rails
  }
  function onWalk(x, z, pad) {
    if (onLines(x, z, RAIL - pad)) return true;
    if (onHide(x, z, pad) || onStep(x, z, pad) || onGrass(x, z, pad)) return true;
    const dx = x - END.x, dz = z - END.z, across = dx * Math.cos(endAng) - dz * Math.sin(endAng), along = dx * Math.sin(endAng) + dz * Math.cos(endAng);
    if (along > LOOK.depth - pad) return false;
    // in through the gap in the rail where the boardwalk meets the deck, then anywhere on the deck
    return (Math.abs(across) <= RAIL - pad && along >= -0.6) || (Math.abs(across) <= LOOK.half - pad && along >= pad - 0.05);
  }
  // the ground under your feet: the planks, or the grass (and the bank down to the boat), a little lower past the slice
  const onPlanks = (x, z) => onLines(x, z, RAIL + 0.05) || onHide(x, z, -0.05) || onStep(x, z, 0.2) || onWalk(x, z, 0);
  const grassY = (x, z) => (x <= 9.7 ? gY(x) : gY(Math.min(x, X1)) + (x <= X1 && z >= Z0 && z <= FRONT ? 0.08 : 0.04));
  const walkGround = (x, z) => (onPlanks(x, z) && !onGrass(x, z, 0) ? DECK : grassY(x, z));
  // what the walker goes round, and what the camera keeps out of: the Tidewarden, the child, the lookout's lantern
  // post, the hut and its ladder, the rowing boat, and every tree's trunk and leaves (the leaves over the boardwalks sit
  // clear above a walker's head, #312)
  const SHAPES = [];
  SHAPES.push({ kind: 'c', body: true, get x() { return keeper.g.position.x; }, get z() { return keeper.g.position.z; }, r: 0.6,   /* her robe, basket and hat brim, so you never stand inside her (#338) */ y0: -20, y1: DECK + 2.2 });
  // (#338) a little more room still for the camera alone, so it never comes near enough to see into anyone
  SHAPES.push({ kind: 'c', get x() { return keeper.g.position.x; }, get z() { return keeper.g.position.z; }, r: 0.9, y0: -20, y1: DECK + 2.6, cam: true, person: true });
  if (child) SHAPES.push({ kind: 'c', x: child.g.position.x, z: child.g.position.z, r: 0.75, y0: -20, y1: gY(child.g.position.x) + 1.7, cam: true, person: true });
  if (child) SHAPES.push({ kind: 'c', body: true, x: child.g.position.x, z: child.g.position.z, r: 0.5, y0: -20, y1: gY(child.g.position.x) + 1.4 });
  { const lp = deckAt(LOOK.half, LOOK.depth); SHAPES.push({ kind: 'c', x: lp.x, z: lp.z, r: 0.1, y0: -20, y1: DECK + 1.8 }); }
  SHAPES.push({ kind: 'b', x: 14.2, z: -0.8, hx: 1.6, hz: 1.4, ry: -0.35, y0: -20, y1: 5.4 });
  SHAPES.push({ kind: 'b', x: 13.13, z: 0.67, hx: 0.33, hz: 0.42, ry: -0.35, y0: -20, y1: 2.5 });
  SHAPES.push({ kind: 'b', x: BOAT.x, z: BOAT.z, hx: 1.2, hz: 0.42, ry: BOAT.ry, y0: -20, y1: BOAT.y + 0.5 });
  landTrees.forEach(({ x, z, y, s: sc, big }) => {
    if (!big) { SHAPES.push({ kind: 'c', x, z, r: 0.62 * sc, y0: -20, y1: y + 0.8 * sc }); return; }
    SHAPES.push({ kind: 'c', x, z, r: 0.2 * sc, y0: -20, y1: y + 1.6 * sc });
    [[0, 2.0, 0, 1.0], [0.5, 1.7, 0.3, 0.75], [-0.45, 1.8, -0.25, 0.8]].forEach(([dx, dy, dz, r]) => SHAPES.push({ kind: 'c', x: x + dx * sc, z: z + dz * sc, r: r * sc, y0: y + (dy - r) * sc, y1: y + (dy + r) * sc, cam: true }));
  });
  [...trees, ...worldTrees].forEach((tr) => {
    SHAPES.push({ kind: 'c', x: tr.x, z: tr.z, r: 0.24 * tr.s, y0: -20, y1: tr.jb + tr.H });
    tr.leaves.forEach(([lx, ly, lz, r]) => SHAPES.push({ kind: 'c', x: lx, z: lz, r: r * 0.9, y0: ly - r * 0.8, y1: ly + r * 0.8, cam: true }));
  });
  // the visitor's own walker, as chosen on the intro card (#333)
  const walkerGroup = new THREE.Group(); walkerGroup.visible = false; scene.add(walkerGroup);
  let myLook = null, walkerBody = null;
  function dressWalker(w) {
    myLook = w; if (walkerBody) walkerGroup.remove(walkerBody);
    const wk = makeWalker(personOf(w), SCALE * K); walkerBody = wk.g; walkerBody.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.self = true; } });
    walkerGroup.add(walkerBody); walkerGroup.userData.gait = wk.gait; walkerGroup.userData.stride = wk.stride;
  }
  dressWalker(READY[0]);
  // (#465) life while walking about: tiny crabs, the mudskippers skipping off, the planks dipping, the birdwatcher
  const life = createGroveLife({ scene, world, shapes: SHAPES, gY, trees, bezAt, distToAny, heron, KF, BOAT, child, signAt: sign.position, skippers, mudCrabs,
    hideAt, DECK, F0, F1, Z0, FRONT, K, PERSON: SCALE * K, walking: () => walk.on, me: () => walkerGroup.position, camera, getKey, walkerBody: () => walkerBody, isClear: () => weather.clear });
  // (#471) the weather of the day, the whole town's: rain rings among the roots and out at sea, puddles on the grass by
  // the hut, a rainbow far out over the sea, mist lying low over the water between the trees (drawn bigger, like the grove)
  let tNow = 0;
  const weather = createWeather({ scene, camera, groundAt: (x, z) => walkGround(x, z), scale: K,
    puddles: [[12.6, -1.4, 0.42, 0.3], [15.4, 3.2, 0.36, -0.5], [19.2, -5.8, 0.4, 0.9], [22.4, 3.9, 0.34, 0.2]],
    rainbow: { x: -72, y: -4, z: -6, r: 32, ry: Math.PI / 2 },
    mistSpots: [[-8, 0, -6, 9], [-2, 0, -3, 9], [3, 0, -7, 8], [-6, 0, 4, 9], [1, 0, 5, 8], [-17, 0, 0, 12], [-21, 0, 11, 12], [-17, 0, -12, 12], [5, 0, 1, 6], [-28, 0, -3, 14]],
    onWater: (x, z) => x < 7.6 && gY(x) < -0.1 && !onPlanks(x, z),
    waterY: (x, z) => waveY(x, z, tNow) });
  window.__groveWeather = weather;
  // (#472) a curio, hidden somewhere different each visit, never marked: on the boardwalks, the lookout, the hide and the
  // grass round the hut, each spot measured clear of everything solid and reachable on foot
  // (#472) the spots: in the heron's hide, on the lookout, by the rails along the main boardwalk (twice) and the loop,
  // by the hut, on the bank, and out on the grass past the hut; every one reached by a path from where you arrive and
  // seen from where you can stand nearby
  const CURIO_SPOTS = [[-5, -3.6], [-11.6, 0], [-1.6, 0.6], [4.4, 2], [-4, 7.2], [10.6, -1], [10.6, 4], [16.7, -2.2]];
  const curio = createCurioSpot({ parent: world, groundAt: (x, z) => walkGround(x, z), spots: CURIO_SPOTS, mat: worldMat, scale: K });
  window.__groveCurio = curio;
  [sliceMesh.material, worldMat].forEach((m) => life.dipping(m));
  spot('birdwatcher', life.bird.g, new THREE.Vector3(0, 1.4, 0), 0.42, new THREE.Vector3(0, 0.65, 0));   // (#465) one line when tapped
  window.__groveLife = life; setTimeout(() => { window.__groveWalk = walk; window.__groveCam = camera; });
  const walk = createOpenWalk({ camera, controls, shapes: SHAPES, bounds: { x0: -12.9, x1: 26.4, z0: -10.4, z1: 9.4 }, groundAt: walkGround, walker: walkerGroup,
    eye: () => eyeOf(myLook) * K, speed: 2.2, radius: 0.28, cell: 0.15, scale: K, floor: onWalk, boom: 3.4, camPitch: 0.12, lifts: [0, 0.1] });
  // where the visitor is, for those who turn to look at them (through your own eyes, that's the camera)
  const me = () => (walk.on ? walkerGroup.position : camera.position);
  let lens = null;
  const lesson3d = () => [curtain, crestLine];   // the cut-away's water face and the wave line belong to the lesson
  function walkStart() {
    world.visible = true; worldMat.transparent = false; worldMat.opacity = 1; strips.forEach((st) => { st.mat.opacity = waterMat.opacity; });
    lesson3d().forEach((m) => { m.visible = false; }); ghostLine.visible = gapBand.visible = false;
    railsMesh.visible = false;   // the world's copy, with gaps for the new boardwalks, stands in
    scene.traverse((o) => { if (o.isSprite) o.visible = false; });
    scene.fog.near = 14; scene.fog.far = 62;
    keeper.g.position.copy(keeperAt(0.02));
    weather.start(weatherOfDay(), getKey());   // before the life, so the birdwatcher knows whether it has cleared
    life.start(() => walk.rebuild()); life.fade(false, 1);
    // you arrive a few steps along the boardwalk, turned towards the Tidewarden and her hut
    const p = pathCurve.getPointAt(0.2); walk.start(p.x, p.z, pathCurve.getTangentAt(0.2).multiplyScalar(-1));
    shade(true);
    frameView(true);
  }
  // fade: the whole world fades away while the view rises into the slice (beginning the lesson);
  // without it, everything goes back at once (leaving for town, under the mist)
  function walkStop(fade) {
    if (!walk.on) return;
    shade(false);
    walk.stop(); life.stop(); weather.stop(); sun.intensity = sunBase;
    lesson3d().forEach((m) => { m.visible = true; }); railsMesh.visible = true;
    scene.traverse((o) => { if (o.isSprite) o.visible = true; });
    scene.fog.near = 40; scene.fog.far = 90;
    const done = () => { world.visible = false; worldMat.transparent = false; worldMat.opacity = 1; worldMat.needsUpdate = true; life.fade(false, 1); };
    if (!fade || reduced) { done(); return; }
    // the lens widens or narrows smoothly with the rise, rather than jumping as it starts
    lens = { from: camera.fov, to: camera.fov, t: 0 };
    worldMat.transparent = true; worldMat.needsUpdate = true;
    tween(1.3, (e) => { worldMat.opacity = 1 - e; life.fade(true, 1 - e); weather.fade(1 - e); strips.forEach((st) => { st.mat.opacity = waterMat.opacity * (1 - e); }); }, done);
  }
  const _head = new THREE.Vector3();
  function walkUpdate(t, dt) {
    walk.update(dt);
  }

  // (#360) the sea's waves and colours are worked out by the graphics chip, not point by point in the code (that was the
  // heaviest thing in the mangroves on an iPad). It is waveY and ampAt over again: if you change those, change this too.
  const seaU = { uT: { value: 0 }, uCalm: { value: 1 }, uLog: { value: 0 }, uFoam: { value: 0.85 }, uShallow: { value: shallow }, uDeep: { value: deep }, uFoamC: { value: foamC } };
  function seaOnChip(mesh) {
    const geo = mesh.geometry, p = geo.attributes.position, d = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) d[i] = clamp((0 - gY(clamp(p.getX(i), X0, X1))) / 3, 0, 1);
    geo.setAttribute('seaDepth', new THREE.BufferAttribute(d, 1));
    const n = (v) => v.toFixed(4);
    mesh.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, seaU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float seaDepth; uniform float uT, uCalm, uLog, uFoam; uniform vec3 uShallow, uDeep, uFoamC;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        float seaA = position.x < ${n(F0)} ? ${n(A0)} : ${n(A0)} * exp(uLog * min(position.x - ${n(F0)}, ${n(F1 - F0)}) / ${n(F1 - F0)});
        float seaY = uCalm * seaA * sin(0.62 * position.x - 1.7 * uT + sin(position.z * 0.3) * 0.4) + 0.035 * sin(position.z * 1.3 + uT * 2.0 + position.x);
        transformed.y = seaY; vColor = mix(uShallow, uDeep, seaDepth);
        if (seaA > 0.05) vColor = mix(vColor, uFoamC, smoothstep(0.0, 1.0, (seaY - seaA * 0.55) / (seaA * 0.45)) * uFoam);`);
    };
    mesh.material.customProgramCacheKey = () => 'sea'; mesh.material.needsUpdate = true;
  }
  seaOnChip(water); strips.forEach((st) => seaOnChip(st.mesh));

  // set the scene up for the start of the visit
  function arrive(first) {
    camera.position.set(first.camera.position[0] + 6, first.camera.position[1] + 5, first.camera.position[2] + 6);
    controls.target.set(...first.camera.target); camera.lookAt(controls.target);
    keeper.g.position.copy(keeperAt(0.02));
  }

  // where things stand, for laying out new boardwalk (#334 step 2) and checking it
  const layout = { pathCurve, DECK, LOOK, END, ENDT, endAng, gY, F0, F1, FRONT, Z0, X0, X1, trees, crabs, heron, KF, BOAT, child, sign, world, skippers };
  return { scene, camera, controls, update, frameView, applyLook, flyTo, arrive, setShow, setControls, setCleared, tags: tagList, layout,
    // R19 (#252): the lesson never ends with the forest cleared; the last line plants it back
    onLine(L) { if (L.then === 'plant' && cleared) setCleared(false, true); }, isTagOn: (t) => t.on,
    viewTo, roamSpots, closeView, setRoam, pickables: () => [...Object.values(roamSpots).map((r) => r.hit), ...crabHits, ...(curio.now ? [curio.hit] : [])], surprise,
    // rewards earned on errands (stage 5): the child's crab sign
    hasSpot: (id) => crabHits.some((h) => h.userData.roam === id) || (id === 'curio:0' && !!curio.now),
    // (#472) the day's curio: hidden on arrival; picked up, it hops into your hands
    setCurio: (finds, found) => curio.set(finds, found),
    takeCurio: () => curio.take(walk.on && walk.mode === 'self' ? walkerGroup.position.clone().setY(walkerGroup.position.y + 0.57 * K) : camera.position.clone().setY(camera.position.y - 0.35 * K)),
    setReward(id, on, grow = false) { if (id === 'crab-sign') setSign(on, grow); },
    // open walking (#334): walk up to someone before talking; see yourself or see through your own eyes; your walker
    attend(id) {
      const sp = id && roamSpots[id];
      // (#348) the view turns to their face: the Tidewarden's (her model's head is 1.07 up, drawn 1.75 times bigger) and
      // the child's (0.7 up); the old aim, scaled with the model, was 1.4 above her head, so the view tipped up at the sky
      const FACE = { keeper: [0, 1.07, 0], child: [0, 0.7, 0.08], birdwatcher: [0, 1.08, 0.1] };
      life.talk(id);
      walk.talkTo(sp ? () => sp.follow.localToWorld(FACE[id] ? _head.set(...FACE[id]) : _head.copy(sp.off).multiplyScalar(0.82)) : null);
    },
    // only people are walked up to; an animal or the boat answers a tap from where you are
    approach(id, done) {
      if (id === 'curio:0') { if (!curio.now || !walk.on) { done(); return; } curio.g.getWorldPosition(_head); walk.approach(_head, done, 0.6 * K); return; }
      const sp = roamSpots[id]; if (!sp || !walk.on || (id !== 'keeper' && id !== 'child' && id !== 'birdwatcher')) { done(); return; } life.hold(id); sp.follow.getWorldPosition(_head); walk.approach(_head, done); },
    here: (id) => life.present(id),
    setView(m) { walk.setMode(m); frameView(true); }, get view() { return walk.mode; },
    dress(w) { dressWalker(w); }, get look() { return myLook; },
    // everything a tap can land on: the planks, the water, the trees, people (but never the walker)
    tapTargets() { const out = []; scene.traverseVisible((o) => { if (o.isMesh && !o.userData.self && o.material && (o.material.visible !== false || o.userData.roam) && !(o.material.transparent && o.material.opacity < 0.5 && !o.userData.roam)) out.push(o); }); return out; },   // (#348) never anything hidden, nor an invisible tap area that isn't someone's: the old boardwalk's swallowed taps on the crabs
    openWalk: true, glowNear: 4.2, tapSlack: 1.0, isPlaying: (id) => !!playing[id],
    planks, walkStart, walkStop, walkTo: (p) => walk.to(p), walkStep: (d) => walk.step(d), walkHold: (f, t) => walk.hold(f, t), walkSteer: (p) => walk.steer(p), walkLook: (a, b) => walk.look(a, b), walkTurn: (a, b) => walk.turn(a, b), walkFace: () => walk.face(),
    walkSpot: () => walk.xz, walkGround: (r) => walk.groundAlong(r), walkZoom: (d) => walk.zoomBy(d), walkClear: (r, d) => walk.clearAlong(r, d), walkPlace: (x, z, yaw) => walk.place(x, z, yaw), walkFree: (x, z) => walk.free(x, z), walkPath: (a, b, c, d) => walk.findPath(a, b, c, d),
    get walking() { return walk.on; }, get heading() { return walk.heading; } };
}
