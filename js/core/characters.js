// The keepers and villagers, built from small painted parts.
import * as THREE from 'three';
import { part, bake, glow } from './helpers.js';

// The Tidewarden, the seed-keeper (agreed November 2026, #139): older and wise, in a long
// sea-green robe with a lilac sash, a silver plait and a shell necklace, a basket of mangrove
// seedlings on her arm, the straw hat with the lilac band, and her lantern hanging from the
// hook of a driftwood crook.
const _UP = new THREE.Vector3(0, 1, 0);
function between(geo, a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize();
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_UP, d));
  geo.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return geo;
}
const _len = (a, b) => new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b));
const limb = (a, b, r, col, o = {}) => part(between(new THREE.CapsuleGeometry(r, Math.max(0.001, _len(a, b)), 3, 6), a, b), col, o);
const rod = (a, b, r, col, o = {}) => part(between(new THREE.CylinderGeometry(r, r, _len(a, b), 6), a, b), col, o);

export function makeKeeper(scale = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [], HY = 1.07;
  const SKIN = 0xe2b892, SILVER = 0xc4bfb6, ROBE = 0x3f7f7a, ROBE_DK = 0x2f6460, LILAC = 0x7f6c9e, CREAM = 0xefe3cf;
  const DRIFT = 0x9a8a72, WEAVE = 0xb08a5e, DARKWOOD = 0x5e4634;
  // the robe to the ground, with toes peeking out
  // the rounded tips of her shoes, peeking out under the hem
  [-1, 1].forEach((sd) => P.push(part(new THREE.SphereGeometry(0.065, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x4a3f36, { x: sd * 0.09, y: 0, z: 0.35, sy: 0.7, sz: 1.2 })));
  P.push(part(new THREE.CylinderGeometry(0.17, 0.37, 0.84, 10), ROBE, { y: 0.42, n: 0.1 }));
  P.push(part(new THREE.CylinderGeometry(0.355, 0.38, 0.08, 10), ROBE_DK, { y: 0.04 }));
  // the lilac sash and its tails
  P.push(part(new THREE.TorusGeometry(0.218, 0.03, 4, 14), LILAC, { y: 0.62, rx: Math.PI / 2 }));
  P.push(part(new THREE.BoxGeometry(0.05, 0.2, 0.02), LILAC, { x: 0.1, y: 0.5, z: 0.235, rz: 0.12, rx: -0.2 }));
  P.push(part(new THREE.BoxGeometry(0.05, 0.16, 0.02), LILAC, { x: 0.15, y: 0.52, z: 0.22, rz: -0.15, rx: -0.2 }));
  // bodice and shoulders, kept low at the front so her chin and mouth stay clear
  P.push(part(new THREE.CylinderGeometry(0.16, 0.18, 0.18, 10), ROBE, { y: 0.82, sx: 1.1 }));
  P.push(part(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), ROBE, { y: 0.91, sx: 1.12, sy: 0.4, sz: 0.85 }));
  // a necklace of little shells
  // the shells rest on her shoulders, round the neck, all of each shell showing
  for (let i = 0; i < 7; i++) {
    const a = -1.1 + i * (2.2 / 6), y = 0.958 - Math.cos(a) * 0.018, k = Math.sqrt(1 - ((y - 0.91) / 0.076) ** 2);
    P.push(part(new THREE.SphereGeometry(0.022, 5, 4), i % 2 ? 0xf3e2d6 : 0xe8b8b0, { x: Math.sin(a) * (0.213 * k + 0.012), y, z: Math.cos(a) * (0.1615 * k + 0.012), n: 0 }));
  }
  // right arm on the driftwood crook
  P.push(limb([0.2, 0.93, 0.02], [0.33, 0.68, 0.18], 0.064, ROBE));
  P.push(part(new THREE.TorusGeometry(0.055, 0.02, 4, 8), CREAM, { x: 0.335, y: 0.67, z: 0.19, rx: 1.0, rz: -0.5 }));
  P.push(part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: 0.36, y: 0.63, z: 0.215 }));
  P.push(rod([0.38, 0.02, 0.235], [0.38, 1.4, 0.235], 0.026, DRIFT, { n: 0.2 }));
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0.38, 1.38, 0.235), new THREE.Vector3(0.41, 1.53, 0.235), new THREE.Vector3(0.52, 1.56, 0.235), new THREE.Vector3(0.58, 1.47, 0.235)]);
    P.push(part(new THREE.TubeGeometry(c, 10, 0.024, 5), DRIFT, { n: 0.2 })); }
  // left arm with the basket of seedlings (her notebook rides in it too)
  P.push(limb([-0.2, 0.93, 0.02], [-0.28, 0.72, 0.05], 0.062, ROBE));
  P.push(limb([-0.28, 0.72, 0.05], [-0.19, 0.67, 0.22], 0.052, ROBE));
  P.push(part(new THREE.TorusGeometry(0.052, 0.02, 4, 8), CREAM, { x: -0.19, y: 0.67, z: 0.22, ry: 0.6 }));
  P.push(part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: -0.17, y: 0.665, z: 0.26 }));
  P.push(part(new THREE.CylinderGeometry(0.13, 0.1, 0.13, 9), WEAVE, { x: -0.3, y: 0.53, z: 0.2, n: 0.22, ns: 9 }));
  P.push(part(new THREE.TorusGeometry(0.13, 0.016, 4, 12), 0x9a7650, { x: -0.3, y: 0.595, z: 0.2, rx: Math.PI / 2 }));
  P.push(part(new THREE.TorusGeometry(0.12, 0.014, 4, 10, Math.PI), 0x9a7650, { x: -0.3, y: 0.6, z: 0.2, ry: Math.PI / 2 }));
  [[-0.36, 0.17, 0.25], [-0.31, 0.26, -0.15], [-0.25, 0.18, 0.1], [-0.33, 0.12, -0.3], [-0.27, 0.25, 0.3]].forEach(([x, z, lean]) => {
    P.push(part(between(new THREE.CylinderGeometry(0.011, 0.015, 0.2, 5), [x, 0.55, z], [x + lean * 0.12, 0.72, z]), 0x6d7a3a));
    [-1, 1].forEach((sd) => P.push(part(new THREE.ConeGeometry(0.022, 0.07, 4), 0x8fbb6c, { x: x + lean * 0.12 + sd * 0.022, y: 0.76, z, rz: -sd * 0.7, sz: 0.4 })));
  });
  P.push(part(new THREE.BoxGeometry(0.12, 0.03, 0.15), 0x8a6a4e, { x: -0.24, y: 0.6, z: 0.14, rz: 0.3 }));
  // her face: eyes, brows, a nose, rosy cheeks and a calm mouth
  P.push(part(new THREE.SphereGeometry(0.16, 10, 8), SKIN, { y: HY, n: 0.02 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.019, 4, 3), 0x24372f, { x: sd * 0.055, y: HY + 0.005, z: 0.149, n: 0 }));
    P.push(part(new THREE.BoxGeometry(0.055, 0.016, 0.02), SILVER, { x: sd * 0.06, y: HY + 0.05, z: 0.146, rz: -sd * 0.15 }));
    P.push(part(new THREE.SphereGeometry(0.03, 5, 4), 0xe39a92, { x: sd * 0.09, y: HY - 0.04, z: 0.125, n: 0, sz: 0.4 }));
    P.push(part(new THREE.SphereGeometry(0.06, 6, 5), SILVER, { x: sd * 0.135, y: HY + 0.02, sy: 1.3, n: 0.12 }));
  });
  P.push(part(new THREE.SphereGeometry(0.028, 5, 4), 0xc98f6c, { y: HY - 0.018, z: 0.16, n: 0 }));
  P.push(part(new THREE.BoxGeometry(0.06, 0.012, 0.01), 0xb0605a, { y: HY - 0.075, z: 0.152 }));   // a calm mouth, like the Millwright's and the Netmender's (#193)
  P.push(part(new THREE.SphereGeometry(0.166, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), SILVER, { y: HY + 0.015, z: -0.005, rx: -0.12 }));
  // a silver plait over her left shoulder
  for (let i = 0; i < 7; i++) P.push(part(new THREE.SphereGeometry(0.042 - i * 0.002, 6, 5), SILVER, { x: -0.14 - i * 0.008, y: 1.0 - i * 0.042, z: 0.02 + i * 0.022, n: 0.12 }));
  // the straw hat with the lilac band, tipped back a little so her face shows
  const hm = new THREE.Matrix4().makeRotationX(-0.12).setPosition(0, HY + 0.115, -0.01);
  P.push(part(new THREE.CylinderGeometry(0.43, 0.45, 0.035, 18), 0xd8b66a, { n: 0.15, m: hm }));
  P.push(part(new THREE.ConeGeometry(0.18, 0.3, 14), 0xc9a454, { y: 0.16, m: hm }));
  P.push(part(new THREE.CylinderGeometry(0.186, 0.186, 0.055, 14), LILAC, { y: 0.035, m: hm }));
  bake(P, body);
  // the lantern, hanging from the crook
  const lanternG = new THREE.Group(); lanternG.position.set(0.58, 1.32, 0.235); body.add(lanternG);
  bake([part(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 6), DARKWOOD, { y: 0.07 }), part(new THREE.CylinderGeometry(0.07, 0.06, 0.03, 6), DARKWOOD, { y: -0.08 }), part(new THREE.CylinderGeometry(0.009, 0.009, 0.06, 3), DARKWOOD, { y: 0.115 })], lanternG);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), glow(0xffcf72, 3)); lanternG.add(flame);
  const light = new THREE.PointLight(0xffc56b, 3.5, 5 * scale, 2); lanternG.add(light);
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), glow(0xffd27a, 1.8)); marker.position.y = 2.0; g.add(marker);
  g.scale.setScalar(scale);
  return { g, body, lanternG, light, marker };
}

