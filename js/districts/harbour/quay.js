// On the quay: a slice of harbour cut open at the front like the grove, so the water and
// the shoal beneath the boats show (agreed sketch, November 2026). The Netmender walks the
// quay between stops; each stop can switch on labels, effects and its own buttons.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { $, mulberry32, lerp, clamp, smooth, ease, part, bake, glow, points, reduced, tween, mixHex, viewFrame, mistTex, shadowArea } from '../../core/helpers.js';
import { makeNetmender, makePerson } from '../../core/characters.js';

// the quay's people, made like the child and the keepers (#266, the owner's picks #267); grown-up size beside the Netmender
const PH = 0.85;
const LOOKS = {
  stallholder: { top: 0x9cc4b8, apron: 0xf4f0e6, legs: 0x4a4e5a, hat: 'cap', hatCol: 0x5a6a62, beard: 0xa0623e, hair: 0xa0623e },        // B
  customer: { coat: 0xb7a3d6, top: 0xefe3cf, legs: 0x5a4636, scarf: 0xf5d36b, hairStyle: 'bun', hair: 0x2e2420, hold: 'basket' },        // A
  customer2: { top: 0xf5d36b, legs: 0x6d84a8, hat: 'sunhat', hatCol: 0x7f6c9e, hair: 0x6b4a3a, hairStyle: 'long', hold: 'basket', skin: 0xc98f6c },
  fisher: { top: 0x4f7699, stripes: 0xefe3cf, legs: 0x8a7360, boots: 0xc46f63, hat: 'beanie', hatCol: 0xc46f63, hairStyle: 'plait', hair: 0xb07a4a, hold: 'rod' },   // A
  officer: { coat: 0x2f4a6b, buttons: 0xd8b66a, top: 0xefe3cf, legs: 0x2f3a48, hat: 'peaked', hatCol: 0x2f4a6b, hair: 0x3b2f2a, hold: 'papers' },             // A
  porter: { top: 0x7f6c9e, apron: 0xb08a5e, legs: 0x4a4e5a, hat: 'cap', hatCol: 0x4a4e5a },
  carter: { top: 0xb08a5e, legs: 0x5a4636, hat: 'cap', hatCol: 0x8a6a4e, beard: 0x6b4a3a, hair: 0x6b4a3a },
  skipper: { coat: 0x8a77a6, top: 0xefe3cf, hat: 'souwester', hatCol: 0xf5d36b, hair: 0x2e2420 },
  feeder: { top: 0x7fb3ad, legs: 0x5a6a62, hat: 'sunhat', hatCol: 0x2c7a80, skin: 0xc98f6c },
  boatman: { top: 0x6d84a8, legs: 0x4a4e5a, hat: 'beanie', hatCol: 0x4f7699, beard: 0x3b2f2a, hair: 0x3b2f2a },
  boatwoman: { top: 0x9cc4b8, legs: 0x5a4636, hairStyle: 'plait', hair: 0x8a5a3c, skin: 0xb5845e },
  walker: { coat: 0xc46f63, top: 0xefe3cf, scarf: 0xf5d36b, skirt: 0x5a6a62, hairStyle: 'long', hair: 0x2e2420 },
  kite: { child: true, height: 0.64, top: 0xf5d36b, legs: 0x6d84a8, hairStyle: 'long', hair: 0x5a3c2e, hold: 'kite' }   // the girl with the kite, on the green (#342, #343)
};
const villager = (look, h = PH) => makePerson(LOOKS[look], h).g;
// the four people who can be talked to on the quay, for their portraits in the dialogue box (stage 7)
export const QUAY_TALKERS = { stallholder: LOOKS.stallholder, customer: LOOKS.customer, fisher: LOOKS.fisher, officer: LOOKS.officer, kite: LOOKS.kite,
  // (#461) the quay's new people each say one line, with their own portrait (a group shows one of them; the Shore's child
  // has the child's own portrait; a group shows them all, #463). Their pictures are kept under 'q' + their name (#463: the Commons has a baker of its
  // own, whose picture replaced the quay baker's)
  ...Object.fromEntries(['shopper', 'baker', 'sweeper', 'mender', 'painter', 'dogwalker', 'pedlar', 'postman', 'lamplighter', 'furnace'].map((id) => ['q' + id, LIFE_LOOKS[id]])),
  qchat: [LIFE_LOOKS.chatA, LIFE_LOOKS.chatB], qcouple: [LIFE_LOOKS.gran, LIFE_LOOKS.grandad], qpicnic: [LIFE_LOOKS.picnicA, LIFE_LOOKS.picnicKid, LIFE_LOOKS.picnicB] };
// every look on the quay, for sketch pages (#278)
export const QUAY_LOOKS = LOOKS;
import { createOpenWalk } from '../../core/openwalk.js';
import { READY, personOf, eyeOf, SCALE, makeWalker } from '../../core/walker.js';
import { vcMat } from '../../core/helpers.js';
import { createQuayLife, LIFE_LOOKS } from './quay-life.js';
import { createWeather, weatherOfDay } from '../../core/weather.js';
import { CURIO_PARTS, pickCurio } from '../../core/curios.js';

const STONE = 0xb9b2a2, WOOD = 0x8c6b4b, DARKWOOD = 0x5e4634, PLANK = 0xa07c58, ROPE = 0xc9b48a, CREAM = 0xefe7d8;
const FRONT = 2.2, QX0 = -19, QX1 = -2, BX0 = 6, BX1 = 11, TOP = 0.4;   // the slice's front, quay, breakwater and quay top

