// Curios (#453, the owner's pick 3.1 on review/life-ideas.html; the quay first, #455): small finds tucked away in a
// different spot each visit while walking about. Tap one and it hops into your hands, and goes onto the Curios page of
// the Mistelbrook notebook. No score, no timer, no facts. Nothing marks them from afar, and they never sparkle.
// Each place lists its curios in its lesson file (`curios`: id, name and a line for each); their little 3D models are
// here, the same in the world and as their pictures in the notebook. One not yet found is hidden on each visit.
import * as THREE from 'three';
import { part, bake, smooth, clamp, reduced } from './helpers.js';

// each model is about 0.2 across, sitting on the ground at its own origin
export const CURIO_PARTS = {
  // a piece of sea glass: a smooth, frosted green pebble
  seaglass: () => [part(new THREE.DodecahedronGeometry(0.075, 1), 0x9fd3b8, { y: 0.03, sy: 0.45, sx: 1.25, n: 0.06 }), part(new THREE.DodecahedronGeometry(0.04, 1), 0xc4ead6, { x: -0.02, y: 0.05, z: 0.01, sy: 0.4, n: 0.04 })],
  // a spiral shell, pale pink
  shell: () => {
    const P = [];
    for (let i = 0; i < 5; i++) { const r = 0.055 * (1 - i * 0.17), a = i * 1.4; P.push(part(new THREE.SphereGeometry(r, 7, 5), [0xf3d6cc, 0xe8b8ae, 0xf6e2d8][i % 3], { x: Math.cos(a) * 0.03 * (1 - i * 0.2), y: 0.04 + i * 0.022, z: Math.sin(a) * 0.03 * (1 - i * 0.2), n: 0.08 })); }
    P.push(part(new THREE.SphereGeometry(0.04, 7, 5), 0xf9c9c2, { x: 0.05, y: 0.035, z: 0.02, sx: 0.6, n: 0.04 }));
    return P;
  },
  // a gull's feather: grey at the tip, white at the root
  feather: () => [part(new THREE.CylinderGeometry(0.004, 0.006, 0.26, 4), 0xefe9dc, { y: 0.012, rz: Math.PI / 2 }),
    part(new THREE.BoxGeometry(0.16, 0.006, 0.05), 0xf4f2ec, { x: -0.03, y: 0.014, ry: 0.05, n: 0.05 }), part(new THREE.BoxGeometry(0.08, 0.007, 0.045), 0x9aa3a8, { x: 0.075, y: 0.015, ry: 0.05 })],
  // a brass button with four holes
  button: () => [part(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 12), 0xc9a454, { y: 0.007, n: 0.05 }), part(new THREE.TorusGeometry(0.042, 0.007, 4, 14), 0xe0c070, { y: 0.015, rx: Math.PI / 2 }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => part(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 5), 0x5a4a2a, { x: a * 0.013, y: 0.008, z: b * 0.013 }))],
  // a little old key, darkened iron
  key: () => [part(new THREE.TorusGeometry(0.03, 0.009, 4, 12), 0x6b6460, { x: -0.06, y: 0.01, rx: Math.PI / 2 }), part(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), 0x6b6460, { x: 0.025, y: 0.01, rz: Math.PI / 2 }),
    part(new THREE.BoxGeometry(0.012, 0.01, 0.03), 0x6b6460, { x: 0.075, y: 0.01, z: 0.015 }), part(new THREE.BoxGeometry(0.012, 0.01, 0.022), 0x6b6460, { x: 0.055, y: 0.01, z: 0.011 })],
  // a little fish carved from driftwood
  fish: () => {
    const body = new THREE.SphereGeometry(0.05, 8, 5); body.scale(1.7, 0.5, 0.85);
    const tail = new THREE.ConeGeometry(0.035, 0.05, 4); tail.rotateZ(-Math.PI / 2); tail.scale(1, 0.4, 1);
    return [part(body, 0xc9a26b, { y: 0.026, n: 0.12, ns: 18 }), part(tail, 0xb08a5e, { x: -0.1, y: 0.026 }), part(new THREE.SphereGeometry(0.008, 5, 4), 0x3a3330, { x: 0.055, y: 0.034, z: 0.03 })];
  },

  // ----- in the mangroves (#472) -----
  // a crab's empty shell: a pale orange back with little bumps along its front edge
  crabshell: () => [part(new THREE.SphereGeometry(0.075, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xe59a6e, { y: 0.004, sy: 0.42, sz: 0.78, n: 0.1 }),
    ...[-2, -1, 0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.011, 5, 4), 0xf0b48a, { x: i * 0.022, y: 0.012, z: 0.054 - Math.abs(i) * 0.006 })),
    part(new THREE.SphereGeometry(0.012, 5, 4), 0xfbe0c8, { x: -0.022, y: 0.03, z: 0.0, sy: 0.5 }), part(new THREE.SphereGeometry(0.012, 5, 4), 0xfbe0c8, { x: 0.022, y: 0.03, z: 0.0, sy: 0.5 })],
  // a grey heron feather: long and soft, grey with a darker tip
  heronfeather: () => [part(new THREE.CylinderGeometry(0.004, 0.006, 0.32, 4), 0xe9e6dc, { y: 0.012, rz: Math.PI / 2 }),
    part(new THREE.BoxGeometry(0.2, 0.006, 0.055), 0xa9b2b8, { x: -0.03, y: 0.014, ry: 0.04, n: 0.06 }), part(new THREE.BoxGeometry(0.08, 0.007, 0.05), 0x55606a, { x: 0.105, y: 0.015, ry: 0.04 })],
  // a curly snail shell, coiled and striped in toffee and cream
  snail: () => {
    const P = [];
    for (let i = 0; i < 9; i++) { const a = i * 0.75, r = 0.045 * Math.pow(0.86, i), d = 0.042 * Math.pow(0.82, i); P.push(part(new THREE.SphereGeometry(r, 7, 5), [0xc99a5e, 0xf1dfc0, 0x9a6a40][i % 3], { x: Math.cos(a) * d, y: 0.05 + Math.sin(a) * d, z: 0, sz: 0.8, n: 0.06 })); }
    return P;
  },
  // a piece of driftwood: smooth and silver-grey, with a little knot of a branch
  driftwood: () => [part(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 6), 0xcfc6b4, { y: 0.026, rz: Math.PI / 2, ry: 0.2, n: 0.1, ns: 14 }),
    part(new THREE.CylinderGeometry(0.008, 0.014, 0.07, 5), 0xbdb3a0, { x: 0.04, y: 0.05, z: -0.02, rz: -0.6, rx: 0.4 }), part(new THREE.SphereGeometry(0.016, 5, 4), 0xa99f8c, { x: -0.05, y: 0.04, z: 0.02 })],
  // a painted shell bead: sea-green with a lilac band, and a hole for its string
  bead: () => [part(new THREE.TorusGeometry(0.04, 0.026, 6, 12), 0x79bfae, { y: 0.026, rx: Math.PI / 2, n: 0.05 }),
    part(new THREE.TorusGeometry(0.04, 0.027, 4, 12, Math.PI * 2), 0xa48cc4, { y: 0.026, rx: Math.PI / 2, sz: 0.25 }),
    part(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 3), 0xd9c39a, { x: 0.06, y: 0.004, rz: Math.PI / 2, ry: 0.5 })],
  // a tiny wooden boat with a cream sail
  boat: () => {
    const hull = new THREE.CylinderGeometry(0.05, 0.03, 0.18, 6, 1, false, 0, Math.PI); hull.rotateZ(Math.PI / 2); hull.rotateX(-Math.PI / 2);
    const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.04, 0, 0, 0.17, 0, 0.07, 0.04, 0], 3)); sail.computeVertexNormals();
    return [part(hull, 0xa9784e, { y: 0.05, n: 0.08 }), part(new THREE.BoxGeometry(0.17, 0.008, 0.09), 0xc4955f, { y: 0.049 }),
      part(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 4), 0x6b4a32, { y: 0.12 }), part(sail, 0xf4ecd8, { y: 0.03, x: 0.005 }), part(sail.clone(), 0xf4ecd8, { y: 0.03, x: -0.005, ry: Math.PI })];
  },

  // ----- on the hill (#472) -----
  // a worn horseshoe, lying flat
  horseshoe: () => [part(new THREE.TorusGeometry(0.06, 0.014, 4, 14, Math.PI * 1.35), 0x7d7670, { y: 0.012, rx: Math.PI / 2, rz: -Math.PI * 0.175 - Math.PI / 2, n: 0.08 }),
    ...[0.5, 1.1, 1.9, 2.5].map((a) => part(new THREE.BoxGeometry(0.008, 0.01, 0.008), 0x3e3a37, { x: Math.cos(a + 0.3) * 0.06, y: 0.025, z: Math.sin(a + 0.3) * 0.06 }))],
  // a little wooden cog with eight teeth (one of them missing)
  cog: () => {
    const P = [part(new THREE.CylinderGeometry(0.06, 0.06, 0.028, 12), 0xb88a5a, { y: 0.014, n: 0.08 }), part(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6), 0x5a3f2a, { y: 0.015 })];
    for (let i = 0; i < 8; i++) { if (i === 5) continue; const a = i * Math.PI / 4; P.push(part(new THREE.BoxGeometry(0.028, 0.028, 0.024), 0xa67a4c, { x: Math.cos(a) * 0.07, y: 0.014, z: Math.sin(a) * 0.07, ry: -a })); }
    return P;
  },
  // a tuft of sheep's wool, soft and creamy
  wool: () => [[0, 0.03, 0, 0.045], [0.04, 0.025, 0.02, 0.035], [-0.035, 0.024, 0.02, 0.034], [0.01, 0.028, -0.035, 0.032], [0.02, 0.055, 0.0, 0.028]]
    .map(([x, y, z, r], i) => part(new THREE.IcosahedronGeometry(r, 1), [0xf3ecdc, 0xe9e0cc, 0xfaf4e8][i % 3], { x, y, z, n: 0.05 })),
  // a lost clothes peg: two little wooden legs and a wire spring
  peg: () => [part(new THREE.BoxGeometry(0.17, 0.018, 0.022), 0xd9b98a, { y: 0.01, z: -0.012, ry: 0.04, n: 0.06 }), part(new THREE.BoxGeometry(0.17, 0.018, 0.022), 0xcfae7e, { y: 0.01, z: 0.012, ry: -0.04, n: 0.06 }),
    part(new THREE.TorusGeometry(0.016, 0.004, 4, 10), 0xb7bcc0, { x: 0.01, y: 0.022, rz: Math.PI / 2 })],
  // a shiny acorn with its little cap and stalk
  acorn: () => [part(new THREE.SphereGeometry(0.04, 9, 7), 0xb5733a, { x: 0.01, y: 0.04, sx: 1.25, rz: -0.2, n: 0.04 }),
    part(new THREE.SphereGeometry(0.036, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x7a5a36, { x: -0.035, y: 0.045, rz: Math.PI / 2 + 0.2, n: 0.18, ns: 30 }),
    part(new THREE.CylinderGeometry(0.004, 0.005, 0.03, 4), 0x5a4028, { x: -0.07, y: 0.05, rz: Math.PI / 2 })],
  // a child's marble: blue glass with a white swirl
  marble: () => [part(new THREE.IcosahedronGeometry(0.04, 2), 0x6fa8d6, { y: 0.04, n: 0.03 }), part(new THREE.TorusGeometry(0.026, 0.008, 4, 12, Math.PI * 1.4), 0xf4f6f8, { y: 0.045, rx: 0.6, ry: 0.4 }),
    part(new THREE.SphereGeometry(0.01, 5, 4), 0xe8f4ff, { x: -0.015, y: 0.065, z: 0.02 })]
};

