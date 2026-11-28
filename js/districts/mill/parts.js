// The Mill's buildings as they appear inside its two scenes (up the hill, and inside the windmill):
// the windmill, the watermill, the cottage with sun-tiles and the old furnace house. They match the
// Mill in town (js/districts/mill/plot.js) and the agreed sketches (review/mill-sketches.html).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, part, bake, glow } from '../../core/helpers.js';

export const STONE = 0xb9b2a2, WOOD = 0x8c6b4b, DARKWOOD = 0x5e4634, PLANK = 0xa07c58, ROPE = 0xc9b48a, CREAM = 0xefe7d8;
export const BRICK = 0xb98a6e, LILAC_SAIL = 0xb7a3d6, SACK = 0xd9c49a;
const winMat = glow(0xffd890, 2.2);
const sailMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const window_ = (parent, x, y, z, ry = 0, w = 0.16, h = 0.24) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), winMat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };

// the windmill: a round tower with a cap, the weathervane cockerel and four lilac lattice sails on the front.
// Its door and sails face local +z; windows sit on the side away from the Millwright's lantern.
// tall: how much taller the tower is than in town (the hill's windmill, seen at eye level, is 1.3 times as tall, #288);
// the cap, the sails' hub, the vane and the windows rise with it, and the door grows to a person's height
export function windmill(parent, { x = 0, y = 0, z = 0, ry = 0, s = 1, tall = 1, windows = [[2.0, 1.45], [-2.3, 0.9], [Math.PI, 1.6]] } = {}) {
  const TH = 2.1 * tall, up = (h) => 0.24 + (h - 0.24) * tall;   // a height on the tower, raised with it
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  const W = [];
  W.push(part(new THREE.CylinderGeometry(0.62, 0.86, 0.5, 8), STONE, { y: -0.05, n: 0.12 }));
  W.push(part(new THREE.CylinderGeometry(0.52, 0.76, TH, 8), 0xe9dfc8, { y: 0.24 + TH / 2, n: 0.08 }));
  W.push(part(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 8), WOOD, { y: up(1.1) }));
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; W.push(part(new THREE.BoxGeometry(0.06, 0.06, 0.32), WOOD, { x: Math.sin(a) * 0.72, y: up(1.08), z: Math.cos(a) * 0.72, ry: a })); }
  W.push(part(new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x7a6048, { y: 0.24 + TH - 0.02, n: 0.12, ns: 3 }));
  if (tall > 1) {
    // a door a person can walk through, in a frame, with a step
    W.push(part(new THREE.BoxGeometry(0.34, 0.74, 0.05), DARKWOOD, { y: 0.6, z: 0.74, rx: -0.06 }));
    [-0.2, 0.2].forEach((dx) => W.push(part(new THREE.BoxGeometry(0.05, 0.8, 0.07), 0x7a6048, { x: dx, y: 0.62, z: 0.745, rx: -0.06 })));
    W.push(part(new THREE.BoxGeometry(0.46, 0.06, 0.08), 0x7a6048, { y: 1.0, z: 0.73, rx: -0.06 }), part(new THREE.SphereGeometry(0.025, 5, 4), 0xc9a454, { x: 0.1, y: 0.58, z: 0.78 }));
  } else W.push(part(new THREE.BoxGeometry(0.34, 0.6, 0.06), DARKWOOD, { y: 0.52, z: 0.72, rx: -0.05 }));
  W.push(part(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), 0x4c5a55, { y: 0.24 + TH + 0.78 }));
  bake(W, g);
  windows.forEach(([a, h]) => { const r = 0.7 - h * 0.075; window_(g, Math.sin(a) * r, up(h), Math.cos(a) * r, a); });
  const vane = new THREE.Group(); vane.position.y = 0.24 + TH + 0.96; g.add(vane);
  bake([part(new THREE.BoxGeometry(0.42, 0.015, 0.015), 0x4c5a55, {}), part(new THREE.ConeGeometry(0.035, 0.08, 4), 0x4c5a55, { x: 0.22, rz: -Math.PI / 2 }),
    part(new THREE.SphereGeometry(0.07, 6, 5), 0xc9a454, { y: 0.1, sx: 1.3 }), part(new THREE.SphereGeometry(0.045, 6, 5), 0xc9a454, { x: 0.08, y: 0.17 }), part(new THREE.ConeGeometry(0.06, 0.12, 4), 0xc9a454, { x: -0.1, y: 0.16, rz: 0.6 }),
    part(new THREE.BoxGeometry(0.03, 0.04, 0.02), 0xc46f63, { x: 0.09, y: 0.23 })], vane);
  const hub = new THREE.Group(); hub.position.y = 0.24 + TH - 0.09; g.add(hub);
  const sails = new THREE.Group(); sails.position.z = 0.68; hub.add(sails);
  const S = [part(new THREE.SphereGeometry(0.1, 6, 5), DARKWOOD, {}), part(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), DARKWOOD, { z: -0.12, rx: Math.PI / 2 })];
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Matrix4().makeRotationZ(k * Math.PI / 2);
    S.push(part(new THREE.BoxGeometry(0.055, 1.75, 0.055), DARKWOOD, { y: 0.9, m }));
    S.push(part(new THREE.BoxGeometry(0.36, 1.32, 0.02), LILAC_SAIL, { x: 0.21, y: 1.05, z: -0.02, m, n: 0.06 }));
    for (let r = 0; r < 5; r++) S.push(part(new THREE.BoxGeometry(0.4, 0.022, 0.03), 0x6b5a7f, { x: 0.21, y: 0.45 + r * 0.3, m }));
  }
  bake(S, sails, { mat: sailMat });
  return { g, sails, vane };
}