export function makeVillager(coat, hair, o = {}) {
  const g = new THREE.Group(); const P = [];
  P.push(part(new THREE.CapsuleGeometry(0.15, 0.3, 3, 7), coat, { y: 0.33 }));
  P.push(part(new THREE.SphereGeometry(0.13, 8, 7), 0xe2b892, { y: 0.68, n: 0.02 }));
  P.push(part(new THREE.SphereGeometry(0.135, 8, 7, 0, Math.PI * 2, 0, Math.PI / 2), hair, { y: 0.7 }));
  if (o.hat) { P.push(part(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), 0xd8b66a, { y: 0.79 })); P.push(part(new THREE.ConeGeometry(0.11, 0.16, 10), 0xc9a454, { y: 0.87 })); }
  if (o.basket) P.push(part(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 8), 0xb08a5e, { x: 0.2, y: 0.36 }));
  if (o.scarf) P.push(part(new THREE.TorusGeometry(0.11, 0.04, 5, 10), o.scarf, { y: 0.56, rx: Math.PI / 2 }));
  bake(P, g); return g;
}

// The Netmender (agreed November 2026): a bearded man in a mustard oilskin coat and a
// blush knitted cap, a net with floats over his shoulder and a lantern in his hand.
export function makeNetmender(scale = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [], skin = 0xd6a27c, coat = 0xd8b25a, trousers = 0x5a6a62, hair = 0x8a7360, rope = 0xc9b48a;
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.CylinderGeometry(0.075, 0.08, 0.34, 7), trousers, { x: sd * 0.1, y: 0.25 }));
    P.push(part(new THREE.CylinderGeometry(0.09, 0.095, 0.14, 7), 0x3a3230, { x: sd * 0.1, y: 0.07, z: 0.02 }));
    P.push(part(new THREE.BoxGeometry(0.15, 0.06, 0.08), 0x3a3230, { x: sd * 0.1, y: 0.03, z: 0.09 }));
  });
  P.push(part(new THREE.CylinderGeometry(0.24, 0.32, 0.66, 10), coat, { y: 0.6 }));
  P.push(part(new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), coat, { y: 0.9, sx: 1.18, sy: 0.55 }));
  P.push(part(new THREE.SphereGeometry(0.17, 10, 8), skin, { y: 1.1, n: 0.02 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.02, 4, 3), 0x24372f, { x: sd * 0.06, y: 1.12, z: 0.157, n: 0 }));
    P.push(part(new THREE.BoxGeometry(0.07, 0.022, 0.02), hair, { x: sd * 0.065, y: 1.165, z: 0.155, rz: -sd * 0.12 }));
    P.push(part(new THREE.CapsuleGeometry(0.075, 0.32, 3, 6), coat, { x: sd * 0.32, y: 0.68, z: 0.03, rz: sd * 0.18 }));
    P.push(part(new THREE.SphereGeometry(0.065, 6, 5), skin, { x: sd * 0.355, y: 0.47, z: 0.05 }));
  });
  P.push(part(new THREE.SphereGeometry(0.035, 5, 4), 0xc98f6c, { y: 1.08, z: 0.17, n: 0 }));
  P.push(part(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hair, { y: 1.07, z: 0.035, sz: 0.95, n: 0.16, ns: 9 }));
  P.push(part(new THREE.ConeGeometry(0.12, 0.14, 8), hair, { y: 0.93, z: 0.07, rx: Math.PI, n: 0.16, ns: 9 }));
  P.push(part(new THREE.CapsuleGeometry(0.025, 0.1, 2, 5), hair, { y: 1.045, z: 0.16, rz: Math.PI / 2 }));
  P.push(part(new THREE.TorusGeometry(0.2, 0.05, 6, 12), 0xc79f48, { y: 0.97, rx: Math.PI / 2 }));
  P.push(part(new THREE.SphereGeometry(0.178, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2.1), 0xc46f63, { y: 1.13, n: 0.18, ns: 6 }));
  P.push(part(new THREE.TorusGeometry(0.165, 0.035, 5, 14), 0xa85a50, { y: 1.16, rx: Math.PI / 2 }));
  P.push(part(new THREE.SphereGeometry(0.055, 6, 5), 0xe8a7b4, { y: 1.32 }));
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.16, 0.98, 0.14), new THREE.Vector3(-0.2, 0.94, 0.22), new THREE.Vector3(-0.36, 0.7, 0.2), new THREE.Vector3(-0.34, 0.36, 0.14)]);
  P.push(part(new THREE.TubeGeometry(curve, 16, 0.07, 5), rope, { n: 0.25, ns: 9 }));
  [0.25, 0.5, 0.75, 0.95].forEach((t, i) => { const q = curve.getPoint(t); P.push(part(new THREE.SphereGeometry(0.05, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: q.x - 0.02, y: q.y, z: q.z + 0.06 })); });
  bake(P, body);
  const lanternG = new THREE.Group(); lanternG.position.set(0.36, 0.31, 0.06); body.add(lanternG);
  bake([part(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 6), 0x5e4634, { y: 0.07 }), part(new THREE.CylinderGeometry(0.07, 0.06, 0.03, 6), 0x5e4634, { y: -0.08 }), part(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 3), 0x5e4634, { y: 0.13 })], lanternG);
  lanternG.add(new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), glow(0xffcf72, 3)));
  const light = new THREE.PointLight(0xffc56b, 3.0, 4.5 * scale, 2); lanternG.add(light);
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), glow(0xffd27a, 1.8)); marker.position.y = 2.05; g.add(marker);
  g.scale.setScalar(scale);
  return { g, body, lanternG, light, marker };
}

