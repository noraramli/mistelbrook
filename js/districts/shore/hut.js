// The Tidewarden's hut: a cosy room on stilts, cut open at the front like a doll's house,
// with a round window looking out over the mangroves. The quiz happens here.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, mulberry32, part, bake, glow, points, mixHex, tubeArc } from '../../core/helpers.js';
import { viewFrame } from '../../core/helpers.js';
import { makeKeeper, makeCrab } from '../../core/characters.js';

export function createHut({ renderer, host, getMode }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.45; controls.zoomSpeed = 0.6;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x8a6a4e, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 1.4); sun.position.set(4, 9, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun);

  const rng = mulberry32(31), R = (a, b) => a + rng() * (b - a);
  const X0 = -3.2, X1 = 3.2, ZB = -2.4, ZF = 1.8, H = 3.0; // the room: left, right, back, front, wall height
  const P = [], G = [];

  // floor: planks on a thick deck, cut open at the front so the edge shows
  for (let x = X0, i = 0; x < X1 - 0.01; x += 0.32, i++) P.push(part(new THREE.BoxGeometry(0.3, 0.06, ZF - ZB), i % 3 ? 0x9a7752 : 0x8c6b4b, { x: x + 0.16, y: -0.03, z: (ZF + ZB) / 2, n: 0.12, ns: 3 }));
  P.push(part(new THREE.BoxGeometry(X1 - X0 + 0.3, 0.26, ZF - ZB + 0.15), 0x6e5745, { y: -0.19, z: (ZF + ZB) / 2 - 0.07, n: 0.1 }));
  // stilts down into the water
  [[-2.9, 1.5], [0, 1.5], [2.9, 1.5], [-2.9, -2.2], [2.9, -2.2]].forEach(([x, z]) => P.push(part(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 6), 0x5e4634, { x, y: -1.5, z })));

  // back wall with a round window
  { const s = new THREE.Shape(); s.moveTo(X0, 0); s.lineTo(X1, 0); s.lineTo(X1, H); s.lineTo(X0, H); s.lineTo(X0, 0);
    const hole = new THREE.Path(); hole.absarc(0.9, 1.75, 0.62, 0, Math.PI * 2, true); s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, ZB - 0.16);
    P.push(part(g, 0xb89268, { n: 0.14, ns: 2 })); }
  // plank seams on the back wall, kept clear of the window
  for (let x = X0 + 0.45; x < X1; x += 0.45) {
    if (Math.abs(x - 0.9) < 0.7) { P.push(part(new THREE.BoxGeometry(0.035, 1.05, 0.02), 0x9a7752, { x, y: 0.52, z: ZB + 0.01 })); P.push(part(new THREE.BoxGeometry(0.035, 0.55, 0.02), 0x9a7752, { x, y: H - 0.27, z: ZB + 0.01 })); }
    else P.push(part(new THREE.BoxGeometry(0.035, H, 0.02), 0x9a7752, { x, y: H / 2, z: ZB + 0.01 }));
  }
  // side walls
  [X0 - 0.08, X1 + 0.08].forEach((x) => P.push(part(new THREE.BoxGeometry(0.16, H, ZF - ZB), 0xb08a5e, { x, y: H / 2, z: (ZF + ZB) / 2, n: 0.14, ns: 2 })));
  // a door on the right wall, and beams across the top
  P.push(part(new THREE.BoxGeometry(0.04, 1.9, 0.9), 0x6e5745, { x: X1 - 0.01, y: 0.95, z: 0.6, n: 0.1, ns: 4 }));
  P.push(part(new THREE.SphereGeometry(0.05, 6, 4), 0xc9a454, { x: X1 - 0.05, y: 0.95, z: 0.25 }));
  [-1.0, 0.6].forEach((z) => P.push(part(new THREE.BoxGeometry(X1 - X0, 0.16, 0.16), 0x7a5d40, { y: H - 0.1, z })));
  // window frame and cross bars
  P.push(part(new THREE.TorusGeometry(0.64, 0.07, 6, 22), 0x7a5d40, { x: 0.9, y: 1.75, z: ZB + 0.02 }));
  P.push(part(new THREE.BoxGeometry(1.24, 0.04, 0.04), 0x7a5d40, { x: 0.9, y: 1.75, z: ZB - 0.06 }));
  P.push(part(new THREE.BoxGeometry(0.04, 1.24, 0.04), 0x7a5d40, { x: 0.9, y: 1.75, z: ZB - 0.06 }));
  P.push(part(new THREE.BoxGeometry(1.2, 0.07, 0.24), 0x8c6b4b, { x: 0.9, y: 1.1, z: ZB + 0.1 }));
  // a sketch of the mangroves pinned to the wall
  P.push(part(new THREE.BoxGeometry(0.82, 0.6, 0.02), 0xf1ead2, { x: -1.5, y: 1.85, z: ZB + 0.02, n: 0.05 }));
  [[-1.72, 1.75], [-1.45, 1.8], [-1.22, 1.72]].forEach(([x, y]) => P.push(part(new THREE.IcosahedronGeometry(0.11, 0), 0x6f9a5a, { x, y: y + 0.08, z: ZB + 0.04, sz: 0.2 })));
  P.push(part(new THREE.BoxGeometry(0.66, 0.06, 0.01), 0x5aa3a8, { x: -1.5, y: 1.63, z: ZB + 0.04 }));
  [[-1.86, 2.1], [-1.14, 2.1]].forEach(([x, y]) => P.push(part(new THREE.SphereGeometry(0.03, 5, 4), 0xc46f63, { x, y, z: ZB + 0.05 })));

  // shelves on the left wall: jars, shells and a coil of rope
  [1.25, 2.0].forEach((y) => {
    P.push(part(new THREE.BoxGeometry(0.4, 0.06, 1.9), 0x8c6b4b, { x: X0 + 0.2, y, z: -1.1, n: 0.1, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.06, 0.2, 0.06), 0x5e4634, { x: X0 + 0.05, y: y - 0.12, z: -1.9 }));
    P.push(part(new THREE.BoxGeometry(0.06, 0.2, 0.06), 0x5e4634, { x: X0 + 0.05, y: y - 0.12, z: -0.3 }));
  });
  const JAR = [0x8fcfc4, 0x9fc3e0, 0xb7d3a8, 0xf5e6b8];
  [[-1.85, 1.25, 0.32], [-1.45, 1.25, 0.24], [-0.6, 2.0, 0.3], [-1.75, 2.0, 0.22]].forEach(([z, y, h], i) => {
    P.push(part(new THREE.CylinderGeometry(0.12, 0.12, h, 8), JAR[i % 4], { x: X0 + 0.2, y: y + 0.03 + h / 2, z, n: 0.06 }));
    P.push(part(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), 0x8a6a4e, { x: X0 + 0.2, y: y + 0.05 + h, z }));
  });
  [[-1.0, 1.25, 0xf0c2c0], [-0.6, 1.25, 0xf5e6b8], [-1.2, 2.0, 0xe8a7b4]].forEach(([z, y, c]) => P.push(part(new THREE.ConeGeometry(0.1, 0.16, 6), c, { x: X0 + 0.22, y: y + 0.1, z, rz: 0.4 })));
  P.push(part(new THREE.TorusGeometry(0.14, 0.04, 5, 12), 0xc2a97c, { x: X0 + 0.2, y: 2.07, z: -0.25, rx: Math.PI / 2 }));

  // a rug, a little table with the keeper's notebook, a stool, a basket and a mangrove seedling in a pot
  P.push(part(new THREE.CylinderGeometry(1.5, 1.5, 0.02, 14), 0xb7a3d6, { y: 0.01, z: -0.2, sz: 0.62, n: 0.08 }));
  P.push(part(new THREE.CylinderGeometry(1.15, 1.15, 0.025, 14), 0xe8c9cf, { y: 0.015, z: -0.2, sz: 0.62, n: 0.06 }));
  const TX = 1.55, TZ = -0.55;
  P.push(part(new THREE.CylinderGeometry(0.62, 0.6, 0.07, 12), 0x9a7752, { x: TX, y: 0.78, z: TZ, n: 0.12, ns: 3 }));
  P.push(part(new THREE.CylinderGeometry(0.07, 0.09, 0.74, 6), 0x6e5745, { x: TX, y: 0.39, z: TZ }));
  P.push(part(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 8), 0x6e5745, { x: TX, y: 0.03, z: TZ }));
  P.push(part(new THREE.BoxGeometry(0.44, 0.03, 0.32), 0x7f6c9e, { x: TX - 0.12, y: 0.83, z: TZ + 0.05, ry: 0.3 }));
  P.push(part(new THREE.BoxGeometry(0.4, 0.03, 0.28), 0xf6f0dc, { x: TX - 0.12, y: 0.855, z: TZ + 0.05, ry: 0.3, n: 0.03 }));
  P.push(part(new THREE.CylinderGeometry(0.07, 0.06, 0.13, 8), 0xe8e2d0, { x: TX + 0.3, y: 0.88, z: TZ - 0.12 }));
  P.push(part(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8), 0x8fcfc4, { x: TX + 0.12, y: 0.92, z: TZ - 0.32, n: 0.05 }));
  [[0.04, 0.02], [-0.03, -0.03]].forEach(([dx, dz]) => P.push(part(new THREE.ConeGeometry(0.035, 0.06, 5), 0xf0c2c0, { x: TX + 0.12 + dx, y: 0.86, z: TZ - 0.32 + dz })));
  P.push(part(new THREE.CylinderGeometry(0.24, 0.22, 0.05, 8), 0x8c6b4b, { x: 2.45, y: 0.5, z: 0.15 }));
  [[-0.13, -0.1], [0.13, -0.1], [0, 0.15]].forEach(([dx, dz]) => P.push(part(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 5), 0x6e5745, { x: 2.45 + dx, y: 0.25, z: 0.15 + dz })));
  // the basket: a woven bowl with a thick rim, and a handle whose ends are bound to the rim (#232: it used to float inside)
  { const BX = -1.9, BY = 0.34, BZ = 0.9, BR = 0.34;
    P.push(part(new THREE.SphereGeometry(BR, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xc8bfa8, { x: BX, y: BY, z: BZ, sy: 0.9, n: 0.2, ns: 8 }));
    P.push(part(new THREE.CylinderGeometry(BR * 0.93, BR * 0.93, 0.02, 12), 0x8a7356, { x: BX, y: BY - 0.04, z: BZ, n: 0.1 }));       // what's inside, so the bowl never looks hollow
    P.push(part(new THREE.TorusGeometry(BR, 0.032, 5, 16), 0xb8a888, { x: BX, y: BY, z: BZ, rx: Math.PI / 2 }));                       // the rim
    P.push(part(new THREE.TorusGeometry(BR - 0.01, 0.026, 5, 14, Math.PI), 0xb8a888, { x: BX, y: BY, z: BZ }));                       // the handle, rim to rim
    [-1, 1].forEach((sd) => P.push(part(new THREE.SphereGeometry(0.045, 6, 5), 0x9a8868, { x: BX + sd * (BR - 0.01), y: BY + 0.01, z: BZ, sy: 1.3 })));   // where it's bound on
    [[0.1, 0x6f9a5a], [-0.12, 0x8a7356], [0.02, 0x5d8f4f]].forEach(([dx, c]) => P.push(part(new THREE.IcosahedronGeometry(0.09, 0), c, { x: BX + dx, y: BY - 0.0, z: BZ + dx * 0.5 }))); }
  P.push(part(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 8), 0x9a6a4e, { x: -2.25, y: 0.15, z: -1.9, n: 0.1 }));
  P.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.5, 4), 0x6b5440, { x: -2.25, y: 0.55, z: -1.9 }));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; P.push(part(new THREE.IcosahedronGeometry(0.11, 0), [0x5d8f4f, 0x6fa05a][i % 2], { x: -2.25 + Math.cos(a) * 0.1, y: 0.82, z: -1.9 + Math.sin(a) * 0.1, sy: 0.55 })); }
  bake(P, scene);

  // the hanging lantern
  const lantern = new THREE.Group(); lantern.position.set(-0.7, H - 0.1, -1.0); scene.add(lantern);
  bake([part(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 3), 0x3a3028, { y: -0.27 }), part(new THREE.ConeGeometry(0.15, 0.1, 6), 0x4a4038, { y: -0.58 }), part(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 6), 0x4a4038, { y: -0.84 })], lantern);
  G.push(part(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 6), 0xffd890, { y: -0.72, n: 0 }));
  bake(G, lantern, { mat: glow(0xffd890, 1.5), cast: false, receive: false });
  const lanternLight = new THREE.PointLight(0xffc56b, 2, 7, 1.6); lanternLight.position.y = -0.72; lantern.add(lanternLight);

  // the roof: cut open at the front like the walls, so its thatched underside and the gable ends show
  { const RIDGE_Z = -0.3, RIDGE_Y = H + 1.7, EAVE = 0.7;
    const slope = new THREE.Vector2(RIDGE_Z - (ZB - EAVE), RIDGE_Y - (H - 0.25));
    const len = slope.length(), ang = Math.atan2(slope.y, slope.x);
    const R2 = [];
    // back slope of thatch, with a darker fringe along the eave
    R2.push(part(new THREE.BoxGeometry(X1 - X0 + 1.4, 0.32, len), 0xcfae68, { y: (RIDGE_Y + H - 0.25) / 2, z: (RIDGE_Z + ZB - EAVE) / 2, rx: -ang, n: 0.2, ns: 2.5 }));
    R2.push(part(new THREE.BoxGeometry(X1 - X0 + 1.5, 0.22, 0.5), 0xb8964f, { y: H - 0.3, z: ZB - EAVE + 0.15, rx: -ang, n: 0.2, ns: 4 }));
    // rafters on the underside
    for (let x = X0 + 0.3; x < X1; x += 0.8) R2.push(part(new THREE.BoxGeometry(0.1, 0.1, len), 0x7a5d40, { x, y: (RIDGE_Y + H - 0.25) / 2 - 0.2, z: (RIDGE_Z + ZB - EAVE) / 2 + 0.1, rx: -ang }));
    R2.push(part(new THREE.BoxGeometry(X1 - X0 + 1.2, 0.14, 0.14), 0x6e5745, { y: RIDGE_Y - 0.1, z: RIDGE_Z }));
    // gable ends above the side walls, cut at the front edge
    [X0 - 0.08, X1 + 0.08].forEach((x) => {
      const sh = new THREE.Shape(); sh.moveTo(ZB, H); sh.lineTo(RIDGE_Z, RIDGE_Y - 0.1); sh.lineTo(ZF, H + (RIDGE_Y - H) * 0.35); sh.lineTo(ZF, H); sh.lineTo(ZB, H);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); g.translate(0, 0, -0.08); g.rotateY(-Math.PI / 2);
      R2.push(part(g, 0xa98458, { x, n: 0.14, ns: 2 }));
    });
    bake(R2, scene); }

  // outside: sky, gently moving water, mangroves on both sides, a boardwalk to the door and a little boat
  const skyMat = new THREE.MeshBasicMaterial({ color: 0xd3e6df, fog: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), skyMat); sky.position.set(0, 8, -18); scene.add(sky);
  const WATER_Y = -1.7;
  const seaGeo = new THREE.PlaneGeometry(70, 40, 70, 40).rotateX(-Math.PI / 2); seaGeo.translate(0, WATER_Y, -4);
  const seaBase = seaGeo.attributes.position.array.slice();
  const seaMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.receiveShadow = true; scene.add(sea);
  const T = [];
  function mangrove(x, z, s) {
    T.push(part(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 2.6 * s, 6), 0x6b5440, { x, y: WATER_Y + 1.1 + 1.3 * s, z, n: 0.1, ns: 3 }));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + R(-0.25, 0.25), out = R(0.9, 1.5) * s, sy = R(0.7, 1.3) * s;
      T.push(part(tubeArc(new THREE.Vector3(0, sy, 0), new THREE.Vector3(Math.cos(a) * out * 0.72, sy + 0.4 * s, Math.sin(a) * out * 0.72), new THREE.Vector3(Math.cos(a) * out, -0.3, Math.sin(a) * out), 0.05 * s, 7), 0x6b5440, { x, y: WATER_Y + 0.25, z, n: 0.1, ns: 4 }));
    }
    for (let i = 0; i < 8; i++) T.push(part(new THREE.IcosahedronGeometry(R(0.75, 1.15) * s, 0), [0x4f7d4a, 0x5d8f4f, 0x6fa05a, 0x557f47][i % 4], { x: x + R(-1.2, 1.2) * s, y: WATER_Y + R(3.6, 4.6) * s, z: z + R(-1.0, 1.0) * s, n: 0.16, ns: 1.4 }));
  }
  // through the round window
  [[0.2, -4.8, 1], [1.8, -5.6, 1.1], [3.4, -5.0, 0.9], [-1.4, -6.0, 1.05]].forEach(([x, z, s]) => mangrove(x, z, s));
  // either side of the hut, filling the view out to the edges
  [[-5.4, -1.4, 1.15], [-7.6, 0.6, 1.25], [-7.2, 3.8, 0.95], [-9.8, -2.4, 1.3], [-11.5, 2.2, 1.1], [-8.6, 5.2, 0.9],
   [5.6, -2.0, 1.2], [8.4, -3.2, 1.3], [7.0, 3.4, 1.0], [10.6, -1.7, 1.25], [12.0, 4.4, 1.0], [9.2, 6.4, 0.85]].forEach(([x, z, s]) => mangrove(x, z, s));
  // the boardwalk from the door, on stilts over the water
  for (let x = X1 + 0.2, i = 0; x < 13; x += 0.3, i++) {
    T.push(part(new THREE.BoxGeometry(0.26, 0.07, 1.1), i % 3 ? 0x8c6b4b : 0x7a5d40, { x, y: -0.06, z: 0.6, ry: R(-0.04, 0.04), n: 0.12, ns: 3 }));
    if (i % 5 === 0) [-0.5, 0.5].forEach((dz) => T.push(part(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 5), 0x5e4634, { x, y: -0.9, z: 0.6 + dz })));
  }
  // a lamp post at the end of the boardwalk
  T.push(part(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 5), 0x4a4038, { x: 4.6, y: 0.5, z: 1.1 }));
  T.push(part(new THREE.BoxGeometry(0.18, 0.04, 0.18), 0x4a4038, { x: 4.6, y: 1.06, z: 1.1 }));
  T.push(part(new THREE.ConeGeometry(0.13, 0.12, 4), 0x4a4038, { x: 4.6, y: 1.27, z: 1.1, ry: Math.PI / 4 }));
  const postGlow = [part(new THREE.BoxGeometry(0.11, 0.14, 0.11), 0xffd27a, { x: 4.6, y: 1.15, z: 1.1, n: 0 })];
  // a little boat tied to a stilt on the left
  { const hs = new THREE.Shape(); hs.moveTo(-0.8, 0); hs.quadraticCurveTo(0, -0.4, 0.8, 0); hs.lineTo(1.0, 0.25); hs.lineTo(-1.0, 0.25); hs.lineTo(-0.8, 0);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.55, bevelEnabled: false }); hg.translate(0, 0, -0.275);
    T.push(part(hg, 0x7c8fa0, { x: -4.4, y: WATER_Y + 0.12, z: 2.6, ry: 0.35, n: 0.12, ns: 3 }));
    T.push(part(new THREE.BoxGeometry(0.12, 0.04, 0.5), 0x8c6b4b, { x: -4.4, y: WATER_Y + 0.3, z: 2.6, ry: 0.35 }));
  }
  bake(T, scene);
  bake(postGlow, scene, { mat: glow(0xffd890, 2.2), cast: false, receive: false });
  const postLight = new THREE.PointLight(0xffc56b, 0, 4, 2); postLight.position.set(4.6, 1.2, 1.1); scene.add(postLight);
  // foam rings where stilts meet the water
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xf2faf6, transparent: true, opacity: 0.55, depthWrite: false });
  [[-2.9, 1.5], [0, 1.5], [2.9, 1.5], [-2.9, -2.2], [2.9, -2.2]].forEach(([x, z]) => { const r = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.28, 12).rotateX(-Math.PI / 2), foamMat); r.position.set(x, WATER_Y + 0.08, z); scene.add(r); });
  // fireflies outside at night
  const flies = points(40, 0xffe39a, 0.09, { add: true });
  scene.add(flies.p);
  const flySeed = Array.from({ length: 40 }, () => { const side = rng() < 0.5 ? -1 : 1; return [side * R(4, 12), R(-0.5, 3.5), R(-4, 5), R(0, 6)]; });
  // birds circling high above
  const birds = [];
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); const wm = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 }); const wl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.12), wm); wl.position.x = -0.2; const wr = wl.clone(); wr.position.x = 0.2; g.add(wl, wr); scene.add(g); birds.push({ g, wl, wr, a: i * 2.1, r: 7 + i * 2, h: 7 + i * 0.6 }); }

  // the keeper, standing by the table
  const keeper = makeKeeper(1.3); keeper.marker.visible = false; keeper.g.position.set(-0.45, 0, -0.5); scene.add(keeper.g);
  // indoors her lantern is softened, so its glow never hides her face
  keeper.lanternG.traverse((m) => { if (m.isMesh && m.material.isMeshBasicMaterial) m.material.color.multiplyScalar(0.55); });

  // a little crab that wanders across the floor
  const crab = makeCrab(0xd9643f, 0.7);
  crab.position.set(0.6, 0, 1.2); crab.rotation.y = Math.PI / 2; scene.add(crab);

  // dust drifting in the window light
  const motes = points(24, 0xfff1c8, 0.05, { add: true, opacity: 0.6 }); scene.add(motes.p);
  const moteSeed = Array.from({ length: 24 }, () => [R(-0.4, 2.2), R(0.4, 2.6), R(-2.2, -0.2), R(0, 6)]);

  function update(t, dt) {
    view.step(dt);
    keeper.light.intensity = 2 + Math.sin(t * 9) * 0.2 + Math.sin(t * 13) * 0.15;
    keeper.lanternG.rotation.z = Math.sin(t * 1.6) * 0.1;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.02;
    const want = Math.atan2(camera.position.x - keeper.g.position.x, camera.position.z - keeper.g.position.z) * 0.8;
    keeper.g.rotation.y += (want - keeper.g.rotation.y) * Math.min(1, dt * 3);
    lantern.rotation.z = Math.sin(t * 0.7) * 0.04; lanternLight.intensity = lanternBase + Math.sin(t * 7) * 0.12;
    crab.position.x = 0.4 + Math.sin(t * 0.35) * 1.3; crab.position.z = 1.15 + Math.sin(t * 0.7) * 0.06;
    for (let i = 0; i < 24; i++) { const [x, y, z, p] = moteSeed[i]; motes.arr[i * 3] = x + Math.sin(t * 0.2 + p) * 0.3; motes.arr[i * 3 + 1] = y + Math.sin(t * 0.15 + p * 2) * 0.25; motes.arr[i * 3 + 2] = z + Math.cos(t * 0.18 + p) * 0.3; }
    motes.geo.attributes.position.needsUpdate = true;
    const sp = seaGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = seaBase[i * 3], z = seaBase[i * 3 + 2]; sp.array[i * 3 + 1] = WATER_Y + Math.sin(x * 0.5 + t * 0.9) * 0.06 + Math.sin(z * 0.6 + t * 1.2) * 0.05; }
    sp.needsUpdate = true;
    if (night > 0.01) { for (let i = 0; i < 40; i++) { const [x, y, z, p] = flySeed[i]; flies.arr[i * 3] = x + Math.sin(t * 0.4 + p) * 0.6; flies.arr[i * 3 + 1] = y + Math.sin(t * 0.7 + p * 2) * 0.3; flies.arr[i * 3 + 2] = z + Math.cos(t * 0.35 + p) * 0.6; } flies.geo.attributes.position.needsUpdate = true; }
    flies.p.material.opacity = night * (0.65 + 0.3 * Math.sin(t * 2));
    birds.forEach((bd) => { bd.a += dt * 0.2; bd.g.position.set(Math.cos(bd.a) * bd.r, bd.h + Math.sin(t + bd.r) * 0.3, -3 + Math.sin(bd.a) * bd.r * 0.4); bd.g.rotation.y = -bd.a; const f = Math.sin(t * 8 + bd.r) * 0.5; bd.wl.rotation.z = f; bd.wr.rotation.z = -f; bd.g.visible = night < 0.5; });
  }

  // keep the room in the space between the top bar and the quiz box
  const HOME = { pos: new THREE.Vector3(0, 3.0, 10.6), target: new THREE.Vector3(0, 1.45, -0.4) };
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h = host.clientHeight, d = $('quizBox'), top = $('hutTop');
    const inside = getMode() === 'hut';
    camera.aspect = w / h;
    view.set(w, h, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap, w / h < 0.8 ? 60 : 40);   // widens a little for a tall box (#331)
  }
  // tall screens look down from a little higher, so the floor fills more of the screen
  function arrive() {
    const tall = host.clientWidth / host.clientHeight < 0.8;
    const off = HOME.pos.clone().sub(HOME.target);
    if (tall) { const len = off.length(); off.y *= 1.6; off.setLength(len * 1.02); }
    controls.target.copy(HOME.target); camera.position.copy(HOME.target).add(off); camera.lookAt(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    controls.minAzimuthAngle = sph.theta - 0.45; controls.maxAzimuthAngle = sph.theta + 0.45;
    controls.minPolarAngle = Math.max(0.6, sph.phi - 0.35); controls.maxPolarAngle = Math.min(1.62, sph.phi + 0.2);
    controls.minDistance = sph.radius * 0.6; controls.maxDistance = sph.radius * 1.25;
    controls.update(); controls.enabled = true;
  }

  let lanternBase = 1.6, night = 0;
  function applyLook(L) {
    scene.background = new THREE.Color(L.bg); skyMat.color.set(L.bg); seaMat.color.set(mixHex(L.water, 0x3b8790, 0.25));
    night = L.night; postLight.intensity = 2.5 * L.night; foamMat.color.set(mixHex(0xf2faf6, 0x7d90aa, L.night));
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1] * 0.6;
    hemi.color.set(mixHex(L.hemi[0], 0xc9b494, L.night * 0.5)); hemi.groundColor.set(mixHex(L.hemi[1], 0x6e5745, 0.5)); hemi.intensity = L.hemi[2] * (1 + L.night * 0.5);
    // indoors, the lanterns do more of the work as the light fades
    lanternBase = 1.6 + L.night * 3.2;
    motes.p.material.opacity = 0.6 * (1 - L.night * 0.7);
  }

  return { scene, camera, controls, update, frameView, applyLook, arrive };
}
