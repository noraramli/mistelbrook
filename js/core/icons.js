// Small pictures made from the 3D world: tiny low-poly models, painted and lit
// like the town, drawn once when the page loads and shown inside a compass-style
// disc. Also draws keeper portraits from their own 3D models.
import * as THREE from 'three';
import { part } from './helpers.js';
import { makeKeeper, makeNetmender, makeMillwright, makeHayward, makeChild, makeCrab, makePerson } from './characters.js';
import { curioIconModels } from './curios.js';

const lam = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const lit = (em) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: em });
const glowM = (hex, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function add(g, geo, color, o = {}, mat = lam) { const m = new THREE.Mesh(part(geo, color, { n: 0.12, ns: 2.8, ...o }), mat); g.add(m); return m; }
const TIDE = 0x2c7a80;

function island(g) {
  add(g, new THREE.CylinderGeometry(0.85, 0.95, 0.24, 10), 0xe4d0a4, { y: -0.22 });
  add(g, new THREE.CylinderGeometry(0.68, 0.74, 0.14, 10), 0x8fbb6c, { y: -0.05, n: 0.16 });
  add(g, new THREE.CylinderGeometry(0.035, 0.05, 0.32, 5), 0x6e5745, { x: -0.3, y: 0.16, z: -0.1 });
  add(g, new THREE.IcosahedronGeometry(0.2, 0), 0xe8a7b4, { x: -0.3, y: 0.38, z: -0.1 });
  add(g, new THREE.IcosahedronGeometry(0.14, 0), 0xf0c2c0, { x: -0.18, y: 0.32, z: -0.02 });
  add(g, new THREE.BoxGeometry(0.3, 0.2, 0.24), 0xefe7d8, { x: 0.22, y: 0.12, z: 0.05, n: 0.05 });
  add(g, new THREE.ConeGeometry(0.25, 0.2, 4), 0x9d8ab8, { x: 0.22, y: 0.32, z: 0.05, ry: Math.PI / 4 });
}
function arcArrow(g, t0, t1, heads, r = 1.0, y = 0.02) {
  const pts = [];
  for (let i = 0; i <= 18; i++) { const t = t0 + (t1 - t0) * i / 18; pts.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r)); }
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.075, 5), TIDE, { n: 0.05 });
  const head = (t, sgn) => {
    const pos = new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r), dir = new THREE.Vector3(-Math.sin(t), 0, Math.cos(t)).multiplyScalar(sgn);
    const m = add(g, new THREE.ConeGeometry(0.2, 0.42, 6), TIDE, { n: 0.05 });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.copy(pos).addScaledVector(dir, 0.08);
  };
  if (heads.includes('end')) head(t1, 1);
  if (heads.includes('start')) head(t0, -1);
}
function sunRays(g, cx, cy, from, to, n, r, color) {
  for (let i = 0; i < n; i++) { const a = from + (to - from) * (n === 1 ? 0.5 : i / (n - 1)); add(g, new THREE.ConeGeometry(0.06, 0.2, 4), color, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, rz: a - Math.PI / 2, n: 0.04 }, lit(0x5a4410)); }
}
function bell(g, ringing) {
  add(g, new THREE.BoxGeometry(1.1, 0.1, 0.14), 0x8c6b4b, { y: 0.78 });
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 5), 0x5e4634, { y: 0.66 });
  const b = new THREE.Group(); b.position.y = 0.58; b.rotation.z = ringing ? 0.28 : 0; g.add(b);
  const pts = [[0.001, 0], [0.12, -0.02], [0.2, -0.1], [0.24, -0.3], [0.3, -0.52], [0.42, -0.64], [0.4, -0.7], [0.001, -0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  add(b, new THREE.LatheGeometry(pts, 10), ringing ? 0xc9a454 : 0xaea486, { n: 0.14 });
  add(b, new THREE.SphereGeometry(0.08, 6, 5), 0x5e4634, { y: -0.74, x: ringing ? -0.08 : 0 });
  if (ringing) [0.42, 0.62].forEach((r, i) => { const m = add(g, new THREE.TorusGeometry(r, 0.03, 4, 14, Math.PI / 2.4), TIDE, { n: 0.03 }); m.position.set(0.18, 0.12, 0); m.rotation.z = -Math.PI / 4.8 - i * 0.03; });
}
function magnifier(g, plus) {
  add(g, new THREE.TorusGeometry(0.44, 0.08, 6, 16), 0x8c6b4b, { y: 0.12, x: -0.1 });
  g.add(new THREE.Mesh(part(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 16), 0xd6ece8, { rx: Math.PI / 2, y: 0.12, x: -0.1, n: 0.02 }), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.75 })));
  add(g, new THREE.CylinderGeometry(0.07, 0.09, 0.62, 6), 0x5e4634, { x: 0.42, y: -0.42, rz: Math.PI / 4 });
  add(g, new THREE.BoxGeometry(0.4, 0.08, 0.06), TIDE, { x: -0.1, y: 0.12, z: 0.05, n: 0.03 });
  if (plus) add(g, new THREE.BoxGeometry(0.08, 0.4, 0.06), TIDE, { x: -0.1, y: 0.12, z: 0.05, n: 0.03 });
}
function arrow(g, up) {
  const s = up ? 1 : -1;
  add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.6, 6), TIDE, { y: -0.12 * s, n: 0.05 });
  add(g, new THREE.ConeGeometry(0.3, 0.42, 6), TIDE, { y: 0.36 * s, rz: up ? 0 : Math.PI, n: 0.05 });
  [[-0.55, -0.55], [0.5, -0.6], [-0.1, -0.68]].forEach(([x, y], i) => add(g, new THREE.IcosahedronGeometry(0.2 - i * 0.03, 0), 0xf4f2ec, { x, y: up ? y : -y, z: -0.3, n: 0.04 }));
}
// the walk buttons (#231): a little driftwood signpost with a big sea-green arrow board,
// pointing up and away (walk on) or down and back towards you (walk back)
// (#354) and pointing left or right, for turning the walker (away: true up, false down, 'left', 'right')
function signpost(g, away) {
  add(g, new THREE.CylinderGeometry(0.42, 0.5, 0.12, 9), 0x8fbb6c, { y: -0.78, n: 0.16 });
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6), 0x9a8a72, { y: -0.2, n: 0.18 });
  const board = new THREE.Shape(); board.moveTo(-0.62, -0.22); board.lineTo(0.22, -0.22); board.lineTo(0.22, -0.4); board.lineTo(0.68, 0); board.lineTo(0.22, 0.4); board.lineTo(0.22, 0.22); board.lineTo(-0.62, 0.22); board.lineTo(-0.62, -0.22);
  const geo = new THREE.ExtrudeGeometry(board, { depth: 0.08, bevelEnabled: false }); geo.translate(0, 0, -0.04);
  const b = add(g, geo, TIDE, { n: 0.06 }); b.position.set(0, 0.25, 0.1);
  if (away === 'left' || away === 'right') {   // a level board on the post, pointing the way you turn
    b.rotation.z = away === 'left' ? Math.PI : 0;
    [-0.3, 0.3].forEach((x) => add(g, new THREE.SphereGeometry(0.045, 5, 4), 0x5e4634, { x: x * (away === 'left' ? -1 : 1) * 0.5 - (away === 'left' ? -0.1 : 0.1), y: 0.25, z: 0.16 }));
    return;
  }
  b.rotation.z = away ? Math.PI / 2 : -Math.PI / 2;
  [-0.3, 0.3].forEach((y) => add(g, new THREE.SphereGeometry(0.045, 5, 4), 0x5e4634, { y: 0.25 + y * (away ? 1 : -1) * 0.5, z: 0.16 }));
}
function cottage(g) {
  add(g, new THREE.BoxGeometry(0.96, 0.1, 0.78), 0x9a8a7a, { y: -0.46 });
  add(g, new THREE.BoxGeometry(0.9, 0.6, 0.7), 0xefe7d8, { y: -0.12, n: 0.06 });
  [-0.44, -0.15, 0.15, 0.44].forEach((x) => add(g, new THREE.BoxGeometry(0.04, 0.6, 0.04), 0x7a6048, { x, y: -0.12, z: 0.36 }));
  const tri = new THREE.Shape(); tri.moveTo(-0.58, 0); tri.lineTo(0.58, 0); tri.lineTo(0, 0.5); tri.lineTo(-0.58, 0);
  const rg = new THREE.ExtrudeGeometry(tri, { depth: 0.86, bevelEnabled: false }); rg.translate(0, 0, -0.43);
  add(g, rg, 0x9d8ab8, { y: 0.18, n: 0.16 });
  add(g, new THREE.BoxGeometry(0.12, 0.34, 0.12), 0x9a8a7a, { x: 0.26, y: 0.46, z: -0.15 });
  add(g, new THREE.BoxGeometry(0.17, 0.32, 0.02), 0x5e4634, { y: -0.26, z: 0.36 });
  [-0.3, 0.3].forEach((x) => add(g, new THREE.BoxGeometry(0.14, 0.13, 0.02), 0xffe2a8, { x, y: -0.06, z: 0.36, n: 0 }, glowM(0xffe2a8, 1.25)));
  [0, 1, 2].forEach((i) => add(g, new THREE.IcosahedronGeometry(0.07 + i * 0.03, 0), 0xf4f2ec, { x: 0.3 + i * 0.07, y: 0.72 + i * 0.16, z: -0.15, n: 0.03 }));
}