// The Millwright (agreed November 2026, #131, #142): the engineer. A cream shirt with rolled sleeves,
// a lilac-grey skirt and boots, a brown leather apron with a spanner and hammer in its pockets,
// brass goggles pushed up on a sage headscarf, a brown plait, rope worn across her body with a
// spare coil at the hip, and a lantern in her right hand.
export function makeMillwright(scale = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [];
  const skin = 0xd9a984, shirt = 0xefe3cf, skirt = 0x8f86a8, leather = 0x9a6440, leatherDark = 0x7a4c30, scarf = 0x8fae8a, hair = 0x6b4532, brass = 0xc9a454, rope = 0xc9b48a, dark = 0x5e4634;
  [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(0.12, 0.08, 0.17), 0x3a3230, { x: sd * 0.09, y: 0.04, z: 0.04 })));
  P.push(part(new THREE.CylinderGeometry(0.19, 0.33, 0.56, 10), skirt, { y: 0.36, n: 0.1 }));
  P.push(part(new THREE.CylinderGeometry(0.205, 0.345, 0.52, 10, 1, true, -1.0, 2.0), leather, { y: 0.4, n: 0.16, ns: 5 }));
  P.push(part(new THREE.BoxGeometry(0.24, 0.26, 0.03), leather, { y: 0.79, z: 0.17, rx: -0.08, n: 0.16 }));
  [-1, 1].forEach((sd) => P.push(part(new THREE.BoxGeometry(0.11, 0.1, 0.03), leatherDark, { x: sd * 0.12, y: 0.42, z: 0.29, rx: -0.3, ry: sd * 0.25 })));
  P.push(part(new THREE.BoxGeometry(0.025, 0.16, 0.02), 0x8a9298, { x: -0.13, y: 0.52, z: 0.29, rz: 0.15 }));
  P.push(part(new THREE.TorusGeometry(0.03, 0.01, 4, 8, Math.PI * 1.5), 0x8a9298, { x: -0.145, y: 0.61, z: 0.29, rz: -0.6 }));
  P.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), 0x8c6b4b, { x: 0.12, y: 0.52, z: 0.29, rz: -0.12 }));
  P.push(part(new THREE.BoxGeometry(0.08, 0.03, 0.03), 0x6f777c, { x: 0.13, y: 0.6, z: 0.29 }));
  P.push(part(new THREE.TorusGeometry(0.205, 0.022, 4, 14), dark, { y: 0.62, rx: Math.PI / 2 }));
  P.push(part(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 10), shirt, { y: 0.79 }));
  P.push(part(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shirt, { y: 0.93, sx: 1.1, sy: 0.45 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.CapsuleGeometry(0.06, 0.14, 3, 6), shirt, { x: sd * 0.24, y: 0.82, z: 0.02, rz: sd * 0.16 }));
    P.push(part(new THREE.TorusGeometry(0.06, 0.02, 4, 8), shirt, { x: sd * 0.255, y: 0.72, z: 0.03, rx: Math.PI / 2 }));
    P.push(part(new THREE.CapsuleGeometry(0.048, 0.12, 3, 6), skin, { x: sd * 0.27, y: 0.62, z: 0.05, rz: sd * 0.1 }));
    P.push(part(new THREE.SphereGeometry(0.055, 6, 5), skin, { x: sd * 0.28, y: 0.52, z: 0.06 }));
  });
  P.push(part(new THREE.SphereGeometry(0.16, 10, 8), skin, { y: 1.07, n: 0.02 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.019, 4, 3), 0x24372f, { x: sd * 0.055, y: 1.08, z: 0.148, n: 0 }));
    P.push(part(new THREE.SphereGeometry(0.03, 5, 4), 0xe39a92, { x: sd * 0.09, y: 1.03, z: 0.125, n: 0, sz: 0.4 }));
  });
  P.push(part(new THREE.SphereGeometry(0.028, 5, 4), 0xc98f6c, { y: 1.05, z: 0.16, n: 0 }));
  P.push(part(new THREE.BoxGeometry(0.06, 0.012, 0.01), 0xb0605a, { y: 0.995, z: 0.152 }));
  P.push(part(new THREE.SphereGeometry(0.166, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), hair, { y: 1.085, z: 0.005, rx: -0.1 }));
  for (let i = 0; i < 7; i++) P.push(part(new THREE.SphereGeometry(0.04 - i * 0.002, 6, 5), hair, { x: -0.15 - i * 0.008, y: 1.0 - i * 0.04, z: -0.02 + i * 0.012, n: 0.14 }));
  P.push(part(new THREE.SphereGeometry(0.022, 4, 3), scarf, { x: -0.21, y: 0.72, z: 0.06 }));
  P.push(part(new THREE.SphereGeometry(0.178, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), scarf, { y: 1.09, rx: -0.32, z: -0.015, n: 0.14, ns: 6 }));
  P.push(part(new THREE.SphereGeometry(0.05, 6, 5), scarf, { y: 1.06, z: -0.17 }));
  [-1, 1].forEach((sd) => P.push(part(new THREE.ConeGeometry(0.035, 0.14, 4), scarf, { x: sd * 0.04, y: 0.98, z: -0.19, rz: sd * 0.4, rx: 0.25 })));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.TorusGeometry(0.042, 0.014, 5, 10), brass, { x: sd * 0.055, y: 1.215, z: 0.13, rx: -0.55 }));
    P.push(part(new THREE.CircleGeometry(0.036, 10), 0x3e4f5a, { x: sd * 0.055, y: 1.215, z: 0.135, rx: -0.55 }));
  });
  P.push(part(new THREE.BoxGeometry(0.03, 0.015, 0.02), brass, { y: 1.215, z: 0.15, rx: -0.55 }));
  { const sash = new THREE.TorusGeometry(0.235, 0.034, 6, 18); sash.rotateX(Math.PI / 2); sash.rotateZ(0.8); P.push(part(sash, rope, { y: 0.77, n: 0.2, ns: 8 })); }
  [0, 0.05].forEach((dz) => P.push(part(new THREE.TorusGeometry(0.1, 0.03, 5, 12), rope, { x: -0.3, y: 0.43, z: -0.04 + dz, ry: Math.PI / 2, n: 0.2, ns: 8 })));
  bake(P, body);
  // the lantern in her right hand
  const lanternG = new THREE.Group(); lanternG.position.set(0.3, 0.38, 0.08); body.add(lanternG);
  bake([part(new THREE.CylinderGeometry(0.055, 0.065, 0.03, 6), dark, { y: 0.065 }), part(new THREE.CylinderGeometry(0.065, 0.055, 0.03, 6), dark, { y: -0.075 }), part(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 3), dark, { y: 0.12 })], lanternG);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0xffcf72, 3)); lanternG.add(flame);
  const light = new THREE.PointLight(0xffc56b, 3.0, 5 * scale, 2); lanternG.add(light);
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), glow(0xffd27a, 1.8)); marker.position.y = 2.0; g.add(marker);
  g.scale.setScalar(scale);
  return { g, body, lanternG, light, marker };
}

