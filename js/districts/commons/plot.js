// The Commons as it stands in town (sketches round two, #399–#404, after the story fix, #419–#421). Low green land
// to the right of the Shore, drawn at the Shore's scale (#399), with a brook across the middle (layout B, #394).
// Near side, facing the Shore: the Hayward's cottage and the pound, the Green with the Meeting Oak and its pond,
// the Landing with the Bargeman's barge, and the Almshouse on the bank by the bridge (#419: "the net under the
// bridge"). Far side: Market Lane, the Skills Hall and the Bargeman's cottage.
//
// One bridge (#419, #421): stepping stones cross a sandy shallow from the Shore's sand before the lesson; once it is
// finished, a humped stone bridge on three arches, paved like the Mill's (#401). Inside, the brook is crossed by
// stepping stones only, so there is never a second bridge to puzzle over.
// Worn until the lesson is finished, then mended (#402): shutters open, awnings out, the Skills Hall built, the
// meeting's benches filled, the lamps lit, the bridge in stone. The Almshouse lantern is always lit.
// Four surprises (#403): the goat gets out, the geese on parade, the stick race and the squirrel in the Meeting Oak.
//
// Everything is drawn on the Commons' own plan (the sketch's coordinates) inside a group grown 1.3 times about its
// left edge (#399); people and animals are scaled back down so they keep the town's size. The way over is placed
// in the town's own coordinates. Every moving thing keeps to a route checked against what stands near it.
import * as THREE from 'three';
import { part, bake, glow, mulberry32, lerp, clamp, smooth, reduced, points, dotTex, mistTex, blob, inPoly, vcMat } from '../../core/helpers.js';
import { makeHayward, makeVillager } from '../../core/characters.js';

const GR = 0.6, SA = 0.32, TAU = Math.PI * 2;      // the town's grass and sand heights
const GROW = 1.3, LIFE = 1 / GROW, CX = 10.7, CZ = -20.1, LEFT = 4.85;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ease = smooth;
const headingTo = (dx, dz) => Math.atan2(-dz, dx);      // which way a thing built facing +x turns to face (dx, dz)
const T = (x, z, ry = 0, y = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(s, s, s));

// the land's outline on the plan, going round from the corner nearest the Shore
const OUTLINE = [[5.0, -16.0], [6.2, -15.0], [8.5, -14.85], [11.0, -15.15], [13.6, -14.8], [16.1, -15.35], [17.3, -17.1], [17.55, -19.1], [17.2, -21.1], [16.4, -23.2], [14.6, -24.8], [12.0, -25.4], [9.0, -25.3], [6.6, -24.8], [5.2, -23.4], [4.85, -21.0], [4.85, -18.0]];
const BROOK = [[5.9, -20.4], [7.4, -20.3], [8.9, -20.1], [10.6, -20.0], [12.4, -19.8], [14.0, -19.3], [15.2, -19.0], [16.5, -18.8]];
// paths: from the way over, past the Almshouse and the cottage to the Crossing; Market Lane; the Landing; the Skills Hall
// (#419: the first path bends inland, behind the Almshouse, which now stands on the bank by the bridge)
// (#430: each path now meets another path, a door, a gate, the bridge or the stones of a crossing, with no gaps;
// #431: the Landing's path stops at the back of its stone edge rather than running over it)
const PATHS = [
  [[5.95, -15.45], [6.35, -16.45], [7.5, -17.25], [8.3, -18.1], [8.9, -19.75]],        // from the bridge to the Crossing
  [[8.9, -20.5], [9.0, -21.5]],                                                         // the Crossing to Market Lane
  [[6.75, -22.25], [6.9, -21.45], [9.0, -21.5], [11.4, -21.45], [13.4, -21.3], [14.3, -21.6], [14.35, -21.98]],   // the garden gate, Market Lane, the Skills Hall door
  [[8.9, -19.6], [10.2, -18.85], [11.6, -18.6], [12.95, -18.45], [13.7, -18.05], [14.4, -17.92], [15.6, -17.92]], // along the brook to the Landing
  [[12.95, -18.45], [13.05, -19.3]], [[13.05, -20.05], [13.2, -21.3]],                  // the stepping stones on the way to the Skills Hall
  [[13.4, -21.3], [14.6, -20.95], [15.7, -20.62]],                                      // the Bargeman's door
  [[5.92, -17.05], [6.5, -16.62]]                                                       // the Hayward's door
];
const HC = { x: 5.9, z: -17.6, ry: 0.5 };                 // the Hayward's cottage
const POUND = { x: 6.9, z: -19.2, r: 0.5, gate: Math.atan2(0.2, 0.5) };
const OAK = { x: 10.8, z: -16.8 };                        // the Meeting Oak
const ALMS = { x: 7.75, z: -15.62, ry: -0.05 };           // the Almshouse, on the bank by the bridge (#419)
const SHOPS = [{ x: 8.5, wall: 0xf3dcc8, roof: 0xc98f86, aw: [0xe8a7b4, 0xf4f0e6] }, { x: 9.75, wall: 0xf6e6c4, roof: 0xb78ba8, aw: [0xe8c27a, 0xf4f0e6], bakery: true }, { x: 11.0, wall: 0xdfe8dc, roof: 0x9d8ab8, aw: [0x9cc4b8, 0xf4f0e6] }, { x: 12.25, wall: 0xf1e6d2, roof: 0xc98f86, aw: [0xb7a3d6, 0xf4f0e6] }];
const SHOP_Z = -22.45, SHOP_D = 0.85;
const SH = { x: 14.35, z: -22.7, w: 1.9, d: 1.25, h: 1.05 };   // the Skills Hall
const MOTHER = { x: 14.2, z: -16.9 };
const GOOSE_AT = [11.0, 11.42, 11.84, 12.26];
const GOAT_ROUTE = [[6.8, -19.25], [7.45, -19.0], [7.65, -18.3], [7.35, -17.35], [6.9, -16.98]];
const SEA_LOCAL = (-0.12 - GR * (1 - GROW)) / GROW;   // the sea's surface, on the Commons' own (grown) plan
const MOUTH = [[16.1, -18.85], [16.9, -18.8], [17.6, -18.7], [18.3, -18.6], [19.0, -18.5], [19.6, -18.4]];   // past the Landing to the sea
// (#444) the lesson draws this same Commons at walking scale, INSIDE_S times larger, with doors a person can use,
// lower benches to sit on, and its animals kept to their own size
export const INSIDE_S = 1.6;
let tall = false;
const KP = { x: 9.0, z: -16.95, ry: 0.55 };                // the Hayward in town: on the Green between the Almshouse and the oak, where
                                                            // visitors from the bridge arrive; nothing stands between him and the town's view (#437)

