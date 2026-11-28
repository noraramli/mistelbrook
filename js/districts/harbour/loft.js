// The Netmender's net loft: his workroom above the quay, cut open at the front like the
// Tidewarden's hut, with its roof opened so the rafters show (agreed sketch, November 2026).
// The Harbour's quiz happens here.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, mulberry32, part, bake, glow, points, mixHex, viewFrame } from '../../core/helpers.js';
import { makeNetmender, makePerson } from '../../core/characters.js';

const STONE = 0xb9b2a2, WOOD = 0x8c6b4b, DARKWOOD = 0x5e4634, PLANK = 0xa07c58, ROPE = 0xc9b48a;

export function createLoft({ renderer, host, getMode }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.45; controls.zoomSpeed = 0.6;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x8a6a4e, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 1.4); sun.position.set(4, 9, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff6ea, 0.45); fill.position.set(0.3, 3, 9); scene.add(fill);

  const rng = mulberry32(37), R = (a, b) => a + rng() * (b - a);
  const W = 6, D = 3.4, H = 2.6, P = [], G = [];
  const crate = (x, y, z, ry = 0) => P.push(part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { x, y: y + 0.1, z, ry, n: 0.14 }));
  const barrel = (x, z) => { P.push(part(new THREE.CylinderGeometry(0.17, 0.15, 0.4, 9), 0x9a7650, { x, y: 0.2, z, n: 0.12 })); P.push(part(new THREE.TorusGeometry(0.17, 0.015, 3, 10), 0x4c5a55, { x, y: 0.28, z, rx: Math.PI / 2 })); };

  // the stone of the quay below, the floor, the walls and gables
  P.push(part(new THREE.BoxGeometry(W + 1.4, 1.4, D + 0.8), STONE, { y: -0.85, n: 0.12 }));
  for (let i = 0; i < 8; i++) P.push(part(new THREE.BoxGeometry(W / 8 - 0.02, 0.12, D), [0xa98762, 0xb39069, 0x9f7e5a][i % 3], { x: -W / 2 + W / 16 + i * W / 8, y: -0.06, n: 0.1 }));
  P.push(part(new THREE.BoxGeometry(W, H, 0.14), 0xc9a982, { y: H / 2, z: -D / 2, n: 0.08 }));
  [-1, 1].forEach((s) => P.push(part(new THREE.BoxGeometry(0.14, H, D), 0xbf9f78, { x: s * W / 2, y: H / 2, n: 0.08 })));
  const ang = Math.atan2(1.2, 1.8);
  for (let i = 0; i < 6; i++) { const x = -W / 2 + 0.1 + i * (W - 0.2) / 5; P.push(part(new THREE.BoxGeometry(0.12, 0.12, 2.2), DARKWOOD, { x, y: H + 0.6, z: 0.9, rx: ang })); P.push(part(new THREE.BoxGeometry(0.12, 0.12, 2.2), DARKWOOD, { x, y: H + 0.6, z: -0.9, rx: -ang })); }
  P.push(part(new THREE.BoxGeometry(W + 0.2, 0.14, 0.14), DARKWOOD, { y: H + 1.2 }));
  P.push(part(new THREE.BoxGeometry(W + 0.2, 0.12, 0.12), DARKWOOD, { y: H + 0.05, z: 1.6 }));
  const gab = new THREE.Shape(); gab.moveTo(-1.8, 0); gab.lineTo(1.8, 0); gab.lineTo(0, 1.2); gab.lineTo(-1.8, 0);
  [-1, 1].forEach((s) => { const gg = new THREE.ExtrudeGeometry(gab, { depth: 0.14, bevelEnabled: false }); gg.translate(0, 0, -0.07); gg.rotateY(Math.PI / 2); P.push(part(gg, 0xbf9f78, { x: s * W / 2, y: H, n: 0.08 })); });
  // the roof: tiles on the back slope only, so the rafters show at the front; warm boards beneath
  P.push(part(new THREE.BoxGeometry(W + 0.5, 0.08, 2.3), 0x9d8ab8, { y: H + 0.72, z: -0.92, rx: -ang, n: 0.16, ns: 3 }));
  P.push(part(new THREE.BoxGeometry(W - 0.1, 0.05, 2.2), 0xc2a07a, { y: H + 0.64, z: -0.88, rx: -ang, n: 0.12, ns: 5 }));

  // the workbench and the tally board, crates to sit on, rope, oars
  P.push(part(new THREE.BoxGeometry(1.6, 0.1, 0.7), PLANK, { x: 1.4, y: 0.8, z: -1.1 }));
  [[0.7, -1.35], [2.1, -1.35], [0.7, -0.85], [2.1, -0.85]].forEach(([x, z]) => P.push(part(new THREE.BoxGeometry(0.08, 0.8, 0.08), WOOD, { x, y: 0.4, z })));
  P.push(part(new THREE.BoxGeometry(0.7, 0.5, 0.05), PLANK, { x: 1.6, y: 1.12, z: -1.42, rx: -0.15 }));
  for (let i = 0; i < 8; i++) P.push(part(new THREE.SphereGeometry(0.035, 4, 3), i < 5 ? 0xf0d27a : 0xc46f63, { x: 1.35 + (i % 4) * 0.16, y: 1.05 + Math.floor(i / 4) * 0.16, z: -1.38 }));
  crate(-1.4, 0, 0.4, 0.2); crate(-0.6, 0, 0.7, -0.3); crate(2.3, 0, 0.6, 0.1); crate(2.3, 0.2, 0.6, 0);
  [0, 0.12, 0.24].forEach((y) => P.push(part(new THREE.TorusGeometry(0.28, 0.06, 5, 14), ROPE, { x: -2.3, y: 0.05 + y, z: -0.9, rx: Math.PI / 2, n: 0.2, ns: 8 })));
  [-0.15, 0.15].forEach((dz) => P.push(part(new THREE.BoxGeometry(0.06, 2.0, 0.12), PLANK, { x: -2.75, y: 1.0, z: 0.4 + dz, rz: 0.12 })));
  P.push(part(new THREE.BoxGeometry(0.06, 0.4, 0.2), PLANK, { x: -2.62, y: 1.95, z: 0.4, rz: 0.12 }));
  barrel(-2.3, 0.9); barrel(-1.95, 1.15);
  [[2.6, -1.2, 0], [2.6, -1.2, 0.3], [2.25, -1.25, 0]].forEach(([x, z, y]) => P.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.28, 8, 1, true), 0x8c6b4b, { x, y: y + 0.14, z, n: 0.2, ns: 9 }), part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 8), 0x7a5d42, { x, y: y + 0.28, z })));
  P.push(part(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8), PLANK, { x: 1.0, y: 0.5, z: -0.4 }));
  [0, 2.1, 4.2].forEach((a) => P.push(part(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 4), WOOD, { x: 1.0 + Math.cos(a) * 0.13, y: 0.25, z: -0.4 + Math.sin(a) * 0.13 })));
  P.push(part(new THREE.CylinderGeometry(0.15, 0.12, 0.25, 8, 1, true), 0x7f9aa0, { x: 0.2, y: 0.125, z: 1.1 }));
  P.push(part(new THREE.CylinderGeometry(0.3, 0.24, 0.22, 9, 1, true), 0xb08a5e, { x: 1.2, y: 0.11, z: 1.0, n: 0.2, ns: 9 }));
  for (let k = 0; k < 6; k++) P.push(part(new THREE.SphereGeometry(0.08, 6, 5), k % 2 ? 0xe08a5a : 0xf0d27a, { x: 1.1 + (k % 3) * 0.1, y: 0.2 + Math.floor(k / 3) * 0.06, z: 0.95 + (k % 2) * 0.1 }));
  // an oilskin on a peg, a shelf of jars, a chart on the wall, the round window
  P.push(part(new THREE.BoxGeometry(0.06, 0.06, 0.12), DARKWOOD, { x: -2.9, y: 1.9, z: -0.7 }));
  P.push(part(new THREE.CylinderGeometry(0.12, 0.26, 0.85, 8, 1, false, -Math.PI / 2, Math.PI), 0xd8b25a, { x: -2.88, y: 1.45, z: -0.7 }));
  P.push(part(new THREE.BoxGeometry(1.2, 0.06, 0.28), PLANK, { x: 2.0, y: 1.85, z: -1.5 }));
  for (let k = 0; k < 6; k++) P.push(part(new THREE.CylinderGeometry(0.06, 0.07, 0.18 + (k % 3) * 0.04, 7), [0x9cc4b8, 0xe8c27a, 0xb7a3d6, 0xd9a07a][k % 4], { x: 1.5 + k * 0.2, y: 1.97 + (k % 3) * 0.02, z: -1.5 }));
  P.push(part(new THREE.BoxGeometry(0.9, 0.62, 0.02), 0xf1e6c8, { x: 0.2, y: 1.7, z: -1.62 }));
  [[0.05, 1.75, 0.2], [0.35, 1.62, 0.14], [0.25, 1.82, 0.08]].forEach(([x, y, r]) => P.push(part(new THREE.CylinderGeometry(r, r, 0.01, 8), 0x9cc4b8, { x, y, z: -1.6, rx: Math.PI / 2 })));
  P.push(part(new THREE.TorusGeometry(0.42, 0.07, 6, 18), DARKWOOD, { x: -1.0, y: 1.6, z: -D / 2 + 0.09 }));
  P.push(part(new THREE.BoxGeometry(0.3, 0.06, 0.02), DARKWOOD, { x: -1.0, y: 1.43, z: -D / 2 + 0.09 }), part(new THREE.BoxGeometry(0.02, 0.2, 0.02), DARKWOOD, { x: -1.0, y: 1.55, z: -D / 2 + 0.09 }));
  // the lantern over the bench, on its chain
  P.push(part(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 3), 0x4c5a55, { x: 1.4, y: H - 0.3, z: -0.9 }));
  G.push(part(new THREE.SphereGeometry(0.1, 8, 6), 0xffcf72, { x: 1.4, y: H - 0.65, z: -0.9, n: 0 }));
  // ---------- outside: the quay runs on either side, so the room never floats in empty sea ----------
  [-1, 1].forEach((s) => P.push(part(new THREE.BoxGeometry(14, 1.75, 3.6), STONE, { x: s * (3.7 + 7), y: -1.045, z: -0.4, n: 0.12 })));
  for (let i = 0; i < 18; i++) { const s = i < 9 ? -1 : 1, x = s * (4.2 + (i % 9) * 1.4); P.push(part(new THREE.BoxGeometry(1.36, 0.04, 0.05), 0xa39c8c, { x, y: -0.6, z: 1.42 })); }
  // to the left, a neighbour's shed with a pink roof, a lamp, crates and coiled rope
  {
    const x = -6.4, z = -1.0;
    P.push(part(new THREE.BoxGeometry(2.4, 1.7, 1.8), 0xefe7d8, { x, y: 0.68, z, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(0.5, 1.0, 0.05), DARKWOOD, { x: x + 0.5, y: 0.33, z: z + 0.92 }));
    G.push(part(new THREE.BoxGeometry(0.36, 0.34, 0.04), 0xffe2a8, { x: x - 0.55, y: 0.9, z: z + 0.92, n: 0 }));
    const tri = new THREE.Shape(); tri.moveTo(-1.45, 0); tri.lineTo(1.45, 0); tri.lineTo(0, 0.95); tri.lineTo(-1.45, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 2.0, bevelEnabled: false }); rg.translate(0, 0, -1.0);
    P.push(part(rg, 0xe8a7b4, { x, y: 1.53, z, n: 0.14, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.26, 0.6, 0.26), 0x9a8a7a, { x: x - 0.6, y: 2.2, z: z - 0.3 }));
  }
  const lamp = (x, z) => { P.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 6), 0x4c5a55, { x, y: 0.6, z }), part(new THREE.ConeGeometry(0.16, 0.14, 6), 0x4c5a55, { x, y: 1.5, z })); G.push(part(new THREE.SphereGeometry(0.09, 8, 6), 0xffcf72, { x, y: 1.38, z, n: 0 })); };
  lamp(-4.3, 1.0); lamp(4.4, 1.0); lamp(-9.2, 1.0); lamp(9.4, 1.0);
  crate(-4.7, -0.15, 0.5, 0.3); crate(-5.0, -0.15, 0.85, -0.2); crate(-4.85, 0.05, 0.65, 0.1);
  [0, 0.12, 0.24].forEach((y) => P.push(part(new THREE.TorusGeometry(0.24, 0.05, 5, 12), ROPE, { x: -7.8, y: -0.1 + y, z: 0.9, rx: Math.PI / 2, n: 0.2, ns: 8 })));
  [-8.6, 5.6, 8.2].forEach((x) => P.push(part(new THREE.CylinderGeometry(0.12, 0.15, 0.32, 8), 0x4c5a55, { x, y: 0.01, z: 1.15 })));
  // to the right, a rack of nets drying, a stack of pots and the boathouse
  [[4.9, -0.6], [6.3, -0.6]].forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5), WOOD, { x, y: 0.65, z })));
  P.push(part(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 4), WOOD, { x: 5.6, y: 1.42, z: -0.6, rz: Math.PI / 2 }));
  for (let i = 0; i < 5; i++) P.push(part(new THREE.SphereGeometry(0.06, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: 5.0 + i * 0.3, y: 0.42, z: -0.55 }));
  [[5.2, 0.6, 0], [5.55, 0.6, 0], [5.38, 0.6, 0.28]].forEach(([x, z, y]) => P.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.28, 8, 1, true), 0x8c6b4b, { x, y: -0.01 + y, z, n: 0.2, ns: 9 }), part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 8), 0x7a5d42, { x, y: 0.13 + y, z })));
  {
    const x = 8.6, z = -1.0;
    P.push(part(new THREE.BoxGeometry(2.6, 1.5, 1.9), 0xd9cdb5, { x, y: 0.6, z, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(1.1, 1.1, 0.05), DARKWOOD, { x, y: 0.4, z: z + 0.97 }));
    const tri = new THREE.Shape(); tri.moveTo(-1.5, 0); tri.lineTo(1.5, 0); tri.lineTo(0, 0.85); tri.lineTo(-1.5, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 2.1, bevelEnabled: false }); rg.translate(0, 0, -1.05);
    P.push(part(rg, 0x7fb3ad, { x, y: 1.35, z, n: 0.12, ns: 3 }));
  }
  // tall sailing ships out on the horizon, behind the loft
  const sailShips = [];
  [[-22, -34, 1.1, 0], [17, -40, 1.2, 1], [-4, -52, 0.9, 2], [34, -30, 1.0, 0]].forEach(([x, z, sc, k]) => {
    const g = new THREE.Group(); g.position.set(x, -1.2, z); g.scale.setScalar(sc); g.rotation.y = k === 1 ? Math.PI : 0; scene.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-1.8, 0); sh.lineTo(1.6, 0); sh.lineTo(2.2, 0.6); sh.lineTo(-2.0, 0.6); sh.lineTo(-1.8, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); hg.translate(0, -0.25, -0.4);
    const Q = [part(hg, [0x6b4a3a, 0x5d7f86, 0x7a5d42][k], { n: 0.08 }), part(new THREE.BoxGeometry(3.6, 0.05, 0.82), [0xe8a7b4, 0xf5d36b, 0xefe7d8][k], { y: 0.37 })];
    [-0.9, 0.6].forEach((mx, j) => { const mh = j ? 3.2 : 2.6; Q.push(part(new THREE.CylinderGeometry(0.05, 0.06, mh, 5), DARKWOOD, { x: mx, y: 0.35 + mh / 2 }));
      [0.45, 0.72].forEach((f, q) => Q.push(part(new THREE.BoxGeometry(0.06, mh * 0.28, 1.2 - q * 0.25), 0xf6efe0, { x: mx + 0.05, y: 0.35 + mh * f, n: 0.04 })));
      Q.push(part(new THREE.ConeGeometry(0.12, 0.3, 3), 0xc46f63, { x: mx, y: 0.45 + mh, rz: -Math.PI / 2, sz: 0.2 })); });
    bake(Q, g); g.userData.x0 = x; sailShips.push(g);
  });
  bake(P, scene);
  bake(G, scene, { mat: glow(0xffd890, 2.0), cast: false, receive: false });
  // boats moored in front of the quay, either side of the loft
  const boats = [[-5.6, 3.0, 0.1, 0xe8a7b4], [6.0, 3.2, -0.15, 0xf5d36b], [-9.4, 3.6, 0.05, 0x9d8ab8]].map(([x, z, r, hull], i) => {
    const g = new THREE.Group(); g.position.set(x, -1.2, z); g.rotation.y = r; g.scale.setScalar(1.5); scene.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-0.6, 0.12); sh.lineTo(0.55, 0.12); sh.lineTo(0.78, 0.32); sh.lineTo(-0.66, 0.32); sh.lineTo(-0.6, 0.12);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }); hg.translate(0, -0.2, -0.23);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0.5, 0); sail.lineTo(0, 0.75); sail.lineTo(0, 0);
    bake([part(hg, hull, { n: 0.1 }), part(new THREE.BoxGeometry(1.16, 0.04, 0.38), PLANK, { y: 0.135 }), part(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 5), WOOD, { y: 0.6, x: -0.05 })], g);
    bake([part(new THREE.ShapeGeometry(sail), 0xf4eedf, { x: -0.03, y: 0.2, n: 0.05 })], g, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), receive: false });
    g.userData.p = i * 1.9; return g;
  });
  // a neighbour coiling rope on the quay, and gulls wheeling overhead
  // a neighbour outside, made like the quay's people (#267)
  const neighbour = makePerson({ top: 0x9cc4b8, legs: 0x5a4636, hat: 'sunhat', hatCol: 0x7fb3ad, hair: 0x5a3c2e }, 0.85).g; neighbour.position.set(-7.3, -0.15, 0.6); neighbour.rotation.y = 0.5; scene.add(neighbour);
  const gulls = [[-6.5, 4.0, -2, 2.2], [6.8, 4.4, -3, 2.6]].map(([cx, y, cz, r], i) => {
    const g = new THREE.Group(); scene.add(g); const wm = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 3, 6).rotateZ(Math.PI / 2), wm); g.add(body);
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.015, 0.34), wm); wl.position.z = -0.17; const wr = wl.clone(); wr.position.z = 0.17;
    const pl = new THREE.Group(), pr = new THREE.Group(); pl.add(wl); pr.add(wr); g.add(pl, pr);
    return { g, pl, pr, cx, y, cz, r, a: i * 2.5 };
  });
  const lanternLight = new THREE.PointLight(0xffc56b, 1.6, 6, 2); lanternLight.position.set(1.4, H - 0.75, -0.9); scene.add(lanternLight);

  // the sea through the round window, and below the loft
  const winMat = new THREE.MeshBasicMaterial({ color: 0x9cd0d4 });
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.4, 18), winMat); win.position.set(-1.0, 1.6, -D / 2 + 0.08); scene.add(win);
  const seaMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  const seaGeo = new THREE.PlaneGeometry(160, 100, 48, 30).rotateX(-Math.PI / 2); const seaBase = seaGeo.attributes.position.array.slice();
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(0, -1.2, -25); scene.add(sea);

  // nets hang from the rafters, floats along their edges
  const netM = new THREE.MeshLambertMaterial({ color: ROPE, wireframe: true, side: THREE.DoubleSide });
  const nets = [];
  [[-1.7, 0.1, 0.2], [0.3, 0.5, -0.25], [2.1, -0.1, 0.15]].forEach(([x, z, r], k) => {
    const g = new THREE.PlaneGeometry(1.1, 1.0, 9, 7); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) + 0.55) * 2.6) * 0.18 * (0.6 - p.getY(i)));
    const n = new THREE.Mesh(g, netM); n.position.set(x, H - 0.25, z); n.rotation.y = r; scene.add(n); n.userData.p = k * 1.7; nets.push(n);
    const fl = []; for (let i = 0; i < 4; i++) fl.push(part(new THREE.SphereGeometry(0.06, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: -0.42 + i * 0.28, y: -0.5, z: 0.12 }));
    fl.push(part(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 3), ROPE, { y: 0.5, rz: Math.PI / 2 }));
    bake(fl, n);
  });

  // the harbour cat naps on a crate
  const cat = new THREE.Group(); cat.scale.setScalar(1.7); cat.position.set(-0.6, 0.2, 0.7); cat.rotation.y = 0.4; scene.add(cat);
  bake([part(new THREE.CapsuleGeometry(0.08, 0.14, 3, 6), 0xd99a5c, { y: 0.07, rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.075, 7, 6), 0xd99a5c, { x: 0.15, y: 0.08 }),
    part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.17, y: 0.15, z: 0.045 }), part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.17, y: 0.15, z: -0.045 }),
    part(new THREE.TorusGeometry(0.1, 0.022, 4, 8, Math.PI), 0xc4824a, { x: -0.1, y: 0.04, rx: Math.PI / 2 })], cat);

  // the Netmender, by his bench
  const keeper = makeNetmender(1); keeper.marker.visible = false; keeper.g.position.set(0.4, 0, -0.5); scene.add(keeper.g);

  // dust drifting in the lantern light
  const motes = points(24, 0xfff1c8, 0.05, { add: true, opacity: 0.6 }); scene.add(motes.p);
  const moteSeed = Array.from({ length: 24 }, () => [R(-0.4, 2.4), R(0.6, 2.4), R(-1.4, 0.4), R(0, 6)]);

  function update(t, dt) {
    view.step(dt);
    keeper.light.intensity = 1.6 + Math.sin(t * 9) * 0.2 + Math.sin(t * 13) * 0.15;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.02;
    const want = Math.atan2(camera.position.x - keeper.g.position.x, camera.position.z - keeper.g.position.z) * 0.8;
    keeper.g.rotation.y += (want - keeper.g.rotation.y) * Math.min(1, dt * 3);
    lanternLight.intensity = lanternBase + Math.sin(t * 7) * 0.12;
    nets.forEach((n) => { n.rotation.z = Math.sin(t * 0.6 + n.userData.p) * 0.02; });
    boats.forEach((b) => { b.position.y = -1.2 + Math.sin(t * 1.1 + b.userData.p) * 0.04; b.rotation.z = Math.sin(t * 0.9 + b.userData.p) * 0.04; b.rotation.x = Math.sin(t * 0.7 + b.userData.p) * 0.03; });
    sailShips.forEach((g, i) => { g.position.x = g.userData.x0 + Math.sin(t * 0.02 + i) * 6; g.position.y = -1.2 + Math.sin(t * 0.6 + i) * 0.05; g.rotation.z = Math.sin(t * 0.5 + i) * 0.02; });
    neighbour.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.25; neighbour.position.y = -0.15 + Math.abs(Math.sin(t * 1.4)) * 0.015;
    gulls.forEach((gl) => { gl.a += dt * 0.3; gl.g.position.set(gl.cx + Math.cos(gl.a) * gl.r, gl.y + Math.sin(t * 0.8 + gl.a) * 0.2, gl.cz + Math.sin(gl.a) * gl.r); gl.g.rotation.y = -gl.a - Math.PI / 2; const f = Math.sin(t * 6 + gl.a) * 0.5; gl.pl.rotation.x = -f; gl.pr.rotation.x = f; });
    cat.scale.y = 1.7 * (1 + Math.sin(t * 1.4) * 0.03);
    for (let i = 0; i < 24; i++) { const [x, y, z, p] = moteSeed[i]; motes.arr[i * 3] = x + Math.sin(t * 0.2 + p) * 0.3; motes.arr[i * 3 + 1] = y + Math.sin(t * 0.15 + p * 2) * 0.25; motes.arr[i * 3 + 2] = z + Math.cos(t * 0.18 + p) * 0.3; }
    motes.geo.attributes.position.needsUpdate = true;
    const sp = seaGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = seaBase[i * 3], z = seaBase[i * 3 + 2]; sp.array[i * 3 + 1] = Math.sin(x * 0.5 + t * 0.9) * 0.06 + Math.sin(z * 0.6 + t * 1.2) * 0.05; }
    sp.needsUpdate = true;
  }

  // keep the room in the space between the top bar and the quiz box
  const HOME = { pos: new THREE.Vector3(0.3, 2.5, 7.8), target: new THREE.Vector3(0.1, 1.15, -0.3) };
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h = host.clientHeight, d = $('quizBox'), top = $('hutTop');
    const inside = getMode() === 'hut';
    camera.aspect = w / h;
    view.set(w, h, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap, w / h < 0.8 ? 60 : 40);   // widens a little for a tall box (#331)
  }
  function arrive() {
    const tall = host.clientWidth / host.clientHeight < 0.8;
    const off = HOME.pos.clone().sub(HOME.target);
    if (tall) { const len = off.length(); off.y *= 1.6; off.setLength(len * 1.05); }
    controls.target.copy(HOME.target); camera.position.copy(HOME.target).add(off); camera.lookAt(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    controls.minAzimuthAngle = sph.theta - 0.45; controls.maxAzimuthAngle = sph.theta + 0.45;
    controls.minPolarAngle = Math.max(0.6, sph.phi - 0.35); controls.maxPolarAngle = Math.min(1.62, sph.phi + 0.2);
    controls.minDistance = sph.radius * 0.6; controls.maxDistance = sph.radius * 1.25;
    controls.update(); controls.enabled = true;
  }

  let lanternBase = 1.6;
  function applyLook(L) {
    scene.background = new THREE.Color(L.bg);
    winMat.color.set(mixHex(mixHex(L.bg, 0x9cd0d4, 0.45), 0x34506a, L.night));
    seaMat.color.set(L.water);
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1] * 0.6;
    hemi.color.set(mixHex(L.hemi[0], 0xc9b494, L.night * 0.5)); hemi.groundColor.set(mixHex(L.hemi[1], 0x6e5745, 0.5)); hemi.intensity = L.hemi[2] * (1 + L.night * 0.5);
    fill.intensity = 0.45 + L.night * 0.3;
    lanternBase = 1.6 + L.night * 3.2;
    motes.p.material.opacity = 0.6 * (1 - L.night * 0.7);
  }

  return { scene, camera, controls, update, frameView, applyLook, arrive };
}