// the watermill: a little house with a blush roof and a wheel on its local -x side, turning in the stream
export function watermill(parent, { x = 0, y = 0, z = 0, ry = 0, s = 1, footing = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  const W = [];
  if (footing) W.push(part(new THREE.BoxGeometry(1.3, footing, 1.1), 0x9a8a7a, { y: -footing / 2 + 0.05 }));
  W.push(part(new THREE.BoxGeometry(1.2, 0.95, 1.0), 0xd9cdb5, { y: 0.48, n: 0.06 }));
  [-0.58, 0.58].forEach((dx) => W.push(part(new THREE.BoxGeometry(0.06, 0.95, 0.06), 0x7a6048, { x: dx, y: 0.48, z: 0.51 })));
  W.push(part(new THREE.BoxGeometry(0.28, 0.5, 0.04), DARKWOOD, { x: 0.25, y: 0.27, z: 0.51 }));
  const tri = new THREE.Shape(); tri.moveTo(-0.75, 0); tri.lineTo(0.75, 0); tri.lineTo(0, 0.6); tri.lineTo(-0.75, 0);
  const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.2, bevelEnabled: false }); rg.translate(0, 0, -0.6);
  W.push(part(rg, 0xe8a7b4, { y: 0.95, n: 0.14, ns: 3 }));
  W.push(part(new THREE.BoxGeometry(0.18, 0.5, 0.18), 0x9a8a7a, { x: 0.35, y: 1.45, z: -0.2 }));
  W.push(part(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5), DARKWOOD, { x: -0.75, y: 0.42, rz: Math.PI / 2 }));
  bake(W, g);
  window_(g, -0.25, 0.6, 0.52, 0, 0.22, 0.2);
  const holder = new THREE.Group(); holder.position.set(-0.9, 0.42, 0); holder.rotation.y = Math.PI / 2; g.add(holder);
  const wheel = new THREE.Group(); holder.add(wheel);
  const R = [part(new THREE.TorusGeometry(0.48, 0.035, 5, 16), WOOD, {}), part(new THREE.TorusGeometry(0.48, 0.035, 5, 16), WOOD, { z: 0.16 }), part(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), DARKWOOD, { z: 0.08, rx: Math.PI / 2 })];
  for (let k = 0; k < 6; k++) R.push(part(new THREE.BoxGeometry(0.03, 0.92, 0.03), WOOD, { z: 0.08, rz: k * Math.PI / 6 }));
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; R.push(part(new THREE.BoxGeometry(0.16, 0.03, 0.2), PLANK, { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5, z: 0.08, rz: a })); }
  bake(R, wheel);
  return { g, wheel };
}