const LIGHTS = {
  day: [[0xf8f2e6, 0x6b8f7a, 1.25], [0xfff0d6, 2.3, [1.5, 2.5, 2]]],
  golden: [[0xffd8b0, 0x5d6b8a, 1.0], [0xffb36e, 3.2, [2.5, 0.8, 1.6]]],
  night: [[0x4a5f86, 0x1a2230, 0.35], [0xe6eeff, 3.4, [3, 0.4, 0.8]]]
};
// a wax seal: a slightly uneven disc with a raised rim, and a raised picture in a lighter shade
function seal(g, col, emb, picture) {
  add(g, new THREE.CylinderGeometry(0.86, 0.92, 0.16, 16), col, { n: 0.12 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; add(g, new THREE.SphereGeometry(0.16, 6, 4), col, { x: Math.cos(a) * 0.86, z: Math.sin(a) * 0.86, sy: 0.45, n: 0.1 }); }
  add(g, new THREE.TorusGeometry(0.7, 0.04, 4, 20), emb, { y: 0.09, rx: Math.PI / 2 });
  picture(emb);
}
const MODELS = {
  morning: { view: [0, 0.25, 1], light: 'day', build(g) {
    add(g, new THREE.IcosahedronGeometry(0.5, 0), 0xf5d36b, { y: 0.3, n: 0.08 }, lit(0x6b5216));
    sunRays(g, 0, 0.3, 0.15, Math.PI - 0.15, 7, 0.8, 0xf0c46a);
    add(g, new THREE.IcosahedronGeometry(0.9, 1), 0x8fbb6c, { y: -0.6, sx: 1.05, sy: 0.42, sz: 0.7, n: 0.16 });
    add(g, new THREE.IcosahedronGeometry(0.62, 1), 0x7aa65c, { x: 0.55, y: -0.58, sx: 0.8, sy: 0.38, sz: 0.6, n: 0.16 });
    add(g, new THREE.CylinderGeometry(0.03, 0.04, 0.22, 5), 0x6e5745, { x: -0.55, y: -0.32 });
    add(g, new THREE.IcosahedronGeometry(0.16, 0), 0x6fa05a, { x: -0.55, y: -0.16 });
  } },
  golden: { view: [0, 0.22, 1], light: 'golden', build(g) {
    add(g, new THREE.IcosahedronGeometry(0.56, 0), 0xf0a050, { y: -0.12, z: -0.05, n: 0.08 }, lit(0x7a3a12));
    sunRays(g, 0, -0.12, 0.35, Math.PI - 0.35, 5, 0.72, 0xe9a04f);
    add(g, new THREE.BoxGeometry(1.8, 0.34, 1.1), 0x6fb0b4, { y: -0.36, n: 0.08 });
    [-0.3, 0.15, 0.5].forEach((x, i) => add(g, new THREE.BoxGeometry(0.34 - i * 0.07, 0.02, 0.05), 0xffc98a, { x, y: -0.18, z: 0.3 + i * 0.08, n: 0 }, glowM(0xffc98a, 1.1)));
  } },
  night: { view: [0, 0.05, 1], light: 'night', bg: 0x23384c, build(g) {
    add(g, new THREE.IcosahedronGeometry(0.62, 1), 0xf4efe0, { n: 0.08 });
    [[0.72, 0.62, 0.09], [-0.78, 0.5, 0.07], [0.68, -0.66, 0.06], [-0.55, -0.72, 0.05]].forEach(([x, y, s]) => add(g, new THREE.OctahedronGeometry(s, 0), 0xffd27a, { x, y, n: 0 }, glowM(0xffd27a, 1.4)));
  } },
  auto: { view: [0, 0.95, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.78, 0.88, 0.32, 8), 0xa7a090, { y: -0.18, n: 0.18 });
    add(g, new THREE.CylinderGeometry(0.7, 0.7, 0.06, 16), 0xd8cfb8, { y: 0.01, n: 0.06 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(g, new THREE.BoxGeometry(0.03, 0.02, 0.12), 0x7a6048, { x: Math.cos(a) * 0.58, y: 0.05, z: Math.sin(a) * 0.58, ry: -a + Math.PI / 2, n: 0 }); }
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.62, 0); tri.lineTo(0, 0.5); tri.lineTo(0, 0);
    const gg = new THREE.ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: false }); gg.translate(-0.3, 0.04, -0.025);
    add(g, gg, 0x5e4634, { ry: -0.6 });
    add(g, new THREE.IcosahedronGeometry(0.13, 0), 0xf5d36b, { x: -0.55, y: 0.62, z: -0.3 }, lit(0x6b5216));
    add(g, new THREE.IcosahedronGeometry(0.11, 0), 0xf4efe0, { x: 0.6, y: 0.6, z: -0.3 });
  } },
  sound: { view: [0, 0.1, 1], light: 'day', build(g) { bell(g, true); } },
  soundoff: { view: [0, 0.1, 1], light: 'day', build(g) { bell(g, false); } },
  drag: { view: [0, 0.75, 1], light: 'day', build(g) { island(g); arcArrow(g, 0.45, Math.PI - 0.45, ['start', 'end']); } },
  left: { view: [0, 0.75, 1], light: 'day', build(g) { island(g); arcArrow(g, 0.3, Math.PI - 0.3, ['end']); } },
  right: { view: [0, 0.75, 1], light: 'day', build(g) { island(g); arcArrow(g, 0.3, Math.PI - 0.3, ['start']); } },
  glow: { view: [0, 0.15, 1], light: 'day', build(g) {
    add(g, new THREE.OctahedronGeometry(0.62, 0), 0xffc24a, { ry: 0.5, n: 0.06 }, lit(0xa86a10));
    [[0.85, 0.5], [-0.82, 0.35], [0.7, -0.6], [-0.6, -0.72], [0.05, 0.92]].forEach(([x, y], i) => add(g, new THREE.OctahedronGeometry(0.06 + (i % 2) * 0.03, 0), 0xffe3a0, { x, y, n: 0 }, glowM(0xffe3a0, 1.4)));
  } },
  // keepsakes (stage 6, #261: look B): a round wax seal for each place, in its own colour, with a raised picture
  seal_shore: { view: [0, 0.9, 0.8], light: 'day', build(g) { seal(g, 0x5a8676, 0xdcefe4, (e) => {
    add(g, new THREE.BoxGeometry(0.12, 0.08, 0.42), e, { y: 0.13, z: 0.16 });
    [[-0.24, -0.16, 0.24], [0.24, -0.18, 0.24], [0, -0.36, 0.28]].forEach(([x, z, r]) => add(g, new THREE.CylinderGeometry(r, r + 0.02, 0.08, 9), e, { x, y: 0.13, z }));
    [-1, 1].forEach((sd) => { add(g, new THREE.BoxGeometry(0.3, 0.08, 0.07), e, { x: sd * 0.17, y: 0.13, z: 0.42, ry: sd * 0.7 }); add(g, new THREE.BoxGeometry(0.22, 0.08, 0.06), e, { x: sd * 0.08, y: 0.13, z: 0.44, ry: sd * 1.3 }); });
  }); } },
  seal_harbour: { view: [0, 0.9, 0.8], light: 'day', build(g) { seal(g, 0x46698c, 0xd6e6f2, (e) => {
    add(g, new THREE.SphereGeometry(0.34, 10, 6), e, { x: 0.08, y: 0.1, sx: 1.25, sy: 0.24, sz: 0.72 });
    add(g, new THREE.ConeGeometry(0.24, 0.3, 3), e, { x: -0.5, y: 0.1, rz: Math.PI / 2, sz: 0.3 });
    add(g, new THREE.SphereGeometry(0.05, 6, 4), 0x46698c, { x: 0.3, y: 0.18, z: -0.08 });
  }); } },
  seal_mill: { view: [0, 0.9, 0.8], light: 'day', build(g) { seal(g, 0x6d5a8c, 0xebe2f6, (e) => {
    add(g, new THREE.BoxGeometry(0.22, 0.08, 0.46), e, { y: 0.13, z: 0.22 });
    [0.78, -0.78, 0.78 + Math.PI / 2, -0.78 + Math.PI / 2].forEach((a) => add(g, new THREE.BoxGeometry(0.11, 0.08, 0.7), e, { y: 0.14, z: -0.1, ry: a }));
    add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8), 0x6d5a8c, { y: 0.17, z: -0.1 });
  }); } },
  // the Commons' seal: the Meeting Oak (#405), a trunk and a round crown on a sea-green seal
  seal_commons: { view: [0, 0.9, 0.8], light: 'day', build(g) { seal(g, 0x5d7f5a, 0xe2eedc, (e) => {
    add(g, new THREE.BoxGeometry(0.12, 0.08, 0.36), e, { y: 0.13, z: 0.24 });
    [[0, -0.16, 0.3], [-0.24, -0.02, 0.2], [0.24, -0.02, 0.2], [0, -0.38, 0.18]].forEach(([x, z, r]) => add(g, new THREE.CylinderGeometry(r, r + 0.02, 0.08, 9), e, { x, y: 0.13, z }));
    add(g, new THREE.BoxGeometry(0.5, 0.08, 0.05), e, { y: 0.13, z: 0.44 });
  }); } },
  // the Mistelbrook notebook medallion: a lilac-covered notebook with a sea-green ribbon
  book: { view: [0.3, 0.85, 1], light: 'day', build(g) {
    add(g, new THREE.BoxGeometry(1.1, 0.16, 1.4), 0x7f6c9e, { n: 0.1 }); add(g, new THREE.BoxGeometry(1.02, 0.12, 1.32), 0xf2ead2, { y: 0.06, x: 0.03 });
    add(g, new THREE.BoxGeometry(1.12, 0.05, 1.42), 0x8a77a8, { y: 0.14 }); add(g, new THREE.BoxGeometry(0.09, 0.06, 1.44), 0x2c7a80, { x: 0.3, y: 0.17 });
    add(g, new THREE.CylinderGeometry(0.2, 0.21, 0.05, 12), 0x6f9a8a, { x: -0.18, y: 0.19, z: -0.2 });
  } },
  // the tally card's picture (stage 5, #255: look B): the child's lilac-grey bucket with a crab peeping over the rim
  bucket: { view: [0.3, 0.75, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.42, 0.33, 0.6, 10, 1, true), 0x9a93a8, { n: 0.08 });
    add(g, new THREE.CylinderGeometry(0.33, 0.33, 0.04, 10), 0x7f7890, { y: -0.29 });
    add(g, new THREE.TorusGeometry(0.42, 0.035, 5, 14), 0x8a8398, { y: 0.3, rx: Math.PI / 2 });
    add(g, new THREE.TorusGeometry(0.4, 0.02, 4, 14, Math.PI), 0x6f6a5e, { y: 0.3 });
    const c = makeCrab(0xe07a52, 0.9); c.position.set(0.05, 0.22, 0.05); c.rotation.y = -1.2; g.add(c);
  } },
  // the Mill's errand card picture (#289): a plump flour sack, its neck tied, with a dusting of flour
  sack: { view: [0.3, 0.45, 1], light: 'day', build(g) {
    add(g, new THREE.SphereGeometry(0.42, 10, 8), 0xd9c39a, { y: 0.36, sx: 1.0, sy: 0.95, sz: 0.85, n: 0.16, ns: 6 });
    add(g, new THREE.CylinderGeometry(0.1, 0.16, 0.22, 8), 0xc9b48a, { y: 0.82 });
    add(g, new THREE.TorusGeometry(0.11, 0.025, 4, 10), 0x8a6a4e, { y: 0.78, rx: Math.PI / 2 });
    add(g, new THREE.ConeGeometry(0.14, 0.12, 8), 0xc9b48a, { y: 0.97, rx: Math.PI });
    add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.02, 12), 0xf4f0e6, { y: 0.0 });
  } },
  // the Harbour's tally card picture (stage 7): one of the fisher's red and white floats, bobbing on a little patch of sea
  float: { view: [0.3, 0.7, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14), 0x7fbdb8, { y: -0.03, n: 0.08 });
    add(g, new THREE.TorusGeometry(0.38, 0.022, 4, 18), 0xd8ece8, { y: 0.01, rx: Math.PI / 2 });
    add(g, new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf4f0e6, { y: 0.14, n: 0.05 });
    add(g, new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xd9604a, { y: 0.14, n: 0.05 });
    add(g, new THREE.TorusGeometry(0.3, 0.03, 4, 16), 0xf4f0e6, { y: 0.14, rx: Math.PI / 2 });
    add(g, new THREE.CylinderGeometry(0.035, 0.04, 0.3, 6), 0xd9604a, { y: 0.58 });
    add(g, new THREE.SphereGeometry(0.055, 6, 5), 0xf4f0e6, { y: 0.75 });
  } },
  // the stamps on the Harbour's crate record (stop 4, #278): who caught it (the pink boat), where (a fish of this bay's
  // stock), how (a net with its floats)
  stampBoat: { view: [0.4, 0.5, 1], light: 'day', build(g) {
    const sh = new THREE.Shape(); sh.moveTo(-0.6, 0.12); sh.lineTo(0.55, 0.12); sh.lineTo(0.78, 0.4); sh.lineTo(-0.66, 0.4); sh.lineTo(-0.6, 0.12);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }); hg.translate(0, -0.2, -0.23); add(g, hg, 0xe8a7b4, { n: 0.1 });
    add(g, new THREE.CylinderGeometry(0.03, 0.035, 1.0, 5), 0x8c6b4b, { y: 0.65, x: -0.05 });
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0.5, 0); sail.lineTo(0, 0.75); sail.lineTo(0, 0);
    add(g, new THREE.ExtrudeGeometry(sail, { depth: 0.02, bevelEnabled: false }), 0xf4eedf, { x: -0.03, y: 0.25, n: 0.05 });
  } },
  stampFish: { view: [0.2, 0.4, 1], light: 'day', build(g) {
    add(g, new THREE.SphereGeometry(0.4, 9, 6), 0x9fb8c4, { sx: 1.6, sz: 0.6 });
    add(g, new THREE.ConeGeometry(0.32, 0.4, 4), 0x8aa4b2, { x: -0.8, rz: -Math.PI / 2, sz: 0.3 });
    add(g, new THREE.SphereGeometry(0.07, 5, 4), 0x24372f, { x: 0.42, y: 0.1, z: 0.2, n: 0 });
  } },
  stampNet: { view: [0.3, 0.7, 1], light: 'day', build(g) {
    add(g, new THREE.TorusGeometry(0.5, 0.06, 5, 16), 0xc9b48a, { rx: Math.PI / 2 });
    for (let i = 0; i < 4; i++) add(g, new THREE.SphereGeometry(0.12, 6, 5), i % 2 ? 0xe08a5a : 0xf0d27a, { x: Math.cos(i * 1.57) * 0.5, z: Math.sin(i * 1.57) * 0.5 });
    add(g, new THREE.ConeGeometry(0.45, 0.6, 8, 1, true), 0xe6dcc0, { y: -0.3, rx: Math.PI, n: 0.2 });
  } },
  // the Mill's "fair change" card (stop 6, #298): new work (the sail-tender notice), support (the watermiller's basket of
  // bread), new skills (a coil of the windmill's rope)
  stampNotice: { view: [0.1, 0.25, 1], light: 'day', build(g) {
    add(g, new THREE.BoxGeometry(0.9, 1.1, 0.06), 0xf4eedf, { n: 0.05 });
    [0.28, 0.1, -0.08, -0.26].forEach((y, i) => add(g, new THREE.BoxGeometry(i === 3 ? 0.4 : 0.62, 0.06, 0.02), i ? 0x9c8ab8 : 0x7f6c9e, { y, x: i === 3 ? -0.11 : 0, z: 0.04, n: 0.04 }));
    add(g, new THREE.SphereGeometry(0.06, 6, 5), 0xc46f63, { y: 0.47, z: 0.05 });
  } },
  stampBasket: { view: [0.2, 0.6, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.62, 0.46, 0.4, 10, 1, true), 0xb48a5c, { y: -0.1, n: 0.16 });
    add(g, new THREE.CylinderGeometry(0.46, 0.46, 0.04, 10), 0x9a7650, { y: -0.3 });
    add(g, new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xa65a26, { y: 0.02, sx: 1.25, sy: 0.7, sz: 0.85, n: 0.12 });
    add(g, new THREE.TorusGeometry(0.5, 0.045, 4, 14, Math.PI), 0x8a6440, { y: 0.06 });
  } },
  stampRope: { view: [0.1, 0.7, 1], light: 'day', build(g) {
    [0.62, 0.48, 0.34].forEach((r, i) => add(g, new THREE.TorusGeometry(r, 0.09, 5, 16), [0xd9c39a, 0xcdb68b, 0xd2bc92][i], { y: i * 0.04, rx: Math.PI / 2, n: 0.1 }));
    add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.5, 5), 0xd9c39a, { x: 0.7, y: 0.1, z: 0.25, rz: 1.2, ry: 0.5 });
  } },
  // the Commons' help cards (stop 5, #449): learning at the Skills Hall (an open book with a quill), an early rest (a
  // garden bench with a cushion), a new job far from home (a road winding away to a little signpost)
  helpLearn: { view: [0.2, 0.8, 1], light: 'day', build(g) {
    [-1, 1].forEach((sd) => add(g, new THREE.BoxGeometry(0.62, 0.06, 0.82), 0xf4eedf, { x: sd * 0.32, y: 0.06, rz: sd * -0.12, n: 0.05 }));
    add(g, new THREE.BoxGeometry(1.36, 0.05, 0.9), 0x7f6c9e, { y: -0.01, n: 0.08 });
    [-1, 1].forEach((sd) => [0.18, 0.02, -0.14].forEach((z) => add(g, new THREE.BoxGeometry(0.42, 0.012, 0.035), 0xb6aac6, { x: sd * 0.33, y: 0.1 + (sd > 0 ? -0.03 : 0.03) * 0, z })));
    add(g, new THREE.ConeGeometry(0.07, 0.9, 5), 0xf6f2e6, { x: 0.45, y: 0.35, z: -0.1, rz: -0.7, sz: 0.35 });
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), 0x5a4a3a, { x: 0.22, y: 0.14, z: -0.1, rz: -0.7 });
  } },
  helpRest: { view: [0.35, 0.35, 1], light: 'day', build(g) {
    add(g, new THREE.BoxGeometry(1.3, 0.08, 0.42), 0x9a7650, { y: 0.3, n: 0.1 });
    add(g, new THREE.BoxGeometry(1.3, 0.34, 0.07), 0x8c6b4b, { y: 0.56, z: -0.2, n: 0.1 });
    [-0.55, 0.55].forEach((x) => add(g, new THREE.BoxGeometry(0.08, 0.3, 0.38), 0x6f5640, { x, y: 0.13 }));
    add(g, new THREE.BoxGeometry(0.46, 0.1, 0.34), 0xc46f63, { x: -0.25, y: 0.38, n: 0.08 });
    add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.04, 14), 0x8fbb6c, { y: -0.02, n: 0.12 });
  } },
  helpAway: { view: [0.1, 0.7, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.8, 0.8, 0.05, 14), 0x8fbb6c, { y: -0.03, n: 0.14 });
    [[0, 0.55, 0.3], [0.18, 0.25, 0.24], [0.02, -0.05, 0.19], [-0.15, -0.32, 0.14], [-0.02, -0.55, 0.1]].forEach(([x, z, w], i) => add(g, new THREE.BoxGeometry(w, 0.02, 0.34), 0xd9c39a, { x, z, ry: [0.5, -0.4, 0.5, -0.3, 0.2][i], n: 0.06 }));
    add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.55, 5), 0x6f5640, { x: 0.16, y: 0.27, z: -0.6 });
    add(g, new THREE.BoxGeometry(0.34, 0.12, 0.03), 0xd9c39a, { x: 0.26, y: 0.47, z: -0.6, n: 0.05 });
    add(g, new THREE.ConeGeometry(0.16, 0.36, 5), 0x6f9a6a, { x: -0.48, y: 0.18, z: -0.35 }); add(g, new THREE.ConeGeometry(0.13, 0.3, 5), 0x7fae5e, { x: 0.52, y: 0.15, z: 0.05 });
  } },
  // the map medallion (#304): a folded parchment map with two little islands, a pond, a dotted path and a pin
  map: { view: [0.15, 0.95, 1], light: 'day', build(g) {
    [[-0.56, 0.1], [0, 0.07], [0.56, -0.1]].forEach(([x, rz], i) => add(g, new THREE.BoxGeometry(0.58, 0.05, 1.2), [0xead7a6, 0xdcc791, 0xead7a6][i], { x, y: i === 1 ? 0.05 : 0, rz, n: 0.06 }));
    add(g, new THREE.CylinderGeometry(0.26, 0.28, 0.03, 8), 0x8fbb6c, { x: -0.5, y: 0.08, z: -0.12, sz: 1.25, n: 0.1 });
    add(g, new THREE.CylinderGeometry(0.2, 0.22, 0.03, 7), 0x86b565, { x: 0.46, y: 0.06, z: 0.22, sz: 1.2, n: 0.1 });
    add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.025, 8), 0x7fbdb8, { x: 0.05, y: 0.1, z: -0.3, sx: 1.4 });
    [[-0.3, 0.12], [-0.12, 0.2], [0.06, 0.26], [0.24, 0.26]].forEach(([x, z]) => add(g, new THREE.BoxGeometry(0.07, 0.03, 0.04), 0x9d8ab8, { x, y: 0.1, z, n: 0.02 }));
    add(g, new THREE.ConeGeometry(0.07, 0.24, 6), 0xc46f63, { x: 0.46, y: 0.2, z: 0.2, rx: Math.PI, n: 0.04 });
    add(g, new THREE.SphereGeometry(0.09, 7, 5), 0xd9604a, { x: 0.46, y: 0.36, z: 0.2, n: 0.04 });
  } },
  // a place still in the mist, on the notebook page's signposts (#329): a little brass padlock with a pewter shackle
  locked: { view: [0.3, 0.3, 1], light: 'day', build(g) {
    add(g, new THREE.BoxGeometry(0.86, 0.7, 0.34), 0xc9a454, { y: -0.15, n: 0.1 });
    add(g, new THREE.BoxGeometry(0.92, 0.08, 0.38), 0xb08d44, { y: 0.2, n: 0.06 });
    add(g, new THREE.TorusGeometry(0.28, 0.07, 6, 14, Math.PI), 0x8a9298, { y: 0.24, n: 0.06 });
    add(g, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), 0x3a3330, { y: -0.08, z: 0.18, rx: Math.PI / 2 });
    add(g, new THREE.BoxGeometry(0.06, 0.18, 0.04), 0x3a3330, { y: -0.2, z: 0.18 });
  } },
  hat: { view: [0, 0.55, 1], light: 'day', build(g) {
    add(g, new THREE.CylinderGeometry(0.98, 0.98, 0.05, 18), 0xd8b66a, { n: 0.15 });
    add(g, new THREE.ConeGeometry(0.42, 0.66, 14), 0xc9a454, { y: 0.36 });
    add(g, new THREE.CylinderGeometry(0.43, 0.43, 0.13, 14), 0x7f6c9e, { y: 0.09 });
  } },
  up: { view: [0, 0.2, 1], light: 'day', build(g) { arrow(g, true); } },
  down: { view: [0, 0.2, 1], light: 'day', build(g) { arrow(g, false); } },
  in: { view: [0, 0.1, 1], light: 'day', build(g) { magnifier(g, true); } },
  out: { view: [0, 0.1, 1], light: 'day', build(g) { magnifier(g, false); } },
  home: { view: [0.55, 0.45, 1], light: 'day', build(g) { cottage(g); } },
  walkOn: { view: [0, 0.15, 1], light: 'day', build(g) { signpost(g, true); } },
  walkBack: { view: [0, 0.15, 1], light: 'day', build(g) { signpost(g, false); } },
  turnLeftSign: { view: [0, 0.15, 1], light: 'day', build(g) { signpost(g, 'left'); } },
  turnRightSign: { view: [0, 0.15, 1], light: 'day', build(g) { signpost(g, 'right'); } },
  // (#455) the Curios' pictures in the notebook, from the same little models as in the world
  ...curioIconModels()
};

