// The visitor's own walker (November 2026, #332, #333): the choices and six ready-made looks, the walker's body with
// legs and arms that swing as they walk, and the two pictures for the "how you see" medallion. Every look is a recipe
// for the eye-level people of #266 (makePerson in characters.js); the walker's body is a trimmed copy of makePerson
// with its legs hung from the hip and its arms from the shoulder, so they can swing. Used by open walking
// (openwalk.js), the walker picker (walker-picker.js) and the sketch page review/walker-sketches.html.
import * as THREE from 'three';
import { part, bake } from './helpers.js';
import { makePerson } from './characters.js';
import { renderModels, ICON_KIT } from './icons.js';

// what can be changed, each with a short name for the button
export const CHOICES = {
  size: [{ id: 'child', name: 'Child' }, { id: 'grown', name: 'Grown-up' }],
  skin: [{ v: 0xf3d6c0, name: 'Fair' }, { v: 0xe2b892, name: 'Light' }, { v: 0xc98f6c, name: 'Warm brown' }, { v: 0xa86f4c, name: 'Brown' }, { v: 0x7d4f36, name: 'Deep brown' }],
  hairStyle: [{ v: 'short', name: 'Short' }, { v: 'bun', name: 'Bun' }, { v: 'plait', name: 'Plait' }, { v: 'long', name: 'Long' }],
  hair: [{ v: 0x2a1f1a, name: 'Black' }, { v: 0x5a3c2e, name: 'Brown' }, { v: 0x8a5a3c, name: 'Chestnut' }, { v: 0xc27a45, name: 'Ginger' }, { v: 0xe0c27a, name: 'Fair' }, { v: 0xb9b3aa, name: 'Grey' }],
  top: [{ v: 0x9cc4b8, name: 'Sea-green' }, { v: 0x7f6c9e, name: 'Lilac' }, { v: 0xc46f63, name: 'Blush' }, { v: 0xe8c27a, name: 'Mustard' }, { v: 0x2c7a80, name: 'Tide blue' }, { v: 0xefe3cf, name: 'Cream' }],
  stripes: [{ v: null, name: 'Plain' }, { v: 0xefe3cf, name: 'Stripes' }],
  legs: [{ v: 0x5a6a62, name: 'Slate' }, { v: 0x6d84a8, name: 'Denim' }, { v: 0x5a4636, name: 'Brown' }],
  hat: [{ v: null, name: 'No hat' }, { v: 'beanie', name: 'Beanie' }, { v: 'cap', name: 'Cap' }, { v: 'sunhat', name: 'Sun hat' }, { v: 'headscarf', name: 'Headscarf' }],
  hatCol: [{ v: 0xc46f63, name: 'Blush' }, { v: 0xe8c27a, name: 'Mustard' }, { v: 0x7f6c9e, name: 'Lilac' }, { v: 0x9cc4b8, name: 'Sea-green' }]
};

// six ready-made walkers: three children, three grown-ups, a range of skin tones, hair and clothes
export const READY = [
  { id: 'rambler', name: 'The rambler', size: 'child', skin: 0xe2b892, hairStyle: 'short', hair: 0x5a3c2e, top: 0x9cc4b8, stripes: null, legs: 0x5a6a62, hat: 'beanie', hatCol: 0xe8c27a },
  { id: 'sketcher', name: 'The sketcher', size: 'child', skin: 0xa86f4c, hairStyle: 'plait', hair: 0x2a1f1a, top: 0x7f6c9e, stripes: 0xefe3cf, legs: 0x5a4636, hat: null, hatCol: 0xc46f63 },
  { id: 'beachcomber', name: 'The beachcomber', size: 'child', skin: 0xf3d6c0, hairStyle: 'long', hair: 0xc27a45, top: 0xc46f63, stripes: null, legs: 0x6d84a8, hat: 'sunhat', hatCol: 0x9cc4b8 },
  { id: 'gardener', name: 'The gardener', size: 'grown', skin: 0x7d4f36, hairStyle: 'bun', hair: 0x2a1f1a, top: 0xe8c27a, stripes: null, legs: 0x5a6a62, hat: 'headscarf', hatCol: 0x7f6c9e },
  { id: 'walker', name: 'The hill walker', size: 'grown', skin: 0xc98f6c, hairStyle: 'short', hair: 0x8a5a3c, top: 0x2c7a80, stripes: null, legs: 0x5a4636, hat: 'cap', hatCol: 0xc46f63 },
  { id: 'storyteller', name: 'The storyteller', size: 'grown', skin: 0xf3d6c0, hairStyle: 'long', hair: 0xb9b3aa, top: 0xefe3cf, stripes: 0x9cc4b8, legs: 0x6d84a8, hat: null, hatCol: 0xe8c27a }
];