// (#472) a place's hiding spot, shared by the mangroves and the hill (the quay has its own, built first): one curio not
// yet found sits at one of the place's spots each visit; tapped, it hops up into your hands and is gone into the notebook.
// `scale` is how big the place is drawn against a person (the mangroves are drawn bigger).
export function createCurioSpot({ parent, groundAt, spots, mat, scale = 1 }) {
  const g = new THREE.Group(); g.visible = false; parent.add(g);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.3 * scale, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.roam = 'curio:0'; hit.position.y = 0.1 * scale; g.add(hit);
  let now = null, mesh = null, hop = -1; const from = new THREE.Vector3(), to = new THREE.Vector3();
  function set(finds, found) {
    if (mesh) { g.remove(mesh); mesh.geometry.dispose(); mesh = null; }
    const pick = pickCurio(finds, found, spots); now = pick && pick.curio; hop = -1;
    g.visible = !!pick; g.scale.setScalar(1);
    if (!pick) return;
    const [x, z] = pick.spot; g.position.set(x, groundAt(x, z), z); g.rotation.y = Math.random() * Math.PI * 2;
    mesh = bake(CURIO_PARTS[pick.curio.id](), g, { mat, cast: false }); mesh.scale.setScalar(1.15 * scale);
  }
  // `hands`: where your hands are (your walker's, or just below your eyes)
  function take(hands) {
    if (!now || hop >= 0) return null;
    const c = now; now = null; hop = 0; from.copy(g.position);
    to.copy(hands).add(new THREE.Vector3(from.x - hands.x, 0, from.z - hands.z).setLength(0.35 * scale));
    return c;
  }
  function update(dt) {
    if (hop < 0) return;
    hop = Math.min(1, hop + dt / (reduced ? 2 : 1.1)); const k = smooth(hop);
    g.position.lerpVectors(from, to, k); g.position.y += Math.sin(k * Math.PI) * 0.6 * scale;
    g.scale.setScalar(Math.max(0.001, 1 - smooth(clamp((hop - 0.6) / 0.4, 0, 1))));
    if (hop >= 1) { hop = -1; g.visible = false; }
  }
  return { g, hit, set, take, update, get now() { return now; }, spots };
}

// the models for the notebook's pictures (drawn with the other pictures when the page loads)
export function curioIconModels() {
  const out = {};
  Object.keys(CURIO_PARTS).forEach((id) => {
    out['curio_' + id] = { view: [0.2, 0.9, 0.8], light: 'day', build(g) {
      CURIO_PARTS[id]().forEach((geo) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.scale.setScalar(6); g.add(m); });
    } };
  });
  return out;
}

// Which curio to hide this visit, and where: one the visitor hasn't found yet, in one of the place's hiding spots
// (picked afresh each visit). Nothing is hidden once they've all been found.
export function pickCurio(list = [], found = [], spots = []) {
  const left = list.filter((c) => !found.includes(c.id));
  if (!left.length || !spots.length) return null;
  return { curio: left[Math.floor(Math.random() * left.length)], spot: spots[Math.floor(Math.random() * spots.length)] };
}
