// Along the brook: the Commons' lesson scene (build phase 2, #444; its jobs rebuilt for the new mechanics, #446). The
// same Commons as in town (plot.js), drawn at walking scale (INSIDE_S times larger, with doors a person can use and
// benches to sit on), with its people made like the keepers (#266). It starts worn and is mended as you go (#393).
// The jobs act out the real thing (#446): market day passes one coin along the villagers (stop 2, before and after the
// furnace went cold; stop 5, mended); the Hayward's first plan is put right with the need cards people give you
// (stop 3); you try ways to fill the town chest (stop 4) and spend it on help that fits, each fit laying a stone of the
// bridge (stop 5); and the Almshouse door opens to whoever knocks (stop 6).
// The Hayward walks the paths between the six stops; the furnace-keeper, the Bargeman, the Deckhand, the Baker, the
// Shepherdess and the Almoner are where their part of the story needs them. Every route is a list of points on the
// Commons' own plan, checked against what stands near it (written beside each).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, typeText, stopType, mulberry32, lerp, clamp, smooth, part, bake, glow, reduced, tween, mixHex, viewFrame, mistTex, shadowArea } from '../../core/helpers.js';
import { makeHayward, makePerson, makeKeeper } from '../../core/characters.js';
import { MILL_LOOKS } from '../mill/hill.js';
import { windmill as buildWindmill } from '../mill/parts.js';
import { createCommonsPlot, INSIDE_S } from './plot.js';

const S = INSIDE_S, GR = 0.6, SA = 0.32, PH = 0.85;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// the people of the Commons, in the looks the owner picked (#394–#398): skin tones vary across the district
export const COMMONS_LOOKS = {
  furnacekeeper: { ...MILL_LOOKS.furnacekeeper, hold: 'loaves' },
  bargeman: { top: 0x34456a, legs: 0x4a4a52, boots: 0x3a3230, hat: 'beanie', hatCol: 0xe0b85a, beard: 0xb9b3aa, hair: 0xb9b3aa, skin: 0x9a6a48, hold: 'rope' },
  deckhand: { top: 0x8fae8a, legs: 0x5d6b7a, scarf: 0xe0b85a, hat: 'cap', hatCol: 0xa792c8, hair: 0x8a6a4e, skin: 0xf0cdb0, hold: 'toolbag' },
  baker: { top: 0xe0b85a, skirt: 0xe0b85a, apron: 0xf6f2e8, stockings: 0xe9dccb, hat: 'cap', hatCol: 0xf6f2e8, hairStyle: 'bun', hair: 0x4a3226, skin: 0xc98f6c, hold: 'loaves' },
  shepherdess: { top: 0xcdb48c, legs: 0x7a6a58, hat: 'sunhat', hatCol: 0x9cc4b8, hairStyle: 'plait', hair: 0xe3c77a, skin: 0xf4d8c0, hold: 'crook' },
  almoner: { top: 0xf4f0e6, coat: 0x76476a, scarf: 0xf6f2e8, hairStyle: 'bun', hair: 0xc9c3ba, skin: 0xf0cdb0, hold: 'keys' }
};
// the others the new jobs need (#446): the miller at the end of market day's chain, and the three who knock at the
// Almshouse door (a neighbour with a fever, an old neighbour, a family whose roof blew off: a parent and a child)
export const COMMONS_EXTRA = {
  miller: { ...MILL_LOOKS.miller },
  ill: { top: 0x9cc4b8, legs: 0x5a6a62, scarf: 0xe9dccb, hat: 'beanie', hatCol: 0xb7a3d6, hair: 0x6b4532, skin: 0xd9a77e },
  old: { top: 0xe9dccb, coat: 0x6a6f8a, legs: 0x4a4e5a, hairStyle: 'bun', hair: 0xe8e4dc, skin: 0xf0cdb0 },
  family: { top: 0xc46f63, legs: 0x4a4a52, hair: 0x2a1f1a, skin: 0x7a5038 },
  familyChild: { child: true, height: 0.62, top: 0xe0b85a, legs: 0x5a6a62, hairStyle: 'plait', hair: 0x2a1f1a, skin: 0x7a5038 }
};
// whose portraits the dialogue box and the jobs need
export const COMMONS_TALKERS = { bargeman: COMMONS_LOOKS.bargeman, deckhand: COMMONS_LOOKS.deckhand, baker: COMMONS_LOOKS.baker, shepherdess: COMMONS_LOOKS.shepherdess, almoner: COMMONS_LOOKS.almoner, cfurnacekeeper: COMMONS_LOOKS.furnacekeeper,
  cmiller: COMMONS_EXTRA.miller, ill: COMMONS_EXTRA.ill, old: COMMONS_EXTRA.old, family: COMMONS_EXTRA.family };

// ---------- the Hayward's ways between the stops: points on the plan, joined along the paths ----------
// (K3, the meeting, is inside the ring of benches on the visitor's side of the oak, 0.9 from the trunk and each bench;
// each line was checked against the lamps, the Almshouse, the cottage, the pound and the benches; the one from the
// bridge foot keeps 0.34 from the lamp at (6.25, -15.9))
const NODES = {
  A: [5.95, -15.5], A2: [5.85, -16.0], B: [6.35, -16.45], C: [7.5, -17.25], D: [8.3, -18.1], X: [8.9, -19.65], Y: [8.95, -20.6], L: [9.05, -21.45],
  M: [9.3, -17.6], G1: [10.2, -18.85], G2: [11.6, -18.6], G3: [12.95, -18.45], G4: [13.7, -18.05], G5: [14.4, -17.92],
  K1: [6.55, -16.2], K2: [14.05, -17.7], K3: [10.1, -16.25], K4: [9.12, -20.95], K5: [6.6, -16.35], K6: [9.55, -15.7]
};
const EDGES = [['A', 'A2'], ['A2', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'X'], ['X', 'Y'], ['Y', 'L'], ['D', 'M'], ['M', 'G1'], ['X', 'G1'], ['G1', 'G2'], ['G2', 'G3'], ['G3', 'G4'], ['G4', 'G5'],
  ['K1', 'B'], ['K5', 'B'], ['K2', 'G5'], ['K2', 'G4'], ['K3', 'K6'], ['K4', 'L'], ['K4', 'Y'], ['K6', 'M']];
function wayBetween(a, b) {
  const dist = {}, prev = {}, todo = new Set(Object.keys(NODES)); Object.keys(NODES).forEach((k) => { dist[k] = Infinity; }); dist[a] = 0;
  const len = (p, q) => Math.hypot(NODES[p][0] - NODES[q][0], NODES[p][1] - NODES[q][1]);
  while (todo.size) {
    let u = null; for (const k of todo) if (u === null || dist[k] < dist[u]) u = k;
    todo.delete(u); if (u === b) break;
    EDGES.forEach(([p, q]) => { const v = p === u ? q : q === u ? p : null; if (v && todo.has(v) && dist[u] + len(u, v) < dist[v]) { dist[v] = dist[u] + len(u, v); prev[v] = u; } });
  }
  const out = [b]; while (out[0] !== a && prev[out[0]]) out.unshift(prev[out[0]]);
  return out.map((k) => NODES[k]);
}

// where everyone else stands at each stop (plan points and which way they face; 0 faces the visitor's side);
// 'seat:i' sits on the meeting's bench i, 'hide' keeps them out of the scene
const AT = {
  landingB: [15.2, -17.97, Math.PI], landingD: [15.72, -17.9, Math.PI],
  bakerDoor: [10.05, -21.86, 0], shepherdGreen: [12.75, -16.85, 0.6], almonerDoor: [8.85, -15.45, 0.3], fkBridge: [5.75, -15.85, 2.6],
  mootB: [9.2, -15.2, Math.PI * 0.85], mootBk: [9.9, -15.45, Math.PI], mootD: [11.05, -15.1, Math.PI * 1.05], mootS: [11.45, -15.6, Math.PI],
  laneFk: [8.6, -21.25, 0.3], laneS: [10.85, -21.35, -0.2], laneA: [11.6, -21.3, -0.3],
  pathsD: [5.75, -15.8, 2.4], pathsB: [6.0, -16.35, 2.4], netFk: [9.0, -16.3, 0.4], netS: [11.45, -15.6, Math.PI],
  // market day on Market Lane (#446): the chain stands along the lane in front of the shops, in the order the coin goes
  mkFk: [8.3, -21.1, 0.2], mkB: [8.95, -21.15, 0], mkD: [9.55, -21.1, 0], mkBk: [10.05, -21.86, 0], mkM: [10.75, -21.2, -0.4], mkFk2: [11.7, -21.3, -0.3],
  // the Almoner by her door, waiting for whoever knocks
  almWait: [8.45, -14.95, -1.2]
};
const PRESET = {
  crossing: { bargeman: 'landingB', deckhand: 'landingD', baker: 'bakerDoor', shepherdess: 'shepherdGreen', almoner: 'almonerDoor', furnacekeeper: 'fkBridge' },
  landing: { bargeman: 'mkB', deckhand: 'mkD', baker: 'mkBk', shepherdess: 'shepherdGreen', almoner: 'almonerDoor', furnacekeeper: 'mkFk', miller: 'mkM' },
  moot: { bargeman: 'mootB', deckhand: 'mootD', baker: 'mootBk', shepherdess: 'mootS', almoner: 'almonerDoor', furnacekeeper: 'fkBridge' },
  lane: { bargeman: 'landingB', deckhand: 'landingD', baker: 'bakerDoor', shepherdess: 'laneS', almoner: 'laneA', furnacekeeper: 'laneFk' },
  paths: { bargeman: 'pathsB', deckhand: 'pathsD', baker: 'bakerDoor', shepherdess: 'shepherdGreen', almoner: 'almonerDoor', furnacekeeper: 'laneFk' },
  net: { bargeman: 'seat:1', deckhand: 'seat:2', baker: 'seat:0', shepherdess: 'netS', almoner: 'almWait', furnacekeeper: 'netFk' }
};
// what each stop starts with: the shop lanterns (lit, or dimmed by the ripple), and which parts are mended
const STATE = {
  crossing: { lanterns: 1, lane: false, hall: false, way: false, lamps: false },
  landing: { lanterns: 1, lane: false, hall: false, way: false, lamps: false },
  moot: { lanterns: 0, lane: false, hall: false, way: false, lamps: false },
  lane: { lanterns: 0, lane: false, hall: false, way: false, lamps: false },
  paths: { lanterns: 0, lane: true, hall: false, way: false, lamps: false },
  net: { lanterns: 1, lane: true, hall: true, way: true, lamps: false }
};
// the view market day glides to (Market Lane from the front), and stop 1's two looks (#446)
const MARKET_VIEW = { at: [9.55, -21.45], yaw: 6, pitch: 24, pitchTall: 40, dist: 10.5, span: 9 };
const DOOR_VIEW = { at: [8.2, -15.3], yaw: 22, pitch: 24, dist: 9.5, span: 9 };      // the Almshouse door (stop 6)