// turn a choice into makePerson's recipe (children are smaller, with a larger head, like the Mill's hoop children)
export function personOf(w) {
  const o = { skin: w.skin, hairStyle: w.hairStyle, hair: w.hair, top: w.top, legs: w.legs, boots: 0x5e4634 };
  if (w.stripes) o.stripes = w.stripes;
  if (w.hat) { o.hat = w.hat; o.hatCol = w.hatCol; }
  if (w.size === 'child') { o.child = true; o.height = 0.66; }
  return o;
}
// the walker's eye height, for the camera: the hill's grown-ups are made at 0.85 (#266), eyes 1.08 up the model,
// which is the 0.92 the first-person walk already uses; a child's eyes sit lower
export const SCALE = 0.85;
export const eyeOf = (w) => (w.size === 'child' ? 0.66 * 1.1 : 1) * 1.08 * SCALE;

// ---------- the walker's body ----------
const _UP = new THREE.Vector3(0, 1, 0);
function between(geo, a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize();
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_UP, d));
  geo.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return geo;
}
const _len = (a, b) => new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b));
const limb = (a, b, r, col, o = {}) => part(between(new THREE.CapsuleGeometry(r, Math.max(0.001, _len(a, b)), 3, 6), a, b), col, o);

const HY = 1.08, SH = 0.93, HIP_Y = 0.54, SHOULDER_Y = SH - 0.03;
const LEG_SWING = 0.46, ARM_SWING = 0.3;   // how far, in full stride (radians)

// bake some parts into a piece hung from a pivot, so turning the piece swings it about that point
function piece(P, parent, pivot) {
  const g = new THREE.Group(); g.position.set(...pivot); parent.add(g);
  const m = bake(P, g); m.position.set(-pivot[0], -pivot[1], -pivot[2]); return g;
}