// A child with a bucket, crouched on the grove's boardwalk to watch the crabs and mudskippers
// (owner's choice, November 2026, #219). Three looks are sketched in review/child-sketches.html;
// the agreed one becomes the default. No personal name: in the game they are just "a child".
export const CHILD_LOOKS = {
  // A: the rock-pooler: a sea-blue raincoat, blush wellies, a tin bucket and a little shrimp net
  A: { coat: 0x5f8fa8, coatDk: 0x4c7890, legs: 0x5f8fa8, boots: 0xc46f63, hair: 0x6b4532, bucket: 0x9fb0b8, bucketDk: 0x7f909a, net: true },
  // B: dungarees: blush dungarees over a cream top with sage stripes, two bunches, a small sun hat, a wooden bucket
  B: { coat: 0xefe3cf, coatDk: 0x8fae8a, legs: 0xc98a80, boots: 0x5e4634, hair: 0x3f2c24, bucket: 0xb08a5e, bucketDk: 0x7a5d40, bunches: true, sunhat: true, dungarees: 0xc98a80 },
  // C: the woolly jumper: a moss-green jumper, rolled brown trousers, bare muddy feet and a knitted hat
  C: { coat: 0x7d9a5a, coatDk: 0x66804a, legs: 0x8a6a4e, boots: null, hair: 0xb07a4a, bucket: 0xa79bb8, bucketDk: 0x857a98, beanie: 0x8fa6b8 }
};
export function makeChild(look = 'A', scale = 1) {
  const L = CHILD_LOOKS[look] || CHILD_LOOKS.A;
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [], SKIN = 0xe2b892, HY = 0.7, HZ = 0.08;
  // crouched: feet flat, knees up in front, sitting back on the heels
  [-1, 1].forEach((sd) => {
    const ankle = [sd * 0.095, 0.07, 0.07], knee = [sd * 0.11, 0.34, 0.2], hip = [sd * 0.08, 0.27, -0.06];
    if (L.boots) { P.push(part(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 7), L.boots, { x: ankle[0], y: 0.08, z: 0.07, n: 0.08 })); P.push(part(new THREE.BoxGeometry(0.11, 0.05, 0.17), L.boots, { x: ankle[0], y: 0.025, z: 0.1 })); }
    else { P.push(part(new THREE.BoxGeometry(0.1, 0.045, 0.16), SKIN, { x: ankle[0], y: 0.022, z: 0.1 })); P.push(part(new THREE.BoxGeometry(0.1, 0.02, 0.09), 0x5a4636, { x: ankle[0], y: 0.01, z: 0.14 })); }
    P.push(limb(ankle, knee, 0.055, L.boots ? L.legs : SKIN));
    if (!L.boots) P.push(part(new THREE.TorusGeometry(0.06, 0.022, 4, 8), L.legs, { x: knee[0] * 0.98, y: 0.29, z: 0.17, rx: 1.2 }));   // rolled trouser cuffs
    P.push(limb(knee, hip, 0.065, L.dungarees || L.legs));
  });
  // body, leaning a little forward to look down
  P.push(limb([0, 0.28, -0.05], [0, 0.52, 0.03], 0.13, L.dungarees || L.coat, { n: 0.1 }));
  if (L.dungarees) {
    P.push(limb([0, 0.42, -0.0], [0, 0.56, 0.04], 0.118, L.coat));                          // the top under the bib
    P.push(part(new THREE.BoxGeometry(0.17, 0.14, 0.03), L.dungarees, { y: 0.45, z: 0.12, rx: -0.25 }));
    [-1, 1].forEach((sd) => P.push(rod([sd * 0.07, 0.51, 0.12], [sd * 0.09, 0.6, 0.0], 0.012, L.dungarees)));
  }
  if (L.net === true) P.push(part(new THREE.TorusGeometry(0.12, 0.02, 4, 12), L.coatDk, { y: 0.55, z: 0.02, rx: Math.PI / 2 }));    // the coat's collar
  // arms: the left hand holds the bucket's handle; the right rests on a knee (or holds the shrimp net)
  const sh = 0.53;
  P.push(limb([-0.14, sh, 0.02], [-0.24, 0.36, 0.1], 0.045, L.coat));
  P.push(limb([-0.24, 0.36, 0.1], [-0.27, 0.27, 0.15], 0.04, L.coat));
  P.push(part(new THREE.SphereGeometry(0.04, 6, 5), SKIN, { x: -0.27, y: 0.25, z: 0.16 }));
  if (L.net) {
    P.push(limb([0.14, sh, 0.02], [0.2, 0.42, 0.2], 0.045, L.coat));
    P.push(part(new THREE.SphereGeometry(0.04, 6, 5), SKIN, { x: 0.21, y: 0.4, z: 0.24 }));
    P.push(rod([0.2, 0.34, 0.16], [0.26, 0.5, 0.62], 0.011, 0x8c6b4b));
    P.push(part(new THREE.TorusGeometry(0.08, 0.008, 4, 12), 0x8c6b4b, { x: 0.27, y: 0.52, z: 0.71, rx: 1.3 }));
    P.push(part(new THREE.ConeGeometry(0.075, 0.13, 8, 1, true), 0xe7e2cf, { x: 0.27, y: 0.47, z: 0.72, rx: 0.25 }));
  } else {
    P.push(limb([0.14, sh, 0.02], [0.19, 0.42, 0.14], 0.045, L.coat));
    P.push(limb([0.19, 0.42, 0.14], [0.13, 0.36, 0.25], 0.04, L.coat));
    P.push(part(new THREE.SphereGeometry(0.04, 6, 5), SKIN, { x: 0.12, y: 0.355, z: 0.28 }));
  }
  if (L.dungarees) [-1, 1].forEach((sd) => [0.46, 0.4].forEach((y) => P.push(part(new THREE.TorusGeometry(0.046, 0.012, 4, 8), L.coatDk, { x: sd * 0.2, y: y - (sd < 0 ? 0.02 : 0), z: 0.09, rx: 1.0, rz: sd * 0.5 }))));   // stripes on the sleeves
  // the bucket on the boardwalk beside them
  // the bucket is its own piece, so it can stay on the ground when the child turns (#233)
  const B = [];
  B.push(part(new THREE.CylinderGeometry(0.1, 0.08, 0.17, 10), L.bucket, { x: -0.31, y: 0.085, z: 0.16, n: 0.08 }));
  B.push(part(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 10), 0x6f9aa0, { x: -0.31, y: 0.16, z: 0.16, n: 0 }));     // a little water in it
  B.push(part(new THREE.TorusGeometry(0.1, 0.008, 4, 12), L.bucketDk, { x: -0.31, y: 0.17, z: 0.16, rx: Math.PI / 2 }));
  B.push(part(new THREE.TorusGeometry(0.1, 0.006, 4, 10, Math.PI), L.bucketDk, { x: -0.31, y: 0.17, z: 0.16, ry: 0.4 }));
  // head and face: eyes, brows, a nose, rosy cheeks and a calm mouth, like the keepers
  P.push(part(new THREE.SphereGeometry(0.13, 10, 8), SKIN, { y: HY, z: HZ, n: 0.02 }));
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.017, 4, 3), 0x24372f, { x: sd * 0.045, y: HY + 0.0, z: HZ + 0.12, n: 0 }));
    P.push(part(new THREE.BoxGeometry(0.04, 0.012, 0.015), L.hair, { x: sd * 0.048, y: HY + 0.04, z: HZ + 0.118, rz: -sd * 0.12 }));
    P.push(part(new THREE.SphereGeometry(0.026, 5, 4), 0xe39a92, { x: sd * 0.075, y: HY - 0.035, z: HZ + 0.1, n: 0, sz: 0.4 }));
  });
  P.push(part(new THREE.SphereGeometry(0.02, 5, 4), 0xc98f6c, { y: HY - 0.015, z: HZ + 0.13, n: 0 }));
  P.push(part(new THREE.BoxGeometry(0.045, 0.01, 0.01), 0xb0605a, { y: HY - 0.06, z: HZ + 0.122 }));
  P.push(part(new THREE.SphereGeometry(0.135, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.1), L.hair, { y: HY + 0.012, z: HZ - 0.005, rx: -0.14 }));
  [-1, 1].forEach((sd) => P.push(part(new THREE.SphereGeometry(0.045, 6, 5), L.hair, { x: sd * 0.11, y: HY + 0.01, z: HZ - 0.01, sy: 1.25, n: 0.12 })));
  if (L.bunches) [-1, 1].forEach((sd) => { P.push(part(new THREE.SphereGeometry(0.055, 6, 5), L.hair, { x: sd * 0.16, y: HY + 0.02, z: HZ - 0.05, sy: 1.3, rz: sd * 0.5, n: 0.12 })); P.push(part(new THREE.SphereGeometry(0.018, 4, 3), 0xc46f63, { x: sd * 0.125, y: HY + 0.05, z: HZ - 0.04 })); });
  if (L.sunhat) { const hm = new THREE.Matrix4().makeRotationX(-0.18).setPosition(0, HY + 0.095, HZ - 0.01);
    P.push(part(new THREE.CylinderGeometry(0.25, 0.26, 0.025, 16), 0xd8b66a, { n: 0.15, m: hm })); P.push(part(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 12), 0xc9a454, { y: 0.05, m: hm })); P.push(part(new THREE.CylinderGeometry(0.132, 0.132, 0.03, 12), 0x8fae8a, { y: 0.02, m: hm })); }
  if (L.beanie) { P.push(part(new THREE.SphereGeometry(0.142, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), L.beanie, { y: HY + 0.03, z: HZ - 0.01, rx: -0.2, n: 0.14, ns: 6 })); P.push(part(new THREE.TorusGeometry(0.128, 0.025, 4, 14), L.beanie, { y: HY + 0.04, z: HZ - 0.0, rx: Math.PI / 2 - 0.2 })); P.push(part(new THREE.SphereGeometry(0.04, 6, 5), 0xefe3cf, { y: HY + 0.17, z: HZ - 0.03, n: 0.2 })); }
  bake(P, body);
  const bucket = new THREE.Group(); bake(B, bucket); g.add(bucket);
  g.scale.setScalar(scale);
  return { g, body, bucket };
}