// the cottage with sun-tiles: its door, windows and sunny roof slope face local +z (#159)
// door: 'tall' gives a door a person could walk through, in a painted frame with a knob (the hill, seen at eye level, #288)
export function sunCottage(parent, tileMat, { x = 0, y = 0, z = 0, ry = 0, s = 1, footing = 0.6, door = null } = {}) {
  const m = new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z), C = [];
  C.push(part(new THREE.BoxGeometry(1.76, footing, 1.31), 0x9a8a7a, { y: 0.08 - footing / 2, m }));
  C.push(part(new THREE.BoxGeometry(1.7, 1.05, 1.25), CREAM, { y: 0.55, m, n: 0.06 }));
  [-0.84, 0.84].forEach((dx) => C.push(part(new THREE.BoxGeometry(0.06, 1.05, 0.06), 0x7a6048, { x: dx, y: 0.55, z: 0.63, m })));
  if (door === 'tall') {
    C.push(part(new THREE.BoxGeometry(0.3, 0.8, 0.02), 0x6f8f86, { x: 0.25, y: 0.48, z: 0.632, m, n: 0.06 }));        // a sage-painted door, set into the wall
    [0.08, 0.42].forEach((dx) => C.push(part(new THREE.BoxGeometry(0.04, 0.84, 0.05), 0x7a6048, { x: dx, y: 0.5, z: 0.64, m })));
    C.push(part(new THREE.BoxGeometry(0.42, 0.05, 0.06), 0x7a6048, { x: 0.25, y: 0.91, z: 0.64, m }), part(new THREE.SphereGeometry(0.022, 5, 4), 0xc9a454, { x: 0.34, y: 0.47, z: 0.65, m }));
  } else C.push(part(new THREE.BoxGeometry(0.3, 0.55, 0.04), DARKWOOD, { x: 0.25, y: 0.3, z: 0.64, m }));
  C.push(part(new THREE.BoxGeometry(0.5, 0.06, 0.25), STONE, { x: 0.25, y: 0.03, z: 0.75, m }));
  const tri = new THREE.Shape(); tri.moveTo(-0.8, 0); tri.lineTo(0.8, 0); tri.lineTo(0, 0.78); tri.lineTo(-0.8, 0);
  const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.95, bevelEnabled: false }); rg.translate(0, 0, -0.975); rg.rotateY(Math.PI / 2);
  C.push(part(rg, 0x9d8ab8, { y: 1.07, m, n: 0.14, ns: 3 }));
  C.push(part(new THREE.BoxGeometry(0.22, 0.6, 0.22), 0x9a8a7a, { x: -0.5, y: 1.6, z: -0.3, m }));
  bake(C, parent);
  const W = [-0.45, 0.62].map((dx) => part(new THREE.BoxGeometry(0.24, 0.22, 0.04), 0xffe2a8, { x: dx, y: 0.68, z: 0.645, m, n: 0 }));
  bake(W, parent, { mat: winMat, cast: false, receive: false });
  const al = Math.atan2(0.78, 0.8), T = [];
  for (const d of [0.3, 0.64]) for (const px of [-0.63, -0.21, 0.21, 0.63]) {
    const gg = new THREE.BoxGeometry(0.36, 0.03, 0.3); gg.rotateX(al);
    gg.translate(px, 1.07 + 0.78 - d * Math.sin(al) + 0.03 * Math.cos(al), d * Math.cos(al) + 0.03 * Math.sin(al)); gg.applyMatrix4(m); T.push(gg);
  }
  const tiles = new THREE.Mesh(mergeGeometries(T), tileMat); tiles.castShadow = true; parent.add(tiles);
  return { tiles, chimney: new THREE.Vector3(-0.5, 1.95, -0.3).applyMatrix4(m), roof: new THREE.Vector3(0, 1.6, 0.25).applyMatrix4(m) };
}