export function makeWalker(o = {}, scale = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [], SKIN = o.skin || 0xe2b892, H = o.height || 1;
  const top = o.top || 0x9cc4b8, legs = o.legs || 0x5a6a62, boots = o.boots || 0x3a3230, hair = o.hair || 0x5a3c2e;
  // legs and boots, each hung from the hip
  const legG = [-1, 1].map((sd) => piece([
    part(new THREE.BoxGeometry(0.13, 0.06, 0.2), boots, { x: sd * 0.09, y: 0.03, z: 0.03 }),
    part(new THREE.CylinderGeometry(0.065, 0.07, 0.16, 7), boots, { x: sd * 0.09, y: 0.11 }),
    part(new THREE.CylinderGeometry(0.07, 0.075, 0.36, 7), legs, { x: sd * 0.09, y: 0.36 })
  ], body, [sd * 0.09, HIP_Y, 0]));
  // the body: a top, with a rounded shoulder line, and stripes if chosen
  P.push(part(new THREE.CylinderGeometry(0.19, 0.2, 0.46, 10), top, { y: 0.71, n: 0.08 }));
  P.push(part(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), top, { y: SH - 0.01, sx: 1.12, sy: 0.4, sz: 0.85 }));
  if (o.stripes) for (let i = 0; i < 3; i++) P.push(part(new THREE.CylinderGeometry(0.197, 0.199, 0.03, 10), o.stripes, { y: 0.56 + i * 0.1 }));
  // arms and hands, each hung from the shoulder
  const armG = [-1, 1].map((sd) => piece([
    limb([sd * 0.21, SHOULDER_Y, 0], [sd * 0.25, 0.68, 0.03], 0.058, top),
    limb([sd * 0.25, 0.68, 0.03], [sd * 0.25, 0.5, 0.06], 0.05, top),
    part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: sd * 0.25, y: 0.46, z: 0.07 })
  ], body, [sd * 0.21, SHOULDER_Y, 0]));
  // (#351) carrying a flour sack, the right arm is raised and bent up to the shoulder, the hand gripping the sack's neck,
  // just as the miller holds his (makePerson's 'sack' hold); it stays put while the other arm swings
  const carryArm = new THREE.Group(); carryArm.visible = false; body.add(carryArm);
  bake([limb([0.21, SHOULDER_Y, 0], [0.33, SH + 0.02, 0.1], 0.058, top), limb([0.33, SH + 0.02, 0.1], [0.27, SH + 0.1, 0.12], 0.05, top),
    part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: 0.27, y: SH + 0.12, z: 0.12 })], carryArm);
  const setCarry = (on) => { carryArm.visible = !!on; armG[1].visible = !on; };
  // head and face, like the keepers': eyes, brows, a nose, rosy cheeks and a calm mouth
  const headFrom = P.length;
  P.push(part(new THREE.CylinderGeometry(0.06, 0.065, 0.08, 7), SKIN, { y: SH + 0.03 }));
  P.push(part(new THREE.SphereGeometry(0.15, 10, 8), SKIN, { y: HY, n: 0.02 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.018, 4, 3), 0x24372f, { x: sd * 0.052, y: HY + 0.005, z: 0.14, n: 0 }));
    P.push(part(new THREE.BoxGeometry(0.05, 0.014, 0.018), hair, { x: sd * 0.056, y: HY + 0.048, z: 0.137, rz: -sd * 0.12 }));
    P.push(part(new THREE.SphereGeometry(0.028, 5, 4), 0xe39a92, { x: sd * 0.085, y: HY - 0.038, z: 0.118, n: 0, sz: 0.4 }));
  });
  P.push(part(new THREE.SphereGeometry(0.026, 5, 4), 0xc98f6c, { y: HY - 0.016, z: 0.15, n: 0 }));
  P.push(part(new THREE.BoxGeometry(0.055, 0.011, 0.01), 0xb0605a, { y: HY - 0.07, z: 0.143 }));
  // hair
  const hs = o.hairStyle || 'short';
  if (hs !== 'bald') P.push(part(new THREE.SphereGeometry(0.157, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), hair, { y: HY + 0.014, z: -0.006, rx: -0.12, n: 0.1 }));
  if (hs !== 'bald') [-1, 1].forEach((sd) => P.push(part(new THREE.SphereGeometry(0.05, 6, 5), hair, { x: sd * 0.128, y: HY + 0.01, z: -0.02, sy: 1.25, n: 0.12 })));
  if (hs === 'bun') P.push(part(new THREE.SphereGeometry(0.07, 7, 6), hair, { y: HY + 0.12, z: -0.11, n: 0.12 }));
  if (hs === 'plait') for (let i = 0; i < 6; i++) P.push(part(new THREE.SphereGeometry(0.038 - i * 0.002, 6, 5), hair, { x: 0.12 + i * 0.006, y: HY - 0.07 - i * 0.04, z: 0.02 + i * 0.02, n: 0.12 }));
  if (hs === 'long') P.push(part(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 9, 1, true), hair, { y: HY - 0.1, z: -0.04, n: 0.1 }));
  // hats
  const hc = o.hatCol || 0x5a6a62;
  if (o.hat === 'cap') { P.push(part(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hc, { y: HY + 0.05, sy: 0.55, n: 0.12 })); P.push(part(new THREE.BoxGeometry(0.2, 0.02, 0.1), hc, { y: HY + 0.07, z: 0.15, rx: 0.15 })); }
  if (o.hat === 'beanie') { P.push(part(new THREE.SphereGeometry(0.166, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hc, { y: HY + 0.03, rx: -0.15, n: 0.14, ns: 6 })); P.push(part(new THREE.TorusGeometry(0.152, 0.03, 4, 14), hc, { y: HY + 0.04, rx: Math.PI / 2 - 0.15 })); }
  if (o.hat === 'headscarf') { P.push(part(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 1.9), hc, { y: HY + 0.012, z: -0.01, rx: -0.2, n: 0.12 })); P.push(part(new THREE.ConeGeometry(0.06, 0.1, 5), hc, { y: HY - 0.02, z: -0.16, rx: -1.3 })); }
  if (o.hat === 'sunhat') { const hm = new THREE.Matrix4().makeRotationX(-0.12).setPosition(0, HY + 0.11, -0.01); P.push(part(new THREE.CylinderGeometry(0.3, 0.31, 0.025, 16), 0xd8b66a, { n: 0.15, m: hm })); P.push(part(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 12), 0xc9a454, { y: 0.06, m: hm })); P.push(part(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 12), hc, { y: 0.02, m: hm })); }
  // a child: the same figure, smaller (o.height), with a larger head so they read as a child, not a small grown-up
  if (o.child) {
    const m = new THREE.Matrix4().makeTranslation(0, HY + 0.035, 0).multiply(new THREE.Matrix4().makeScale(1.25, 1.25, 1.25)).multiply(new THREE.Matrix4().makeTranslation(0, -HY, 0));
    for (let i = headFrom; i < P.length; i++) P[i].applyMatrix4(m);
  }
  bake(P, body);
  g.scale.setScalar(scale * H);

  // walking: each leg swings from the hip, the opposite arm a little with it, and the body dips as the legs spread
  // so the leading boot stays on the ground (a leg swung forward is shorter top to toe, so the body comes down to it)
  function gait(phase, amount) {
    const s = Math.sin(phase) * amount, a = s * LEG_SWING;
    legG[0].rotation.x = a; legG[1].rotation.x = -a;
    armG[0].rotation.x = -s * ARM_SWING; armG[1].rotation.x = s * ARM_SWING;
    body.position.y = -(1 - Math.cos(a)) * HIP_Y;
    // a slight sway from side to side, in time with the steps
    body.rotation.z = Math.sin(phase) * amount * 0.03;
  }
  // how far one stride (two steps) carries the walker, in the world's units; the swing is a little longer than the
  // legs alone would give, so a brisk walk doesn't look like a scurry
  const stride = 4 * HIP_Y * Math.sin(LEG_SWING) * scale * H * 1.7;
  return { g, body, gait, stride, setCarry };
}