// A shore crab (owner's note #232: the old one was a blob with sticks on top). A wide, low shell, two black eyes on
// short stalks, two claws held out in front with open pincers, and three thin legs each side, so it reads as a crab.
// It faces +x and scuttles sideways (along z). About 0.5 wide at scale 1.
export function makeCrab(col = 0xd9643f, s = 1) {
  const g = new THREE.Group(), P = [];
  const c = new THREE.Color(col), dark = c.clone().multiplyScalar(0.78).getHex(), pale = c.clone().lerp(new THREE.Color(0xf6c8a0), 0.35).getHex();
  P.push(part(new THREE.SphereGeometry(0.13, 9, 5), col, { y: 0.075, sx: 0.8, sy: 0.42, sz: 1.15, n: 0.1 }));
  P.push(part(new THREE.SphereGeometry(0.12, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pale, { y: 0.07, sx: 0.78, sy: 0.3, sz: 1.1 }));   // the paler underside
  [-1, 1].forEach((sd) => {
    // eyes on short stalks, at the front edge of the shell
    P.push(rod([0.075, 0.1, sd * 0.035], [0.095, 0.155, sd * 0.045], 0.011, dark));
    P.push(part(new THREE.SphereGeometry(0.022, 6, 5), 0x24372f, { x: 0.097, y: 0.165, z: sd * 0.046, n: 0 }));
    // a claw: an arm, a fat hand and an open pincer
    P.push(limb([0.05, 0.065, sd * 0.1], [0.16, 0.085, sd * 0.13], 0.02, dark));
    P.push(part(new THREE.SphereGeometry(0.042, 7, 5), col, { x: 0.19, y: 0.09, z: sd * 0.13, sx: 1.35, sy: 0.85, n: 0.08 }));
    P.push(part(new THREE.ConeGeometry(0.016, 0.07, 5), pale, { x: 0.255, y: 0.105, z: sd * 0.13, rz: -Math.PI / 2 - 0.35 }));
    P.push(part(new THREE.ConeGeometry(0.013, 0.06, 5), pale, { x: 0.25, y: 0.07, z: sd * 0.13, rz: -Math.PI / 2 + 0.3 }));
    // three thin legs each side, bent at the knee, feet on the ground
    for (let k = 0; k < 3; k++) {
      const x = 0.03 - k * 0.055, hip = [x, 0.07, sd * 0.13], knee = [x - 0.02, 0.11, sd * 0.22], foot = [x - 0.04, 0.0, sd * 0.27];
      P.push(rod(hip, knee, 0.011, dark)); P.push(rod(knee, foot, 0.009, dark));
    }
  });
  bake(P, g);
  g.scale.setScalar(s);
  return g;
}

// A close-up villager (stage 7, #266, sketches): the people met at eye level inside a place (on the quay, up the hill),
// built like the keepers and the child, with a face (eyes, brows, a nose, rosy cheeks and a calm mouth), arms, hands,
// legs and boots. The town keeps its little villagers, seen from high above. Not used in the game until the owner has
// chosen the looks. o: top, top2 (trim), legs, skirt, boots, hair, hairStyle ('short', 'bun', 'plait', 'long', 'bald'),
// beard, hat ('cap', 'peaked', 'beanie', 'souwester', 'headscarf', 'sunhat', 'beehat'), hatCol, apron, coat (long coat colour), vest, belt, tools ('birding'),
// stripes, scarf, buttons, hold ('basket', 'rod', 'papers', 'binoculars', 'peg', 'smoker', 'billhook', 'none'), gloves, skin, height (1 = as tall as the Netmender).
export function makePerson(o = {}, scale = 1) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const P = [], A = [], SKIN = o.skin || 0xe2b892, H = o.height || 1;
  const top = o.top || 0x9cc4b8, legs = o.legs || 0x5a6a62, boots = o.boots || 0x3a3230, hair = o.hair || 0x5a3c2e;
  const HY = 1.08, HIP = 0.5, SH = 0.93;
  // legs and boots, or a skirt to below the knee
  // (sit: seated, for the Commons' meeting, #444: thighs forward along a seat whose top is 0.39 up, shins down to the
  // boots; a skirt then drapes over the thighs and to the knee instead of hanging straight)
  if (o.sit) {
    [-1, 1].forEach((sd) => {
      const x = sd * 0.09, cloth = o.skirt || legs;
      P.push(part(new THREE.BoxGeometry(0.13, 0.06, 0.2), boots, { x, y: 0.03, z: 0.4 }));
      P.push(part(new THREE.CylinderGeometry(0.065, 0.07, 0.16, 7), boots, { x, y: 0.11, z: 0.37 }));
      P.push(limb([x, 0.46, 0.0], [x, 0.46, 0.34], o.skirt ? 0.085 : 0.072, cloth));
      P.push(limb([x, 0.44, 0.37], [x, 0.18, 0.37], 0.06, o.skirt ? (o.stockings || legs) : legs));
    });
    if (o.skirt) P.push(part(new THREE.CylinderGeometry(0.19, 0.22, 0.14, 10), o.skirt, { y: 0.5, n: 0.08 }));
  } else [-1, 1].forEach((sd) => {
    P.push(part(new THREE.BoxGeometry(0.13, 0.06, 0.2), boots, { x: sd * 0.09, y: 0.03, z: 0.03 }));
    P.push(part(new THREE.CylinderGeometry(0.065, 0.07, 0.16, 7), boots, { x: sd * 0.09, y: 0.11 }));
    if (!o.skirt) P.push(part(new THREE.CylinderGeometry(0.07, 0.075, 0.36, 7), legs, { x: sd * 0.09, y: 0.36 }));
    else P.push(part(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 6), o.stockings || legs, { x: sd * 0.09, y: 0.27 }));
  });
  if (o.skirt && !o.sit) P.push(part(new THREE.CylinderGeometry(0.17, 0.27, 0.42, 10), o.skirt, { y: 0.44, n: 0.08 }));
  // the body: a top, or a long coat to the knee
  P.push(part(new THREE.CylinderGeometry(0.19, 0.2, 0.46, 10), top, { y: 0.71, n: 0.08 }));
  P.push(part(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), top, { y: SH - 0.01, sx: 1.12, sy: 0.4, sz: 0.85 }));
  if (o.coat) { P.push(o.sit ? part(new THREE.CylinderGeometry(0.21, 0.24, 0.44, 10, 1, true), o.coat, { y: 0.73, n: 0.08 }) : part(new THREE.CylinderGeometry(0.21, 0.28, 0.62, 10, 1, true), o.coat, { y: 0.64, n: 0.08 })); P.push(part(new THREE.SphereGeometry(0.215, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), o.coat, { y: SH - 0.005, sx: 1.12, sy: 0.42, sz: 0.86 })); }
  if (o.stripes) for (let i = 0; i < 3; i++) P.push(part(new THREE.CylinderGeometry(0.197, 0.199, 0.03, 10), o.stripes, { y: 0.56 + i * 0.1 }));
  // an apron curves round the front of the body (and over the skirt, if there is one), tied at the waist, with a bib
  if (o.apron) {
    const arc = (r0, r1, y0, y1) => P.push(part(new THREE.CylinderGeometry(r1, r0, y1 - y0, 10, 1, true, -0.75, 1.5), o.apron, { y: (y0 + y1) / 2, n: 0.06 }));
    if (o.skirt && !o.sit) { arc(0.282, 0.2, 0.23, 0.66); arc(0.206, 0.206, 0.66, 0.78); } else arc(0.212, 0.206, o.sit ? 0.5 : 0.4, 0.78);
    P.push(part(new THREE.CylinderGeometry(0.2, 0.198, 0.16, 10, 1, true, -0.5, 1.0), o.apron, { y: 0.85, sx: 1.03, sz: 1.04 }));
    P.push(part(new THREE.TorusGeometry(0.205, 0.012, 3, 14), o.apron, { y: 0.78, rx: Math.PI / 2 }));
  }
  // (#467) a field vest, open at the front, with four flapped pockets; and a belt with a few things hanging from it
  if (o.vest) {
    P.push(part(new THREE.CylinderGeometry(0.207, 0.217, 0.42, 12, 1, true, 0.32, Math.PI * 2 - 0.64), o.vest, { y: 0.71, n: 0.08 }));
    P.push(part(new THREE.SphereGeometry(0.212, 12, 6, Math.PI / 2 + 0.32, Math.PI * 2 - 0.64, 0, Math.PI / 2), o.vest, { y: SH - 0.008, sx: 1.12, sy: 0.4, sz: 0.86 }));
    const flap = new THREE.Color(o.vest).multiplyScalar(0.8).getHex();
    [-1, 1].forEach((sd) => [0.6, 0.77].forEach((y) => {
      const r = y < 0.7 ? 0.222 : 0.218, a = 0.5, x = sd * Math.sin(a) * r, z = Math.cos(a) * r;
      P.push(part(new THREE.BoxGeometry(0.085, 0.075, 0.022), o.vest, { x, y, z, ry: sd * a, n: 0.05 }));
      P.push(part(new THREE.BoxGeometry(0.09, 0.024, 0.028), flap, { x: x * 1.02, y: y + 0.035, z: z * 1.02, ry: sd * a }));
    }));
  }
  if (o.belt) {
    P.push(part(new THREE.TorusGeometry(0.212, 0.02, 4, 16), o.belt, { y: 0.5, rx: Math.PI / 2 }));
    P.push(part(new THREE.BoxGeometry(0.05, 0.045, 0.02), 0xc9a454, { y: 0.5, z: 0.225, n: 0 }));
    if (o.tools === 'birding') {
      // a tin water flask on the right hip
      P.push(part(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 8), 0x9aa3a8, { x: 0.2, y: 0.4, z: 0.07, n: 0.04 }));
      P.push(part(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 6), 0x4a4440, { x: 0.2, y: 0.475, z: 0.07 }));
      // a leather pouch on the left hip
      P.push(part(new THREE.BoxGeometry(0.06, 0.1, 0.09), 0x8a6440, { x: -0.215, y: 0.42, z: 0.07, n: 0.06 }));
      P.push(part(new THREE.BoxGeometry(0.066, 0.04, 0.095), 0x6e4e32, { x: -0.218, y: 0.46, z: 0.07 }));
      // a brass magnifying glass hanging at the front left
      P.push(part(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 5), 0x6e4e32, { x: -0.11, y: 0.45, z: 0.2 }));
      P.push(part(new THREE.TorusGeometry(0.032, 0.008, 4, 12), 0xc9a454, { x: -0.11, y: 0.385, z: 0.205, n: 0 }));
      P.push(part(new THREE.CylinderGeometry(0.028, 0.028, 0.004, 10), 0xcfe3ea, { x: -0.11, y: 0.385, z: 0.205, rx: Math.PI / 2, n: 0 }));
      // a little field notebook with a pencil, at the front right
      P.push(part(new THREE.BoxGeometry(0.065, 0.085, 0.018), 0x4f6b52, { x: 0.11, y: 0.43, z: 0.21, n: 0.04 }));
      P.push(part(new THREE.BoxGeometry(0.058, 0.077, 0.006), 0xefe6cf, { x: 0.11, y: 0.43, z: 0.222, n: 0 }));
      P.push(part(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 5), 0xd9a441, { x: 0.152, y: 0.44, z: 0.215, rz: 0.15 }));
    }
  }
  if (o.buttons) [0.62, 0.72, 0.82].forEach((y) => P.push(part(new THREE.SphereGeometry(0.018, 5, 4), o.buttons, { y, z: (o.coat ? 0.255 : 0.2) - (y - 0.62) * 0.15, n: 0 })));
  if (o.scarf) { P.push(part(new THREE.TorusGeometry(0.12, 0.05, 5, 12), o.scarf, { y: SH + 0.05, rx: Math.PI / 2 })); P.push(part(new THREE.BoxGeometry(0.07, 0.22, 0.03), o.scarf, { x: 0.07, y: SH - 0.08, z: 0.21 + (o.coat ? 0.04 : 0), rz: 0.1 })); }
  // arms and hands: what they hold decides how the right arm sits
  const sleeve = o.coat || top, hand = (x, y, z) => P.push(part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x, y, z }));
  if (o.hold === 'binoculars') {
    // (#465) the birdwatcher in the mangroves' hide: binoculars held up to the eyes in both hands, elbows out. Both arms
    // and the binoculars are one piece that swings down from the shoulders (`arms`, #468), to lower them to the chest
    [-1, 1].forEach((sd) => { A.push(limb([sd * 0.21, SH - 0.03, 0], [sd * 0.24, 0.84, 0.16], 0.058, sleeve)); A.push(limb([sd * 0.24, 0.84, 0.16], [sd * 0.08, 1.03, 0.27], 0.05, sleeve)); A.push(part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: sd * 0.075, y: 1.05, z: 0.29 })); });
    [-1, 1].forEach((sd) => { A.push(part(new THREE.CylinderGeometry(0.03, 0.034, 0.13, 8), 0x3a3a3f, { x: sd * 0.045, y: 1.1, z: 0.25, rx: Math.PI / 2, n: 0.04 }));
      A.push(part(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 8), 0x9fc4d8, { x: sd * 0.045, y: 1.1, z: 0.318, rx: Math.PI / 2, n: 0 })); });
    A.push(part(new THREE.BoxGeometry(0.06, 0.02, 0.05), 0x3a3a3f, { y: 1.1, z: 0.24 }));
  } else if (o.hold === 'peg') {
    // (#469) the hill's washer, pegging out the washing: both hands raised in front to the line, a piece swinging down from
    // the shoulders like the birdwatcher's (`arms`), down to the basket, and back up to the line
    [-1, 1].forEach((sd) => { A.push(limb([sd * 0.21, SH - 0.03, 0], [sd * 0.25, 0.98, 0.16], 0.058, sleeve)); A.push(limb([sd * 0.25, 0.98, 0.16], [sd * 0.1, 1.15, 0.29], 0.05, sleeve));
      A.push(part(new THREE.SphereGeometry(0.05, 6, 5), SKIN, { x: sd * 0.1, y: 1.16, z: 0.3 })); });
  } else if (o.hold === 'billhook') {
    // (#483) the hill's hedge mender: both gloved hands forward at chest height, a billhook in the right. The arms are one
    // piece that swings from the shoulders (`arms`), so each stroke chops down at the hedge
    [-1, 1].forEach((sd) => { A.push(limb([sd * 0.21, SH - 0.03, 0], [sd * 0.24, 0.78, 0.14], 0.058, sleeve)); A.push(limb([sd * 0.24, 0.78, 0.14], [sd * 0.11, 0.8, 0.32], 0.05, sleeve));
      A.push(part(new THREE.SphereGeometry(0.052, 6, 5), o.gloves || SKIN, { x: sd * 0.1, y: 0.8, z: 0.35 })); });
    // the billhook: a short wooden handle, a broad blade and its hooked tip, pointing up and forward
    A.push(rod([0.1, 0.74, 0.35], [0.1, 0.92, 0.39], 0.017, 0x8c6b4b));
    A.push(part(new THREE.BoxGeometry(0.014, 0.17, 0.065), 0xa3a8ab, { x: 0.1, y: 1.0, z: 0.42, rx: 0.2, n: 0.04 }));
    A.push(part(new THREE.BoxGeometry(0.014, 0.035, 0.06), 0xa3a8ab, { x: 0.1, y: 1.08, z: 0.47, rx: 1.0, n: 0.04 }));
  } else { P.push(limb([-0.21, SH - 0.03, 0], [-0.25, 0.68, 0.03], 0.058, sleeve)); P.push(limb([-0.25, 0.68, 0.03], [-0.25, 0.5, 0.06], 0.05, sleeve)); hand(-0.25, 0.46, 0.07); }
  if (o.hold === 'binoculars' || o.hold === 'peg' || o.hold === 'billhook') { /* both arms are drawn above */ } else if (o.hold === 'smoker') {
    // (#483) the hill's beekeeper: a bee smoker held in front in the right hand, a little tin can with a spout and leather
    // bellows behind it; the scene puffs smoke from its spout (0.2, 0.83, 0.37)
    P.push(limb([0.21, SH - 0.03, 0], [0.27, 0.7, 0.08], 0.058, sleeve)); P.push(limb([0.27, 0.7, 0.08], [0.2, 0.66, 0.22], 0.05, sleeve)); hand(0.2, 0.65, 0.25);
    P.push(part(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 8), 0xb9b4a8, { x: 0.2, y: 0.67, z: 0.33, n: 0.05 }));
    P.push(part(new THREE.ConeGeometry(0.048, 0.06, 8), 0xa9a49a, { x: 0.2, y: 0.77, z: 0.33 }));
    P.push(part(new THREE.CylinderGeometry(0.011, 0.015, 0.06, 6), 0xa9a49a, { x: 0.2, y: 0.81, z: 0.35, rx: 0.5 }));
    P.push(part(new THREE.BoxGeometry(0.05, 0.1, 0.05), 0x8a6a4e, { x: 0.2, y: 0.66, z: 0.25, n: 0.1 }));
  } else if (o.hold === 'basket' || o.hold === 'loaves') {
    P.push(limb([0.21, SH - 0.03, 0], [0.27, 0.7, 0.06], 0.058, sleeve)); P.push(limb([0.27, 0.7, 0.06], [0.24, 0.62, 0.2], 0.05, sleeve)); hand(0.23, 0.6, 0.23);
    P.push(part(new THREE.CylinderGeometry(0.13, 0.1, 0.14, 9), 0xb08a5e, { x: 0.27, y: 0.46, z: 0.22, n: 0.22, ns: 9 }));
    P.push(part(new THREE.TorusGeometry(0.11, 0.012, 4, 10, Math.PI), 0x9a7650, { x: 0.27, y: 0.53, z: 0.22, ry: Math.PI / 2 }));
    // loaves of bread (the Commons' Baker and the furnace-keeper, #444), or a little fruit
    if (o.hold === 'loaves') [[0.23, 0.18, 0.5], [0.31, 0.25, -0.4]].forEach(([x, z, ry]) => P.push(part(new THREE.CapsuleGeometry(0.04, 0.09, 3, 7), 0xc98f4a, { x, y: 0.54, z, rz: Math.PI / 2, ry, n: 0.1 })));
    else [0xe8a7b4, 0x8fbb6c, 0xf5d36b].forEach((c, i) => P.push(part(new THREE.SphereGeometry(0.035, 5, 4), c, { x: 0.23 + i * 0.04, y: 0.54, z: 0.2 + (i % 2) * 0.04, n: 0 })));
  } else if (o.hold === 'crook') {
    // a shepherd's crook, held upright (the Commons' Shepherdess, #394)
    P.push(limb([0.21, SH - 0.03, 0], [0.27, 0.7, 0.08], 0.058, sleeve)); P.push(limb([0.27, 0.7, 0.08], [0.27, 0.66, 0.22], 0.05, sleeve)); hand(0.27, 0.65, 0.24);
    P.push(rod([0.29, 0.0, 0.26], [0.27, 1.38, 0.24], 0.016, 0x8c6b4b)); P.push(part(new THREE.TorusGeometry(0.07, 0.016, 4, 10, Math.PI * 1.3), 0x8c6b4b, { x: 0.2, y: 1.4, z: 0.24, rz: -0.3 }));
  } else if (o.hold && o.hold !== 'shovel' && o.hold !== 'sack' && o.hold !== 'hoop' && o.hold !== 'kite' && o.hold !== 'rod' && o.hold !== 'papers') {
    // something small hanging from the right hand: a coil of rope, a bag of tools, a ring of keys or a satchel (#394)
    P.push(limb([0.21, SH - 0.03, 0], [0.25, 0.68, 0.03], 0.058, sleeve)); P.push(limb([0.25, 0.68, 0.03], [0.25, 0.5, 0.06], 0.05, sleeve)); hand(0.25, 0.46, 0.07);
    if (o.hold === 'rope') P.push(part(new THREE.TorusGeometry(0.09, 0.028, 5, 12), 0xc9b48a, { x: 0.27, y: 0.36, z: 0.08, ry: Math.PI / 2, n: 0.1 }));
    if (o.hold === 'toolbag') { P.push(part(new THREE.BoxGeometry(0.2, 0.13, 0.1), 0x7a5a40, { x: 0.27, y: 0.33, z: 0.08, n: 0.08 })); P.push(part(new THREE.TorusGeometry(0.06, 0.01, 3, 8, Math.PI), 0x5e4634, { x: 0.27, y: 0.39, z: 0.08 })); P.push(part(new THREE.BoxGeometry(0.02, 0.08, 0.02), 0x9aa0a6, { x: 0.22, y: 0.43, z: 0.08 })); }
    if (o.hold === 'keys') { P.push(part(new THREE.TorusGeometry(0.035, 0.007, 3, 10), 0xd8b66a, { x: 0.26, y: 0.4, z: 0.08 })); [-0.02, 0.02].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.012, 0.06, 0.005), 0xd8b66a, { x: 0.26 + dx, y: 0.35, z: 0.08 }))); }
    if (o.hold === 'satchel') { P.push(part(new THREE.BoxGeometry(0.2, 0.15, 0.07), 0x9a7650, { x: -0.22, y: 0.52, z: 0.05, n: 0.08 })); P.push(part(new THREE.TorusGeometry(0.27, 0.01, 3, 16), 0x7a5a40, { y: 0.78, rx: Math.PI / 2, ry: 0.7 })); }
  } else if (o.hold === 'rod') {
    P.push(limb([0.21, SH - 0.03, 0], [0.26, 0.72, 0.12], 0.058, sleeve)); P.push(limb([0.26, 0.72, 0.12], [0.18, 0.66, 0.3], 0.05, sleeve)); hand(0.17, 0.65, 0.33);
    P.push(rod([0.14, 0.5, 0.2], [0.3, 1.3, 1.0], 0.012, 0x5e4634)); P.push(rod([0.3, 1.3, 1.0], [0.3, o.lineY ?? 0.2, 1.05], 0.003, 0xf4f2ec));   // lineY: where the line meets the water
  } else if (o.hold === 'papers') {
    P.push(limb([0.21, SH - 0.03, 0], [0.26, 0.7, 0.1], 0.058, sleeve)); P.push(limb([0.26, 0.7, 0.1], [0.12, 0.7, 0.26], 0.05, sleeve)); hand(0.1, 0.7, 0.28);
    P.push(part(new THREE.BoxGeometry(0.2, 0.26, 0.02), 0x8a6a4e, { x: 0.04, y: 0.72, z: 0.29, rx: -0.5 })); P.push(part(new THREE.BoxGeometry(0.17, 0.21, 0.01), 0xf6f1df, { x: 0.04, y: 0.73, z: 0.3, rx: -0.5 }));
  } else if (o.hold === 'shovel') {
    // a long-handled shovel held in front, its blade resting on the ground (the Mill's furnace-keeper, #284)
    P.push(limb([0.21, SH - 0.03, 0], [0.27, 0.7, 0.1], 0.058, sleeve)); P.push(limb([0.27, 0.7, 0.1], [0.19, 0.64, 0.24], 0.05, sleeve)); hand(0.18, 0.63, 0.26);
    P.push(rod([0.14, 0.06, 0.42], [0.21, 1.0, 0.1], 0.018, 0x9a7650)); P.push(part(new THREE.BoxGeometry(0.2, 0.025, 0.24), 0x6f6a72, { x: 0.135, y: 0.035, z: 0.5, rx: 0.15, n: 0.06 }));
  } else if (o.hold === 'sack') {
    // a plump flour sack slung over the right shoulder and down the back, its tied neck held in front (the miller and
    // the watermiller, #284); it sits out to the side, clear of the head
    P.push(limb([0.21, SH - 0.03, 0], [0.33, SH + 0.02, 0.1], 0.058, sleeve)); P.push(limb([0.33, SH + 0.02, 0.1], [0.27, SH + 0.1, 0.12], 0.05, sleeve)); hand(0.27, SH + 0.12, 0.12);
    P.push(part(new THREE.SphereGeometry(0.22, 9, 7), 0xd9c39a, { x: 0.34, y: SH + 0.0, z: -0.22, sx: 0.9, sy: 1.05, sz: 1.2, rx: 0.5, n: 0.16, ns: 8 }));
    P.push(part(new THREE.CapsuleGeometry(0.05, 0.16, 3, 6), 0xc9b48a, { x: 0.3, y: SH + 0.12, z: -0.02, rx: Math.PI / 2 - 0.3 })); P.push(part(new THREE.TorusGeometry(0.045, 0.011, 3, 8), 0x8a6a4e, { x: 0.27, y: SH + 0.13, z: 0.06 }));
  } else if (o.hold === 'hoop') {
    // a stick in hand, guiding a wooden hoop that rolls beside them (the Mill's children, #284)
    P.push(limb([0.21, SH - 0.03, 0], [0.27, 0.68, 0.1], 0.058, sleeve)); P.push(limb([0.27, 0.68, 0.1], [0.25, 0.56, 0.24], 0.05, sleeve)); hand(0.25, 0.54, 0.27);
    P.push(rod([0.25, 0.54, 0.27], [0.32, 0.32, 0.5], 0.01, 0x8c6b4b));
    P.push(part(new THREE.TorusGeometry(0.26, 0.018, 5, 22), 0xc9a774, { x: 0.36, y: 0.27, z: 0.5, ry: Math.PI / 2, n: 0.06 }));
  } else if (o.hold === 'kite') {
    // the right arm raised, holding a kite's string up and out in front (the Harbour's green, #342); the string itself
    // is drawn by the scene, from this hand (0.24, 1.2, 0.26) up to the kite
    P.push(limb([0.21, SH - 0.03, 0], [0.28, 1.04, 0.1], 0.058, sleeve)); P.push(limb([0.28, 1.04, 0.1], [0.24, 1.17, 0.24], 0.05, sleeve)); hand(0.24, 1.2, 0.26);
  } else { P.push(limb([0.21, SH - 0.03, 0], [0.25, 0.68, 0.03], 0.058, sleeve)); P.push(limb([0.25, 0.68, 0.03], [0.25, 0.5, 0.06], 0.05, sleeve)); hand(0.25, 0.46, 0.07); }
  // head and face, like the keepers': eyes, brows, a nose, rosy cheeks and a calm mouth
  const headFrom = P.length;
  P.push(part(new THREE.CylinderGeometry(0.06, 0.065, 0.08, 7), SKIN, { y: SH + 0.03 }));
  P.push(part(new THREE.SphereGeometry(0.15, 10, 8), SKIN, { y: HY, n: 0.02 }));
  const brow = o.beard || hair;
  [-1, 1].forEach((sd) => {
    P.push(part(new THREE.SphereGeometry(0.018, 4, 3), 0x24372f, { x: sd * 0.052, y: HY + 0.005, z: 0.14, n: 0 }));
    P.push(part(new THREE.BoxGeometry(0.05, 0.014, 0.018), brow === 'none' ? hair : brow, { x: sd * 0.056, y: HY + 0.048, z: 0.137, rz: -sd * 0.12 }));
    P.push(part(new THREE.SphereGeometry(0.028, 5, 4), 0xe39a92, { x: sd * 0.085, y: HY - 0.038, z: 0.118, n: 0, sz: 0.4 }));
  });
  P.push(part(new THREE.SphereGeometry(0.026, 5, 4), 0xc98f6c, { y: HY - 0.016, z: 0.15, n: 0 }));
  if (o.beard) { P.push(part(new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), o.beard, { y: HY - 0.02, z: 0.03, sz: 0.95, n: 0.16, ns: 9 })); P.push(part(new THREE.CapsuleGeometry(0.02, 0.08, 2, 5), o.beard, { y: HY - 0.05, z: 0.15, rz: Math.PI / 2 })); }
  else P.push(part(new THREE.BoxGeometry(0.055, 0.011, 0.01), 0xb0605a, { y: HY - 0.07, z: 0.143 }));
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
  if (o.hat === 'peaked') { P.push(part(new THREE.CylinderGeometry(0.165, 0.155, 0.1, 12), hc, { y: HY + 0.12 })); P.push(part(new THREE.BoxGeometry(0.2, 0.018, 0.1), 0x2a2f36, { y: HY + 0.075, z: 0.15, rx: 0.2 })); P.push(part(new THREE.TorusGeometry(0.158, 0.012, 3, 12), 0xd8b66a, { y: HY + 0.09, rx: Math.PI / 2 })); }
  if (o.hat === 'beanie') { P.push(part(new THREE.SphereGeometry(0.166, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hc, { y: HY + 0.03, rx: -0.15, n: 0.14, ns: 6 })); P.push(part(new THREE.TorusGeometry(0.152, 0.03, 4, 14), hc, { y: HY + 0.04, rx: Math.PI / 2 - 0.15 })); }
  if (o.hat === 'souwester') { P.push(part(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hc, { y: HY + 0.04, n: 0.08 })); P.push(part(new THREE.CylinderGeometry(0.21, 0.26, 0.03, 14), hc, { y: HY + 0.04, z: -0.03, rx: 0.18 })); }
  if (o.hat === 'headscarf') { P.push(part(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 1.9), hc, { y: HY + 0.012, z: -0.01, rx: -0.2, n: 0.12 })); P.push(part(new THREE.ConeGeometry(0.06, 0.1, 5), hc, { y: HY - 0.02, z: -0.16, rx: -1.3 })); }
  if (o.hat === 'sunhat') { const hm = new THREE.Matrix4().makeRotationX(-0.12).setPosition(0, HY + 0.11, -0.01); P.push(part(new THREE.CylinderGeometry(0.3, 0.31, 0.025, 16), 0xd8b66a, { n: 0.15, m: hm })); P.push(part(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 12), 0xc9a454, { y: 0.06, m: hm })); P.push(part(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 12), hc, { y: 0.02, m: hm })); }
  // (#483) the beekeeper's wide hat, its dark veil rolled up round the crown so the face shows
  if (o.hat === 'beehat') { P.push(part(new THREE.CylinderGeometry(0.28, 0.29, 0.022, 16), hc, { y: HY + 0.1, n: 0.1 })); P.push(part(new THREE.CylinderGeometry(0.135, 0.155, 0.13, 12), hc, { y: HY + 0.17, n: 0.1 }));
    P.push(part(new THREE.TorusGeometry(0.158, 0.026, 4, 14), 0x4a4a48, { y: HY + 0.13, rx: Math.PI / 2, n: 0.06 })); }
  // a child: the same figure, smaller (o.height), with a larger head so they read as a child, not a small grown-up
  if (o.child) {
    const m = new THREE.Matrix4().makeTranslation(0, HY + 0.035, 0).multiply(new THREE.Matrix4().makeScale(1.25, 1.25, 1.25)).multiply(new THREE.Matrix4().makeTranslation(0, -HY, 0));
    for (let i = headFrom; i < P.length; i++) P[i].applyMatrix4(m);
  }
  bake(P, body);
  let arms = null;
  if (A.length) { arms = new THREE.Group(); arms.position.y = SH - 0.03; body.add(arms); const inner = new THREE.Group(); inner.position.y = -(SH - 0.03); arms.add(inner); bake(A, inner); }
  g.scale.setScalar(scale * H);
  return { g, body, arms };
}

