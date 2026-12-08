// Up the hill: the Mill's lesson scene. The hill is seen from the side and cut open at the front like a
// cake (agreed sketch, November 2026, #142-#145): grass, topsoil, subsoil and stone in bands; a top pond on
// the flat summit beside the windmill and a bottom pond at the right-hand foot, joined by a tunnel with a
// wheel near the bottom. The furnace house and the sun-tile cottage are on the left slope, the watermill on
// the right. The Millwright walks a path along the front of the hill between the stops.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, mulberry32, lerp, clamp, smooth, ease, part, bake, glow, points, reduced, tween, mixHex, viewFrame, mistTex, vcMat, shadowArea } from '../../core/helpers.js';
import { makeMillwright, makePerson } from '../../core/characters.js';
import { createOpenWalk } from '../../core/openwalk.js';
import { READY, personOf, eyeOf, SCALE, makeWalker } from '../../core/walker.js';
import { createHillLife, HILL_LOOKS } from './hill-life.js';
import { createWeather, weatherOfDay } from '../../core/weather.js';
import { createCurioSpot } from '../../core/curios.js';

// the hill's people, made like the keepers (#266), in the looks the owner picked (#285); grown-up size beside the
// Millwright, as on the quay
const PH = 0.85;
export const MILL_LOOKS = {
  furnacekeeper: { top: 0x6f6a72, apron: 0x7a5a40, legs: 0x3b3a40, boots: 0x2f2a28, hat: 'cap', hatCol: 0x3b3a40, beard: 0x3b2f2a, hair: 0x3b2f2a },
  watermiller: { top: 0xe8c27a, apron: 0xf4f0e6, skirt: 0x5a6a62, stockings: 0xd9cbb8, boots: 0x5e4634, scarf: 0x9cc4b8, hairStyle: 'bun', hair: 0x6b4532, hold: 'sack' },
  miller: { top: 0x4f7699, apron: 0xf4f0e6, legs: 0x4a4e5a, hat: 'cap', hatCol: 0xefe7d8, beard: 0xb9b3aa, hair: 0xb9b3aa, hold: 'sack' },
  children: { child: true, height: 0.66, top: 0xc46f63, legs: 0x5a6a62, hairStyle: 'plait', hair: 0x6b4532, hold: 'hoop' },
  child2: { child: true, height: 0.62, top: 0x7f6c9e, stripes: 0xefe3cf, legs: 0x5a4636, hat: 'beanie', hatCol: 0xc46f63, hair: 0x2a1f1a, skin: 0xc98f6c }   // the warm brown of sketch A's second child (#287)
};
// the four who can be talked to, for their portraits (the furnace-keeper's portrait shows him with his shovel)
export const MILL_TALKERS = { furnacekeeper: { ...MILL_LOOKS.furnacekeeper, hold: 'shovel' }, watermiller: MILL_LOOKS.watermiller, miller: MILL_LOOKS.miller, children: MILL_LOOKS.children, washer: HILL_LOOKS.washer,
  beekeeper: HILL_LOOKS.beekeeper, hedgemender: HILL_LOOKS.hedgemender };   // (#483)
import { STONE, WOOD, DARKWOOD, PLANK, ROPE, windmill as buildWindmill, watermill as buildWatermill, sunCottage, furnaceHouse, fuelHeap, tree, ribbon } from './parts.js';

// the hill's profile along x: a flat summit, a long slope on the left and a steeper one on the right
const SUM0 = -1.7, SUM1 = 3.5, LF = 6.5, RF = 4.6, FOOT = 0.4, PEAK = 3.4;
const X0 = -12, X1 = 11.6, FRONT = 2.2, BACK = -2.2, BOTTOM = -6;
const TOPP = [-1.5, 1.1, 2.4], BOTP = [8.2, 10.4, -0.5];          // the ponds: x from, x to, floor
const LANE = 1.4, DECK = PEAK + 0.05;                               // the path along the front, and the footbridge over the top pond
const LAMP_XS = [-6.6, -2.9, 4.4, 7.4];                              // the lamps along the path, at its front edge (z 2.0)
const base = (x) => {
  const d = x < SUM0 ? (SUM0 - x) / LF : x > SUM1 ? (x - SUM1) / RF : 0;
  return FOOT + (PEAK - FOOT) * (d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0);
};
const inPond = (x, p) => x > p[0] && x < p[1];
const ytop = (x) => inPond(x, TOPP) ? TOPP[2] : inPond(x, BOTP) ? BOTP[2] : base(x);
const walkY = (x) => inPond(x, [TOPP[0] - 0.05, TOPP[1] + 0.05]) ? DECK : base(x);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// the land in front of and behind the slice: the hill's own height near the cut, rounding off with distance
const fallOff = (d) => (d < 2.6 ? 1 : d > 11 ? 0.1 : 1 - smooth((d - 2.6) / 8.4) * 0.9);
const frontY = (x, z) => FOOT + (base(Math.min(x, X1)) - FOOT) * fallOff(z - FRONT);
const backY = (x, z) => FOOT + (base(Math.min(x, X1)) - FOOT) * fallOff(BACK - z);
// where anyone may walk: the hillside, the cottage garden and the fields round it, inside the hedges
const WB = { x0: X0 + 0.15, x1: 13.6, z0: -8.6, z1: 8.6 };
const HEDGE_X1 = 13.95, HEDGE_Z0 = -8.95, HEDGE_Z1 = 8.95, GATE_Z = 3.4;
// a few more trees on the back slope, near enough to walk round
const BACK_TREES = [[-8.6, -4.2, 1.0], [-1.2, -5.2, 1.2], [5.6, -4.0, 1.1], [9.8, -6.6, 1.0], [-5.4, -7.6, 1.1]];
// the ground anyone walks on: the footbridge over the top pond, the hill's top, and the land in front and behind
// (#351) the footbridge counts out to its planks' ends (they reach 0.15 past the pond, and a boot a little further), so
// stepping onto it your boots are on the planks, not sunk to the grass under them
// (#361) where the track bends at the foot of the hill it lies a little above the sloping ground, so your boots stand on it
const bend = [];
// (#363) measured along the track between its points, so the height is a smooth slope (it went in little steps, which shook
// the camera all the way down), easing back to the ground at the track's edges and where the bend begins and ends
const onBend = (x, z) => {
  if (x < 4.4 || x > 9.6 || z < 0.6 || z > 3.8) return 0;
  let best = 1e9, lift = 0;
  for (let i = 1; i < bend.length; i++) {
    const a = bend[i - 1], b = bend[i], vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1, k = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / L2));
    const d = (a.x + vx * k - x) ** 2 + (a.z + vz * k - z) ** 2; if (d < best) { best = d; lift = a.y + (b.y - a.y) * k; }
  }
  const e = Math.max(0, Math.min(1, (0.5 - Math.sqrt(best)) / 0.15)), m = Math.max(0, Math.min(1, (x - 5.0) / 0.8)) * Math.max(0, Math.min(1, (9.4 - x) / 0.8));
  return Math.max(0, lift - plainGround(x, z)) * e * m;
};
const walkGround = (x, z) => plainGround(x, z) + onBend(x, z);
const plainGround = (x, z) => (inPond(x, [TOPP[0] - 0.27, TOPP[1] + 0.27]) && Math.abs(z - LANE) < 0.47 ? DECK : z > FRONT ? frontY(x, z) : z < BACK ? backY(x, z) : base(x));