// ---------- the medallion's pictures: your walker from behind, and your own boots on the grass ----------
const { add } = ICON_KIT;
function grass(g, r = 0.75) {
  add(g, new THREE.CylinderGeometry(r, r * 1.08, 0.14, 12), 0x8fbb6c, { y: -0.07, n: 0.16 });
  [[-0.4, 0.2], [0.42, -0.1], [0.1, -0.5], [-0.2, -0.35]].forEach(([x, z], i) => add(g, new THREE.ConeGeometry(0.04, 0.12, 4), [0x7fae5e, 0x9cc479][i % 2], { x: x * r, y: 0.05, z: z * r }));
}
export function renderWalkerIcons(look) {
  return renderModels({
    seeSelf: { view: [0.3, 0.25, -1], light: 'day', build(g) { grass(g, 0.36); const p = makePerson(personOf(look), 1); p.g.scale.multiplyScalar(look.size === 'child' ? 1.25 : 0.85); g.add(p.g); } },
    ownEyes: { view: [0, 1, 0.55], light: 'day', build(g) {
      grass(g, 0.8);
      [-1, 1].forEach((sd) => {
        add(g, new THREE.BoxGeometry(0.26, 0.12, 0.44), 0x5e4634, { x: sd * 0.2, y: 0.06, z: 0.06, ry: sd * -0.12 });
        add(g, new THREE.CylinderGeometry(0.12, 0.13, 0.3, 8), 0x5e4634, { x: sd * 0.2, y: 0.24, z: -0.08 });
        add(g, new THREE.CylinderGeometry(0.11, 0.12, 0.2, 8), look.legs || 0x5a6a62, { x: sd * 0.2, y: 0.46, z: -0.1 });
      });
    } }
  }, 192);
}