function lightScene(scene, kind) {
  const [h, d] = LIGHTS[kind];
  scene.add(new THREE.HemisphereLight(h[0], h[1], h[2]));
  const sun = new THREE.DirectionalLight(d[0], d[1]); sun.position.set(...d[2]); scene.add(sun);
}

// Draws a set of small models, each in its own compass-style picture, and returns them as image addresses.
function drawModels(models, renderer) {
  const out = {};
  for (const [key, M] of Object.entries(models)) {
    const scene = new THREE.Scene(), g = new THREE.Group(); M.build(g); scene.add(g); lightScene(scene, M.light);
    const sph = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    cam.position.copy(sph.center).add(new THREE.Vector3(...M.view).normalize().multiplyScalar(sph.radius / Math.sin(THREE.MathUtils.degToRad(13)) * 0.98)); cam.lookAt(sph.center);
    renderer.setClearColor(M.bg ?? 0x000000, M.bg ? 1 : 0);
    renderer.render(scene, cam);
    out[key] = renderer.domElement.toDataURL('image/png');
  }
  return out;
}
// For sketch pages: the same painting helpers and drawing, for trying out new pictures before they're agreed.
export const ICON_KIT = { add, TIDE, lit, glowM };
export function renderModels(models, size = 192) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size, size);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const out = drawModels(models, renderer); renderer.dispose(); renderer.forceContextLoss(); return out;
}