// The Hayward (the Commons' keeper, #394, look A, "the hedge-keeper"): a moss-green coat over a cream shirt, a mustard
// neckerchief, a wide brown felt hat, a hazel staff, a horn on a strap and his lantern; a deep brown complexion and a
// dark beard. Built on makePerson, like the people met at eye level, so the town's keeper and the lesson's are one man.
export function makeHayward(scale = 1) {
  const f = makePerson({ top: 0xefe3cf, coat: 0x6f8f4e, legs: 0x7a5a40, boots: 0x4a3a30, hair: 0x2e2420, beard: 0x2e2420, scarf: 0xe8c27a, skin: 0x7a4a30 }, 1);
  const P = [], dark = 0x3a3230;
  // the wide felt hat
  P.push(part(new THREE.CylinderGeometry(0.27, 0.28, 0.025, 16), 0x7a5a40, { y: 1.19 }));
  P.push(part(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 12), 0x7a5a40, { y: 1.27 }));
  P.push(part(new THREE.CylinderGeometry(0.162, 0.162, 0.03, 12), 0x3b3a40, { y: 1.215 }));
  // the hazel staff in his right hand
  { const A = new THREE.Vector3(0.27, 0.0, 0.15), B = new THREE.Vector3(0.24, 1.42, 0.02), len = A.distanceTo(B);
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1));
    P.push(part(new THREE.CylinderGeometry(0.018, 0.018, len, 6), 0x8c6b4b, { m, n: 0.06 })); }
  // the horn on its strap
  P.push(part(new THREE.TorusGeometry(0.235, 0.011, 3, 18), 0x6b4a34, { y: 0.76, rx: Math.PI / 2, ry: 0.7 }));
  P.push(part(new THREE.ConeGeometry(0.04, 0.22, 7), 0xefe3cf, { x: -0.2, y: 0.6, z: 0.15, rz: 1.25 }));
  bake(P, f.body);
  // the lantern in his left hand
  const lanternG = new THREE.Group(); lanternG.position.set(-0.25, 0.32, 0.08); f.body.add(lanternG);
  bake([part(new THREE.TorusGeometry(0.03, 0.008, 3, 8), dark, { y: 0.105 }), part(new THREE.ConeGeometry(0.075, 0.07, 4), dark, { y: 0.085, ry: Math.PI / 4 }), part(new THREE.BoxGeometry(0.1, 0.02, 0.1), dark, { y: -0.06 })], lanternG);
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.075), glow(0xffcf72, 3)); lanternG.add(flame);
  const light = new THREE.PointLight(0xffc56b, 3.0, 5 * scale, 2); lanternG.add(light);
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), glow(0xffd27a, 1.8)); marker.position.y = 2.0; f.g.add(marker);
  f.g.scale.setScalar(scale);
  return { g: f.g, body: f.body, lanternG, light, marker };
}