export function createCommonsLesson({ renderer, host, getMode, mkTag, lesson, icons = {} }) {
  const CJ = lesson.controls, Lw = lesson.labels, title = (who) => (lesson.speakers || {})[who] || who;
  renderer.localClippingEnabled = true;      // the bridge is built stone by stone
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd3e6df, 55, 150);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 260);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x6b8f7a, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 110 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun);
  const shade = shadowArea(sun, scene, { x0: -16, x1: 16, y0: 0, y1: 8, z0: -14, z1: 14 });
  const fill = new THREE.DirectionalLight(0xb9c9ec, 0); fill.position.set(4, 12, 34); scene.add(fill);

  // ---------- the Commons itself, at walking scale ----------
  let bridgeK = 0, bridgeTo = 0;      // how much of the bridge stands (0 to 1), and how much it's growing to
  const plot = createCommonsPlot({ inside: true });
  const CEN = plot.W2(10.7, GR, -19.0);
  plot.root.scale.setScalar(S); plot.root.position.copy(CEN).multiplyScalar(-S);
  plot.sea.scale.setScalar(S); plot.sea.position.copy(plot.root.position);
  scene.add(plot.root, plot.sea);
  const tw = (v) => v.clone().sub(CEN).multiplyScalar(S);            // a spot in the town's coordinates, in this scene
  const at = (x, z, y = GR) => tw(plot.W2(x, y, z));                  // a spot on the Commons' plan, in this scene
  const SEA_Y = (-0.12 - CEN.y) * S;
  const PL = plot.plan;

  // the sea all round, and a hint of the Shore at the far end of the way over, with a far windmill: the Mill
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  { // the sea: lighter in the shallows near the land, deeper and darker towards the horizon (#448)
    const g = new THREE.RingGeometry(0.01, 160, 64, 18).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) { const r = Math.hypot(pos.getX(i), pos.getZ(i)), k = smooth(clamp((r - 12) / 70, 0, 1)); const f = 1.12 - k * 0.42; col.push(f, f * (1.0 - k * 0.03), f * (1.0 + k * 0.04)); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); waterMat.vertexColors = true;
    const m = new THREE.Mesh(g, waterMat); m.position.y = SEA_Y - 0.02; m.receiveShadow = true; scene.add(m); }
  const [LAND_END, SHORE_END] = plot.wayEnds;
  const WAY0 = tw(LAND_END.clone().setY(0)), WAY1 = tw(SHORE_END.clone().setY(0)), WAYD = WAY1.clone().sub(WAY0).setY(0), WAYL = WAYD.length(); WAYD.normalize();
  const SHORE_C = WAY1.clone().addScaledVector(WAYD, 5.2);
  { const P = [], r = mulberry32(17);
    const sand = new THREE.CylinderGeometry(7.2, 8.4, 1.4, 22); P.push(part(sand, 0xe4d0a4, { x: SHORE_C.x, y: SA * S - CEN.y * S - 0.7 + 0.02, z: SHORE_C.z, n: 0.08 }));
    P.push(part(new THREE.CylinderGeometry(5.0, 5.6, 0.9, 20), 0x8fbb6c, { x: SHORE_C.x - WAYD.x * 1.8, y: (GR - CEN.y) * S - 0.45, z: SHORE_C.z - WAYD.z * 1.8 + 1.0, n: 0.1 }));
    // mangroves along the Shore's edge, on their arching roots (where the Deckhand will plant more)
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.42 + r() * 0.1, x = SHORE_C.x + Math.cos(a) * 6.4, z = SHORE_C.z + Math.sin(a) * 6.4, y0 = SEA_Y + 0.1;
      P.push(part(new THREE.CylinderGeometry(0.12, 0.16, 2.0, 6), 0x7a5a40, { x, y: y0 + 1.0, z }));
      for (let k = 0; k < 5; k++) { const b = k / 5 * TAU; P.push(part(new THREE.TorusGeometry(0.45, 0.04, 4, 8, Math.PI), 0x6b4f3a, { x: x + Math.cos(b) * 0.3, y: y0 + 0.05, z: z + Math.sin(b) * 0.3, ry: -b, n: 0.1 })); }
      for (let k = 0; k < 3; k++) P.push(part(new THREE.IcosahedronGeometry(1.0 + r() * 0.4, 0), [0x5d8f4f, 0x6e9e55, 0x4f7f45][k], { x: x + (r() - 0.5) * 1.2, y: y0 + 2.2 + r() * 0.6, z: z + (r() - 0.5) * 1.2, n: 0.12 }));
    }
    bake(P, scene); }
  // the Mill, far off across the water to the left of the Shore, its lilac sails turning (stop 1: "Look up there")
  const millAt = SHORE_C.clone().add(V3(-34, 0, 30));
  { const P = []; P.push(part(new THREE.SphereGeometry(9, 16, 10, 0, TAU, 0, Math.PI / 2), 0x8fbb6c, { x: millAt.x, y: SEA_Y - 0.5, z: millAt.z, sy: 0.5, n: 0.1 })); bake(P, scene); }
  // its sails turned three-quarters towards the Crossing, so stop 1's look up at them shows them turning (#446)
  const toCross = at(6.9, -15.0, GR).sub(millAt);
  const farMill = buildWindmill(scene, { x: millAt.x, y: SEA_Y + 4.1, z: millAt.z, ry: Math.atan2(toCross.x, toCross.z) + 0.45, s: 2.2 });

  // ---------- life on the sea and in the sky (#448: the horizon was empty) ----------
  // tall sailing ships, like the Harbour's, crossing far out: two beyond the Mill (seen when stop 1 looks up at its
  // sails) and two behind the Commons; each sails its own lane and comes round again out of the haze
  const ships = [];
  function tallShip(sc, k) {
    const g = new THREE.Group(); g.scale.setScalar(sc); scene.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-1.8, 0); sh.lineTo(1.6, 0); sh.lineTo(2.2, 0.6); sh.lineTo(-2.0, 0.6); sh.lineTo(-1.8, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); hg.translate(0, -0.25, -0.4);
    const Q = [part(hg, [0x6b4a3a, 0x5d7f86, 0x7a5d42, 0x6b4a3a][k], { n: 0.08 }), part(new THREE.BoxGeometry(3.6, 0.05, 0.82), [0xe8a7b4, 0xf5d36b, 0xefe7d8, 0x9cc4b8][k], { y: 0.12 })];
    [-0.9, 0.6].forEach((mx, j) => { const mh = j ? 3.2 : 2.6; Q.push(part(new THREE.CylinderGeometry(0.05, 0.06, mh, 5), 0x4a3a30, { x: mx, y: 0.35 + mh / 2 }));
      [0.45, 0.72].forEach((f, q) => Q.push(part(new THREE.BoxGeometry(0.06, mh * 0.28, 1.2 - q * 0.25), 0xf6efe0, { x: mx + 0.05, y: 0.35 + mh * f, n: 0.04 })));
      Q.push(part(new THREE.ConeGeometry(0.12, 0.3, 3), 0xc46f63, { x: mx, y: 0.45 + mh, rz: -Math.PI / 2, sz: 0.2 })); });
    bake(Q, g); return g;
  }
  { const toMill = millAt.clone().sub(at(6.9, -15.0, GR)).setY(0).normalize(), across = V3(-toMill.z, 0, toMill.x);
    const lanes = [
      { c: millAt.clone().addScaledVector(toMill, 6), d: across, half: 40, off: -12, sp: 0.55, sc: 1.8 },
      { c: millAt.clone().addScaledVector(toMill, 18).addScaledVector(across, 6), d: across.clone().negate(), half: 50, off: 18, sp: 0.45, sc: 1.7 },
      { c: V3(0, 0, -66), d: V3(1, 0, 0), half: 70, off: -24, sp: 0.5, sc: 2.2 },
      { c: V3(8, 0, -84), d: V3(-1, 0, 0), half: 74, off: 30, sp: 0.4, sc: 2.0 }];
    lanes.forEach((L, k) => { const g = tallShip(L.sc, k); g.rotation.y = Math.atan2(-L.d.z, L.d.x); ships.push({ g, ...L, s: L.off }); }); }
  // gulls wheeling high over the Commons
  const gullMat = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 }), gullC = at(11.0, -18.6, GR);
  const gulls = [0, 1, 2, 3].map((k) => { const g = new THREE.Group(); const w = [-1, 1].map((sd) => { const q = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.2), gullMat); b.position.x = sd * 0.31; q.add(b); g.add(q); return q; });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.36), gullMat)); g.userData = { w, k }; scene.add(g); return g; });

  // the land, for standing on: invisible copies of the grass and sand, and the way over (stones, then the bridge)
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const ground = plot.landGeos.map((g) => { const m = new THREE.Mesh(g, hidden); plot.group.add(m); return m; });
  // the Shore's sand and grass at the far end of the way over, so whoever stands there stands on it (#448)
  [[new THREE.CylinderGeometry(7.2, 8.4, 1.4, 22), SHORE_C.x, SA * S - CEN.y * S - 0.7 + 0.02, SHORE_C.z],
    [new THREE.CylinderGeometry(5.0, 5.6, 0.9, 20), SHORE_C.x - WAYD.x * 1.8, (GR - CEN.y) * S - 0.45, SHORE_C.z - WAYD.z * 1.8 + 1.0]].forEach(([g, x, y, z]) => {
    const m = new THREE.Mesh(g, hidden); m.position.set(x, y, z); scene.add(m); ground.push(m); });
  // the stepping stones' tops: someone crossing them walks level from stone to stone, never dipping into the gaps
  const STONE_TOP = (0.2 - CEN.y) * S;
  const onWay = (x, z) => { const q = V3(x, 0, z).sub(WAY0), t = q.dot(WAYD), side = Math.abs(q.x * WAYD.z - q.z * WAYD.x); return t > -0.2 && t < WAYL + 0.2 && side < 0.9; };
  scene.updateMatrixWorld(true);
  const wayMeshes = () => [...(plot.wayWorn.visible ? plot.wayWorn.children : []), ...(plot.wayMended.visible && bridgeK > 0.99 ? plot.wayMended.children : [])];
  const ray = new THREE.Raycaster(), DOWN = V3(0, -1, 0), _o = V3(0, 0, 0);
  function groundY(x, z, wide = false) {
    let best = -Infinity; const targets = [...ground, ...wayMeshes()];
    const look = (px, pz) => { _o.set(px, 40, pz); ray.set(_o, DOWN); const h = ray.intersectObjects(targets, false)[0]; if (h && h.point.y > best) best = h.point.y; };
    look(x, z); if (wide) { look(x + 0.16, z); look(x - 0.16, z); look(x, z + 0.16); look(x, z - 0.16); }
    if (wide && !(bridgeK > 0.99) && onWay(x, z)) best = Math.max(best, STONE_TOP);
    return best > -Infinity ? best : SEA_Y;
  }

  const PUw = at(1, 0).distanceTo(at(0, 0));      // (the brook's bubbles and the pond's rings now live in the plot, #450)

  // ---------- the shop lanterns: one by each door on Market Lane (the ripple dims them, #387) ----------
  const lanterns = PL.SHOPS.map((sh) => {
    const p = at(sh.x + 0.52, PL.SHOP_Z + PL.SHOP_D / 2 + 0.09, GR + 0.66), g = new THREE.Group(); g.position.copy(p); scene.add(g);
    bake([part(new THREE.BoxGeometry(0.05, 0.05, 0.3), 0x3a3230, { y: 0.3, z: -0.12 }), part(new THREE.ConeGeometry(0.16, 0.14, 4), 0x3a3230, { y: 0.22, ry: Math.PI / 4 }), part(new THREE.BoxGeometry(0.2, 0.04, 0.2), 0x3a3230, { y: -0.16 })], g);
    const mat = glow(0xffd890, 2.2), core = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), mat); g.add(core);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc966, transparent: true, opacity: 0, depthWrite: false })); halo.scale.setScalar(1.6); g.add(halo);
    return { g, mat, halo, k: 1, to: 1, baker: !!sh.bakery };
  });
  const OFF = new THREE.Color(0x77736a), ON = new THREE.Color(0xffd890);
  function setLanterns(to, snap) { lanterns.forEach((l) => { l.to = typeof to === 'function' ? to(l) : to; if (snap) l.k = l.to; }); }

  // ---------- the meeting's benches, and the town chest (on Market Lane; by the crossing in stop 5) ----------
  const BENCH = PL.BENCH_AT.map((b) => ({ ...b, seat: at(b.x, b.z, GR + 0.1575), ry: b.ry }));
  const CHEST_LANE = at(9.45, -21.78), CHEST_WAY = at(6.45, -15.55);
  const chest = new THREE.Group(); scene.add(chest);
  // (#452) hollow, so the coins can be seen filling it from above
  bake([part(new THREE.BoxGeometry(0.8, 0.06, 0.52), 0x8c6b4b, { y: 0.03, n: 0.12 }), part(new THREE.BoxGeometry(0.8, 0.46, 0.04), 0x8c6b4b, { y: 0.23, z: 0.24, n: 0.12 }), part(new THREE.BoxGeometry(0.8, 0.46, 0.04), 0x8c6b4b, { y: 0.23, z: -0.24, n: 0.12 }),
    part(new THREE.BoxGeometry(0.04, 0.46, 0.52), 0x8c6b4b, { x: 0.38, y: 0.23, n: 0.12 }), part(new THREE.BoxGeometry(0.04, 0.46, 0.52), 0x8c6b4b, { x: -0.38, y: 0.23, n: 0.12 }), part(new THREE.BoxGeometry(0.72, 0.01, 0.44), 0x4a372a, { y: 0.065 }), part(new THREE.BoxGeometry(0.84, 0.06, 0.04), 0x5e4634, { y: 0.06, z: 0.26 }), part(new THREE.BoxGeometry(0.84, 0.06, 0.04), 0x5e4634, { y: 0.06, z: -0.26 }), part(new THREE.BoxGeometry(0.04, 0.06, 0.56), 0x5e4634, { x: 0.4, y: 0.06 }), part(new THREE.BoxGeometry(0.04, 0.06, 0.56), 0x5e4634, { x: -0.4, y: 0.06 }),
    part(new THREE.BoxGeometry(0.84, 0.06, 0.04), 0x5e4634, { y: 0.42, z: 0.26 }), part(new THREE.BoxGeometry(0.84, 0.06, 0.04), 0x5e4634, { y: 0.42, z: -0.26 }), part(new THREE.BoxGeometry(0.04, 0.06, 0.56), 0x5e4634, { x: 0.4, y: 0.42 }), part(new THREE.BoxGeometry(0.04, 0.06, 0.56), 0x5e4634, { x: -0.4, y: 0.42 }),
    part(new THREE.BoxGeometry(0.1, 0.14, 0.04), 0xd8b66a, { y: 0.36, z: 0.28 })], chest);
  const lid = new THREE.Group(); lid.position.set(0, 0.46, -0.26); chest.add(lid);
  bake([part(new THREE.BoxGeometry(0.84, 0.08, 0.56), 0x8c6b4b, { y: 0.04, z: 0.28, n: 0.12 })], lid); lid.rotation.x = -1.9;
  const coinMat = new THREE.MeshLambertMaterial({ color: 0xe8c25a, emissive: 0x6b5216, flatShading: true });
  // (#452) the coins fill the chest from the inside: a gold layer rises inside the walls to the brim, seen from above,
  // with a loose coin landing on it for each one given; when full, a low heap shows over the rim
  const pile = new THREE.Group(); pile.position.y = 0.075; chest.add(pile);
  pile.add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.02, 0.44), coinMat));
  const pileCoins = []; { const r = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
    for (let k = 0; k < 16; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 10), coinMat);
      m.position.set((r(k + 1) - 0.5) * 0.6, 0.012 + (k >= 12 ? 0.02 : 0), (r(k + 7.3) - 0.5) * 0.32); m.rotation.set((r(k + 3) - 0.5) * 0.5, r(k + 5) * 3, (r(k + 9) - 0.5) * 0.5); m.visible = false; pile.add(m); pileCoins.push(m); } }
  let pileK = 0;
  const chestGlow = beacon(chest, 2.2, 0.5);
  const chestTagPos = V3(0, 0, 0);
  const GOAL = (CJ.spend && CJ.spend.coins) || 12;
  let chestCoins = 0;                       // how full the chest looks, in coins
  function putChest(p) { chest.position.set(p.x, groundY(p.x, p.z), p.z); chest.rotation.y = p === CHEST_WAY ? 0.7 : 0; chestTagPos.copy(chest.position).add(V3(0, 1.25, 0)); }
  putChest(CHEST_LANE);
  const chestTop = () => chest.position.clone().add(V3(0, 0.55, 0));

  // ---------- the people ----------
  const keeper = makeHayward(1); keeper.marker.visible = false; scene.add(keeper.g);
  const people = {};
  const SITTERS = ['bargeman', 'deckhand', 'baker'];
  Object.entries({ ...COMMONS_LOOKS, ...COMMONS_EXTRA }).forEach(([id, look]) => {
    const p = makePerson(look, PH); scene.add(p.g);
    let seat = null;
    if (SITTERS.includes(id)) { seat = makePerson({ ...look, sit: true, hold: look.hold === 'loaves' || look.hold === 'crook' ? undefined : look.hold }, PH); seat.g.visible = false; scene.add(seat.g); }
    const glowB = beacon(p.g, 2.2 / PH, 0.7 / PH);
    const worry = beacon(p.g, 2.0 / PH, 0.75 / PH); worry.material.color.setHex(0xc46f63);     // a soft blush: this isn't working for them
    const hit = tapArea(p.g, 0.5 / PH, id, 0.7 / PH);
    people[id] = { id, g: p.g, body: p.body, seat, glowB, worry, hit, route: null, sat: -1, face: 0 };
  });
  const tide = makeKeeper(1); tide.marker.visible = false; scene.add(tide.g);       // the Tidewarden, waiting on the Shore (#420)
  { const p = WAY1.clone().addScaledVector(WAYD, 1.6); tide.g.position.set(p.x, groundY(p.x, p.z), p.z); tide.g.rotation.y = Math.atan2(-WAYD.x, -WAYD.z); }

  // ---------- small helpers: glows, tap areas, routes, walks ----------
  function beacon(parent, size, y = 0) {
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc966, transparent: true, opacity: 0, depthWrite: false }));
    b.position.y = y; b.renderOrder = -1; b.scale.setScalar(size); b.userData.on = 0; parent.add(b); return b;
  }
  function tapArea(parent, r, id, y = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), hidden); m.position.y = y; m.userData.lessonTap = id; parent.add(m); return m; }
  const P2 = (pt) => (pt.isVector3 ? pt.clone() : at(pt[0], pt[1]));
  function place(p, spot) {
    p.route = null;
    if (spot === 'hide') { p.g.visible = false; if (p.seat) p.seat.g.visible = false; p.sat = -1; return; }
    if (typeof spot === 'string' && spot.startsWith('seat:')) { sit(p, +spot.slice(5)); return; }
    stand(p); const [x, z, ry] = AT[spot]; const w = at(x, z); p.g.position.set(w.x, groundY(w.x, w.z), w.z); p.g.rotation.y = ry; p.face = ry;
  }
  function stand(p) { p.g.visible = true; if (p.seat) p.seat.g.visible = false; p.sat = -1; }
  function sit(p, i) {
    // (#448) sat a little forward on the seat, so their back rests just in front of the backrest rather than through it
    const b = BENCH[i], back = V3(Math.sin(b.ry), 0, Math.cos(b.ry)).multiplyScalar(0.08);
    p.seat.g.position.copy(b.seat).add(back); p.seat.g.position.y = b.seat.y - 0.39 * PH; p.seat.g.rotation.y = b.ry;
    p.seat.g.visible = true; p.g.visible = false; p.sat = i; p.route = null;
  }
  // walk someone along a route of plan points (or scene points) at a calm pace, then onEnd
  function walk(who, pts, onEnd, speed = 1.4) {
    const P = [who.g.position.clone(), ...pts.map(P2)]; P.forEach((q) => q.setY(0));
    const L = P.slice(1).map((q, i) => q.distanceTo(P[i])), tot = L.reduce((a, b) => a + b, 0);
    who.route = { P, L, tot, d: 0, speed: reduced ? speed * 1.6 : speed, onEnd, wide: !!who.wide };
  }
  function routeAt(r, d) { let i = 0; while (i < r.L.length - 1 && d > r.L[i]) { d -= r.L[i]; i++; } const k = r.L[i] ? Math.min(1, d / r.L[i]) : 1; return { p: r.P[i].clone().lerp(r.P[i + 1], k), dir: r.P[i + 1].clone().sub(r.P[i]) }; }
  const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function stepWalker(o, dt) {
    const r = o.route; if (!r) return;
    r.d = Math.min(r.tot, r.d + dt * r.speed);
    const { p, dir } = routeAt(r, r.d), g = o.g;
    const gy = groundY(p.x, p.z, r.wide); if (o.gy === undefined || r.d < 1e-3) o.gy = g.position.y;
    o.gy += (gy - o.gy) * Math.min(1, dt * (r.wide ? 5 : 12));
    g.position.set(p.x, o.gy + (reduced ? 0 : Math.abs(Math.sin(r.d * 4.2)) * 0.04), p.z);
    if (dir.lengthSq() > 1e-6) g.rotation.y = turnTo(g.rotation.y, Math.atan2(dir.x, dir.z), Math.min(1, dt * 7));
    if (r.d >= r.tot) { o.route = null; o.gy = undefined; g.position.y = groundY(p.x, p.z, r.wide); if (r.onEnd) r.onEnd(); }
  }
  const angleTo = (o, q) => Math.atan2(q.x - o.g.position.x, q.z - o.g.position.z);
  function faceEach(a, b) { if (a && b) { a.face = angleTo(a, b.g.position); b.face = angleTo(b, a.g.position); } }
  // where a coin rests with someone: held out a little in front of them, on the visitor's side, so it never hides behind them
  const handOf = (p) => {
    if (p === 'chest') return chestTop();
    return p.sat >= 0 ? p.seat.g.position.clone().add(V3(0, 1.12, 0)) : p.g.position.clone().add(V3(0, 1.42, 0));
  };
  const feetBeside = (p, side = 1) => { const a = p.g.rotation.y; return p.g.position.clone().add(V3(Math.cos(a) * 0.42 * side, 0, -Math.sin(a) * 0.42 * side)); };

  // ---------- labels in the world (words from the lesson file) ----------
  const bridgeMid = tw(LAND_END.clone().lerp(SHORE_END, 0.5));
  const tag = (key, pos, anchor = 'call') => ({ el: mkTag(Lw[key], anchor), pos, anchor, key, on: false });
  const tagList = [
    tag('crossing', tw(LAND_END.clone().lerp(SHORE_END, 0.45).setY(0.2)).add(V3(0, 0.55, 0))), tag('green', at(11.6, -17.6, GR + 0.9)), tag('landing', at(15.3, -18.3, GR + 1.0)), tag('barge', at(15.2, -19.0, GR + 0.62)),
    tag('pond', at(13.0, -16.0, GR + 0.5)), tag('lane', at(11.3, PL.SHOP_Z + PL.SHOP_D / 2 + 0.05, GR + 0.78)), tag('oak', at(10.45, -16.85, GR + 0.62), 'left'), tag('benches', at(10.0, -17.3, GR + 0.7)),
    tag('bridge', bridgeMid.clone().add(V3(0, 2.4, 0))), tag('hall', at(14.35, -22.7, GR + 2.0)), tag('almshouse', at(8.3, -15.62, GR + 1.5)), tag('lantern', at(7.95, -15.1, GR + 0.75)),
    ...(Lw.plan ? [tag('plan', at(11.18, -16.55, GR + 1.05), 'right')] : []), ...(Lw.chest ? [tag('chest', chestTagPos)] : [])
  ];
  function setShow(s) { tagList.forEach((t) => { t.on = ((s || {}).tags || []).includes(t.key); }); }

  // ---------- the bridge, stone by stone: it grows from the Commons' end towards the Shore (#421) ----------
  const clipB = new THREE.Plane(), clipS = new THREE.Plane();
  plot.bridgeMat.clippingPlanes = [clipB];
  function setBridge(k) {
    bridgeK = k; const c = WAY0.dot(WAYD) + (k * 1.04 - 0.02) * WAYL;
    clipB.normal.copy(WAYD).negate(); clipB.constant = c;
    plot.setParts({ way: k > 0.001 }); plot.wayWorn.visible = k < 0.999;
    clipS.normal.copy(WAYD); clipS.constant = -c;
    plot.wayWorn.children.forEach((m) => { if (m.material && !m.material.userData.own) { m.material = m.material.clone(); m.material.userData.own = true; m.material.clippingPlanes = [clipS]; } });
  }

  // ---------- coins: one that's passed along (market day), and many that fly into and out of the chest ----------
  const coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.035, 14).rotateX(Math.PI / 2), bigCoinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.065, 40).rotateX(Math.PI / 2);
  // (#450, after her reference picture) a gold coin: a brushed face with a soft sheen sweeping round it, a raised rim
  // in the same gold, and a deeper gold edge
  const coinFace = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const base = x.createRadialGradient(56, 52, 4, 64, 64, 64); base.addColorStop(0, '#fbe7a1'); base.addColorStop(0.7, '#efc860'); base.addColorStop(1, '#e0b048');
    x.fillStyle = base; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, l = 0.5 + 0.5 * Math.cos(a * 2 - 0.8);
      x.fillStyle = `rgba(${l > 0.5 ? '255,250,225' : '170,120,30'},${0.05 + Math.abs(l - 0.5) * 0.3})`;
      x.beginPath(); x.moveTo(64, 64); x.arc(64, 64, 56, a, a + Math.PI * 2 / 48 + 0.01); x.closePath(); x.fill(); }
    x.lineWidth = 9; x.strokeStyle = '#f3cf68'; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 2; x.strokeStyle = 'rgba(160,105,20,0.55)'; x.beginPath(); x.arc(64, 64, 52.5, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 2; x.strokeStyle = 'rgba(255,248,220,0.7)'; x.beginPath(); x.arc(64, 64, 62, Math.PI * 0.9, Math.PI * 1.6); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bigCoinMat = [new THREE.MeshLambertMaterial({ color: 0xd99a2e, emissive: 0x5a3c08 }), new THREE.MeshLambertMaterial({ map: coinFace, emissive: 0x4a3608 }), new THREE.MeshLambertMaterial({ map: coinFace, emissive: 0x4a3608 })];
  function makeCoin(shine) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(shine ? bigCoinGeo : coinGeo, shine ? bigCoinMat : coinMat));
    if (shine) { const b = beacon(g, 0.9); b.userData.on = 0.6; g.userData.shine = b; }
    g.visible = false; scene.add(g); return g;
  }
  const flyers = [];
  function fly(c, from, to, { delay = 0, dur = 0.75, arc = 0.9, onLand = null, drop = false } = {}) {
    flyers.push({ c, a: from.clone(), b: to.clone(), t: -delay / dur, dur: reduced ? dur * 0.7 : dur, arc, onLand, drop }); c.userData.flying = true;
  }
  const spare = [];      // loose coins for the chest jobs, reused
  const looseCoin = () => { const c = spare.pop() || makeCoin(false); c.visible = false; return c; };

  // ---------- small props: what each hand-off brings (#446: "each hand-off fills a stall or basket") ----------
  function sack(col) { const g = new THREE.Group(); bake([part(new THREE.SphereGeometry(0.2, 8, 6), col, { y: 0.2, sy: 1.25, n: 0.1 }), part(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 6), col, { y: 0.47 })], g); g.visible = false; scene.add(g); return g; }
  function basket() { const g = new THREE.Group(); bake([part(new THREE.CylinderGeometry(0.2, 0.16, 0.16, 10), 0x9a7650, { y: 0.08, n: 0.1 }),
    ...[[-0.07, 0.03, 0.4], [0.06, -0.04, -0.3], [0.0, 0.07, 1.2]].map(([x, z, ry]) => part(new THREE.CapsuleGeometry(0.05, 0.12, 3, 7), 0xc98f4a, { x, y: 0.2, z, rz: Math.PI / 2, ry, n: 0.1 }))], g); g.visible = false; scene.add(g); return g; }
  const PROPS = { coal: sack(0x3b3a40), flour: sack(0xefe7d8), loaves: basket(), unsold: basket() };
  function showProp(k, p, side = 1) { const q = PROPS[k], w = feetBeside(p, side); q.position.set(w.x, groundY(w.x, w.z), w.z); q.visible = true; }
  const hideProps = () => Object.values(PROPS).forEach((q) => { q.visible = false; });

  // ---------- the Hayward's plan, pinned to the Meeting Oak (stop 3) ----------
  const planCan = document.createElement('canvas'); planCan.width = 512; planCan.height = 384;
  const planTex = new THREE.CanvasTexture(planCan); planTex.colorSpace = THREE.SRGBColorSpace;
  const planBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.62), new THREE.MeshLambertMaterial({ map: planTex, side: THREE.DoubleSide }));
  planBoard.position.copy(at(10.8, -16.8 + 0.19, GR + 0.98)); planBoard.rotation.y = 0.1; planBoard.visible = false; scene.add(planBoard);
  const planGlow = beacon(planBoard, 1.3);
  const CARD_COL = { bargeman: '#9cb2d6', deckhand: '#b9d3b2', baker: '#f0d58e' };
  function drawPlan(pinned, rewritten) {
    const PJ = CJ.plan, c = planCan.getContext('2d'), W = 512, H = 384;
    c.fillStyle = '#f3ead2'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9b48a'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = '#7a5a40'; c.beginPath(); c.arc(W / 2, 26, 9, 0, TAU); c.fill();
    c.fillStyle = '#24372f'; c.textAlign = 'center'; c.font = 'italic 30px "IM Fell English", Georgia, serif';
    if (rewritten) {
      c.fillText(PJ.rewritten.title, W / 2, 82); c.font = '38px "IM Fell English", Georgia, serif';
      PJ.rewritten.lines.forEach((l, i) => c.fillText(l, W / 2, 178 + i * 82));
    } else {
      c.fillText(PJ.title, W / 2, 76); c.textAlign = 'left'; c.font = '25px "Alegreya", Georgia, serif';
      PJ.lines.forEach((l, i) => {
        const y = 140 + i * 82, words = l.text.split(' '); let row = '', yy = y; const rows = [];
        words.forEach((w) => { const t = row ? row + ' ' + w : w; if (c.measureText(t).width > 420) { rows.push(row); row = w; } else row = t; }); rows.push(row);
        c.fillStyle = '#24372f'; rows.forEach((r, k) => c.fillText(r, 46, yy + k * 28));
        if (pinned.has(l.for)) {       // the card pinned over it, and the line struck through
          c.strokeStyle = '#c46f63'; c.lineWidth = 3; rows.forEach((r, k) => { c.beginPath(); c.moveTo(42, yy + k * 28 - 8); c.lineTo(50 + c.measureText(r).width, yy + k * 28 - 8); c.stroke(); });
          c.save(); c.translate(400, y - 4); c.rotate(-0.12); c.fillStyle = CARD_COL[l.for]; c.fillRect(-44, -26, 88, 52); c.fillStyle = '#7a5a40'; c.beginPath(); c.arc(0, -20, 5, 0, TAU); c.fill(); c.restore();
        }
      });
    }
    planTex.needsUpdate = true;
  }
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.15), new THREE.MeshLambertMaterial({ color: 0xf0d58e, side: THREE.DoubleSide })); card.visible = false; scene.add(card);

  // ---------- the young mangrove the Deckhand plants (stop 5) ----------
  const SEED = WAY0.clone().addScaledVector(WAYD, -0.9).add(V3(-WAYD.z, 0, WAYD.x).multiplyScalar(1.0));
  const seedling = new THREE.Group(); seedling.position.set(SEED.x, groundY(SEED.x, SEED.z), SEED.z); scene.add(seedling);
  bake([part(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 5), 0x7a5a40, { y: 0.17 }), part(new THREE.IcosahedronGeometry(0.13, 0), 0x6e9e55, { y: 0.38, n: 0.12 }), part(new THREE.IcosahedronGeometry(0.09, 0), 0x8fbb6c, { x: 0.08, y: 0.3, n: 0.12 }),
    ...[0, 1, 2, 3].map((k) => part(new THREE.TorusGeometry(0.07, 0.012, 3, 6, Math.PI), 0x6b4f3a, { x: Math.cos(k * 1.57) * 0.05, y: 0.0, z: Math.sin(k * 1.57) * 0.05, ry: -k * 1.57 }))], seedling);
  const seedPot = new THREE.Group(); seedling.parent.add(seedPot); seedPot.position.copy(seedling.position).add(V3(0.32, 0, 0.1));
  bake([part(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 8), 0xb86f52, { y: 0.07, n: 0.08 })], seedPot);
  const seedGlow = beacon(seedPot, 1.0, 0.2); const seedHit = tapArea(seedPot, 0.35, 'seedling', 0.15);
  let seedK = 0, seedTo = 0;

  // ---------- the day passing at the Almshouse (stop 6): morning, evening, night ----------
  let duskK = 0, duskTo = 0;

  // ---------- the scene's state, which each stop and its jobs change ----------
  let stopId = null, curStop = null, look = null, night = 0, jobClock = 0, later = [];
  const after = (s, fn) => later.push({ at: jobClock + (reduced ? s * 0.6 : s), fn });
  function enterStop(id) {
    stopId = id; const st = STATE[id] || STATE.crossing; later = [];
    plot.setParts({ lane: st.lane, hall: st.hall, lamps: st.lamps }); bridgeTo = st.way ? 1 : 0; setBridge(bridgeTo);
    setLanterns(st.lanterns, true);
    Object.values(people).forEach((p) => place(p, 'hide'));
    Object.entries(PRESET[id] || PRESET.crossing).forEach(([pid, spot]) => place(people[pid], spot));
    putChest(CHEST_LANE); chestCoins = 0; lid.rotation.x = -1.9; chestGlow.userData.on = 0;
    Object.values(people).forEach((p) => { p.glowB.userData.on = 0; p.worry.userData.on = 0; });
    tide.g.visible = id === 'paths' || id === 'net';
    duskTo = 0;
    resetJobs();
    // stop 1: the furnace-keeper comes over the stepping stones from the Shore, with the watermiller's bread
    if (id === 'crossing') { const fk = people.furnacekeeper; fk.g.position.copy(WAY1.clone().addScaledVector(WAYD, -0.3)); fk.g.position.y = groundY(fk.g.position.x, fk.g.position.z, true); fk.wide = true;
      after(0.6, () => walk(fk, [WAY0.clone().addScaledVector(WAYD, -0.9), AT.fkBridge], () => { fk.wide = false; fk.face = AT.fkBridge[2]; }, 1.2)); }
    fresh = false; if (wantJob && jobs.includes(wantJob)) reveal(wantJob);
  }

  // ---------- the stop's jobs (words from the lesson file): none is a test, and "Next" always leads on ----------
  // Each job appears when the line that starts it ("then") is spoken (#446), and everything can be done with the
  // buttons alone; tapping people (and dragging the coin) are the other ways.
  const box = $('dlgControls');
  const mine = document.createElement('div'); mine.id = 'commonsControls'; box.appendChild(mine);
  // (#452) the chest's gauge: a little gold bar from "Empty" to "Full", instead of a row of 12 dots
  const meter = (id, label) => `<span class="meter" id="${id}" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="${GOAL}" aria-valuenow="0"><b>${FJ.empty}</b><span class="tube"><span class="fill"></span></span><b>${FJ.full}</b></span>`;
  const setMeter = (id, n) => { const m = $(id); m.querySelector('.fill').style.width = `${clamp(n / GOAL, 0, 1) * 100}%`; m.setAttribute('aria-valuenow', String(Math.round(n))); m.classList.toggle('full', n >= GOAL); };
  const pips = (id, n) => `<span class="pips" id="${id}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
  const says = (id) => `<p class="sr-only" role="status"><span id="${id}Say"></span></p>`;      // read out; shown in the box (#449)
  const MJ = CJ.market, PJ = CJ.plan, FJ = CJ.fill, SJ = CJ.spend, DJ = CJ.door;
  const btn = (id, label, cls = '') => `<button class="btn ghost small ${cls}" id="${id}" type="button">${label}</button>`;
  const low = (who) => title(who).replace(/^The /, 'the ');
  mine.innerHTML = `
    <div class="job" data-control="market">
      <div class="pair">${btn('mkPass', '', 'invite')}${btn('mkNext', '')}${btn('mkAgain', '')}
        <span class="count"><span class="ctl-label">${MJ.label}</span>${pips('mkPips', 4)}</span></div>
      ${says('mk')}</div>
    <div class="job" data-control="plan">
      <p class="plan-title" id="plTitle"></p><ol class="plan" id="plList"></ol>
      <div class="pair">${btn('plAsk', PJ.ask)}${btn('plPin', PJ.pin, 'invite')}
        <span class="count"><span class="ctl-label">${PJ.label}</span>${pips('plPips', PJ.lines.length)}</span></div>
      ${says('pl')}</div>
    <div class="job" data-control="fill">
      <div class="pair purses" role="group" aria-label="${FJ.label}">${FJ.households.map((id) => `<button class="purse" id="purse-${id}" type="button" aria-label="${FJ.take.replace('{who}', low(id))}" title="${FJ.take.replace('{who}', low(id))}"><img alt="" data-portrait="${id}"><span class="n"></span></button>`).join('')}
        <span class="count"><span class="ctl-label">${FJ.label}</span>${meter('fillMeter', FJ.label)}</span>${btn('fillAgain', FJ.again)}</div>
      ${says('fill')}</div>
    <div class="job" data-control="spend">
      <div class="pair helps" role="group" aria-label="${SJ.label}">${SJ.options.map((o) => `<button class="help-card" id="opt-${o.id}" type="button" aria-pressed="false" aria-label="${o.text}, ${o.cost} coins"><img alt="" data-help="${o.icon}"><b>${o.short}</b><span class="cost"><i></i>${o.cost}</span></button>`).join('')}
        <span class="to" id="helpTo">${SJ.people.map((pp) => `<button class="purse" id="to-${pp.who}" type="button" aria-label="${SJ.giveTo.replace('{who}', low(pp.who))}" title="${SJ.giveTo.replace('{who}', low(pp.who))}"><img alt="" data-portrait="${pp.who}"></button>`).join('')}</span>
        ${btn('seedBtn', SJ.seedling.button, 'invite')}${btn('spendAgain', SJ.again)}</div>
      <div class="pair"><span class="count"><span class="ctl-label" id="spendLeft"></span>${meter('spendMeter', SJ.label)}</span></div>
      ${says('sp')}</div>
    <div class="job" data-control="door">
      <div class="pair">${btn('doorOpen', DJ.open, 'invite')}${btn('doorAgain', DJ.again)}
        <span class="count"><span class="ctl-label">${DJ.label}</span>${pips('doorPips', DJ.knocks.length)}</span></div>
      ${says('door')}</div>`;
  const portraitSrc = (who) => (!who ? null : who === 'keeper' ? icons.portraitHayward : icons.portraits && (icons.portraits['c' + who] || icons.portraits[who]));
  // (#449, her pick B2) what people say during a job is shown in the dialogue box itself, with the speaker's own
  // portrait and name, typed like any line, so it can't be missed. Each waits its turn: first the line that started
  // the job, then long enough to read the one before. Only while the visitor is still on the job's line.
  const lineEl = $('line'), sayQ = []; let sayReady = 0, sayTyping = null, lineAt = -1, jobLineAt = -1;
  const readTime = (text) => Math.max(2.2, 1.0 + text.length * 0.05);
  const say = (id, who, text) => {
    $(id + 'Say').textContent = text ? `${who && who !== 'keeper' ? title(who) : (lesson.keeper || {}).title || ''}: ${text}` : '';
    if (!text || lineAt !== jobLineAt) return;
    if (sayQ.length >= 2) sayQ.shift();
    sayQ.push({ who, text });
  };
  // (#450) a job's conversation is a little history: Back and Next step through it, and Next carries it on (doing the
  // job's next step) until the job is done, so nothing is skipped. hist[0] is the line that started the job.
  let hist = [], histI = -1;
  function showSay({ who, text }, instant) {
    const src = portraitSrc(who || 'keeper');
    $('keeperTitle').textContent = who && who !== 'keeper' ? title(who) : (lesson.keeper || {}).title || '';
    if (src) $('dlgPortrait').src = src;
    stopType(sayTyping); sayTyping = null;
    if (reduced || instant) lineEl.textContent = text; else sayTyping = typeText(lineEl, text, () => { sayTyping = null; });
  }
  function stepSay(now) {
    if (!sayQ.length || now < sayReady || lineAt !== jobLineAt || histI !== hist.length - 1) return;
    const e = sayQ.shift(); showSay(e); hist.push(e); histI = hist.length - 1;
    sayReady = now + e.text.length * 0.01 + 1.6;      // the next can follow once this is typed: the visitor sets the pace
  }
  const sayClear = () => { sayQ.length = 0; stopType(sayTyping); sayTyping = null; };
  mine.querySelectorAll('[data-portrait]').forEach((im) => { im.src = portraitSrc(im.dataset.portrait) || ''; });
  mine.querySelectorAll('[data-help]').forEach((im) => { im.src = icons[im.dataset.help] || ''; });
  const fillPips = (id, n, cls = 'lit') => $(id).querySelectorAll('i').forEach((d, i) => { d.className = i < n ? cls : ''; });
  const jobOn = (id) => !box.hidden && revealed === id;

  // ----- market day (#446): one coin passed along a chain of villagers; played before and after the furnace went
  // cold (stop 2), and mended (stop 5). Tap whoever's next, drag the coin to them, or press the button.
  const CHAIN = {
    before: [['furnacekeeper', 'bargeman'], ['bargeman', 'deckhand'], ['deckhand', 'baker'], ['baker', 'miller']],
    after: [['furnacekeeper', 'bargeman'], ['bargeman', 'deckhand'], ['deckhand', 'baker'], ['baker', 'miller']],
    mended: [['chest', 'deckhand'], ['chest', 'bargeman'], ['bargeman', 'baker'], ['baker', 'miller']]
  };
  const passCoin = makeCoin(true), chestCoin = makeCoin(true);
  // (#449, her pick A1) drag the coin head to head; whoever catches it gives a little hop. (#450: no trail of sparks,
  // and no see-through coin after the furnace went cold: then there's no coin at all, only the neighbours talking.)
  const hop = (p) => { if (p && p !== 'chest') p.hopT = 0.6; };
  const mk = { rounds: [], r: 0, step: 0, busy: false, at: {}, dragging: false };
  const P_ = (k) => (k === 'chest' ? 'chest' : people[k]);
  const mkRound = () => mk.rounds[mk.r];
  function mkUI() {
    const R = MJ.rounds[mkRound()] || {}, done = mk.step >= 4, last = mk.r >= mk.rounds.length - 1;
    $('mkPass').textContent = R.pass || ''; $('mkPass').hidden = done; $('mkPass').disabled = mk.busy;
    $('mkNext').textContent = R.next || ''; $('mkNext').hidden = !done || mk.busy || last || !R.next;
    const againR = MJ.rounds[mk.rounds[mk.rounds.length - 1]] || {};
    $('mkAgain').textContent = againR.again || ''; $('mkAgain').hidden = !done || mk.busy || !last;
    fillPips('mkPips', mk.step);
    Object.values(people).forEach((p) => { p.glowB.userData.on = 0; });
    if (jobOn('market') && !done && !mk.busy) { const [a, b] = CHAIN[mkRound()][mk.step], p = P_(mkRound() === 'after' ? a : b); if (p !== 'chest') p.glowB.userData.on = 1; }
  }
  function coinRest(c, who) { mk.at[who] = c; c.visible = true; c.position.copy(handOf(P_(who))); }
  function mkClear() { [passCoin, chestCoin].forEach((c) => { c.visible = false; c.userData.flying = false; }); mk.at = {}; hideProps(); Object.values(people).forEach((p) => { p.worry.userData.on = 0; }); }
  function startRound(r) {
    mk.r = r; mk.step = 0; mk.busy = false; mkClear(); later = [];
    const R = mkRound();
    say('mk', 'keeper', MJ.rounds[R].start);
    if (R !== 'mended') [['furnacekeeper', 'mkFk'], ['bargeman', 'mkB'], ['deckhand', 'mkD'], ['baker', 'mkBk'], ['miller', 'mkM']].forEach(([id, s]) => place(people[id], s));
    if (R === 'before') { plot.setParts({ lane: true }); setLanterns(1, true); coinRest(passCoin, 'furnacekeeper'); }
    if (R === 'after') { plot.setParts({ lane: false }); setLanterns(1, true); }
    if (R === 'mended') {
      putChest(CHEST_LANE); chestCoins = GOAL * 0.6; plot.setParts({ lane: true }); setLanterns(0, true);
      [['bargeman', 'mkB'], ['deckhand', 'mkD'], ['baker', 'mkBk'], ['miller', 'mkM'], ['furnacekeeper', 'mkFk2']].forEach(([id, s]) => place(people[id], s));
      coinRest(chestCoin, 'chest');
    }
    mkUI();
  }
  function mkPass(fromDrop) {
    if (!jobOn('market') || mk.busy || mk.step >= 4) return;
    const R = mkRound(), [a, b] = CHAIN[R][mk.step], st = MJ.rounds[R].steps[mk.step], A = P_(a), B = P_(b);
    mk.busy = true; mkUI();
    if (R === 'after') {         // each link breaks in turn: nothing to pass on
      say('mk', st.who, st.text); A.worry.userData.on = 1; faceEach(A, B);
      if (mk.step === 2) setLanterns((l) => (l.baker ? 1 : 0));
      if (mk.step === 3) { setLanterns(0); showProp('unsold', A, -1); }
      after(1.4, () => { A.worry.userData.on = 0; mk.step++; mk.busy = false;
        if (mk.step >= 4) { mk.busy = true; after(0.9, () => { say('mk', 'keeper', MJ.rounds[R].end); mk.busy = false; mkUI(); }); }
        mkUI(); });
      return;
    }
    const c = mk.at[a]; delete mk.at[a];
    say('mk', st.who || null, st.text);
    if (A !== 'chest') faceEach(A, B); else B.face = angleTo(B, chest.position);
    fly(c, fromDrop || c.position, handOf(B), { dur: 0.9, arc: 0.7, onLand: () => {
      mk.at[b] = c; hop(B);
      const k = mk.step;
      if (R === 'before') { if (k === 0) showProp('coal', A, -1); if (k === 2) showProp('loaves', A, -1); if (k === 3) showProp('flour', A, 1); }
      if (R === 'mended') {
        if (k === 0) { lanterns[0].to = 1; lanterns[3].to = 1; }
        if (k === 1) { lanterns[2].to = 1; }
        if (k === 2) { showProp('loaves', A, -1); lanterns.forEach((l) => { if (l.baker) l.to = 1; }); }
        if (k === 3) showProp('flour', A, 1);
      }
      mk.step++;
      if (R === 'mended' && mk.step < 4 && CHAIN[R][mk.step][0] === 'chest') coinRest(passCoin, 'chest');     // a second coin from the chest
      after(1.1, () => { mk.busy = false; if (mk.step >= 4) say('mk', 'keeper', MJ.rounds[R].end); mkUI(); });
    } });
  }
  $('mkPass').addEventListener('click', () => mkPass());
  $('mkNext').addEventListener('click', () => { if (mk.r < mk.rounds.length - 1) startRound(mk.r + 1); });
  $('mkAgain').addEventListener('click', () => startRound(0));
  // dragging the coin to whoever's next (a bonus: the button and a tap do the same)
  const dragPlane = new THREE.Plane(V3(0, 1, 0), 0), _dp = V3(0, 0, 0);
  const holder = () => { if (!jobOn('market') || mk.busy || mk.step >= 4 || mkRound() === 'after') return null; const a = CHAIN[mkRound()][mk.step][0]; return mk.at[a] ? { a, c: mk.at[a] } : null; };
  function dragStart(ray) {
    const h = holder(); if (!h || ray.ray.distanceToPoint(h.c.position) > 0.6) return false;
    mk.dragging = true; dragPlane.constant = -h.c.position.y; controls.enabled = false; return true;
  }
  function dragMove(ray) { const h = holder(); if (mk.dragging && h && ray.ray.intersectPlane(dragPlane, _dp)) h.c.position.set(_dp.x, h.c.position.y, _dp.z); }
  function dragEnd() {
    if (!mk.dragging) return; mk.dragging = false; controls.enabled = getMode() === 'grove';
    const h = holder(); if (!h) return;
    const B = P_(CHAIN[mkRound()][mk.step][1]), d = Math.hypot(B.g.position.x - h.c.position.x, B.g.position.z - h.c.position.z);
    if (d < 1.6) { mkPass(h.c.position.clone()); return; }
    const c = h.c; delete mk.at[h.a]; fly(c, c.position, handOf(P_(h.a)), { dur: 0.5, arc: 0.3, onLand: () => { mk.at[h.a] = c; } });
  }

  // ----- the Hayward's first plan (#446): talk to each person it's for, pin their need card over the line it shows is
  // wrong, and they come to the Oak to sit; with every card pinned, the plan becomes the town's two questions
  const SEAT = { baker: 0, bargeman: 1, deckhand: 2 };
  const BENCH_WAY = { bargeman: [[9.55, -16.55]], baker: [[10.25, -15.55]], deckhand: [[11.68, -15.45], [12.2, -15.95], [12.25, -16.75]] };
  const ORDER = PJ.lines.map((l) => l.for);
  const pl = { held: null, pinned: new Set(), busy: false, rewritten: false };
  function plUI() {
    $('plTitle').textContent = pl.rewritten ? PJ.rewritten.title : PJ.title;
    $('plList').className = 'plan' + (pl.rewritten ? ' rewritten' : '');
    $('plList').innerHTML = pl.rewritten ? PJ.rewritten.lines.map((l) => `<li>${l}</li>`).join('') : PJ.lines.map((l) => `<li class="${pl.pinned.has(l.for) ? 'struck' : ''}">${l.text}</li>`).join('');
    const left = ORDER.filter((id) => !pl.pinned.has(id));
    $('plAsk').hidden = !left.length; $('plAsk').disabled = pl.busy || !!pl.held; $('plPin').hidden = !pl.held; $('plPin').disabled = pl.busy;
    fillPips('plPips', pl.pinned.size);
    ORDER.forEach((id) => { people[id].glowB.userData.on = jobOn('plan') && !pl.pinned.has(id) && !pl.held && !pl.busy ? 1 : 0; });
    planGlow.userData.on = jobOn('plan') && !!pl.held ? 0.8 : 0;
  }
  function resetPlan(on) { pl.held = null; pl.pinned.clear(); pl.busy = false; pl.rewritten = false; card.visible = false; drawPlan(pl.pinned, false); planBoard.visible = stopId === 'moot'; if (on) say('pl', 'keeper', PJ.start); plUI(); }
  function talk(id) {
    if (!jobOn('plan') || pl.busy || pl.held || pl.pinned.has(id) || !PJ.cards[id]) return;
    pl.held = id; const p = people[id]; p.face = angleTo(p, keeper.g.position);
    say('pl', id, PJ.cards[id]); plUI();
  }
  function pin() {
    const id = pl.held; if (!id || pl.busy || !jobOn('plan')) return;
    pl.busy = true; pl.held = null; plUI();
    const p = people[id]; card.material.color.set(CARD_COL[id]); card.visible = true; card.position.copy(handOf(p));
    fly(card, handOf(p), planBoard.position.clone().add(V3(0, 0, 0.05)), { dur: 1.0, arc: 0.5, drop: true, onLand: () => {
      card.visible = false; pl.pinned.add(id); drawPlan(pl.pinned, false); say('pl', 'keeper', PJ.pinned[id]); plUI();
      const b = BENCH[SEAT[id]], end = b.seat.clone().add(V3(Math.cos(b.ry), 0, -Math.sin(b.ry)).multiplyScalar((id === 'deckhand' ? 0.5 : -0.5) * S)).add(V3(Math.sin(b.ry), 0, Math.cos(b.ry)).multiplyScalar(0.25 * S));
      walk(p, [...BENCH_WAY[id], end], () => { sit(p, SEAT[id]);
        if (pl.pinned.size >= ORDER.length) after(1.6, () => { pl.rewritten = true; drawPlan(pl.pinned, true); say('pl', 'keeper', PJ.end); plUI(); });
      });
      after(1.2, () => { pl.busy = false; plUI(); });
    } });
  }
  $('plAsk').addEventListener('click', () => { const next = ORDER.find((id) => !pl.pinned.has(id)); if (next) talk(next); });
  $('plPin').addEventListener('click', pin);

  // ----- fill the chest (#446; #449, her pick C1): four neighbours stand by the chest with their purses, some fuller than
  // others. Drag coins from the purses into the chest (or tap a purse, or a neighbour's disc in the box). Each gives
  // gladly up to their part, fuller purses more; ask for more and they say why not, in their own words, and the coin
  // goes back. The parts add up to exactly what the chest needs, so the only way to fill it is the fair way.
  const PURSE = { shepherdess: 9, furnacekeeper: 7, almoner: 5, baker: 3 };
  const PART = { shepherdess: 5, furnacekeeper: 4, almoner: 2, baker: 1 };       // 12 in all: the chest's goal
  const HOUSE = Object.keys(PURSE);
  const stacks = {};
  HOUSE.forEach((id) => { const g = new THREE.Group(); scene.add(g); g.visible = false;
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), coinMat); m.position.set((i % 2) * 0.012, 0.02 + i * 0.034, 0); g.add(m); }
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 8), hidden); hit.position.y = 0.25; hit.userData.lessonTap = 'purse-' + id; g.add(hit);
    stacks[id] = { g, n: PURSE[id], hit }; });
  const setStack = (id, n) => { stacks[id].n = n; stacks[id].g.children.forEach((m, i) => { if (i < 10) m.visible = i < n; }); };
  const stackTop = (id) => stacks[id].g.position.clone().add(V3(0, 0.05 + stacks[id].n * 0.034, 0));
  const fj = { given: {}, busy: 0, done: false, drag: null };
  function fillUI() {
    HOUSE.forEach((id) => { const b = $('purse-' + id), left = PURSE[id] - (fj.given[id] || 0);
      b.disabled = fj.done; b.querySelector('.n').textContent = left; });
    $('fillAgain').hidden = !fj.done; setMeter('fillMeter', Math.round(chestCoins));
    chestGlow.userData.on = jobOn('fill') && !fj.done ? 0.8 : 0;
  }
  function resetFill(on) {
    fj.given = {}; fj.busy = 0; fj.done = false; fj.drag = null;
    HOUSE.forEach((id) => { const p = people[id], s = stacks[id]; s.g.visible = on;
      if (on) { const a = p.g.rotation.y, w = p.g.position.clone().add(V3(Math.sin(a) * 0.48, 0, Math.cos(a) * 0.48)); s.g.position.set(w.x, groundY(w.x, w.z), w.z); }
      setStack(id, PURSE[id]); p.worry.userData.on = 0; });
    if (on) { chestCoins = 0; plot.setParts({ lane: false }); say('fill', 'keeper', FJ.start); }
    fillUI();
  }
  // one coin from a purse: from where it was dropped (dragged) or from the top of the stack (tapped)
  function give(id, from) {
    if (!jobOn('fill') || fj.done || !stacks[id]) return;
    const p = people[id], given = fj.given[id] || 0, c = looseCoin();
    p.face = angleTo(p, chest.position);
    if (!from) setStack(id, stacks[id].n - 1);
    if (given >= PART[id]) {           // more than their part: they say why not, and the coin goes back
      p.worry.userData.on = 1; say('fill', id, FJ.tooMuch[id]);
      fj.busy++; fly(c, from || stackTop(id), stackTop(id).add(V3(0, 0.3, 0)), { dur: 0.6, arc: 0.4, onLand: () => { c.visible = false; spare.push(c); setStack(id, stacks[id].n + 1); fj.busy--; } });
      after(2.4, () => { p.worry.userData.on = 0; });
      return;
    }
    fj.given[id] = given + 1; fillUI();
    fly(c, from || stackTop(id), chestTop(), { dur: 0.7, arc: from ? 0.4 : 0.8, onLand: () => { c.visible = false; spare.push(c); chestCoins += 1; fillUI();
      if (fj.given[id] === PART[id]) { say('fill', id, FJ.part[id]); hop(p); }
      if (!fj.done && Math.round(chestCoins) >= GOAL) { fj.done = true; after(1.2, () => { plot.setParts({ lane: true }); say('fill', 'keeper', FJ.end); fillUI(); }); }
    } });
  }
  HOUSE.forEach((id) => $('purse-' + id).addEventListener('click', () => give(id)));
  $('fillAgain').addEventListener('click', () => resetFill(true));
  // dragging a coin off the top of a purse
  const fillPlane = new THREE.Plane(V3(0, 1, 0), 0), _fp = V3(0, 0, 0);
  function fillDragStart(ray) {
    if (!jobOn('fill') || fj.done) return false;
    let best = null, bd = 0.55;
    HOUSE.forEach((id) => { if (stacks[id].n <= 0) return; const d = ray.ray.distanceToPoint(stackTop(id)); if (d < bd) { bd = d; best = id; } });
    if (!best) return false;
    const c = looseCoin(); c.visible = true; c.position.copy(stackTop(best)).add(V3(0, 0.1, 0)); setStack(best, stacks[best].n - 1);
    fj.drag = { id: best, c }; fillPlane.constant = -c.position.y; controls.enabled = false; return true;
  }
  function fillDragMove(ray) { if (fj.drag && ray.ray.intersectPlane(fillPlane, _fp)) fj.drag.c.position.set(_fp.x, fj.drag.c.position.y, _fp.z); }
  function fillDragEnd() {
    const d = fj.drag; if (!d) return; fj.drag = null; controls.enabled = getMode() === 'grove';
    const at2 = d.c.position.clone(); d.c.visible = false; spare.push(d.c);
    if (Math.hypot(chest.position.x - at2.x, chest.position.z - at2.z) < 1.4) give(d.id, at2);
    else { const c = looseCoin(); c.visible = true; fly(c, at2, stackTop(d.id), { dur: 0.5, arc: 0.3, onLand: () => { c.visible = false; spare.push(c); setStack(d.id, stacks[d.id].n + 1); } }); }
  }

  // ----- spend the chest (#446): help that fits lays a stone; help that doesn't is answered in character and the
  // coins go back. Then the Deckhand plants a mangrove seedling and crosses the bridge to the Shore (#420)
  const REST_BENCH = { x: 5.35, z: -16.55, ry: -Math.PI / 4 };
  { const M = new THREE.Matrix4().compose(at(REST_BENCH.x, REST_BENCH.z, GR), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, REST_BENCH.ry, 0)), V3(S * 1.3, S * 1.3, S * 1.3));
    const Q = [part(new THREE.BoxGeometry(0.62, 0.045, 0.18), 0x9a7650, { y: 0.135, m: M }), part(new THREE.BoxGeometry(0.62, 0.16, 0.035), 0x8c6b4b, { y: 0.255, z: -0.08, m: M })];
    [-0.26, 0.26].forEach((lx) => Q.push(part(new THREE.BoxGeometry(0.04, 0.135, 0.16), 0x6f5640, { x: lx, y: 0.0675, m: M }))); bake(Q, scene); }
  BENCH.push({ seat: at(REST_BENCH.x, REST_BENCH.z, GR + 0.1575), ry: REST_BENCH.ry });
  // (#449, her pick D1) three picture cards, each with its cost in coins: drag one onto the Deckhand or the Bargeman (or
  // tap a card, then the person or their disc). Either person, in either order.
  const sp = { left: GOAL, done: new Set(), busy: false, phase: 'choose', held: null };
  const helped = () => sp.done.size;
  function spendUI() {
    const choosing = sp.phase === 'choose';
    SJ.options.forEach((o) => { const b = $('opt-' + o.id); b.hidden = !choosing; b.disabled = sp.busy || o.cost > sp.left; b.setAttribute('aria-pressed', String(sp.held === o.id)); b.classList.toggle('held', sp.held === o.id); });
    $('helpTo').hidden = !choosing;
    SJ.people.forEach((pp) => { const b = $('to-' + pp.who); b.disabled = sp.busy || sp.done.has(pp.who); b.classList.toggle('want', !!sp.held && !sp.done.has(pp.who)); });
    $('seedBtn').hidden = sp.phase !== 'seed' || sp.busy; $('spendAgain').hidden = sp.phase !== 'done';
    $('spendLeft').textContent = SJ.chestLeft.replace('{n}', sp.left); setMeter('spendMeter', sp.left);
    $('spendLeft').parentElement.hidden = !choosing;            // (#451) once both are helped the chest's count steps aside
    SJ.people.forEach((pp) => { people[pp.who].glowB.userData.on = jobOn('spend') && choosing && !sp.done.has(pp.who) && !sp.busy ? 1 : 0; });
    seedGlow.userData.on = jobOn('spend') && sp.phase === 'seed' && !sp.busy ? 1 : 0;
  }
  const askHelp = () => { const pp = SJ.people.find((x) => !sp.done.has(x.who)); if (pp && helped()) say('sp', 'keeper', SJ.choosing.replace('{who}', low(pp.who))); spendUI(); };
  function resetSpend(on) {
    sp.left = GOAL; sp.done.clear(); sp.busy = false; sp.phase = 'choose'; sp.held = null; seedK = seedTo = 0; seedPot.visible = false;
    if (on) {
      putChest(CHEST_WAY); chestCoins = GOAL; bridgeTo = 0; setBridge(0); plot.setParts({ hall: false }); setLanterns(0, true);
      place(people.deckhand, 'pathsD'); place(people.bargeman, 'pathsB'); people.deckhand.wide = false;
      say('sp', 'keeper', SJ.start);
    }
    spendUI();
  }
  function choose(oid, who) {
    const pp = SJ.people.find((x) => x.who === who), o = SJ.options.find((x) => x.id === oid);
    sp.held = null;
    if (!pp || !o || sp.busy || sp.phase !== 'choose' || !jobOn('spend') || o.cost > sp.left || sp.done.has(who)) { spendUI(); return; }
    sp.busy = true; sp.left -= o.cost; spendUI();
    const p = people[pp.who]; p.face = angleTo(p, chest.position);
    for (let k = 0; k < o.cost; k++) after(k * 0.13, () => { const c = looseCoin(); c.visible = true; chestCoins = Math.max(0, chestCoins - 1); fly(c, chestTop(), handOf(p), { dur: 0.7, arc: 0.9, onLand: () => { c.visible = false; spare.push(c); } }); });
    const landed = o.cost * 0.13 + 0.8;
    if (oid !== pp.right) {
      after(landed, () => { say('sp', pp.who, pp.reacts[oid]); p.worry.userData.on = 1; });
      after(landed + 2.6, () => { p.worry.userData.on = 0;
        for (let k = 0; k < o.cost; k++) after(k * 0.12, () => { const c = looseCoin(); c.visible = true; fly(c, handOf(p), chestTop(), { dur: 0.6, arc: 0.7, onLand: () => { c.visible = false; spare.push(c); chestCoins += 1; } }); });
        after(o.cost * 0.12 + 0.7, () => { sp.left += o.cost; sp.busy = false; spendUI(); });
      });
      return;
    }
    after(landed, () => {
      say('sp', pp.who, pp.fits); hop(p);
      sp.done.add(pp.who); bridgeTo = helped() / SJ.people.length;            // a stone for the bridge
      if (pp.who === 'deckhand') after(0.8, () => plot.setParts({ hall: true }));
      if (pp.who === 'bargeman') { const b = BENCH[3]; walk(p, [[5.62, -16.05], b.seat.clone().add(V3(Math.cos(b.ry), 0, -Math.sin(b.ry)).multiplyScalar(0.55 * S)).add(V3(Math.sin(b.ry), 0, Math.cos(b.ry)).multiplyScalar(0.3 * S))], () => sit(p, 3)); }
    });
    after(landed + 3.0, () => {
      sp.busy = false;
      if (helped() < SJ.people.length) { askHelp(); return; }
      // both helped: the Deckhand's first try at what he's learning, a seedling by the bridge
      sp.phase = 'seed'; sp.busy = true; spendUI();
      // (#451) the view comes in close on the Deckhand and the seedling's pot, so the next step is plain to see
      { const to = SEED.clone().setY(groundY(SEED.x, SEED.z) + 0.45), away = camera.position.clone().sub(to).setY(0).normalize();
        glideTo(to.clone().addScaledVector(away, 7.0).add(V3(0, 3.4, 0)), to, 1.8); }
      const d = people.deckhand; walk(d, [SEED.clone().addScaledVector(WAYD, -0.45)], () => { d.face = angleTo(d, SEED); seedPot.visible = true; say('sp', 'deckhand', SJ.seedling.ask); sp.busy = false; spendUI(); });
    });
  }
  // a card: tap to hold it (tap again to put it down), or drag it onto someone
  const _v = V3(0, 0, 0);
  function personAtScreen(x, y) {
    const r = host.getBoundingClientRect(); let best = null, bd = 90;
    SJ.people.forEach((pp) => { if (sp.done.has(pp.who)) return; const P = people[pp.who];
      [0.4, 0.8, 1.2].forEach((hy) => { _v.copy(P.g.position).add(V3(0, hy, 0)).project(camera);
        const d = Math.hypot(r.left + (_v.x + 1) / 2 * r.width - x, r.top + (1 - _v.y) / 2 * r.height - y); if (d < bd) { bd = d; best = pp.who; } }); });
    SJ.people.forEach((pp) => { const e = $('to-' + pp.who).getBoundingClientRect(); if (!sp.done.has(pp.who) && x >= e.left && x <= e.right && y >= e.top && y <= e.bottom) best = pp.who; });
    return best;
  }
  SJ.options.forEach((o) => {
    const el = $('opt-' + o.id);
    let down = null, ghost = null;
    el.addEventListener('pointerdown', (e) => { if (el.disabled) return; down = [e.clientX, e.clientY]; try { el.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      if (!ghost && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) { ghost = el.cloneNode(true); ghost.removeAttribute('id'); ghost.className = 'help-card ghost'; document.body.appendChild(ghost); sp.held = o.id; spendUI(); }
      if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; const who = personAtScreen(e.clientX, e.clientY); SJ.people.forEach((pp) => { people[pp.who].glowB.userData.on = pp.who === who ? 1.6 : sp.done.has(pp.who) ? 0 : 1; }); }
    });
    const up = (e) => {
      if (!down) return; down = null;
      if (ghost) { ghost.remove(); ghost = null; const who = personAtScreen(e.clientX, e.clientY); if (who) choose(o.id, who); else { sp.held = null; spendUI(); } el.dataset.dragged = '1'; }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { down = null; if (ghost) { ghost.remove(); ghost = null; } sp.held = null; spendUI(); });
    el.addEventListener('click', () => { if (el.dataset.dragged) { delete el.dataset.dragged; return; } sp.held = sp.held === o.id ? null : o.id; spendUI(); });
  });
  SJ.people.forEach((pp) => $('to-' + pp.who).addEventListener('click', () => { if (sp.held) choose(sp.held, pp.who); }));
  function plant() {
    if (sp.phase !== 'seed' || sp.busy || !jobOn('spend')) return;
    sp.busy = true; seedTo = 1; seedPot.visible = false; spendUI();
    after(0.6, () => say('sp', 'deckhand', SJ.seedling.done));
    after(3.0, () => { say('sp', 'deckhand', SJ.seedling.crosses);
      const d = people.deckhand; d.wide = true;
      // the view widens to follow him over the whole bridge, with the Tidewarden waiting at the far end
      { const n = V3(-WAYD.z, 0, WAYD.x); if (n.dot(camera.position.clone().sub(bridgeMid)) < 0) n.negate();
        const mid = bridgeMid.clone().addScaledVector(WAYD, 1.5).setY(0.6); glideTo(mid.clone().addScaledVector(n, 15).add(V3(0, 9, 0)), mid, 2.2); }
      walk(d, [WAY0.clone().addScaledVector(WAYD, -0.6), WAY0.clone().addScaledVector(WAYD, 0.2), WAY1.clone().addScaledVector(WAYD, 0.4), WAY1.clone().addScaledVector(WAYD, 1.0).add(V3(0.9, 0, 0))], () => {
        d.wide = false; d.face = angleTo(d, tide.g.position); say('sp', 'keeper', SJ.end); sp.phase = 'done'; sp.busy = false; spendUI(); }, 1.4); });
  }
  $('seedBtn').addEventListener('click', plant);
  $('spendAgain').addEventListener('click', () => { later = []; glideTo(stopCamera(curStop)); resetSpend(true); });

  // ----- who's at the door? (#446): a day and a night pass, three people knock, and the door always opens
  const WHO_AT = { ill: ['ill'], old: ['old'], family: ['family', 'familyChild'] };
  // (#450) whoever knocks comes along the path from the Green, out of sight behind the Almshouse, round its left-hand
  // side and up to the door: never popping up beside the Hayward. Checked clear of the house (its left wall is at x 7.15,
  // its front at z -15.19), the Hayward's cottage (5.9, -17.6), the rest bench (5.35, -16.55) and the Almoner.
  const DOOR = [7.75, -14.98], DOOR_IN = [7.75, -15.2], DOOR_FROM = [[7.2, -17.1], [6.4, -16.3], [6.55, -15.05], [7.3, -14.85]];
  const dj = { i: -1, waiting: false, busy: false, answered: 0 };
  const PU = at(1, 0).distanceTo(at(0, 0));                    // one step on the plan, in this scene
  const almsLocal = (x, z, y = 0) => { const c = Math.cos(PL.ALMS.ry), sn = Math.sin(PL.ALMS.ry); return at(PL.ALMS.x + x * c + z * sn, PL.ALMS.z - x * sn + z * c, GR + y); };
  const doorway = new THREE.Mesh(new THREE.BoxGeometry(0.29 * PU, 0.61 * PU, 0.01), glow(0xffc977, 1.6));
  doorway.position.copy(almsLocal(0, 0.431, 0.305)); doorway.rotation.y = PL.ALMS.ry; scene.add(doorway);
  const doorLeaf = new THREE.Group(); doorLeaf.position.copy(almsLocal(-0.15, 0.451)); scene.add(doorLeaf);
  bake([part(new THREE.BoxGeometry(0.3 * PU, 0.62 * PU, 0.035 * PU), 0x7a5a40, { x: 0.15 * PU, y: 0.31 * PU, n: 0.1 }),
    part(new THREE.SphereGeometry(0.022 * PU, 6, 5), 0xd8b66a, { x: 0.26 * PU, y: 0.3 * PU, z: 0.03 * PU })], doorLeaf);
  let doorK = 0, doorTo = 0;
  function doorUI() {
    const done = dj.i >= DJ.knocks.length;
    $('doorOpen').hidden = done; $('doorOpen').disabled = !dj.waiting; $('doorAgain').hidden = !done || dj.busy;
    fillPips('doorPips', dj.answered);
    Object.values(WHO_AT).flat().forEach((id) => { people[id].glowB.userData.on = 0; });
    if (dj.waiting && jobOn('door')) people[WHO_AT[DJ.knocks[dj.i].who][0]].glowB.userData.on = 1;
  }
  function resetDoor(on) {
    dj.i = -1; dj.answered = 0; dj.waiting = false; dj.busy = false; doorTo = 0; Object.values(WHO_AT).flat().forEach((id) => place(people[id], 'hide'));
    if (on) { place(people.almoner, 'almWait'); almFront(); say('door', 'keeper', DJ.start); dj.busy = true; after(1.6, nextKnock); }
    doorUI();
  }
  // (#452) the Almoner looks out to the front (towards the visitor) except while she greets someone at the door
  const almFront = () => { const a = people.almoner; a.face = angleTo(a, stopCamera({ camera: DOOR_VIEW }).p1); };
  function nextKnock() {
    dj.i++; dj.waiting = false; almFront();
    if (dj.i >= DJ.knocks.length) { say('door', 'almoner', DJ.end); dj.busy = false; doorUI(); return; }
    const K = DJ.knocks[dj.i]; duskTo = [0, 0.55, 1][dj.i] ?? 1;
    WHO_AT[K.who].forEach((id, k) => {
      const p = people[id]; place(p, 'hide'); stand(p); const s = at(DOOR_FROM[0][0] + k * 0.3, DOOR_FROM[0][1] - k * 0.25);
      p.g.position.set(s.x, groundY(s.x, s.z), s.z);
      after(0.6 + k * 0.55, () => walk(p, [...DOOR_FROM.slice(1), [DOOR[0] + k * 0.35, DOOR[1] + k * 0.12]], () => { p.face = Math.PI;
        if (k === 0) { say('door', K.who, K.says); dj.waiting = true; dj.busy = false; doorUI(); } }, 1.35));
    });
    doorUI();
  }
  function openDoor() {
    if (!dj.waiting || !jobOn('door')) return;
    const K = DJ.knocks[dj.i]; dj.waiting = false; dj.busy = true; dj.answered++; doorUI();
    { const first = people[WHO_AT[K.who][0]]; say('door', 'almoner', K.almoner); people.almoner.face = angleTo(people.almoner, first.g.position); }
    doorTo = 1;
    WHO_AT[K.who].forEach((id, k) => after(1.8 + k * 0.4, () => walk(people[id], [DOOR, DOOR_IN], () => place(people[id], 'hide'), 0.9)));
    after(4.2, () => { doorTo = 0; almFront(); });
    after(5.4, nextKnock);
  }
  $('doorOpen').addEventListener('click', openDoor);
  $('doorAgain').addEventListener('click', () => { duskTo = 0; resetDoor(true); });

  // ---------- which job shows (each appears with the line that starts it) ----------
  let jobs = [], revealed = null, wantJob = null, fresh = false;
  function setControls(list) { sayClear(); jobLineAt = -2; jobs = list; wantJob = null; fresh = true; revealed = null; box.hidden = true; box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = true; }); resetJobs(); }
  function reveal(id) {
    if (revealed === id) return;
    const again = isDone(id);
    revealed = id; box.hidden = false; box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = !(mine.contains(el) && el.dataset.control === id); });
    requestAnimationFrame(() => frameView());      // the box grew: keep the scene clear of it
    if (again) {         // (#450) back on a job already done: it shows as it was left, with its "again" button
      if (id === 'market') glideTo(stopCamera({ camera: MARKET_VIEW })); if (id === 'door') glideTo(stopCamera({ camera: DOOR_VIEW }));
      ({ market: mkUI, plan: plUI, fill: fillUI, spend: spendUI, door: doorUI })[id]?.(); return;
    }
    later = later.filter((l) => l.keep);
    if (id === 'market') { mk.rounds = (curStop && curStop.rounds) || ['before', 'after']; glideTo(stopCamera({ camera: MARKET_VIEW })); startRound(0); }
    if (id === 'plan') resetPlan(true);
    if (id === 'fill') resetFill(true);
    if (id === 'spend') resetSpend(true);
    if (id === 'door') { glideTo(stopCamera({ camera: DOOR_VIEW })); resetDoor(true); }
  }
  function isDone(id) {
    if (id === 'market') return mk.rounds.length > 0 && mk.r === mk.rounds.length - 1 && mk.step >= 4 && !mk.busy;
    if (id === 'plan') return pl.rewritten;
    if (id === 'fill') return fj.done;
    if (id === 'spend') return sp.phase === 'done';
    if (id === 'door') return dj.i >= DJ.knocks.length && !dj.busy;
    return true;
  }
  function nextStep(id) {
    if (id === 'market') { if (mk.busy) return; if (mk.step < 4) mkPass(); else if (mk.r < mk.rounds.length - 1) startRound(mk.r + 1); }
    if (id === 'plan') { if (pl.busy) return; if (pl.held) pin(); else { const n = ORDER.find((x) => !pl.pinned.has(x)); if (n) talk(n); } }
    if (id === 'fill') { if (fj.done) return; const h = HOUSE.find((x) => (fj.given[x] || 0) < PART[x]); if (h) give(h); }
    if (id === 'spend') { if (sp.busy) return; if (sp.phase === 'choose') { const pp = SJ.people.find((x) => !sp.done.has(x.who)); if (pp) choose(sp.held && sp.held !== pp.right ? sp.held : pp.right, pp.who); } else if (sp.phase === 'seed') plant(); }
    if (id === 'door') { if (dj.waiting) openDoor(); }
  }
  const onJobLine = () => revealed && !box.hidden && lineAt === jobLineAt;
  function onNext() {
    if (!onJobLine()) return false;
    if (sayTyping) { stopType(sayTyping); sayTyping = null; lineEl.textContent = hist[histI].text; return true; }
    if (histI < hist.length - 1) { histI++; showSay(hist[histI], true); return true; }
    if (sayQ.length) { sayReady = 0; stepSay(performance.now() / 1000); return true; }
    if (isDone(revealed)) return false;
    nextStep(revealed); return true;
  }
  function onBack() {
    if (!onJobLine() || histI <= 0) return false;
    stopType(sayTyping); sayTyping = null; histI--; showSay(hist[histI], true); return true;
  }
  // every job starts afresh with its stop
  function resetJobs() {
    mk.busy = false; mk.step = 0; mkClear(); resetPlan(false); resetFill(false); resetSpend(false); resetDoor(false);
    flyers.forEach((f) => { if (f.c !== passCoin && f.c !== chestCoin && f.c !== card) { f.c.visible = false; spare.push(f.c); } }); flyers.length = 0; card.visible = false;
    seedling.scale.setScalar(seedK = seedTo = 0); seedling.visible = false;
  }
  function lessonPickables() {
    const out = [], vis = (id) => people[id] && people[id].g.visible && !people[id].route;
    if (jobOn('market') && !mk.busy && mk.step < 4) { const [a, b] = CHAIN[mkRound()][mk.step], k = mkRound() === 'after' ? a : b; if (k !== 'chest' && vis(k)) out.push(people[k].hit); }
    if (jobOn('plan') && !pl.busy && !pl.held) ORDER.forEach((id) => { if (!pl.pinned.has(id) && vis(id)) out.push(people[id].hit); });
    if (jobOn('spend') && sp.phase === 'choose' && sp.held && !sp.busy) SJ.people.forEach((pp) => { if (!sp.done.has(pp.who) && vis(pp.who)) out.push(people[pp.who].hit); });
    if (jobOn('fill') && !fj.done) HOUSE.forEach((id) => { out.push(stacks[id].hit); if (vis(id)) out.push(people[id].hit); });
    if (jobOn('spend') && sp.phase === 'seed' && !sp.busy) out.push(seedHit);
    if (jobOn('door') && dj.waiting) WHO_AT[DJ.knocks[dj.i].who].forEach((id) => out.push(people[id].hit));
    return out;
  }
  function lessonTap(id) {
    if (jobOn('market')) { const [a, b] = CHAIN[mkRound()][mk.step] || []; if (id === (mkRound() === 'after' ? a : b)) mkPass(); }
    else if (jobOn('plan')) talk(id);
    else if (jobOn('fill')) give(String(id).replace(/^purse-/, ''));
    else if (jobOn('spend') && id === 'seedling') plant();
    else if (jobOn('spend') && sp.held) choose(sp.held, id);
    else if (jobOn('door')) openDoor();
  }

  // ---------- every frame ----------
  const view = viewFrame(camera);
  let keeperRoute = null;
  function update(t, dt) {
    view.step(dt); stepGlide(dt);
    jobClock += dt; stepSay(performance.now() / 1000);
    if (later.length) { const due = later.filter((l) => l.at <= jobClock); later = later.filter((l) => l.at > jobClock); due.forEach((l) => l.fn()); }
    // the day passing at the Almshouse
    if (Math.abs(duskTo - duskK) > 0.001) { duskK += Math.sign(duskTo - duskK) * Math.min(Math.abs(duskTo - duskK), dt * 0.5); relight(); }
    const nightNow = Math.max(night, duskK);
    plot.update(t, dt, look ? (duskK > 0.01 ? { ...look, night: nightNow } : look) : { night: 0, bloom: 0.4, water: 0x5aa3a8 });
    farMill.sails && (farMill.sails.rotation.z += dt * 0.6);
    ships.forEach((h) => { h.s += dt * h.sp * (reduced ? 0.6 : 1); if (h.s > h.half) h.s = -h.half; const p = h.c.clone().addScaledVector(h.d, h.s); h.g.position.set(p.x, SEA_Y + Math.sin(t * 0.9 + h.half) * 0.05, p.z); h.g.rotation.z = Math.sin(t * 0.7 + h.half) * 0.02; });
    gulls.forEach((g) => { const { w, k } = g.userData, a = t * (reduced ? 0.06 : 0.12) + k * 1.6, r = 5 + k * 1.4;
      g.position.set(gullC.x + Math.cos(a) * r, gullC.y + 7.5 + k * 0.5 + Math.sin(a * 2) * 0.3, gullC.z + Math.sin(a) * r * 0.8); g.rotation.set(0, -a, 0.25);
      const f = reduced ? 0.1 : Math.sin(t * 4 + k) * 0.35; w[0].rotation.z = f; w[1].rotation.z = -f; });
    gullMat.color.set(0xf6f6f0).lerp(new THREE.Color(0x9aa6b8), nightNow);
    // the Hayward walks the paths between stops
    if (keeperRoute) stepWalker(keeperRoute, dt);
    else if (keeperFace) { const a = Math.atan2(keeperFace.x - keeper.g.position.x, keeperFace.z - keeper.g.position.z); keeper.g.rotation.y = turnTo(keeper.g.rotation.y, a, Math.min(1, dt * 3)); }
    keeper.light.intensity = (1.4 + nightNow * 1.8) + Math.sin(t * 9) * 0.2;
    Object.values(people).forEach((p) => { if (p.route) stepWalker(p, dt); else if (p.sat < 0) p.g.rotation.y = turnTo(p.g.rotation.y, p.face, Math.min(1, dt * 3));
      if (p.hopT > 0 || p.hopY) { p.hopT = Math.max(0, (p.hopT || 0) - dt); const y = p.hopT > 0 ? Math.sin((1 - p.hopT / 0.6) * Math.PI) * (reduced ? 0.06 : 0.16) : 0; p.g.position.y += y - (p.hopY || 0); p.hopY = y; } });
    // glows breathe softly in and out
    const breathe = 0.5 + 0.2 * Math.sin(t * 2.4);
    [...Object.values(people).flatMap((p) => [p.glowB, p.worry]), chestGlow, planGlow, seedGlow, passCoin.userData.shine, chestCoin.userData.shine].forEach((b) => { const want = b.userData.on * breathe; b.material.opacity += (want - b.material.opacity) * Math.min(1, dt * 4); });
    // the lanterns: lit, or dimmed
    lanterns.forEach((l) => { l.k += (l.to - l.k) * Math.min(1, dt * 2.5); l.mat.color.copy(OFF).lerp(ON, l.k).multiplyScalar(0.6 + 1.6 * l.k); l.halo.material.opacity = l.k * (0.35 + 0.45 * nightNow); });
    // coins and cards in flight, and the passed coin resting in someone's hand
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i]; f.t += dt / f.dur; if (f.t < 0) continue; f.c.visible = true;
      const e = Math.min(1, f.t); f.c.position.copy(f.a).lerp(f.b, smooth(e)); f.c.position.y += Math.sin(e * Math.PI) * f.arc; f.c.rotation.y += dt * 6;
      if (e >= 1) { f.c.userData.flying = false; flyers.splice(i, 1); if (f.onLand) f.onLand(); }
    }
    Object.entries(mk.at).forEach(([who, c]) => { if (c.userData.flying || mk.dragging) return; const p = P_(who); if (p !== 'chest' && !p.g.visible && !(p.seat && p.seat.g.visible)) return; c.position.copy(handOf(p)); c.position.y += reduced ? 0 : Math.sin(t * 2.5) * 0.05; c.quaternion.copy(camera.quaternion); c.rotateY(reduced ? 0 : Math.sin(t * 1.6) * 0.5); });
    // the chest fills and empties
    pileK += (clamp(chestCoins / GOAL, 0, 1) - pileK) * Math.min(1, dt * 3);
    pile.visible = pileK > 0.01; pile.position.y = 0.075 + pileK * 0.35;                 // floor of the chest to just under its brim
    pileCoins.forEach((m, k) => { m.visible = k < Math.round(chestCoins) + (chestCoins >= GOAL ? 4 : 0); });
    // the seedling grows as it's planted
    seedK += (seedTo - seedK) * Math.min(1, dt * 1.6); seedling.visible = seedK > 0.01; seedling.scale.setScalar(Math.max(0.001, seedK));
    // the Almshouse door swings in and back
    doorK += (doorTo - doorK) * Math.min(1, dt * 3); doorLeaf.rotation.y = PL.ALMS.ry - smooth(clamp(doorK, 0, 1)) * 1.45;      // (#450) swings open outwards on its hinge
    // the bridge grows towards the Shore, stone by stone
    if (Math.abs(bridgeTo - bridgeK) > 0.001) setBridge(bridgeK + Math.sign(bridgeTo - bridgeK) * Math.min(Math.abs(bridgeTo - bridgeK), dt * (reduced ? 2 : 0.45)));
    if (lightUp >= 0) { lightUp = Math.min(1, lightUp + dt * 0.5); }
  }
  let lightUp = -1, keeperFace = null;

  // ---------- a line can start something ----------
  let beatOn = false;
  function onLine(L) {
    if (!L) return;
    sayClear(); lineAt = curStop && curStop.lines ? curStop.lines.indexOf(L) : -1;
    if (L.then && jobs.includes(L.then)) { jobLineAt = lineAt; hist = [{ who: L.who || 'keeper', text: L.text }]; histI = 0; } else { hist = []; histI = -1; }
    sayReady = performance.now() / 1000 + (L.text || '').length * 0.01 + Math.min(3.2, readTime(L.text || '') * 0.75);
    if (revealed && curStop && curStop.lines) {
      const i = curStop.lines.indexOf(L), j = curStop.lines.findIndex((x) => x.then === revealed);
      // back before the job: the stop starts again as it was, unless a job here is already done (#450: finished work
      // stays finished); past the job: its box goes, so its buttons never act on a later line
      if (i >= 0 && j >= 0 && i !== j) { wantJob = null; revealed = null; box.hidden = true; box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = true; });
        if (i < j && !jobs.some(isDone)) { enterStop(stopId); glideTo(stopCamera(curStop)); } else if (i < j) glideTo(stopCamera(curStop)); }
    }
    if (L.then && jobs.includes(L.then)) { wantJob = L.then; if (!fresh) reveal(L.then); }
    // stop 1 (#446): the view follows the furnace-keeper's look, up to the Mill's sails, then down to the idle barge
    if (stopId === 'crossing') {
      if (L.beat === 'sails') { beatOn = true; const p = at(6.9, -15.0, GR).add(V3(0, 1.9, 0)), top = millAt.clone().setY(SEA_Y + 9.0); glideTo(p, p.clone().lerp(top, 0.4), 1.8); }
      else if (L.beat === 'barge') { beatOn = true; const p = at(12.3, -15.1, GR).add(V3(0, 3.0, 0)); glideTo(p, at(15.35, -19.0, GR + 0.3), 1.8); }
      else if (beatOn) { beatOn = false; const { p1, t1 } = stopCamera(curStop); glideTo(p1, t1, 1.6); }
    }
    if (L.who === 'furnacekeeper' && stopId === 'net') { const fk = people.furnacekeeper; walk(fk, [[10.15, -16.1], [10.3, -15.4], [11.0, -15.35]], () => { fk.face = Math.PI * 1.1; }); }
    if (L.then === 'light' && curStop) glideTo(stopCamera(curStop), null, 2.0);
    if (L.then === 'light') { plot.setParts({ lane: true, hall: true, lamps: true }); bridgeTo = 1; setLanterns(1); lightUp = 0; }
  }

  // ---------- camera ----------
  function frameView(snap) {
    const w = host.clientWidth, h2 = host.clientHeight, d = $('dialogue'), top = $('groveTop');
    const inside = getMode() === 'grove';
    camera.aspect = w / h2; camera.fov = w / h2 < 0.8 ? 58 : 40;
    view.set(w, h2, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap);
  }
  function relight() {
    const Lk = look; if (!Lk) return;
    const n = Math.max(Lk.night, duskK), dk = Math.max(0, duskK - Lk.night);
    scene.background = new THREE.Color(Lk.bg).lerp(new THREE.Color(0x2f3a55), dk * 0.85); scene.fog.color.copy(scene.background);
    sun.color.set(Lk.sun[0]); sun.intensity = Lk.sun[1] * (1 - dk * 0.75);
    sun.position.set(6 - Lk.sunPos[0] * 0.4, Lk.sunPos[1] * 0.9, Math.abs(Lk.sunPos[2]) + 14); shade();
    hemi.color.set(Lk.hemi[0]); hemi.groundColor.set(Lk.hemi[1]); hemi.intensity = Lk.hemi[2] * (1 + Lk.night * 0.5) * (1 - dk * 0.4);
    fill.intensity = n * 1.4;
    waterMat.color.set(Lk.water).lerp(new THREE.Color(0x35566a), dk * 0.6);
  }
  function applyLook(Lk) { look = Lk; night = Lk.night; relight(); }
  // a stop's view, from the lesson file: where it looks (a point on the plan), from which side, how high and how far
  function stopCamera(stop) {
    const c = stop.camera, aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const t1 = at(c.at[0], c.at[1], GR + (c.lift || 0) / S / 1.3), yaw = THREE.MathUtils.degToRad(c.yaw), pitch = THREE.MathUtils.degToRad(aspect < 0.8 && c.pitchTall ? c.pitchTall : c.pitch);
    let dist = c.dist;
    if (aspect < 0.8 && c.span) { const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) * aspect); dist = Math.max(dist, Math.min(dist * 2.2, c.span / 2 / Math.tan(half))); }
    const p1 = t1.clone().add(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist));
    return { p1, t1 };
  }
  // glide the view to a new spot, then let the visitor look round it a little
  function glideTo(p1, t1, dur = 1.6) {
    if (p1 && p1.p1) { t1 = p1.t1; p1 = p1.p1; }
    controls.enabled = false;
    // one glide at a time: a new one takes over from wherever the view is now
    glide = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p1.clone(), t1: t1.clone(), k: 0, dur: reduced ? 0.01 : dur, done: () => {
      const sph = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
      controls.minAzimuthAngle = sph.theta - 1.0; controls.maxAzimuthAngle = sph.theta + 1.0;
      controls.minPolarAngle = Math.min(sph.phi, Math.max(0.2, sph.phi - 0.6)); controls.maxPolarAngle = Math.max(sph.phi, Math.min(1.45, sph.phi + 0.35));
      controls.minDistance = sph.radius * 0.45; controls.maxDistance = sph.radius * 1.6;
      controls.update(); controls.enabled = getMode() === 'grove';
    } };
  }
  let glide = null;
  function stepGlide(dt) {
    if (!glide) return; const g = glide; g.k = Math.min(1, g.k + dt / Math.max(0.01, g.dur)); const e = smooth(g.k);
    camera.position.lerpVectors(g.p0, g.p1, e); controls.target.lerpVectors(g.t0, g.t1, e); camera.lookAt(controls.target);
    if (g.k >= 1) { glide = null; g.done(); }
  }
  function flyTo(stop, viewOnly = false) {
    if (!stop || !stop.camera || !stop.camera.at) return;     // not one of this place's stops (another lesson's, for a moment as the tour switches)
    const { p1, t1 } = stopCamera(stop);
    let dur = viewOnly ? 1.2 : 1.6;
    if (!viewOnly) {
      curStop = stop; beatOn = false;
      enterStop(stop.id);
      const route = wayBetween(nearestNode(keeper.g.position), stop.keeper);
      const k = { g: keeper.g, route: null }; keeperRoute = k; keeperFace = null;
      walk(k, route.map((q) => at(q[0], q[1])), () => { keeperRoute = null; keeperFace = stop.face ? at(stop.face[0], stop.face[1]) : p1; }, 1.6);
      if (k.route) { k.route.speed = Math.max(1.6, k.route.tot / 6); dur = clamp(k.route.tot / k.route.speed, 1.6, 6); }
    }
    if (viewOnly && revealed === 'market') { glideTo(stopCamera({ camera: MARKET_VIEW }), null, dur); return; }
    if (viewOnly && revealed === 'door') { glideTo(stopCamera({ camera: DOOR_VIEW }), null, dur); return; }
    glideTo(p1, t1, dur);
  }
  // the keeper's spots are named on the plan (K1 to K6); he sets off from whichever path point is nearest
  function nearestNode(p) { let best = null, bd = Infinity; Object.entries(NODES).forEach(([k, q]) => { const w = at(q[0], q[1]), d = Math.hypot(w.x - p.x, w.z - p.z); if (d < bd) { bd = d; best = k; } }); return best; }
  function arrive(first) {
    const { p1, t1 } = stopCamera(first);
    camera.position.set(p1.x + 6, p1.y + 5, p1.z + 6); controls.target.copy(t1); camera.lookAt(controls.target);
    const k = at(...NODES[first.keeper]); keeper.g.position.set(k.x, groundY(k.x, k.z), k.z); keeper.g.rotation.y = Math.PI * 0.75; keeperRoute = null;
    lightUp = -1; duskK = duskTo = 0;
  }

  // every stop's keeper spot is a node name in the lesson file; make sure each exists
  lesson.stops.forEach((s) => { if (!NODES[s.keeper]) console.warn('Commons: no keeper spot', s.keeper); });
  plot.setMended(false);
  window.__green = { camera, controls, scene, at, stopCamera, people, groundY, PL, mk, fj, sp, stacks, chest, passCoin };   // (testing, taken out before it goes live)
  return { scene, camera, controls, update, frameView, applyLook, flyTo, arrive, setShow, setControls, onLine, onNext, onBack, setCleared() {}, tags: tagList, isTagOn: (t) => t.on && !keeperRoute && (t.key !== 'bridge' || bridgeK > 0.05),      // (#450) labels show once the Hayward has arrived
    lessonPickables, lessonTap, lessonGrabbable: (r) => { const h = lessonPickables(); if (h.length && r.intersectObjects(h, false).length) return true; const c = holder(); return !!c && r.ray.distanceToPoint(c.c.position) < 0.35; },
    lessonDragStart: (r) => dragStart(r) || fillDragStart(r), lessonDragMove: (r) => { dragMove(r); fillDragMove(r); }, lessonDragEnd: () => { dragEnd(); fillDragEnd(); }, get lessonDragging() { return mk.dragging || !!fj.drag; } };
}