// Draws every picture once and returns them as image addresses, then frees the renderer.
export function renderIcons(size = 192, { childLook = null, people = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(size, size);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const out = drawModels(MODELS, renderer);
  // the Tidewarden's portrait, head and shoulders, from the same 3D model as in the world
  {
    const scene = new THREE.Scene(), k = makeKeeper(1); k.marker.visible = false; k.light.intensity = 0.8; scene.add(k.g); lightScene(scene, 'day');
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.5, 1.28, 2.25); cam.lookAt(0.06, 1.05, 0);
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portrait = renderer.domElement.toDataURL('image/png');
  }
  // the Netmender's portrait, drawn the same way from his own model
  {
    const scene = new THREE.Scene(), k = makeNetmender(1); k.marker.visible = false; k.light.intensity = 0.8; scene.add(k.g); lightScene(scene, 'day');
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.55, 1.28, 2.3); cam.lookAt(0.06, 1.04, 0);
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portraitNetmender = renderer.domElement.toDataURL('image/png');
  }
  // the Millwright's portrait, drawn the same way from her own model
  {
    const scene = new THREE.Scene(), k = makeMillwright(1); k.marker.visible = false; k.light.intensity = 0.8; scene.add(k.g); lightScene(scene, 'day');
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.5, 1.22, 2.1); cam.lookAt(0.04, 0.98, 0);
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portraitMillwright = renderer.domElement.toDataURL('image/png');
  }
  // the Hayward's portrait, drawn the same way from his own model (the Commons, #444)
  {
    const scene = new THREE.Scene(), k = makeHayward(1); k.marker.visible = false; k.light.intensity = 0.8; scene.add(k.g); lightScene(scene, 'day');
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.5, 1.3, 2.2); cam.lookAt(0.04, 1.06, 0);
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portraitHayward = renderer.domElement.toDataURL('image/png');
  }
  // the child with a bucket's picture, from their own model in the look the owner chose (#225)
  if (childLook) {
    const scene = new THREE.Scene(), c = makeChild(childLook, 1); scene.add(c.g); lightScene(scene, 'day');
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.3, 0.8, 1.3); cam.lookAt(0.02, 0.66, 0.08);
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portraitChild = renderer.domElement.toDataURL('image/png');
  }
  // the people met on the quay (stage 7): head and shoulders, from their own models in the looks the owner chose (#267)
  out.portraits = {};
  Object.entries(people || {}).forEach(([id, looks]) => {
    // (#463) a few who belong together (the chatting pair, the old couple, the picnic family) share one picture, side by side
    const scene = new THREE.Scene(), group = [].concat(looks), n = group.length;
    group.forEach((lk, i) => { const p = makePerson(lk, 1); p.g.position.x = (i - (n - 1) / 2) * 0.42; p.g.rotation.y = n > 1 ? (i - (n - 1) / 2) * -0.25 : 0; scene.add(p.g); });
    lightScene(scene, 'day');
    const look = group[0], far = n > 1 ? 1 + 0.32 * (n - 1) : 1;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); const hh = n > 1 ? 1 : look.height || 1; cam.position.set(-0.4 * hh, 1.28 * hh + (look.child && n === 1 ? 0.06 : 0) - (n > 1 ? 0.02 : 0), 1.4 * hh * far); cam.lookAt(0.0, 1.1 * hh + (look.child && n === 1 ? 0.06 : 0) - (n > 1 ? 0.04 : 0), 0.04);   // a child is shorter, with a larger head   // from their left, so the fisher's line stays clear of her face
    renderer.setClearColor(0xdfe9e2, 1); renderer.render(scene, cam);
    out.portraits[id] = renderer.domElement.toDataURL('image/png');
  });
  renderer.dispose(); renderer.forceContextLoss();
  return out;
}