function rod(a, b, r, col, n = 0.06) {
  const A = V3(...a), B = V3(...b), len = A.distanceTo(B);
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize()), V3(1, 1, 1));
  return part(new THREE.CylinderGeometry(r, r, len, 6), col, { m, n });
}
function roofGeo(w, d, h, over = 0.1) {
  const s = new THREE.Shape(); s.moveTo(-d / 2 - over, 0); s.lineTo(d / 2 + over, 0); s.lineTo(0, h); s.lineTo(-d / 2 - over, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: w + over * 2, bevelEnabled: false }); g.translate(0, 0, -(w + over * 2) / 2); g.rotateY(Math.PI / 2); return g;
}
function ribbonGeo(pts, w, y) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V3(x, y, z)));
  const N = pts.length * 14, P = curve.getSpacedPoints(N), pos = [];
  const side = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)]; const d = b.clone().sub(a).normalize(); return V3(-d.z, 0, d.x).multiplyScalar(w / 2); };
  for (let i = 0; i < N; i++) {
    const s0 = side(i), s1 = side(i + 1), a = P[i], b = P[i + 1];
    const l0 = a.clone().add(s0), r0 = a.clone().sub(s0), l1 = b.clone().add(s1), r1 = b.clone().sub(s1);
    pos.push(...l0.toArray(), ...l1.toArray(), ...r0.toArray(), ...r0.toArray(), ...l1.toArray(), ...r1.toArray());
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// a rounded slab whose flat top sits at `top`, starting at the first point (so the outline never reaches back to the town's middle)
function slab(pts, top, depth, bevel = 0.35) {
  const shape = new THREE.Shape(); shape.moveTo(pts[0].x, pts[0].y); shape.splineThru([...pts.slice(1), pts[0]]);
  const thick = bevel * 0.7;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: thick, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, top - depth - (bevel > 0 ? thick : 0), 0); return geo;
}
const disc = (r, y, segs = 20) => new THREE.CircleGeometry(r, segs).rotateX(-Math.PI / 2).translate(0, y, 0);
// a town-sized house (its front faces +z before turning): walls, a pitched roof, a door and windows that glow
function townHouse(P, W, M, o) {
  const { w, d, h, wall = 0xefe3cf, roof = 0xb78ba8, rh = 0.55 } = o;
  P.push(part(new THREE.BoxGeometry(w, h, d), wall, { y: h / 2, m: M, n: 0.06 }));
  P.push(part(roofGeo(w, d, rh), roof, { y: h, m: M, n: 0.12 }));
  const dw = tall ? 0.3 : 0.22, dh = tall ? 0.62 : 0.4;
  P.push(part(new THREE.BoxGeometry(dw, dh, 0.03), o.door || 0x7a5a40, { x: o.doorX ?? 0, y: dh / 2, z: d / 2 + 0.012, m: M }));
  (o.wins || [-w / 3.2, w / 3.2]).forEach((x) => W.push(part(new THREE.BoxGeometry(0.2, 0.18, 0.03), 0xffffff, { x, y: h * 0.6, z: d / 2 + 0.014, m: M })));
  (o.backWins || []).forEach((x) => W.push(part(new THREE.BoxGeometry(0.2, 0.18, 0.03), 0xffffff, { x, y: h * 0.6, z: -d / 2 - 0.014, m: M })));
  if (o.chimney !== undefined) P.push(part(new THREE.BoxGeometry(0.18, 0.5, 0.18), 0xa07a64, { x: o.chimney, y: h + rh * 0.55, z: -d * 0.2, m: M }));
}
function tree(P, x, z, s = 1, seed = 1) {
  const r = mulberry32(seed);
  P.push(part(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.9 * s, 6), 0x7a5a40, { x, y: GR + 0.45 * s, z }));
  for (let i = 0; i < 3; i++) P.push(part(new THREE.IcosahedronGeometry((0.5 + r() * 0.25) * s, 0), [0x6e9e55, 0x7fae5e, 0x8fbb6c][i], { x: x + (r() - 0.5) * 0.55 * s, y: GR + (1.1 + r() * 0.4) * s, z: z + (r() - 0.5) * 0.55 * s, n: 0.12 }));
}
function bench(P, M) {
  const sy = tall ? 0.135 : 0.24;      // inside, its seat is at a sitting person's height (#444)
  P.push(part(new THREE.BoxGeometry(0.62, 0.045, 0.18), 0x9a7650, { y: sy, m: M }));
  P.push(part(new THREE.BoxGeometry(0.62, 0.16, 0.035), 0x8c6b4b, { y: sy + 0.12, z: -0.08, m: M }));
  [-0.26, 0.26].forEach((lx) => P.push(part(new THREE.BoxGeometry(0.04, sy, 0.16), 0x6f5640, { x: lx, y: sy / 2, m: M })));
}
// animals, built at the origin facing +x, so each can move on its own
function sheepParts(P, s = 1, wool = 0xf4f0e6) {
  P.push(part(new THREE.IcosahedronGeometry(0.3 * s, 1), wool, { y: 0.38 * s, sx: 1.35, n: 0.1 }));
  P.push(part(new THREE.BoxGeometry(0.16 * s, 0.18 * s, 0.15 * s), 0x3b3a40, { x: 0.42 * s, y: 0.46 * s }));
  [[-0.2, -0.12], [-0.2, 0.12], [0.2, -0.12], [0.2, 0.12]].forEach(([a, b]) => P.push(part(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.22 * s, 4), 0x3b3a40, { x: a * s, y: 0.11 * s, z: b * s })));
}
function goatParts(P) {
  P.push(part(new THREE.BoxGeometry(0.6, 0.28, 0.26), 0x9a7452, { y: 0.42, n: 0.12 }));
  P.push(part(new THREE.BoxGeometry(0.2, 0.2, 0.16), 0xf2ece0, { x: 0.36, y: 0.6 }));
  [-0.05, 0.05].forEach((hz) => P.push(part(new THREE.ConeGeometry(0.025, 0.16, 4), 0x6f6a62, { x: 0.32, y: 0.76, z: hz, rz: 0.5 })));
  P.push(part(new THREE.ConeGeometry(0.03, 0.09, 4), 0x6f6a62, { x: 0.44, y: 0.47, rz: Math.PI }));
  [[-0.22, -0.09], [-0.22, 0.09], [0.22, -0.09], [0.22, 0.09]].forEach(([a, b]) => P.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 4), 0x8a7a64, { x: a, y: 0.15, z: b })));
}
function gooseParts(P) {
  P.push(part(new THREE.SphereGeometry(0.16, 7, 5), 0xf6f3ea, { y: 0.16, sx: 1.4 }));
  P.push(part(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 5), 0xf6f3ea, { x: 0.16, y: 0.3, rz: -0.3 }));
  P.push(part(new THREE.SphereGeometry(0.06, 6, 5), 0xf6f3ea, { x: 0.2, y: 0.43 }));
  P.push(part(new THREE.ConeGeometry(0.025, 0.09, 4), 0xe8a24a, { x: 0.28, y: 0.42, rz: -Math.PI / 2 }));
}
function squirrelParts(Q) {
  Q.push(part(new THREE.SphereGeometry(0.075, 7, 5), 0xc8582a, { sx: 1.5, n: 0.08 }));
  Q.push(part(new THREE.SphereGeometry(0.05, 7, 5), 0xf0d9b8, { x: 0.04, y: -0.025, sx: 1.3 }));
  Q.push(part(new THREE.SphereGeometry(0.055, 7, 5), 0xc8582a, { x: 0.11, y: 0.05 }));
  [-0.025, 0.025].forEach((ez) => Q.push(part(new THREE.ConeGeometry(0.016, 0.045, 4), 0xa8481f, { x: 0.105, y: 0.11, z: ez })));
  Q.push(part(new THREE.SphereGeometry(0.06, 7, 5), 0xd96a32, { x: -0.13, y: 0.06, sy: 1.4, n: 0.1 }));
  Q.push(part(new THREE.SphereGeometry(0.065, 7, 5), 0xd96a32, { x: -0.15, y: 0.17, sy: 1.2, n: 0.1 }));
  Q.push(part(new THREE.SphereGeometry(0.05, 7, 5), 0xe07a3e, { x: -0.11, y: 0.25, n: 0.1 }));
}
function along(route, u) {
  const L = []; let tot = 0; for (let i = 0; i < route.length - 1; i++) { const d = Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]); L.push(d); tot += d; }
  let s = clamp(u, 0, 1) * tot;
  for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) { const k = L[i] ? s / L[i] : 0, [ax, az] = route[i], [bx, bz] = route[i + 1]; return { x: lerp(ax, bx, k), z: lerp(az, bz, k), dx: bx - ax, dz: bz - az }; } s -= L[i]; }
  return { x: route[0][0], z: route[0][1], dx: 1, dz: 0 };
}
// (#450) grass tufts only on open grass: never in the brook, its mouth or the pond, on a path, or inside a building
const segDist = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * k, z - az - dz * k); };
const lineDist = (x, z, L) => { let d = Infinity; for (let i = 0; i < L.length - 1; i++) d = Math.min(d, segDist(x, z, L[i], L[i + 1])); return d; };
const inBox = (x, z, cx, cz, hw, hd) => Math.abs(x - cx) < hw && Math.abs(z - cz) < hd;
function tuftClear(x, z) {
  if (lineDist(x, z, BROOK) < 0.62 || lineDist(x, z, MOUTH) < 0.7 || Math.hypot(x - 13.0, z + 16.0) < 0.85 || Math.hypot(x - 15.35, z + 19.0) < 1.0) return false;
  if (PATHS.some((L) => lineDist(x, z, L) < 0.3)) return false;
  if (inBox(x, z, 10.4, SHOP_Z, 2.75, SHOP_D / 2 + 0.2) || inBox(x, z, SH.x, SH.z, SH.w / 2 + 0.2, SH.d / 2 + 0.2)) return false;
  if (Math.hypot(x - ALMS.x, z - ALMS.z) < 0.75 || Math.hypot(x - HC.x, z - HC.z) < 0.85 || Math.hypot(x - POUND.x, z - POUND.z) < POUND.r + 0.15 || Math.hypot(x - OAK.x, z - OAK.z) < 0.35) return false;
  return true;
}
const brookZ = (x) => { for (let i = 0; i < BROOK.length - 1; i++) { const [ax, az] = BROOK[i], [bx, bz] = BROOK[i + 1]; if (x >= ax && x <= bx) return lerp(az, bz, (x - ax) / (bx - ax)); } return BROOK[BROOK.length - 1][1]; };