// the old furnace house, where fuel is burned (#171): brick walls, a slate roof, a tall chimney and a furnace door
export function furnaceHouse(parent, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  const K = [];
  K.push(part(new THREE.BoxGeometry(1.8, 0.4, 1.4), 0x9a8a7a, { y: -0.12, n: 0.1 }));
  K.push(part(new THREE.BoxGeometry(1.7, 1.15, 1.3), BRICK, { y: 0.575, n: 0.14, ns: 4 }));
  for (let r = 0; r < 3; r++) K.push(part(new THREE.BoxGeometry(1.72, 0.03, 1.32), 0x9a6a54, { y: 0.3 + r * 0.33 }));
  const tri = new THREE.Shape(); tri.moveTo(-1.0, 0); tri.lineTo(1.0, 0); tri.lineTo(0, 0.6); tri.lineTo(-1.0, 0);
  const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.5, bevelEnabled: false }); rg.translate(0, 0, -0.75);
  K.push(part(rg, 0x6f6a72, { y: 1.15, n: 0.12, ns: 3 }));
  K.push(part(new THREE.BoxGeometry(0.42, 3.6, 0.42), 0xa6735c, { x: 0.55, y: 1.65, z: -0.35, n: 0.12 }));
  K.push(part(new THREE.BoxGeometry(0.52, 0.14, 0.52), 0x7a5444, { x: 0.55, y: 3.48, z: -0.35 }));
  K.push(part(new THREE.BoxGeometry(0.62, 0.66, 0.06), 0x3a3230, { y: 0.33, z: 0.66 }));
  K.push(part(new THREE.BoxGeometry(0.7, 0.08, 0.1), 0x4c5a55, { y: 0.7, z: 0.68 }));
  bake(K, g);
  const doorMat = new THREE.MeshBasicMaterial({ color: 0xff9a4a });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.05), doorMat); door.position.set(0, 0.3, 0.68); g.add(door);
  window_(g, -0.58, 0.78, 0.66, 0, 0.26, 0.24);
  const light = new THREE.PointLight(0xff9a4a, 0, 4, 2); light.position.set(0, 0.4, 1.2); g.add(light);
  g.updateMatrixWorld(true);
  return { g, doorMat, light, chimney: g.localToWorld(new THREE.Vector3(0.55, 3.6, -0.35)), door: g.localToWorld(new THREE.Vector3(0, 0, 0.66)) };
}

// a heap of dark fuel
export function fuelHeap(P, x, y, z, s = 1, seed = 5) {
  const rr = mulberry32(seed);
  for (let i = 0; i < 14; i++) { const a = rr() * 6.28, r = rr() * 0.55 * s, h = (0.6 - r / s) * 0.75 * s; P.push(part(new THREE.DodecahedronGeometry((0.14 + rr() * 0.07) * s, 0), [0x3b3836, 0x2f2d2c, 0x45403c][i % 3], { x: x + Math.cos(a) * r, y: y + Math.max(0.06, h * rr()), z: z + Math.sin(a) * r, n: 0.1 })); }
}

// a plump hessian flour sack with a tied neck, standing or lying down, so it never reads as a person (#166)
export function sack(P, x, y, z, lying = false, ry = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lying ? Math.PI / 2 : 0, ry, 0, 'YXZ')).setPosition(x, y + (lying ? 0.15 : 0.16), z);
  P.push(part(new THREE.SphereGeometry(0.18, 8, 6), SACK, { sy: 0.9, m, n: 0.14, ns: 6 }));
  P.push(part(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 6), SACK, { y: 0.18, m, n: 0.14 }));
  P.push(part(new THREE.TorusGeometry(0.055, 0.016, 3, 8), ROPE, { y: 0.2, rx: Math.PI / 2, m }));
  P.push(part(new THREE.ConeGeometry(0.06, 0.07, 5), SACK, { y: 0.27, rx: Math.PI, m }));
}

export function tree(P, x, y, z, s = 1, k = 0) {
  P.push(part(new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 0.7 * s, 6), DARKWOOD, { x, y: y + 0.35 * s, z }));
  P.push(part(new THREE.IcosahedronGeometry(0.55 * s, 0), [0x7fae5e, 0x6e9e55, 0x8fbb6c][k % 3], { x, y: y + 1.0 * s, z, n: 0.14 }));
  P.push(part(new THREE.IcosahedronGeometry(0.38 * s, 0), [0x8fbb6c, 0x7fae5e, 0x9cc479][k % 3], { x: x + 0.25 * s, y: y + 1.3 * s, z: z - 0.1 * s, n: 0.14 }));
}

// a flat strip that follows the ground, used for the stream
export function ribbon(pts, width, lift) {
  const P = [], half = width / 2;
  const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1; return [-tz / L * half, tx / L * half]; });
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1], s = side[i], u = side[i + 1];
    const A = [p.x - s[0], p.y + lift, p.z - s[1]], B = [p.x + s[0], p.y + lift, p.z + s[1]], C = [q.x - u[0], q.y + lift, q.z - u[1]], D = [q.x + u[0], q.y + lift, q.z + u[1]];
    P.push(...A, ...B, ...C, ...B, ...D, ...C);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