const BASE = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.2" fill="#f7f6ec" stroke="#c9cdb9" stroke-width="1.2"/><circle cx="24" cy="24" r="18" fill="none" stroke="#e1e3d4" stroke-width="1"/></svg>';
export const COMPASS_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.2" fill="#f7f6ec" stroke="#c9cdb9" stroke-width="1.2"/><circle cx="24" cy="24" r="16" fill="none" stroke="#e1e3d4"/><g class="rose"><path d="M24 7.2 L28 24 L24 21.6 L20 24 Z" fill="#c46f63"/><path d="M24 40.8 L28 24 L24 26.4 L20 24 Z" fill="#9aa69a"/><path d="M7.2 24 L24 20.8 L21.6 24 L24 27.2 Z" fill="#c9cdb9"/><path d="M40.8 24 L24 20.8 L26.4 24 L24 27.2 Z" fill="#c9cdb9"/><text x="24" y="6.6" text-anchor="middle" font-size="6.4" font-family="Alegreya Sans SC, sans-serif" font-weight="700" fill="#24372f">N</text></g><circle cx="24" cy="24" r="1.9" fill="#24372f"/></svg>';

// Fill every element marked data-icon="key" with its disc and picture.
export function fillDiscs(icons, root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const key = el.dataset.icon;
    el.classList.add('med');
    el.innerHTML = key === 'compass' ? COMPASS_SVG : `${BASE}<img alt="" draggable="false" src="${icons[key] || ''}">`;
  });
}
export function setDisc(el, key, icons) { el.dataset.icon = key; const img = el.querySelector('img'); if (img) img.src = icons[key]; }