export function createCommonsPlot({ inside = false } = {}) {
  tall = inside; const A = inside ? 1 / INSIDE_S : 1;
  const root = new THREE.Group(), sea = new THREE.Group();
  const C = new THREE.Group(); root.add(C);
  C.scale.setScalar(GROW); C.position.set(LEFT * (1 - GROW), GR * (1 - GROW), CZ * (1 - GROW));
  const W2 = (x, y, z) => V3(x, y, z).multiplyScalar(GROW).add(C.position);     // a spot on the plan, in the town
  const P = [], W = [];                                  // painted parts, windows
  const worn = new THREE.Group(), mended = new THREE.Group(); C.add(worn, mended);
  const LW = [], LM = [], HW = [], HM = [], HMW = [];    // Market Lane worn and mended, the Skills Hall worn and mended (and its windows)
  const laneWorn = new THREE.Group(), laneMended = new THREE.Group(), hallWorn = new THREE.Group(), hallMended = new THREE.Group(); worn.add(laneWorn, hallWorn); mended.add(laneMended, hallMended);
  const lamps = [];                                      // { core, pool, light, always }: lit like the Mill's and the Harbour's
  const lampOn = glow(0xffd890, 2.2), lampOff = new THREE.MeshLambertMaterial({ color: 0x77736a, flatShading: true });
  const winMat = glow(0xffe2a8, 1.0);
  const brookMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  // a warm pool of light on the ground under each lit lamp at dusk and after dark, as in the other districts
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffc56b, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = (x, z, r = 3.2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * LIFE, r * LIFE).rotateX(-Math.PI / 2), poolMat); m.position.set(x, GR + 0.05, z); m.renderOrder = 2; return m; };
  const GREENS = [0x8fbb6c, 0x84b363, 0x9cc477, 0x7fae5e, 0x95c06f];
  const grown = (k) => OUTLINE.map(([x, z]) => new THREE.Vector2(CX + (x - CX) * k, -(CZ + (z - CZ) * k)));

  // ---------- the land: the shallows, a sandy bank, the grass ----------
  P.push(part(slab(grown(1.16), -0.9, 1.6, 0.6), (x, y) => y > -1.2 ? 0xa6d3c1 : 0x86bfb0, { n: 0.08, ns: 0.4 }));
  const sandG = part(slab(grown(1.07), SA, 1.4, 0.4), 0xe4d0a4, { n: 0.08, ns: 1.1 }); P.push(sandG);
  const grassG = part(slab(grown(1), GR, 0.6, 0.3), (x, y, z) => y > GR - 0.05 ? GREENS[Math.floor(((Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.1 - x * 0.4)) * 0.25 + 0.5) * GREENS.length) % GREENS.length] : 0x7d6a52, { n: 0.13, ns: 0.8 }); P.push(grassG);
  { const r = mulberry32(5), inner = grown(0.94); for (let i = 0; i < 160; i++) { const x = 5.4 + r() * 11.8, z = -24.8 + r() * 9.4; if (!inPoly(x, z, inner) || !tuftClear(x, z)) continue; P.push(part(new THREE.ConeGeometry(0.035, 0.12, 4), [0x7fae5e, 0x9cc479, 0x6e9e55][i % 3], { x, y: GR + 0.05, z })); } }

  // ---------- the brook, its spring, the Landing's basin and the pond on the Green ----------
  P.push(part(ribbonGeo(BROOK, 0.85, GR + 0.004), 0x8a7a5a, { n: 0.1 }));
  const water = [];
  water.push(part(ribbonGeo(BROOK, 0.55, GR + 0.012), 0xffffff));
  water.push(part(disc(0.42, GR + 0.012, 14).translate(5.75, 0, -20.45), 0xffffff));
  water.push(part(new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2).scale(1.05, 1, 0.66).translate(15.35, GR + 0.012, -19.0), 0xffffff));
  water.push(part(disc(0.55, GR + 0.012, 18).translate(13.0, 0, -16.0), 0xffffff));
  let mouthWater = null, mouthPts = [];      // the brook's mouth, made below once the land is known

  const ring = (cx, cz, r, n, seed) => { const rr = mulberry32(seed); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; P.push(part(new THREE.DodecahedronGeometry(0.07 + rr() * 0.04, 0), 0xb9b2a2, { x: cx + Math.cos(a) * r, y: GR + 0.03, z: cz + Math.sin(a) * r, sy: 0.6 })); } };
  ring(5.75, -20.45, 0.47, 12, 3); ring(13.0, -16.0, 0.62, 16, 4);
  [[12.5, -15.55], [13.5, -15.65], [13.45, -16.45]].forEach(([x, z]) => { for (let k = 0; k < 4; k++) P.push(part(new THREE.CylinderGeometry(0.008, 0.012, 0.28, 3), 0x5f8f4a, { x: x + (k - 1.5) * 0.04, y: GR + 0.14, z: z + (k % 2) * 0.03, rz: (k - 1.5) * 0.08 })); });
  // the brook's mouth: past the Landing it runs on through the grass, down the bank and across the sand into the sea
  // (#425). Its ribbons follow the ground's own height, found by looking straight down onto the land.
  { const ground = [new THREE.Mesh(grassG), new THREE.Mesh(sandG)], ray = new THREE.Raycaster(), down = V3(0, -1, 0);
    const heightAt = (x, z) => { ray.set(V3(x, 5, z), down); const h = ray.intersectObjects(ground, false)[0]; return h ? h.point.y : -1; };
    // (#435: smoothed so it never steps or tilts: each slice of water lies flat across, sits just above the ground
    // under its whole width, and only ever runs downhill; the muddy bank stops where the grass ends, and the water
    // widens a little as it crosses the sand into the sea)
    const curve = new THREE.CatmullRomCurve3(MOUTH.map(([x, z]) => V3(x, 0, z))), pts = [], wide = [];
    let last = Infinity, onGrass = 0;
    for (const p of curve.getSpacedPoints(80)) {
      const d = curve.getTangentAt(Math.min(1, pts.length / 80)).setY(0).normalize(), sx = -d.z * 0.45, sz = d.x * 0.45;
      const g = Math.max(heightAt(p.x, p.z), heightAt(p.x + sx, p.z + sz), heightAt(p.x - sx, p.z - sz));
      const y = Math.min(last, Math.max(g, SEA_LOCAL - 0.12)); last = y; pts.push(p.setY(y));
      if (y > GR - 0.03) onGrass = pts.length;
      if (g < SEA_LOCAL - 0.12) break;
    }
    pts.forEach((p, i) => wide.push(i < onGrass ? 1 : 1 + Math.min(1, (i - onGrass) / Math.max(1, pts.length - onGrass)) * 0.9));
    const strip = (w, lift, upto = pts.length, grow = false) => { const pos = [];
      for (let i = 0; i < upto - 1; i++) {
        const a = pts[i], b = pts[i + 1], d = b.clone().sub(a).setY(0).normalize();
        const side = (k) => V3(-d.z, 0, d.x).multiplyScalar(w * (grow ? wide[k] : 1) / 2);
        const A = [a.clone().add(side(i)), a.clone().sub(side(i))].map((v) => v.setY(a.y + lift));
        const B = [b.clone().add(side(i + 1)), b.clone().sub(side(i + 1))].map((v) => v.setY(b.y + lift));
        pos.push(...A[0].toArray(), ...B[0].toArray(), ...A[1].toArray(), ...A[1].toArray(), ...B[0].toArray(), ...B[1].toArray());
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    // (#450: no muddy strip or stones along the mouth: the strip flickered through the water as dots, and the mud edge
    // looked like a box; the water sits clear of the grass)
    mouthWater = part(strip(0.55, 0.03, pts.length, true), 0xffffff); mouthPts = pts;
  }
  PATHS.forEach((p) => P.push(part(ribbonGeo(p, 0.32, GR + 0.006), 0xd7c49b, { n: 0.12 })));
  // stepping stones across the brook, at the Crossing and on the way to the Skills Hall (always: never a second bridge)
  const stoneAt = (x, z, i) => P.push(part(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 7), 0xb9b2a2, { x: x + (i % 2 ? 0.04 : -0.04), y: GR + 0.03, z, n: 0.12 }));
  [-20.38, -20.1, -19.82].forEach((z, i) => stoneAt(8.9, z, i));
  [-19.88, -19.6, -19.32].forEach((z, i) => stoneAt(13.05, z, i));

  // ---------- the Hayward's cottage, its flower patch, and the pound ----------
  townHouse(P, W, T(HC.x, HC.z, HC.ry, GR), { w: 1.3, d: 0.9, h: 0.78, wall: 0xd6cdbb, roof: 0xcfae68, rh: 0.6, wins: [0.32], backWins: [], chimney: -0.42, doorX: -0.25 });
  { const M = T(HC.x, HC.z, HC.ry, GR); const r = mulberry32(9); for (let i = 0; i < 9; i++) P.push(part(new THREE.SphereGeometry(0.045, 5, 4), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xf4f0e6][i % 4], { x: 0.15 + r() * 0.5, y: 0.06, z: 0.62 + r() * 0.25, m: M })); P.push(part(new THREE.BoxGeometry(0.7, 0.03, 0.32), 0x6b5440, { x: 0.42, y: 0.01, z: 0.75, m: M })); }
  for (let i = 0; i < 22; i++) { const a = POUND.gate + 0.42 + (i / 21) * (TAU - 0.84); P.push(part(new THREE.BoxGeometry(0.16, 0.2, 0.1), 0xb9b2a2, { x: POUND.x + Math.cos(a) * POUND.r, y: GR + 0.1, z: POUND.z + Math.sin(a) * POUND.r, ry: -a + Math.PI / 2, n: 0.15 })); }
  const gate = new THREE.Group(); gate.position.set(POUND.x + Math.cos(POUND.gate + 0.42) * POUND.r, GR, POUND.z + Math.sin(POUND.gate + 0.42) * POUND.r); C.add(gate);
  { const G = [], len = 2 * POUND.r * Math.sin(0.42); [0.06, 0.15].forEach((y) => G.push(part(new THREE.BoxGeometry(0.025, 0.03, len), 0x8c6b4b, { y, z: -len / 2 }))); [0, -len].forEach((z) => G.push(part(new THREE.BoxGeometry(0.03, 0.2, 0.03), 0x6f5640, { y: 0.1, z }))); bake(G, gate); }
  const GATE_SHUT = -(POUND.gate + 0.42); gate.rotation.y = GATE_SHUT;

  // ---------- the Green: the Meeting Oak (its crown moves on its own), the benches, sheep, geese ----------
  P.push(part(new THREE.CylinderGeometry(0.13, 0.2, 1.15, 7), 0x6b5440, { x: OAK.x, y: GR + 0.57, z: OAK.z }));
  [[0.5, 0.3], [-0.4, 0.45], [0.1, -0.5]].forEach(([dx, dz]) => P.push(rod([OAK.x, GR + 0.95, OAK.z], [OAK.x + dx, GR + 1.35, OAK.z + dz], 0.05, 0x6b5440)));
  P.push(rod([OAK.x, GR + 0.66, OAK.z], [OAK.x + 0.36, GR + 0.74, OAK.z + 0.36], 0.035, 0x6b5440));     // the low branch where the squirrel sits
  const crown = new THREE.Group(); crown.position.set(OAK.x, GR + 1.2, OAK.z); C.add(crown);
  { const Q = [], r = mulberry32(21); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; Q.push(part(new THREE.IcosahedronGeometry(0.5 + r() * 0.2, 0), [0x5d8f4f, 0x6e9e55, 0x7fae5e, 0x6a9a50][i % 4], { x: Math.cos(a) * 0.55, y: 0.35 + r() * 0.35, z: Math.sin(a) * 0.55, n: 0.12 })); } Q.push(part(new THREE.IcosahedronGeometry(0.62, 0), 0x6e9e55, { y: 0.75 })); bake(Q, crown); }
  const BENCH_AT = [Math.PI / 2, (7 / 6) * Math.PI, (11 / 6) * Math.PI].map((a) => ({ x: OAK.x + Math.cos(a) * 0.95, z: OAK.z + Math.sin(a) * 0.95, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) }));
  BENCH_AT.forEach((b) => bench(P, T(b.x, b.z, b.ry, GR)));
  // once mended, the meeting's benches are full (the Bargeman, the Baker and the Deckhand, as town villagers)
  // (#433: seated, in the town villagers' simple style: body on the seat, knees forward, boots on the grass)
  const sitters = BENCH_AT.map((b, i) => {
    const coat = [0x3f5a7a, 0xe8c27a, 0x8fae8a][i], hair = [0xb9b3aa, 0x6b4532, 0x8a6a4e][i], legs = [0x4a4a52, 0x7a5a40, 0x5d6b7a][i];
    const g = new THREE.Group(), Q = [];
    Q.push(part(new THREE.CapsuleGeometry(0.105, 0.14, 3, 7), coat, { y: 0.44, z: 0.045 }));
    Q.push(part(new THREE.SphereGeometry(0.1, 8, 7), 0xe2b892, { y: 0.69, z: 0.055, n: 0.02 }));
    Q.push(part(new THREE.SphereGeometry(0.104, 8, 7, 0, Math.PI * 2, 0, Math.PI / 2), hair, { y: 0.705, z: 0.05 }));
    [-0.055, 0.055].forEach((x) => { Q.push(part(new THREE.BoxGeometry(0.085, 0.08, 0.2), legs, { x, y: 0.3, z: 0.13 })); Q.push(part(new THREE.BoxGeometry(0.08, 0.26, 0.08), legs, { x, y: 0.15, z: 0.22 })); Q.push(part(new THREE.BoxGeometry(0.085, 0.05, 0.12), 0x3a3230, { x, y: 0.025, z: 0.25 })); });
    bake(Q, g); g.position.set(b.x, GR, b.z); g.rotation.y = b.ry; C.add(g); return g;
  });
  const mover = (build, s = 1) => { const g = new THREE.Group(); const Q = []; build(Q); bake(Q, g); g.scale.setScalar(s * A); C.add(g); return g; };
  const sheep = [[13.4, -17.55, 0.6], [14.2, -16.9, 2.3], [12.9, -18.05, -0.4]].map(([x, z, ry], i) => { const g = mover((Q) => sheepParts(Q, 0.75), LIFE); g.position.set(x, GR, z); g.rotation.y = ry; return { g, x, z, p: i * 2.1 }; });
  const lamb = mover((Q) => sheepParts(Q, 0.42, 0xfbf8f0), LIFE); lamb.position.set(MOTHER.x + 0.48, GR, MOTHER.z + 0.12); lamb.rotation.y = 2.6;
  const goat = mover(goatParts, 0.6 * LIFE);
  const geese = GOOSE_AT.map(() => mover(gooseParts, 0.72 * LIFE));

  // ---------- the Almshouse, on the bank by the bridge, its door lantern always lit (#419) ----------
  townHouse(P, W, T(ALMS.x, ALMS.z, ALMS.ry, GR), { w: 1.6, d: 0.8, h: 0.72, wall: 0xf1e6d2, roof: 0x9d8ab8, rh: 0.5, wins: [-0.55, 0.55], backWins: [-0.4, 0.4], chimney: 0.5 });
  { const M = T(ALMS.x, ALMS.z, ALMS.ry, GR); P.push(part(new THREE.BoxGeometry(0.05, 0.05, 0.12), 0x3a3230, { x: 0.2, y: 0.5, z: 0.45, m: M }));
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.07), lampOn); core.position.copy(V3(0.2, 0.43, 0.51).applyMatrix4(M));
    lamps.push({ core, pool: pool(core.position.x, core.position.z, 2.2), always: true }); }
  // where the Almshouse stood in the first sketch: a vegetable garden by the lane
  { const M = T(6.7, -22.9, 0.12, GR);
    for (let row = 0; row < 4; row++) { P.push(part(new THREE.BoxGeometry(1.5, 0.05, 0.16), 0x6b5440, { y: 0.02, z: -0.35 + row * 0.24, m: M })); for (let k = 0; k < 6; k++) P.push(part(new THREE.IcosahedronGeometry(0.07, 0), [0x6e9e55, 0x8fbb6c, 0x7fae5e][(row + k) % 3], { x: -0.62 + k * 0.25, y: 0.09, z: -0.35 + row * 0.24, m: M, n: 0.1 })); }
    for (let i = 0; i < 9; i++) if (i !== 4) P.push(part(new THREE.BoxGeometry(0.03, 0.16, 0.03), 0xf1ead8, { x: -0.8 + i * 0.2, y: 0.08, z: 0.6, m: M })); }

  // ---------- Market Lane: four little shops; the bakery is the second, always open ----------
  SHOPS.forEach((s, si) => {
    const M = T(s.x, SHOP_Z, 0, GR);
    P.push(part(new THREE.BoxGeometry(1.05, 0.82, SHOP_D), s.wall, { y: 0.41, m: M, n: 0.06 }));
    P.push(part(roofGeo(1.05, SHOP_D, 0.5), s.roof, { y: 0.82, m: M, n: 0.12 }));
    P.push(part(new THREE.BoxGeometry(tall ? 0.26 : 0.2, tall ? 0.62 : 0.38, 0.03), 0x7a5a40, { x: 0.3, y: tall ? 0.31 : 0.19, z: SHOP_D / 2 + 0.012, m: M }));
    W.push(part(new THREE.BoxGeometry(0.42, 0.24, 0.03), 0xffffff, { x: -0.16, y: 0.42, z: SHOP_D / 2 + 0.014, m: M }));
    P.push(part(new THREE.BoxGeometry(0.5, 0.035, 0.08), 0xd8cdb8, { x: -0.16, y: 0.285, z: SHOP_D / 2 + 0.04, m: M }));
    const AW = s.bakery ? P : LM;
    for (let k = 0; k < 6; k++) AW.push(part(new THREE.BoxGeometry(0.1, 0.02, 0.3), s.aw[k % 2], { x: -0.41 + k * 0.1, y: 0.62, z: SHOP_D / 2 + 0.14, rx: 0.35, m: M }));
    if (!s.bakery) {
      LW.push(part(new THREE.BoxGeometry(0.46, 0.28, 0.025), 0x8c6b4b, { x: -0.16, y: 0.42, z: SHOP_D / 2 + 0.03, m: M }));
      LW.push(part(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), s.aw[0], { x: -0.16, y: 0.64, z: SHOP_D / 2 + 0.04, rz: Math.PI / 2, m: M }));
      LM.push(part(new THREE.BoxGeometry(0.22, 0.12, 0.16), 0x9a7650, { x: -0.38, y: 0.06, z: SHOP_D / 2 + 0.16, m: M }));
      for (let a = 0; a < 4; a++) LM.push(part(new THREE.SphereGeometry(0.035, 5, 4), [0xc46f63, 0xe8c27a, 0x8fbb6c][(a + si) % 3], { x: -0.45 + a * 0.045, y: 0.14, z: SHOP_D / 2 + 0.16, m: M }));
    }
  });
  { const a = V3(8.0, GR + 1.05, -21.85), b = V3(12.9, GR + 1.05, -21.85);
    for (let i = 0; i < 18; i++) { const k = (i + 0.5) / 18, p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * 0.18; LM.push(part(new THREE.ConeGeometry(0.055, 0.11, 3), [0xe8a7b4, 0xf5d36b, 0x9cc4b8, 0xb7a3d6][i % 4], { x: p.x, y: p.y - 0.06, z: p.z, rx: Math.PI, ry: Math.PI / 6 })); }
    LM.push(rod([8.0, GR + 1.05, -21.85], [10.45, GR + 0.87, -21.85], 0.005, 0xc9b48a), rod([10.45, GR + 0.87, -21.85], [12.9, GR + 1.05, -21.85], 0.005, 0xc9b48a)); }
  // the lane's lamps, the Crossing's and the bridge foot's: dark while worn, lit once mended
  // (the same post as the Mill's: sage-grey iron, a little cap, a warm head; two of them carry a real light)
  [[8.0, -21.85, 0], [10.45, -21.15, 1], [12.9, -21.85, 0], [8.3, -19.3, 1], [6.25, -15.9, 0], [12.6, -17.6, 0], [14.6, -20.1, 0]].forEach(([x, z, real]) => {
    P.push(part(new THREE.CylinderGeometry(0.04 * LIFE, 0.06 * LIFE, 1.2 * LIFE, 6), 0x4c5a55, { x, y: GR + 0.6 * LIFE, z }));
    P.push(part(new THREE.ConeGeometry(0.13 * LIFE, 0.12 * LIFE, 6), 0x4c5a55, { x, y: GR + 1.32 * LIFE, z }));
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.12 * LIFE, 0.14 * LIFE, 0.12 * LIFE), lampOff); core.position.set(x, GR + 1.2 * LIFE, z);
    let light = null; if (real) { light = new THREE.PointLight(0xffc56b, 0, 4.5, 2); light.position.set(x, GR + 1.1 * LIFE, z); }
    lamps.push({ core, pool: pool(x, z), light });
  });

  // ---------- the Skills Hall: a bare frame while worn, built once mended ----------
  { const M = T(SH.x, SH.z, -0.12, GR), wood = 0xc9a87a;
    HW.push(part(new THREE.BoxGeometry(SH.w + 0.1, 0.06, SH.d + 0.1), 0xb9b2a2, { y: 0.03, m: M }));
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) HW.push(part(new THREE.BoxGeometry(0.07, SH.h, 0.07), wood, { x: sx * SH.w / 2, y: SH.h / 2, z: sz * SH.d / 2, m: M }));
    [-1, 1].forEach((sz) => HW.push(part(new THREE.BoxGeometry(SH.w, 0.07, 0.07), wood, { y: SH.h, z: sz * SH.d / 2, m: M })));
    for (const sx of [-1, 0, 1]) { HW.push(part(new THREE.BoxGeometry(0.06, 0.06, SH.d), wood, { x: sx * SH.w / 2, y: SH.h, m: M })); [-1, 1].forEach((sz) => HW.push(rod(V3(sx * SH.w / 2, SH.h, sz * SH.d / 2).applyMatrix4(M).toArray(), V3(sx * SH.w / 2, SH.h + 0.55, 0).applyMatrix4(M).toArray(), 0.03, wood))); }
    HW.push(rod(V3(-SH.w / 2, SH.h + 0.55, 0).applyMatrix4(M).toArray(), V3(SH.w / 2, SH.h + 0.55, 0).applyMatrix4(M).toArray(), 0.035, wood));
    for (let i = 0; i < 4; i++) HW.push(part(new THREE.BoxGeometry(0.7, 0.05, 0.12), wood, { x: -0.3 + (i % 2) * 0.1, y: 0.05 + i * 0.05, z: SH.d / 2 + 0.35, ry: 0.2 * i, m: M }));
    HM.push(part(new THREE.BoxGeometry(SH.w, SH.h, SH.d), wood, { y: SH.h / 2, m: M, n: 0.1 }));
    HM.push(part(roofGeo(SH.w, SH.d, 0.6), 0x6f7f92, { y: SH.h, m: M, n: 0.1 }));
    HM.push(part(new THREE.BoxGeometry(0.5, 0.6, 0.03), 0x7a5a40, { y: 0.3, z: SH.d / 2 + 0.012, m: M }));
    [-0.62, 0.62].forEach((x) => HMW.push(part(new THREE.BoxGeometry(0.3, 0.26, 0.03), 0xffffff, { x, y: 0.62, z: SH.d / 2 + 0.014, m: M })));
    HM.push(part(new THREE.BoxGeometry(0.9, 0.14, 0.03), 0xe8c27a, { y: 0.88, z: SH.d / 2 + 0.014, m: M })); }
  // the Bargeman's cottage
  townHouse(P, W, T(15.65, -21.05, -0.35, GR), { w: 1.0, d: 0.8, h: 0.7, wall: 0xe4eef0, roof: 0x5d7f86, rh: 0.5, wins: [-0.25], chimney: 0.3, doorX: 0.22 });

  // ---------- the Landing: a stone edge and the Bargeman's barge (his own, faded sea-blue with mustard trim) ----------
  P.push(part(new THREE.BoxGeometry(1.8, 0.3, 0.42), 0xb9b2a2, { x: 15.3, y: GR - 0.12, z: -18.33, n: 0.12 }));
  [[14.6, -18.35], [16.0, -18.35]].forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.05, 0.06, 0.18, 6), 0x4a4038, { x, y: GR + 0.09, z })));
  const barge = new THREE.Group(); barge.position.set(15.35, GR - 0.02, -19.0); C.add(barge);
  { const sh = new THREE.Shape(); sh.moveTo(-0.72, 0); sh.lineTo(0.62, 0); sh.lineTo(0.8, 0.2); sh.lineTo(-0.78, 0.2); sh.lineTo(-0.72, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }); hg.translate(0, -0.08, -0.23);
    bake([part(hg, 0x5d7f86, { n: 0.08 }), part(new THREE.BoxGeometry(1.5, 0.035, 0.48), 0xe8c27a, { y: 0.13 }), part(new THREE.BoxGeometry(0.42, 0.24, 0.36), 0xe4eef0, { x: -0.4, y: 0.24 }), part(new THREE.BoxGeometry(0.48, 0.04, 0.42), 0x9d8ab8, { x: -0.4, y: 0.38 }), part(new THREE.BoxGeometry(0.62, 0.1, 0.38), 0x7a6a50, { x: 0.25, y: 0.17, n: 0.2 })], barge); }

  // ---------- trees round the back and sides ----------
  [[5.6, -24.0, 0.9], [10.4, -24.7, 0.85], [15.3, -23.9, 0.9]].forEach(([x, z, s], i) => tree(P, x, z, s, 31 + i));
  // blossom trees and flower patches, in the town's own pinks, lilacs and golds, so the Commons belongs with the
  // Shore and the Harbour (#428). Every spot is clear of the houses, the paths, the oak's benches and the animals' routes.
  { const r = mulberry32(61), R = (a, b) => a + r() * (b - a);
    const PINK = [0xe8a7b4, 0xf0c2c0, 0xdc94a6], LILAC = [0xb7a3d6, 0xd2c4ea, 0xa792c8], GOLD = [0xd9c27a, 0xc9b268, 0xe3d18e];
    const blossom = (x, z, colors, s) => {
      P.push(part(new THREE.CylinderGeometry(0.06, 0.09, 0.8, 5), 0x6e5745, { x, y: GR + 0.4 * s, z, s }));
      for (let i = 0; i < 7; i++) P.push(part(new THREE.IcosahedronGeometry(R(0.28, 0.46), 0), colors[i % colors.length], { x: x + R(-0.38, 0.38) * s, y: GR + R(0.9, 1.4) * s, z: z + R(-0.38, 0.38) * s, s, n: 0.12 }));
    };
    blossom(11.9, -15.35, GOLD, 0.72); blossom(16.2, -16.6, LILAC, 0.8);
    blossom(8.0, -24.5, PINK, 0.85); blossom(12.9, -24.6, LILAC, 0.85); blossom(5.35, -19.0, PINK, 0.65);
    const FLOWER = [0xfff4d6, 0xe8a7b4, 0xb7a3d6, 0xf5d36b];
    [[8.9, -16.3, 1, 0.45], [12.0, -16.7, 3, 0.35], [14.9, -17.4, 2, 0.35], [16.4, -18.0, 0, 0.4], [9.6, -20.85, 1, 0.3], [14.0, -20.45, 3, 0.3], [6.3, -21.6, 2, 0.3]].forEach(([px, pz, c, rad]) => {
      for (let i = 0; i < 26; i++) { const a = R(0, TAU), d = Math.sqrt(r()) * rad;
        P.push(part(new THREE.SphereGeometry(0.045, 5, 4), r() < 0.75 ? FLOWER[c] : FLOWER[Math.floor(R(0, 4))], { x: px + Math.cos(a) * d, y: GR + 0.06, z: pz + Math.sin(a) * d, s: R(0.7, 1.2), n: 0.04 })); }
      for (let i = 0; i < 8; i++) { const a = R(0, TAU), d = Math.sqrt(r()) * rad; P.push(part(new THREE.ConeGeometry(0.035, 0.12, 4), [0x7fae5e, 0x6e9e55][i % 2], { x: px + Math.cos(a) * d, y: GR + 0.05, z: pz + Math.sin(a) * d })); }
    }); }

  // ---------- people: the town's simple villagers, two children by the oak, and the Hayward ----------
  const folk = [[9.75, -21.7, 0xe8c27a, 0x2e2420, 0.3], [11.4, -21.35, 0x9cc4b8, 0x6b4532, -0.6], [7.0, -21.95, 0x7a5670, 0xb9b3aa, 0.6], [14.9, -18.0, 0x3f5a7a, 0xb9b3aa, 0.9]].map(([x, z, coat, hair, ry]) => { const v = makeVillager(coat, hair); v.scale.setScalar(LIFE); v.position.set(x, GR, z); v.rotation.y = ry; C.add(v); return v; });
  // two shoppers stroll Market Lane from shop to shop, stopping at each window (#436). Each keeps to its own stretch
  // of the lane's path (z -21.55 and -21.4), clear of the crates (z -21.79 and beyond), the lamp at (10.45, -21.15)
  // and each other (their stretches don't overlap).
  // (#441) two more stroll too, each on its own clear stretch of path: one by the vegetable garden's gate (z -21.55,
  // x 6.95 to 7.75, 0.45 clear of the lamp at (8.0, -21.85), well short of the first shopper at 9.15), stopping to
  // look over the garden; one by the brook's mouth (z -18.0, x 14.5 to 15.45, on the path's line, clear of the
  // flowers at (14.9, -17.4) and (16.4, -18.0), the brook 0.95 beyond), stopping to watch the water.
  const shoppers = [{ v: folk[0], z: -21.55, stops: [9.15, 9.75, 10.3] }, { v: folk[1], z: -21.42, stops: [11.0, 11.75, 12.45] },
    { v: folk[2], z: -21.55, stops: [6.95, 7.35, 7.75] }, { v: folk[3], z: -18.0, stops: [14.5, 15.0, 15.45] }];
  const kids = [[11.5, -18.25], [11.8, -18.05]].map(([x, z], i) => { const v = makeVillager([0xc46f63, 0x6d84a8][i], [0x6b4532, 0x1f1a18][i]); v.scale.setScalar(0.7 * LIFE); v.position.set(x, GR, z); v.rotation.y = 0.8; C.add(v); v.userData.home = V3(x, GR, z); return v; });
  // butterflies over the Green (#442), like the Mill's: each flutters round its own little patch, 0.5 to 0.75 above
  // the grass, over the heads of the sheep and the children, under the oak's crown (its leaves start at 0.85 and
  // reach x 12.05; every patch is further out) and at least 0.6 from the lamp at (12.6, -17.6)
  const flutters = [[13.0, -16.0, 0.4, 0xf5d36b], [13.75, -17.2, 0.35, 0xe8a7b4], [12.2, -18.45, 0.3, 0xb7a3d6], [14.5, -16.6, 0.3, 0xfff4d6]].map(([x, z, rad, c], i) => {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    const w = [-1, 1].map((sd) => { const q = new THREE.Group(); const b = new THREE.Mesh(new THREE.CircleGeometry(0.07, 5), m); b.rotation.x = -Math.PI / 2; b.position.x = sd * 0.07; q.add(b); g.add(q); return q; });
    g.userData = { w, x, z, rad, a: i * 1.7 }; C.add(g); return g;
  });
  // smoke curls from the three chimneys (#443): the Hayward's cottage, the Almshouse and the Bargeman's cottage,
  // as from every other house in town (blue-grey at night, like the town's mist). Their fires are always lit.
  const smokes = [];
  [[HC.x, HC.z, HC.ry, -0.42, 0.78, 0.6, 0.9], [ALMS.x, ALMS.z, ALMS.ry, 0.5, 0.72, 0.5, 0.8], [15.65, -21.05, -0.35, 0.3, 0.7, 0.5, 0.8]].forEach(([x, z, ry, cx, h, rh, d], hi) => {
    const top = V3(cx, h + rh * 0.55 + 0.27, -d * 0.2).applyMatrix4(T(x, z, ry, GR));
    for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xd9d6cc, transparent: true, opacity: 0, depthWrite: false })); C.add(sp); smokes.push({ s: sp, base: top, p: i / 4 + hi * 0.13 }); }
  });
  const keeper = makeHayward(LIFE); keeper.g.position.set(KP.x, GR, KP.z); keeper.g.rotation.y = KP.ry; C.add(keeper.g);
  const sparks = points(24, 0xffe3a0, 5, { add: true, atten: false, opacity: 0 }); keeper.g.add(sparks.p);
  const sr = mulberry32(37), sparkSeed = Array.from({ length: 24 }, () => [sr() * 6.28, 0.4 + sr() * 0.7, 0.3 + sr() * 1.7, 0.4 + sr() * 0.8]);

  // ---------- the way over from the Shore: stepping stones, then the stone bridge (#401, #421) ----------
  // From the Commons' corner to the nearest point of the Shore's sand, clear of the tall ship's lane.
  const SAND = blob(1.5, -1, 7.2, 26, 0.16, 7);
  const LAND_END = W2(5.9, 0, -15.42).setY(0);     // right at the start of the path (#430)
  let SHORE_END = V3(4.4, 0, -8.4);
  { const dir = V3(2.6, 0, 1.4).sub(LAND_END).normalize(); for (let s = 0; s < 14; s += 0.05) { const p = LAND_END.clone().addScaledVector(dir, s); if (inPoly(p.x, p.z, SAND)) { SHORE_END = p.addScaledVector(dir, 0.55); break; } } }
  const wayWorn = new THREE.Group(), wayMended = new THREE.Group(); root.add(wayWorn, wayMended);
  const bridgeMat = vcMat.clone();      // its own, so the lesson can build the bridge stone by stone (#444)
  const L = LAND_END.distanceTo(SHORE_END), wayRy = Math.atan2(-(SHORE_END.z - LAND_END.z), SHORE_END.x - LAND_END.x);
  const wayM = T(LAND_END.x, LAND_END.z, wayRy);     // local x runs from the Commons (0) to the Shore (L)
  { const B = [], bar = [];
    for (let i = 0; i <= 10; i++) { const k = i / 10; bar.push([k * L, 0.75 + Math.sin(k * Math.PI) * 0.15]); }
    const shape = [...bar.map(([x, w]) => new THREE.Vector2(x, w)), ...bar.slice().reverse().map(([x, w]) => new THREE.Vector2(x, -w))].map((v) => { const p = V3(v.x, 0, v.y).applyMatrix4(wayM); return new THREE.Vector2(p.x, -p.z); });
    B.push(part(slab(shape, -0.32, 0.7, 0.25), 0xe8d9b4, { n: 0.08 }));
    bake(B, root);                                     // the sandy shallow stays under the bridge too
    const S = [], ns = Math.round(L / 0.5);
    for (let i = 0; i < ns; i++) S.push(part(new THREE.CylinderGeometry(0.16, 0.19, 0.5, 7), 0xb9b2a2, { x: 0.95 + i * (L - 1.2) / (ns - 1), y: -0.05, z: (i % 2 ? 0.07 : -0.07), n: 0.14, m: wayM }));
    bake(S, wayWorn);
    // the humped stone bridge: a deck of stone blocks in three greys along a gentle curve, a low parapet each side,
    // a stone foot at each end, two piers, and an arch of stones under each of the three spans
    const SB = [], STONE = 0xb9b2a2;
    const a = V3(LAND_END.x, GR, LAND_END.z), b = V3(SHORE_END.x, SA, SHORE_END.z), mid = a.clone().lerp(b, 0.5); mid.y += 1.0;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b), side = V3(0, 0, 0), tan = V3(0, 0, 0), up = V3(0, 1, 0);
    const len = curve.getLength(), n = Math.round(len / 0.24);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = curve.getPointAt(t); curve.getTangentAt(t, tan); const ry = Math.atan2(tan.x, tan.z);
      const pm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.asin(tan.y), ry, 0, 'YXZ')).setPosition(p);
      SB.push(part(new THREE.BoxGeometry(0.92, 0.2, 0.26), [STONE, 0xa79f8f, 0xc4bdad][i % 3], { y: -0.06, m: pm, n: 0.1 }));
      side.crossVectors(up, tan).normalize();
      [-1, 1].forEach((sd) => { const q = p.clone().addScaledVector(side, sd * 0.42); SB.push(part(new THREE.BoxGeometry(0.1, 0.22, 0.26), 0xa79f8f, { x: q.x, y: q.y + 0.13, z: q.z, ry, n: 0.12 })); });
    }
    const ry = Math.atan2(b.x - a.x, b.z - a.z);
    [a, b].forEach((q) => SB.push(part(new THREE.BoxGeometry(0.95, 1.2, 0.5), 0xa79f8f, { x: q.x, y: q.y - 0.68, z: q.z, ry, n: 0.12 })));
    const sup = [0, 1 / 3, 2 / 3, 1];
    [1, 2].forEach((k) => { const p = curve.getPointAt(sup[k]); const top = p.y - 0.16; SB.push(part(new THREE.BoxGeometry(0.85, top + 0.9, 0.42), STONE, { x: p.x, y: (top - 0.9) / 2, z: p.z, ry, n: 0.14 })); });
    for (let k = 0; k < 3; k++) { const p0 = curve.getPointAt(sup[k]), p1 = curve.getPointAt(sup[k + 1]), N = 9;
      for (let j = 0; j <= N; j++) { const u = j / N, q = p0.clone().lerp(p1, u), deck = curve.getPointAt(lerp(sup[k], sup[k + 1], u)).y - 0.17;
        const yA = 0.02 + (deck - 0.02) * Math.pow(Math.sin(u * Math.PI), 0.6) * 0.82;
        SB.push(part(new THREE.BoxGeometry(0.86, Math.max(0.12, deck - yA + 0.06), 0.3), [0xa79f8f, STONE][j % 2], { x: q.x, y: (deck + yA) / 2, z: q.z, ry, n: 0.12 })); } }
    bake(SB, wayMended, { mat: bridgeMat });
  }

  // ---------- bake ----------
  if (mouthWater) water.push(mouthWater);
  bake(water, C, { mat: brookMat, cast: false });
  bake(P, C); bake(W, C, { mat: winMat, cast: false });
  bake(LW, laneWorn); bake(LM, laneMended); bake(HW, hallWorn); bake(HM, hallMended); bake(HMW, hallMended, { mat: winMat, cast: false });
  lamps.forEach((l) => { C.add(l.core, l.pool); if (l.light) C.add(l.light); });
  root.traverse((o) => { if (o.isMesh && o.material !== lampOn && o.material !== winMat && !o.material.isMeshBasicMaterial) o.receiveShadow = true; });

  // ---------- little birds perched along the shops' ridges, hopping and turning now and then (#432) ----------
  const birds = [[8.25, 1], [8.75, -1], [9.95, 1], [11.15, -1], [11.45, 1], [12.4, -1]].map(([x, f], i) => {
    const g = mover((Q) => {
      Q.push(part(new THREE.SphereGeometry(0.05, 6, 5), [0x8a6a4e, 0x9a8a7a, 0x7a6a5e][i % 3], { sx: 1.35, n: 0.08 }));
      Q.push(part(new THREE.SphereGeometry(0.032, 6, 5), [0x6b5440, 0x7a6e64, 0x5e5048][i % 3], { x: 0.055, y: 0.035 }));
      Q.push(part(new THREE.ConeGeometry(0.009, 0.03, 4), 0xe8a24a, { x: 0.09, y: 0.032, rz: -Math.PI / 2 }));
      Q.push(part(new THREE.BoxGeometry(0.06, 0.012, 0.035), [0x6b5440, 0x7a6e64, 0x5e5048][i % 3], { x: -0.07, y: 0.01, rz: 0.3 }));
      if (i % 2) Q.push(part(new THREE.SphereGeometry(0.03, 6, 5), 0xd98a6a, { x: 0.04, y: -0.005, sx: 1.2 }));    // a robin's breast
    });
    g.position.set(x, GR + 0.82 + 0.5 + 0.045, SHOP_Z); g.rotation.y = f > 0 ? Math.PI / 2 : -Math.PI / 2;
    return { g, x, face: g.rotation.y, p: i * 1.7 };
  });

  // ---------- surprise props ----------
  const squirrel = mover(squirrelParts); squirrel.visible = false;
  const acorn = mover((Q) => { Q.push(part(new THREE.SphereGeometry(0.03, 6, 5), 0xa8743a, { sy: 1.3 })); Q.push(part(new THREE.CylinderGeometry(0.032, 0.03, 0.02, 6), 0x6b4a34, { y: 0.03 })); }); acorn.visible = false;
  const leaves = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshLambertMaterial({ color: [0x8fbb6c, 0xd9b45a, 0x7fae5e, 0xc98f4a, 0x9cc477][i], side: THREE.DoubleSide })); m.visible = false; C.add(m); return m; });
  const sticks = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), new THREE.MeshLambertMaterial({ color: i ? 0x8c6b4b : 0xc9a87a })); m.rotation.z = Math.PI / 2; m.visible = false; C.add(m); return m; });

  // ---------- worn or mended ----------
  let isMended = false;
  // each part can be mended on its own (the lesson mends them one at a time, #444); in town they all go together
  const parts = { lane: false, hall: false, way: false, lamps: false };
  function setParts(o) {
    Object.assign(parts, o);
    laneWorn.visible = !parts.lane; laneMended.visible = parts.lane; hallWorn.visible = !parts.hall; hallMended.visible = parts.hall;
    wayWorn.visible = !parts.way; wayMended.visible = parts.way;
    lamps.forEach((l) => { l.lit = l.always || parts.lamps; l.core.material = l.lit ? lampOn : lampOff; });
  }
  function setMended(on) {
    isMended = !!on;
    setParts({ lane: isMended, hall: isMended, way: isMended, lamps: isMended });
    sitters.forEach((s) => { s.visible = isMended && !inside; });
  }
  setMended(false);
  // inside, the people are the lesson's own, made like the keepers; the town's little villagers stay in town
  if (inside) [...folk, ...kids, ...sitters, keeper.g].forEach((o) => { o.visible = false; });

  // ---------- tap areas: the keeper, the cottage (the quiz, later), and the four surprises ----------
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (geo, name, pos, go) => { const m = new THREE.Mesh(geo, hitMat); m.position.copy(pos); if (go) m.userData.go = go; else m.userData.surprise = name; root.add(m); return m; };
  const hits = [
    hit(new THREE.SphereGeometry(0.6, 8, 6), 'goat', W2(POUND.x, GR + 0.25, POUND.z)),
    hit(new THREE.SphereGeometry(0.85, 8, 6), 'geese', W2(11.65, GR + 0.2, -18.95)),
    hit(new THREE.SphereGeometry(0.5, 8, 6), 'sticks', W2(11.65, GR + 0.3, -18.15)),
    hit(new THREE.SphereGeometry(1.0, 8, 6), 'squirrel', W2(OAK.x, GR + 1.5, OAK.z)),
    hit(new THREE.CapsuleGeometry(0.42, 0.8, 3, 8), null, W2(KP.x, GR + 0.62, KP.z), 'commons'),
    hit(new THREE.BoxGeometry(1.4, 1.2, 1.0), null, W2(HC.x, GR + 0.6, HC.z), 'cottage')
  ];
  hits[5].rotation.y = HC.ry;

  // ---------- the surprises ----------
  const clock = { goat: -1, geese: -1, sticks: -1, squirrel: -1 };
  const LENGTH = { goat: 9, geese: 8.6, sticks: 11.4, squirrel: 9.0 };
  const pace = reduced ? 0.6 : 1;
  function surprise(name) {
    if (!(name in clock) || clock[name] >= 0) return false;
    if (name === 'sticks') kids.forEach((k) => { k.userData.from = k.position.clone(); k.position.y = GR; });
    clock[name] = 0; return true;
  }
  function rest(id) {
    if (id === 'goat') { goat.position.set(POUND.x - 0.1, GR, POUND.z - 0.05); goat.rotation.set(0, 0.4, 0); gate.rotation.y = GATE_SHUT; }
    if (id === 'geese') geese.forEach((g, i) => { g.position.set(GOOSE_AT[i], GR, -18.95 + (i % 2) * 0.06); g.rotation.set(0, 0, 0); });
    if (id === 'squirrel') { squirrel.visible = false; acorn.visible = false; leaves.forEach((l) => { l.visible = false; }); crown.rotation.set(0, 0, 0); }
    if (id === 'sticks') { kids.forEach((k) => { k.position.copy(k.userData.from || k.userData.home); k.position.y = GR; }); sticks.forEach((s) => { s.visible = false; }); }
  }
  Object.keys(clock).forEach(rest);
  // the children run to the Crossing's bank (stepping stones there, never onto the water) and drop sticks upstream
  const KID_ROUTE = (i) => [[kids[i].userData.from.x, kids[i].userData.from.z], [11.0, -18.4], [9.6, -18.55], [8.85, -19.25], [i ? 8.4 : 8.7, -19.6]];
  function play(id, t) {
    if (id === 'goat') {
      const open = t < 1 ? ease(t / 0.8) : t < 7.6 ? 1 : 1 - ease((t - 7.6) / 0.8);
      gate.rotation.y = GATE_SHUT + open * 1.6;
      let u = 0, back = false;
      if (t >= 0.8 && t < 3.2) u = ease((t - 0.8) / 2.4); else if (t >= 3.2 && t < 5.2) u = 1; else if (t >= 5.2 && t < 7.6) { u = 1 - ease((t - 5.2) / 2.4); back = true; }
      const p = along(GOAT_ROUTE, u), trot = (t > 0.8 && t < 3.2) || (t > 5.2 && t < 7.6);
      goat.position.set(p.x, GR + (trot ? Math.abs(Math.sin(t * 11)) * 0.04 : 0), p.z);
      if (t < 0.8) goat.rotation.y = lerp(0.4, headingTo(0.65, 0.25), ease(t / 0.8));
      else if (t < 3.2) goat.rotation.y = headingTo(p.dx, p.dz);
      else if (t < 5.2) { goat.rotation.y = headingTo(-0.4, 0.5); goat.rotation.z = -0.25 * Math.max(0, Math.sin((t - 3.2) * 6)); }
      else if (t < 7.6) { goat.rotation.z = 0; goat.rotation.y = headingTo(-p.dx, -p.dz); }
      else goat.rotation.y = lerp(goat.rotation.y, 0.4, 0.05);
      if (back && u < 0.02) goat.rotation.y = headingTo(-0.65, -0.25);
    }
    if (id === 'geese') {
      geese.forEach((g, i) => {
        const go = seg(t, 0.2 + i * 0.25, 3.6 + i * 0.25), ret = seg(t, 4.6 + (3 - i) * 0.2, 8.0 + (3 - i) * 0.2), moving = (go > 0 && go < 1) || (ret > 0 && ret < 1);
        g.position.x = GOOSE_AT[i] + 1.75 * ease(go) - 1.75 * ease(ret);
        g.position.y = GR + (moving ? Math.abs(Math.sin(t * 9 + i)) * 0.03 : 0);
        g.rotation.y = t < 3.9 + i * 0.25 ? 0 : t < 4.6 + (3 - i) * 0.2 ? Math.PI * ease(seg(t, 3.9 + i * 0.25, 4.5 + (3 - i) * 0.2)) : ret < 1 ? Math.PI : Math.PI * (1 - ease(seg(t, 8.0 + (3 - i) * 0.2, 8.5)));
        g.rotation.z = moving ? Math.sin(t * 9 + i) * 0.08 : 0;
      });
    }
    if (id === 'squirrel') {
      // up the trunk once round, out along the low branch on the visitor's side while the crown shakes, back down,
      // out onto the open grass in front to nibble an acorn, then a dash round behind the trunk
      squirrel.visible = t < 8.8;
      const FRONT = Math.PI / 4, up = seg(t, 0, 1.8), out = seg(t, 1.8, 2.4), back = seg(t, 4.0, 4.5), down = seg(t, 4.5, 5.6), run = seg(t, 5.6, 6.1), dash = seg(t, 7.7, 8.6);
      let a = FRONT, r = 0.17, y = GR + 0.68, tilt = 0, face = -FRONT;
      if (t < 1.8) { a = FRONT - TAU + up * TAU; y = GR + 0.04 + up * 0.62; tilt = 1.2; face = -a - Math.PI / 2; }
      else if (t < 4.0) { r = 0.17 + ease(out) * 0.2; y = GR + 0.68 + ease(out) * 0.08; }
      else if (t < 4.5) { r = 0.37 - ease(back) * 0.2; y = GR + 0.76 - ease(back) * 0.08; face = -a + Math.PI; }
      else if (t < 5.6) { a = FRONT - down * TAU; y = GR + 0.68 - down * 0.64; tilt = -1.2; face = -a + Math.PI / 2; }
      else if (t < 7.7) { r = 0.17 + ease(run) * 0.5; y = GR + 0.04 + (run < 1 ? Math.abs(Math.sin(t * 16)) * 0.04 : 0); tilt = run < 1 ? 0 : 0.9 + Math.sin(t * 9) * 0.06; }
      else { a = FRONT + ease(dash) * Math.PI; r = 0.67 - ease(dash) * 0.42; y = GR + 0.04 + Math.abs(Math.sin(t * 16)) * 0.04; face = -a - Math.PI / 2; }
      squirrel.position.set(OAK.x + Math.cos(a) * r, y, OAK.z + Math.sin(a) * r);
      squirrel.rotation.set(0, face, tilt);
      if (t > 2.4 && t < 4.0) squirrel.rotation.z = Math.sin((t - 2.4) * 8) * 0.12;
      acorn.visible = t > 6.1 && t < 7.7; if (acorn.visible) acorn.position.copy(squirrel.position).add(V3(Math.cos(a) * 0.06, 0.13, Math.sin(a) * 0.06));
      const shake = t > 2.6 && t < 4.2 ? Math.sin((t - 2.6) * 22) * 0.06 * (1 - (t - 2.6) / 1.6) : 0; crown.rotation.set(shake, 0, shake * 0.7);
      leaves.forEach((l, i) => { const k = seg(t, 2.7 + i * 0.12, 5.6 + i * 0.25); l.visible = k > 0 && k < 1; const a0 = i * 1.3; l.position.set(OAK.x + Math.cos(a0) * (0.6 + k * 0.4) + Math.sin(k * 9 + i) * 0.12, GR + 1.6 - k * 1.55, OAK.z + Math.sin(a0) * (0.6 + k * 0.4)); l.rotation.set(k * 7 + i, k * 5, k * 3); });
    }
    if (id === 'sticks') {
      kids.forEach((kid, i) => {
        const R = KID_ROUTE(i), goK = seg(t, 0, 2.6), backK = seg(t, 8.6, 11.2), u = t < 8.6 ? ease(goK) : 1 - ease(backK), p = along(R, u);
        kid.position.set(p.x, GR + (((goK > 0 && goK < 1) || (backK > 0 && backK < 1)) ? Math.abs(Math.sin(t * 10 + i)) * 0.04 : 0), p.z);
        if (t < 2.6) kid.rotation.y = headingTo(p.dx, p.dz);
        else if (t < 4.4) kid.rotation.y = -Math.PI / 2;
        else if (t < 8.6) kid.rotation.y = -Math.PI / 2 + 0.6;
        else kid.rotation.y = headingTo(-p.dx, -p.dz);
        if (i === 0 && t > 7.6 && t < 8.5) kid.position.y += Math.abs(Math.sin((t - 7.6) * 7)) * 0.16;     // the winner hops for joy
      });
      sticks.forEach((s, i) => {
        const drop = seg(t, 3.2 + i * 0.15, 3.7 + i * 0.15), drift = seg(t, 3.7, 8.4 - i * 0.6 + (i ? 1.2 : 0));
        s.visible = t > 3.2 && t < 9.0;
        const x = 8.45 + (i ? -0.2 : 0.1) + drift * 2.6 * (i ? 0.85 : 1.0), z = brookZ(x) + (i ? 0.1 : -0.1);
        s.position.set(x, drop < 1 ? lerp(GR + 0.45, GR + 0.03, ease(drop)) : GR + 0.03 + Math.sin(t * 3 + i) * 0.005, z); s.rotation.y = 0.3 + i + t * 0.2;
      });
    }
  }

  // ---------- the moving parts ----------
  let chosen = false, sparkOn = 0, kidU = 0; const KID_C = { x: 11.65, z: -18.15 }, KID_A0 = Math.atan2(-0.1, -0.15); const MOON = new THREE.Color(0x5f7f96);
  // ---------- moving water (#448, #450; inside only, #452, like the Mill): little round bubbles carried down the brook, all the way past the Landing
  // to the sea, and slow rings spreading on the pond; in town and inside alike ----------
  const flow = (() => {
    const P2 = [];
    for (let x = BROOK[0][0] + 0.05; x < MOUTH[0][0]; x += 0.1) P2.push(V3(x, GR + 0.02, brookZ(x)));
    mouthPts.forEach((q) => P2.push(V3(q.x, q.y + 0.08, q.z)));
    const L = [0]; for (let i = 1; i < P2.length; i++) L.push(L[i - 1] + P2[i].distanceTo(P2[i - 1]));
    return { P: P2, L, len: L[L.length - 1] };
  })();
  const flowAt = (d, side) => {
    let i = 1; while (i < flow.L.length - 1 && flow.L[i] < d) i++;
    const a = flow.P[i - 1], b = flow.P[i], k = (d - flow.L[i - 1]) / Math.max(1e-6, flow.L[i] - flow.L[i - 1]);
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1;
    return V3(lerp(a.x, b.x, k) - dz / n * side, lerp(a.y, b.y, k), lerp(a.z, b.z, k) + dx / n * side);
  };
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
  const bubbles = Array.from({ length: inside ? 44 : 0 }, (_, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry((0.028 + (i % 3) * 0.012) * (inside ? 0.75 : 1.3), 10).rotateX(-Math.PI / 2), bubbleMat.clone()); m.renderOrder = 3; C.add(m);
    return { m, d: (i / 44) * flow.len, side: ((i * 7) % 5 - 2) * 0.07, sp: 0.16 + (i % 3) * 0.04 }; });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const pondRings = (inside ? [0, 1, 2] : []).map((i) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2), ringMat.clone()); m.renderOrder = 3; C.add(m); return { m, t: i / 3, x: 13.0, z: -16.0 }; });
  const ringRng = mulberry32(31);
  function stepFlow(t, dt, night) {
    const dim = 1 - night * 0.6, sp = reduced ? 0.5 : 1;
    bubbles.forEach((b) => { b.d += dt * b.sp * sp; if (b.d > flow.len) b.d -= flow.len;
      b.m.position.copy(flowAt(b.d, b.side));
      const edge = Math.min(1, b.d / 0.6, (flow.len - b.d) / 0.8); b.m.material.opacity = (0.4 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3 + b.d * 5))) * edge * dim; });
    pondRings.forEach((r) => { r.t += dt * (reduced ? 0.12 : 0.22); if (r.t > 1) { r.t -= 1; const a = ringRng() * TAU, d = ringRng() * 0.3; r.x = 13.0 + Math.cos(a) * d; r.z = -16.0 + Math.sin(a) * d; }
      r.m.position.set(r.x, GR + 0.03, r.z); r.m.scale.setScalar(0.04 + r.t * 0.26); r.m.material.opacity = Math.sin(r.t * Math.PI) * 0.26 * dim; });
  }

  function update(t, dt, look) {
    stepFlow(t, dt, look.night || 0);
    for (const k in clock) if (clock[k] >= 0) { clock[k] += dt * pace; if (clock[k] > LENGTH[k]) { clock[k] = -1; rest(k); } else play(k, clock[k]); }
    const night = look.night, dusk = Math.max(night, clamp((look.bloom - 0.35) / 0.4, 0, 1) * 0.6);
    brookMat.color.set(look.water).lerp(new THREE.Color(0xffffff), 0.12 * (1 - night)).lerp(MOON, 0.45 * night);     // moonlit at night, never a black hole
    winMat.color.set(0xffd9a0).multiplyScalar(0.75 + 0.8 * dusk);
    poolMat.opacity = 0.5 * dusk;
    lamps.forEach((l) => { l.pool.visible = l.lit && dusk > 0.02; if (l.light) l.light.intensity = l.lit ? 3.2 * night : 0; });
    // the sheep graze: each drifts slowly round its own small patch, head down to nibble most of the time (#434)
    const sp = reduced ? 0.5 : 1;
    sheep.forEach((s) => {
      const u = t * 0.07 * sp + s.p, dx = -Math.sin(u) * 0.16, dz = Math.cos(u) * 0.1;
      s.g.position.set(s.x + Math.cos(u) * 0.16, GR, s.z + Math.sin(u) * 0.1);
      s.g.rotation.y = headingTo(dx, dz);
      const nib = Math.sin(t * 0.45 * sp + s.p * 1.3) > -0.35 ? 1 : 0;
      s.g.rotation.z += ((nib ? -0.32 + Math.sin(t * 5 + s.p) * 0.03 : 0) - s.g.rotation.z) * Math.min(1, dt * 3);
    });
    { const m = sheep[1].g, a = m.rotation.y; lamb.position.set(m.position.x + Math.cos(a) * 0.05 + Math.sin(a) * 0.34, GR, m.position.z - Math.sin(a) * 0.05 + Math.cos(a) * 0.34); lamb.rotation.y = a + 0.3;
      lamb.rotation.z += ((Math.sin(t * 0.8 * sp + 2) > 0 ? -0.35 : 0) - lamb.rotation.z) * Math.min(1, dt * 3); }
    // the shoppers: walk to the next window, stop and look, walk on; back and forth along their stretch
    shoppers.forEach((sh, i) => {
      const n = sh.stops.length, legs = (n - 1) * 2, cyc = (t * 0.11 * sp + i * 0.37) % legs, leg = Math.floor(cyc), f = cyc - leg;
      const from = leg < n - 1 ? leg : legs - leg, to = leg < n - 1 ? leg + 1 : legs - leg - 1;
      const walk = clamp((f - 0.45) / 0.55, 0, 1), k = smooth(walk), x = lerp(sh.stops[from], sh.stops[to], k);
      sh.v.position.set(x, GR + (walk > 0 && walk < 1 ? Math.abs(Math.sin(t * 8)) * 0.02 : 0), sh.z);
      const dir = sh.stops[to] > sh.stops[from] ? 0 : Math.PI;
      sh.v.rotation.y = walk > 0 && walk < 1 ? dir : lerp(sh.v.rotation.y, Math.PI / 2 * -1 + Math.PI, Math.min(1, dt * 2));   // face the shop window while stopped
    });
    // the children by the oak play chase round and round a little patch of grass (#441): they run, slow to a stop,
    // face each other and hop, then run on. The ring (0.18 round (11.65, -18.15)) passes through both their old spots,
    // 0.25 clear of the path, well clear of the sheep (x 12.74 and beyond), the bench and the lamp.
    if (clock.sticks < 0) {
      const run = Math.max(0, Math.sin(t * 0.32 * sp)); kidU += dt * sp * 1.1 * run;
      kids.forEach((kid, i) => {
        const a = KID_A0 + kidU + i * Math.PI, hop = run < 0.15 ? Math.max(0, Math.sin(t * 5 + i * 1.7)) * 0.05 : Math.abs(Math.sin(t * 9 + i)) * 0.03 * run;
        kid.position.set(KID_C.x + Math.cos(a) * 0.18, GR + hop, KID_C.z + Math.sin(a) * 0.18);
        const want = run < 0.15 ? headingTo(-Math.cos(a), -Math.sin(a)) : headingTo(-Math.sin(a), Math.cos(a));
        let d = want - kid.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); kid.rotation.y += d * Math.min(1, dt * 4);
      });
    }
    // chimney smoke rises, drifts and fades
    smokes.forEach((o) => { const k = (o.p + t * 0.09 * sp) % 1; o.s.position.set(o.base.x + Math.sin(k * 5 + o.p * 9) * 0.15 + k * 0.4, o.base.y + k * 1.2, o.base.z - k * 0.25);
      o.s.scale.setScalar(0.4 * (0.4 + k * 1.4)); o.s.material.opacity = Math.sin(k * Math.PI) * 0.6; o.s.material.color.set(night > 0.5 ? 0x8a97ab : 0xd9d6cc); });
    // the butterflies flutter round their patches
    flutters.forEach((fl, i) => { const u = fl.userData; u.a += dt * 0.6 * sp; fl.position.set(u.x + Math.cos(u.a) * u.rad, GR + 0.62 + Math.sin(u.a * 3) * 0.1, u.z + Math.sin(u.a * 1.3) * u.rad * 0.75); fl.rotation.y = -u.a;
      u.w.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.abs(Math.sin(t * 14 * sp + i)) * 1.1; }); });
    // the goat grazes in the pound between escapes: a slow turn round its pen, head down nibbling (#438)
    if (clock.goat < 0) { const u = t * 0.12 * sp; goat.position.set(POUND.x - 0.05 + Math.cos(u) * 0.12, GR, POUND.z + Math.sin(u) * 0.1); goat.rotation.y = headingTo(-Math.sin(u), Math.cos(u) * 0.8);
      goat.rotation.z += ((Math.sin(t * 0.6 * sp + 1) > -0.3 ? -0.3 : 0) - goat.rotation.z) * Math.min(1, dt * 3); }
    // the geese peck at the grass between parades
    if (clock.geese < 0) geese.forEach((g, i) => { const peck = Math.sin(t * 1.6 * sp + i * 1.9) > 0.55; g.rotation.z += ((peck ? -0.5 : 0) - g.rotation.z) * Math.min(1, dt * 8); });
    // the little birds on the roofs: a hop and a turn now and then, and a bob of the head
    birds.forEach((b) => { const k = ((t * 0.18 * sp + b.p) % 1 + 1) % 1, hop = k > 0.92 ? Math.sin((k - 0.92) / 0.08 * Math.PI) : 0;
      b.g.position.y = GR + 1.365 + hop * 0.06; b.g.rotation.y = b.face + (Math.floor(t * 0.18 * sp + b.p) % 2 ? Math.PI : 0); b.g.rotation.z = Math.max(0, Math.sin(t * 2.3 + b.p * 3)) * 0.25; });
    // the oak's crown sways a little on its own (unless the squirrel is shaking it)
    if (clock.squirrel < 0 && !reduced) crown.rotation.set(Math.sin(t * 0.6) * 0.015, 0, Math.sin(t * 0.5 + 1) * 0.015);
    barge.position.y = GR - 0.02 + Math.sin(t * 1.1) * 0.012; barge.rotation.z = Math.sin(t * 0.8) * 0.01;
    // the keeper: his lantern flickers, his marker turns, and his sparks show while the Commons is chosen
    keeper.marker.position.y = 2.0 + Math.sin(t * 2.2) * 0.1; keeper.marker.rotation.y += dt * 1.5;
    keeper.light.intensity = 2.6 + Math.sin(t * 9) * 0.3 + Math.sin(t * 13) * 0.2;
    keeper.g.rotation.y = KP.ry + Math.sin(t * 0.4) * 0.25;
    keeper.body.position.y = Math.abs(Math.sin(t * 2)) * 0.02;
    sparkOn += ((chosen ? 1 : 0) - sparkOn) * Math.min(1, dt * 2.5);
    sparks.p.material.opacity = sparkOn; sparks.p.visible = sparkOn > 0.01;
    if (sparks.p.visible) { for (let i = 0; i < 24; i++) { const [a, r, h, spd] = sparkSeed[i]; const aa = a + t * spd * 0.5; sparks.arr[i * 3] = Math.cos(aa) * r; sparks.arr[i * 3 + 1] = (h + t * 0.25 * spd) % 2.2; sparks.arr[i * 3 + 2] = Math.sin(aa) * r; } sparks.geo.attributes.position.needsUpdate = true; }
  }

  return {
    root, sea, keeper, hits, surprise, update, setMended, setParts, setChosen(on) { chosen = on; },
    // for the lesson (#444): spots on the Commons' own plan, the way from plan to the plot's root, the land to stand on,
    // the bridge's material (to build it stone by stone) and the barge
    W2, plan: { OAK, BENCH_AT, SHOPS, SHOP_Z, SHOP_D, ALMS, HC, SH, POUND, POND: { x: 13.0, z: -16.0, r: 0.55 }, BARGE: { x: 15.35, z: -19.0 }, PATHS, OUTLINE, brookZ },
    group: C, landGeos: [grassG, sandG], wayWorn, wayMended, bridgeMat, barge, lampsList: lamps,
    get mended() { return isMended; },
    centre: W2(10.7, GR, -20.1),
    mistLabelAt: V3(8, 4.5, -20), mistSpots: [],
    focusOff: V3(0, 0, 0.6), focusZoom: 0.95,
    keeperTagOff: V3(0, 2.45 * LIFE * 1.3, 0),
    goAt: W2(9.2, 2.6, -17.6),
    homeAt: W2(HC.x, GR + 0.9, HC.z),
    wayEnds: [LAND_END, SHORE_END]
  };
}