export function createQuay({ renderer, host, getLook, getMode, mkTag, lesson, icons, getKey = () => 'morning', isOpen = () => false, childLook = 'C' }) {
  const C = lesson.controls, Lw = lesson.labels;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd3e6df, 40, 110);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x6b8f7a, 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun);
  const shade = shadowArea(sun, scene, { x0: -34.2, x1: -1.8, y0: 0, y1: 2.6, z0: -16.4, z1: 5 });   // (#362)
  // at night, soft moonlight from the visitor's side keeps the cut-away easy to see (as in the grove)
  const fill = new THREE.DirectionalLight(0xb9c9ec, 0); fill.position.set(-2, 9, 30); scene.add(fill);

  const rng = mulberry32(29), R = (a, b) => a + rng() * (b - a);
  const P = [], G = [], lamps = [];
  const lamp = (x, y, z, power = 2.6, dist = 6) => { const l = new THREE.PointLight(0xffc56b, 0, dist, 2); l.position.set(x, y, z); l.userData.power = power; scene.add(l); lamps.push(l); return l; };

  // ---------- the slice: seabed, quay wall, breakwater ----------
  const W = BX1 - QX0, CX = (BX1 + QX0) / 2;
  P.push(part(new THREE.BoxGeometry(W, 0.5, 4.4), 0xd9c39a, { x: CX, y: -3.25, n: 0.12 }));
  P.push(part(new THREE.BoxGeometry(W, 0.6, 4.4), 0xb59a72, { x: CX, y: -3.8, n: 0.12 }));
  P.push(part(new THREE.BoxGeometry(W, 3.0, 4.4), 0x8f7a62, { x: CX, y: -5.6, n: 0.16, ns: 1.5 }));
  for (let i = 0; i < 18; i++) P.push(part(new THREE.DodecahedronGeometry(0.12 + (i % 3) * 0.07, 0), [0x9a8f7e, 0x8a8070, 0xa79d8a][i % 3], { x: -1.7 + i * 0.44, y: -2.96, z: -1.6 + ((i * 0.73) % 3.2), n: 0.1 }));
  P.push(part(new THREE.BoxGeometry(QX1 - QX0, 3.4, 4.4), STONE, { x: (QX0 + QX1) / 2, y: -1.3, n: 0.12 }));
  for (let r = 0; r < 5; r++) for (let c = 0; c < Math.ceil((QX1 - QX0) / 0.86) - 1; c++) P.push(part(new THREE.BoxGeometry(0.8, 0.6, 0.06), [0xaaa393, 0xc4bdad, 0xb2ab9b][(r + c) % 3], { x: QX0 + 0.45 + c * 0.86 + (r % 2) * 0.3, y: -2.65 + r * 0.66, z: FRONT + 0.01, n: 0.1 }));
  [0.95, 1.4].forEach((z) => P.push(part(new THREE.BoxGeometry(0.06, 3.2, 0.06), 0x4c5a55, { x: QX1 + 0.06, y: -1.0, z })));
  for (let k = 0; k < 9; k++) P.push(part(new THREE.BoxGeometry(0.05, 0.05, 0.45), 0x4c5a55, { x: QX1 + 0.06, y: -2.4 + k * 0.35, z: 1.175 }));
  [-1.2, 0.0].forEach((z) => P.push(part(new THREE.CapsuleGeometry(0.13, 0.32, 3, 7), 0x8c6b4b, { x: QX1 + 0.14, y: 0.05, z, n: 0.2, ns: 9 })));
  P.push(part(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 8), 0x4c5a55, { x: QX1 - 0.4, y: TOP + 0.15, z: -0.4 }));
  P.push(part(new THREE.BoxGeometry(BX1 - BX0, 3.4, 4.4), STONE, { x: (BX0 + BX1) / 2, y: -1.3, n: 0.12 }));
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) P.push(part(new THREE.BoxGeometry(0.8, 0.6, 0.06), [0xaaa393, 0xc4bdad, 0xb2ab9b][(r + c + 1) % 3], { x: BX0 + 0.45 + c * 0.86 + (r % 2) * 0.3, y: -2.65 + r * 0.66, z: FRONT + 0.01, n: 0.1 }));
  // the harbour gate on the breakwater: two pillars, a beam and a lantern
  [-1.1, 1.1].forEach((dz) => P.push(part(new THREE.BoxGeometry(0.42, 1.5, 0.42), 0xa79f8f, { x: BX0 + 0.5, y: TOP + 0.75, z: dz, n: 0.1 })));
  P.push(part(new THREE.BoxGeometry(0.2, 0.2, 2.6), WOOD, { x: BX0 + 0.5, y: TOP + 1.5 }));
  G.push(part(new THREE.SphereGeometry(0.12, 8, 6), 0xffcf72, { x: BX0 + 0.5, y: TOP + 1.32, n: 0 })); lamp(BX0 + 0.5, TOP + 1.2, 0, 2.6, 6);

  // ---------- small things ----------
  const crate = (Q, x, y, z, ry = 0, fish = true, m) => {
    Q.push(part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { x, y: y + 0.1, z, ry, m, n: 0.14 }));
    if (fish) for (let i = 0; i < 3; i++) Q.push(part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: x - 0.09 + i * 0.09, y: y + 0.22, z, rz: Math.PI / 2, ry, m }));
  };
  const barrel = (x, z) => { P.push(part(new THREE.CylinderGeometry(0.17, 0.15, 0.4, 9), 0x9a7650, { x, y: TOP + 0.2, z, n: 0.12 })); P.push(part(new THREE.TorusGeometry(0.17, 0.015, 3, 10), 0x4c5a55, { x, y: TOP + 0.28, z, rx: Math.PI / 2 })); };
  const lampPost = (x, z) => {
    P.push(part(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 0x4c5a55, { x, y: TOP + 0.6, z }), part(new THREE.ConeGeometry(0.13, 0.12, 6), 0x4c5a55, { x, y: TOP + 1.32, z }));
    G.push(part(new THREE.BoxGeometry(0.12, 0.14, 0.12), 0xffd27a, { x, y: TOP + 1.2, z, n: 0 })); lamp(x, TOP + 1.15, z, 2.4, 5);
  };
  crate(P, -9.6, TOP, 1.3, 0.2, true); crate(P, -9.2, TOP, 0.8, -0.3, false); crate(P, -9.15, TOP + 0.2, 0.8, 0, false);
  barrel(-4.4, -1.7); barrel(-4.8, -1.45); crate(P, -5.0, TOP, -1.8, 0.3, true);
  lampPost(-2.5, -0.3); lampPost(-8.6, -1.2);
  // the harbour cat (#268), sitting by the barrels and the crate as it sits by the crates in town; it watches you go by.
  // It sits clear of the customers, the porter's route and the Netmender's line along the quay.
  const cat = new THREE.Group(), catHead = new THREE.Group();
  cat.position.set(-4.55, TOP, -1.12); cat.rotation.y = 0.4; scene.add(cat);
  const catSit = bake([part(new THREE.CapsuleGeometry(0.08, 0.1, 3, 6), 0xd99a5c, { y: 0.12, rz: 0.25 }), part(new THREE.TorusGeometry(0.1, 0.022, 4, 8, Math.PI), 0xc4824a, { x: -0.1, y: 0.04, rx: Math.PI / 2 })], cat);
  // standing on four legs, tail up, for when it trots off for the fisher's first fish (#274)
  const catWalk = bake([part(new THREE.CapsuleGeometry(0.065, 0.16, 3, 6), 0xd99a5c, { y: 0.15, rz: Math.PI / 2 }),
    ...[[0.08, 0.04], [0.08, -0.04], [-0.08, 0.04], [-0.08, -0.04]].map(([x, z]) => part(new THREE.CylinderGeometry(0.018, 0.016, 0.1, 4), 0xc4824a, { x, y: 0.05, z })),
    part(new THREE.CylinderGeometry(0.014, 0.018, 0.2, 4), 0xc4824a, { x: -0.17, y: 0.25, rz: 0.5 })], cat);
  catWalk.visible = false;
  catHead.position.set(0.04, 0.27, 0); cat.add(catHead);
  bake([part(new THREE.SphereGeometry(0.075, 7, 6), 0xd99a5c, {}), part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.01, y: 0.07, z: 0.045 }), part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.01, y: 0.07, z: -0.045 }),
    part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.065, y: 0.015, z: 0.03, n: 0 }), part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.065, y: 0.015, z: -0.03, n: 0 })], catHead);

  // ---------- the fish market, with a wild stall and a farmed stall ----------
  const MK = new THREE.Matrix4().makeRotationY(0).scale(new THREE.Vector3(1.15, 1.15, 1.15)).setPosition(-6.6, TOP, -0.9);
  {
    const m = MK;
    P.push(part(new THREE.BoxGeometry(2.0, 0.08, 1.2), STONE, { y: 0.04, m }));
    [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]].forEach(([dx, dz]) => P.push(part(new THREE.BoxGeometry(0.08, 1.0, 0.08), WOOD, { x: dx, y: 0.55, z: dz, m })));
    const tri = new THREE.Shape(); tri.moveTo(-0.85, 0); tri.lineTo(0.85, 0); tri.lineTo(0, 0.55); tri.lineTo(-0.85, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 2.2, bevelEnabled: false }); rg.translate(0, 0, -1.1); rg.rotateY(Math.PI / 2);
    P.push(part(rg, (cx) => (cx < -6.6 ? 0xe8a7b4 : 0xf6efe2), { y: 1.05, m, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(1.7, 0.08, 0.5), PLANK, { y: 0.5, z: 0.2, m }));
    [-0.75, 0.75].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.06, 0.42, 0.06), WOOD, { x: dx, y: 0.29, z: 0.2, m })));
    crate(P, -0.5, 0.54, 0.2, 0, true, m); crate(P, -0.15, 0.54, 0.2, 0, true, m);
    // the farmed side: rosy fish in a basket
    P.push(part(new THREE.CylinderGeometry(0.2, 0.16, 0.16, 9), 0xb08a5e, { x: 0.42, y: 0.62, z: 0.2, m, n: 0.2, ns: 9 }));
    for (let i = 0; i < 4; i++) P.push(part(new THREE.ConeGeometry(0.04, 0.2, 5), 0xe0a28c, { x: 0.34 + (i % 2) * 0.14, y: 0.72, z: 0.14 + Math.floor(i / 2) * 0.12, rz: Math.PI / 2, m }));
    // the lantern hangs under the roof by the stall's farmed end, above everyone's heads and away from the stallholder's
    // face (#268: it shone right in it)
    G.push(part(new THREE.SphereGeometry(0.07, 6, 5), 0xffc870, { x: 0.8, y: 0.98, z: 0.42, m, n: 0 }));
    lamp(...new THREE.Vector3(0.8, 0.95, 0.42).applyMatrix4(m).toArray(), 2.0, 5);
  }
  // (#345, the owner: "his feet.. let's fix it") the stall stands on a low stone floor (x -7.75..-5.45, z -1.59..-0.21,
  // 0.092 high). The stallholder stands up on it, not sunk into it, and a little further from its back edge (z -1.36,
  // was -1.53), so both boots stay on it whichever way he turns (they reach 0.14 from his middle): 0.23 from the back
  // edge, and 0.23 clear of the counter in front. Anyone crossing its edge steps up or down onto it (standY).
  const STALL_FLOOR = { x0: -7.75, x1: -5.45, z0: -1.59, z1: -0.21, h: 0.092 };
  const standY = (x, z) => { const d = Math.max(STALL_FLOOR.x0 - x, x - STALL_FLOOR.x1, STALL_FLOOR.z0 - z, z - STALL_FLOOR.z1); return STALL_FLOOR.h * (1 - smooth(clamp((d + 0.1) / 0.14, 0, 1))); };
  const stallholder = villager('stallholder'); stallholder.position.copy(new THREE.Vector3(0.1, 0, -0.4).applyMatrix4(MK)); stallholder.position.y = TOP + standY(stallholder.position.x, stallholder.position.z); scene.add(stallholder);
  // (#322) in stop 4 the stallholder steps out round the stall's left end to take the crate in person. Route, checked
  // against the stall (base x -7.75..-5.45, z -1.59..-0.21; corner posts at x -7.635 / -5.565, z -1.475 / -0.325) and
  // the lamp post behind its left end (-8.6, -1.2): from behind the table (-6.49, -1.36; was -1.53 before #345) along the back to (-7.3, -1.9)
  // (0.48 from the back post), round to (-8.15, -1.75) (0.38 from the post, 0.71 from the lamp), and forward to
  // (-8.05, -0.75) beside the table's end (0.6 from the front post, 0.71 from the lamp). She waits there, 0.92 from where
  // the porter stops (-7.5, 0.1) and the carter stops (-7.7, 0.1), clear of the customers (x -6.15 and beyond).
  const STALL_HOME = stallholder.position.clone(), STALL_RY = stallholder.rotation.y;
  const STALL_OUT = [STALL_HOME, new THREE.Vector3(-7.3, TOP, -1.9), new THREE.Vector3(-8.15, TOP, -1.75), new THREE.Vector3(-8.05, TOP, -0.75)];
  let stallK = 0;

  // ---------- the tide gauge: the Netmender's tally, filled to exactly 64.5% ----------
  // fixed to the quay wall where it meets the water, like a real tide gauge
  const GAUGE = new THREE.Vector3(QX1 + 0.12, -0.35, 1.75);
  {
    const H = 2.2, fill = C.tally.values.healthy / 100, g = new THREE.Group(); g.position.copy(GAUGE); g.scale.setScalar(0.7); scene.add(g);
    const Q = [part(new THREE.BoxGeometry(0.34, H + 0.3, 0.2), WOOD, { y: (H + 0.3) / 2, z: -0.16, n: 0.12 }), part(new THREE.ConeGeometry(0.28, 0.24, 4), 0x9d8ab8, { y: H + 0.42, ry: Math.PI / 4, z: -0.16 })];
    for (let i = 0; i <= 10; i++) Q.push(part(new THREE.BoxGeometry(i % 5 ? 0.14 : 0.24, 0.025, 0.03), 0xf4eedf, { x: 0.26 - (i % 5 ? 0 : 0.05), y: 0.15 + H * i / 10, z: -0.05 }));
    Q.push(part(new THREE.TorusGeometry(0.13, 0.025, 4, 12), 0x8c6b4b, { y: 0.15 + H * fill, rx: Math.PI / 2, z: 0.02 }));
    bake(Q, g);
    const low = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, H * fill, 10), glow(0xf0c66a, 1.0)); low.position.set(0, 0.15 + H * fill / 2, 0.02); g.add(low);
    const high = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, H * (1 - fill), 10), new THREE.MeshLambertMaterial({ color: 0xc99a92, flatShading: true })); high.position.set(0, 0.15 + H * fill + H * (1 - fill) / 2, 0.02); g.add(high);
  }

  // ---------- the lighthouse, out on the breakwater ----------
  // (#345, the owner: it looked too small) A real lighthouse stands many times a person's height, so it towers over the
  // gate: 6.4 tall, about six times the quay's people (1.06) and four times the gate (1.7). The tower is stretched more
  // than it is widened (sw across, sv up), so it stays slender; the gallery, lantern and roof keep their shape (sw).
  // It moved 0.7 further along the breakwater (x 9.0): its base (radius 1.15) keeps 1.1 from the gate's pillars, 0.6 from
  // the officer's walk (x 7.0, with his own 0.27) and the landed catch (x up to 7.0), and stays on the breakwater
  // (x 7.85 to 10.15 of 6 to 11, z -1.75 to 0.55 of -2.2 to 2.2). Boats never come up onto it.
  {
    const x = 9.0, z = -0.6, y = TOP, sw = 1.35, sv = 1.9, Q = [];
    const TT = 0.3 * sw + 2.5 * sv;   // the top of the tower
    const top = (dx, dy, dz) => ({ x: x + dx * sw, y: y + TT + dy * sw, z: z + dz * sw, s: sw });
    Q.push(part(new THREE.CylinderGeometry(0.75, 0.85, 0.3, 10), STONE, { x, y: y + 0.15 * sw, z, s: sw, n: 0.12 }));
    for (let i = 0; i < 5; i++) Q.push(part(new THREE.CylinderGeometry((0.46 - i * 0.04) * sw, (0.5 - i * 0.04) * sw, 0.5 * sv, 10), i % 2 ? 0xe8a7b4 : 0xf4eedf, { x, y: y + 0.3 * sw + (0.25 + i * 0.5) * sv, z, n: 0.06 }));
    Q.push(part(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), 0x4c5a55, top(0, 0.04, 0)));
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; Q.push(part(new THREE.BoxGeometry(0.04, 0.42, 0.04), 0x4c5a55, top(Math.cos(a) * 0.3, 0.29, Math.sin(a) * 0.3))); }
    Q.push(part(new THREE.ConeGeometry(0.42, 0.42, 10), 0x9d8ab8, top(0, 0.7, 0)));
    P.push(...Q);
    G.push(part(new THREE.SphereGeometry(0.2, 10, 8), 0xffe2a8, { ...top(0, 0.28, 0), n: 0 })); lamp(x, y + TT + 0.28 * sw, z, 4.2, 14);
  }

  // ---------- fish farm pens, out on the water behind the harbour ----------
  const PENS = [new THREE.Vector3(1.5, 0, -9), new THREE.Vector3(5.5, 0, -12)];
  PENS.forEach((c) => {
    P.push(part(new THREE.TorusGeometry(1.4, 0.09, 6, 22), 0x4c5a55, { x: c.x, y: 0.05, z: c.z, rx: Math.PI / 2 }));
    P.push(part(new THREE.TorusGeometry(1.4, 0.05, 6, 22), 0xc46f63, { x: c.x, y: 0.42, z: c.z, rx: Math.PI / 2 }));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 4), 0x4c5a55, { x: c.x + Math.cos(a) * 1.4, y: 0.22, z: c.z + Math.sin(a) * 1.4 })); }
    P.push(part(new THREE.CylinderGeometry(1.36, 1.36, 0.02, 22), 0x2f5e63, { x: c.x, y: 0.02, z: c.z }));
  });

  // ---------- seaweed, a crab and a starfish on the seabed ----------
  const weeds = [];
  [[-1.3, -0.8], [-0.9, 0.9], [0.6, -1.2], [3.6, 1.1], [4.4, -0.6], [5.3, 0.6], [2.4, -1.6]].forEach(([x, z], k) => {
    const wg = new THREE.Group(); wg.position.set(x, -3.0, z); scene.add(wg); const Q = [];
    for (let b = 0; b < 3; b++) { const h = 0.9 + ((k + b) % 3) * 0.35, off = (b - 1) * 0.12; Q.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(off, 0, 0), new THREE.Vector3(off + 0.12, h * 0.4, 0.05), new THREE.Vector3(off - 0.08, h * 0.75, -0.04), new THREE.Vector3(off + 0.06, h, 0)]), 8, 0.045, 4), [0x5d8f4f, 0x6fa05a, 0x7fae5e][(k + b) % 3], { n: 0.12 })); }
    bake(Q, wg); wg.userData.p = k * 1.3; weeds.push(wg);
  });
  P.push(part(new THREE.SphereGeometry(0.14, 7, 5), 0xd9785e, { x: 4.9, y: -2.92, z: 1.3, sy: 0.55 }));
  for (let k = 0; k < 5; k++) P.push(part(new THREE.ConeGeometry(0.05, 0.2, 3), 0xe8a07a, { x: -0.4 + Math.cos(k * 1.2566) * 0.09, y: -2.97, z: 1.5 + Math.sin(k * 1.2566) * 0.09, rx: Math.PI / 2, rz: -k * 1.2566 + Math.PI / 2 }));


  // ---------- the Harbour's green behind the quay: the net loft, a cottage, the boathouse, trees ----------
  const LX1 = -5, LZ0 = -2.2, LZ1 = -16, GREENS = [0x8fbb6c, 0x84b363, 0x9cc477, 0x7fae5e, 0x95c06f];
  P.push(part(new THREE.BoxGeometry(LX1 - QX0, TOP + 7.1, LZ0 - LZ1), (x, y, z) => y > TOP - 0.05 ? GREENS[Math.floor(((Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.1 - x * 0.4)) * 0.25 + 0.5) * GREENS.length) % GREENS.length] : (y > TOP - 0.6 ? 0xd8c39a : STONE), { x: (QX0 + LX1) / 2, y: (TOP - 7.1) / 2, z: (LZ0 + LZ1) / 2, n: 0.12, ns: 1.2 }));
  for (let i = 0; i < 26; i++) P.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.024, 7), 0xcfc6b2, { x: -17.6 + i * 0.47, y: TOP + 0.008, z: -3.15 + Math.sin(i * 0.9) * 0.08, n: 0.1 }));
  // the duck pond behind the boathouse and the child with a kite (#342), placed here so the grass keeps out of the water
  const POND = new THREE.Vector3(-16.0, TOP, -7.6), POND_R = 1.0, KID = new THREE.Vector3(-12.7, TOP, -8.7);
  const onGreenClear = (x, z) => !(Math.hypot(x - POND.x, z - POND.z) < POND_R + 0.2 || Math.hypot(x - KID.x, z - KID.z) < 0.3 || Math.abs(z + 3.15) < 0.4 || (Math.abs(x + 8.2) < 1.3 && z > -6 && z < -3.4) || (Math.abs(x + 13) < 1.3 && z > -6 && z < -3.9) || (Math.abs(x + 16.8) < 1.6 && z > -6 && z < -3.3)
    || (x > -15.7 && x < -14.4 && z > -5.4 && z < -3.85) || (x > -9.8 && x < -9.0 && z > -5.3 && z < -3.85));   // the fishing gear against the boathouse and the net loft
  for (let i = 0; i < 220; i++) { const x = R(QX0 + 0.4, LX1 - 0.4), z = R(LZ1 + 0.4, LZ0 - 0.3); if (!onGreenClear(x, z)) continue; P.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55][i % 3], { x, y: TOP + 0.08, z })); if (i % 8 === 0) P.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6][i % 3], { x: x + 0.1, y: TOP + 0.12, z })); }
  const gable = (w, h) => { const t = new THREE.Shape(); t.moveTo(-w, 0); t.lineTo(w, 0); t.lineTo(0, h); t.lineTo(-w, 0); return t; };
  const chimneys = [];
  { // the net loft, with nets drying beside it
    const m = new THREE.Matrix4().scale(new THREE.Vector3(1.15, 1.15, 1.15)).setPosition(-8.2, TOP, -4.6);
    P.push(part(new THREE.BoxGeometry(1.5, 0.14, 1.3), 0x9a8a7a, { y: 0.07, m }), part(new THREE.BoxGeometry(1.4, 1.7, 1.2), CREAM, { y: 0.92, m, n: 0.06 }));
    [-0.68, 0.68].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.07, 1.7, 0.07), 0x7a6048, { x: dx, y: 0.92, z: 0.61, m })));
    P.push(part(new THREE.BoxGeometry(1.42, 0.07, 0.07), 0x7a6048, { y: 0.95, z: 0.61, m }), part(new THREE.BoxGeometry(0.34, 0.6, 0.04), DARKWOOD, { y: 0.32, z: 0.62, m }), part(new THREE.BoxGeometry(0.38, 0.42, 0.04), 0x6b5240, { y: 1.35, z: 0.62, m }));
    const rg = new THREE.ExtrudeGeometry(gable(0.9, 0.85), { depth: 1.5, bevelEnabled: false }); rg.translate(0, 0, -0.75); P.push(part(rg, 0x9d8ab8, { y: 1.77, m, n: 0.14, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.2, 0.5, 0.2), 0x9a8a7a, { x: -0.4, y: 2.25, z: -0.25, m })); chimneys.push(new THREE.Vector3(-0.4, 2.55, -0.25).applyMatrix4(m));
    G.push(part(new THREE.BoxGeometry(0.22, 0.22, 0.04), 0xffe2a8, { x: 0.4, y: 0.6, z: 0.625, m, n: 0 }));
    [[1.05, 0.25], [1.05, -0.55]].forEach(([dx, dz]) => P.push(part(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 5), WOOD, { x: dx, y: 0.65, z: dz, m })));
    P.push(part(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 4), ROPE, { x: 1.05, y: 1.25, z: -0.15, rx: Math.PI / 2, m }));
  }
  { // a cottage
    const m = new THREE.Matrix4().makeRotationY(0.08).setPosition(-13, TOP, -5.0);
    P.push(part(new THREE.BoxGeometry(1.7, 1.1, 1.25), CREAM, { y: 0.55, m, n: 0.06 }), part(new THREE.BoxGeometry(1.76, 0.14, 1.31), 0x9a8a7a, { y: 0.07, m }), part(new THREE.BoxGeometry(0.3, 0.55, 0.04), DARKWOOD, { y: 0.3, z: 0.64, m }));
    const rg = new THREE.ExtrudeGeometry(gable(1.05, 0.88), { depth: 1.55, bevelEnabled: false }); rg.translate(0, 0, -0.775); P.push(part(rg, 0xe8a7b4, { y: 1.1, m, n: 0.14, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.22, 0.65, 0.22), 0x9a8a7a, { x: 0.5, y: 1.55, z: -0.3, m })); chimneys.push(new THREE.Vector3(0.5, 1.95, -0.3).applyMatrix4(m));
    [-0.6, 0.6].forEach((dx) => G.push(part(new THREE.BoxGeometry(0.24, 0.22, 0.04), 0xffe2a8, { x: dx, y: 0.7, z: 0.645, m, n: 0 })));
  }
  { // the boathouse
    const m = new THREE.Matrix4().makeRotationY(0.05).setPosition(-16.8, TOP, -4.6);
    P.push(part(new THREE.BoxGeometry(2.2, 1.3, 1.6), 0xd9cdb5, { y: 0.65, m, n: 0.06 }), part(new THREE.BoxGeometry(0.9, 0.95, 0.05), DARKWOOD, { y: 0.48, z: 0.81, m }));
    const rg = new THREE.ExtrudeGeometry(gable(1.3, 0.75), { depth: 1.8, bevelEnabled: false }); rg.translate(0, 0, -0.9); P.push(part(rg, 0x7fb3ad, { y: 1.3, m, n: 0.12, ns: 3 }));
  }
  // ---------- fishing gear against the houses (owner's request, #272) ----------
  // Against the boathouse's right-hand wall (x -15.7): two oars leaning, two lobster pots stacked and one beside, and a
  // coil of rope. Against the net loft's left-hand wall (x -9.0): a fishing rod and a landing net leaning, a string of
  // floats hung from two pegs, and a lobster pot. Everything stands on the grass between z -3.9 and -5.3, so it keeps
  // clear of the walker's route along the stepping stones (z -3.35), the lamp posts (z -2.75) and the cottage (x -13.85
  // to -12.15). Leaning things touch the wall at the top and the ground at the foot, so nothing floats.
  {
    const UP = new THREE.Vector3(0, 1, 0);
    const placeAlong = (geo, A, B, k) => { const d = B.clone().sub(A); geo.applyMatrix4(new THREE.Matrix4().compose(A.clone().addScaledVector(d, k), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1))); return geo; };
    const stick = (A, B, r, col, n = 0.08) => P.push(part(placeAlong(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 5), A, B, 0.5), col, { n }));
    const V = (x, y, z) => new THREE.Vector3(x, TOP + y, z);
    // an oar: the blade at the top, against the wall
    const oar = (A, B) => { stick(A, B, 0.025, 0xb08a5e); P.push(part(placeAlong(new THREE.BoxGeometry(0.13, 0.38, 0.025), A, B, 0.86), 0xc9a774, { n: 0.06 })); };
    oar(V(-15.15, 0, -4.15), V(-15.64, 1.2, -4.2));
    oar(V(-15.22, 0, -4.48), V(-15.65, 1.12, -4.44));
    // a lobster pot: a wooden base with a netted dome and three hoops; `ry` turns it
    const pot = (x, y, z, ry = 0) => {
      const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, TOP + y, z);
      P.push(part(new THREE.BoxGeometry(0.42, 0.05, 0.3), 0x8c6b4b, { y: 0.025, m }));
      P.push(part(new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xd9c69c, { y: 0.05, sx: 1.35, sy: 1.0, m, n: 0.18, ns: 9 }));
      [-0.13, 0, 0.13].forEach((dx) => P.push(part(new THREE.TorusGeometry(0.145 * Math.sqrt(1 - (dx / 0.2) ** 2), 0.012, 3, 8, Math.PI), 0x7a5d42, { x: dx, y: 0.05, ry: Math.PI / 2, m })));
    };
    pot(-15.36, 0, -5.0, Math.PI / 2 + 0.05); pot(-15.38, 0.2, -5.02, Math.PI / 2 - 0.1); pot(-14.92, 0, -5.08, 0.4);
    [0, 0.09].forEach((y) => P.push(part(new THREE.TorusGeometry(0.2, 0.045, 5, 14), ROPE, { x: -14.75, y: TOP + 0.04 + y, z: -4.4, rx: Math.PI / 2, n: 0.2, ns: 8 })));
    // a fishing rod, with its reel near the foot
    const rA = V(-9.55, 0, -4.05), rB = V(-9.08, 1.75, -4.2);
    stick(rA, rB, 0.012, 0x5e4634);
    P.push(part(placeAlong(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8).rotateZ(Math.PI / 2), rA, rB, 0.15), 0x6d84a8, { n: 0.05 }));
    // a landing net: a pole, a hoop flat to the wall, and the net hanging from it
    // (kept low, under the string of floats)
    stick(V(-9.5, 0, -4.5), V(-9.07, 0.62, -4.52), 0.018, 0x8c6b4b);
    P.push(part(new THREE.TorusGeometry(0.16, 0.014, 4, 14), 0x5e4634, { x: -9.05, y: TOP + 0.78, z: -4.52, ry: Math.PI / 2 }));
    P.push(part(new THREE.ConeGeometry(0.15, 0.3, 8, 1, true), 0xe6dcc0, { x: -9.09, y: TOP + 0.63, z: -4.52, rx: Math.PI, sx: 0.45, n: 0.2, ns: 10 }));
    // a string of floats hung along the wall from two pegs
    [-4.0, -5.05].forEach((z) => P.push(part(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 4), DARKWOOD, { x: -9.04, y: TOP + 1.3, z, rz: Math.PI / 2 })));
    for (let i = 0; i <= 10; i++) { const k = i / 10, z = lerp(-4.0, -5.05, k), y = TOP + 1.3 - Math.sin(k * Math.PI) * 0.18; if (i < 10) { const k2 = (i + 1) / 10; stick(new THREE.Vector3(-9.06, y, z), new THREE.Vector3(-9.06, TOP + 1.3 - Math.sin(k2 * Math.PI) * 0.18, lerp(-4.0, -5.05, k2)), 0.007, ROPE, 0); } if (i % 2 && i < 10) P.push(part(new THREE.SphereGeometry(0.055, 6, 5), i % 4 === 1 ? 0xe08a5a : 0xf0d27a, { x: -9.1, y: y - 0.06, z })); }
    pot(-9.42, 0, -4.98, Math.PI / 2 - 0.15);
  }

  [[-10.6, -7.5, 0], [-6.4, -8.2, 1], [-14.6, -9.2, 2], [-18, -8, 1], [-11.5, -12, 2], [-7, -13, 0], [-16, -13.5, 1]].forEach(([x, z, k], i) => {
    const hh = 0.55 + (i % 3) * 0.12, c = [[0xe8a7b4, 0xf0c2c0], [0xb7a3d6, 0xd2c4ea], [0x9cc479, 0xb6d68f]][k];
    P.push(part(new THREE.CylinderGeometry(0.06, 0.09, hh, 5), 0x6e5745, { x, y: TOP + hh / 2, z }), part(new THREE.IcosahedronGeometry(0.5, 0), c[0], { x, y: TOP + hh + 0.3, z, n: 0.12 }), part(new THREE.IcosahedronGeometry(0.34, 0), c[1], { x: x + 0.28, y: TOP + hh + 0.12, z: z + 0.1, n: 0.12 }));
  });
  // ---------- the duck pond, as in town (#342): behind the boathouse, ringed with stones, with reeds and lily pads ----------
  // In town it lies behind the boathouse and the market; here it lies behind the boathouse, in the open green the owner
  // saw from the land. Water 1.0 across the middle, stones round it to 1.17. It keeps 0.4 or more from the trees at
  // (-18, -8) and (-14.6, -9.2) and 1.0 from the boathouse's back wall, so a walker can go all the way round it.
  P.push(part(new THREE.CylinderGeometry(POND_R, POND_R, 0.03, 20), 0x7fbfc0, { x: POND.x, y: TOP + 0.005, z: POND.z, n: 0.04 }));
  P.push(part(new THREE.CylinderGeometry(POND_R * 0.62, POND_R * 0.62, 0.031, 16), 0x72b3b6, { x: POND.x + 0.1, y: TOP + 0.006, z: POND.z - 0.05, n: 0.03 }));
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + 0.1; P.push(part(new THREE.DodecahedronGeometry(0.1 + (i % 3) * 0.025, 0), [0xb9b2a2, 0xa9a294, 0xc4bdad][i % 3], { x: POND.x + Math.cos(a) * (POND_R + 0.07), y: TOP + 0.03, z: POND.z + Math.sin(a) * (POND_R + 0.07), ry: a * 3, n: 0.1 })); }
  [[0.62, 0.55], [-0.72, 0.3], [-0.2, -0.82]].forEach(([dx, dz]) => [0, 0.07, -0.06, 0.04].forEach((o, j) => P.push(part(new THREE.CylinderGeometry(0.014, 0.016, 0.42 + j * 0.07, 3), j % 2 ? 0x7fae5e : 0x6e9e55, { x: POND.x + dx + o, y: TOP + 0.21 + j * 0.035, z: POND.z + dz + o * 0.6, rz: o * 0.8 }))));
  [[-0.45, -0.35, 0.13], [0.35, -0.5, 0.1], [-0.15, 0.62, 0.11]].forEach(([dx, dz, r]) => P.push(part(new THREE.CylinderGeometry(r, r, 0.012, 7), 0x6fa05a, { x: POND.x + dx, y: TOP + 0.048, z: POND.z + dz, n: 0.08 })));   // lily pads float on the moving surface (#343)
  // a mother duck and three ducklings paddling slowly round the middle of the pond (radius 0.5: even the mother's beak
  // stays 0.4 inside the stones)
  const ducks = [1, 0.55, 0.5, 0.5].map((sz, i) => {
    const g = new THREE.Group(); g.scale.setScalar(1.75 * sz); scene.add(g);
    bake([part(new THREE.CapsuleGeometry(0.07, 0.1, 3, 6), i ? 0xf3dc8a : 0xf4eedf, { y: 0.05, rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.055, 6, 5), i ? 0xf3dc8a : 0x5d8a6e, { x: 0.1, y: 0.12 }),
      part(new THREE.ConeGeometry(0.022, 0.06, 4), 0xe39a4a, { x: 0.16, y: 0.115, rz: -Math.PI / 2 }), part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.13, y: 0.135, z: 0.04, n: 0 }), part(new THREE.SphereGeometry(0.012, 4, 3), 0x24372f, { x: 0.13, y: 0.135, z: -0.04, n: 0 })], g);
    return { g, lag: i * 0.42 };
  });

  // ---------- the pond comes alive, gently (#343) ----------
  // A surface that moves in soft, slow ripples (as on the hill's ponds, #289), a few glints drifting slowly across it,
  // small rings spreading behind the ducks as they paddle, and now and then (by day) a dragonfly that drops in, hovers
  // by the reeds and drifts off again. Everything is slow; with reduced motion slower still, and the dragonfly's wings rest.
  const pondSurf = (() => {
    // more points inside the circle, so the ripple can move across it (rings of vertices from the middle outwards)
    const ring = []; for (let r = 1; r <= 6; r++) for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; ring.push([Math.cos(a) * (POND_R - 0.02) * r / 6, Math.sin(a) * (POND_R - 0.02) * r / 6]); }
    const pts = [[0, 0], ...ring], idx = [];
    for (let k = 0; k < 28; k++) idx.push(0, 1 + (k + 1) % 28, 1 + k);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 28; k++) { const a = 1 + r * 28 + k, b = 1 + r * 28 + (k + 1) % 28, c = a + 28, d = b + 28; idx.push(a, b, d, a, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flatMap(([x, z]) => [x, 0, z])), 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x8fcaca, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false }));
    m.position.set(POND.x, TOP + 0.03, POND.z); m.renderOrder = 1; scene.add(m);
    return { m, base: geo.attributes.position.array.slice() };
  })();
  const pondGlint = points(8, 0xf2fbf8, 0.035, { opacity: 0.7 }); scene.add(pondGlint.p);
  const pondGlintSeed = Array.from({ length: 8 }, (_, i) => [(i / 8) * Math.PI * 2 + R(-0.3, 0.3), R(0.25, 0.8), R(0, 6.28)]);
  // rings spreading behind the ducks (a few at a time, each fading as it grows)
  const wakeMat = new THREE.MeshLambertMaterial({ color: 0xeaf6f4, transparent: true, opacity: 0, depthWrite: false });
  const wakes = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 24).rotateX(-Math.PI / 2), wakeMat.clone()); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: -1 }; });
  let wakeNext = 0.5, wakeWho = 0;
  // the dragonfly: a slender sea-green body and four pale wings
  const fly = new THREE.Group(); fly.visible = false; scene.add(fly);
  bake([part(new THREE.CapsuleGeometry(0.012, 0.14, 2, 5), 0x2c8a8a, { rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.02, 5, 4), 0x24372f, { x: 0.09 })], fly);
  const wingMat = new THREE.MeshLambertMaterial({ color: 0xe6f2f0, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const wings = [[0.03, 1], [0.03, -1], [-0.01, 1], [-0.01, -1]].map(([x, sd]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.11).rotateX(-Math.PI / 2).translate(0, 0, sd * 0.06), wingMat); w.position.x = x; fly.add(w); return { w, sd }; });
  // where it hovers: just in from each clump of reeds and over the middle, well above the ducks (their heads are 0.25 up)
  const FLY_AT = [[0.38, 0.32, 0.6], [-0.48, 0.14, 0.56], [-0.1, -0.52, 0.62], [0.05, 0.02, 0.5]].map(([dx, dz, dy]) => new THREE.Vector3(POND.x + dx, TOP + dy, POND.z + dz));
  const flyS = { t: -1, next: 6, legs: [], k: 0 };

  // ---------- a child flying a kite on the green, as in town (#342) ----------
  // She stands in the open green between the pond and the tree at (-10.6, -7.5), looking up at her kite, which flies
  // high over the back of the green (well above the trees, never over anyone's path).
  const kid = makePerson(LOOKS.kite, PH).g;
  kid.position.copy(KID); kid.rotation.y = Math.PI + 0.35;
  const kite = new THREE.Group();
  { const k = new THREE.Shape(); k.moveTo(0, 0.32); k.lineTo(0.2, 0); k.lineTo(0, -0.42); k.lineTo(-0.2, 0); k.lineTo(0, 0.32);
    bake([part(new THREE.ShapeGeometry(k), 0xc46f63, { n: 0.06 }), ...[0, 1, 2].map((j) => part(new THREE.BoxGeometry(0.08, 0.04, 0.02), [0xf5d36b, 0x9cc4b8, 0xe8a7b4][j], { y: -0.55 - j * 0.16 }))], kite, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), receive: false }); }
  kite.scale.setScalar(1.5);
  const KITE_AT = new THREE.Vector3(KID.x - 1.2, TOP + 4.2, KID.z - 3.6), KITE_HAND = new THREE.Vector3(0.24, 1.2, 0.26);
  // (#454) the kite's swoop as you pass (its lowest tail stays 1.1 above the grass, and 1.7 or more from every tree's crown),
  // and the ducks paddling round to you
  const kiteDip = { t: -1, armed: true }, duck = { ang: 0, near: 0, k: 0 };
  // (#457) when she says it will, her kite really does go higher: it swoops down behind her, where you can see it past
  // her shoulder, then soars up high and stays up while you're talking, and drifts back down once you've said goodbye.
  // (Down no lower than the swoop as you pass, so its tail stays 1.1 above the grass and clear of the crowns; up is open sky.)
  const kiteClimb = { t: -1, back: -1 };
  // (#464) at night she has gone home with her kite (the owner's pick A): like everyone else, she goes and comes back only
  // while you can't see her or her kite, and never while you're talking to her
  let kidOut = true;
  const _kf = new THREE.Frustum(), _km = new THREE.Matrix4();
  const kidSeen = () => { _km.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _kf.setFromProjectionMatrix(_km); return _kf.containsPoint(KID) || _kf.containsPoint(kite.position); };
  function setKidOut(on) { kidOut = on; kid.visible = kite.visible = kiteString.visible = on; walk.rebuild(); }
  const kiteString = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x6b5a4a, transparent: true, opacity: 0.75 }));
  kiteString.frustumCulled = false;
  // they belong to the walking-about world (the lesson's look stays as agreed), so they fade away with it as the lesson
  // begins: their own copies of their materials follow the world's fade
  const kidMats = [];
  [kid, kite].forEach((g) => g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); kidMats.push(o.material); } }));

  lampPost(-6.0, -2.75); lampPost(-11.0, -2.75); lampPost(-15.5, -2.75);

  // ---------- nets for the Netmender to mend, and a rack of nets drying ----------
  const NET_SPOT = new THREE.Vector3(-10.0, TOP, 0.45);
  [[-10.7, -0.55], [-9.3, -0.55]].forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 5), WOOD, { x, y: TOP + 0.65, z })));
  P.push(part(new THREE.BoxGeometry(1.5, 0.05, 0.05), WOOD, { x: -10.0, y: TOP + 1.25, z: -0.55 }));
  for (let i = 0; i < 6; i++) P.push(part(new THREE.SphereGeometry(0.05, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: -10.6 + i * 0.24, y: TOP + 0.42, z: -0.53 }));
  for (let i = 0; i < 7; i++) P.push(part(new THREE.SphereGeometry(0.055, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: -10.65 + i * 0.22, y: TOP + 0.05, z: NET_SPOT.z + 0.42 }));
  P.push(part(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), PLANK, { x: -9.1, y: TOP + 0.36, z: 0.05 }));
  [0, 2.1, 4.2].forEach((a) => P.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 4), WOOD, { x: -9.1 + Math.cos(a) * 0.1, y: TOP + 0.18, z: 0.05 + Math.sin(a) * 0.1 })));
  [0, 0.1].forEach((y) => P.push(part(new THREE.TorusGeometry(0.22, 0.05, 5, 14), ROPE, { x: -11.2, y: TOP + 0.04 + y, z: 0.6, rx: Math.PI / 2, n: 0.2, ns: 8 })));

  // ---------- tall sailing ships out on the horizon ----------
  const sailShips = [];
  function tallShip(x, z, sc, sp, k, parent = scene) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc); g.rotation.y = sp > 0 ? 0 : Math.PI; parent.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-1.8, 0); sh.lineTo(1.6, 0); sh.lineTo(2.2, 0.6); sh.lineTo(-2.0, 0.6); sh.lineTo(-1.8, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); hg.translate(0, -0.25, -0.4);
    const Q = [part(hg, [0x6b4a3a, 0x5d7f86, 0x7a5d42][k], { n: 0.08 }), part(new THREE.BoxGeometry(3.6, 0.05, 0.82), [0xe8a7b4, 0xf5d36b, 0xefe7d8][k], { y: 0.12 })];
    [-0.9, 0.6].forEach((mx, j) => { const mh = j ? 3.2 : 2.6; Q.push(part(new THREE.CylinderGeometry(0.05, 0.06, mh, 5), DARKWOOD, { x: mx, y: 0.35 + mh / 2 }));
      [0.45, 0.72].forEach((f, q) => Q.push(part(new THREE.BoxGeometry(0.06, mh * 0.28, 1.2 - q * 0.25), 0xf6efe0, { x: mx + 0.05, y: 0.35 + mh * f, n: 0.04 })));
      Q.push(part(new THREE.ConeGeometry(0.12, 0.3, 3), 0xc46f63, { x: mx, y: 0.45 + mh, rz: -Math.PI / 2, sz: 0.2 })); });
    bake(Q, g); g.userData = { sp, x0: x }; sailShips.push(g);
    // a lantern at the stern, glowing at night
    bake([part(new THREE.SphereGeometry(0.11, 6, 5), 0xffd890, { x: -1.75, y: 0.95, n: 0 })], g, { mat: glow(0xffd890, 2.2), cast: false, receive: false });
    return g;
  }
  [[-30, -50, 0.9, 0.18], [8, -60, 1.1, -0.12], [32, -46, 0.8, 0.15]].forEach(([x, z, sc, sp], k) => tallShip(x, z, sc, sp, k));
  bake(P, scene);
  bake(G, scene, { mat: glow(0xffd890, 2.2), cast: false, receive: false });

  // ---------- the water: a see-through block with a moving surface, and the open sea beyond ----------
  const wm = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, transparent: true, opacity: 0.42, depthWrite: false });
  const block = new THREE.Mesh(new THREE.BoxGeometry(BX0 - QX1, 3.0, 4.4), wm); block.position.set((QX1 + BX0) / 2, -1.5, 0); scene.add(block);
  const surfMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, transparent: true, opacity: 0.55, flatShading: true });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(BX0 - QX1, 4.4, 24, 10).rotateX(-Math.PI / 2), surfMat); surf.position.x = (QX1 + BX0) / 2; scene.add(surf);
  const sp = surf.geometry.attributes.position, sBase = Float32Array.from(sp.array);
  const seaMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(160, 60).rotateX(-Math.PI / 2), seaMat); sea.position.set(0, -0.06, -32.2); scene.add(sea);
  // (#455) the weather of the day, while walking about: a breezy day's waves are a little livelier, a still day's glassy
  let waveK = 1, windK = 1, sunBase = 2.2;
  const waveAt = (x, z, t) => Math.sin(t * 1.3 + x * 1.4 + z) * 0.04 * waveK;

  // ---------- boats, a big ship, mooring rope and anchor chain ----------
  const boats = [];
  // (#345) people in boats stand on the deck's planks (top 0.155), not sunk into them (they stood at 0.14)
  const boat = (x, z, rot, hull) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-0.6, 0.12); sh.lineTo(0.55, 0.12); sh.lineTo(0.78, 0.32); sh.lineTo(-0.66, 0.32); sh.lineTo(-0.6, 0.12);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }); hg.translate(0, -0.2, -0.23);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0.5, 0); sail.lineTo(0, 0.75); sail.lineTo(0, 0);
    bake([part(hg, hull, { n: 0.1 }), part(new THREE.BoxGeometry(1.16, 0.04, 0.38), PLANK, { y: 0.135 }), part(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 5), WOOD, { y: 0.6, x: -0.05 })], g);
    bake([part(new THREE.ShapeGeometry(sail), 0xf4eedf, { x: -0.03, y: 0.2, n: 0.05 })], g, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), receive: false });
    g.userData.p = boats.length * 1.7; boats.push(g); return g;
  };
  const boatA = boat(0.4, 0.4, 0.15, 0xe8a7b4); boat(3.0, -0.6, -0.2, 0x7fb3ad);
  bake([part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.25, 0.2, 0.45), new THREE.Vector3(-1.2, 0.0, 0.0), new THREE.Vector3(QX1 - 0.4, TOP + 0.3, -0.4)), 12, 0.022, 4), ROPE)], scene);
  { const Q = []; for (let k = 0; k < 16; k++) { const t = k / 15; Q.push(part(new THREE.TorusGeometry(0.05, 0.015, 3, 6), 0x5b6461, { x: 3.5 + t * 0.5, y: 0.05 - t * 3.0, z: -0.5 + t * 0.4, ry: k % 2 ? Math.PI / 2 : 0 })); }
    Q.push(part(new THREE.BoxGeometry(0.06, 0.4, 0.06), 0x5b6461, { x: 4.0, y: -2.75, z: -0.1 }), part(new THREE.TorusGeometry(0.2, 0.04, 4, 10, Math.PI), 0x5b6461, { x: 4.0, y: -2.95, z: -0.1, rz: Math.PI }));
    bake(Q, scene); }
  // (#344, the owner: "slightly bigger") 1.4 times its old size (1.25 → 1.75). Its sides stay 2.6 from the visiting boat
  // waiting at (7.9, -18), 7 from the fish-farm pens and over 20 from the tall ships, all the way along its drift (x -2 to 6)
  const SHIP_S = 1.75, ship = new THREE.Group(); ship.position.set(2, 0, -22); ship.rotation.y = 0.1; ship.scale.setScalar(SHIP_S); scene.add(ship);
  {
    const sh = new THREE.Shape(); sh.moveTo(-2.1, 0); sh.lineTo(1.8, 0); sh.lineTo(2.4, 0.75); sh.lineTo(-2.2, 0.75); sh.lineTo(-2.1, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }); hg.translate(0, -0.35, -0.55);
    const S = [part(hg, 0x5d7f86, { n: 0.06 }), part(new THREE.BoxGeometry(4.3, 0.06, 1.12), 0xc46f63, { y: -0.12, x: 0.05 })];
    const cols = [0xe8a7b4, 0x9d8ab8, 0xf5d36b, 0x7fb3ad, 0xefe7d8];
    let k = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < (i % 2 ? 2 : 1); l++) S.push(part(new THREE.BoxGeometry(0.6, 0.3, 0.46), cols[(k++ * 7) % 5], { x: -1.0 + i * 0.62, y: 0.55 + l * 0.31, z: -0.24 + j * 0.48, n: 0.05 }));
    S.push(part(new THREE.BoxGeometry(0.55, 0.8, 0.9), CREAM, { x: -1.85, y: 0.8 }), part(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 8), 0x7f6c9e, { x: -1.85, y: 1.4 }));
    bake(S, ship);
    bake([part(new THREE.BoxGeometry(0.02, 0.12, 0.7), 0xffe2a8, { x: -1.57, y: 0.95, n: 0 })], ship, { mat: glow(0xffd890, 2.2), cast: false, receive: false });
  }
  // a soft haze from the ship's funnel (stop 6)
  const smoke = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshLambertMaterial({ color: 0xe9e6dc, transparent: true, opacity: 0.5, flatShading: true, depthWrite: false })); scene.add(m); smoke.push({ m, t: i / 6 }); }

  const chimneySmoke = [];
  chimneys.forEach((c) => { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0.55, flatShading: true, depthWrite: false })); scene.add(m); chimneySmoke.push({ m, base: c, t: i / 5 }); } });

  // ---------- gulls wheeling over the water ----------
  const gulls = [];
  for (let k = 0; k < 3; k++) { const g = new THREE.Group(); bake([part(new THREE.CapsuleGeometry(0.05, 0.12, 2, 5), 0xf6f6f2, { rz: Math.PI / 2 }), part(new THREE.BoxGeometry(0.1, 0.015, 0.36), 0xe8ebe6, { x: -0.02 })], g); scene.add(g); gulls.push(g); }

  // ---------- the shoal: round fish with tails, in a few colours ----------
  const fishGeo = (() => {
    const body = new THREE.SphereGeometry(0.16, 8, 6); body.scale(1.75, 0.95, 0.55);
    const tail = new THREE.ConeGeometry(0.13, 0.22, 4); tail.rotateZ(-Math.PI / 2); tail.scale(1, 1, 0.3); tail.translate(-0.36, 0, 0);
    const fin = new THREE.ConeGeometry(0.06, 0.12, 3); fin.scale(1.4, 1, 0.3); fin.translate(0, 0.17, 0);
    const strip = (g) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
    const m = mergeGeometries([strip(body), strip(tail), strip(fin)]); m.computeVertexNormals(); return m;
  })();
  const N = 48, fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N); scene.add(fish);
  const FC = [0xc9d8de, 0xa8c6cf, 0xe8c27a, 0x9fb8c4, 0xd9a07a, 0xb7c9b0];
  // little ones and big ones
  const F = []; for (let i = 0; i < N; i++) { F.push({ r: 0.6 + R(0, 2.3), y: -0.9 - R(0, 1.6), z: -1.4 + R(0, 2.8), p: R(0, 6.28), s: 0.22 + R(0, 0.16), k: R(0, 1), sz: [0.55, 0.75, 1.0, 1.25, 1.5][i % 5] * (0.9 + R(0, 0.2)) }); fish.setColorAt(i, new THREE.Color(FC[i % FC.length])); }
  fish.instanceColor.needsUpdate = true;
  const penFish = [0, 1].map(() => { const m = new THREE.Mesh(fishGeo, new THREE.MeshLambertMaterial({ color: 0xe0a28c, flatShading: true })); m.scale.setScalar(0.7); m.visible = false; scene.add(m); return m; });
  let shoalTarget = 1, shoalNow = 1;
  const dObj = new THREE.Object3D(), SX = 2.0;

  // ---------- the crate that keeps its record, and the crate without one ----------
  const tagMat = new THREE.MeshLambertMaterial({ color: 0xfbf3dc, flatShading: true, emissive: 0x3a2e14 });
  const followCrate = new THREE.Group(); scene.add(followCrate);
  bake([part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { y: 0.1, n: 0.14 }), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: -0.09 + i * 0.09, y: 0.22, rz: Math.PI / 2 })), part(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 3), ROPE, { x: 0.17, y: 0.16, z: 0.1, rz: 0.4 })], followCrate);
  const tagCard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.01), tagMat); tagCard.position.set(0.22, 0.08, 0.14); tagCard.rotation.z = 0.2; followCrate.add(tagCard);
  const CART_HOME = new THREE.Vector3(-12.2, TOP, 1.0);
  const cart = new THREE.Group(); cart.position.copy(CART_HOME); scene.add(cart);
  bake([part(new THREE.BoxGeometry(0.8, 0.12, 0.5), PLANK, { y: 0.32 }), part(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10), DARKWOOD, { x: 0.15, y: 0.16, z: 0.28, rx: Math.PI / 2 }), part(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10), DARKWOOD, { x: 0.15, y: 0.16, z: -0.28, rx: Math.PI / 2 }), part(new THREE.BoxGeometry(0.05, 0.05, 0.6), WOOD, { x: 0.6, y: 0.38, rz: 0.3 })], cart);
  // ---------- people at work: a fisher hands the crate up, a porter carries it to the stall, a carter wheels it away ----------
  const person = (look, x, z, ry = 0) => { const v = villager(look); v.position.set(x, TOP, z); v.rotation.y = ry; scene.add(v); return v; };
  const PORTER_HOME = new THREE.Vector3(-2.6, TOP, 1.6), CARTER_HOME = new THREE.Vector3(-12.9, TOP, 1.85);
  const porter = person('porter', PORTER_HOME.x, PORTER_HOME.z, Math.PI / 2);
  const carter = person('carter', CARTER_HOME.x, CARTER_HOME.z, Math.PI / 2);
  const fisher = villager('boatman', PH * 0.75); fisher.position.set(0.3, 0.155, 0.05); fisher.rotation.y = -Math.PI / 2; boatA.add(fisher);
  const fisherB = villager('boatwoman', PH * 0.75); fisherB.position.set(0.25, 0.155, 0); boats[1].add(fisherB);
  const TABLE_SPOT = new THREE.Vector3(-0.78, 0.66, 0.2).applyMatrix4(MK);
  const TO_STALL = [PORTER_HOME, new THREE.Vector3(-5.6, TOP, 1.7), new THREE.Vector3(-7.5, TOP, 0.1)];
  const TO_CART = [CARTER_HOME, new THREE.Vector3(-8.1, TOP, 1.85), new THREE.Vector3(-7.7, TOP, 0.1)];   // clear of the crates by z 1.43 (#267)
  const along = (pts, k) => { const segs = pts.length - 1, f = Math.min(segs - 1e-6, Math.max(0, k) * segs), i = Math.floor(f); return pts[i].clone().lerp(pts[i + 1], f - i); };
  const hands = (v) => v.localToWorld(new THREE.Vector3(0, 0.72, 0.32));   // held in front, at chest height
  const walkTo = (v, pts, k, carrying) => {
    const p = along(pts, k), q = along(pts, Math.min(1, k + 0.02)), back = along(pts, Math.max(0, k - 0.02));
    v.position.copy(p); v.position.y = TOP + standY(p.x, p.z) + Math.abs(Math.sin(k * 40)) * 0.04;   // up onto the stall's floor where it crosses it (#345)
    const look = k < 0.99 ? q : p.clone().add(p.clone().sub(back));
    if (look.distanceToSquared(p) > 1e-6) v.lookAt(look.x, v.position.y, look.z);
    if (carrying) followCrate.position.copy(hands(v));
  };

  // customers at the stall, a fisher with a rod at the quay's edge, a walker on the green
  const customers = [person('customer', -6.15, 0.4, Math.PI), person('customer2', -5.5, 0.3, Math.PI + 0.3)];
  // the fisher holds her own rod now; its line runs down to the water
  const rodFisher = (() => { const v = makePerson({ ...LOOKS.fisher, lineY: -TOP / PH - 0.05 }, PH).g; v.position.set(-2.25, TOP, -1.55); v.rotation.y = Math.PI / 2; scene.add(v); return v; })();
  const stroller = person('walker', -17, -3.15, Math.PI / 2); let strollT = 0, strollWait = 0;
  // gulls perched about the quay
  const perched = [[QX1 - 0.4, TOP + 0.33, -0.4, 0.4], [-2.5, TOP + 1.42, -0.3, -1.2], [-7.0, TOP + 1.9, -0.9, 0.2], [-6.1, TOP + 1.9, -0.9, 2.6]].map(([x, y, z, r]) => {
    const g = new THREE.Group(); bake([part(new THREE.CapsuleGeometry(0.06, 0.12, 2, 6), 0xf6f6f2, { rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.05, 6, 5), 0xf6f6f2, { x: 0.1, y: 0.04 }), part(new THREE.ConeGeometry(0.018, 0.07, 4), 0xe8b04a, { x: 0.17, y: 0.04, rz: -Math.PI / 2 }), part(new THREE.BoxGeometry(0.14, 0.02, 0.1), 0xa9b2b6, { x: -0.02, y: 0.01 })], g);
    g.position.set(x, y, z); g.rotation.y = r; scene.add(g); return g;
  });

  // ---------- the fish farm at work: fish leap inside the pens, and a worker scatters feed ----------
  const feedBoat = boat(PENS[0].x + 2.1, PENS[0].z + 0.4, 0.3, 0xb7a3d6);
  const feeder = villager('feeder', PH * 0.75); feeder.position.set(0, 0.155, 0); feeder.rotation.y = Math.PI / 2 + 0.3; feedBoat.add(feeder);
  const feed = points(16, 0xe0c58a, 0.09); scene.add(feed.p); const feedSeed = Array.from({ length: 16 }, () => [R(-0.6, 0.6), R(-0.6, 0.6), R(0, 0.3)]);
  const rings = [];
  const ring = (x, z, size) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8f4f2, transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(x, 0.03, z); scene.add(m); rings.push({ m, age: 0, size }); };
  let penT = [0.4, 2.1];

  const loneCrate = new THREE.Group(); loneCrate.position.set(-3.4, TOP, -1.55); loneCrate.rotation.y = 0.4; scene.add(loneCrate);
  bake([part(new THREE.BoxGeometry(0.34, 0.2, 0.26), 0x8f7457, { y: 0.1, n: 0.14 }), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: -0.09 + i * 0.09, y: 0.22, rz: Math.PI / 2 }))], loneCrate);

  // ---------- the harbour officer, who checks each visiting boat's papers at the gate ----------
  const OFFICER_HOME = new THREE.Vector3(BX0 + 0.45, TOP, -1.75);
  const officer = villager('officer'); officer.position.copy(OFFICER_HOME); officer.rotation.y = -Math.PI / 2; scene.add(officer);
  bake([part(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12), 0x2d3a46, { y: 0.83 }), part(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 12, 1, false, -Math.PI / 2, Math.PI), 0x2d3a46, { y: 0.81, z: 0.09, sx: 1.2 }), part(new THREE.SphereGeometry(0.025, 5, 4), 0xc9a454, { y: 0.84, z: 0.15 }),
    part(new THREE.BoxGeometry(0.16, 0.22, 0.03), 0xefe7d8, { x: 0.15, y: 0.45, z: 0.14, rx: -0.4 })], officer);

  // ---------- the visiting boat, whose skipper shows the officer their papers at the gate ----------
  // The boat sails in from the open sea and comes alongside the gate; the skipper hands up the papers
  // (or has none); the officer reads them and nods, or shakes their head; then the boat lands its catch
  // on the breakwater, or turns about and sails back out to sea.
  const OFFICER_EDGE = new THREE.Vector3(BX0 + 0.2, TOP, -0.35);
  const ALONGSIDE = new THREE.Vector3(BX0 - 0.68, 0, -0.35), SEA_GATE = new THREE.Vector3(BX0 - 0.7, 0, -3.4), OFF_SEA = new THREE.Vector3(7.9, 0, -18);
  // its lane runs through open water east of the fish farm, well clear of the pens and the feeding boat
  const LANE = new THREE.Vector3(7.9, 0, -5.0);
  const ROUTE_IN = [OFF_SEA, LANE, SEA_GATE, ALONGSIDE], ROUTE_OUT = [...ROUTE_IN].reverse();
  // the visiting boat waits out on the open sea, facing the harbour, until a check calls it in; it never vanishes (#178)
  const STANDBY_RY = -Math.PI / 2;
  const visitor = boat(OFF_SEA.x, OFF_SEA.z, STANDBY_RY, 0xd9a07a);
  const skipper = villager('skipper', PH * 0.75); skipper.position.set(-0.15, 0.155, 0); visitor.add(skipper);
  const visitorCrate = new THREE.Group(); visitor.add(visitorCrate); visitorCrate.position.set(0.35, 0.16, 0);
  bake([part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { y: 0.1, n: 0.14 }), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: -0.09 + i * 0.09, y: 0.22, rz: Math.PI / 2 }))], visitorCrate);
  const scroll = new THREE.Group(); scene.add(scroll); scroll.visible = false;
  bake([part(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), 0xfbf3dc, { rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.03, 5, 4), 0xc46f63, { z: 0.04 })], scroll);
  const landed = [0, 1, 2].map((i) => { const g = new THREE.Group(); g.position.set(BX0 + 0.35 + i * 0.32, TOP, 0.55 + (i % 2) * 0.08); g.visible = false; scene.add(g);
    bake([part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { y: 0.1, n: 0.14 }), ...[0, 1, 2].map((k) => part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: -0.09 + k * 0.09, y: 0.22, rz: Math.PI / 2 }))], g); return g; });
  let landedCount = 0;
  let papers = { state: 'away', t: 0, honest: false };

  // ---------- the Netmender walks the quay ----------
  const keeper = makeNetmender(1);
  keeper.marker.visible = false; scene.add(keeper.g);
  const keeperAt = (x) => new THREE.Vector3(x, TOP, 1.0);
  const keeperSparks = points(24, 0xffe3a0, 0.07, { add: true }); keeper.g.add(keeperSparks.p);
  const kSeed = Array.from({ length: 24 }, () => [R(0, 6.28), R(0.3, 0.8), R(0.1, 1.6), R(0.4, 1.2)]);

  // ---------- labels in the world (words from the lesson file) ----------
  const tags = {
    shoal: { el: mkTag(Lw.shoal, 'call'), pos: new THREE.Vector3(SX - 0.8, -0.5, FRONT), anchor: 'call' },
    boats: { el: mkTag(Lw.boats, 'call'), pos: new THREE.Vector3(0.4, 1.25, 0.4), anchor: 'call' },
    // the upper label (overfished, the gauge's top) comes first, so if the top cards push both down,
    // it keeps its place and the healthy label stacks beneath it, in the same order as the gauge
    overfished: { el: mkTag(Lw.overfished, 'left'), pos: GAUGE.clone().add(new THREE.Vector3(-0.3, 1.45, 0.1)), anchor: 'left' },
    healthy: { el: mkTag(Lw.healthy, 'left'), pos: GAUGE.clone().add(new THREE.Vector3(-0.3, 0.6, 0.1)), anchor: 'left' },
    wild: { el: mkTag(Lw.wild, 'call'), pos: new THREE.Vector3(-0.35, 0.9, 0.2).applyMatrix4(MK), anchor: 'call' },
    farmed: { el: mkTag(Lw.farmed, 'call'), pos: PENS[0].clone().add(new THREE.Vector3(0, 0.9, 0)), anchor: 'call' },
    crate: { el: mkTag(Lw.crate, 'call'), pos: new THREE.Vector3(), follow: followCrate, off: new THREE.Vector3(0, 0.55, 0), anchor: 'call' },
    unrecorded: { el: mkTag(Lw.unrecorded, 'call'), pos: loneCrate.position.clone().add(new THREE.Vector3(0, 0.6, 0)), anchor: 'call' },
    port: { el: mkTag(Lw.port, 'call'), pos: OFFICER_HOME.clone().add(new THREE.Vector3(0, 1.2, 0)), anchor: 'call' },
    ship: { el: mkTag(Lw.ship, 'call'), pos: new THREE.Vector3(), follow: ship, off: new THREE.Vector3(0.6, 1.1, 0), anchor: 'call' },   // just above the containers, clear of the funnel (#358)
    sea: { el: mkTag(Lw.sea, 'call'), pos: new THREE.Vector3(-0.35, 0.05, -5.5), anchor: 'call' }   // on open water (#358: its old spot became the green)
  };
  const tagList = Object.entries(tags).map(([k, t]) => { t.key = k; t.on = false; return t; });
  let show = {};
  function setShow(s) { show = s || {}; tagList.forEach((t) => { t.on = (show.tags || []).includes(t.key); }); }

  // ---------- the stop's own jobs (#278, the owner's picks): words from the lesson file ----------
  // Stop 2: keep the stock healthy over three seasons. Stop 4: hand the crate along, stamping its record.
  // Stop 5: read the boat's papers yourself and decide. None of them is a test: there's no score, and "Next" always leads on.
  const box = $('dlgControls');
  const mine = document.createElement('div'); mine.id = 'quayControls'; box.appendChild(mine);
  const h = Math.round(C.tally.values.healthy * 10) / 10, o = Math.round(C.tally.values.overfished * 10) / 10;
  const FW = C.fishing, K = C.crate, Pp = C.papers, SEASONS = FW.seasons || 3;
  const stampSlot = (st, i) => `<div class="slot" data-i="${i}"><b>${st.head}</b><span class="disc"><img alt="" data-stamp="${st.icon}"></span><span class="ln">${st.line}</span></div>`;
  mine.innerHTML = `
    <div class="job" data-control="fishing" role="group" aria-labelledby="fishLbl">
      <div class="pair"><span class="ctl-label" id="fishLbl"></span><span class="pips" id="seasonPips" aria-hidden="true"></span>
        <button class="btn ghost small" id="fishGentle" type="button">${FW.gentle}</button>
        <button class="btn ghost small" id="fishHard" type="button">${FW.hard}</button>
        <button class="btn ghost small" id="fishAgain" type="button" hidden>${FW.again}</button></div>
      <p class="ctl-status" id="fishSay" role="status"></p></div>
    <div class="meter tally" data-control="tally"><div class="meter-label"><span>${C.tally.label}</span></div>
      <div class="tally-track" role="img" aria-label="${C.tally.healthy.replace('{n}', h)}; ${C.tally.overfished.replace('{n}', o)}"><div class="tally-ok" style="width:${h}%"></div><div class="tally-over" style="width:${o}%"></div></div><span class="sr-only" id="tallyLean" role="status"></span>
      <div class="tally-key"><span class="ok">${C.tally.healthy.replace('{n}', h)}</span><span class="over">${C.tally.overfished.replace('{n}', o)}</span></div></div>
    <div class="job" data-control="crate">
      <div class="pair"><button class="btn ghost small invite" id="handCrate" type="button"></button><button class="btn ghost small" id="crateAgain" type="button" hidden>${K.again}</button>
        <div class="record" role="group" aria-label="${K.label}">${K.stamps.map(stampSlot).join('')}</div></div>
      <p class="ctl-status" id="crateSay" role="status"></p></div>
    <div class="job" data-control="papers">
      <div class="pair"><button class="btn small" id="checkPapers" type="button">${Pp.check}</button>
        <div class="papers" id="paperCard" hidden><h5>${Pp.card.title}</h5>
          <div class="ln"><span>${Pp.card.number}</span><em class="ok" id="papNum"></em></div>
          <div class="ln"><span>${Pp.card.allowed}</span><em id="papAllowed"></em></div>
          <div class="ln"><span>${Pp.card.written}</span><em id="papWritten"></em></div></div>
        <span class="decide" id="papDecide" hidden><button class="btn ghost small" id="papLand" type="button">${Pp.land}</button><button class="btn ghost small" id="papTurn" type="button">${Pp.turn}</button></span></div>
      <p class="ctl-status" id="papersSay" role="status"></p></div>`;
  mine.querySelectorAll('[data-stamp]').forEach((im) => { im.src = (icons && icons[im.dataset.stamp]) || ''; });
  // R11 (#264): the tally bar tips down on the overfished side while the stock is thin, and back level as it fills.
  // Direction only: its numbers stay exactly as published.
  const lean = (over) => {
    const tr = mine.querySelector('.tally-track'), was = tr.classList.contains('lean');
    tr.classList.toggle('lean', over);
    if (was !== over) $('tallyLean').textContent = over ? C.tally.leanOver : C.tally.leanBack;
  };

  // ----- stop 2: three seasons. Each season the visitor chooses how hard the boats fish; the shoal fills back or thins.
  let season = 0, health = 1, seasonT = null;
  function seasonsUI() {
    const done = season >= SEASONS;
    $('fishLbl').textContent = done ? '' : FW.season.replace('{n}', season + 1).replace('{of}', SEASONS);
    const pips = $('seasonPips'); pips.innerHTML = '';
    for (let i = 0; i < SEASONS; i++) { const d = document.createElement('i'); d.className = i < season ? 'done' : i === season && !done ? 'now' : ''; pips.appendChild(d); }
    $('fishGentle').hidden = $('fishHard').hidden = done; $('fishAgain').hidden = !done;
    $('fishGentle').disabled = $('fishHard').disabled = !!seasonT;
  }
  function fishSeason(gentle) {
    if (seasonT || season >= SEASONS) return;
    $('fishSay').textContent = gentle ? FW.out.gentle : FW.out.hard; seasonT = true; seasonsUI();
    seasonT = setTimeout(() => {
      seasonT = null;
      health = gentle ? Math.min(1, health + 0.3) : Math.max(0.15, health - 0.35);
      shoalTarget = Math.max(0.22, health); lean(health < 0.7); season++;
      $('fishSay').textContent = season < SEASONS ? (gentle ? FW.after.gentle : FW.after.hard) : (health >= 0.7 ? FW.end.healthy : FW.end.thin);
      seasonsUI();
    }, reduced ? 900 : 2200);
  }
  function resetSeasons() { clearTimeout(seasonT); seasonT = null; season = 0; health = 1; shoalTarget = 1; shoalNow = 1; lean(false); $('tallyLean').textContent = ''; $('fishSay').textContent = FW.start; seasonsUI(); }
  $('fishGentle').addEventListener('click', () => fishSeason(true));
  $('fishHard').addEventListener('click', () => fishSeason(false));
  $('fishAgain').addEventListener('click', () => { resetSeasons(); $('fishGentle').focus({ preventScroll: true }); });

  // ----- stop 4: the crate starts in the pink boat; each hand-off moves it on and stamps its record (who, where, how).
  // The crate's journey (placeCrew) is split into three parts: up to the porter, along to the stall, and away on the cart.
  const HAND = [{ id: 'porter', k: 0.12 }, { id: 'stallholder', k: 0.46 }, { id: 'carter', k: 1 }];
  let held = 0, crateK = 0, crateGoal = 0;
  // #284: the visitor can also drag the crate to whoever's next (the button stays, for anyone who'd rather not drag).
  // A crate that was dragged glides straight into their hands: nobody walks to fetch it.
  const dragged = [false, false, false], dropPos = new THREE.Vector3();
  let dragging = false, glideBack = null;
  function crateUI() {
    const moving = crateK < crateGoal;
    $('handCrate').hidden = held >= 3; $('crateAgain').hidden = held < 3;
    if (held < 3) { $('handCrate').textContent = K.hand.replace('{who}', K.who[HAND[held].id]); $('handCrate').disabled = moving; }
    mine.querySelectorAll('.record .slot').forEach((sl, i) => sl.classList.toggle('on', i < held));
  }
  function handTo(id, drop) {
    if (held >= 3 || crateK < crateGoal) return;
    if (id && id !== HAND[held].id) { $('crateSay').textContent = K.notYet.replace('{who}', K.who[HAND[held].id]); return; }
    if (drop) { dragged[held] = true; dropPos.copy(drop); crateK = Math.max(crateK, [0.06, 0.4, 0.46][held]); }
    crateGoal = HAND[held].k; $('crateSay').textContent = (drop && K.saysDrag ? K.saysDrag : K.says)[held]; held++; crateUI();
  }
  // where the stallholder holds the crate: in her hands while she's out front, on the table otherwise
  function stallHands() { stallholder.updateMatrixWorld(); return stallK > 0.5 ? hands(stallholder) : TABLE_SPOT.clone(); }
  // she comes out once the porter has the crate, and goes back once the carter has taken it (or the job ends)
  function stallUpdate(dt) {
    const want = crateJobOn() && held >= 1 && crateK >= 0.12 && crateK < 0.64 ? 1 : 0;
    if (Math.abs(want - stallK) < 1e-4) { if (want === 0) { stallholder.position.copy(STALL_HOME); } return; }
    stallK = want > stallK ? Math.min(1, stallK + dt / (reduced ? 3.2 : 2.2)) : Math.max(0, stallK - dt / (reduced ? 3.2 : 2.2));
    const k = smooth(stallK); walkTo(stallholder, want ? STALL_OUT : STALL_OUT, k, false);
    if (stallK >= 1) stallholder.lookAt(-7.6, stallholder.position.y, 0.1);          // out front: facing the porter's and carter's spot
    else if (stallK <= 0) { stallholder.position.copy(STALL_HOME); stallholder.rotation.set(0, STALL_RY, 0); }
    else if (want === 0) { const a = along(STALL_OUT, k), b = along(STALL_OUT, Math.max(0, k - 0.02)); stallholder.lookAt(b.x + (b.x - a.x), stallholder.position.y, b.z + (b.z - a.z)); }
  }
  function resetCrate() { held = 0; crateK = 0; crateGoal = 0; stallK = 0; stallholder.position.copy(STALL_HOME); stallholder.rotation.set(0, STALL_RY, 0); dragged.fill(false); dragging = false; glideBack = null; placeCrew(0); $('crateSay').textContent = K.start; crateUI(); }
  // where the next person takes the crate: the porter and the carter in their hands, the stallholder on the stall's table
  const receiver = (i) => (i === 1 ? (stallK > 0.5 ? stallholder.getWorldPosition(new THREE.Vector3()) : TABLE_SPOT.clone()) : ({ porter, carter })[HAND[i].id].getWorldPosition(new THREE.Vector3()));
  const crateHit = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.7), new THREE.MeshBasicMaterial({ visible: false })); crateHit.position.y = 0.15; followCrate.add(crateHit);
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.75)), _dp = new THREE.Vector3();
  const crateJobOn = () => !box.hidden && !mine.querySelector('[data-control="crate"]').hidden;
  const canDrag = () => crateJobOn() && held < 3 && crateK >= crateGoal;
  function dragStart(ray) {
    if (!canDrag() || !ray.intersectObject(crateHit, false).length) return false;
    dragging = true; glideBack = null; controls.enabled = false; return true;
  }
  function dragMove(ray) {
    if (!dragging || !ray.ray.intersectPlane(dragPlane, _dp)) return;
    followCrate.position.set(clamp(_dp.x, -14, 1.5), TOP + 0.75, clamp(_dp.z, -1.2, 2.4));
  }
  function dragEnd() {
    if (!dragging) return; dragging = false; controls.enabled = getMode() === 'grove';
    const at = followCrate.position.clone(), d = (v) => Math.hypot(v.x - at.x, v.z - at.z);
    if (d(receiver(held)) < 1.1) { handTo(HAND[held].id, at); return; }
    // dropped somewhere else: a word if it was someone else, and the crate glides back to whoever has it
    const other = [0, 1, 2].find((i) => i !== held && d(receiver(i)) < 1.1);
    $('crateSay').textContent = (other !== undefined ? K.notYet : K.dragMiss).replace('{who}', K.who[HAND[held].id]);
    placeCrew(crateK); if (crateK === 0) { boatA.updateMatrixWorld(); followCrate.position.copy(boatA.localToWorld(new THREE.Vector3(-0.15, 0.28, 0))); }
    glideBack = { from: at, to: followCrate.position.clone(), t: 0 }; followCrate.position.copy(at);
  }
  $('handCrate').addEventListener('click', () => handTo(null));
  $('crateAgain').addEventListener('click', () => { resetCrate(); $('handCrate').focus({ preventScroll: true }); });
  // a soft glow on the quay at the feet of whoever takes the crate next
  // (a warm ring with a soft pool inside, so it shows on the pale stone)
  const nextGlow = new THREE.Group(); nextGlow.visible = false; scene.add(nextGlow);
  const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0.85, depthWrite: false }));
  const glowPool = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.4, depthWrite: false }));
  glowPool.position.y = -0.002; nextGlow.add(glowPool);
  // (#322) a warm halo round the whole person, so it's clear who takes the crate next (the ring alone was easy to miss)
  const glowHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc35c, transparent: true, opacity: 0, depthWrite: false }));
  glowHalo.position.y = 0.62; glowHalo.scale.set(1.25, 1.75, 1); nextGlow.add(glowHalo);
  // tapping someone in the scene works too (invisible tap areas, head to boots)
  const tapMat = new THREE.MeshBasicMaterial({ visible: false }), lessonHits = [];
  const tapArea = (v, id) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.85, 3, 8), tapMat); m.position.y = 0.68; m.userData.lessonTap = id; v.add(m); lessonHits.push(m); };
  tapArea(porter, 'porter'); tapArea(stallholder, 'stallholder'); tapArea(carter, 'carter');

  // ----- stop 5: the skipper hands the papers to the visitor, who decides: let it land, or turn it away
  $('checkPapers').addEventListener('click', () => {
    if (papers.state !== 'away' && papers.state !== 'moored') return;   // one boat at a time
    // a boat already moored casts off first, then a new one comes in from the open sea
    papers = { state: papers.state === 'moored' ? 'castoff' : 'arrive', t: 0, honest: !papers.honest };
    if (papers.state === 'arrive') newVisitor();
    $('checkPapers').disabled = true; $('checkPapers').classList.remove('invite'); $('papersSay').textContent = ''; $('paperCard').hidden = true;
  });
  function showPapers() {
    const ok = papers.honest;
    $('papNum').textContent = ok ? Pp.card.numbers[0] : Pp.card.numbers[1];
    [['papAllowed', Pp.card.yes], ['papWritten', Pp.card.crates]].forEach(([id, yes]) => { const e = $(id); e.textContent = ok ? '✓ ' + yes : '— ' + Pp.card.blank; e.className = ok ? 'ok' : 'no'; });
    $('paperCard').hidden = false; $('papDecide').hidden = false; $('checkPapers').hidden = true;
    $('papersSay').textContent = Pp.yourTurn;
    requestAnimationFrame(() => $('papLand').focus({ preventScroll: true }));
  }
  function decide(land) {
    if (papers.state !== 'decide') return;
    if (land && papers.honest || !land && !papers.honest) papers.said = false;
    else if (land) { papers.said = true; $('papersSay').textContent = Pp.stopYou; }        // the officer kindly steps in (#278, A)
    else { $('papersSay').textContent = Pp.letLand; return; }                                  // these papers are in order: it's only fair to let it land
    $('papDecide').hidden = true; papers.state = 'read'; papers.t = 0;
  }
  $('papLand').addEventListener('click', () => decide(true));
  $('papTurn').addEventListener('click', () => decide(false));
  // once a boat has been dealt with, the button asks for the next one, and glows softly until both kinds of boat have been seen
  const seenOutcomes = new Set();
  function readyForNext() { const b = $('checkPapers'); b.hidden = false; b.disabled = false; b.textContent = Pp.next || Pp.check; b.classList.toggle('invite', seenOutcomes.size < 2); }
  function newVisitor() { visitor.visible = true; visitor.position.copy(OFF_SEA); visitorCrate.visible = true; scroll.visible = false; skipper.rotation.set(0, 0, 0); }
  // where everyone stands at moment k (0 to 1) of the crate's journey
  const seg = (k, a, b) => smooth(Math.min(1, Math.max(0, (k - a) / (b - a))));
  function placeCrew(k) {
    boatA.updateMatrixWorld(); const inBoat = boatA.localToWorld(new THREE.Vector3(-0.15, 0.28, 0));
    const [D0, D1, D2] = dragged;
    fisher.rotation.x = !D0 && k > 0 && k < 0.14 ? Math.sin(seg(k, 0, 0.14) * Math.PI) * 0.5 : 0;
    const porterHome = () => { walkTo(porter, TO_STALL, 0, false); porter.lookAt(boatA.position.x, porter.position.y, boatA.position.z); };
    // porter: receives the crate, carries it to the stall, sets it down, and walks back
    // (if the visitor dragged it to him, it glides into his hands; if they dragged it to the stall, he stays put)
    if (k < 0.12) { porterHome(); if (D0) followCrate.position.copy(dropPos).lerp(hands(porter), seg(k, 0.06, 0.12)); else { followCrate.position.copy(inBoat).lerp(hands(porter), seg(k, 0.02, 0.12)); followCrate.position.y += Math.sin(seg(k, 0.02, 0.12) * Math.PI) * 0.6; } }
    else if (D1) { porterHome(); if (k < 0.46) followCrate.position.copy(dropPos).lerp(stallHands(), seg(k, 0.4, 0.46)); else if (k < 0.6) followCrate.position.copy(stallHands()); }
    else if (k < 0.4) walkTo(porter, TO_STALL, seg(k, 0.12, 0.4), true);
    else if (k < 0.46) { walkTo(porter, TO_STALL, 1, false); followCrate.position.copy(hands(porter)).lerp(stallHands(), seg(k, 0.4, 0.46)); }
    else { if (k < 0.6) followCrate.position.copy(stallHands()); walkTo(porter, [...TO_STALL].reverse(), seg(k, 0.46, 0.72), false); if (k >= 0.72) porter.lookAt(boatA.position.x, porter.position.y, boatA.position.z); }
    // carter: comes for it, takes it to the cart, and wheels the cart away
    // (if the visitor dragged it to him, he takes it where he stands, then carries it round to the cart:
    // from his spot (-12.9, 1.85) by (-11.6, 1.75) to behind the cart (-11.25, 1.5), clear of the cart's far edge at z 1.28)
    const CART_BACK = new THREE.Vector3(CART_HOME.x + 0.95, TOP, CART_HOME.z + 0.5);
    if (k < 0.46) { walkTo(carter, TO_CART, 0, false); carter.rotation.y = Math.PI / 2; }
    else if (D2 && k < 0.64) { walkTo(carter, TO_CART, 0, false); carter.lookAt(dropPos.x, carter.position.y, dropPos.z); followCrate.position.copy(dropPos).lerp(hands(carter), smooth(Math.min(1, (k - 0.46) / 0.03))); }
    else if (k < 0.6) walkTo(carter, TO_CART, seg(k, 0.46, 0.6), false);
    else if (k < 0.64) { walkTo(carter, TO_CART, 1, false); followCrate.position.copy(stallHands()).lerp(hands(carter), seg(k, 0.6, 0.64)); }
    else if (k < 0.8) walkTo(carter, D2 ? [CARTER_HOME, new THREE.Vector3(-11.6, TOP, 1.75), CART_BACK] : [...TO_CART.slice(1).reverse(), CART_BACK], seg(k, 0.64, 0.8), true);
    else if (k < 0.85) { followCrate.position.copy(hands(carter)).lerp(CART_HOME.clone().add(new THREE.Vector3(0, 0.42, 0)), seg(k, 0.8, 0.85)); }
    if (k < 0.85) cart.position.copy(CART_HOME);
    if (k >= 0.85 || k === 0) {
      const roll = k === 0 ? 0 : seg(k, 0.85, 1); cart.position.copy(CART_HOME).add(new THREE.Vector3(-3.4 * roll, 0, 0));
      if (k > 0) { followCrate.position.copy(cart.position).add(new THREE.Vector3(0, 0.42, 0)); carter.position.set(cart.position.x + 0.95, TOP + (roll > 0 && roll < 1 ? Math.abs(Math.sin(roll * 30)) * 0.04 : 0), cart.position.z); carter.rotation.y = -Math.PI / 2; }
    }
    if (k === 0) { followCrate.position.copy(inBoat); cart.position.copy(CART_HOME); carter.position.copy(CARTER_HOME); }
    followCrate.rotation.y = 0;
  }
  function resetStop() {
    resetSeasons(); resetCrate();
    papers = { state: 'away', t: 0, honest: false }; seenOutcomes.clear(); $('checkPapers').hidden = false; $('paperCard').hidden = true; $('papDecide').hidden = true; $('checkPapers').textContent = C.papers.check; $('checkPapers').classList.remove('invite'); newVisitor(); visitor.rotation.y = STANDBY_RY; scroll.visible = false; landed.forEach((g) => { g.visible = false; }); landedCount = 0; officer.position.copy(OFFICER_HOME); $('papersSay').textContent = ''; $('checkPapers').disabled = false;
  }
  function setControls(list) {
    box.hidden = !list.length;
    box.querySelectorAll('[data-control]').forEach((el) => { el.hidden = !list.includes(el.dataset.control); });
    resetStop();
  }
  resetStop();

  // ---------- the papers check, one step at a time ----------
  // sail along a route at an even pace, turning smoothly to follow it
  const routeAt = (pts, u) => { const L = pts.slice(1).map((p, i) => p.distanceTo(pts[i])), tot = L.reduce((a, b) => a + b, 0); let d = Math.min(1, Math.max(0, u)) * tot, i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; } return pts[i].clone().lerp(pts[i + 1], Math.min(1, d / L[i])); };
  const sailRoute = (pts, k) => {
    const u = smooth(k), p = routeAt(pts, u), q = routeAt(pts, Math.min(1, u + 0.03)), b = routeAt(pts, Math.max(0, u - 0.03));
    visitor.position.x = p.x; visitor.position.z = p.z;
    const d = (u < 0.97 ? q.sub(p) : p.clone().sub(b)); if (d.lengthSq() > 1e-6) { const want = Math.atan2(-d.z, d.x); let diff = want - visitor.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); visitor.rotation.y += diff * 0.1; }
  };
  // The officer walks round the back pillar and through the gate, never through the stone:
  // a straight line from home to the edge cut across the pillar.
  const OFFICER_PATH = [OFFICER_HOME, new THREE.Vector3(BX0 + 1.0, TOP, -1.6), new THREE.Vector3(BX0 + 1.0, TOP, -0.6), OFFICER_EDGE];
  const pathLen = OFFICER_PATH.slice(1).map((p, i) => p.distanceTo(OFFICER_PATH[i])), pathTotal = pathLen.reduce((a, b) => a + b, 0);
  const pathAt = (u) => { let d = u * pathTotal; for (let i = 0; i < pathLen.length; i++) { if (d <= pathLen[i] || i === pathLen.length - 1) return OFFICER_PATH[i].clone().lerp(OFFICER_PATH[i + 1], Math.min(1, d / pathLen[i])); d -= pathLen[i]; } };
  // k runs 0 to 1; out = true walks from home to the edge, false walks back. They face the way they walk.
  const officerWalk = (out, k) => {
    const u = out ? smooth(k) : 1 - smooth(k), p = pathAt(u), ahead = pathAt(Math.min(1, Math.max(0, u + (out ? 0.02 : -0.02))));
    officer.position.copy(p); officer.position.y = TOP + (k > 0 && k < 1 ? Math.abs(Math.sin(k * 30)) * 0.03 : 0);
    if (k < 1 && ahead.distanceToSquared(p) > 1e-6) officer.lookAt(ahead.x, officer.position.y, ahead.z);
  };
  const STEP = { castoff: 4.5, arrive: 5.0, walk: 2.0, hand: 1.3, read: 1.6, land: 1.4, back: 2.0, turn: 1.2, leave: 5.0 };
  function updatePapers(dt) {
    const st = papers.state;
    if (st === 'decide') {   // the officer holds the papers out to the visitor and waits
      officer.lookAt(visitor.position.x, officer.position.y, visitor.position.z);
      scroll.position.copy(officer.localToWorld(new THREE.Vector3(0.05, 0.74, 0.3))); return;
    }
    if (st === 'away' || st === 'moored') {
      officer.lookAt(OFFICER_HOME.x - 1, officer.position.y, OFFICER_HOME.z);
      if (st === 'away') { let d = STANDBY_RY - visitor.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); visitor.rotation.y += d * Math.min(1, dt * 0.8); }
      return;
    }
    papers.t += dt / (STEP[st] * (reduced ? 1.6 : 1)); const k = Math.min(1, papers.t), done = papers.t >= 1;
    const next = (s2) => { papers.state = s2; papers.t = 0; };
    const faceBoat = () => officer.lookAt(visitor.position.x, officer.position.y, visitor.position.z);
    const skipperHand = () => visitor.localToWorld(new THREE.Vector3(-0.15, 0.62, -0.2)), officerHand = () => officer.localToWorld(new THREE.Vector3(0.05, 0.74, 0.3));
    if (st === 'castoff') { sailRoute(ROUTE_OUT, k); if (done) { next('arrive'); newVisitor(); } }
    else if (st === 'arrive') {
      sailRoute(ROUTE_IN, k);
      if (done) { visitor.rotation.y = -Math.PI / 2; skipper.rotation.y = Math.PI; next('walk'); }   // the skipper turns to face the officer
    }
    else if (st === 'walk') { officerWalk(true, k); if (done) { faceBoat(); next('hand'); } }
    else if (st === 'hand') {
      faceBoat();
      // every skipper hands over papers now; the visitor reads them and decides (#278)
      scroll.visible = true; scroll.position.copy(skipperHand()).lerp(officerHand(), smooth(k));
      if (done) { papers.state = 'decide'; papers.t = 0; showPapers(); }
    }
    else if (st === 'read') {
      faceBoat();
      if (papers.honest) { scroll.position.copy(officerHand()); officer.rotateX(Math.sin(k * Math.PI * 4) * 0.14); }   // reads, and nods
      else officer.rotateY(Math.sin(k * Math.PI * 6) * 0.3);                                                          // shakes their head
      if (done) { if (!papers.said) $('papersSay').textContent = papers.honest ? C.papers.honest : C.papers.turned; seenOutcomes.add(papers.honest); scroll.visible = false; next(papers.honest ? 'land' : 'turn'); }
    }
    else if (st === 'land') {   // the catch is lifted onto the breakwater
      faceBoat(); const spot = landed[landedCount % landed.length];
      visitorCrate.visible = k < 0.05; if (k >= 0.05) { spot.visible = true; spot.position.y = TOP + (1 - smooth(k)) * 0.5; }
      if (done) { landedCount++; papers.after = 'moored'; next('back'); }
    }
    else if (st === 'turn') { faceBoat(); visitor.rotation.y = -Math.PI / 2 - Math.PI * smooth(k); if (done) next('leave'); }
    else if (st === 'back') {
      officerWalk(false, k); if (done) officer.lookAt(OFFICER_HOME.x - 1, officer.position.y, OFFICER_HOME.z);
      if (done) { papers.state = papers.after === 'away' ? 'away' : 'moored'; readyForNext(); }
    }
    else if (st === 'leave') {
      // the officer walks back while the boat sails away
      const kb = Math.min(1, k * (STEP.leave / STEP.back)); officerWalk(false, kb); if (kb >= 1) officer.lookAt(OFFICER_HOME.x - 1, officer.position.y, OFFICER_HOME.z);
      sailRoute(ROUTE_OUT, k); if (done) { newVisitor(); papers.state = 'away'; readyForNext(); }
    }
  }

  // ---------- the moving parts ----------
  let night = 0;
  function update(t, dt) {
    if (walk.on) walk.update(dt); else view.step(dt);
    for (let i = 0; i < sp.count; i++) sp.setY(i, sBase[i * 3 + 1] + waveAt(sBase[i * 3] + surf.position.x, sBase[i * 3 + 2], t));
    sp.needsUpdate = true;
    boats.forEach((b) => { b.position.y = waveAt(b.position.x, b.position.z, t) + 0.02; b.rotation.z = Math.sin(t * 0.9 + b.userData.p) * 0.03; });
    weeds.forEach((w) => { w.rotation.z = Math.sin(t * 0.8 + w.userData.p) * (reduced ? 0.03 : 0.09); });
    gulls.forEach((g, k) => { const a = t * (reduced ? 0.15 : 0.4) + k * 2.1; g.position.set(SX + Math.cos(a) * (2.6 + k * 0.5), 2.8 + k * 0.4 + Math.sin(a * 2) * 0.15, -1 + Math.sin(a) * 1.2); g.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI, Math.sin(t * 6 + k) * 0.25); });
    ship.position.x = 2 + Math.sin(t * 0.04) * 4; ship.position.y = Math.sin(t * 0.7) * 0.03; ship.updateMatrixWorld();
    const funnel = new THREE.Vector3(-1.85, 1.75, 0).applyMatrix4(ship.matrixWorld);
    const k = SHIP_S / 1.25;   // the haze keeps in proportion with the ship (#344)
    smoke.forEach((s) => { s.t = (s.t + dt * 0.15) % 1; s.m.position.set(funnel.x + s.t * 0.9 * k * windK, funnel.y + s.t * 2.2 * k, funnel.z + Math.sin(t + s.t * 4) * 0.12 * k); s.m.scale.setScalar((0.6 + s.t * 1.8) * k); s.m.material.opacity = 0.45 * (1 - s.t); });
    // the shoal fills back slowly when fished gently, and thins faster when fished too hard
    shoalNow += (shoalTarget - shoalNow) * Math.min(1, dt * (shoalTarget > shoalNow ? 0.35 : 0.8));
    for (let i = 0; i < N; i++) {
      const f = F[i], a = f.p + t * f.s * (reduced ? 0.3 : 1), on = f.k < shoalNow;
      dObj.position.set(SX + Math.cos(a) * f.r * 1.4, f.y + Math.sin(a * 2) * 0.08, f.z * 0.6 + Math.sin(a) * 0.5);
      dObj.rotation.set(0, -Math.atan2(Math.cos(a) * 0.5, -Math.sin(a) * f.r * 1.4), Math.sin(t * 3 + f.p) * 0.08);
      dObj.scale.setScalar(on ? f.sz : 0.0001); dObj.updateMatrix(); fish.setMatrixAt(i, dObj.matrix);
    }
    fish.instanceMatrix.needsUpdate = true;
    // the crate travels from the boat, along the quay, through the market and onto the cart, record and all
    if (crateK < crateGoal) { crateK = Math.min(crateGoal, crateK + dt / (reduced ? 24 : 15)); placeCrew(crateK); if (crateK >= crateGoal) crateUI(); }
    // the glow at the feet of whoever takes the crate next, while stop 4's job is on
    nextGlow.visible = crateJobOn() && held < 3 && crateK >= crateGoal;
    // (#323: the name labels over the three were taken out, too messy; the halo alone shows who's next)
    stallUpdate(dt);
    if (nextGlow.visible) { ({ porter, stallholder, carter })[HAND[held].id].getWorldPosition(nextGlow.position); nextGlow.position.y = TOP + 0.012; const pulse = 0.5 + 0.5 * Math.sin(t * 3); glowHalo.material.opacity = 0.42 + 0.22 * pulse; glowPool.material.opacity = 0.3 + 0.2 * pulse; nextGlow.scale.setScalar(reduced ? 1 : 1 + 0.06 * pulse); }
    tagMat.emissive.set(mixHex(0x3a2e14, 0x8a6a2a, 0.5 + 0.5 * Math.sin(t * 3)));
    if (glideBack) { glideBack.t = Math.min(1, glideBack.t + dt / 0.35); followCrate.position.lerpVectors(glideBack.from, glideBack.to, smooth(glideBack.t)); if (glideBack.t >= 1) glideBack = null; }
    else if (crateK === 0 && !dragging) { boatA.updateMatrixWorld(); followCrate.position.copy(boatA.localToWorld(new THREE.Vector3(-0.15, 0.28, 0))); }
    // life on the quay
    // (#342) the ducks paddle round the pond; the kite dips and drifts on the breeze, its string from the child's hand
    { const slow = reduced ? 0.5 : 1;
      // (#454) stand by the pond a moment and they paddle round to your side, hoping for bread, and look up at you; they
      // keep their line (so they never bump), and the mother's beak stays inside the stones (her middle at 0.5 + 0.08 at most)
      const w = walk.on ? me() : null, wantA = w ? Math.atan2(w.z - POND.z, w.x - POND.x) : 0;
      duck.near = w && Math.hypot(w.x - POND.x, w.z - POND.z) < POND_R + 1.7 ? duck.near + dt : 0;
      const gap = ((wantA - duck.ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), come = duck.near > 1.0;
      if (come && gap > 0.06 && gap < Math.PI * 1.9) duck.ang += Math.min(gap, 0.36 * slow * dt); else if (!come) duck.ang += 0.22 * slow * dt;
      duck.k += ((come && (gap <= 0.06 || gap >= Math.PI * 1.9) ? 1 : 0) - duck.k) * Math.min(1, dt * 0.8);
      ducks.forEach((d, i) => { const ang = duck.ang - d.lag, ox = Math.cos(wantA) * 0.08 * duck.k, oz = Math.sin(wantA) * 0.08 * duck.k;
        d.g.position.set(POND.x + Math.cos(ang) * 0.5 + ox, TOP + 0.02 + Math.sin(t * 2 + i) * 0.006, POND.z + Math.sin(ang) * 0.5 + oz);
        const tangent = -ang - Math.PI / 2, look = w ? Math.atan2(-(w.z - d.g.position.z), w.x - d.g.position.x) : tangent;
        d.g.rotation.y = angTo(tangent, look, duck.k * 0.85); });
      // (#454) as you come by, the kite swoops low and up again and she gives a happy little hop (once each time you come)
      { const want = getKey() !== 'night'; if (want !== kidOut && attendId !== 'kite' && !kidSeen()) setKidOut(want); }
      let dipY = 0, dipX = 0; kid.position.y = TOP;
      if (w) { const dk = Math.hypot(w.x - KID.x, w.z - KID.z); if (kiteDip.t < 0 && kiteDip.armed && dk < 3.2 && attendId !== 'kite') { kiteDip.t = 0; kiteDip.armed = false; } if (dk > 5.5) kiteDip.armed = true; }
      if (kiteDip.t >= 0) {
        kiteDip.t += dt * slow; const k = Math.min(1, kiteDip.t / 3.4), s1 = Math.sin(k * Math.PI);
        dipY = -1.5 * s1 * s1; dipX = -0.6 * Math.sin(k * Math.PI * 2);
        if (!reduced && kiteDip.t > 1.0 && kiteDip.t < 2.2) kid.position.y = TOP + Math.abs(Math.sin((kiteDip.t - 1.0) / 1.2 * Math.PI * 2)) * 0.07;
        if (k >= 1) kiteDip.t = -1;
      }
      if (kiteClimb.t >= 0) {
        kiteClimb.t += dt * slow; const T = kiteClimb.t, sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
        let y = T < 1.3 ? -1.5 * sm(T / 1.3) : -1.5 + 3.9 * sm((T - 1.3) / 2.4);
        if (T < 1.3) dipX = -0.6 * Math.sin(sm(T / 1.3) * Math.PI / 2);
        else if (T < 3.7) dipX = -0.6 * (1 - sm((T - 1.3) / 2.4));
        // a happy hop as it climbs
        if (!reduced && T > 1.4 && T < 2.6) kid.position.y = TOP + Math.abs(Math.sin((T - 1.4) / 1.2 * Math.PI * 2)) * 0.07;
        if (T >= 3.7) { if (attendId !== 'kite' && T > 6) { kiteClimb.t = -1; kiteClimb.back = 0; } }
        dipY = T < 3.7 ? y : 2.4;
      } else if (kiteClimb.back >= 0) {   // gently back down to where it flies
        kiteClimb.back += dt * slow; const k = Math.min(1, kiteClimb.back / 3.5); dipY = 2.4 * (1 - k * k * (3 - 2 * k));
        if (k >= 1) kiteClimb.back = -1;
      }
      kite.position.set(KITE_AT.x + Math.sin(t * 0.5 * slow) * 0.6 * (0.5 + 0.5 * windK) + dipX, KITE_AT.y + Math.sin(t * 0.8 * slow) * 0.3 + dipY, KITE_AT.z + Math.cos(t * 0.4 * slow) * 0.3);
      kite.lookAt(KID.x, kite.position.y - 1.5, KID.z); kite.rotateZ(Math.sin(t * 1.3 * slow) * 0.25);
      if (world.visible) { const op = worldMat.transparent ? worldMat.opacity : 1;
        kidMats.forEach((m) => { if (m.transparent !== worldMat.transparent) { m.transparent = worldMat.transparent; m.needsUpdate = true; } m.opacity = op; });
        kiteString.material.opacity = 0.75 * op; life.fade(worldMat.transparent, op); weather.fade(op); }
      // (#343) the pond's surface ripples softly, glints drift across it, rings spread behind the ducks, a dragonfly calls by
      const sp = reduced ? 0.45 : 1, pa = pondSurf.m.geometry.attributes.position, pb = pondSurf.base;
      for (let i = 0; i < pa.count; i++) { const x = pb[i * 3], z = pb[i * 3 + 2], edge = 1 - Math.min(1, Math.hypot(x, z) / POND_R) ** 4; pa.array[i * 3 + 1] = (Math.sin(x * 4.2 + t * 1.1 * sp) + Math.sin(z * 3.6 - t * 0.9 * sp) * 0.7) * 0.008 * edge; }
      pa.needsUpdate = true;   // (#362: flat-shaded, so it needs no new normals)
      pondGlintSeed.forEach(([a0, r0, ph], i) => { const a = a0 + t * 0.05 * sp, r = r0 + Math.sin(t * 0.2 * sp + ph) * 0.12; pondGlint.arr[i * 3] = POND.x + Math.cos(a) * r; pondGlint.arr[i * 3 + 1] = TOP + 0.05; pondGlint.arr[i * 3 + 2] = POND.z + Math.sin(a) * r; });
      pondGlint.geo.attributes.position.needsUpdate = true; pondGlint.p.material.opacity = (0.3 + 0.3 * Math.abs(Math.sin(t * 0.8 * sp))) * (1 - night * 0.6);
      if ((wakeNext -= dt * sp) <= 0) {   // a new ring, behind the mother or one of her ducklings in turn
        const w = wakes.find((q) => q.t < 0), d = ducks[wakeWho++ % ducks.length];
        if (w) { w.t = 0; w.m.visible = true; w.m.position.set(d.g.position.x, TOP + 0.045, d.g.position.z); w.big = wakeWho % ducks.length === 1 ? 0.3 : 0.18; }
        wakeNext = 0.9 + Math.random() * 0.5;
      }
      wakes.forEach((w) => { if (w.t < 0) return; w.t += dt * sp / 3.2; if (w.t >= 1) { w.t = -1; w.m.visible = false; return; }
        w.m.scale.setScalar(0.05 + w.big * Math.sqrt(w.t)); w.m.material.opacity = 0.38 * (1 - w.t) * (1 - night * 0.5); });
      // the dragonfly: by day only, every 14 to 24 seconds; it drops in from above, visits two or three spots, and rises away
      if (flyS.t < 0) {
        if (night < 0.5 && (flyS.next -= dt) <= 0) {
          const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, 2 + (Math.random() < 0.5 ? 1 : 0)), up = (v) => v.clone().setY(TOP + 2.4);
          const stops = order.map((i) => FLY_AT[i]); flyS.legs = [up(stops[0]), ...stops, up(stops[stops.length - 1])]; flyS.t = 0; flyS.k = 0; fly.visible = true; fly.position.copy(flyS.legs[0]);
        }
      } else {
        // each leg: 1.6 s gliding to the next spot (eased), then 2.2 s hovering there with a tiny bob
        const L = flyS.legs, legT = 1.6 / sp, hoverT = 2.2, i = flyS.k;
        flyS.t += dt;
        const a = L[i], b = L[i + 1], e = smooth(Math.min(1, flyS.t / legT));
        fly.position.lerpVectors(a, b, e); if (e >= 1 && i + 1 < L.length - 1) fly.position.y += Math.sin(t * 3 * sp) * 0.01;   // hovering
        const dx = b.x - a.x, dz = b.z - a.z; if (Math.hypot(dx, dz) > 0.02) fly.rotation.y = angTo(fly.rotation.y, Math.atan2(-dz, dx), Math.min(1, dt * 3));
        wings.forEach(({ w, sd }, j) => { w.rotation.x = reduced ? 0 : sd * Math.sin(t * 22 + j) * 0.25; });
        if (flyS.t >= legT + (i + 1 < L.length - 1 ? hoverT : 0)) { flyS.k++; flyS.t = 0; if (flyS.k >= L.length - 1) { flyS.t = -1; fly.visible = false; flyS.next = 14 + Math.random() * 10; } }
      }
      kid.updateMatrixWorld(); const h = kid.localToWorld(KITE_HAND.clone()), a = kiteString.geometry.attributes.position;
      a.setXYZ(0, h.x, h.y, h.z); a.setXYZ(1, kite.position.x, kite.position.y - 0.3 * 1.5, kite.position.z); a.needsUpdate = true; }
    customers.forEach((c, i) => { c.rotation.y = Math.PI + Math.sin(t * 0.5 + i * 2) * 0.35; c.position.y = TOP + (Math.sin(t * 1.3 + i) > 0.92 ? 0.03 : 0); });
    rodFisher.rotation.z = Math.sin(t * 0.7) * 0.03;
    // (#341) the stroller waits if the visitor's walker is in the way, then carries on
    { const nextT = strollT + dt, nu = (nextT * (reduced ? 0.015 : 0.025)) % 2, nk = nu < 1 ? nu : 2 - nu, nx = lerp(-17.2, -6.4, smooth(nk));
      const blocked = walk.on && Math.abs(walkerGroup.position.z + 3.35) < 0.5 && Math.abs(walkerGroup.position.x - nx) < 0.5 && Math.abs(walkerGroup.position.x - nx) < Math.abs(walkerGroup.position.x - stroller.position.x) + 0.001;
      const rate = reduced ? 0.015 : 0.025;
      if (!blocked) { strollT = nextT; strollWait = 0; }
      else if ((strollWait += dt) > 3) {   // still in the way after a little wait: they turn round and stroll back the other way
        const u = (strollT * rate) % 2; strollT = (strollT * rate - u + (2 - u)) / rate; strollWait = 0;
      }
      const wu = (strollT * rate) % 2, wk = wu < 1 ? wu : 2 - wu;
      stroller.position.set(lerp(-17.2, -6.4, smooth(wk)), TOP + 0.02 + (blocked ? 0 : Math.abs(Math.sin(t * 7)) * 0.03), -3.35);   // on the stepping stones (#345: 0.02 high now, so feet never sink)
      stroller.rotation.y = angTo(stroller.rotation.y, wu < 1 ? Math.PI / 2 : -Math.PI / 2, Math.min(1, dt * 5)); }   // turns smoothly
    perched.forEach((g, i) => { g.rotation.y += Math.sin(t * 0.6 + i * 1.7) > 0.97 ? 0.02 : 0; });
    sailShips.forEach((g) => { g.position.x = g.userData.x0 + Math.sin(t * 0.02 + g.userData.x0) * 6; g.position.y = Math.sin(t * 0.6 + g.userData.x0) * 0.05; g.rotation.z = Math.sin(t * 0.5 + g.userData.x0) * 0.02; });
    chimneySmoke.forEach((sm) => { sm.t = (sm.t + dt * 0.18) % 1; sm.m.position.set(sm.base.x + sm.t * 0.6 * windK, sm.base.y + sm.t * 1.8, sm.base.z + Math.sin(t + sm.t * 4) * 0.1); sm.m.scale.setScalar(0.6 + sm.t * 1.6); sm.m.material.opacity = 0.5 * (1 - sm.t); });
    // the fish farm: the worker scatters feed now and then, and fish leap for it
    const ft = (t * (reduced ? 0.6 : 1)) % 6; feeder.rotation.x = ft < 0.6 ? Math.sin(ft / 0.6 * Math.PI) * 0.35 : 0;
    feed.p.visible = ft < 2.2;
    if (feed.p.visible) { const hand = feeder.localToWorld(new THREE.Vector3(0, 0.6, 0.2)); for (let i = 0; i < 16; i++) { const [dx, dz, d] = feedSeed[i], k = Math.min(1, Math.max(0, (ft - d) / 1.2)); feed.arr[i * 3] = lerp(hand.x, PENS[0].x + dx, k); feed.arr[i * 3 + 1] = lerp(hand.y, 0.02, k) + Math.sin(k * Math.PI) * 0.6; feed.arr[i * 3 + 2] = lerp(hand.z, PENS[0].z + dz, k); } feed.geo.attributes.position.needsUpdate = true; }
    penFish.forEach((m, i) => {
      penT[i] -= dt * (reduced ? 0.6 : 1);
      if (penT[i] < -0.9) { penT[i] = 1.6 + Math.random() * 2.2; }
      const k = -penT[i] / 0.9; m.visible = k > 0 && k < 1;
      if (m.visible) { const c = PENS[i]; m.position.set(c.x - 0.4 + k * 0.8, Math.sin(k * Math.PI) * 0.55, c.z + 0.2 * (i ? -1 : 1)); m.rotation.set(0, 0, Math.cos(k * Math.PI) * 1.0); }
      if (penT[i] <= 0 && penT[i] > -dt * 1.01) ring(PENS[i].x - 0.4, PENS[i].z + 0.2 * (i ? -1 : 1), 1.2);
    });
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.age += dt; const k = r.age / 1.6; r.m.scale.setScalar(1 + k * r.size * 2.5); r.m.material.opacity = 0.8 * (1 - k); if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); } }
    updatePapers(dt);
    // the Netmender's lantern flickers; he turns towards the visitor
    keeper.light.intensity = 2.0 + Math.sin(t * 9) * 0.25 + Math.sin(t * 13) * 0.15;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.02;
    const want = Math.atan2(camera.position.x - keeper.g.position.x, camera.position.z - keeper.g.position.z) * 0.8;
    keeper.g.rotation.y += (want - keeper.g.rotation.y) * Math.min(1, dt * 3);
    for (let i = 0; i < 24; i++) { const [a, r, h2, s] = kSeed[i]; const aa = a + t * s * 0.5; keeperSparks.arr[i * 3] = Math.cos(aa) * r; keeperSparks.arr[i * 3 + 1] = (h2 + t * 0.25 * s) % 1.8; keeperSparks.arr[i * 3 + 2] = Math.sin(aa) * r; }
    keeperSparks.geo.attributes.position.needsUpdate = true;
    keeperSparks.p.material.opacity = 0.35 + night * 0.5;
    updateCurio(dt);
    if (walk.on) { attendUpdate(dt); updateCatch(dt); updateCat(dt); helloUpdate(dt); life.update(t, dt);
      // (#455) the weather of the day: the breeze, the waves, a shower's softer sun, a misty morning's nearer haze
      weather.update(t, dt, getKey()); waveK = weather.now.waves; windK = weather.now.wind; sun.intensity = sunBase * (1 - weather.now.dim);
      scene.fog.near = 10 - 4 * weather.now.fog; scene.fog.far = 70 - 26 * weather.now.fog; }
    if (world.visible) updateFloats(t, dt);
  }

  // ---------- free roam: walking the quay at eye level (stage 7, #264, first look) ----------
  // As in the grove, the visitor first stands on the quay itself, not above it: the slice is made whole (the quay,
  // the breakwater, the water and the land carry on past the cut front), and the cut-away water block is put away.
  // They walk along the quay's front, from the boathouse end towards the harbour mouth, never off it.
  // Beginning the lesson fades this whole world away as the view rises into the cut-open slice.
  const world = new THREE.Group(); world.visible = false; scene.add(world);
  world.add(kid, kite, kiteString);   // (#342) the child with her kite, on the green behind the houses
  let hillAt = () => 0; const copse = [], GREEN_ROCKS = [];   // the hills' height and the trees on the land, for walking (#341)
  let fishBoat = null;   // (#455) the fishing boat at anchor, which comes home to moor at golden hour
  let seaFront = null;   // the open sea in front of the quay while walking (#321: it steps aside at once when the lesson begins)
  const worldMat = vcMat.clone();
  { const E = 2.6, Wd = [];   // the quay carries on 2.6 past the cut, to its own edge, with open water beyond
    Wd.push(part(new THREE.BoxGeometry(QX1 - QX0, 3.4, E), STONE, { x: (QX0 + QX1) / 2, y: -1.3, z: FRONT + E / 2, n: 0.12 }));       // the quay carries on
    Wd.push(part(new THREE.BoxGeometry(BX1 - BX0, 3.4, E), STONE, { x: (BX0 + BX1) / 2, y: -1.3, z: FRONT + E / 2, n: 0.12 }));       // and the breakwater
    Wd.push(part(new THREE.BoxGeometry(50, TOP + 3, 60), (x, y, z) => GREENS[Math.abs(Math.floor(x * 0.7 + z * 0.3)) % GREENS.length], { x: QX0 - 25, y: (TOP - 3) / 2, z: FRONT + E - 30, n: 0.14 }));   // land beyond the quay's far end, its shore in line with the quay's edge
    // on that land (#268, #269): a lived-in corner of the Harbour rather than a row of far-off houses. One cottage near the
    // quay with a fenced garden, a vegetable patch and a washing line; a stepping-stone path from the quay to its gate; a
    // rowing boat turned over on the shore beside a stack of lobster pots; a bench and a lamp at the quay's end looking out
    // to sea; and gentle hills behind with a copse of trees and a few sheep grazing, so the land rises to the sky.
    const lr = mulberry32(268), LR = (a, b) => a + lr() * (b - a), LG = [];
    const HILLS = [[-34, -16, 13, 3.2, 0.7], [-52, -8, 15, 4.2, 0.8], [-22, -30, 14, 3.6, 0.6], [-66, -26, 16, 5, 0.7]];
    const hillY = (x, z) => HILLS.reduce((m, [hx, hz, r, a, sz]) => Math.max(m, a * Math.sqrt(Math.max(0, 1 - ((x - hx) / r) ** 2 - ((z - hz) / (r * sz)) ** 2))), 0);
    hillAt = hillY;
    HILLS.forEach(([hx, hz, r, a, sz], i) => Wd.push(part(new THREE.SphereGeometry(r, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), (x, y, z) => GREENS[Math.abs(Math.floor(x * 0.5 + z * 0.4 + y)) % GREENS.length], { x: hx, y: TOP - 0.02, z: hz, sy: a / r, sz, n: 0.14 })));
    // the cottage, facing the quay
    const CM = new THREE.Matrix4().makeRotationY(0.5).setPosition(-24.2, TOP, -1.2);
    Wd.push(part(new THREE.BoxGeometry(1.9, 1.15, 1.35), CREAM, { y: 0.575, m: CM, n: 0.06 }), part(new THREE.BoxGeometry(1.96, 0.14, 1.41), 0x9a8a7a, { y: 0.07, m: CM }), part(new THREE.BoxGeometry(0.32, 0.6, 0.04), DARKWOOD, { y: 0.32, z: 0.69, m: CM }));
    { const rg = new THREE.ExtrudeGeometry(gable(1.15, 0.9), { depth: 1.65, bevelEnabled: false }); rg.translate(0, 0, -0.825); Wd.push(part(rg, 0xe8a7b4, { y: 1.15, m: CM, n: 0.14, ns: 3 })); }
    Wd.push(part(new THREE.BoxGeometry(0.24, 0.7, 0.24), 0x9a8a7a, { x: 0.55, y: 1.65, z: -0.3, m: CM }));
    [-0.6, 0.6].forEach((dx) => { LG.push(part(new THREE.BoxGeometry(0.26, 0.24, 0.04), 0xffe2a8, { x: dx, y: 0.72, z: 0.69, m: CM, n: 0 })); Wd.push(part(new THREE.BoxGeometry(0.34, 0.04, 0.06), DARKWOOD, { x: dx, y: 0.58, z: 0.7, m: CM })); });
    LG.push(part(new THREE.BoxGeometry(0.04, 0.24, 0.26), 0xffe2a8, { x: 0.96, y: 0.72, m: CM, n: 0 }));
    // its garden in front: a picket fence with a gate gap, rows of vegetables, and a washing line with clothes
    const GM = new THREE.Matrix4().makeRotationY(0.5).setPosition(-24.2, TOP, -1.2), gp = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(GM);
    for (let k = 0; k <= 26; k++) {
      const per = k / 26 * 8.4; let x, z;
      if (per < 2.6) { x = -1.3 + per; z = 3.0; } else if (per < 4.2) { x = 1.3; z = 3.0 - (per - 2.6); } else if (per < 5.8) { x = -1.3; z = 3.0 - (per - 4.2); } else { continue; }
      if (Math.abs(x) < 0.3 && z > 2.9) continue;   // the gate
      const p = gp(x, z); Wd.push(part(new THREE.BoxGeometry(0.05, 0.32, 0.05), 0xefe7d8, { x: p.x, y: TOP + 0.16, z: p.z }));
    }
    for (let row = 0; row < 3; row++) { const p = gp(-0.6 + row * 0.6, 2.0); Wd.push(part(new THREE.BoxGeometry(0.34, 0.06, 1.1), 0x6b5240, { x: p.x, y: TOP + 0.03, z: p.z, ry: 0.5, n: 0.15 }));
      for (let k = 0; k < 4; k++) { const q = gp(-0.6 + row * 0.6, 1.55 + k * 0.3); Wd.push(part(new THREE.IcosahedronGeometry(0.09, 0), [0x6fa05a, 0x8fbb6c, 0x7cad62][(row + k) % 3], { x: q.x, y: TOP + 0.12, z: q.z, n: 0.12 })); } }
    { const a = gp(1.8, 0.6), b = gp(1.8, 2.6); [a, b].forEach((p) => Wd.push(part(new THREE.CylinderGeometry(0.03, 0.035, 0.9, 5), WOOD, { x: p.x, y: TOP + 0.45, z: p.z })));
      Wd.push(part(new THREE.TubeGeometry(new THREE.LineCurve3(a.clone().setY(TOP + 0.85), b.clone().setY(TOP + 0.85)), 2, 0.008, 3), ROPE, {}));
      [0xe8a7b4, 0xfff4d6, 0x9cc4b8, 0xb7a3d6].forEach((c, i) => { const p = a.clone().lerp(b, 0.2 + i * 0.2); Wd.push(part(new THREE.BoxGeometry(0.03, 0.22, 0.2), c, { x: p.x, y: TOP + 0.73, z: p.z, ry: 0.5 })); }); }
    // stepping stones from the quay's end to the garden gate
    { const from = new THREE.Vector3(-19.4, 0, 2.6), to = gp(0, 3.3); for (let k = 0; k <= 9; k++) { const p = from.clone().lerp(to, k / 9); Wd.push(part(new THREE.CylinderGeometry(0.17, 0.19, 0.02, 7), 0xcfc6b2, { x: p.x + Math.sin(k * 1.7) * 0.08, y: TOP + 0.008, z: p.z, n: 0.1 })); } }
    // a rowing boat turned over on the shore, with lobster pots stacked beside it
    Wd.push(part(new THREE.SphereGeometry(0.55, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x7fb3ad, { x: -29.5, y: TOP, z: 3.7, sx: 1.6, sy: 0.45, sz: 0.65, ry: 0.2, n: 0.1 }));
    Wd.push(part(new THREE.BoxGeometry(1.7, 0.04, 0.06), 0xc46f63, { x: -29.5, y: TOP + 0.08, z: 3.36, ry: 0.2 }));
    [[-27.6, 3.7, 0], [-27.15, 3.75, 0], [-27.38, 3.72, 0.3]].forEach(([x, z, up], i) => { Wd.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.28, 8, 1), 0xb08a5e, { x, y: TOP + 0.14 + up, z, n: 0.18, ns: 9 })); Wd.push(part(new THREE.TorusGeometry(0.2, 0.015, 3, 10), 0x6b5240, { x, y: TOP + 0.24 + up, z, rx: Math.PI / 2 })); });
    // a bench and a lamp at the quay's end, looking out to sea
    Wd.push(part(new THREE.BoxGeometry(0.9, 0.05, 0.3), WOOD, { x: -20.4, y: TOP + 0.3, z: 3.6 }), part(new THREE.BoxGeometry(0.9, 0.24, 0.04), WOOD, { x: -20.4, y: TOP + 0.48, z: 3.44 }));
    [-0.38, 0.38].forEach((dx) => Wd.push(part(new THREE.BoxGeometry(0.05, 0.3, 0.26), DARKWOOD, { x: -20.4 + dx, y: TOP + 0.15, z: 3.6 })));
    Wd.push(part(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 0x4c5a55, { x: -21.2, y: TOP + 0.6, z: 3.5 }), part(new THREE.ConeGeometry(0.13, 0.12, 6), 0x4c5a55, { x: -21.2, y: TOP + 1.32, z: 3.5 }));
    LG.push(part(new THREE.BoxGeometry(0.12, 0.14, 0.12), 0xffd27a, { x: -21.2, y: TOP + 1.2, z: 3.5, n: 0 }));
    // a copse on the hills and a few trees about, clear of the cottage, its garden and the path
    const clearOfHome = (x, z) => Math.hypot(x + 24.2, z + 1.2) > 3.4 && Math.hypot(x + 21.8, z - 1.5) > 2.2;
    for (let i = 0, k = 0; i < 500 && k < 30; i++) {
      const near = k < 6, x = near ? LR(-30, -20.5) : LR(-62, -26), z = near ? LR(-4.5, 2.6) : LR(-34, -4);
      if (!clearOfHome(x, z) || (x > -31 && z > 2.0 && x < -26.5)) continue;
      k++; const y0 = TOP + hillY(x, z), hh = LR(0.6, 1.0); copse.push([x, z, y0, hh]); const c = [[0x6fa05a, 0x7cad62], [0x5d8f4f, 0x6fa05a], [0xe8a7b4, 0xf0c2c0], [0x7fae5e, 0x9cc479]][k % 4];
      Wd.push(part(new THREE.CylinderGeometry(0.07, 0.1, hh, 5), 0x6e5745, { x, y: y0 + hh / 2, z }), part(new THREE.IcosahedronGeometry(LR(0.5, 0.75), 0), c[0], { x, y: y0 + hh + 0.35, z, n: 0.12 }), part(new THREE.IcosahedronGeometry(0.4, 0), c[1], { x: x + 0.25, y: y0 + hh + 0.65, z: z - 0.1, n: 0.12 }));
    }
    // sheep grazing on the nearest hill
    [[-31, -11.5, 0.4], [-29.6, -12.8, 2.4], [-33.2, -10.6, 1.2]].forEach(([x, z, r]) => { const y0 = TOP + hillY(x, z);
      Wd.push(part(new THREE.IcosahedronGeometry(0.28, 1), 0xf4f0e6, { x, y: y0 + 0.3, z, sx: 1.3, sz: 0.9, ry: r, n: 0.08 }), part(new THREE.SphereGeometry(0.11, 6, 5), 0x3a3230, { x: x + Math.cos(r) * 0.36, y: y0 + 0.3, z: z - Math.sin(r) * 0.36 }));
      [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.1], [0.15, 0.1]].forEach(([a, b]) => Wd.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 4), 0x3a3230, { x: x + a * Math.cos(r) + b * Math.sin(r), y: y0 + 0.09, z: z - a * Math.sin(r) + b * Math.cos(r) }))); });
    // flowers and tufts in the grass, thicker near the cottage
    for (let i = 0; i < 220; i++) { const near = i < 90, x = near ? LR(-28, -19.6) : LR(-50, -19.6), z = near ? LR(-4, 4.2) : LR(-16, 4.2); if (!clearOfHome(x, z) && near && Math.hypot(x + 24.2, z + 1.2) < 1.3) continue; Wd.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55, 0xe8a7b4, 0xf5d36b, 0xb7a3d6][i % 6], { x, y: TOP + hillY(x, z) + 0.08, z })); }
    bake(LG, world, { mat: glow(0xffd890, 2.2), cast: false, receive: false });
    for (let x = -19.6; x > -62; x -= LR(1.2, 2.4)) Wd.push(part(new THREE.DodecahedronGeometry(LR(0.25, 0.55), 0), [0x9a9a92, 0x8a8a84, 0xa7a79e][Math.floor(LR(0, 3))], { x, y: TOP - 0.15, z: FRONT + E + LR(-0.1, 0.25), rx: LR(0, 3), n: 0.12 }));
    // paving lines across the quay, so walking along it shows movement
    for (let x = QX0 + 0.5; x < QX1; x += 0.9) Wd.push(part(new THREE.BoxGeometry(0.03, 0.01, E - 0.2), 0xa39c8c, { x, y: TOP + 0.005, z: FRONT + E / 2 - 0.1 }));
    // a kerb of edge stones along the new edge, and a few iron bollards for mooring
    Wd.push(part(new THREE.BoxGeometry(QX1 - QX0, 0.08, 0.22), 0xa79f8f, { x: (QX0 + QX1) / 2, y: TOP + 0.04, z: FRONT + E - 0.11, n: 0.1 }));
    Wd.push(part(new THREE.BoxGeometry(BX1 - BX0, 0.08, 0.22), 0xa79f8f, { x: (BX0 + BX1) / 2, y: TOP + 0.04, z: FRONT + E - 0.11, n: 0.1 }));
    for (let x = QX0 + 2.2; x < QX1 - 0.5; x += 3.4) Wd.push(part(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 8), 0x4c5a55, { x, y: TOP + 0.11, z: FRONT + E - 0.35 }));
    // (#350) grey rocks along the green's shore, at the back (z -16) and the right-hand side (x -5), like the town's coast:
    // each sits on the edge, half on the grass and half in the water, with gaps between (about 0.9) to stand in and
    // look out. They are kept in GREEN_ROCKS for walking round them.
    { const rr = mulberry32(350), RR = (a, b) => a + rr() * (b - a), ROCKC = [0x9aa39a, 0xa9b0a4, 0x8f978f];
      const put = (x, z, sz) => { GREEN_ROCKS.push([x, z, sz]); Wd.push(part(new THREE.DodecahedronGeometry(sz, 0), ROCKC[Math.floor(rr() * 3)], { x, y: TOP - 0.18, z, rx: RR(0, 3), ry: RR(0, 3), sy: 0.8, n: 0.15 })); };
      for (let x = QX0 + 0.5; x < LX1 - 0.6; x += RR(1.6, 2.1)) put(x, LZ1 - RR(0.05, 0.2), RR(0.32, 0.55));
      for (let z = LZ1 + 0.4; z < LZ0 - 0.8; z += RR(1.6, 2.1)) put(LX1 + RR(0.05, 0.2), z, RR(0.32, 0.55)); }
    bake(Wd, world, { mat: worldMat, cast: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(200, 80).rotateX(-Math.PI / 2), seaMat); front.position.set(0, -0.06, FRONT + 40); world.add(front); seaFront = front;
    // the open sea in front isn't empty (#268): two boats moored along the quay's edge, a fishing boat at anchor with
    // someone aboard, and tall ships passing further out. They ride the same little waves as the harbour's boats.
    // The moored boats lie clear of the quay wall and of each other; the ships keep far out.
    const moored = [boat(-14.6, FRONT + E + 0.5, 0.02, 0x9d8ab8), boat(-7.6, FRONT + E + 0.52, -0.03, 0xf5d36b)];
    // (#474, the owner: he looked out of proportion and "cut in half in between the sails") the fishing boat is 1.3
    // times the size, so a grown-up fits in it, and he stands at the stern, clear of the mast and the sail
    // (the sail runs from the mast towards the bow, x -0.03 to 0.47); he stays his own size (PH * 0.75)
    const BS = 1.3, anchored = boat(-11.5, FRONT + E + 6.5, 0.5, 0x7fb3ad); anchored.scale.setScalar(BS);
    const aboard = villager('boatman', PH * 0.75 / BS); aboard.position.set(-0.4, 0.155, 0); aboard.rotation.y = 1.25; anchored.add(aboard);
    fishBoat = { boat: anchored, aboard, away: [-11.5, FRONT + E + 6.5, 0.5], homeAt: [-10.3, FRONT + E + 0.6, 0.0] };
    [...moored, anchored].forEach((b) => world.add(b));
    [[-30, FRONT + 18, 1.0, 0.16, 2], [2, FRONT + 24, 1.1, -0.1, 0], [22, FRONT + 15, 0.9, 0.12, 1]].forEach(([x, z, sc, sp, k]) => tallShip(x, z, sc, sp, k, world));
    // low green islands on the horizon, so the sea has a far shore
    const IS = [];
    [[-46, 52, 9, 2.2], [-12, 60, 6, 1.6], [26, 55, 11, 2.6], [58, 48, 7, 1.8]].forEach(([x, z, r, h], i) => {
      IS.push(part(new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), [0x7fae5e, 0x8fbb6c, 0x84b363, 0x7aa65c][i], { x, y: -0.1, z, sy: h / r, sz: 0.55, n: 0.14 }));
      IS.push(part(new THREE.SphereGeometry(r * 0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x6f9a52, { x: x + r * 0.3, y: -0.1, z: z - 1, sy: (h * 1.3) / (r * 0.55), sz: 0.6, n: 0.14 }));
    });
    bake(IS, world, { mat: worldMat, cast: false });
  }
  // ---------- walking about the quay (#341, step 3 of open walking; the owner's picks: area B) ----------
  // Open walking, as on the hill and in the grove, with the same calm pace, easing and camera: the quay out to its edge
  // stones, the green behind it, and the land past the quay's far end (the cottage and its garden, the stepping stones,
  // the bench, the shore with the upturned boat), as far as the foot of the hills. Never off an edge into the water.
  const EDGE = FRONT + 2.6;    // the quay's new edge while walking (and the land's shore, in line with it)
  // the quay, the green and the land, each overlapping the next a little so there's no seam between them
  // (#350) the green is walked right out to its shore at the back and the right-hand side (the rocks keep you on it)
  // (#361) on the quay you stop on the paving, just short of the raised edge stones (a boot used to sink into them)
  const AREA = [[QX0 - 0.6, QX1, LZ0, EDGE - 0.25], [QX0 - 0.6, LX1 - 0.1, LZ1 + 0.1, LZ0 + 0.6], [-34, QX0 - 0.05, -8, EDGE], [QX0 - 0.6, QX0 + 0.6, -8, EDGE - 0.25]];
  // (#361) the land stops at the foot of the hills, as meant: on their low-poly slopes you stood a little above the ground
  const onFloor = (x, z, pad) => !(x < QX0 && hillAt(x - pad, z - pad) + hillAt(x - pad, z) + hillAt(x, z - pad) > 0) && AREA.some(([x0, x1, z0, z1]) => x >= x0 + pad && x <= x1 - pad && z >= z0 + pad && z <= z1 - pad);
  const groundAt = (x, z) => TOP + (x < QX0 ? hillAt(x, z) : 0);
  // what the walker goes round, at its real size, and how tall it is for the camera
  const SHAPES = [];
  const sc = (x, z, r, h) => SHAPES.push({ kind: 'c', x, z, r, y0: -20, y1: TOP + h });
  const sb = (x, z, hx, hz, h, ry = 0) => SHAPES.push({ kind: 'b', x, z, hx, hz, ry, y0: -20, y1: TOP + h });
  const sl = (ax, az, bx, bz, r, h) => SHAPES.push({ kind: 's', ax, az, bx, bz, r, y0: -20, y1: TOP + h });
  // people stand where they are, kept a little further from the camera so it never sees into anyone (#338)
  const personAt = (o, r = 0.27) => SHAPES.push({ kind: 'c', body: true, get x() { return o.position.x; }, get z() { return o.position.z; }, r, y0: -20, get y1() { return o.position.y + 1.1; } },
    { kind: 'c', get x() { return o.position.x; }, get z() { return o.position.z; }, r: r + 0.18, y0: -20, get y1() { return o.position.y + 1.3; }, cam: true, person: true });
  [keeper.g, stallholder, ...customers, rodFisher, porter, carter, officer].forEach((o) => personAt(o));
  sc(POND.x, POND.z, POND_R + 0.17, 0.08); personAt(kid, 0.2); SHAPES.slice(-2).forEach((sh) => Object.defineProperty(sh, 'off', { get: () => !kidOut }));   // (#342) the duck pond is water, walked round; the child with the kite
  // on the quay: the stall, crates, barrels, the lone crate, the bucket, posts, the nets' posts and stool, the rope, the cart
  sb(-6.6, -0.9, 1.17, 0.7, 1.7);
  sc(-9.6, 1.3, 0.22, 0.4); sb(-9.18, 0.8, 0.22, 0.2, 0.45, -0.3);
  sc(-4.4, -1.7, 0.18, 0.4); sc(-4.8, -1.45, 0.18, 0.4); sb(-5.0, -1.8, 0.2, 0.16, 0.4, 0.3); sb(-3.4, -1.55, 0.2, 0.16, 0.35, 0.4); sc(-2.65, -2.0, 0.16, 0.3);
  [[-2.5, -0.3], [-8.6, -1.2], [-6.0, -2.75], [-11.0, -2.75], [-15.5, -2.75]].forEach(([x, z]) => sc(x, z, 0.07, 1.4));
  [[-10.7, -0.55], [-9.3, -0.55]].forEach(([x, z]) => sc(x, z, 0.06, 1.3));
  sc(-9.1, 0.05, 0.17, 0.4); sc(-11.2, 0.6, 0.28, 0.2); sc(QX1 - 0.4, -0.4, 0.14, 0.35);
  for (let x = QX0 + 2.2; x < QX1 - 0.5; x += 3.4) sc(x, EDGE - 0.35, 0.11, 0.25);
  sb(-12.2, 1.0, 0.45, 0.33, 0.6);
  // on the green: the net loft, the cottage, the boathouse, the gear against their walls, the drying nets' posts, trees
  sb(-8.2, -4.6, 0.87, 0.76, 2.6); sb(-13, -5.0, 0.89, 0.67, 2.2, -0.08); sb(-16.8, -4.6, 1.12, 0.82, 2.3, -0.05);
  sb(-15.05, -4.6, 0.66, 0.78, 1.3); sb(-9.4, -4.58, 0.4, 0.74, 1.8);
  [[-6.99, -4.31], [-6.99, -5.23]].forEach(([x, z]) => sc(x, z, 0.06, 1.5));
  [[-10.6, -7.5], [-6.4, -8.2], [-14.6, -9.2], [-18, -8], [-11.5, -12], [-7, -13], [-16, -13.5]].forEach(([x, z]) => sc(x, z, 0.46, 1.4));   // (#350: the back three too, now that you can walk there)
  GREEN_ROCKS.forEach(([x, z, sz]) => sc(x, z, sz * 0.9, sz * 0.6));   // the shore's rocks (#350)
  // on the land: the cottage, its garden fence (with the gate), the vegetable rows, the washing line, the boat, the pots,
  // the bench and lamp, and the trees
  { const GM = new THREE.Matrix4().makeRotationY(0.5).setPosition(-24.2, 0, -1.2), gp = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(GM);
    const c0 = gp(0, 0); sb(c0.x, c0.z, 0.99, 0.72, 2.2, 0.5);
    const fence = [[[-1.3, 3.0], [-0.3, 3.0]], [[0.3, 3.0], [1.3, 3.0]], [[1.3, 3.0], [1.3, 1.4]], [[-1.3, 3.0], [-1.3, 1.4]]];
    fence.forEach(([a, b]) => { const A = gp(...a), B = gp(...b); sl(A.x, A.z, B.x, B.z, 0.05, 0.35); });
    for (let row = 0; row < 3; row++) { const q = gp(-0.6 + row * 0.6, 2.0); sb(q.x, q.z, 0.17, 0.55, 0.2, 0.5); }
    const w0 = gp(1.8, 0.6), w1 = gp(1.8, 2.6); sl(w0.x, w0.z, w1.x, w1.z, 0.12, 0.9); }
  sb(-29.5, 3.7, 0.9, 0.38, 0.3, 0.2); sc(-27.38, 3.72, 0.45, 0.5); sb(-20.4, 3.6, 0.46, 0.17, 0.6); sc(-21.2, 3.5, 0.07, 1.4);
  copse.forEach(([x, z, y0, hh]) => SHAPES.push({ kind: 'c', x, z, r: 0.62, y0: -20, y1: y0 + hh + 1.1 }));
  // (#454) more life while walking about: gulls that lift off, shoals that scatter, petals that fall, and more company
  // (shoppers who come and go, a sweeper, two neighbours chatting, an old couple on the bench, a fisher mending a net)
  const life = createQuayLife({ world, TOP, PH, shapes: SHAPES, groundAt, camera, perched,
    me: () => me(),
    // who the walking people wait for: you, the stroller, and the cat when it's up and about
    others: () => [{ x: walkerGroup.position.x, z: walkerGroup.position.z, r: 0.2 }, { x: stroller.position.x, z: stroller.position.z, r: 0.25 }, ...(catT >= 0 || hello.st !== 'home' ? [{ x: cat.position.x, z: cat.position.z, r: 0.14 }] : [])],
    // a little shoal just off the quay's edge at four places, clear of the moored boats (x -14.6 and -7.6, 0.7 either way)
    edgeSpots: [[-17.8, EDGE + 0.75, -0.035], [-12.0, EDGE + 0.8, -0.035], [-4.9, EDGE + 0.75, -0.035], [QX1 + 0.7, 3.3, -0.035]],
    // the pink trees: two on the green, and the pink ones in the copse on the land
    pinkTrees: [[-10.6, -7.5, TOP + 0.85, 0.5], [-7, -13, TOP + 1.09, 0.5], ...copse.filter((_, i) => (i + 1) % 4 === 2).map(([x, z, y0, hh]) => [x, z, y0 + hh + 0.35, 0.62])],
    ring: (x, z, size) => { ring(x, z, size); rings[rings.length - 1].m.position.y = -0.04; },
    // (#455) the day's rhythm, the visitors and neighbours of the day
    getKey, isOpen, childLook, rebuild: () => walk.rebuild(), lamps, nightNow: () => night, fishingBoat: fishBoat });
  window.__quayLife = life;
  // (#455) the weather of the day: puddles on the quay's paving, a rainbow far out over the sea, mist lying low over the
  // water and the far land (never on the paths)
  const weather = createWeather({ scene, camera, groundAt, salt: 2,
    puddles: [[-16.2, 3.75, 0.3, 0.3], [-11.6, 3.95, 0.24, -0.5], [-5.3, 3.6, 0.28, 0.9], [-13.3, -0.25, 0.2, 0.2], [-3.6, 1.95, 0.24, -0.2], [-17.6, 0.6, 0.22, 0.6]],
    rainbow: { x: -8, y: -2, z: 42, r: 19 },
    mistSpots: [[-30, 0.5, 9, 9], [-20, 0.45, 12, 10], [-9, 0.5, 10, 9], [1, 0.45, 13, 10], [12, 0.5, 9, 9], [-26, 0.6, 19, 12], [-6, 0.6, 21, 12], [14, 0.6, 18, 12],
      [-42, 1.6, -6, 11], [-55, 2.2, -14, 12], [-40, 1.4, 2, 9], [2, 0.4, 0.4, 6], [-34, 0.5, 7, 8]],
    waterRing: (x, z, size) => { ring(x, z, size); rings[rings.length - 1].m.position.y = -0.04; },
    onWater: (x, z) => z > EDGE + 0.3 || (x > QX1 + 0.3 && x < BX0 - 0.3 && z > -1.8) });
  window.__quayWeather = weather;   // for checking: life.check() measures every route; life.test reaches the walk and the cat
  // the visitor's own walker, as chosen on the intro card (#333)
  const walkerGroup = new THREE.Group(); walkerGroup.visible = false; scene.add(walkerGroup);
  let myLook = null, walkerBody = null;
  function dressWalker(w) {
    myLook = w; if (walkerBody) walkerGroup.remove(walkerBody);
    const wk = makeWalker(personOf(w), SCALE); walkerBody = wk.g; walkerBody.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.self = true; } });
    walkerGroup.add(walkerBody); walkerGroup.userData.gait = wk.gait; walkerGroup.userData.stride = wk.stride;
  }
  dressWalker(READY[0]);
  // the villager strolling the stepping stones on the green, and the cat when it trots off, are kept clear of
  const walk = createOpenWalk({ camera, controls, shapes: SHAPES, bounds: { x0: -34.5, x1: QX1 + 0.3, z0: -16.4, z1: EDGE + 0.2 }, groundAt, walker: walkerGroup,
    eye: () => eyeOf(myLook), speed: 1.4, radius: 0.19, floor: onFloor,
    movers: () => [{ x: stroller.position.x, z: stroller.position.z, r: 0.25 }, ...(catT >= 0 || hello.st !== 'home' ? [{ x: cat.position.x, z: cat.position.z, r: 0.14 }] : []), ...life.movers()] });
  // the cat, sitting at home by the barrels, is gone round like anything else. Until it has had the fisher's first fish, its
  // whole route to the bucket (home, along z -1.12 in front of the lone crate, then down beside the bucket) is kept clear
  // too, so nobody is standing on it when it trots over (the fisher's chat spot was on it at first)
  let catDone = false;
  SHAPES.push({ kind: 'c', x: -4.55, z: -1.12, r: 0.16, y0: -20, y1: TOP + 0.4 },
    { kind: 's', ax: -4.55, az: -1.12, bx: -2.95, bz: -1.12, r: 0.16, y0: -20, y1: TOP + 0.4, get off() { return catDone; } },
    { kind: 's', ax: -2.95, az: -1.12, bx: -2.97, bz: -1.9, r: 0.16, y0: -20, y1: TOP + 0.4, get off() { return catDone; } });
  // where the visitor is, for those who turn to look at them (through your own eyes, that's the camera)
  const me = () => (walk.on ? walkerGroup.position : camera.position);
  const planks = null;
  const _head = new THREE.Vector3();
  // who's here: the Netmender, and four people who can be talked to (their words come from the lesson file)
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const roamSpots = {};
  // each tap area covers the whole person, head to boots (#268: tapping the stallholder's head missed)
  function spot(id, follow, r = 0.3, y = 0.68, len = 0.85) {
    const hit = new THREE.Mesh(len ? new THREE.CapsuleGeometry(r, len, 3, 8) : new THREE.SphereGeometry(r, 8, 6), pickMat); hit.position.y = y; hit.userData.roam = id; follow.add(hit);
    roamSpots[id] = { id, follow, off: new THREE.Vector3(0, 0.95, 0), hit, near: 0.5, pos: new THREE.Vector3() };
  }
  spot('keeper', keeper.g, 0.36, 0.7, 0.8);
  spot('stallholder', stallholder); spot('customer', customers[0]); spot('fisher', rodFisher); spot('officer', officer);
  spot('kite', kid);   // (#343) the girl with the kite can be talked to, like the children on the hill
  roamSpots.kite.face = 0.62;   // a child's face is lower
  // (#461) the quay's new people, one line each. Where a few belong together (the chatting pair, the old couple, the
  // picnic) each of them can be tapped, all under one name. Someone not out now is hidden, and so is their tap area.
  const moreHits = [];
  life.talkers.forEach(({ id, gs, child }) => {
    if (child) spot(id, gs[0], 0.22, 0.42, 0.4); else spot(id, gs[0]);
    if (child) roamSpots[id].face = 0.62;
    gs.slice(1).forEach((g) => { const h = roamSpots[id].hit.clone(); g.add(h); moreHits.push(h); });
  });
  const ROAM_KEEPER = keeperAt(-13.6);
  // #268: when you talk to someone they turn to face you; as you walk past (within about 3), they turn your way a
  // little, and turn back once you've gone. The cat's head follows you. Only while walking.
  const angTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  let attendId = null;
  const ATTEND = [['stallholder', stallholder], ['customer', customers[0]], ['fisher', rodFisher], ['officer', officer], ['kite', kid]].map(([id, o]) => ({ id, o, rest: o.rotation.y, env: 0 }));
  ATTEND.push({ id: 'cat', o: catHead, rest: 0, env: 0, head: true });
  const _wp = new THREE.Vector3();
  function attendUpdate(dt) {
    const cp = me();
    for (const a of ATTEND) {
      if (a.head && (catT >= 0 || hello.st !== 'home')) { a.env = 0; continue; }   // busy with the fisher's first fish, or saying hello
      a.o.getWorldPosition(_wp);
      const d = Math.hypot(cp.x - _wp.x, cp.z - _wp.z);
      // the fisher keeps her eyes on her line while she reels a fish in, and turns back to it when a bite is due even if
      // you're standing beside her (with open walking you can, #341; she used to wait for you to walk away first)
      const due = fishing.on && attendId !== 'fisher' && (fishing.t >= 0 || fishing.pending || fishing.next <= 0);
      const goal = a.id === 'fisher' && due ? 0 : attendId === a.id ? 1 : d < 3.2 ? 0.7 * smooth((3.2 - d) / 1.2) : 0;
      a.env += (goal - a.env) * Math.min(1, dt * (goal > a.env ? 2.6 : 1.4));
      const base = a.id === 'customer' ? a.o.rotation.y : a.rest;   // the customer keeps her own small sway underneath
      let want = Math.atan2(cp.x - _wp.x, cp.z - _wp.z);
      if (a.head) want = clamp(Math.atan2(Math.sin(want - cat.rotation.y - Math.PI / 2), Math.cos(want - cat.rotation.y - Math.PI / 2)), -1.2, 1.2);
      a.o.rotation.y = a.env > 0.002 ? angTo(base, want, a.env) : base;
    }
  }
  // ---------- the fisher's three lost floats (stage 7 errand, #264) ----------
  // They bob on the water, part of the walking world, each clear of the boats (the harbour's two lie at z 0.4 and below;
  // the moored ones at z 5.3, beam ±0.23), of the quay and breakwater walls, of the shore rocks and of the anchored boat
  // (z 11.3). Tapped, a float spins on its wave; once the visitor is helping the fisher, it hops out of the water towards
  // them and is counted, and it stays away on later visits.
  // #275 (still too easy): each one is tucked away rather than out on open water, and they are a little smaller.
  //  0: against the quay's own end wall, just round the corner from where the walk ends: seen only by looking down over the edge
  //  1: behind the yellow moored boat, its sail hiding it from straight ahead (#274)
  //  2: among the rocks along the land's shore, half hidden behind a rock: it peeps out only from where you start,
  //     looking back along the shore (closer in it was hidden from everywhere; further out it was easy)
  // #341 (open walking, the owner's picks): 0 behind the yellow moored boat, as before; 1 caught in the nets drying
  // beside the net loft, hanging from their line; 2 among the shore rocks near the quay, tucked in between them so it
  // takes a little finding from the land as well as from the quay. Each is [x, z, height, hanging].
  const FLOAT_AT = [[-7.4, 5.9, -0.03, false], [-7.0, -4.75, TOP + 0.95, true], [-23.6, 5.6, -0.03, false]], FS = 1.0;   // (2: seen only from along the shore edge, looking along it: about 1 spot in 20)
  bake([part(new THREE.DodecahedronGeometry(0.42, 0), 0x9a9a92, { x: -22.8, y: TOP - 0.12, z: 5.0, rx: 0.7, n: 0.12 }), part(new THREE.DodecahedronGeometry(0.3, 0), 0x8a8a84, { x: -23.9, y: TOP - 0.18, z: 5.02, rx: 1.9, n: 0.12 }), part(new THREE.DodecahedronGeometry(0.34, 0), 0xa7a79e, { x: -23.4, y: TOP - 0.1, z: 4.98, rx: 1.2, n: 0.12 })], world, { mat: worldMat, cast: false });   // out far enough that the quay's kerb doesn't hide them
  const floatGeo = mergeGeometries([
    part(new THREE.SphereGeometry(0.1, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf4f0e6, { n: 0.05 }),
    part(new THREE.SphereGeometry(0.1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xd9604a, { n: 0.05 }),
    part(new THREE.TorusGeometry(0.1, 0.01, 4, 14), 0xf4f0e6, { rx: Math.PI / 2 }),
    part(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 5), 0xd9604a, { y: 0.16 }),
    part(new THREE.SphereGeometry(0.02, 5, 4), 0xf4f0e6, { y: 0.25 })
  ], false);
  const floats = FLOAT_AT.map(([x, z, y0, hang], i) => {
    const m = new THREE.Mesh(floatGeo, worldMat); m.position.set(x, y0, z); m.scale.setScalar(FS); world.add(m);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), pickMat); hit.userData.roam = 'float:' + i; m.add(hit);
    return { m, hit, x, z, y0, hang, p: i * 1.7, gone: false, spin: 0, hop: -1, to: new THREE.Vector3() };
  });
  const floatOf = (id) => (/^float(:\d)?$/.test(id) ? floats[+(id.split(':')[1] || 0)] : null);
  function updateFloats(t, dt) {
    for (const f of floats) {
      if (!f.m.visible) continue;
      // on the water it bobs; caught in the nets it just turns a little on its line
      let y = f.hang ? f.y0 : f.y0 + Math.sin(t * 1.6 + f.p) * 0.02;
      f.m.rotation.z = Math.sin(t * 1.1 + f.p) * (f.hang ? 0.06 : 0.12); f.m.rotation.x = Math.sin(t * 0.9 + f.p) * (f.hang ? 0.03 : 0.08);
      // the little surprise: it bobs up and spins on its wave
      if (f.spin > 0) { f.spin = Math.max(0, f.spin - dt / (reduced ? 2 : 1.2)); const k = Math.sin((1 - f.spin) * Math.PI); y += k * 0.1; f.m.rotation.y += dt * 8 * k; }
      // counted: it hops out of the water towards the visitor and is gone
      if (f.hop >= 0) {
        f.hop = Math.min(1, f.hop + dt / (reduced ? 2 : 1.2)); const k = smooth(f.hop);
        f.m.position.x = lerp(f.x, f.to.x, k); f.m.position.z = lerp(f.z, f.to.z, k);
        y = lerp(y, f.to.y, k) + Math.sin(k * Math.PI) * 0.8; f.m.scale.setScalar(FS * (1 - smooth(clamp((f.hop - 0.65) / 0.35, 0, 1))));
        if (f.hop >= 1) { f.hop = -1; f.m.visible = false; }
      }
      f.m.position.y = y;
    }
  }
  function floatSurprise(id) {
    const f = floatOf(id); if (!f || f.gone) return false;
    f.spin = 1; if (!f.hang) ring(f.x, f.z, 0.9); return true;
  }
  function collectFloat(id) {
    const f = floatOf(id); if (!f || f.gone) return;
    f.gone = true; f.hop = 0;
    // to just in front of the visitor, at hand height (your walker's hands, when you're seeing yourself)
    const at = walk.on && walk.mode === 'self' ? walkerGroup.position.clone().setY(walkerGroup.position.y + 0.92 - 0.35) : camera.position;
    f.to.copy(at).add(new THREE.Vector3(f.x - at.x, 0, f.z - at.z).setLength(0.4)); f.to.y = at.y - (at === camera.position ? 0.35 : 0);
  }
  // ---------- (#455) a curio, hidden somewhere different each visit ----------
  // Its hiding spots (each on the ground, clear of anything solid, and somewhere you can walk up to): by the bench's
  // leg at the quay's end, among the lobster pots by the upturned boat, at the foot of the pink tree on the green, by
  // the duck pond's stones, behind the boathouse, by the net loft's gear, beside a bollard at the quay's edge, and at the
  // land's shore past the rowing boat. Nothing marks it; it never sparkles.
  const CURIO_SPOTS = [[-19.92, 3.28], [-26.88, 3.4], [-10.05, -7.05], [-14.7, -7.95], [-16.3, -5.72], [-9.98, -3.72], [-13.05, 4.32], [-31.3, 4.42]];
  const curioG = new THREE.Group(); curioG.visible = false; world.add(curioG);
  const curioHit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), pickMat); curioHit.userData.roam = 'curio:0'; curioHit.position.y = 0.1; curioG.add(curioHit);
  let curioNow = null, curioMesh = null, curioHop = -1; const curioFrom = new THREE.Vector3(), curioTo = new THREE.Vector3();
  function setCurio(finds, found) {
    if (curioMesh) { curioG.remove(curioMesh); curioMesh.geometry.dispose(); curioMesh = null; }
    const pick = pickCurio(finds, found, CURIO_SPOTS); curioNow = pick && pick.curio; curioHop = -1;
    curioG.visible = !!pick; curioG.scale.setScalar(1);
    if (!pick) return;
    const [x, z] = pick.spot; curioG.position.set(x, groundAt(x, z), z); curioG.rotation.y = Math.random() * Math.PI * 2;
    curioMesh = bake(CURIO_PARTS[pick.curio.id](), curioG, { mat: worldMat, cast: false }); curioMesh.scale.setScalar(1.15);
  }
  // picked up: it hops into your hands (your walker's, when you see yourself) and is gone into the notebook
  function takeCurio() {
    if (!curioNow || curioHop >= 0) return null;
    const c = curioNow; curioNow = null; curioHop = 0; curioFrom.copy(curioG.position);
    const at = walk.on && walk.mode === 'self' ? walkerGroup.position.clone().setY(walkerGroup.position.y + 0.92 - 0.35) : camera.position.clone().setY(camera.position.y - 0.35);
    curioTo.copy(at).add(new THREE.Vector3(curioFrom.x - at.x, 0, curioFrom.z - at.z).setLength(0.35));
    return c;
  }
  function updateCurio(dt) {
    if (curioHop < 0) return;
    curioHop = Math.min(1, curioHop + dt / (reduced ? 2 : 1.1)); const k = smooth(curioHop);
    curioG.position.lerpVectors(curioFrom, curioTo, k); curioG.position.y += Math.sin(k * Math.PI) * 0.6;
    curioG.scale.setScalar(Math.max(0.001, 1 - smooth(clamp((curioHop - 0.6) / 0.4, 0, 1))));
    if (curioHop >= 1) { curioHop = -1; curioG.visible = false; }
  }
  // floats found on an earlier visit stay found
  function setFound(thing, list) {
    if (thing !== 'float') return;
    floats.forEach((f, i) => { f.gone = list.includes('float:' + i); f.m.visible = !f.gone; f.hop = -1; f.spin = 0; f.m.scale.setScalar(FS); f.m.position.set(f.x, f.y0, f.z); });
  }

  // ---------- the floats errand's reward (#273, the owner's pick A): the fisher finally catches a fish ----------
  // Once her floats are back, her line twitches, she leans back and reels in, and a fish arcs over her shoulder into
  // the bucket behind her; then every so often while the visitor walks the quay, she catches another. The first catch
  // waits until the visitor has said goodbye and she has turned back to the water. Her bucket stands on the quay just
  // behind her right side (x -2.65, z -2.0): clear of the lamp post (-2.5, -0.3), the barrels (x -4.4 and beyond), the
  // porter's route (z 1.6 and up) and the Netmender's spots along z 1.0. The fish's arc rises well over her head.
  rodFisher.rotation.order = 'YXZ';   // so leaning back tips her in her own frame, whichever way she has turned
  const BUCKET = new THREE.Vector3(-2.65, TOP, -2.0);
  const bucketG = new THREE.Group(); bucketG.position.copy(BUCKET); bucketG.rotation.y = 0.6; scene.add(bucketG);
  bake([part(new THREE.CylinderGeometry(0.13, 0.1, 0.22, 10, 1, true), 0x8a93a0, { y: 0.11, n: 0.06 }), part(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10), 0x6f7884, { y: 0.01 }),
    part(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 10), 0x4f7d86, { y: 0.16 }), part(new THREE.TorusGeometry(0.13, 0.012, 4, 12), 0x9aa3ae, { y: 0.22, rx: Math.PI / 2 }),
    part(new THREE.TorusGeometry(0.125, 0.008, 3, 10, Math.PI), 0x5a5048, { y: 0.22 })], bucketG);
  // fish tails poking up out of the water in the bucket, one for each catch (up to three)
  const tails = [0, 1, 2].map((i) => {
    const m = bake([part(new THREE.ConeGeometry(0.02, 0.08, 4), 0xa9bcc6, { y: 0.04, rz: Math.PI }), part(new THREE.ConeGeometry(0.045, 0.05, 4), 0x9fb8c4, { y: 0.09, sz: 0.3 })], bucketG);
    m.position.set(Math.cos(i * 2.1) * 0.05, 0.14, Math.sin(i * 2.1) * 0.05); m.scale.setScalar(1.7); m.rotation.set(0.3 * Math.cos(i * 2.1), i * 1.3, 0.3 * Math.sin(i * 2.1)); m.visible = false; return m;
  });
  const catchFish = new THREE.Group(); catchFish.visible = false; scene.add(catchFish);
  bake([part(new THREE.SphereGeometry(0.07, 7, 5), 0x9fb8c4, { sx: 1.6, sz: 0.6, n: 0.1 }), part(new THREE.ConeGeometry(0.06, 0.08, 4), 0x8aa4b2, { x: -0.15, rz: -Math.PI / 2, sz: 0.3 }),
    part(new THREE.SphereGeometry(0.013, 4, 3), 0x24372f, { x: 0.08, y: 0.02, z: 0.04 }), part(new THREE.SphereGeometry(0.013, 4, 3), 0x24372f, { x: 0.08, y: 0.02, z: -0.04 })], catchFish);
  const LINE_END = new THREE.Vector3(0.3, 0, 1.05);   // where her line meets the water, in her own frame (see makePerson's rod)
  const fishing = { on: false, t: -1, next: 0, pending: false, caught: 0, from: new THREE.Vector3(), to: BUCKET.clone().add(new THREE.Vector3(0, 0.3, 0)) };
  const showTails = () => tails.forEach((m, i) => { m.visible = i < fishing.caught; });
  function startCatch() {
    rodFisher.updateMatrixWorld(); fishing.from.copy(rodFisher.localToWorld(LINE_END.clone())); fishing.from.y = 0;
    fishing.t = 0; ring(fishing.from.x, fishing.from.z, 0.7);
  }
  function endCatch() { fishing.t = -1; rodFisher.rotation.x = 0; catchFish.visible = false; }
  function updateCatch(dt) {
    if (!fishing.on) return;
    const env = ATTEND.find((a) => a.id === 'fisher').env;
    if (fishing.t < 0) {
      if (attendId === 'fisher') return;
      fishing.next -= dt;
      if ((fishing.pending || fishing.next <= 0) && env < 0.15) { fishing.pending = false; startCatch(); }
      return;
    }
    fishing.t += dt / (reduced ? 1.6 : 1); const T = fishing.t;
    // 0 to 0.5 the line twitches; 0.5 to 1 she leans back and reels in; 0.6 to 1.7 the fish arcs into her bucket; then she settles
    rodFisher.rotation.x = T < 0.5 ? Math.sin(T * 40) * 0.02 : T < 1 ? -0.18 * smooth((T - 0.5) / 0.5) : -0.18 * (1 - smooth(clamp((T - 1) / 1.2, 0, 1)));
    const k = (T - 0.6) / 1.1;
    catchFish.visible = k > 0 && k < 1;
    if (catchFish.visible) {
      catchFish.position.lerpVectors(fishing.from, fishing.to, k); catchFish.position.y += Math.sin(k * Math.PI) * 1.4;
      catchFish.rotation.set(Math.sin(T * 14) * 0.5, Math.atan2(-(fishing.to.z - fishing.from.z), fishing.to.x - fishing.from.x), Math.cos(k * Math.PI) * 0.9);
    }
    if (k >= 1 && !fishing.landed) { fishing.landed = true; fishing.caught++; showTails(); if (fishing.first) { fishing.first = false; catT = 0; } }
    if (T >= 2.4) { endCatch(); fishing.landed = false; fishing.next = 14 + Math.random() * 8; }
  }
  /** the reward: on later visits her bucket already has a fish in it; when just earned, the first catch comes straight after */
  function setReward(id, on, now = false) {
    if (id !== 'fisher-catch') return;
    // the bucket starts empty: the cat ate the first fish (#274). Only a reward just earned has the cat come for it.
    fishing.on = on; fishing.caught = 0; fishing.pending = fishing.first = !!(on && now); fishing.next = 4 + Math.random() * 4;
    endCatch(); fishing.landed = false; showTails(); resetCat();
    catDone = !!(on && !now); walk.rebuild();
  }

  // ---------- the cat takes the fisher's first fish (#274) ----------
  // Only the very first catch: once it lands in the bucket, the harbour cat trots over from the barrels, reaches up to
  // the bucket's rim and takes the fish, carries it back to its spot and eats it there, then sits as before.
  // Its route, checked on paper and watched: from its spot (-4.55, -1.12) straight along to (-2.95, -1.12), passing in
  // front of the lone crate (-3.4, -1.55, which reaches z -1.34), then down to (-2.97, -1.9) beside the bucket's west side,
  // passing the crate's nearest corner (x -3.19) with 0.16 to spare; back the same way. It keeps 0.4 from the barrels
  // (-4.4, -1.7; radius 0.17), 0.9 from the lamp post (-2.5, -0.3) and 0.7 from the fisher (-2.25, -1.55); it stays inside
  // the quay's back edge (z -2.2) and behind the customers (z 0.3 and up), the porter's route (z 0.1 and up) and the
  // Netmender's spots (z 1.0). (A first try cut straight through the lone crate.)
  const CAT_HOME = cat.position.clone(), CAT_RY = cat.rotation.y, CAT_SIT_HEAD = catHead.position.clone();
  const CAT_PATH = [CAT_HOME, new THREE.Vector3(-2.95, TOP, -1.12), new THREE.Vector3(-2.97, TOP, -1.9)];
  const CAT_LEN = CAT_PATH[0].distanceTo(CAT_PATH[1]) + CAT_PATH[1].distanceTo(CAT_PATH[2]);
  const catFish = catchFish.clone(); catFish.scale.setScalar(0.75); catFish.visible = false; scene.add(catFish);
  let catT = -1;
  const yawTo = (d) => Math.atan2(-d.z, d.x);   // the cat faces along its own +x
  function catAt(k, back) {
    const pts = back ? [...CAT_PATH].reverse() : CAT_PATH; let d = clamp(k, 0, 1) * CAT_LEN;
    for (let i = 0; i < pts.length - 1; i++) { const L = pts[i].distanceTo(pts[i + 1]); if (d <= L || i === pts.length - 2) return { p: pts[i].clone().lerp(pts[i + 1], Math.min(1, d / L)), dir: pts[i + 1].clone().sub(pts[i]) }; d -= L; }
  }
  const WALKT = CAT_LEN / 0.7, C0 = 0.8, C1 = C0 + WALKT, C2 = C1 + 1.0, C3 = C2 + WALKT, C4 = C3 + 0.6, C5 = C4 + 5.0, C6 = C5 + 0.6;
  function resetCat() {
    catT = -1; cat.position.copy(CAT_HOME); cat.rotation.set(0, CAT_RY, 0); catSit.visible = true; catWalk.visible = false;
    catHead.position.copy(CAT_SIT_HEAD); catHead.rotation.set(0, 0, 0); catFish.visible = false; scene.add(catFish);
  }
  function updateCat(dt) {
    if (catT < 0) return;
    catT += dt / (reduced ? 1.6 : 1); const T = catT, turn = (to, r) => { cat.rotation.y = angTo(cat.rotation.y, to, Math.min(1, dt * r)); };
    const up = T >= C0 && T < C3;   // on its feet
    catSit.visible = !up; catWalk.visible = up;
    if (up) catHead.position.set(0.17, 0.21, 0); else catHead.position.copy(CAT_SIT_HEAD);
    if (T < C0) return;   // it has spotted the fish
    if (T < C1 || (T >= C2 && T < C3)) {   // trotting there, or back with the fish
      const back = T >= C2, a = catAt(smooth(back ? (T - C2) / WALKT : (T - C0) / WALKT), back);
      cat.position.copy(a.p); cat.position.y = TOP + (reduced ? 0 : Math.abs(Math.sin(T * 14)) * 0.012); cat.rotation.z = 0; turn(yawTo(a.dir), 8);
    } else if (T < C2) {   // at the bucket: it faces it, reaches up to the rim and takes the fish
      turn(yawTo(BUCKET.clone().sub(cat.position)), 6);
      cat.rotation.z = Math.sin(clamp((T - C1) / 1.0, 0, 1) * Math.PI) * 0.55;
      if (T >= C1 + 0.5 && !catFish.visible) {
        fishing.caught = Math.max(0, fishing.caught - 1); showTails();
        catHead.add(catFish); catFish.position.set(0.08, -0.04, 0); catFish.rotation.set(0, Math.PI / 2, 0); catFish.visible = true;
      }
    } else if (T < C4) {   // home again: it turns round and sits, the fish still in its mouth
      turn(CAT_RY, 8);
    } else if (T < C5) {   // it puts the fish down in front of its nose and eats, head dipping, until the fish is gone
      if (catFish.parent !== scene) {
        cat.rotation.y = CAT_RY; scene.add(catFish);
        catFish.position.set(CAT_HOME.x + Math.cos(CAT_RY) * 0.2, TOP + 0.03, CAT_HOME.z - Math.sin(CAT_RY) * 0.2); catFish.rotation.set(Math.PI / 2, CAT_RY, 0);
      }
      const e = (T - C4) / (C5 - C4);
      catHead.rotation.z = -0.6 - Math.abs(Math.sin(T * 5)) * 0.3; catHead.position.set(CAT_SIT_HEAD.x + 0.08, CAT_SIT_HEAD.y - 0.12, 0);
      catFish.scale.setScalar(0.75 * Math.max(0.05, 1 - e));
    } else if (T < C6) {   // done: it looks up, pleased
      catFish.visible = false; catFish.scale.setScalar(0.75); catHead.rotation.z = 0.25 * Math.sin((T - C5) / 0.6 * Math.PI);
    } else { resetCat(); catDone = true; walk.rebuild(); }
  }

  // ---------- the cat says hello (#454, the owner's pick 1.15) ----------
  // Once it has had the fisher's first fish, the harbour cat sometimes trots over when you stand near it a moment, winds
  // once round your walker's legs, and trots home again. Only at the quay's east end (x -6.4 and up, z 1.3 and down),
  // where the shoppers never walk; its way there and back is found round everything solid (as your walker's is, and the
  // cat is narrower), it never steps where your walker couldn't stand, and if you walk off it simply goes home.
  const hello = { st: 'home', path: null, i: 0, a: 0, dir: 1, turned: 0, next: 6, armed: true, still: 0, last: new THREE.Vector3(), wc: new THREE.Vector3() };
  const CAT_V = 0.6, CAT_R = 0.36;
  life.test = { get walk() { return walk; }, scene, camera, hello, duck, kiteDip, setCatDone: (v) => { catDone = v; walk.rebuild(); }, cat };
  function helloHome() { hello.st = 'home'; hello.path = null; resetCat(); }
  function helloGo(x, z, st) {
    const p = walk.findPath(cat.position.x, cat.position.z, x, z);
    if (!p || p.length < 2) return false;
    if (st === 'back') p.push([CAT_HOME.x, CAT_HOME.z]);
    hello.path = p; hello.i = 1; hello.st = st; return true;
  }
  function helloUpdate(dt) {
    const w = walkerGroup.position;
    hello.still = w.distanceTo(hello.last) < 0.01 ? hello.still + dt : 0; hello.last.copy(w);
    if (catT >= 0) return;
    const T = (hello.t = (hello.t || 0) + dt);
    if (hello.st === 'home') {
      hello.next -= dt; const d = Math.hypot(w.x - CAT_HOME.x, w.z - CAT_HOME.z);
      if (d > 4) hello.armed = true;
      if (!catDone || !hello.armed || hello.next > 0 || d > 2.6 || d < 0.7 || w.x < -6.4 || w.z > 1.3 || hello.still < 1.2 || attendId) return;
      hello.armed = false; hello.next = 40;
      if (Math.random() > 0.65) return;   // sometimes, not every time
      // the spot beside your walker nearest the cat, or a little round from it if that's taken
      const a0 = Math.atan2(CAT_HOME.z - w.z, CAT_HOME.x - w.x);
      for (const da of [0, 0.6, -0.6, 1.2, -1.2]) { const x = w.x + Math.cos(a0 + da) * CAT_R, z = w.z + Math.sin(a0 + da) * CAT_R;
        if (walk.free(x, z) && helloGo(x, z, 'go')) { hello.a = a0 + da; hello.wc.copy(w); catSit.visible = false; catWalk.visible = true; catHead.position.set(0.17, 0.21, 0); break; } }
      return;
    }
    const sp = CAT_V * (reduced ? 0.6 : 1);
    const faceTo = (dx, dz) => { cat.rotation.y = angTo(cat.rotation.y, Math.atan2(-dz, dx), Math.min(1, dt * 8)); };
    cat.position.y = TOP + (reduced ? 0 : Math.abs(Math.sin(T * 14)) * 0.012);
    if (hello.st === 'go' || hello.st === 'back') {
      if (hello.st === 'go' && w.distanceTo(hello.wc) > 0.3) { if (!helloGo(CAT_HOME.x, CAT_HOME.z, 'back')) helloHome(); return; }   // you've walked off
      const [tx, tz] = hello.path[hello.i], dx = tx - cat.position.x, dz = tz - cat.position.z, L = Math.hypot(dx, dz), step = sp * dt;
      if (L <= step) { cat.position.x = tx; cat.position.z = tz; if (++hello.i >= hello.path.length) { if (hello.st === 'back') { helloHome(); cat.rotation.y = CAT_RY; } else { hello.st = 'wind'; hello.turned = 0; hello.dir = 1; } } return; }
      cat.position.x += dx / L * step; cat.position.z += dz / L * step; faceTo(dx, dz); return;
    }
    // winding once round your walker's legs, rubbing along them (its side to you), never through anything
    if (w.distanceTo(hello.wc) > 0.3 || hello.turned > Math.PI * 1.8) { if (!helloGo(CAT_HOME.x, CAT_HOME.z, 'back')) helloHome(); return; }
    const da = hello.dir * sp / CAT_R * dt, na = hello.a + da, nx = hello.wc.x + Math.cos(na) * CAT_R, nz = hello.wc.z + Math.sin(na) * CAT_R;
    if (!walk.free(nx, nz)) { if (hello.dir === 1) hello.dir = -1; else hello.turned = 9; return; }
    hello.a = na; hello.turned += Math.abs(da);
    faceTo(nx - cat.position.x, nz - cat.position.z); cat.position.x = nx; cat.position.z = nz;
    catHead.rotation.z = Math.sin(T * 3) * 0.15;
  }

  function walkStart() {
    keeper.g.position.copy(ROAM_KEEPER);   // first, so the walker's map of where it can go has him where he stands
    walk.start(-15.6, 2.75, new THREE.Vector3(1, 0, 0.12));
    world.visible = true; worldMat.transparent = false; worldMat.opacity = 1; if (seaFront) seaFront.visible = true;
    if ((getKey() !== 'night') !== kidOut) setKidOut(getKey() !== 'night');
    life.start(); duck.near = 0; kiteDip.t = -1; kiteDip.armed = true; kiteClimb.t = kiteClimb.back = -1;
    weather.start(weatherOfDay(), getKey());
    block.visible = false; tagList.forEach((tg) => { tg.on = false; });
    scene.fog.near = 10; scene.fog.far = 70;
    shade(true);
    frameView(true);
  }
  function walkStop(fade) {
    if (!walk.on) return;
    shade(false);
    walk.stop(); endCatch(); fishing.landed = false; resetCat(); hello.st = 'home'; hello.path = null; life.stop(); weather.stop(); waveK = 1; windK = 1; sun.intensity = sunBase; kid.position.y = TOP; block.visible = true; scene.fog.near = 40; scene.fog.far = 110;
    // (#321) the sea in front is solid and doesn't fade: left in place it hid the quay's cut-away stone wall in dark blue
    // until the fade ended, so it steps aside straight away and the wall shows as the view rises
    if (seaFront) seaFront.visible = false;
    const done = () => { world.visible = false; worldMat.transparent = false; worldMat.opacity = 1; worldMat.needsUpdate = true; };
    if (!fade || reduced) { done(); return; }
    worldMat.transparent = true; worldMat.needsUpdate = true;
    tween(1.3, (e) => { worldMat.opacity = 1 - e; }, done);
  }

  // keep the action in the space between the top bar and the dialogue box
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h2 = host.clientHeight, d = $('dialogue'), top = $('groveTop');
    const inside = getMode() === 'grove';
    camera.aspect = w / h2;
    if (walk.on) { camera.fov = walk.mode === 'self' ? (w / h2 < 0.8 ? 68 : 55) : (w / h2 < 0.8 ? 75 : 62); camera.updateProjectionMatrix(); view.set(w, h2, 0, 0, true); return; }
    camera.fov = w / h2 < 0.8 ? 60 : 40;
    view.set(w, h2, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap,
      w > 640 && w < 1300 ? camera.fov : undefined, tags.healthy.on ? 1.3 : tags.crate.on ? 1.25 : 1, tags.crate.on ? 1.2 : 1);   // on iPads, stop 2's tall box hid the top of the tally gauge (#358); at stop 4 the pink boat's stern was under the buttons (sideways) or off the edge (upright) (#372)
  }
  function applyLook(Lk) {
    scene.background = new THREE.Color(Lk.bg); scene.fog.color.set(Lk.bg);
    sun.color.set(Lk.sun[0]); sun.intensity = Lk.sun[1]; sunBase = Lk.sun[1]; sun.position.set(4 - Lk.sunPos[0] * 0.4, Lk.sunPos[1] * 0.9, Math.abs(Lk.sunPos[2]) + 12); shade();
    const n = Lk.night; night = n;
    hemi.color.set(mixHex(Lk.hemi[0], 0x8a9cc4, n)); hemi.groundColor.set(mixHex(Lk.hemi[1], 0x46506a, n)); hemi.intensity = Lk.hemi[2] * (1 + n * 0.6);
    fill.intensity = n * 1.5;
    const water = mixHex(Lk.water, 0x3b8790, 0.15);
    wm.color.set(water); surfMat.color.set(water); seaMat.color.set(Lk.water);
    lamps.forEach((l) => { l.intensity = l.userData.power * (0.15 + n); });
    [...smoke, ...chimneySmoke].forEach((s) => s.m.material.color.set(mixHex(0xe9e6dc, 0x7d90aa, n)));
  }

  // fly the camera to a stop, while the Netmender walks there along the quay
  function flyTo(stop, viewOnly = false) {
    const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new THREE.Vector3(...stop.camera.position), t1 = new THREE.Vector3(...stop.camera.target);
    const k0 = keeper.g.position.clone(), k1 = keeperAt(stop.keeperAt), walking = k0.distanceTo(k1) > 0.5;
    controls.enabled = false;
    tween(reduced ? 0.01 : 1.6, (e, raw) => {
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); camera.lookAt(controls.target);
      if (viewOnly) return;   // (#366)
      const ke = clamp(raw * 1.4 - 0.2, 0, 1);
      keeper.g.position.lerpVectors(k0, k1, ease(ke)); keeper.g.position.y = k1.y + (walking && !reduced ? Math.abs(Math.sin(ke * Math.PI * 5)) * 0.1 : 0);
    }, () => {
      const sph = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
      controls.minAzimuthAngle = sph.theta - 1.0; controls.maxAzimuthAngle = sph.theta + 1.0;
      controls.minPolarAngle = Math.max(0.15, sph.phi - 0.7); controls.maxPolarAngle = Math.min(1.85, sph.phi + 0.45);
      controls.minDistance = sph.radius * 0.45; controls.maxDistance = sph.radius * 1.6;
      controls.update(); controls.enabled = getMode() === 'grove';
    });
  }
  function arrive(first) {
    camera.position.set(first.camera.position[0] + 6, first.camera.position[1] + 5, first.camera.position[2] + 6);
    controls.target.set(...first.camera.target); camera.lookAt(controls.target);
    keeper.g.position.copy(keeperAt(first.keeperAt));
    resetStop();
  }

  return { scene, camera, controls, update, frameView, applyLook, flyTo, arrive, setShow, setControls, setCleared() {}, tags: tagList, isTagOn: (t) => t.on,
    // free roam (stage 7)
    roamSpots, here: (id) => (id === 'kite' ? kidOut : !life.talkers.some((x) => x.id === id) || life.present(id)),
    pickables: () => [...Object.values(roamSpots).map((r) => r.hit), ...moreHits, ...floats.filter((f) => !f.gone).map((f) => f.hit), ...(curioNow ? [curioHit] : [])], setRoam() {},
    surprise: floatSurprise, collect: collectFloat, setFound, setReward, hasSpot: (id) => !!floatOf(id) || (id === 'curio:0' && !!curioNow),
    setCurio, takeCurio,
    // taps on the scene during the lesson: stop 4's people take the crate when it's their turn (#278)
    lessonPickables: () => (box.hidden || mine.querySelector('[data-control="crate"]').hidden ? [] : lessonHits),
    lessonTap: (id) => handTo(id),
    // dragging the crate (#284): main.js passes a raycaster set from the pointer
    lessonDragStart: dragStart, lessonDragMove: dragMove, lessonDragEnd: dragEnd, get lessonDragging() { return dragging; },
    lessonGrabbable: (ray) => canDrag() && ray.intersectObject(crateHit, false).length > 0,
    // (#457) a line that sets something moving: the kite climbs, or swoops
    lineMove(id, what) {
      if (id !== 'kite') return;
      if (what === 'climb') { kiteDip.t = -1; kiteClimb.t = 0; kiteClimb.back = -1; }
      else if (what === 'swoop' && kiteClimb.t < 0) { kiteDip.t = 0; }
    },
    attend(id) {
      attendId = id; life.talk(id);
      // seeing yourself, the view turns to the person you're talking to (their face, past your shoulder)
      const sp = id && roamSpots[id];
      walk.talkTo(sp ? () => { sp.follow.getWorldPosition(_head); _head.y += sp.face || 0.95; return _head; } : null);
    },
    // open walking (#341): walk up to someone (or to a float) before talking or picking it up
    approach(id, done) {
      if (id === 'curio:0') { if (!curioNow || !walk.on) { done(); return; } curioG.getWorldPosition(_head); walk.approach(_head, done, 0.6); return; }
      const f = floatOf(id), sp = roamSpots[id];
      if (!walk.on || (!f && !sp)) { done(); return; }
      if (f) { f.m.getWorldPosition(_head); walk.approach(_head, done, 0.7); return; }
      if (life.talkers.some((x) => x.id === id)) life.hold(id);   // (#461) they wait for you to come up
      sp.follow.getWorldPosition(_head);
      // the stallholder is talked to across her counter, never from behind it
      if (id === 'stallholder') { _head.z = -0.15; walk.approach(_head, done, 0.6); return; }
      // the harbour officer is out on the breakwater: you talk to them from the open front corner of the quay's end, with a
      // clear look across the water (from the nearest spot, the fisher filled the view)
      if (id === 'officer') { _head.set(-2.55, TOP, 0.85); walk.approach(_head, done, 0.3); return; }
      walk.approach(_head, done);
    },
    setView(m) { walk.setMode(m); frameView(true); }, get view() { return walk.mode; },
    dress(w) { dressWalker(w); }, get look() { return myLook; },
    // everything a tap can land on (never the walker; faint light and mist never block a tap)
    tapTargets() { const out = []; scene.traverseVisible((o) => { if (o.isMesh && !o.userData.self && o.material && (o.material.visible !== false || o.userData.roam) && !(o.material.transparent && o.material.opacity < 0.5 && !o.userData.roam)) out.push(o); }); return out; },   // (#348) never anything hidden, nor an invisible tap area that isn't someone's: the old boardwalk's swallowed taps on the crabs
    openWalk: true,
    // (#350) the harbour officer stands out on the breakwater: their sparkles show from the quay's end corner you talk to them from
    signFrom: (id) => (id === 'officer' ? { x: -2.55, z: 0.85, r: 2.6 } : null),
    planks, walkStart, walkStop, walkTo: (p) => walk.to(p), walkStep: (d) => walk.step(d), walkHold: (f, t) => walk.hold(f, t), walkSteer: (p) => walk.steer(p),
    walkLook: (a, b) => walk.look(a, b), walkTurn: (a, b) => walk.turn(a, b), walkFace: () => walk.face(),
    walkSpot: () => walk.xz, walkGround: (r) => walk.groundAlong(r), walkZoom: (d) => walk.zoomBy(d), walkClear: (r, d) => walk.clearAlong(r, d), walkPlace: (x, z, yaw) => walk.place(x, z, yaw), walkFree: (x, z) => walk.free(x, z), walkPath: (a, b, c, d) => walk.findPath(a, b, c, d),
    get walking() { return walk.on; }, get heading() { return walk.heading; } };
}