export function createHill({ renderer, host, getMode, mkTag, lesson, icons = {}, getKey: lightKey = () => 'morning', say = () => {} }) {
  const C = lesson.controls, Lw = lesson.labels;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd3e6df, 45, 130);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x6b8f7a, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun);
  const shade = shadowArea(sun, scene, { x0: -12, x1: 14, y0: 0, y1: 6, z0: -9, z1: 9 });   // (#362)
  // soft moonlight from the visitor's side keeps the cut-away easy to see at night (as in the grove)
  const fill = new THREE.DirectionalLight(0xb9c9ec, 0); fill.position.set(-2, 9, 30); scene.add(fill);

  const rng = mulberry32(53), R = (a, b) => a + rng() * (b - a);
  const P = [];

  // ---------- the slice: the hill's profile, pushed back the depth of the slice ----------
  const xs = []; for (let x = X0; x <= X1 + 1e-6; x += 0.25) xs.push(+x.toFixed(2));
  [TOPP[0], TOPP[1], BOTP[0], BOTP[1], X1].forEach((e) => xs.push(e));   // X1 too: without it the hill's right end slanted, a seam you could see once you walked there (#332)
  const uniq = [...new Set(xs)].sort((a, b) => a - b);
  const sh = new THREE.Shape(); sh.moveTo(X0, BOTTOM);
  uniq.forEach((x) => {
    if (x === TOPP[0] || x === BOTP[0]) { sh.lineTo(x, base(x)); sh.lineTo(x, x === TOPP[0] ? TOPP[2] : BOTP[2]); }
    else if (x === TOPP[1] || x === BOTP[1]) { sh.lineTo(x, x === TOPP[1] ? TOPP[2] : BOTP[2]); sh.lineTo(x, base(x)); }
    else sh.lineTo(x, ytop(x));
  });
  sh.lineTo(X1, BOTTOM); sh.lineTo(X0, BOTTOM);
  const hg = new THREE.ExtrudeGeometry(sh, { depth: FRONT - BACK, bevelEnabled: false, curveSegments: 1 }); hg.translate(0, 0, BACK);
  P.push(part(hg, (cx, cy) => { const d = ytop(cx) - cy; return d < 0.14 ? 0x8fbb6c : d < 0.75 ? 0x7d5f45 : d < 1.9 ? 0x9c8468 : 0x8f8273; }, { n: 0.12, ns: 1.6 }));
  // the cut face: grass, topsoil, subsoil and stone in bands that follow the ground
  const BANDS = [[0.12, 0x8fbb6c], [0.6, 0x7d5f45], [1.25, 0x9c8468], [99, 0x8f8273]];
  // (#299, #300: each strip stops exactly at a pond's edge, so none pokes past it into the earth wall under the
  // walking world's grass, where the two flickered against each other)
  const EDGES = [TOPP[0], TOPP[1], BOTP[0], BOTP[1]];
  for (let x = X0; x < X1 - 1e-6; x += 0.25) {
    const cuts = [x - 0.005, ...EDGES.filter((e) => e > x - 0.005 && e < x + 0.255), x + 0.255];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], xc = (a + b) / 2, top = ytop(xc); let y0 = top;
      if (b - a < 1e-4) continue;
      for (const [th, col] of BANDS) { const y1 = Math.max(BOTTOM, top - th); if (y1 >= y0) continue; P.push(part(new THREE.BoxGeometry(b - a, y0 - y1, 0.02), col, { x: xc, y: (y0 + y1) / 2, z: FRONT + 0.01, n: 0.1, ns: 2 })); y0 = y1; }
    }
  }
  // a few stones in the deep band, so it reads as rock
  for (let i = 0; i < 26; i++) { const x = R(X0 + 0.4, X1 - 0.4), y = R(BOTTOM + 0.3, ytop(x) - 1.6); if (y > ytop(x) - 1.5) continue; P.push(part(new THREE.DodecahedronGeometry(R(0.1, 0.2), 0), [0x9a8f7e, 0x7e7468, 0xa79d8a][i % 3], { x, y, z: FRONT + 0.03, sz: 0.3, n: 0.1 })); }
  // the ponds' back walls, so the water sits in a basin
  [TOPP, BOTP].forEach((p) => { const h = Math.max(base(p[0]), base(p[1])); P.push(part(new THREE.BoxGeometry(p[1] - p[0], h - p[2], 0.6), (cx, cy) => (cy > h - 0.02 ? 0x8fbb6c : 0x7d5f45), { x: (p[0] + p[1]) / 2, y: (h + p[2]) / 2, z: BACK + 0.3, n: 0.1 })); });   // a grass top, seen once you can walk round
  // the tunnel and the wheel's chamber, drawn on the cut face
  const TA = new THREE.Vector2(0.6, 2.25), TB = new THREE.Vector2(7.2, -0.15), TC = new THREE.Vector2(8.25, -0.15);
  const seg = (a, b, w, z, col) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); return part(new THREE.BoxGeometry(L + w * 0.6, w, 0.05), col, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z, rz: Math.atan2(dy, dx), n: 0.05 }); };
  P.push(seg(TA, TB, 0.36, FRONT + 0.03, 0x6a5848), seg(TB, TC, 0.36, FRONT + 0.03, 0x6a5848), seg(TA, TB, 0.26, FRONT + 0.04, 0x4a3d33), seg(TB, TC, 0.26, FRONT + 0.04, 0x4a3d33));
  P.push(part(new THREE.CircleGeometry(0.66, 16), 0x4a3d33, { x: TB.x, y: TB.y, z: FRONT + 0.05 }));
  // the footbridge over the top pond, where the path crosses it
  for (let x = TOPP[0] - 0.15, i = 0; x <= TOPP[1] + 0.15; x += 0.22, i++) P.push(part(new THREE.BoxGeometry(0.2, 0.06, 0.85), [PLANK, 0xa98762, 0x9f7e5a][i % 3], { x, y: DECK - 0.03, z: LANE, ry: (i % 2 ? 0.02 : -0.02), n: 0.1 }));
  [[TOPP[0] + 0.05, LANE - 0.45], [TOPP[0] + 0.05, LANE + 0.45], [TOPP[1] - 0.05, LANE - 0.45], [TOPP[1] - 0.05, LANE + 0.45], [(TOPP[0] + TOPP[1]) / 2, LANE - 0.45], [(TOPP[0] + TOPP[1]) / 2, LANE + 0.45]]
    .forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.2, 5), DARKWOOD, { x, y: DECK - 0.55, z })));

  // ---------- the far end on the left: a stone edge and the sea, where the fuel barge moors ----------
  P.push(part(new THREE.BoxGeometry(0.3, FOOT - BOTTOM + 0.05, FRONT - BACK), STONE, { x: X0 - 0.15, y: (FOOT + BOTTOM) / 2, n: 0.12 }));
  for (let r = 0; r < 5; r++) P.push(part(new THREE.BoxGeometry(0.02, 0.5, 0.8), [0xaaa393, 0xc4bdad, 0xb2ab9b][r % 3], { x: X0 - 0.31, y: -0.1 - r * 0.6, z: -1.4 + (r % 2) * 1.4, n: 0.1 }));
  P.push(part(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 7), 0x4c5a55, { x: X0 + 0.25, y: FOOT + 0.12, z: -0.6 }));
  P.push(part(new THREE.TorusGeometry(0.1, 0.03, 4, 10), ROPE, { x: X0 + 0.25, y: FOOT + 0.04, z: -0.6, rx: Math.PI / 2 }));
  P.push(part(new THREE.BoxGeometry(18, -2.7 - BOTTOM, FRONT - BACK), (cx, cy) => cy > -3.3 ? 0xd9c39a : 0x9c8468, { x: X0 - 9.3, y: (BOTTOM - 2.7) / 2, n: 0.12 }));

  // ---------- the buildings, behind the path ----------
  const furnace = furnaceHouse(scene, { x: -9.6, y: FOOT, z: -0.5 });
  fuelHeap(P, -10.95, FOOT, 0.45, 1.05, 5);
  const tileMat = new THREE.MeshStandardMaterial({ color: 0x46698a, roughness: 0.3, metalness: 0.35, flatShading: true, emissive: 0xfff2c8, emissiveIntensity: 0 });
  // a little bigger than in town, with a door a person could use: seen at eye level, the town's cottage was child-sized (#288)
  const cottage = sunCottage(scene, tileMat, { x: -4.6, y: base(-4.6), z: -0.75, s: 1.3, footing: 1.1, door: 'tall' });
  const glints = points(6, 0xfff6d8, 0.22, { add: true, opacity: 0 }); scene.add(glints.p);
  const glintSeed = Array.from({ length: 6 }, (_, i) => [-0.65 + (i % 3) * 0.6 + R(-0.1, 0.1), (i < 3 ? -0.05 : 0.2), R(0, 6.28)]);
  const WMX = 2.6, WMZ = -0.4, WMS = 1.15;
  const MT = 1.3;     // the tower is 1.3 times as tall as in town, so it stands tall beside people at eye level (#288)
  const mill = buildWindmill(scene, { x: WMX, y: base(WMX) - 0.05, z: WMZ, s: WMS, tall: MT });
  mill.sails.scale.setScalar(0.76);      // the sail tips pass above the door rather than across it (#182)
  const WATX = 5.6, WATZ = -0.45;
  const water = buildWatermill(scene, { x: WATX, y: base(WATX) - 0.05, z: WATZ, ry: Math.PI / 2, s: 0.95, footing: 1.4 });
  const SPRING = V3(4.15, base(4.15), 0.35);
  // trees at the back of the slice, and land behind it with more trees, so the scene never ends in empty space
  [[-7.75, -1.6, 1.1], [-2.6, -1.7, 0.9], [4.3, -1.7, 1.0], [11.0, -1.5, 1.0], [-6.2, -1.75, 0.8]].forEach(([x, z, s], k) => tree(P, x, base(x) - 0.05, z, s, k));
  P.push(part(new THREE.BoxGeometry(150, 3.6, 110), (cx, cy) => cy > 0.3 ? 0x8fbb6c : 0x8f7a62, { x: X0 + 75, y: FOOT - 1.82, z: BACK - 55.05, n: 0.1, ns: 0.2 }));
  // the trees behind stand on the hill's back slope, which carries on behind the slice
  [[-9, -6], [-4, -9], [1, -7], [6, -10], [12, -6], [17, -11], [-1, -15], [9, -16], [22, -8]].forEach(([x, z], k) => tree(P, x, backY(x, z), z, 1.4, k));

  // ---------- grass tufts and flowers on top, kept off the ponds, the stream and the buildings ----------
  const CLEAR = [[-9.6, -0.5, 1.2], [-10.95, 0.45, 0.75], [-4.6, -0.75, 1.15], [WMX, WMZ, 1.15], [WATX, WATZ, 0.85], [SPRING.x, SPRING.z, 0.5]];
  for (let i = 0; i < 520; i++) {
    const x = R(X0 + 0.1, X1 - 0.1), z = R(BACK + 0.1, FRONT - 0.08);
    if (inPond(x, [TOPP[0] - 0.12, TOPP[1] + 0.12]) || inPond(x, [BOTP[0] - 0.12, BOTP[1] + 0.12])) continue;
    if (x > SPRING.x - 0.1 && x < BOTP[0] && Math.abs(z - SPRING.z) < 0.35) continue;
    if (CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
    if (Math.abs(z - LANE) < 0.45) continue;      // the path stays clear (#286: walking it, tufts poked through the track)
    P.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55, 0x88b766][i % 4], { x, y: base(x) + 0.07, z }));
    if (i % 9 === 0) P.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i % 4], { x: x + 0.1, y: base(x) + 0.12, z }));
  }

  // ---------- lamps along the path, at its front edge ----------
  // each lamp has its own glass, so stop 3's job can light them one at a time; a soft halo shows a lamp lit by a job
  // even in daylight (#298)
  const lamps = [], lampHeads = [], lampHalos = [], eveV = [0, 0, 0, 0];
  LAMP_XS.forEach((x) => {
    const y = base(x), z = 2.0;
    P.push(part(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 0x4c5a55, { x, y: y + 0.6, z }), part(new THREE.ConeGeometry(0.13, 0.12, 6), 0x4c5a55, { x, y: y + 1.32, z }));
    const hm = new THREE.MeshBasicMaterial({ color: 0xffd27a }); lampHeads.push(hm);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), hm); h.position.set(x, y + 1.2, z); scene.add(h);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(x, y + 1.2, z + 0.05); halo.scale.setScalar(1.1); scene.add(halo); lampHalos.push(halo);
    const l = new THREE.PointLight(0xffc56b, 0, 5, 2); l.position.set(x, y + 1.1, z + 0.1); scene.add(l); lamps.push(l);
  });
  bake(P, scene);

  // ---------- water: the stream, the ponds, the tunnel's flow and the sea ----------
  const waterMats = [];
  const wmat = (o = {}) => { const m = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true, ...o }); waterMats.push(m); return m; };
  // the stream rises in a little spring pond beside the windmill and runs down the right slope to the bottom pond
  // (#365: its last steps reach the pond's edge exactly and tip over into the pond's water; it used to stop a sliver short)
  const sPts = []; for (let x = SPRING.x; x < BOTP[0] - 0.1; x += 0.2) sPts.push(V3(x, base(x), SPRING.z + Math.sin(x * 1.3) * 0.08));
  [[0, 0], [0.04, -0.005], [0.09, -0.05], [0.12, -0.14]].forEach(([dx, dy]) => sPts.push(V3(BOTP[0] + dx, base(BOTP[0]) + dy, SPRING.z + Math.sin(BOTP[0] * 1.3) * 0.08)));
  scene.add(new THREE.Mesh(ribbon(sPts, 0.42, 0.04), wmat()));
  { const sp = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2), wmat()); sp.position.set(SPRING.x, SPRING.y + 0.05, SPRING.z); scene.add(sp);
    const S = []; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.4) continue; S.push(part(new THREE.DodecahedronGeometry(0.08, 0), [0x9a9a92, 0xa9a69c][k % 2], { x: SPRING.x + Math.cos(a) * 0.38, y: SPRING.y + 0.05, z: SPRING.z + Math.sin(a) * 0.38, sy: 0.7 })); }
    bake(S, scene); }
  const streamFlecks = points(18, 0xe8f6f2, 0.06, { opacity: 0.8 }); scene.add(streamFlecks.p);
  // the ponds: see-through blocks whose height follows the level of water in the top pond
  const pondMat = wmat({ transparent: true, opacity: 0.66, depthWrite: false });
  const pond = (p, depth) => { const g = new THREE.BoxGeometry(p[1] - p[0] - 0.02, 1, FRONT - BACK - 0.62); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, pondMat); m.position.set((p[0] + p[1]) / 2, p[2] + 0.005, (FRONT + BACK + 0.6) / 2); m.userData.depth = depth; scene.add(m); return m; };
  const topW = pond(TOPP, 0.92), botW = pond(BOTP, 0.84);
  // the ponds' surfaces move (#289: they read as flat slabs): a gentle ripple across each, a slow drift of glints on top,
  // and the surface always sits on the water, whatever its level
  const rippleMat = wmat({ transparent: true, opacity: 0.55, depthWrite: false });
  const ripples = [[TOPP, topW], [BOTP, botW]].map(([p, box]) => {
    const g = new THREE.PlaneGeometry(p[1] - p[0] - 0.04, FRONT - BACK - 0.66, 18, 14).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, rippleMat); m.position.set((p[0] + p[1]) / 2, 0, (FRONT + BACK + 0.6) / 2); scene.add(m);
    const glintP = points(10, 0xf2fbf8, 0.07, { opacity: 0.85 }); scene.add(glintP.p);
    return { m, box, base: g.attributes.position.array.slice(), glint: glintP, seed: Array.from({ length: 10 }, () => [R(p[0] + 0.2, p[1] - 0.2), R(BACK + 0.8, FRONT - 0.2), R(0, 6.28)]) };
  });
  const flowMat = new THREE.MeshLambertMaterial({ color: 0x7cc4c8, transparent: true, opacity: 0, depthWrite: false });
  [[TA, TB], [TB, TC]].forEach(([a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.02), flowMat); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, FRONT + 0.065); m.rotation.z = Math.atan2(dy, dx); scene.add(m); });
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xd8f0ee, transparent: true, opacity: 0 });
  const drops = Array.from({ length: 16 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), dropMat); scene.add(d); return d; });
  const L1 = TA.distanceTo(TB), L2 = TB.distanceTo(TC);
  const tunnelAt = (u) => { const s = u * (L1 + L2); return s < L1 ? TA.clone().lerp(TB, s / L1) : TB.clone().lerp(TC, (s - L1) / L2); };
  // the wheel in its chamber, turning one way as the water runs down, and backwards as a pump
  const wheel = new THREE.Group(); wheel.position.set(TB.x, TB.y, FRONT + 0.1); scene.add(wheel);
  { const W = [part(new THREE.TorusGeometry(0.5, 0.045, 5, 16), WOOD, {}), part(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 8), DARKWOOD, { rx: Math.PI / 2 })];
    for (let k = 0; k < 8; k++) W.push(part(new THREE.BoxGeometry(0.035, 0.98, 0.03), WOOD, { rz: k * Math.PI / 8 }), part(new THREE.BoxGeometry(0.17, 0.06, 0.05), PLANK, { x: Math.cos(k * Math.PI / 4) * 0.5, y: Math.sin(k * Math.PI / 4) * 0.5, rz: k * Math.PI / 4 }));
    bake(W, wheel); }
  // the sea beyond the stone edge, cut open at the front like the hill
  const seaMat = wmat();
  const seaGeo = new THREE.PlaneGeometry(150, 150, 40, 40).rotateX(-Math.PI / 2); const seaBase = seaGeo.attributes.position.array.slice();
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(X0 - 75.3, 0, FRONT - 75); sea.receiveShadow = true; scene.add(sea);
  const seaCut = new THREE.Mesh(new THREE.BoxGeometry(18, 2.6, 0.04), wmat({ transparent: true, opacity: 0.6, depthWrite: false })); seaCut.position.set(X0 - 9.3, -1.42, FRONT); scene.add(seaCut);
  const seaAt = (x, z, t) => Math.sin(x * 0.5 + t * 0.9) * 0.06 + Math.sin(z * 0.6 + t * 1.2) * 0.05;

  // ---------- the fuel barge, moored by the stone edge (idle once the furnace goes cold) ----------
  const barge = new THREE.Group(); barge.position.set(X0 - 1.05, 0, -0.2); scene.add(barge);
  { const B = [part(new THREE.BoxGeometry(1.1, 0.42, 2.7), 0x5e4a3a, { y: 0.0, n: 0.1 }), part(new THREE.BoxGeometry(1.16, 0.06, 2.76), 0x4c3b2e, { y: 0.23 }), part(new THREE.BoxGeometry(0.95, 0.04, 2.5), PLANK, { y: 0.2 })];
    fuelHeap(B, 0, 0.22, 0.35, 0.8, 11);
    B.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 5), DARKWOOD, { y: 0.85, z: -0.9 }));
    bake(B, barge); }
  const bargeRope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 3), new THREE.MeshLambertMaterial({ color: ROPE })); scene.add(bargeRope);
  const BOLLARD = V3(X0 + 0.25, FOOT + 0.2, -0.6);

  // ---------- the furnace's smoke, the warming shimmer it leaves, and the cottage chimney ----------
  const smokes = [];
  const smokeFrom = (pos, n, size, rise, amt, col, drift = 0.6, sway = 0.25) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: col, transparent: true, opacity: 0, depthWrite: false })); scene.add(s); smokes.push({ s, base: pos.clone(), p: i / n, size, rise, amt, col, drift, sway }); } };
  const furnaceSmoke = { k: 1 }, cottageSmoke = { k: 0.6 };
  smokeFrom(furnace.chimney, 12, 1.3, 3.6, furnaceSmoke, 0x7a746f);
  smokeFrom(cottage.chimney, 5, 0.45, 1.6, cottageSmoke, 0xe9e6dc);
  // the warming gas: a faint warm shimmer gathering high above, direction only
  const haze = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xf2b27e, transparent: true, opacity: 0, depthWrite: false })); s.position.set(-10.6 + i * 0.75, 7.6 + Math.sin(i * 1.7) * 0.35, -0.9 + Math.cos(i * 2.3) * 0.4); s.scale.setScalar(2.2); scene.add(s); return s; });

  // ---------- life on the hill ----------
  const watermiller = makePerson(MILL_LOOKS.watermiller, PH).g; watermiller.position.set(WATX + 0.95, base(WATX + 0.95), -0.75); watermiller.rotation.y = 0.9; scene.add(watermiller);
  // the miller (#283), new on the hill: beside the windmill with a sack of flour, between its door and the spring,
  // a step back from the path (#286: closer, he blocked the way). He stands 0.6 from the spring, 0.95 from the
  // Millwright's spot in stop 6 (3.6 on the path), 1.2 from the furnace-keeper's at the windmill's door and 1.3 from the
  // tower's middle; the sails' tips pass far above him.
  const miller = makePerson(MILL_LOOKS.miller, PH).g; miller.position.set(3.55, base(3.55), 0.45); miller.rotation.y = 0.3; scene.add(miller);
  // the children (#283), on the grass below the cottage: one with a hoop, one beside her. They stand behind the path,
  // 0.75 back from it, 0.75 clear of the (now bigger) cottage's corner at x -5.75, 1.35 from the lamp (x -6.6, z 2.0)
  // and 1.8 from the tree (x -6.2, z -1.75).
  const kidA = makePerson(MILL_LOOKS.children, PH).g; kidA.position.set(-6.3, base(-6.3), 0.65); kidA.rotation.y = 0.9; scene.add(kidA);
  const kidB = makePerson(MILL_LOOKS.child2, PH).g; kidB.position.set(-6.5, base(-6.5), 0.05); kidB.rotation.y = 0.2; scene.add(kidB);
  const birdMat = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 });
  const birds = [0, 1, 2].map((k) => { const g = new THREE.Group(); const w = [-1, 1].map((sd) => { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.11), birdMat); b.position.x = sd * 0.18; p.add(b); g.add(p); return p; }); g.userData = { w, k }; scene.add(g); return g; });
  const flyers = [[-4.2, 2.05, 0xf5d36b], [5.2, 2.05, 0xe8a7b4], [-0.6, 2.0, 0xb7a3d6]].map(([x, z, col], k) => {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide });
    const w = [-1, 1].map((sd) => { const p = new THREE.Group(); const c = new THREE.Mesh(new THREE.CircleGeometry(0.06, 5), m); c.position.x = sd * 0.06; c.rotation.x = -Math.PI / 2; p.add(c); g.add(p); return p; });
    g.userData = { w, x, z, k }; scene.add(g); return g;
  });

  // ---------- the furnace-keeper, who walks up the hill in the last stop and learns to tend the sails ----------
  // While the furnace burns (stops 1 to 5) he shovels fuel from the heap into the furnace door, and the fire
  // flares with each shovelful. In stop 6 the furnace is cold: he leans his shovel on its wall, walks up the hill
  // and lets the windmill's sails go, and the sails start to turn (#180).
  // made like the keepers now (#285); his shovel is its own piece, so he can lean it on the furnace wall in stop 6
  const worker = makePerson(MILL_LOOKS.furnacekeeper, PH).g; worker.rotation.order = 'YXZ'; scene.add(worker);
  const shovel = new THREE.Group(); worker.add(shovel); shovel.position.set(0.25, 0.5, 0.14);
  bake([part(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 5), WOOD, { y: 0.1, rx: 0.5 }), part(new THREE.BoxGeometry(0.16, 0.03, 0.2), 0x6f777c, { y: -0.27, z: 0.24, rx: 0.5 })], shovel);
  // when he sets off, his shovel stands on its blade with its handle leaning on the furnace wall, to the right of the
  // door (clear of the door, the window and the coal heap) (#196)
  const restShovel = new THREE.Group(); restShovel.position.set(-9.0, FOOT, 0.46); restShovel.rotation.x = -0.27; restShovel.visible = false; scene.add(restShovel);
  bake([part(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), 0xc9a06a, { y: 0.27 + 0.475 }), part(new THREE.BoxGeometry(0.22, 0.28, 0.04), 0x8a9298, { y: 0.14 }),
    part(new THREE.BoxGeometry(0.16, 0.05, 0.05), 0xc9a06a, { y: 1.24 })], restShovel);
  const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), new THREE.MeshLambertMaterial({ color: 0x2f2d2c, flatShading: true })); lump.visible = false; scene.add(lump);
  const HEAP = V3(-10.95, FOOT, 0.45);
  const W_HOME = V3(-10.1, FOOT, 0.95);                                          // between the heap and the furnace door
  const FACE_HEAP = Math.atan2(HEAP.x - W_HOME.x, HEAP.z - W_HOME.z), FACE_DOOR = Math.atan2(furnace.door.x - W_HOME.x, furnace.door.z - W_HOME.z);
  const W_END = V3(WMX - 0.1, base(WMX - 0.1), 0.95);                           // at the windmill's door
  // the route: onto the path in front of the furnace (0.55 clear of its door frame), along the front of the hill
  // and over the footbridge, then a step to the windmill's door (0.55 in front of the sails' sweep, 0.16 clear of its base)
  const W_ROUTE = [W_HOME, V3(-9.4, FOOT, LANE), V3(WMX - 0.65, 0, LANE), W_END];
  const wLen = W_ROUTE.slice(1).map((p, i) => Math.hypot(p.x - W_ROUTE[i].x, p.z - W_ROUTE[i].z)), wTotal = wLen.reduce((a, b) => a + b, 0);
  const workerAt = (u) => { let d = clamp(u, 0, 1) * wTotal, i = 0; while (i < wLen.length - 1 && d > wLen[i]) { d -= wLen[i]; i++; } const p = W_ROUTE[i].clone().lerp(W_ROUTE[i + 1], Math.min(1, d / wLen[i])); p.y = walkY(p.x); return p; };

  // ---------- the Millwright walks the path ----------
  const keeper = makeMillwright(1); keeper.marker.visible = false; scene.add(keeper.g);
  const keeperAt = (x) => V3(x, walkY(x), LANE);
  const keeperSparks = points(24, 0xffe3a0, 0.07, { add: true }); keeper.g.add(keeperSparks.p);
  const kSeed = Array.from({ length: 24 }, () => [R(0, 6.28), R(0.3, 0.8), R(0.1, 1.6), R(0.4, 1.2)]);
  let keeperWalk = null;     // the way she is walking, while she walks

  // ---------- labels in the world (words from the lesson file) ----------
  const furnaceTop = V3(-9.6, FOOT + 2.0, -0.5);
  const tags = {
    kiln: { el: mkTag(Lw.kiln, 'call'), pos: furnaceTop.clone(), anchor: 'call' },
    fuel: { el: mkTag(Lw.fuel, 'call'), pos: V3(-10.95, FOOT + 0.7, 0.45), anchor: 'call' },
    smoke: { el: mkTag(Lw.smoke, 'call'), pos: furnace.chimney.clone().add(V3(0.5, 1.9, 0)), anchor: 'call' },
    warming: { el: mkTag(Lw.warming, 'call'), pos: V3(-7.6, 8.1, -0.9), anchor: 'call' },
    windmill: { el: mkTag(Lw.windmill, 'call'), pos: V3(WMX - 0.3, base(WMX) + 2.4 * MT, WMZ + 0.75), anchor: 'call' },
    watermill: { el: mkTag(Lw.watermill, 'call'), pos: V3(WATX, base(WATX) + 1.6, WATZ), anchor: 'call' },
    tiles: { el: mkTag(Lw.tiles, 'call'), pos: cottage.roof.clone(), anchor: 'call' },
    stillSails: { el: mkTag(Lw.stillSails, 'call'), pos: V3(WMX, base(WMX) + 2.55 * WMS * MT + 1.2, WMZ + 0.8), anchor: 'call' },
    darkTiles: { el: mkTag(Lw.darkTiles, 'call'), pos: cottage.roof.clone(), anchor: 'call' },
    topPond: { el: mkTag(Lw.topPond, 'call'), pos: V3((TOPP[0] + TOPP[1]) / 2 - 0.5, PEAK - 0.3, FRONT), anchor: 'call' },
    tunnel: { el: mkTag(Lw.tunnel, 'call'), pos: V3(3.6, 1.45, FRONT + 0.05), anchor: 'call' },
    bottomPond: { el: mkTag(Lw.bottomPond, 'call'), pos: V3((BOTP[0] + BOTP[1]) / 2 + 0.4, 0.05, FRONT), anchor: 'call' },
    wheel: { el: mkTag(Lw.wheel, 'left'), pos: V3(TB.x - 0.6, TB.y, FRONT + 0.1), anchor: 'left' },
    coldKiln: { el: mkTag(Lw.coldKiln, 'call'), pos: furnaceTop.clone(), anchor: 'call' },
    idleBarge: { el: mkTag(Lw.idleBarge, 'call'), pos: V3(), follow: barge, off: V3(0, 1.0, 0.4), anchor: 'call' }
  };
  const tagList = Object.entries(tags).map(([k, t]) => { t.key = k; t.on = false; return t; });
  function setShow(s) { tagList.forEach((t) => { t.on = ((s || {}).tags || []).includes(t.key); }); }

  // ---------- the scene's state, which each stop and its buttons change ----------
  // wind: how fast the sails turn; sunny: how much the sun-tiles glint; dusk: the lesson's own night (stop 4 on);
  // burn: how hard the furnace burns; lampsTo: how brightly the lamps shine (-1 follows the light, 'low' flickers);
  // level / levelTo: water in the top pond (0 to 1), and where it's heading; haze: the warming shimmer;
  // walk: the furnace-keeper's walk (-1 at home); jobLamps: the lamps a job has lit, one by one (null: no job)
  const S = { wind: 1, windTo: 1, sunny: 0.4, sunnyTo: 0.4, dusk: 0, duskTo: 0, burn: 0.7, burnTo: 0.7, lamps: 0, lampsTo: -1, level: 0.3, levelTo: 0.3, haze: 0, hazeTo: 0, walk: -1, tend: 0, rope: true, jobLamps: null, jobLampV: [0, 0, 0, 0] };
  let stopId = null;
  const STOP = {   // what each stop starts with
    light: { burn: 0.6, smoke: 0.7, wind: 1, sunny: 0.4, dusk: 0, lamps: -1 },
    smoke: { burn: 1, smoke: 1, wind: 1, sunny: 0.4, dusk: 0, lamps: -1, haze: 1 },
    // stop 3's job: the sails idle and the tiles are dull until a gust or a sunbeam is caught
    catch: { burn: 0.6, smoke: 0.6, wind: 0.35, sunny: 0.25, dusk: 0, lamps: -1 },
    comego: { burn: 0.5, smoke: 0.45, wind: 1, sunny: 0.6, dusk: 0, lamps: -1 },
    // stop 5's job starts on a windy day with the top pond empty, ready to be filled
    store: { burn: 0.35, smoke: 0.3, wind: 1, sunny: 0.4, dusk: 0, lamps: -1, level: 0.03 },
    // the fire still burns low and he keeps shovelling until the visitor shows him the notice; then it goes out (#195)
    change: { burn: 0.35, smoke: 0.2, wind: 0, sunny: 0.4, dusk: 0, lamps: -1 }
  };
  function holdShovel(inHand) {
    shovel.visible = inHand; restShovel.visible = !inHand;
  }
  function enterStop(id, snap) {
    stopId = id; const st = STOP[id] || STOP.light;
    S.burnTo = st.burn; furnaceSmoke.k = st.smoke; S.windTo = st.wind; S.sunnyTo = st.sunny; S.duskTo = st.dusk; S.lampsTo = st.lamps; S.hazeTo = st.haze || 0;
    if (st.level !== undefined) S.level = st.level;
    S.levelTo = S.level;
    S.walk = -1; S.tend = 0; S.rope = true; S.flare = 0; worker.position.copy(W_HOME); worker.rotation.set(0, FACE_DOOR, 0); holdShovel(true); lump.visible = false;
    if (snap || reduced) { S.burn = S.burnTo; S.wind = S.windTo; S.sunny = S.sunnyTo; S.dusk = S.duskTo; S.haze = 0; }
  }

  // ---------- the stop's own buttons and jobs (words from the lesson file) ----------
  // Stops 1 and 4 keep a button each. Stops 3, 5 and 6 hand the visitor a job (#297, #298, the owner's picks): catch
  // the wind and the sun; fill the top pond by turning the wheel, then light the night; and (watched, not done, #301)
  // the furnace-keeper's three steps into new work. None is a test: there's no score, and "Next" always leads on.
  const box = $('dlgControls');
  const mine = document.createElement('div'); mine.id = 'hillControls'; box.appendChild(mine);
  const CJ = C.catch, SJ = C.store, HJ = C.help, NEED = lamps.length, BUCKETS = SJ.buckets || 5;
  const pips = (id, n) => `<span class="pips" id="${id}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
  const helpSlot = (st, i) => `<div class="slot" data-i="${i}"><b>${st.head}</b><span class="disc"><img alt="" data-stamp="${st.icon}"></span></div>`;
  mine.innerHTML = `
    <div data-control="light"><button class="btn small" id="millLight" type="button" aria-pressed="false">${C.light.go}</button></div>
    <div class="job" data-control="catch">
      <div class="pair"><button class="btn ghost small invite" id="catchIt" type="button">${CJ.gust}</button><button class="btn ghost small" id="catchAgain" type="button" hidden>${CJ.again}</button>
        <span class="count"><span class="ctl-label">${CJ.label}</span>${pips('lampPips', NEED)}</span></div>
      <p class="ctl-status" id="catchSay" role="status"></p></div>
    <div data-control="night"><button class="btn small" id="millNight" type="button" aria-pressed="false">${C.night.go}</button></div>
    <div class="job" data-control="store">
      <div class="pair"><button class="btn ghost small invite" id="storePump" type="button">${SJ.pump}</button><button class="btn ghost small" id="storeDusk" type="button" hidden>${SJ.dusk}</button>
        <button class="btn ghost small invite" id="storeRun" type="button" hidden>${SJ.run}</button><button class="btn ghost small" id="storeAgain" type="button" hidden>${SJ.again}</button>
        <span class="count"><span class="ctl-label">${SJ.label}</span>
          <span class="gauge" id="waterGauge" role="meter" aria-label="${SJ.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="tube"><span class="fill" id="waterFill"></span><i></i><i></i><i></i><i></i></span><span class="marks"><b>${SJ.gaugeFull}</b><b>${SJ.gaugeEmpty}</b></span></span></span></div>
      <p class="ctl-status" id="storeSay" role="status"></p></div>
    <div class="job" data-control="help">
      <div class="pair"><button class="btn ghost small" id="helpAgain" type="button" hidden>${HJ.again}</button>
        <div class="record" role="group" aria-label="${HJ.label}">${HJ.steps.map(helpSlot).join('')}</div></div>
      <p class="ctl-status says" role="status"><img class="who" id="helpWho" alt="" hidden><span id="helpSay"></span></p></div>`;
  mine.querySelectorAll('[data-stamp]').forEach((im) => { im.src = icons[im.dataset.stamp] || ''; });
  const press = (sel, on) => mine.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  // light the town: the furnace flares, smoke rises and the lamps glow
  $('millLight').addEventListener('click', (e) => { press('#millLight', e.currentTarget); S.burnTo = 1; furnaceSmoke.k = 1.15; S.lampsTo = 1; });
  // night falls with no wind: the sails stop, the tiles go dark and the lamps flicker low
  $('millNight').addEventListener('click', (e) => { press('#millNight', e.currentTarget); S.windTo = 0; S.sunnyTo = 0; S.duskTo = 1; S.lampsTo = 'low'; });
  const fillPips = (id, n, cls = 'done') => $(id).querySelectorAll('i').forEach((d, i) => { d.className = i < n ? cls : ''; });

  // a job's little timeline: things that happen a moment later, cleared when the stop changes (so nothing fires late)
  let jobClock = 0, later = [];
  const after = (s, fn) => later.push({ at: jobClock + (reduced ? s * 0.6 : s), fn });
  // things that glide through the air to someone (a caught gust, the notice, the basket, the rope)
  const flights = [];
  function glide(obj, to, dur, arc, onEnd, shrink = false) {
    const from = obj.getWorldPosition(new THREE.Vector3()); scene.attach(obj);
    flights.push({ obj, from, to, t: 0, dur: reduced ? dur * 0.6 : dur, arc, onEnd, shrink, s0: obj.scale.x });
  }
  // a soft warm glow that says "tap me", around whatever the job is waiting for
  const tapMat = new THREE.MeshBasicMaterial({ visible: false });
  function beacon(parent, size, y = 0) {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc966, transparent: true, opacity: 0, depthWrite: false }));
    b.position.y = y; b.position.z = -0.05; b.renderOrder = -1; b.scale.setScalar(size); b.userData.size = size; parent.add(b); return b;
  }
  function tapArea(parent, r, id, y = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), tapMat); m.position.y = y; m.userData.lessonTap = id; parent.add(m); return m; }
  const jobOn = (id) => !box.hidden && !mine.querySelector(`[data-control="${id}"]`).hidden;

  // ----- stop 3: gusts and sunbeams drift across the sky over the hill. Caught (tap, or the button), a gust flies into
  // the sails and they spin; a sunbeam flies onto the sun-tiles and they glint; and one more of the hill's lamps lights.
  // (The waterwheel on the stream turns all the while, by itself.)
  const gust = new THREE.Group(); gust.visible = false; scene.add(gust);
  { const m = new THREE.MeshBasicMaterial({ color: 0xfbfdfc, transparent: true, opacity: 0.95, depthWrite: false });
    [[0, 0, 1.5], [0.35, -0.5, 1.1], [-0.45, 0.45, 0.9]].forEach(([dx, dy, k]) => {
      const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(V3(dx + (u - 0.5) * 1.5 * k, dy + Math.sin(u * Math.PI * 2) * 0.1 * k, 0)); }
      const e = pts[pts.length - 1], cx = e.x, cy = e.y + 0.15 * k;     // a little curl at the end, as wind is drawn in storybooks
      for (let i = 1; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 1.6, r = 0.15 * k * (1 - i / 26); pts.push(V3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0)); }
      gust.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.04 * k, 5), m));
    }); }
  const sunbeam = new THREE.Group(); sunbeam.visible = false; scene.add(sunbeam);
  const sunRays = new THREE.Group(); sunbeam.add(sunRays);
  { sunbeam.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.25) })));
    const rm = new THREE.MeshBasicMaterial({ color: 0xffc04a });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 4), rm); r.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0); r.rotation.z = a - Math.PI / 2; sunRays.add(r); } }
  const catchGlow = [beacon(gust, 3.6), beacon(sunbeam, 2.6)];
  const catchHits = [tapArea(gust, 1.0, 'catch'), tapArea(sunbeam, 0.9, 'catch')];
  const LAMP_ORDER = [1, 2, 0, 3];      // the lamps light from the middle of the hill outwards
  const cj = { caught: 0, drift: null, busy: false, n: { gust: 0, sun: 0 } };
  // at night the sun-tiles rest, so only gusts come by (#301: catching sunlight at night was odd)
  const dark = () => night > 0.5;
  function catchUI() {
    const done = cj.caught >= NEED;
    $('catchIt').hidden = done; $('catchAgain').hidden = !done;
    $('catchIt').textContent = cj.drift && cj.drift.kind === 'sun' ? CJ.sun : CJ.gust;
    $('catchIt').disabled = !cj.drift || cj.busy;
    fillPips('lampPips', cj.caught, 'lit');
  }
  function spawnCatch() {
    if (cj.caught >= NEED || !jobOn('catch')) return;
    const kind = cj.caught % 2 && !dark() ? 'sun' : 'gust', obj = kind === 'gust' ? gust : sunbeam;
    cj.drift = { kind, obj, x: -7.6, y: kind === 'gust' ? 6.1 : 6.6, z: 0.6 };
    obj.visible = true; obj.scale.setScalar(1); obj.userData.fade = 0; catchUI();
  }
  function catchIt() {
    const d = cj.drift; if (!d || cj.busy) return;
    cj.busy = true; cj.drift = null; catchUI();
    const sails = mill.sails.getWorldPosition(new THREE.Vector3());
    const to = d.kind === 'gust' ? () => sails : () => cottage.roof.clone().add(V3(0, 0.2, 0.3));
    glide(d.obj, to, 0.9, 0.6, () => {
      d.obj.visible = false;
      if (d.kind === 'gust') { S.windTo = 1.9; after(2.8, () => { S.windTo = 0.35; }); } else { S.sunnyTo = 1; after(2.8, () => { S.sunnyTo = 0.25; }); }
      const i = cj.caught; S.jobLamps[LAMP_ORDER[i]] = 1; cj.caught++; cj.busy = false;
      const lines = CJ.caught[d.kind], n = cj.n[d.kind]++;
      $('catchSay').textContent = cj.caught >= NEED ? (dark() ? CJ.doneNight : CJ.done) : lines[n % lines.length];
      catchUI(); if (cj.caught < NEED) after(1.1, spawnCatch);
    }, true);
  }
  function resetCatch(on) {
    cj.caught = 0; cj.drift = null; cj.busy = false; cj.n = { gust: 0, sun: 0 }; gust.visible = sunbeam.visible = false;
    S.jobLamps = on ? [0, 0, 0, 0] : null;
    $('catchSay').textContent = on ? (dark() ? CJ.startNight : CJ.start) : ''; catchUI();
    if (on) after(1.4, spawnCatch);
  }
  $('catchIt').addEventListener('click', catchIt);
  $('catchAgain').addEventListener('click', () => { resetCatch(true); S.windTo = 0.35; S.sunnyTo = 0.25; $('catchIt').focus({ preventScroll: true }); });

  // ----- stop 5: while the wind blows and the town needs little, the visitor turns the wheel in the cut-away to pump
  // water up to the top pond (#301: drag round it; one turn is a bucketful; the button does a bucketful too). Then night
  // falls with no wind, and letting the water run keeps the lamps lit for as long as it lasts. A little glass gauge in
  // the dialogue box shows how full the top pond is (#301, in place of dots).
  const sj = { phase: 'day', pumped: 0, saved: 0 };
  const PUMP_GOAL = 0.999;
  // a curved arrow round the wheel, turning slowly, says "turn me"; a soft glow behind it
  const crankHint = new THREE.Group(); crankHint.position.set(TB.x, TB.y, FRONT + 0.16); crankHint.visible = false; scene.add(crankHint);
  { const am = new THREE.MeshBasicMaterial({ color: 0x2c7a80 }), R0 = 0.74, pts = [];
    for (let i = 0; i <= 24; i++) { const a = 0.35 + (i / 24) * Math.PI * 1.45; pts.push(V3(Math.cos(a) * R0, Math.sin(a) * R0, 0)); }
    crankHint.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.045, 6), am));
    const a1 = 0.35 + Math.PI * 1.45, head = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 6), am);
    head.position.set(Math.cos(a1) * R0, Math.sin(a1) * R0, 0); head.rotation.z = a1; crankHint.add(head); }   // pointing round, anticlockwise
  const crankGlow = beacon(crankHint, 2.4);
  const wheelHit = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), tapMat); wheelHit.position.set(TB.x, TB.y, FRONT + 0.12); scene.add(wheelHit);
  const crankPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(FRONT + 0.1)), _cp = new THREE.Vector3();
  let cranking = false, crankAng = 0;
  const canCrank = () => jobOn('store') && sj.phase === 'day' && S.levelTo < PUMP_GOAL;
  function gauge() {
    const k = Math.round(clamp(S.level, 0, 1) * 100);
    $('waterFill').style.height = k + '%'; $('waterGauge').setAttribute('aria-valuenow', String(k));
  }
  function storeUI() {
    const p = sj.phase, full = S.levelTo >= PUMP_GOAL;
    $('storePump').hidden = p !== 'day'; $('storePump').disabled = full;
    $('storeDusk').hidden = p !== 'day' || sj.pumped < 1; $('storeDusk').classList.toggle('invite', full);
    $('storePump').classList.toggle('invite', !full);
    $('storeRun').hidden = p !== 'night'; $('storeAgain').hidden = p !== 'end';
  }
  function resetStore(on) {
    sj.phase = 'day'; sj.pumped = 0; sj.saved = 0; cranking = false;
    $('storeSay').textContent = on ? SJ.start : ''; storeUI(); gauge();
  }
  // a bucketful has gone up: say so (the lines follow the buckets)
  function bucketsUp() {
    const n = Math.min(BUCKETS, Math.floor(S.levelTo * BUCKETS + 1e-3));
    if (n <= sj.pumped) return;
    sj.pumped = n;
    $('storeSay').textContent = n < BUCKETS ? SJ.pumped[Math.min(n, SJ.pumped.length) - 1] : SJ.full;
    storeUI(); if (n >= BUCKETS && !cranking) $('storeDusk').focus({ preventScroll: true });
  }
  $('storePump').addEventListener('click', () => {
    if (sj.phase !== 'day' || S.levelTo >= PUMP_GOAL) return;
    S.levelTo = Math.min(1, (sj.pumped + 1) / BUCKETS); bucketsUp();
  });
  // turning the wheel by hand: dragged round its middle, either way; one full turn lifts a bucketful
  const crankAt = (ray) => (ray.ray.intersectPlane(crankPlane, _cp) ? Math.atan2(_cp.y - TB.y, _cp.x - TB.x) : null);
  function crankStart(ray) {
    if (!canCrank() || !ray.intersectObject(wheelHit, false).length) return false;
    const a = crankAt(ray); if (a === null) return false;
    cranking = true; crankAng = a; controls.enabled = false; return true;
  }
  function crankMove(ray) {
    if (!cranking) return;
    const a = crankAt(ray); if (a === null) return;
    let d = a - crankAng; d = Math.atan2(Math.sin(d), Math.cos(d)); crankAng = a;
    if (sj.phase !== 'day' || S.levelTo >= PUMP_GOAL) return;
    wheel.rotation.z += d;
    S.levelTo = Math.min(1, S.levelTo + Math.abs(d) / (Math.PI * 2) / BUCKETS); bucketsUp();
  }
  function crankEnd() {
    if (!cranking) return; cranking = false; controls.enabled = getMode() === 'grove';
    if (S.levelTo >= PUMP_GOAL) requestAnimationFrame(() => $('storeDusk').focus({ preventScroll: true }));
  }
  $('storeDusk').addEventListener('click', () => {
    sj.phase = 'night'; S.levelTo = S.level = Math.min(1, S.levelTo);
    S.windTo = 0; S.sunnyTo = 0; S.duskTo = 1; S.lampsTo = 'low';
    $('storeSay').textContent = SJ.night; storeUI(); $('storeRun').focus({ preventScroll: true });
  });
  $('storeRun').addEventListener('click', () => {
    sj.phase = 'run'; sj.saved = S.level; S.levelTo = 0; S.lampsTo = 1;
    $('storeSay').textContent = SJ.running; storeUI();
  });
  $('storeAgain').addEventListener('click', () => {
    enterStop('store'); resetStore(true); $('storePump').focus({ preventScroll: true });
  });
  // called every frame: the gauge follows the pond, and the night ends when the pond is empty
  function storeUpdate() {
    gauge();
    if (sj.phase === 'run' && S.level <= 0.001) {
      sj.phase = 'end';
      if (sj.saved >= 0.99) { S.duskTo = 0; S.windTo = 1; S.sunnyTo = 0.4; S.lampsTo = -1; $('storeSay').textContent = SJ.morning; }
      else { S.lampsTo = 'low'; $('storeSay').textContent = SJ.short; }
      storeUI(); $('storeAgain').focus({ preventScroll: true });
    }
  }

  // ----- stop 6: the furnace-keeper's three steps into new work, watched rather than done (#301: the owner found the
  // taps unnecessary; it plays by itself from the Millwright's second line, "Now the furnace has gone cold", marked
  // "then": "help" in the lesson file). Nothing flies through the air (#328): the fire goes out, he leans his shovel on
  // the furnace wall and walks up the hill to the windmill's door (as before, #180), where he takes the notice down
  // himself and reads it (new work); the watermiller walks over from the watermill, across the stream on its stepping
  // stones, and hands him her basket of bread (support), then walks home; the Millwright takes the rope off its peg and
  // puts it in his hands (new skills), and he lets the sails go. Each fills one part of the card. "Watch it again"
  // plays it once more.
  const WY = base(WMX) - 0.05;
  // the notice, pinned on the windmill's door (the door is at the tower's front, 0.74 out, scaled with the windmill)
  const NOTICE_AT = V3(WMX, WY + 0.78 * WMS, WMZ + 0.785 * WMS);
  const notice = new THREE.Group(); scene.add(notice);
  bake([part(new THREE.BoxGeometry(0.2, 0.25, 0.012), 0xf4eedf, { n: 0.04 }), ...[0.07, 0.03, -0.01, -0.05].map((y, i) => part(new THREE.BoxGeometry(i === 3 ? 0.08 : 0.14, 0.014, 0.004), 0x7f6c9e, { y, x: i === 3 ? -0.03 : 0, z: 0.008 })),
    part(new THREE.SphereGeometry(0.014, 5, 4), 0xc46f63, { y: 0.105, z: 0.01 })], notice);
  // the basket of bread, held out on the watermiller's arm (in her own, unscaled body units)
  const BASKET_IN_HAND = V3(0.2, 0.6, 0.3), BASKET_CARRIED = V3(0.26, 0.42, 0.08);
  const basket = new THREE.Group();
  bake([part(new THREE.CylinderGeometry(0.15, 0.11, 0.1, 9, 1, true), 0xb48a5c, { y: 0.05, n: 0.16 }), part(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 9), 0x9a7650, {}),
    part(new THREE.SphereGeometry(0.1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xa65a26, { y: 0.07, sx: 1.25, sy: 0.75, sz: 0.85, n: 0.12 }),
    part(new THREE.TorusGeometry(0.13, 0.012, 4, 12, Math.PI), 0x8a6440, { y: 0.08 })], basket);
  // the rope, a coil hanging on a peg on the tower's wall, to the left of the door (as you look at it)
  const RA = -0.72, RR = 0.775;
  const ROPE_AT = V3(WMX + Math.sin(RA) * RR * WMS, WY + 0.72 * WMS, WMZ + Math.cos(RA) * RR * WMS);
  const rope = new THREE.Group(); scene.add(rope);
  bake([part(new THREE.TorusGeometry(0.1, 0.024, 4, 14), ROPE, { n: 0.1 }), part(new THREE.TorusGeometry(0.075, 0.022, 4, 12), 0xcdb68b, { z: 0.02 }),
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5), 0xcdb68b, { x: 0.05, y: -0.13, rz: 0.3 })], rope);
  const ropePeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 4).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: DARKWOOD }));
  ropePeg.position.copy(ROPE_AT).add(V3(0, 0.1, 0)); ropePeg.rotation.y = RA; scene.add(ropePeg);
  // Routes, checked on paper (#328). The watermiller (at 6.55, z -0.75, beside the watermill, whose footing reaches
  // x 6.12 and z 0.17) steps out to its right (0.68 clear), crosses the stream (x 6.8: water from z 0.18 to 0.6, 0.7
  // right of the waterwheel) on two stepping stones, and walks up the grass at z 1.0 to 1.08, in front of the stream
  // (0.4 clear) and the spring's ring of stones (0.35 clear), behind the lamps (z 2.0); past the Millwright (3.6, z 1.4)
  // and the miller (3.55, z 0.45) she keeps 0.47 from each, and she stops 0.5 from the furnace-keeper at the door
  // (2.5, z 0.95), 0.75 from the Millwright and 0.74 from the miller. She sets off home before the Millwright moves.
  // The Millwright walks the path (z 1.4) to x 1.95 (0.45 from the furnace-keeper) and steps to the rope's peg, beside
  // the tower's wall (0.5 clear of it, below the sails' tips), 0.68 from him; then she walks back the same way.
  const WM_ROUTE = [[6.55, -0.75], [6.8, -0.2], [6.8, 0.29], [6.8, 0.5], [6.6, 1.0], [4.7, 1.05], [4.15, 1.08], [3.6, 0.93], [3.0, 0.95]];
  const MW_ROUTE = [[3.6, LANE], [1.95, LANE], [1.85, 0.8]];
  const STONES = [[6.8, 0.29], [6.8, 0.5]];
  bake(STONES.map(([x, z], k) => part(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 7), [0x9a9a92, 0xa9a69c][k], { x, y: base(x) + 0.03, z, n: 0.08 })), scene);
  const onStone = (x, z) => STONES.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 0.12);
  const routeOf = (pts) => { const P = pts.map(([x, z]) => V3(x, 0, z)), L = P.slice(1).map((q, i) => Math.hypot(q.x - P[i].x, q.z - P[i].z)); return { P, L, tot: L.reduce((a, b) => a + b, 0) }; };
  const WM_R = routeOf(WM_ROUTE), MW_R = routeOf(MW_ROUTE);
  function routeAt(r, u) { let d = clamp(u, 0, 1) * r.tot, i = 0; while (i < r.L.length - 1 && d > r.L[i]) { d -= r.L[i]; i++; } return r.P[i].clone().lerp(r.P[i + 1], Math.min(1, d / r.L[i])); }
  // someone walking a route (forward from its start, or back home from its end) at an even pace, then onEnd
  const movers = new Map();
  function sendAlong(who, r, back, onEnd) { movers.set(who, { r, u: back ? 1 : 0, dir: back ? -1 : 1, onEnd }); }
  const turnTo = (a, b, kk) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * kk;
  const faceOf = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const wm = { face: null };    // where the watermiller looks while she's off her spot (null: her own gentle sway)
  const hj = { step: 0, busy: false, playing: false };
  const hands = (dx = 0, dy = 0.72, dz = 0.32) => worker.localToWorld(V3(dx, dy, dz));
  const NAMES = { keeper: lesson.keeper.title, ...Object.fromEntries((lesson.roam.characters || []).map((c) => [c.id, c.title])) };
  const PORTRAIT = { keeper: icons.portraitMillwright, ...(icons.portraits || {}) };
  function helpSay(who, text) {
    const im = $('helpWho'); im.hidden = !who; if (who) { im.src = PORTRAIT[who] || ''; im.alt = ''; }
    $('helpSay').textContent = who ? `${NAMES[who]}: ${text}` : text;
  }
  function helpUI() {
    $('helpAgain').hidden = hj.step < 3 || hj.busy;
    mine.querySelectorAll('[data-control="help"] .record .slot').forEach((sl, i) => sl.classList.toggle('on', i < hj.step));
  }
  function placeHelp() {
    scene.add(notice); scene.add(rope);     // back off his hands, if he was holding them
    notice.position.copy(NOTICE_AT); notice.rotation.set(-0.06, 0, 0); notice.scale.setScalar(1); notice.visible = true;
    watermiller.add(basket); basket.position.copy(BASKET_IN_HAND); basket.rotation.set(0, 0, 0); basket.scale.setScalar(1 / PH); basket.visible = true;
    rope.position.copy(ROPE_AT); rope.rotation.set(0, RA, 0); rope.scale.setScalar(1); rope.visible = true;
    // the watermiller back at her watermill, and the Millwright back on the path, if a replay or a new stop cut in
    movers.clear(); wm.face = null; S.faceTo = null;
    watermiller.position.set(WM_ROUTE[0][0], base(WM_ROUTE[0][0]), WM_ROUTE[0][1]);
    if (Math.abs(keeper.g.position.z - LANE) > 0.01) { keeper.g.position.z = LANE; keeper.g.position.y = walkY(keeper.g.position.x); keeperWalk = null; }
  }
  function helpStep() {
    if (hj.step >= 3 || hj.busy) return;
    const i = hj.step, st = HJ.steps[i]; hj.busy = true; helpUI();
    if (i === 0) {
      // at the door he reaches up, takes the notice down and turns to read it
      glide(notice, () => hands(0, 0.82, 0.34), 0.7, 0.04, () => {
        worker.attach(notice); notice.position.set(0, 0.82, 0.34); notice.rotation.set(-0.3, Math.PI, 0); notice.scale.setScalar(1 / PH);
        S.reading = true; done(i, st);
        after(2.4, () => { notice.visible = false; S.reading = false; });
      });
    } else if (i === 1) {
      // the watermiller, already beside him, holds out her basket and he takes it
      S.faceTo = watermiller.position; wm.face = faceOf(watermiller.position, worker.position);
      after(0.5, () => glide(basket, () => hands(0.26, 0.42, 0.08), 0.7, 0.04, () => {
        worker.attach(basket); basket.position.copy(BASKET_CARRIED); basket.rotation.set(0, 0, 0); basket.scale.setScalar(1 / PH); done(i, st);
        // then she walks home, and once she's well on her way the Millwright brings the rope
        after(1.6, () => { wm.face = null; S.faceTo = null; hj.wmGone = true; sendAlong('wm', WM_R, true, () => { watermiller.rotation.y = 0.9; }); });
      }));
    } else {
      // the Millwright walks to the rope's peg, takes it down, and puts it in his hands
      sendAlong('mw', MW_R, false, () => {
        keeperWalk = faceOf(keeper.g.position, ROPE_AT);
        after(0.5, () => glide(rope, () => keeper.g.localToWorld(V3(0.05, 0.78, 0.3)), 0.6, 0.04, () => {
          keeper.g.attach(rope); keeperWalk = faceOf(keeper.g.position, worker.position); S.faceTo = keeper.g.position;
          after(0.8, () => glide(rope, () => hands(-0.05, 0.75, 0.3), 0.7, 0.04, () => {
            worker.attach(rope); rope.position.set(-0.05, 0.75, 0.3); rope.rotation.set(0, 0, 0); rope.scale.setScalar(1 / PH);
            S.faceTo = null; S.rope = true; done(i, st);
            after(2.4, () => sendAlong('mw', MW_R, true, () => { keeperWalk = null; }));
            after(2.8, () => { helpSay('keeper', HJ.end); hj.busy = false; helpUI(); });
          }));
        }));
      });
    }
  }
  function done(i, st) {
    hj.step = i + 1; if (i < 2) hj.busy = false;
    helpSay(st.who, st.line); helpUI();
    if (hj.step >= 3) after(3.2, () => requestAnimationFrame(() => $('helpAgain').focus({ preventScroll: true })));
  }
  function resetHelp() {
    hj.step = 0; hj.busy = false; hj.playing = false; hj.wmOut = false; hj.wmHere = false; hj.wmGone = false; S.reading = false; placeHelp();
    helpSay(null, ''); helpUI();
  }
  // it begins with a word about the notice; a moment later the fire goes out and he sets off up the hill
  function playHelp() {
    if (hj.playing || hj.step > 0 || !jobOn('help')) return;
    hj.playing = true; helpSay(null, HJ.start);
    after(1.4, () => { S.burnTo = 0; furnaceSmoke.k = 0; lump.visible = false; holdShovel(false); S.walk = 0; S.tend = 0; S.rope = false; });
  }
  notice.visible = false; rope.visible = false;     // until stop 6 places them
  $('helpAgain').addEventListener('click', () => { enterStop('change'); resetHelp(); playHelp(); });

  function setControls(list) {
    box.hidden = !list.length;
    box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = !list.includes(el.dataset.control); });
    mine.querySelectorAll('[aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    later = []; flights.length = 0;
    resetCatch(list.includes('catch')); resetStore(list.includes('store')); resetHelp();
    // the notice, the basket and the rope only belong to stop 6
    if (!list.includes('help')) { notice.visible = false; basket.visible = false; rope.visible = false; }
  }
  // the things a stop's job lets you tap in the scene (the drifting gust or sunbeam)
  function lessonPickables() {
    if (jobOn('catch') && cj.drift && !cj.busy) return [catchHits[cj.drift.kind === 'gust' ? 0 : 1]];
    return [];
  }
  function lessonTap(id) { if (id === 'catch') catchIt(); }
  // called every frame for the jobs
  function jobsUpdate(t, dt) {
    jobClock += dt;
    if (later.length) { const due = later.filter((l) => l.at <= jobClock); later = later.filter((l) => l.at > jobClock); due.forEach((l) => l.fn()); }
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i]; f.t = Math.min(1, f.t + dt / f.dur); const e = smooth(f.t), to = f.to();
      f.obj.position.copy(f.from).lerp(to, e); f.obj.position.y += Math.sin(e * Math.PI) * f.arc;
      if (f.shrink) f.obj.scale.setScalar(f.s0 * (1 - 0.75 * e));
      if (f.t >= 1) { flights.splice(i, 1); f.onEnd(); }
    }
    // stop 3: the gust or sunbeam drifts across the sky, bobbing gently, and comes round again if it isn't caught
    const d = cj.drift;
    if (d) {
      d.x += dt * (reduced ? 0.4 : 0.65); if (d.x > 8.2) d.x = -7.6;   // slow enough to tap easily
      d.obj.position.set(d.x, d.y + Math.sin(t * 1.3) * 0.18, d.z);
      d.obj.rotation.z = d.kind === 'gust' ? Math.sin(t * 1.1) * 0.08 : 0;
    }
    sunRays.rotation.z = t * 0.4;
    const pulse = 0.55 + 0.25 * Math.sin(t * 3.2);
    catchGlow[0].material.opacity = d && d.kind === 'gust' ? pulse * 0.85 : 0; catchGlow[1].material.opacity = d && d.kind === 'sun' ? pulse : 0;
    // stop 5: the arrow round the wheel shows while there's pumping to do
    if (jobOn('store')) storeUpdate();
    crankHint.visible = canCrank(); crankHint.rotation.z = cranking ? 0 : (t * 0.5) % (Math.PI * 2);
    crankGlow.material.opacity = crankHint.visible && !cranking ? pulse * 0.8 : 0;
    // stop 6 plays by itself: the notice once he's at the windmill's door; the watermiller sets off as he nears it,
    // and hands over her basket once he has read the notice; the Millwright brings the rope after
    if (hj.playing && jobOn('help')) {
      if (S.walk >= 0.6 && !movers.has('wm') && !hj.wmOut) { hj.wmOut = true; sendAlong('wm', WM_R, false, () => { hj.wmHere = true; wm.face = faceOf(watermiller.position, worker.position); }); }
      if (!hj.busy) {
        if (hj.step === 0 && S.walk >= 1) helpStep();
        else if (hj.step === 1 && !S.reading && hj.wmHere) helpStep();
        else if (hj.step === 2 && hj.wmGone && (!movers.has('wm') || movers.get('wm').u < 0.6)) helpStep();
      }
    }
    // the people walking their routes, at an even pace, facing the way they walk
    for (const [who, m] of movers) {
      const g = who === 'wm' ? watermiller : keeper.g, sc = who === 'wm' ? PH : 1;
      m.u = clamp(m.u + m.dir * dt * (reduced ? 0.55 : 1.0) / m.r.tot, 0, 1);
      const p = routeAt(m.r, m.u), q = routeAt(m.r, clamp(m.u + m.dir * 0.02, 0, 1));
      const y = who === 'wm' ? base(p.x) + (onStone(p.x, p.z) ? 0.07 : 0) : walkY(p.x);
      g.position.set(p.x, y + (reduced ? 0 : Math.abs(Math.sin(jobClock * 7)) * 0.03 * sc), p.z);
      if (q.distanceToSquared(p) > 1e-6) { const a = faceOf(p, q); if (who === 'wm') g.rotation.y = turnTo(g.rotation.y, a, Math.min(1, dt * 6)); else keeperWalk = a; }
      if (m.u <= 0 || m.u >= 1) { movers.delete(who); g.position.y = y; if (m.onEnd) m.onEnd(); }
    }
  }

  // ---------- the moving parts ----------
  let look = null, night = 0, sunBase = 2.2;
  let birdA = 0, birdT = null;   // how far round their circle the birds have flown, and when
  let hazeGold = 0;   // how golden the light is, for the warming shimmer's colour
  const sp = reduced ? 0.4 : 1;
  function update(t, dt) {
    if (walk.on) walk.update(dt); else view.step(dt);
    const k = (rate) => Math.min(1, dt * rate);
    S.wind += (S.windTo - S.wind) * k(0.8); S.sunny += (S.sunnyTo - S.sunny) * k(1.2); S.burn += (S.burnTo - S.burn) * k(1.2); S.haze += (S.hazeTo - S.haze) * k(S.hazeTo > S.haze ? 0.18 : 0.8);
    const dusk0 = S.dusk; S.dusk += (S.duskTo - S.dusk) * k(reduced ? 3 : 0.9); if (Math.abs(S.dusk - dusk0) > 1e-4) relight();
    mill.sails.rotation.z -= dt * 1.4 * S.wind * sp * (walk.on ? weather.now.wind : 1);   // (#471) a breezy day turns them faster
    mill.vane.rotation.y = Math.sin(t * 0.3) * 0.25 * S.wind;
    water.wheel.rotation.z -= dt * 1.2 * sp;     // the waterwheel on the stream always turns
    const nightish = Math.max(night, S.dusk);
    tileMat.emissiveIntensity = S.sunny * (0.3 + 0.25 * Math.sin(t * 2.2)) * (1 - nightish);
    glints.p.material.opacity = Math.max(0, S.sunny - 0.45) * 1.6 * (1 - nightish);
    for (let i = 0; i < 6; i++) { const [dx, dz, ph] = glintSeed[i], tw = Math.max(0, Math.sin(t * 2.6 + ph)); glints.arr[i * 3] = cottage.roof.x + dx; glints.arr[i * 3 + 1] = cottage.roof.y + 0.08 + tw * 0.04 - dz * 0.6; glints.arr[i * 3 + 2] = cottage.roof.z + dz; }
    glints.geo.attributes.position.needsUpdate = true;
    // the furnace: its door glows and its chimney smokes as hard as it burns
    S.flare = Math.max(0, (S.flare || 0) - dt * 1.6);
    furnace.doorMat.color.set(mixHex(0x3a3230, 0xff9a4a, Math.min(1, S.burn * 1.1))).multiplyScalar(1 + S.burn * 0.8 + nightish * 0.6 + S.flare * S.burn * 1.2);
    furnace.light.intensity = S.burn * (1.2 + nightish * 1.6) * (1 + Math.sin(t * 7) * 0.08 + S.flare * 0.8);
    loafNight(nightish, t);
    smokes.forEach((o) => {
      const kk = (o.p + t * (reduced ? 0.04 : 0.09)) % 1, amt = o.amt.k * (o.amt === furnaceSmoke ? Math.min(1, S.burn * 1.3) : 1);
      o.s.position.set(o.base.x + Math.sin(kk * 5 + o.p * 9) * o.sway + kk * o.drift, o.base.y + kk * o.rise, o.base.z - kk * 0.3 * o.sway / 0.25);
      o.s.scale.setScalar(o.size * (0.4 + kk * 1.4)); o.s.material.opacity = (kk < 0.12 ? kk / 0.12 : 1 - (kk - 0.12) / 0.88) * 0.95 * amt;   // thickest just above the chimney, thinning as it rises
    });
    haze.forEach((s, i) => { s.material.opacity = S.haze * (0.3 + 0.08 * Math.sin(t * 0.8 + i)) * (1 - night * 0.4) * (1 + (1 - night) * 0.7 + hazeGold * 0.4); s.position.x += Math.sin(t * 0.2 + i) * 0.002; });   // stronger against a pale day or golden sky (#327)
    // the ponds: pumping fills the top pond (a bucketful at a time, stop 5's job), letting it run fills the bottom one
    // (a little slower, so a full pond lasts the night)
    const rate = (reduced ? 0.5 : 1) * (S.levelTo < S.level ? 0.12 : 0.16) * dt, before = S.level;
    S.level += clamp(S.levelTo - S.level, -rate, rate);
    const moving = Math.abs(S.level - before) > 1e-5, up = S.levelTo > S.level || S.level > before;
    topW.scale.y = Math.max(0.001, topW.userData.depth * S.level); botW.scale.y = Math.max(0.001, botW.userData.depth * (1 - S.level));
    if (walk.on) { topW.scale.y = PEAK - 0.08 - TOPP[2]; botW.scale.y = FOOT - 0.07 - BOTP[2]; }   // walking round them, the water sits just under the grass, so they read as ponds, not trenches (#286, #332)
    for (const r of ripples) {
      const top = r.box.position.y + r.box.scale.y, pa = r.m.geometry.attributes.position, b = r.base;
      r.m.position.y = top + 0.01; r.m.visible = r.box.scale.y > 0.02;
      for (let i = 0; i < pa.count; i++) { const x = b[i * 3] + r.m.position.x, z = b[i * 3 + 2] + r.m.position.z; pa.array[i * 3 + 1] = (Math.sin(x * 2.6 + t * 1.4 * sp) + Math.sin(z * 3.1 - t * 1.1 * sp) * 0.7) * 0.012 * (walk.on ? weather.now.waves : 1); }
      pa.needsUpdate = true;   // (#362: flat-shaded, so it needs no new normals)
      r.seed.forEach(([x, z, ph], i) => { const k = (t * 0.06 * sp + ph) % 1; r.glint.arr[i * 3] = x + Math.sin(t * 0.3 + ph) * 0.25; r.glint.arr[i * 3 + 1] = top + 0.03; r.glint.arr[i * 3 + 2] = z + (k - 0.5) * 0.4; });
      r.glint.geo.attributes.position.needsUpdate = true; r.glint.p.material.opacity = r.m.visible ? 0.5 + 0.35 * Math.abs(Math.sin(t * 1.7)) * (1 - night * 0.5) : 0;
    }
    const flow = moving ? 1 : 0, dir = up ? -1 : 1;
    flowMat.opacity += (0.55 * flow - flowMat.opacity) * k(2.5); dropMat.opacity = flowMat.opacity * 1.5;
    drops.forEach((d, i) => { const u = (((i / drops.length) + dir * t * 0.22 * sp) % 1 + 1) % 1, p = tunnelAt(u); d.position.set(p.x, p.y, FRONT + 0.08); });
    if (moving && !cranking) wheel.rotation.z -= dt * 3.0 * dir * sp;
    // the wheel's label says which job it's doing (#310): pumping water up, or making power as the water runs down
    { const job = cranking || (moving && up) ? 'pump' : moving ? 'power' : '', tg = tags.wheel;
      if (tg.job !== job) { tg.job = job; tg.el.textContent = job === 'pump' ? (Lw.wheelPump || Lw.wheel) : job === 'power' ? (Lw.wheelPower || Lw.wheel) : Lw.wheel; tg.el.classList.toggle('busy', !!job); } }
    // the lamps: follow the light, shine for the lesson, or flicker low when there is little power
    const lampWant = S.lampsTo === 'low' ? 0.22 + 0.12 * Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)) : S.lampsTo === -1 ? night : Math.max(night, S.lampsTo);
    S.lamps += (lampWant - S.lamps) * k(S.lampsTo === 'low' ? 8 : 1.5);
    // (in stop 3's job, each lamp shines only once a catch has lit it, whatever the light)
    lamps.forEach((l, i) => {
      let v = S.lamps;
      if (S.jobLamps) { S.jobLampV[i] += (S.jobLamps[i] - S.jobLampV[i]) * k(2); v = S.jobLampV[i]; } else S.jobLampV[i] = 0;
      // (#366) lit by the visitor's own doing (a catch, the pond's water, the furnace), a lamp shines unmistakably, even by
      // day: a bright head, a wide warm halo and more light on the path, swelling gently as it comes on
      // (#483, #486) at golden hour while walking about, each lamp shines once it has lit (one by one down the hill), with a soft halo
      const eveOn = walk.on && !S.jobLamps && tod() === 'golden';
      eveV[i] += ((eveOn ? eveLamps[i] : 0) - eveV[i]) * k(1.5); v = Math.max(v, eveV[i] * 0.6);
      const own = S.jobLamps || S.lampsTo === 1 ? v : 0, swell = own * (1 + 0.08 * Math.sin(t * 2.4 + i));
      l.intensity = 2.6 * v + 4.5 * own;
      lampHeads[i].color.set(mixHex(0x8a7a5a, 0xffd27a, Math.min(1, 0.25 + v))).multiplyScalar(0.8 + v * 1.8 + own * 2.4);
      lampHalos[i].material.opacity = Math.max(Math.min(1, swell) * (1 - 0.6 * Math.max(night, S.dusk)), eveV[i] * 0.45); lampHalos[i].scale.setScalar(1.1 + 1.3 * Math.max(swell, eveV[i] * 0.5));
    });
    jobsUpdate(t, dt);
    // the stream's flecks drift down the slope
    for (let i = 0; i < 18; i++) { const u = ((i / 18) + t * 0.05 * sp) % 1, p = sPts[Math.floor(u * (sPts.length - 1))]; streamFlecks.arr[i * 3] = p.x; streamFlecks.arr[i * 3 + 1] = p.y + 0.07; streamFlecks.arr[i * 3 + 2] = p.z + Math.sin(i * 2.1) * 0.12; }
    streamFlecks.geo.attributes.position.needsUpdate = true;
    // the sea and the barge
    const spos = seaGeo.attributes.position;
    // (while walking, its front edge stays level with the flat sea that carries on in front, so no sliver of sky shows
    // through the seam between them as the waves rise and fall, #332)
    for (let i = 0; i < spos.count; i++) {
      const x = seaBase[i * 3] + sea.position.x, z = seaBase[i * 3 + 2] + sea.position.z, w = walk.on ? clamp((FRONT - z) / 4, 0, 1) : 1;
      spos.array[i * 3 + 1] = seaAt(x, z, t) * w * (walk.on ? weather.now.waves : 1) - 0.02 * (1 - w);
    }
    spos.needsUpdate = true;
    barge.position.y = seaAt(barge.position.x, barge.position.z, t) + 0.1; barge.rotation.z = Math.sin(t * 0.8) * 0.02;
    { const a = barge.localToWorld(V3(0.5, 0.25, -0.9)), mid = a.clone().add(BOLLARD).multiplyScalar(0.5); mid.y -= 0.1; bargeRope.position.copy(mid); bargeRope.scale.set(1, a.distanceTo(BOLLARD), 1); bargeRope.lookAt(BOLLARD); bargeRope.rotateX(Math.PI / 2); }
    // birds ride the wind high over the hill; butterflies flutter at the front
    // their speed follows the wind, so their place round the circle is added up frame by frame: multiplying the whole
    // time so far by the speed made them race whenever a gust changed the wind (#327)
    birdA += Math.max(0, t - (birdT ?? t)) * (0.18 + S.wind * 0.12) * sp; birdT = t;
    birds.forEach((g) => { const { w, k: i } = g.userData, a = birdA + i * 2.1; g.position.set(-1 + Math.cos(a) * (5 + i * 1.3), 7.6 + i * 0.6 + Math.sin(a * 2) * 0.3, -1.5 + Math.sin(a) * 1.0); g.rotation.set(0, -a, Math.sin(t + i) * 0.2); const f = Math.sin(t * 5 + i) * (0.3 + (1 - S.wind) * 0.3); w[0].rotation.z = f; w[1].rotation.z = -f; });
    flyers.forEach((g) => { const { w, x, z, k: i } = g.userData, a = t * 0.7 * sp + i * 2; g.position.set(x + Math.cos(a) * 0.35, base(x) + 1.0 + Math.sin(a * 2.3) * 0.15, z + Math.sin(a) * 0.15); g.rotation.y = -a; const f = Math.sin(t * 14 + i) * 0.9; w[0].rotation.z = f; w[1].rotation.z = -f; g.visible = nightish < 0.6; });
    if (movers.has('wm')) { /* she faces the way she walks */ } else if (wm.face !== null) watermiller.rotation.y = turnTo(watermiller.rotation.y, wm.face, k(4));
    else watermiller.rotation.y = 0.9 + Math.sin(t * 0.5) * 0.25;
    // the furnace-keeper's walk up the hill, at an even pace, facing the way he walks
    if (S.walk >= 0 && S.walk < 1) {
      S.walk = Math.min(1, S.walk + dt * (reduced ? 0.55 : 1.1) / wTotal);   // a steady walk of about 12 seconds (#298: the visitor waits for him at the door)
      const p = workerAt(S.walk), q = workerAt(Math.min(1, S.walk + 0.01));
      worker.position.copy(p); worker.position.y += Math.abs(Math.sin(t * 7)) * 0.03;
      if (q.distanceToSquared(p) > 1e-6) { const want = Math.atan2(q.x - p.x, q.z - p.z); let d = want - worker.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); worker.rotation.y += d * k(6); }
      worker.rotation.x = 0;
    } else if (S.walk >= 1) {
      // at the windmill's door he turns to it and, once the visitor has passed him the rope (stop 6's job), lets the
      // sails go (a lean, as if releasing the brake); then they turn
      if (S.rope) S.tend = Math.min(2.5, S.tend + dt * (reduced ? 0.5 : 1));
      // (while reading the notice he turns to the visitor; while taking the basket or the rope, to whoever gives it)
      const look = S.reading ? me() : S.faceTo;
      const want = look ? Math.atan2(look.x - worker.position.x, look.z - worker.position.z) : Math.atan2(WMX - worker.position.x, WMZ - worker.position.z); let d = want - worker.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); worker.rotation.y += d * k(3);
      worker.rotation.x = S.tend > 0.6 && S.tend < 1.4 ? Math.sin((S.tend - 0.6) / 0.8 * Math.PI) * 0.35 : 0;
      if (S.tend >= 1.2 && S.windTo === 0) { S.windTo = 1; S.lampsTo = 1; }
      worker.position.y = W_END.y + (S.tend > 1.4 ? Math.abs(Math.sin(t * 2.2)) * 0.03 : 0);
    } else if (S.reading) {
      // the notice has come down to him: he stops shovelling, turns to the visitor and reads it
      const want = Math.atan2(me().x - worker.position.x, me().z - worker.position.z);
      let d = want - worker.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); worker.rotation.y += d * k(4);
      worker.rotation.x = 0.1; lump.visible = false;
    } else if (S.burn > 0.2) {
      // shovelling: scoop from the heap, turn, throw into the furnace door, and the fire flares
      const c = ((t * (reduced ? 0.55 : 1)) % 4.2) / 4.2;
      const want = c < 0.4 ? FACE_HEAP : c < 0.85 ? FACE_DOOR : FACE_HEAP;
      let d = want - worker.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); worker.rotation.y += d * k(5);
      worker.rotation.x = c > 0.1 && c < 0.32 ? Math.sin((c - 0.1) / 0.22 * Math.PI) * 0.4 : c > 0.5 && c < 0.7 ? Math.sin((c - 0.5) / 0.2 * Math.PI) * 0.3 : 0;
      lump.visible = c > 0.6 && c < 0.74;
      if (lump.visible) { const f = (c - 0.6) / 0.14, a = shovel.getWorldPosition(new THREE.Vector3()).add(V3(0, -0.1, 0)); lump.position.copy(a).lerp(V3(furnace.door.x, FOOT + 0.3, furnace.door.z + 0.05), f); lump.position.y += Math.sin(f * Math.PI) * 0.25; }
      if (c > 0.74 && c < 0.76) S.flare = 1;
    } else {
      // the furnace is cold: he stands by its door, shovel in hand, with little to do
      let d = FACE_DOOR - worker.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); worker.rotation.y += d * k(3);
      worker.rotation.x = 0.12; lump.visible = false;
    }
    // the Millwright's lantern flickers; she faces the way she walks, and turns towards the visitor when she stops
    keeper.light.intensity = 2.0 + Math.sin(t * 9) * 0.25 + Math.sin(t * 13) * 0.15;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.02;
    const face = keeperWalk !== null ? keeperWalk : Math.atan2(me().x - keeper.g.position.x, me().z - keeper.g.position.z) * 0.8;
    { let d = face - keeper.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); keeper.g.rotation.y += d * k(4); }
    for (let i = 0; i < 24; i++) { const [a, r, h2, s] = kSeed[i]; const aa = a + t * s * 0.5; keeperSparks.arr[i * 3] = Math.cos(aa) * r; keeperSparks.arr[i * 3 + 1] = (h2 + t * 0.25 * s) % 1.8; keeperSparks.arr[i * 3 + 2] = Math.sin(aa) * r; }
    keeperSparks.geo.attributes.position.needsUpdate = true;
    keeperSparks.p.material.opacity = 0.35 + nightish * 0.5;
    curio.update(dt);
    if (walk.on) { weather.update(t, dt, lightKey()); sun.intensity = sunBase * (1 - weather.now.dim); scene.fog.near = 16 - 6 * weather.now.fog; scene.fog.far = 150 - 90 * weather.now.fog; }
    if (walk.on) { life.update(t, dt, night); attendUpdate(dt); farShips.forEach((g) => { g.position.y = Math.sin(t * 0.6 + g.userData.p) * 0.06; g.rotation.z = Math.sin(t * 0.5 + g.userData.p) * 0.02; }); }
  }

  // ---------- free roam: walking up the hill at eye level (stage 8, #283, #286, first look) ----------
  // As on the quay, the visitor first stands on the hill itself, not beside the slice: the hill is made whole (the land
  // carries on past the cut front, rounding off towards the visitor, with fields beyond and the sea on the left), and
  // the cut-away pieces are put away. They walk the path along the front of the hill: from just past the furnace house,
  // up past the cottage, over the footbridge on the windmill's flat top, past its door, and down the far slope to the
  // watermill. Beginning the lesson fades this world away as the view moves to the cut-open slice.
  const world = new THREE.Group(); world.visible = false; scene.add(world);
  const farShips = [];
  const worldMat = vcMat.clone();
  {
    // the land in front of the cut: the hill's own height near the cut, rounding off towards the visitor
    const XA = X0, XB = X1 + 26, ZA = FRONT, ZB = FRONT + 34, nx = 120, nz = 68;
    const fall = (z) => { const d = z - FRONT; return d < 2.6 ? 1 : d > 11 ? 0.1 : 1 - smooth((d - 2.6) / 8.4) * 0.9; };
    const gy = (x, z) => FOOT + (base(Math.min(x, X1)) - FOOT) * fall(z) - (x > X1 ? 0 : 0);
    const g = new THREE.PlaneGeometry(XB - XA, ZB - ZA, nx, nz).rotateX(-Math.PI / 2); g.translate((XA + XB) / 2, 0, (ZA + ZB) / 2);
    const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, gy(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    // one calm green with only a gentle, slow change across it (#288: bands of colour made the land look stepped, and
    // it now matches the hill's own top, so the join at the cut doesn't show)
    const GREEN = (x, y, z) => mixHex(0x8fbb6c, 0x86b565, 0.5 + 0.5 * Math.sin(x * 0.07 + z * 0.09));
    const Wd = [part(g, GREEN, { n: 0.06, ns: 0.6 })];
    // walls under the near edge where the slice dips for the ponds, so no gap shows below the land's edge
    // (#299: their tops stop just under the grass; level with it, the two surfaces flickered against each other)
    Wd.push(part(new THREE.BoxGeometry(TOPP[1] - TOPP[0], PEAK - 0.03 - TOPP[2], 0.04), 0x7d5f45, { x: (TOPP[0] + TOPP[1]) / 2, y: (PEAK - 0.03 + TOPP[2]) / 2, z: FRONT + 0.02 }));
    Wd.push(part(new THREE.BoxGeometry(BOTP[1] - BOTP[0], FOOT - 0.03 - BOTP[2], 0.04), 0x7d5f45, { x: (BOTP[0] + BOTP[1]) / 2, y: (FOOT - 0.03 + BOTP[2]) / 2, z: FRONT + 0.02 }));
    // past the hill's right-hand end, the ground carries on behind the slice's line too (otherwise the land behind shows its edge)
    Wd.push(part(new THREE.BoxGeometry(XB - X1, 0.6, FRONT - BACK + 0.1), GREEN, { x: (X1 + XB) / 2, y: FOOT - 0.3, z: (FRONT + BACK) / 2, n: 0.06, ns: 0.6 }));
    // and far beyond, flat country out to the haze, so the land never ends at an edge on the horizon (#288)
    Wd.push(part(new THREE.PlaneGeometry(320, ZB + 300 - (BACK - 110), 8, 8).rotateX(-Math.PI / 2), GREEN, { x: XB - 1 + 160, y: FOOT - 0.01, z: (BACK - 110 + ZB + 300) / 2, n: 0.04 }));
    Wd.push(part(new THREE.PlaneGeometry(XB - X0 + 1, 300, 8, 8).rotateX(-Math.PI / 2), GREEN, { x: (X0 + XB) / 2, y: FOOT - 0.01, z: ZB - 1 + 150, n: 0.04 }));
    // the stone edge and its sea carry on in front too
    Wd.push(part(new THREE.BoxGeometry(0.3, FOOT + 1.2, ZB - ZA), STONE, { x: X0 - 0.15, y: (FOOT - 1.2) / 2, z: (ZA + ZB) / 2, n: 0.12 }));
    // grass tufts and flowers, thickest near the path, and a few trees and bushes further out
    const wr = mulberry32(286), WR = (a, b) => a + wr() * (b - a);
    // (kept short and sparse: at eye level, tall tufts read as spikes, and the owner prefers a calmer green, #270)
    for (let i = 0; i < 380; i++) {
      const near = i < 220, x = WR(X0 + 0.3, near ? X1 : X1 + 20), z = near ? WR(FRONT + 0.1, FRONT + 6) : WR(FRONT + 0.1, FRONT + 26);
      Wd.push(part(new THREE.ConeGeometry(0.04, 0.1, 4), [0x7fae5e, 0x9cc479, 0x6e9e55, 0x88b766][i % 4], { x, y: gy(x, z) + 0.045, z }));
      if (i % 8 === 0) Wd.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i % 4], { x: x + 0.1, y: gy(x, z) + 0.12, z }));
    }
    // a worn earth track along the path, so you can see the way up (not over the footbridge, which is its own planks)
    // (one smooth strip either side of the footbridge, its colour dappled like the rest of the world)
    // (#288: it carries on at both ends, so it never just stops: on the left down to the stone edge where the barge
    // moors, passing 0.95 in front of the fuel heap; on the right, down past the watermill, curving out in front of the
    // bottom pond (it is on the land by z 2.5, clear of the pond's edge at z 2.2) and away across the fields)
    const groundAt = (x, z) => (z > FRONT ? gy(x, z) : walkY(x));
    const TRACK = (pts) => Wd.push(part(ribbon(pts.map((p) => V3(p.x, groundAt(p.x, p.z), p.z)), 0.8, 0.02), (x, y, z) => mixHex(0xc9b48a, 0xc2ad84, 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.3)), { n: 0.1, ns: 2.5 }));
    { const pts = []; for (let x = X0 + 0.5; x <= TOPP[0] - 0.3 + 1e-6; x += 0.2) pts.push(V3(x, 0, LANE)); TRACK(pts); }
    { const curve = new THREE.CatmullRomCurve3([V3(TOPP[1] + 0.3, 0, LANE), V3(4.5, 0, LANE), V3(7.4, 0, LANE), V3(8.0, 0, 2.5), V3(9.2, 0, 3.15), V3(14, 0, 3.4), V3(24, 0, 4.2), V3(36, 0, 6.5)], false, 'centripetal');
      const pts = curve.getSpacedPoints(260); TRACK(pts); bend.length = 0; pts.forEach((p) => { if (p.x > 4.4 && p.x < 9.8) bend.push({ x: p.x, z: p.z, y: groundAt(p.x, p.z) + 0.01 }); }); }
    bake(Wd, world, { mat: worldMat, cast: false });
    const T = [];
    [[-8.4, 6.2, 1.1], [-3.2, 7.6, 1.0], [2.2, 6.8, 1.2], [8.6, 5.6, 1.0], [13.5, 8.4, 1.3], [-6.0, 13, 1.4], [4.5, 15, 1.4], [16, 14, 1.5], [10, 21, 1.6], [-1, 22, 1.5]]
      .forEach(([x, z, sc], k) => tree(T, x, gy(x, z) - 0.05, z, sc, k));
    bake(T, world, { mat: worldMat, cast: false });
    // ---------- far off, so the horizon is never empty (#288) ----------
    // over the fields: low rolling hills and a far windmill; out to sea: green islands
    // and two sailing ships. All of it is far beyond where anyone walks, softened by the haze.
    const F = [];
    [[-14, 62, 20, 5], [12, 74, 26, 7], [40, 60, 22, 6], [66, 48, 24, 8], [86, 20, 18, 6], [30, 90, 30, 9], [-30, 86, 22, 6]].forEach(([x, z, r, h], i) =>
      F.push(part(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0x86b565, 0x7fae5e, 0x8fbb6c, 0x7aa65c][i % 4], { x, y: FOOT - 0.4, z, sy: h / r, n: 0.06, ns: 0.4 })));
    // (the little village and its church on the far hill were taken out, #299: the owner found them odd)
    // a far windmill on the hill at (12, 74)
    F.push(part(new THREE.CylinderGeometry(0.5, 0.75, 2.6, 8), 0xe9dfc8, { x: 8, y: FOOT + 7.0, z: 66 }), part(new THREE.SphereGeometry(0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x7a6048, { x: 8, y: FOOT + 8.3, z: 66 }));
    [0.5, 2.07, 3.64, 5.21].forEach((a) => F.push(part(new THREE.BoxGeometry(0.25, 2.2, 0.05), 0xb7a3d6, { x: 8 + Math.sin(a) * 1.1, y: FOOT + 8.0 + Math.cos(a) * 1.1, z: 65.3, rz: -a })));
    // islands out at sea
    [[-48, 28, 9, 2.2], [-72, 58, 14, 3.4], [-34, 86, 11, 2.6]].forEach(([x, z, r, h], i) => {
      F.push(part(new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), [0x84b363, 0x7aa65c, 0x8fbb6c][i], { x, y: -0.1, z, sy: h / r, sz: 0.6, n: 0.08 }));
      F.push(part(new THREE.SphereGeometry(r * 0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x6f9a52, { x: x + r * 0.3, y: -0.1, z: z - 1, sy: (h * 1.4) / (r * 0.5), sz: 0.6, n: 0.08 }));
    });
    bake(F, world, { mat: worldMat, cast: false });
    // two sailing ships, far out, riding the swell
    farShips.push(...[[-30, 20, 0.9, 0], [-58, 44, 1.1, 1]].map(([x, z, sc, k]) => {
      const sh = new THREE.Group(); sh.position.set(x, 0, z); sh.scale.setScalar(sc); sh.rotation.y = k ? Math.PI : 0.2; world.add(sh);
      const hull = new THREE.Shape(); hull.moveTo(-1.8, 0); hull.lineTo(1.6, 0); hull.lineTo(2.2, 0.6); hull.lineTo(-2.0, 0.6); hull.lineTo(-1.8, 0);
      const hg = new THREE.ExtrudeGeometry(hull, { depth: 0.8, bevelEnabled: false }); hg.translate(0, -0.25, -0.4);
      const Q = [part(hg, [0x6b4a3a, 0x5d7f86][k], { n: 0.08 }), part(new THREE.BoxGeometry(3.6, 0.05, 0.82), [0xe8a7b4, 0xf5d36b][k], { y: 0.12 })];
      [-0.9, 0.6].forEach((mx, j) => { const mh = j ? 3.2 : 2.6; Q.push(part(new THREE.CylinderGeometry(0.05, 0.06, mh, 5), DARKWOOD, { x: mx, y: 0.35 + mh / 2 }));
        [0.45, 0.72].forEach((f, q) => Q.push(part(new THREE.BoxGeometry(0.06, mh * 0.28, 1.2 - q * 0.25), 0xf6efe0, { x: mx + 0.05, y: 0.35 + mh * f, n: 0.04 }))); });
      bake(Q, sh); sh.userData.p = k * 2; return sh;
    }));

    // ---------- behind the slice (#332): the hill carries on and rounds off, so leaving the path never shows an edge ----------
    {
      const XA2 = X0, XB2 = XB, ZA2 = BACK - 34, nx2 = Math.round((XB2 - XA2) / 0.25), nz2 = 68;
      const g2 = new THREE.PlaneGeometry(XB2 - XA2, BACK - ZA2, nx2, nz2).rotateX(-Math.PI / 2); g2.translate((XA2 + XB2) / 2, 0, (ZA2 + BACK) / 2);
      const p2 = g2.attributes.position; for (let i = 0; i < p2.count; i++) p2.setY(i, backY(p2.getX(i), p2.getZ(i)));
      g2.computeVertexNormals();
      const B = [part(g2, GREEN, { n: 0.06, ns: 0.6 })];
      // the stone edge and the sea carry on behind too
      B.push(part(new THREE.BoxGeometry(0.3, FOOT + 1.2, BACK - ZA2), STONE, { x: X0 - 0.15, y: (FOOT - 1.2) / 2, z: (ZA2 + BACK) / 2, n: 0.12 }));
      // grass tufts and flowers behind the buildings, as in front
      const br = mulberry32(912), BR = (a, b) => a + br() * (b - a);
      for (let i = 0; i < 260; i++) {
        const x = BR(X0 + 0.3, X1 + 3), z = BR(BACK - 9, BACK - 0.1);
        B.push(part(new THREE.ConeGeometry(0.04, 0.1, 4), [0x7fae5e, 0x9cc479, 0x6e9e55, 0x88b766][i % 4], { x, y: backY(x, z) + 0.045, z }));
        if (i % 8 === 0) B.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i % 4], { x: x + 0.1, y: backY(x, z) + 0.12, z }));
      }
      // hedges round the fields, where the walk ends: lumpy and green, low enough to see over
      const hr = mulberry32(77), HR = (a, b) => a + hr() * (b - a);
      const hedge = (ax, az, bx, bz, gaps = []) => {
        const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.42);
        for (let i = 0; i <= n; i++) {
          const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n);
          if (gaps.some(([g0, g1]) => (ax === bx ? z : x) > g0 && (ax === bx ? z : x) < g1)) continue;
          const y = walkGround(x, z), r = HR(0.3, 0.4);
          B.push(part(new THREE.DodecahedronGeometry(r, 0), [0x6e9e55, 0x7aa65c, 0x648f4c, 0x7fae5e][i % 4], { x: x + HR(-0.06, 0.06), y: y + r * 0.7, z: z + HR(-0.08, 0.08), sy: HR(0.75, 0.95), ry: HR(0, 3), n: 0.12 }));
          if (i % 7 === 3) B.push(part(new THREE.SphereGeometry(0.05, 4, 3), [0xfff4d6, 0xe8a7b4][i % 2], { x, y: y + r * 1.25, z: z + (ax === bx ? 0 : (i % 2 ? 0.25 : -0.25)) }));
        }
      };
      hedge(X0 + 0.25, HEDGE_Z0, HEDGE_X1, HEDGE_Z0);
      hedge(X0 + 0.25, HEDGE_Z1, HEDGE_X1, HEDGE_Z1);
      hedge(HEDGE_X1, HEDGE_Z0, HEDGE_X1, HEDGE_Z1, [[GATE_Z - 0.75, GATE_Z + 0.75]]);
      // a five-bar wooden gate where the cart track leaves through the hedge (closed: the walk ends here)
      { const gx = HEDGE_X1, y0 = walkGround(gx, GATE_Z);
        [-0.68, 0.68].forEach((dz) => B.push(part(new THREE.BoxGeometry(0.1, 0.95, 0.1), DARKWOOD, { x: gx, y: y0 + 0.47, z: GATE_Z + dz })));
        for (let r = 0; r < 5; r++) B.push(part(new THREE.BoxGeometry(0.04, 0.05, 1.26), [WOOD, PLANK][r % 2], { x: gx, y: y0 + 0.18 + r * 0.15, z: GATE_Z }));
        B.push(part(new THREE.BoxGeometry(0.04, 0.05, 1.5), WOOD, { x: gx, y: y0 + 0.5, z: GATE_Z, rx: 0.52 })); }
      bake(B, world, { mat: worldMat, cast: false });
      const T2 = []; BACK_TREES.forEach(([x, z, sc], k) => tree(T2, x, backY(x, z) - 0.05, z, sc, k + 1)); bake(T2, world, { mat: worldMat, cast: false });
    }
    // the sea on the left carries on in front as well
    const front = new THREE.Mesh(new THREE.PlaneGeometry(300, 340).rotateX(-Math.PI / 2), seaMat); front.position.set(X0 - 150.3, -0.02, FRONT + 170); world.add(front);
  }
  // the lesson's cut-away pieces, put away while walking
  const cutaway = [wheel, seaCut, ...drops];

  // ---------- open walking (#332): everything solid that the walker goes round ----------
  // Circles, boxes and thick lines on the ground, with their heights for the camera (water has none: the camera may
  // pass over it). Measured from the models in parts.js at the sizes used here.
  const SHAPES = [];
  const scirc = (x, z, r, y1, y0 = -20) => SHAPES.push({ kind: 'c', x, z, r, y0, y1 });
  const sbox = (x, z, hx, hz, y1, ry = 0, y0 = -20) => SHAPES.push({ kind: 'b', x, z, hx, hz, ry, y0, y1 });
  const wet = (o) => SHAPES.push({ ...o, y0: -20, y1: undefined });
  sbox(-9.6, -0.48, 0.92, 0.75, FOOT + 1.9);                          // the furnace house (with its door frame)
  scirc(-9.6 + 0.55, -0.85, 0.3, FOOT + 3.7);                         // its chimney
  scirc(-10.95, 0.45, 0.62, FOOT + 0.55);                             // the fuel heap
  scirc(X0 + 0.25, -0.6, 0.12, FOOT + 0.3);                           // the bollard where the barge ties up
  sbox(-4.6, -0.75, 1.15, 0.86, base(-4.6) + 2.9);                    // the cottage, 1.3 times its town size
  sbox(-4.275, 0.24, 0.33, 0.17, base(-4.6) + 0.15);                  // its stone step
  sbox(-7.6, -0.3, 0.67, 0.47, FOOT + 0.45);                          // the hen run
  [-6.6, -2.9, 4.4, 7.4].forEach((x) => scirc(x, 2.0, 0.08, base(x) + 1.45));   // the lamps
  scirc(WMX, WMZ, 1.0, base(WMX) + 5.2);                              // the windmill's tower
  // the top pond, either side of the footbridge, and the footbridge's posts
  wet({ kind: 'b', x: (TOPP[0] + TOPP[1]) / 2, z: (BACK + 0.6 + LANE - 0.46) / 2, hx: (TOPP[1] - TOPP[0]) / 2, hz: (LANE - 0.46 - BACK - 0.6) / 2 });   // (#363: the bridge's whole width, so you don't catch on its corners; its posts stand outside where your legs go)
  wet({ kind: 'b', x: (TOPP[0] + TOPP[1]) / 2, z: (LANE + 0.46 + FRONT + 0.02) / 2, hx: (TOPP[1] - TOPP[0]) / 2, hz: (FRONT + 0.02 - LANE - 0.46) / 2 });
  // the spring, the stream down to the bottom pond, and the bottom pond
  wet({ kind: 'c', x: SPRING.x, z: SPRING.z, r: 0.42 });
  { let px = SPRING.x, pz = SPRING.z; for (let x = SPRING.x + 0.5; x <= BOTP[0] + 0.2; x += 0.5) { const z = SPRING.z + Math.sin(x * 1.3) * 0.08; wet({ kind: 's', ax: px, az: pz, bx: x, bz: z, r: 0.24 }); px = x; pz = z; } }
  wet({ kind: 'b', x: (BOTP[0] + BOTP[1]) / 2, z: (BACK + 0.6 + FRONT + 0.02) / 2, hx: (BOTP[1] - BOTP[0]) / 2, hz: (FRONT + 0.02 - BACK - 0.6) / 2 });
  sbox(WATX, WATZ, 0.53, 0.63, base(WATX) + 2.0);                     // the watermill
  scirc(WATX, WATZ + 0.9, 0.5, base(WATX) + 1.0);                     // its wheel, in the stream
  // trees: the canopy hangs at face height, so the walker goes round it
  const treeAt = (x, z, sc, y) => scirc(x, z, 0.46 * sc, y + 1.6 * sc);   // (the crown, at body height: its real width, #337)
  [[-7.75, -1.6, 1.1], [-2.6, -1.7, 0.9], [4.3, -1.7, 1.0], [11.0, -1.5, 1.0], [-6.2, -1.75, 0.8]].forEach(([x, z, sc]) => treeAt(x, z, sc, base(x)));
  [[-8.4, 6.2, 1.1], [-3.2, 7.6, 1.0], [2.2, 6.8, 1.2], [8.6, 5.6, 1.0], [13.5, 8.4, 1.3]].forEach(([x, z, sc]) => treeAt(x, z, sc, frontY(x, z)));
  [[-9, -6, 1.4], [1, -7, 1.4], [12, -6, 1.4], ...BACK_TREES].forEach(([x, z, sc]) => treeAt(x, z, sc, backY(x, z)));
  // the hedges and the gate (outside the walk's edge, but the camera keeps out of them too)
  // (as tall as the hedge itself, which follows the ground)
  SHAPES.push({ kind: 'b', x: (X0 + HEDGE_X1) / 2, z: HEDGE_Z0, hx: (HEDGE_X1 - X0) / 2, hz: 0.4, ry: 0, y0: -20, y1: 0, hedge: true }, { kind: 'b', x: (X0 + HEDGE_X1) / 2, z: HEDGE_Z1, hx: (HEDGE_X1 - X0) / 2, hz: 0.4, ry: 0, y0: -20, y1: 0, hedge: true }, { kind: 'b', x: HEDGE_X1, z: 0, hx: 0.4, hz: HEDGE_Z1, ry: 0, y0: -20, y1: 0, hedge: true });
  // the people (each about a shoulder's width), added once they're made, below
  // (#483) someone indoors isn't in the way; someone walking home is one of the movers instead, so they never pin you
  const goneOrGoing = new Set();
  const personAt = (o, r = 0.28) => SHAPES.push({ kind: 'c', body: true, get x() { return o.position.x; }, get z() { return o.position.z; }, r, y0: -20, get y1() { return o.position.y + 1.1; }, get off() { return goneOrGoing.has(o); } },
    // (#338) a little more room for the camera alone, so it never comes near enough to see into anyone
    { kind: 'c', get x() { return o.position.x; }, get z() { return o.position.z; }, r: r + 0.18, y0: -20, get y1() { return o.position.y + 1.3; }, cam: true, person: true, get off() { return o.visible === false; } });

  // ---------- the visitor's own walker, as chosen on the intro card (#333) ----------
  let myLook = null;
  const walkerGroup = new THREE.Group(); walkerGroup.visible = false; scene.add(walkerGroup);
  let walkerBody = null;
  function dressWalker(w) {
    myLook = w; if (walkerBody) walkerGroup.remove(walkerBody);
    // built with legs and arms of their own, so they swing as the walker goes (#332)
    const wk = makeWalker(personOf(w), SCALE); walkerBody = wk.g; walkerBody.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.self = true; } });
    walkerGroup.add(walkerBody); walkerGroup.userData.gait = wk.gait; walkerGroup.userData.stride = wk.stride;
    walkerBody.add(sack);   // the flour sack goes with whichever walker you are (#351)
    carryArm = wk.setCarry; carryArm(sack.visible);
  }
  let carryArm = () => {};
  // (#351) while the flour errand is on, until the children take it, your walker carries the miller's kind of flour sack
  // (#166: a plump hessian sack with a tied neck) slung over the shoulder and down the back, held by its neck in the raised
  // hand like the miller's (her note); the other arm swings as before.
  const sack = new THREE.Group(); sack.visible = false;
  // (just where the miller's sits: over the right shoulder and down the back, its tied neck in the raised hand)
  bake([part(new THREE.SphereGeometry(0.22, 9, 7), 0xd9c39a, { x: 0.34, y: 0.93, z: -0.22, sx: 0.9, sy: 1.05, sz: 1.2, rx: 0.5, n: 0.16, ns: 8 }),
    part(new THREE.CapsuleGeometry(0.05, 0.16, 3, 6), 0xc9b48a, { x: 0.3, y: 1.05, z: -0.02, rx: Math.PI / 2 - 0.3 }), part(new THREE.TorusGeometry(0.045, 0.011, 3, 8), 0x8a6a4e, { x: 0.27, y: 1.06, z: 0.06 })], sack);
  sack.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.self = true; } });
  dressWalker(READY[0]);   // until the page dresses them as chosen
  // life on the hill while walking about (#469): flowers, butterflies, grasshoppers, dandelions, sheep, frogs, washing day
  // (#483) the day's rhythm: the light's own time of day ('morning' by day, 'golden', 'night'), lines read to screen
  // readers for what happens without a tap (from the lesson file's roam.notices), the owl's perch on the end of the
  // windmill's stage beam on the furnace house side (below and behind the sails' sweep), and who else is walking about
  const tod = () => { const k = lightKey(); return k === 'golden' || k === 'night' ? k : 'morning'; };
  const tellOf = (key) => { const t = lesson.roam && lesson.roam.notices && lesson.roam.notices[key]; if (t) say(t); };
  const life = createHillLife({ world, shapes: SHAPES, ground: walkGround, LANE, FRONT, BACK, X0, X1, PH,
    POND_Y: (x) => (x < 5 ? PEAK - 0.062 : FOOT - 0.062), walking: () => walk.on, me: () => me(), camera,
    getKey: () => (night > 0.5 ? 'night' : 'day'), getWind: () => S.wind * weather.now.wind, isClear: () => weather.clear,
    getTod: tod, say: tellOf, OWL: [WMX - 0.84 * WMS, base(WMX) - 0.05 + 1.362 * WMS, WMZ] });
  // (#471) the weather of the day, the whole town's: rain rings on the ponds and the sea, puddles on the cart track, a
  // rainbow far out over the sea, mist lying low over the fields past the hedges and over the sea
  const weather = createWeather({ scene, camera, groundAt: walkGround,
    puddles: [[-8.9, 1.45, 0.26, 0.3], [-11.0, 1.6, 0.22, -0.4], [2.5, 1.5, 0.22, 0.8], [11.6, 3.3, 0.26, 0.1]],
    rainbow: { x: -78, y: -4, z: 8, r: 30, ry: Math.PI / 2 },
    mistSpots: [[-22, 0, 0, 12], [-26, 0, 16, 14], [-20, 0, -13, 12], [-6, 0, 15, 11], [6, 0, 14, 11], [17, 0, 12, 10], [-4, 0, -13, 10], [8, 0, -13, 10], [19, 0, -4, 9]],
    onWater: (x, z) => x < X0 - 0.3 || (Math.abs(z - 0.3) < 1.8 && (inPond(x, [TOPP[0] + 0.1, TOPP[1] - 0.1]) || inPond(x, [BOTP[0] + 0.1, BOTP[1] - 0.1])) && Math.abs(z - LANE) > 0.5),
    waterY: (x, z) => (x < X0 - 0.3 ? 0.02 : x < 5 ? PEAK - 0.07 : FOOT - 0.06) });
  window.__hillWeather = weather;
  // (#472) a curio, hidden somewhere different each visit, never marked: round the hill, the cottage garden and the
  // fields, each spot measured clear of everything solid and reachable on foot
  // (#472) the spots: by the front hedge, by the gate, under the tree behind the top pond, by the furnace house, in
  // front of the bottom pond, by the cottage, by the back hedge, and beside the windmill; every one reached by a path
  // from where you arrive and seen from where you can stand nearby
  const CURIO_SPOTS = [[0, 8.3], [13.2, 4.4], [-1.2, -4.4], [-10.6, 1.2], [9.3, 2.6], [-6.4, 1.2], [-6, -8.3], [2.6, -1.6]];
  const curio = createCurioSpot({ parent: world, groundAt: walkGround, spots: CURIO_SPOTS, mat: worldMat });
  window.__hillCurio = curio;
  const walk = createOpenWalk({ camera, controls, shapes: SHAPES, bounds: WB, groundAt: walkGround, walker: walkerGroup, eye: () => eyeOf(myLook), speed: 1.4, radius: 0.19,   // brisk: 1.1 felt slow (#332)
    movers: () => [...hens.filter((h) => h.g.visible && !h.home).map((h) => ({ x: h.g.position.x, z: h.g.position.z, r: 0.14 })), ...life.movers()] });
  // where the visitor is, for people who turn to look at them (through your eyes, that's the camera)
  const me = () => (walk.on ? walkerGroup.position : camera.position);
  const planks = null;
  // who's here: the Millwright, and four people who can be talked to (their words come from the lesson file)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const roamSpots = {}, roamHits = [];
  function spot(id, follow, r = 0.3, y = 0.68, len = 0.85) {
    const hit = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), pickMat); hit.position.y = y; hit.userData.roam = id; follow.add(hit); roamHits.push(hit);
    if (!roamSpots[id]) roamSpots[id] = { id, follow, off: new THREE.Vector3(0, 0.95, 0), hit, near: 0.5, pos: new THREE.Vector3() };
  }
  spot('keeper', keeper.g, 0.36, 0.7, 0.8);
  spot('furnacekeeper', worker); spot('watermiller', watermiller); spot('miller', miller);
  spot('children', kidA); spot('children', kidB);    // either child answers for both
  spot('washer', life.washer.g);
  // (#483) the beekeeper and the hedge mender say a line each; the owl plays a little surprise
  spot('beekeeper', life.beekeeper.g); spot('hedgemender', life.mender.g);
  spot('owl', life.owl, 0.17, 0.12, 0.1); roamSpots.owl.off.set(0, 0.32, 0);
  life.hiveHits.forEach((h) => roamHits.push(h));
  window.__hillLife = life; setTimeout(() => { window.__hillWalk = walk; window.__hillCam = camera; });   // for checking
  // nobody walks through people
  personAt(keeper.g, 0.36); personAt(worker); personAt(watermiller); personAt(miller); personAt(kidA, 0.34); personAt(kidB);
  // the Millwright waits on the windmill's flat top, just across the footbridge, so you meet her on level ground
  // (#288: at the top of the slope you looked up at her from below). She stands 0.9 back from the path, 0.45 from the
  // footbridge's nearest post, 0.4 from the top pond's edge and 0.7 clear of the windmill's tower, with the miller 2 away.
  const ROAM_KEEPER = V3(1.55, base(1.55), 0.5);
  const _head = new THREE.Vector3();
  // people turn to face the visitor while talking, and turn their way a little as the visitor passes (as on the quay)
  const angTo = (a, b, kk) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * kk;
  let attendId = null;
  const ATTEND = [['watermiller', watermiller], ['miller', miller], ['children', kidA], ['children', kidB]].map(([id, o]) => ({ id, o, rest: o.rotation.y, env: 0 }));
  const _wp = new THREE.Vector3();
  function attendUpdate(dt) {
    const cp = me();
    for (const a of ATTEND) {
      if (goneOrGoing.has(a.o)) { a.env = 0; continue; }     // (#483) walking home, or indoors
      a.o.getWorldPosition(_wp);
      const d = Math.hypot(cp.x - _wp.x, cp.z - _wp.z);
      const goal = attendId === a.id ? 1 : d < 3.2 ? 0.7 * smooth((3.2 - d) / 1.2) : 0;
      a.env += (goal - a.env) * Math.min(1, dt * (goal > a.env ? 2.6 : 1.4));
      const base0 = a.id === 'watermiller' ? a.o.rotation.y : a.rest;   // the watermiller keeps her own small sway underneath
      a.o.rotation.y = a.env > 0.002 ? angTo(base0, Math.atan2(cp.x - _wp.x, cp.z - _wp.z), a.env) : base0;
    }
    updateHen(dt, performance.now() / 1000);
    homeUpdate(dt, performance.now() / 1000);
    // the furnace-keeper keeps shovelling, but looks up when spoken to
    if (attendId === 'furnacekeeper') { const want = Math.atan2(cp.x - worker.position.x, cp.z - worker.position.z); worker.rotation.y = angTo(worker.rotation.y, want, Math.min(1, dt * 4)); worker.rotation.x = 0; lump.visible = false; }
    // the Millwright turns towards the visitor
    keeper.g.rotation.y = angTo(keeper.g.rotation.y, Math.atan2(cp.x - keeper.g.position.x, cp.z - keeper.g.position.z), Math.min(1, dt * 3));
  }
  // ---------- (#483) the day's rhythm: the children go home and the miller takes his last sack in ----------
  // At golden hour and at night (while walking about only) the two children walk round to the cottage's door and go in,
  // one after the other, and the miller carries his sack in at the windmill's door; when day comes they come back out the
  // same way. Each door is a leaf over the painted one that swings inward on a dark doorway, only while walking about.
  // The routes: the children along z 1.02 in front of the loaf's table (0.22 clear of it, and 0.43 from the lamplighter's way along the path, so they pass), 0.65 clear of the cottage's
  // corner, then straight up onto the step and in; the miller round in front of the windmill (0.45 clear of its base) to
  // its door. They wait while you (or anyone else walking) stand where their next step would bring them closer.
  function makeDoor(parent, { x, y, z, w, h, depth, col, rx = 0 }) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = rx; parent.add(g);
    const dark = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), new THREE.MeshBasicMaterial({ color: 0x241c16 })); g.add(dark);
    const hinge = new THREE.Group(); hinge.position.set(-w / 2, 0, depth / 2 + 0.011); g.add(hinge);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, h - 0.01, 0.02), new THREE.MeshLambertMaterial({ color: col })); leaf.position.x = w / 2; leaf.castShadow = true; hinge.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 4), new THREE.MeshLambertMaterial({ color: 0xc9a454 })); knob.position.set(w - 0.07, -0.02, 0.02); hinge.add(knob);
    g.visible = false;
    const d = { open: 0, want: 0 };
    d.update = (dt) => { g.visible = walk.on; d.open += (d.want - d.open) * Math.min(1, dt * (reduced ? 1.5 : 3)); hinge.rotation.y = d.open * 1.45; };
    d.snap = () => { d.open = d.want = 0; hinge.rotation.y = 0; };
    return d;
  }
  const cotG = new THREE.Group(); cotG.position.set(-4.6, base(-4.6), -0.75); cotG.scale.setScalar(1.3); scene.add(cotG);
  const cotDoor = makeDoor(cotG, { x: 0.25, y: 0.48, z: 0.659, w: 0.3, h: 0.8, depth: 0.034, col: 0x6f8f86 });
  const millDoor = makeDoor(mill.g, { x: 0, y: 0.6, z: 0.776, w: 0.34, h: 0.74, depth: 0.072, col: DARKWOOD, rx: -0.06 });
  const onStep = (x, z) => (x > -4.6 && x < -3.95 && z > 0.06 && z < 0.39 ? 0.078 : 0);
  const HOMERS = [
    { o: kidA, id: 'children', r: 0.18, door: cotDoor, inZ: 0.0, speed: 0.55, pts: [[-6.3, 0.65], [-5.8, 1.02], [-4.35, 1.02], [-4.275, 0.62], [-4.275, 0.3], [-4.275, -0.12]] },
    { o: kidB, id: 'children', r: 0.18, door: cotDoor, inZ: 0.0, speed: 0.55, pts: [[-6.5, 0.05], [-6.3, 0.7], [-5.8, 1.02], [-4.35, 1.02], [-4.275, 0.62], [-4.275, 0.3], [-4.275, -0.12]] },
    { o: miller, id: 'miller', r: 0.24, door: millDoor, inZ: 0.36, speed: 0.5, pts: [[3.55, 0.45], [3.38, 0.66], [3.25, 0.88], [2.6, 0.95], [2.6, 0.62], [2.6, 0.18]] },
  ].map((m) => {
    const P = m.pts.map(([x, z]) => new THREE.Vector2(x, z)), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
    return { ...m, P, cum, L: cum[cum.length - 1], s: 0, dir: 0, rest: m.o.rotation.y, wait: 0 };
  });
  // (#486, #487) at golden hour the path's lamps light by themselves, one by one down the hill, nearest the windmill
  // first (the windmill's power, as in the lesson), a few seconds after you arrive or after golden hour begins. Off again by day.
  const eveLamps = [0, 0, 0, 0];
  const LAMP_DELAY = LAMP_XS.map((x) => 4 + Math.abs(x - 3.05) * 0.45);     // about 4.6 s, 5.9, 6.7 and 8.4 after
  const dusk = { t: -1 };
  function lampsUpdate(dt) {
    const now = tod();
    if (now === 'morning') { dusk.t = -1; eveLamps.fill(0); return; }
    if (dusk.t < 0) dusk.t = 0;
    dusk.t += dt * (reduced ? 0.6 : 1);
    LAMP_DELAY.forEach((d, i) => { if (now === 'night' || dusk.t > d) eveLamps[i] = 1; });
  }
  const homerAt = (m, s) => { s = clamp(s, 0, m.L); let i = 1; while (i < m.cum.length - 1 && m.cum[i] < s) i++; const k = (s - m.cum[i - 1]) / ((m.cum[i] - m.cum[i - 1]) || 1); return [m.P[i - 1].x + (m.P[i].x - m.P[i - 1].x) * k, m.P[i - 1].y + (m.P[i].y - m.P[i - 1].y) * k, i]; };
  // the miller steps up onto the windmill's stone base just before its door
  const homerY = (m, x, z) => base(x) + (m.o === miller ? (m.door === millDoor && z < 0.66 ? -0.05 + 0.2 * smooth((0.66 - z) / 0.12) : 0) : onStep(x, z));
  function homerPlace(m) {
    const [x, z, i] = homerAt(m, m.s), o = m.o;
    o.position.set(x, homerY(m, x, z), z);
    const going = m.dir > 0, a = m.P[going ? i - 1 : i], b = m.P[going ? i : i - 1];
    if (m.dir) o.rotation.y = Math.atan2(b.x - a.x, b.y - a.y);
    o.visible = z > m.inZ;
  }
  // who walks home now (the lamplighter and the hill's other walkers keep clear of them)
  function homeMovers() { return HOMERS.filter((m) => m.dir).map((m) => ({ x: m.o.position.x, z: m.o.position.z, r: m.r })); }
  const wantsOut = (m) => tod() === 'morning' || (m.id === 'children' && sack.visible);
  // (#485) arriving at golden hour, you still see them go in: the hens after about 8 s, the children after 16, the
  // miller after 26 (she'd otherwise have found them already indoors). Arriving at night, they're already in.
  let sinceArrive = 99;
  const goInAfter = (m) => (m.o === miller ? 26 : 16);
  function homeUpdate(dt, t) {
    sinceArrive += dt;
    cotDoor.want = millDoor.want = 0;
    for (const m of HOMERS) {
      const out = wantsOut(m), inside = m.s >= m.L - 1e-3;
      if (!m.dir && attendId === m.id) continue;          // never while you're talking to them
      if (!m.dir) {
        if (!out && !inside) {
          if (sinceArrive < goInAfter(m)) continue;
          // the second child waits until the first is through the door
          if (m.o === kidB && HOMERS[0].s < HOMERS[0].L - 1e-3) continue;
          m.dir = 1; goneOrGoing.add(m.o); walk.rebuild();
        } else if (out && inside) {
          if (m.o === kidA && HOMERS[1].s > HOMERS[1].L - 0.9) continue;   // last in, first out
          if (m.o === kidB && HOMERS[0].dir > 0) continue;
          m.dir = -1; m.wait = 0;
        } else continue;
      }
      // the door opens as they come up to it, and closes behind them
      const [x0, z0] = homerAt(m, m.s), nearDoor = Math.abs(z0 - m.inZ) < 0.55 && m.s > m.L * 0.5;
      if (nearDoor) m.door.want = 1;
      if (m.door.open < 0.7 && nearDoor && ((m.dir > 0 && z0 < m.inZ + 0.25) || m.dir < 0)) { homerPlace(m); continue; }   // waits for it to open
      const v = m.speed * (reduced ? 0.55 : 1) * dt, ns = clamp(m.s + v * m.dir, 0, m.L), [nx, nz] = homerAt(m, ns);
      const w = walk.on ? walkerGroup.position : null;
      const blockers = [...(w ? [{ x: w.x, z: w.z, r: 0.24 }] : []), ...life.movers(), ...HOMERS.filter((o) => o !== m && o.dir && o.o.visible).map((o) => ({ x: o.o.position.x, z: o.o.position.z, r: o.r }))];
      const inWay = blockers.some((b) => { const dn = Math.hypot(nx - b.x, nz - b.z); return dn < b.r + m.r && dn < Math.hypot(x0 - b.x, z0 - b.z); });
      if (inWay) { m.wait += dt; } else { m.wait = 0; m.s = ns; }
      homerPlace(m);
      if (!reduced && !inWay) m.o.position.y += Math.abs(Math.sin(t * 7.5 + (m.o === kidB ? 1 : 0))) * 0.018;
      if ((m.dir > 0 && m.s >= m.L - 1e-3) || (m.dir < 0 && m.s <= 1e-3)) {
        const back = m.dir < 0; m.dir = 0;
        if (back) { m.o.rotation.y = m.rest; goneOrGoing.delete(m.o); m.o.visible = true; }
        else m.o.visible = false;
        walk.rebuild();
      }
    }
    cotDoor.update(dt); millDoor.update(dt); lampsUpdate(dt);
  }
  window.__hillHome = { HOMERS, cotDoor, millDoor, SHAPES, dusk, eveLamps, get hens() { return hens; }, homeMovers };   // for checking
  // as the time of day has them on arriving (nobody's watching yet)
  function homeSettle() {
    sinceArrive = 0;
    // the lamps as the time of day has them: lit at night, unlit by day and on arriving at golden hour (they light soon after)
    const nightNow = tod() === 'night';
    dusk.t = nightNow ? 99 : -1; eveLamps.fill(nightNow ? 1 : 0);
    for (const m of HOMERS) {
      const out = wantsOut(m) || tod() === 'golden'; m.dir = 0; m.wait = 0; m.door.snap();
      m.s = out ? 0 : m.L; homerPlace(m); m.o.visible = out;
      if (out) { m.o.rotation.y = m.rest; goneOrGoing.delete(m.o); } else goneOrGoing.add(m.o);
    }
  }
  // and as the lesson begins: anyone on their way finishes it at once (the lesson keeps them as the evening left them)
  function homeFinish() {
    for (const m of HOMERS) {
      if (!m.dir) continue;
      const back = m.dir < 0; m.dir = 0; m.door.snap(); m.s = back ? 0 : m.L; homerPlace(m);
      if (back) { m.o.rotation.y = m.rest; m.o.visible = true; goneOrGoing.delete(m.o); } else m.o.visible = false;
    }
  }

  // ---------- the flour errand (#283, #289, #291): the cottage's three hens, their run, and the reward ----------
  // The hens live in a little fenced run to the left of the cottage, with a henhouse at its back and a gate in its
  // front. Once the visitor has taken the miller's flour and comes down off the windmill's top (past x -2), all three
  // slip out of the gate, one after another, and wander off to hide in three different places (#292: lined up on the
  // path they were too easy): one round the back of the cottage, one out in the field in front of the path, and one up
  // the slope by the top pond, under a tree. One tap on a hen sends her all the way home, back the way she came.
  // Routes checked by a small calculation (#293: a hen first cut through the cottage's back corner, which was routed
  // against the cottage's town size; on the hill it is 1.3 times as big, x -5.74 to -3.46 and z -1.6 to 0.1). A hen is
  // about 0.24 across; every route keeps at least 0.13 clear of the cottage and its step, the trees, the lamps, the
  // children, the furnace house, the run's fence, the top pond and the hill's back edge:
  //  hen 0, behind the cottage (-4.0, -1.95): along the path to (-3.1, 1.2), down the cottage's path-side (x -3.05,
  //    0.4 from its wall) and round behind it at z -1.95 (0.35 behind its back wall, 0.25 inside the hill's edge);
  //    the gap on the other side, between the cottage and the tree at (-6.2, -1.75), is too narrow for a hen;
  //  hen 1, in the field (-6.0, 4.6): by (-7.2, 1.3) and (-7.0, 3.0), 0.45 from the lamp at (-6.6, 2.0); the field is
  //    part of the walking world, so she only shows while walking;
  //  hen 2, by the top pond (-1.9, -0.9): along the path to (-3.0, 1.35), then (-2.6, 0.2) to 0.4 from the pond's edge.
  // No route passes another hen's hiding place. Getting out, they set off a second apart: watched in the game, they
  // never come closer than 0.54. Going home they go one at a time: a shooed hen waits at her hiding place until no
  // other hen is on the move (watched with all three shooed at once: never closer than 0.47, none touching the cottage).
  // The run (#293: a little bigger, 1.3 by 0.9, so each hen has her own corner with a clear way to it): x -8.25 to -6.95,
  // z -0.75 to 0.15, 0.45 from the furnace house's base and 0.29 from the second child. The henhouse sits in its back
  // left corner; the gate is in the middle of its front. Coming home, a hen goes through the gate to just inside it, then
  // straight to her own corner: none of those lines passes another hen's corner (the nearest is 0.37 away).
  const RUN = V3(-7.6, base(-7.6), -0.3), RX = 0.65, RZ = 0.45;
  const GATE = V3(-7.6, base(-7.6), RUN.z + RZ + 0.3), ENTRY = V3(-7.6, base(-7.6), RUN.z + RZ - 0.1);
  {
    const H = [], fy = RUN.y, post = (x, z) => H.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 5), 0x9a7650, { x, y: fy + 0.18, z }));
    for (let i = 0; i <= 8; i++) { const x = RUN.x - RX + i * (2 * RX / 8); post(x, RUN.z - RZ); if (Math.abs(x - RUN.x) > 0.16) post(x, RUN.z + RZ); }
    for (let i = 1; i < 5; i++) [-RX, RX].forEach((dx) => post(RUN.x + dx, RUN.z - RZ + i * (2 * RZ / 5)));
    [0.12, 0.28].forEach((h) => {
      H.push(part(new THREE.BoxGeometry(2 * RX, 0.025, 0.02), 0xb08a5e, { x: RUN.x, y: fy + h, z: RUN.z - RZ }));
      [-1, 1].forEach((sd) => H.push(part(new THREE.BoxGeometry(RX - 0.16, 0.025, 0.02), 0xb08a5e, { x: RUN.x + sd * (0.16 + (RX - 0.16) / 2), y: fy + h, z: RUN.z + RZ })));
      [-RX, RX].forEach((dx) => H.push(part(new THREE.BoxGeometry(0.02, 0.025, 2 * RZ), 0xb08a5e, { x: RUN.x + dx, y: fy + h, z: RUN.z })));
    });
    // the henhouse in the back left corner
    const HX = RUN.x - 0.3, HZ = RUN.z - 0.3;
    // (#483) its pop-hole is a hen's size, with a little ramp of slatted plank up to it, for going in at golden hour
    H.push(part(new THREE.BoxGeometry(0.42, 0.28, 0.24), 0xc46f63, { x: HX, y: fy + 0.2, z: HZ, n: 0.1 }), part(new THREE.BoxGeometry(0.14, 0.15, 0.02), 0x2b211a, { x: HX, y: fy + 0.135, z: HZ + 0.121 }));
    H.push(part(new THREE.BoxGeometry(0.13, 0.012, 0.25), 0xb08a5e, { x: HX, y: fy + 0.034, z: HZ + 0.125 + 0.12, rx: 0.25 }));
    for (let r = 0; r < 4; r++) H.push(part(new THREE.BoxGeometry(0.13, 0.01, 0.012), 0x8a6a4e, { x: HX, y: fy + 0.052 - r * 0.014, z: HZ + 0.16 + r * 0.055 }));
    const roof = new THREE.Shape(); roof.moveTo(-0.26, 0); roof.lineTo(0.26, 0); roof.lineTo(0, 0.16); roof.lineTo(-0.26, 0);
    const rg = new THREE.ExtrudeGeometry(roof, { depth: 0.3, bevelEnabled: false }); rg.translate(0, 0, -0.15); H.push(part(rg, 0x7f6c9e, { x: HX, y: fy + 0.34, z: HZ, n: 0.1 }));
    H.push(part(new THREE.BoxGeometry(2 * RX - 0.04, 0.01, 2 * RZ - 0.04), 0xc9b48a, { x: RUN.x, y: fy + 0.006, z: RUN.z, n: 0.18 }));
    bake(H, scene);
  }
  const HEN_COLS = [[0xb5652e, 0x9a5428, 0x8a4a22], [0xf2ede2, 0xdcd5c6, 0xc9c2b2], [0x8f8a86, 0x77726e, 0x5f5a56]];   // brown, white, speckled grey
  // each hen's own corner of the run (front right, front left, back right), clear of the henhouse and 0.08 or more inside the fence
  const HEN_HOME = [V3(0.4, 0, 0.25), V3(-0.45, 0, 0.17), V3(0.25, 0, -0.2)];   // (#483: the second a step from the henhouse's new ramp)
  const HEN_SPOT = [V3(-4.0, 0, -1.95), V3(-6.0, 0, 4.6), V3(-1.9, 0, -0.9)];
  // the way out from the gate to each hiding place (home is the same way back)
  const HEN_OUT = [[V3(-7.0, 0, 1.1), V3(-3.1, 0, 1.2), V3(-3.05, 0, -0.25), V3(-3.1, 0, -1.95)], [V3(-7.2, 0, 1.3), V3(-7.0, 0, 3.0)], [V3(-7.0, 0, 1.1), V3(-3.0, 0, 1.35), V3(-2.6, 0, 0.2)]];
  const HEN_WAY = HEN_OUT.map((w) => [...w].reverse());
  // the ground under a hen: the hill, the path (and the footbridge), or the land in front while walking
  const henY = (p) => (p.z > FRONT ? FOOT + (base(Math.min(p.x, X1)) - FOOT) * (p.z - FRONT < 2.6 ? 1 : Math.max(0.1, 1 - smooth((p.z - FRONT - 2.6) / 8.4) * 0.9)) : Math.abs(p.z - LANE) < 0.45 ? walkY(p.x) : base(p.x));
  const onGround = (p) => { const q = p.clone(); q.y = henY(q); return q; };
  const hens = HEN_COLS.map((col, i) => {
    const g = new THREE.Group(); scene.add(g);
    const wings = [-1, 1].map((sd) => { const w = new THREE.Group(); w.position.set(0, 0.13, sd * 0.07); g.add(w); return w; });
    bake([part(new THREE.SphereGeometry(0.1, 8, 6), col[0], { y: 0.13, sx: 1.25, sz: 0.85, n: 0.12 }), part(new THREE.SphereGeometry(0.055, 7, 5), col[0], { x: 0.1, y: 0.23 }),
      part(new THREE.ConeGeometry(0.018, 0.04, 4), 0xf0c24a, { x: 0.155, y: 0.225, rz: -Math.PI / 2 }), part(new THREE.BoxGeometry(0.04, 0.035, 0.012), 0xd9433a, { x: 0.1, y: 0.285 }),
      part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.135, y: 0.24, z: 0.035 }), part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.135, y: 0.24, z: -0.035 }),
      part(new THREE.ConeGeometry(0.05, 0.11, 4), col[2], { x: -0.13, y: 0.2, rz: 0.9 }),
      ...[-0.03, 0.03].map((dz) => part(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 4), 0xf0c24a, { y: 0.035, z: dz }))], g);
    wings.forEach((w) => bake([part(new THREE.SphereGeometry(0.06, 6, 4), col[1], { sx: 1.4, sy: 0.5, sz: 0.4 })], w));
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), pickMat); hit.position.y = 0.15; hit.userData.roam = 'hen:' + i; g.add(hit); roamHits.push(hit);
    return { g, wings, i, home: true, route: null, t: 0, flap: 0, delay: 0, ph: i * 1.7, mv: null, inside: false, scared: false, settleT: 0 };
  });
  const homeAt = (h) => RUN.clone().add(HEN_HOME[h.i]);
  const wayHome = (h) => [...HEN_WAY[h.i], GATE, ENTRY, homeAt(h)];
  const hs = { on: false, loose: false, onLoose: null }, henQueue = [];
  function henAtHome(h) { h.g.position.copy(homeAt(h)); h.g.rotation.y = 0.8 + h.i * 1.9; h.home = true; h.route = null; h.mv = null; h.inside = false; h.scared = false; const q = henQueue.indexOf(h); if (q >= 0) henQueue.splice(q, 1); }
  function henRun(h, pts, delay = 0) { h.route = [h.g.position.clone(), ...pts.map(onGround)]; h.t = 0; h.delay = delay; h.flap = 1; }
  hens.forEach(henAtHome);
  function updateHen(dt, t) {
    henLife(dt);
    // one at a time (#293): a shooed hen waits at her hiding place (no route passes it) until no other hen is on the
    // move, so two hens never meet on the way or at the gate
    if (henQueue.length && !hens.some((x) => x.route)) { const q = henQueue.shift(); henRun(q, wayHome(q), 0.15); }
    for (const h of hens) {
      if (h.route && (h.delay -= dt) <= 0) {
        const pts = h.route, L = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), tot = L.reduce((a, b) => a + b, 0);
        const t0 = h.t;
        h.t = Math.min(1, h.t + dt * (reduced ? 0.9 : 1.6) / Math.max(0.3, tot));
        let d = smooth(h.t) * tot, i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
        const a = pts[i], b = pts[i + 1], p = a.clone().lerp(b, Math.min(1, d / Math.max(1e-6, L[i])));
        // with the visitor's walker in her way, she waits, wings out, until they step aside (#332: nobody walks through anyone)
        if (walk.on) {
          const wp = walkerGroup.position, dn = Math.hypot(p.x - wp.x, p.z - wp.z), dc = Math.hypot(h.g.position.x - wp.x, h.g.position.z - wp.z);
          if (dn < 0.4 && dn < dc) { h.t = t0; h.flap = Math.max(h.flap, 0.3); p.copy(h.g.position); p.y = henY(p); }
        }
        h.g.position.copy(p); h.g.position.y += reduced ? 0 : Math.abs(Math.sin(t * 22 + h.ph)) * 0.04; h.g.rotation.z = 0;
        const want = Math.atan2(-(b.z - a.z), b.x - a.x); h.g.rotation.y += Math.atan2(Math.sin(want - h.g.rotation.y), Math.cos(want - h.g.rotation.y)) * Math.min(1, dt * 10);
        if (h.t >= 1) { h.route = null; if (h.home) henAtHome(h); }
      } else if (!h.route && henStep(h, dt, t)) {
        // (#483) on a little walk of her own: scattering, settling back, or going in and out of the henhouse
      } else if (!h.route) {
        // pecking about, at home or out on the path
        h.g.rotation.z = Math.max(0, Math.sin(t * (h.home ? 2.3 : 3.1) + h.ph)) * (h.home ? 0.5 : 0.6);
        if (h.home) h.g.rotation.y += Math.sin(t * 0.7 + h.ph) * 0.004;
      }
      h.flap = Math.max(0, h.flap - dt * 0.7);
      h.g.visible = (h.home || walk.on) && !h.inside;    // a hen still out hides during the lesson (the field she may be in is put away); (#483) and inside her henhouse
      h.wings.forEach((w, k) => { w.rotation.x = (k ? -1 : 1) * (h.flap > 0 || (h.route && h.delay <= 0) ? 0.4 + Math.abs(Math.sin(t * 26 + h.ph)) * 0.9 : 0); });
    }
    // they get loose once the visitor, carrying the flour, comes down off the windmill's top
    if (hs.on && !hs.loose && walk.on && me().x < -2.0) {
      hs.loose = true;
      hens.forEach((h, k) => { h.home = false; henRun(h, [ENTRY, GATE, ...HEN_OUT[h.i], HEN_SPOT[h.i]], k * 1.0); });
      if (hs.onLoose) hs.onLoose();
    }
  }
  /** an errand is on: which hens are home already ("hen:1"…), whether they're already loose, and what to call when they get loose */
  function errandOn(e, found, loose, onLoose) {
    if (e.thing !== 'hen') return;
    const homeIds = Array.isArray(found) ? found : [];
    hs.on = homeIds.length < 3; hs.onLoose = onLoose;
    if (!loose) return;
    hs.loose = true;
    hens.forEach((h) => { if (homeIds.includes('hen:' + h.i)) henAtHome(h); else { h.home = false; h.route = null; h.g.position.copy(onGround(HEN_SPOT[h.i])); } });
  }
  // which hen a tap is: none while she's at home or still running ("hen" alone, from the list, is the first one still out)
  function thingOf(id) {
    const [kind, n] = id.split(':'); if (kind !== 'hen') return id.includes(':') ? id : id + ':0';
    const h = n !== undefined ? hens[+n] : hens.find((x) => !x.home && !x.route);
    return h && hs.loose && !h.home && !h.route ? 'hen:' + h.i : null;
  }
  // tapping a hen at home: she flaps and clucks (a line for screen readers); one that's out is counted and runs home
  function henSurprise(id) {
    const [kind, n] = id.split(':'); if (kind !== 'hen' || hens.some((x) => !x.home)) return false;
    hens[+(n || 0)].flap = 1; return true;
  }
  function henCollect(thing) {
    const h = hens[+thing.split(':')[1]]; if (!h || h.home) return;
    h.home = true; h.flap = 1; henQueue.push(h);    // she sets off as soon as no other hen is on the move
    if (hens.every((x) => x.home)) hs.on = false;
  }
  // ---------- (#483) the hens' day: they scatter as you pass, and go into their henhouse at golden hour ----------
  // In the run: come within 1.5 of a hen and she flaps and clucks and dashes away from you to another spot in the run
  // (clear of the henhouse, its ramp and the fence), then, once you've gone (2.2 off for 2 s), walks back to her corner.
  // Out in the open (loose on the flour errand) she flaps, clucks and darts a short way aside, then back to her spot, so
  // she can still be shooed home. Each hen waits if her next step would bring her within 0.24 of another (and closer
  // than she is), and gives up on a spot she has waited 1.5 s for. Once you've gone off a way, they'll scatter again.
  // At golden hour (when no errand has them out) they walk to the foot of the ramp one at a time, nearest first, up it and
  // in at the pop-hole; when day comes back they come out the same way, last in first out. The ways from each corner to
  // the ramp's foot (-7.9, -0.2) keep 0.15 from the henhouse's corner and 0.4 from the other hens' corners.
  const RAMP_FOOT = V3(-7.9, 0, -0.2), POP = V3(-7.9, 0, -0.48), INSIDE = V3(-7.9, 0, -0.66);
  const BED_WAY = [[], [], [V3(-7.5, 0, -0.25)]];       // hen 2 goes round the henhouse's front corner
  const BED_ORDER = [1, 2, 0];
  const RUN_IN = { x0: -8.13, x1: -7.07, z0: -0.63, z1: 0.03 };
  const inHouseArea = (x, z) => x < -7.62 && z < -0.17;       // the henhouse and its ramp
  const henFreeAt = (x, z, r = 0.13) => !SHAPES.some((sh) => !sh.cam && !sh.off && !sh.body && (sh.kind === 'c' ? Math.hypot(x - sh.x, z - sh.z) < sh.r + r : sh.kind === 'b' ? Math.abs(x - sh.x) < sh.hx + r && Math.abs(z - sh.z) < sh.hz + r : false));
  const henG = { said: -99, bed: 'out', next: 0 };          // bed: 'out', 'going' (to bed) or 'in', or 'waking'
  // the ground under a hen in the run, up the ramp and at the pop-hole
  const rampY = (p) => (p.x < -7.8 && p.z < -0.2 ? clamp((-0.2 - p.z) / 0.28, 0, 1) * 0.07 : 0);
  function henGo(h, pts, speed, kind) { h.mv = { pts: pts.map((p) => p.clone()), i: 0, speed, kind, wait: 0 }; }
  // one step along her little walk; false when she has none
  function henStep(h, dt, t) {
    const m = h.mv; if (!m) return false;
    const to = m.pts[m.i], p = h.g.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    const v = m.speed * (reduced ? 0.55 : 1) * dt;
    if (d <= v || d < 1e-4) {
      p.x = to.x; p.z = to.z; m.i++;
      if (m.i >= m.pts.length) {
        h.mv = null;
        if (m.kind === 'bed') { h.inside = true; }
        if (m.kind === 'home' || m.kind === 'wake') { h.g.rotation.y = 0.8 + h.i * 1.9; }
        if (m.kind === 'dash' || m.kind === 'hop') h.settleT = 0;
      }
    } else {
      const nx = p.x + dx / d * v, nz = p.z + dz / d * v;
      // she waits for another hen in her way (and, out in the open, for you)
      const inWay = hens.some((o) => o !== h && o.g.visible && !o.inside && Math.hypot(nx - o.g.position.x, nz - o.g.position.z) < 0.24 && Math.hypot(nx - o.g.position.x, nz - o.g.position.z) < Math.hypot(p.x - o.g.position.x, p.z - o.g.position.z));
      if (inWay) { m.wait += dt; if (m.wait > 1.5 && (m.kind === 'dash' || m.kind === 'hop')) h.mv = null; }
      else { m.wait = 0; p.x = nx; p.z = nz; }
      const want = Math.atan2(-dz, dx); h.g.rotation.y += Math.atan2(Math.sin(want - h.g.rotation.y), Math.cos(want - h.g.rotation.y)) * Math.min(1, dt * 10);
    }
    p.y = (h.home ? RUN.y : henY(p)) + (h.home ? rampY(p) : 0) + (reduced ? 0 : Math.abs(Math.sin(t * (m.speed > 0.5 ? 26 : 16) + h.ph)) * (m.speed > 0.5 ? 0.04 : 0.02));
    h.g.rotation.z = 0;
    if (m.speed > 0.5) h.flap = Math.max(h.flap, 0.5);
    return true;
  }
  function henLife(dt) {
    if (!walk.on) return;
    const w = walkerGroup.position, now = performance.now() / 1000;
    const bedtime = tod() !== 'morning' && !hs.on && hens.every((h) => h.home && !h.route) && !henQueue.length && sinceArrive > 8;
    // going to bed, one at a time, nearest first
    if (bedtime && (henG.bed === 'out' || henG.bed === 'waking')) { henG.bed = 'going'; henG.next = 0; tellOf('hensToBed'); }
    if (!bedtime && (henG.bed === 'in' || henG.bed === 'going')) { henG.bed = 'waking'; henG.next = 0; }
    if (henG.bed === 'going') {
      const h = hens[BED_ORDER[henG.next]];
      if (!h) henG.bed = 'in';
      else if (!h.inside && !h.mv && !h.route) {
        const before = hens[BED_ORDER[henG.next - 1]];
        if (!before || before.inside || before.g.position.z < -0.3) henGo(h, [...BED_WAY[h.i], RAMP_FOOT, POP, INSIDE].map((q) => V3(q.x, 0, q.z)), 0.32, 'bed');
      } else if (h.inside) henG.next++;
    }
    if (henG.bed === 'waking') {
      const order = [...BED_ORDER].reverse(), h = hens[order[henG.next]];
      if (!h) henG.bed = 'out';
      else if (h.inside && !h.mv) {
        const before = hens[order[henG.next - 1]];
        if (!before || (!before.inside && !before.mv) || (before.mv && before.g.position.z > -0.15)) {
          h.inside = false; h.g.position.copy(INSIDE).setY(RUN.y); henGo(h, [POP, RAMP_FOOT, ...[...BED_WAY[h.i]].reverse(), homeAt(h)].map((q) => V3(q.x, 0, q.z)), 0.32, 'wake');
        }
      } else if (!h.inside && !h.mv) henG.next++;
    }
    // scattering as you pass
    for (const h of hens) {
      if (h.inside || h.route || !h.g.visible || henQueue.includes(h)) continue;    // (a hen shooed and about to run home is left be)
      const p = h.g.position, d = Math.hypot(w.x - p.x, w.z - p.z);
      if (d > 2.2) h.settleT += dt; else h.settleT = 0;
      if (h.scared && d > 2.2) h.scared = false;       // you've gone off a way: next time she'll scatter again
      const busy = h.mv && (h.mv.kind === 'bed' || h.mv.kind === 'wake');
      if (!busy && !h.scared && d < 1.5) {
        h.scared = true; h.flap = 1;
        const ax = (p.x - w.x) / (d || 1), az = (p.z - w.z) / (d || 1);
        if (h.home) {
          // a spot in the run away from you, clear of the henhouse and its ramp and of where the others are going
          let best = null, bs = -1;
          for (let k = 0; k < 14; k++) {
            const a = Math.atan2(az, ax) + (k / 13 - 0.5) * 2.2, r = 0.3 + (k % 3) * 0.12, x = clamp(p.x + Math.cos(a) * r, RUN_IN.x0, RUN_IN.x1), z = clamp(p.z + Math.sin(a) * r, RUN_IN.z0, RUN_IN.z1);
            if (inHouseArea(x, z) || hens.some((o) => o !== h && Math.hypot(x - (o.mv ? o.mv.pts[o.mv.pts.length - 1].x : o.g.position.x), z - (o.mv ? o.mv.pts[o.mv.pts.length - 1].z : o.g.position.z)) < 0.26)) continue;
            const sc = Math.hypot(x - w.x, z - w.z); if (sc > bs) { bs = sc; best = V3(x, 0, z); }
          }
          if (best) henGo(h, [best], 0.9, 'dash');
        } else {
          // out in the open: a short dart aside, if there's room, then back to her spot
          const x = p.x + ax * 0.2, z = p.z + az * 0.2;
          if (henFreeAt(x, z)) henGo(h, [V3(x, 0, z)], 0.8, 'hop');
        }
        if (now - henG.said > 30) { henG.said = now; tellOf('hensScatter'); }
      }
      // settled again once you've gone: back to her corner (or her hiding place)
      if (!h.mv && h.settleT > 2) {
        const home = h.home ? homeAt(h) : HEN_SPOT[h.i], dh = Math.hypot(home.x - p.x, home.z - p.z);
        if (dh > 0.03) henGo(h, [V3(home.x, 0, home.z)], h.home ? 0.3 : 0.25, h.home ? 'home' : 'hop');
      }
    }
  }
  // as the time of day has them on arriving (nobody's watching yet), or as the lesson begins
  function hensSettle() {
    const bed = tod() === 'night' && !hs.on && hens.every((h) => h.home && !h.route);   // (#485) at golden hour they go in once you've arrived
    hens.forEach((h) => { if (h.home && !h.route) { henAtHome(h); h.inside = bed; } h.mv = null; h.scared = false; });
    henG.bed = bed ? 'in' : 'out'; henG.next = 0;
  }

  // the reward (#290, #295, #296): a fresh loaf on a bread board, on a little wooden table on the grass in front of the
  // cottage, between its left-hand window (x -5.34..-5.03) and the door's stone step (x -4.60..-3.95). It stands out
  // from the wall (x -5.04..-4.60, z 0.50..0.80), so from the path its top is seen against the lower wall, below the
  // windows, whose glow at night would otherwise swallow it. It is 1.3 from the children and 0.35 from the hens' routes (z 1.15 and more).
  // Each leg reaches down to the ground under it, and the top sits level above the highest corner, so nothing floats.
  const loaf = new THREE.Group(); scene.add(loaf);
  const steamAmt = { k: 0 }; let loafNight = () => {};
  { const TX = -4.82, TZ = 0.65, HX = 0.22, HZ = 0.15, legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const top = Math.max(...legs.map(([a]) => base(TX + a * (HX - 0.03)))) + 0.3;   // low, so from down the slope you look onto the loaf
    const WOOD = 0x8a6440, DARK = 0x6e4e33;
    const ps = [part(new THREE.BoxGeometry(HX * 2, 0.035, HZ * 2), WOOD, { x: TX, y: top, z: TZ, n: 0.08 })];
    legs.forEach(([a, b]) => { const lx = TX + a * (HX - 0.03), lz = TZ + b * (HZ - 0.03), g = base(lx), h = top - g;
      ps.push(part(new THREE.BoxGeometry(0.035, h, 0.035), DARK, { x: lx, y: g + h / 2, z: lz })); });
    const by = top + 0.0175, LX = TX - 0.04, CX = TX + 0.16;
    ps.push(part(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 10), 0xb48a5c, { x: LX, y: by + 0.0125, z: TZ, sx: 1.35 }));   // the round bread board
    ps.push(part(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xa65a26, { x: LX, y: by + 0.025, z: TZ, sx: 1.55, sy: 0.9, sz: 0.95, n: 0.12 }));   // the loaf, a deep golden crust
    [-0.07, 0, 0.07].forEach((dx) => ps.push(part(new THREE.BoxGeometry(0.018, 0.014, 0.1), 0xf0d29a, { x: LX + dx, y: by + 0.025 + 0.088 - Math.abs(dx) * 0.35, z: TZ, ry: 0.35 })));   // its three pale cuts
    ps.push(part(new THREE.CylinderGeometry(0.035, 0.04, 0.02, 8), 0x9a8a72, { x: CX, y: by + 0.01, z: TZ - 0.05 }));   // a candle in a little holder at the table's end
    ps.push(part(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 6), 0xf3ead6, { x: CX, y: by + 0.055, z: TZ - 0.05 }));
    bake(ps, loaf);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a })); flame.scale.y = 1.8; flame.position.set(CX, by + 0.115, TZ - 0.05); loaf.add(flame);
    const candle = new THREE.PointLight(0xffb060, 0, 0.9, 2); candle.position.set(TX - 0.02, by + 0.2, TZ + 0.4); loaf.add(candle);   // in front of the loaf, so it lights the bread and not the pale wall
    // after dark the candle glows softly over the loaf, like the cottage windows (#295)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffb35c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(CX, by + 0.12, TZ + 0.05); glow.scale.setScalar(0.4); loaf.add(glow);
    loafNight = (n, t) => { const f = 1 + 0.06 * Math.sin(t * 6) + 0.04 * Math.sin(t * 13.7); flame.visible = n > 0.3; glow.material.opacity = Math.min(1, n * 0.7 * f); candle.intensity = n * 0.6 * f; };
    smokeFrom(V3(LX, by + 0.16, TZ), 5, 0.22, 0.55, steamAmt, 0xf6f1e8, 0.05, 0.04); }   // steam curls gently up
  loaf.visible = false;
  // the loaf's little table is in the way once it's there
  SHAPES.push({ kind: 'b', x: -4.82, z: 0.65, hx: 0.22, hz: 0.15, y0: -20, y1: base(-4.82) + 0.45, get off() { return !loaf.visible; } });

  function walkStart() {
    // everyone in their places first, so the walker's map of what's in the way is right
    keeper.g.position.copy(ROAM_KEEPER); keeperWalk = null; enterStop('light', true);
    walk.start(-8.4, LANE, new THREE.Vector3(1, 0, -0.14));
    world.visible = true; worldMat.transparent = false; worldMat.opacity = 1; worldMat.needsUpdate = true;
    cutaway.forEach((o) => { o.visible = false; }); tagList.forEach((tg) => { tg.on = false; });
    scene.fog.near = 16; scene.fog.far = 150;     // far enough to see the hills, the far windmill and the ships on the horizon (#288)
    keeper.g.position.copy(ROAM_KEEPER); keeperWalk = null;
    enterStop('light', true);     // the furnace burns and the sails turn while you walk
    S.level = 0.85;                // the top pond sits near its brim, so it reads as a pond, not a pit (the lesson sets its own level)
    weather.start(weatherOfDay(), lightKey());   // before the life, so the neighbour knows whether it has cleared
    life.start(); life.fade(false, 1);
    hensSettle(); homeSettle(); walk.rebuild();     // (#483) as the time of day has them
    shade(true);
    frameView(true);
  }
  function walkStop(fade) {
    if (!walk.on) return;
    shade(false);
    walk.stop(); weather.stop(); relight(); scene.fog.near = 45; scene.fog.far = 130;
    // a hen already shooed goes straight home for the lesson; one still out hides until you walk again
    hens.forEach((h) => { if (h.home) henAtHome(h); h.g.visible = h.home; });
    homeFinish(); [cotDoor, millDoor].forEach((d) => d.update(0));
    cutaway.forEach((o) => { o.visible = true; });
    const done = () => { world.visible = false; worldMat.transparent = false; worldMat.opacity = 1; worldMat.needsUpdate = true; life.fade(false, 1); };
    if (!fade || reduced) { done(); return; }
    worldMat.transparent = true; worldMat.needsUpdate = true;
    tween(1.3, (e) => { worldMat.opacity = 1 - e; life.fade(true, 1 - e); weather.fade(1 - e); }, done);
  }

  // keep the action in the space between the top bar and the dialogue box
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h2 = host.clientHeight, d = $('dialogue'), top = $('groveTop');
    const inside = getMode() === 'grove';
    camera.aspect = w / h2;
    if (walk.on) { camera.fov = walk.mode === 'self' ? (w / h2 < 0.8 ? 68 : 55) : (w / h2 < 0.8 ? 75 : 62); camera.updateProjectionMatrix(); view.set(w, h2, 0, 0, true); return; }
    camera.fov = w / h2 < 0.8 ? 60 : 40;
    view.set(w, h2, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap);
  }
  // the light: the chosen look, deepened by the lesson's own night (stop 4) so it always reads as night,
  // with moonlight on the cut face so the hill stays easy to see
  function relight() {
    const Lk = look; if (!Lk) return;
    const d = S.dusk * (1 - Lk.night), n = Math.max(Lk.night, S.dusk * 0.9);
    scene.background = new THREE.Color(mixHex(Lk.bg, 0x22324a, d * 0.85)); scene.fog.color.copy(scene.background);
    sun.color.set(mixHex(Lk.sun[0], 0xa9bde8, d)); sun.intensity = sunBase = Lk.sun[1] * (1 - d * 0.65);
    sun.position.set(4 - Lk.sunPos[0] * 0.4, Lk.sunPos[1] * 0.9, Math.abs(Lk.sunPos[2]) + 12); shade();
    hemi.color.set(mixHex(Lk.hemi[0], 0x8a9cc4, n)); hemi.groundColor.set(mixHex(Lk.hemi[1], 0x46506a, n)); hemi.intensity = lerp(Lk.hemi[2], 0.78, d) * (1 + n * 0.6);
    fill.intensity = n * 1.5;
    const wcol = mixHex(Lk.water, 0x2b4b62, d);
    waterMats.forEach((m) => m.color.set(wcol)); flowMat.color.set(mixHex(0x7cc4c8, 0x5a8aa8, n));
    tileMat.color.set(mixHex(0x46698a, 0x1c2a38, n)); tileMat.roughness = 0.3 + n * 0.5;
    smokes.forEach((o) => o.s.material.color.set(mixHex(o.col, 0x7d90aa, n)));
    birdMat.color.set(mixHex(0xf6f6f0, 0x9aa6b8, n));
    // the warming shimmer: a deeper terracotta against a pale sky, the soft peach at night (#327)
    hazeGold = Math.min(1, Math.max(0, (Lk.sun[1] - 2.2) / 0.9)) * (1 - n);   // how golden the light is (its sun is strongest)
    haze.forEach((s) => s.material.color.set(mixHex(mixHex(0xc4603f, 0x9e3b3a, hazeGold), 0xf2b27e, n)));
  }
  function applyLook(Lk) { look = Lk; night = Lk.night; relight(); }

  // fly the camera to a stop, while the Millwright walks there along the path. On tall screens the view
  // pulls back far enough to hold the stop's width.
  function stopCamera(stop) {
    const p1 = new THREE.Vector3(...stop.camera.position), t1 = new THREE.Vector3(...stop.camera.target);
    const aspect = host.clientWidth / host.clientHeight;
    if (aspect < 0.8 && stop.camera.span) {
      const off = p1.clone().sub(t1), half = Math.atan(Math.tan(THREE.MathUtils.degToRad(30)) * aspect);
      const need = stop.camera.span / 2 / Math.tan(half);
      if (need > off.length()) off.setLength(Math.min(need, off.length() * 2.4));
      t1.y += 1.2;                // aim a little higher, so the hill fills the space and the deep rock stays low
      p1.copy(t1).add(off);
    }
    return { p1, t1 };
  }
  function flyTo(stop, viewOnly = false) {
    const p0 = camera.position.clone(), t0 = controls.target.clone(), { p1, t1 } = stopCamera(stop);
    const k0 = keeper.g.position.x, k1 = stop.keeperAt, walking = Math.abs(k1 - k0) > 0.5;
    controls.enabled = false;
    if (!viewOnly) { enterStop(stop.id);
    keeperWalk = walking ? (k1 > k0 ? Math.PI / 2 : -Math.PI / 2) : null; }
    // her walk takes as long as its length needs (about 2.4 a second), so a long walk is never a dash (#181)
    const dist = Math.abs(k1 - k0), steps = Math.max(3, Math.round(dist * 1.6));
    tween(reduced ? 0.01 : viewOnly ? 1.2 : clamp(dist / 2.4, 1.6, 4.5), (e, raw) => {
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); camera.lookAt(controls.target);
      if (viewOnly) return;
      const ke = smooth(clamp(raw * 1.12 - 0.06, 0, 1)), x = lerp(k0, k1, ke);
      keeper.g.position.set(x, walkY(x) + (walking && !reduced ? Math.abs(Math.sin(ke * Math.PI * steps)) * 0.07 : 0), LANE);
    }, () => {
      if (!viewOnly) { keeperWalk = null; keeper.g.position.copy(keeperAt(k1)); }
      const sph = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
      controls.minAzimuthAngle = sph.theta - 1.0; controls.maxAzimuthAngle = sph.theta + 1.0;
      controls.minPolarAngle = Math.max(0.15, sph.phi - 0.7); controls.maxPolarAngle = Math.min(1.85, sph.phi + 0.45);
      controls.minDistance = sph.radius * 0.45; controls.maxDistance = sph.radius * 1.6;
      controls.update(); controls.enabled = getMode() === 'grove';
    });
  }
  function arrive(first) {
    const { p1, t1 } = stopCamera(first);
    camera.position.set(p1.x + 6, p1.y + 5, p1.z + 6);
    controls.target.copy(t1); camera.lookAt(controls.target);
    keeper.g.position.copy(keeperAt(first.keeperAt)); keeperWalk = null;
    enterStop(first.id, true); S.level = 0.3; S.lamps = night;
  }

  return { scene, camera, controls, update, frameView, applyLook, flyTo, arrive, setShow, setControls, setCleared() {}, tags: tagList, isTagOn: (t) => t.on,
    // free roam (stage 8)
    roamSpots, pickables: () => (curio.now ? [...roamHits, curio.hit] : roamHits), setRoam() {},
    // (#483) who's out: the children and the miller only while they're not indoors, the hens only while not in the henhouse
    here: (id) => (id === 'children' ? kidA.visible || kidB.visible : id === 'miller' ? miller.visible : /^hen(:\d)?$/.test(id) ? !hens[+(id.split(':')[1] || 0)].inside : life.present(id)),
    surprise: (id) => henSurprise(id) || life.surprise(id), hasSpot: (id) => /^(hen|hive)(:\d)?$/.test(id) || (id === 'curio:0' && !!curio.now),
    // (#472) the day's curio: hidden on arrival; picked up, it hops into your hands
    setCurio: (finds, found) => curio.set(finds, found),
    takeCurio: () => curio.take(walk.on && walk.mode === 'self' ? walkerGroup.position.clone().setY(walkerGroup.position.y + 0.57) : camera.position.clone().setY(camera.position.y - 0.35)),
    setCarry(on) { if (sack.visible !== !!on) { sack.visible = !!on; carryArm(!!on); } },   // the flour sack (#351)
    errandOn, thingOf, collect: henCollect, setReward(id, on) { if (id === 'mill-bread') { loaf.visible = on; steamAmt.k = on ? 0.75 : 0; walk.rebuild(); } },
    attend(id) {
      attendId = id; life.talk(id);
      // seeing yourself, the view turns to the person you're talking to (their face, past your shoulder)
      const who = id && roamSpots[id] && roamSpots[id].follow;
      walk.talkTo(who ? () => { who.getWorldPosition(_head); _head.y += (id === 'children' ? 0.62 : 0.95); return _head; } : null);
    },
    // open walking (#332, #333): walk up to someone before talking; see yourself or see through your own eyes
    approach(id, done) {
      if (id === 'curio:0') { if (!curio.now || !walk.on) { done(); return; } curio.g.getWorldPosition(_head); walk.approach(_head, done, 0.6); return; }
      // (#483) a hive: up to its side; the owl: as near as the ground below her perch allows
      if (/^hive(:\d)?$/.test(id)) { if (!walk.on) { done(); return; } life.hiveHits[+(id.split(':')[1] || 0)].getWorldPosition(_head); walk.approach(_head, done, 0.75); return; }
      if (id === 'owl') { if (!walk.on) { done(); return; } roamSpots[id].follow.getWorldPosition(_head); walk.approach(_head, done, id === 'owl' ? 1.3 : 0.7); return; }
      const hen = id.startsWith('hen:') ? hens[+id.split(':')[1]] : null, o = hen ? hen.g : roamSpots[id] && roamSpots[id].follow;
      if (!o || !walk.on || (hen && (hen.home || hen.route))) { done(); return; }
      life.hold(id);
      o.getWorldPosition(_head); walk.approach(_head, done, hen ? 0.6 : undefined);
    },
    setView(m) { walk.setMode(m); frameView(true); }, get view() { return walk.mode; },
    dress(w) { dressWalker(w); }, get look() { return myLook; },
    // everything a tap can land on: the ground, buildings, people (but never the walker)
    tapTargets() { const out = []; scene.traverseVisible((o) => { if (o.isMesh && !o.userData.self && o.material && (o.material.visible !== false || o.userData.roam) && !(o.material.transparent && o.material.opacity < 0.5 && !o.userData.roam)) out.push(o); }); return out; },   // (#348) never anything hidden, nor an invisible tap area that isn't someone's: the old boardwalk's swallowed taps on the crabs
    openWalk: true,
    // stop jobs: things to tap in the scene (stops 3 and 6), and a pointer over them
    lessonPickables, lessonTap,
    lessonGrabbable: (ray) => { const h = lessonPickables(); return (h.length > 0 && ray.intersectObjects(h, false).length > 0) || (canCrank() && ray.intersectObject(wheelHit, false).length > 0); },
    // stop 5: turning the wheel by hand
    lessonDragStart: crankStart, lessonDragMove: crankMove, lessonDragEnd: crankEnd, get lessonDragging() { return cranking; },
    // a line can start something (stop 6: "then": "help")
    onLine(L) { if (L && L.then === 'help') playHelp(); },
    planks, walkStart, walkStop, walkSpot: () => walk.xz, walkGround: (r) => walk.groundAlong(r), walkZoom: (d) => walk.zoomBy(d), walkClear: (r, d) => walk.clearAlong(r, d), walkPlace: (x, z, yaw) => walk.place(x, z, yaw), walkFree: (x, z) => walk.free(x, z), walkPath: (a, b, c, d) => walk.findPath(a, b, c, d), walkTo: (p) => walk.to(p), walkStep: (d) => walk.step(d), walkHold: (f, t) => walk.hold(f, t), walkSteer: (p) => walk.steer(p),
    walkLook: (a, b) => walk.look(a, b), walkTurn: (a, b) => walk.turn(a, b), walkFace: () => walk.face(),
    get walking() { return walk.on; }, get heading() { return walk.heading; } };
}
