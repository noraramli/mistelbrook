// The Harbour as it stands in town (agreed sketch, November 2026): a long stone quay,
// a wooden pier out to a striped lighthouse, the fish market, the Netmender's net loft,
// a boathouse, a cottage, boats, and its three little surprises (the cheeky gull,
// the crab and the pot, the harbour cat). It is hidden in the mist until it opens.
import * as THREE from 'three';
import { part, bake, glow, mulberry32, lerp, smooth, ease, reduced, points, dotTex } from '../../core/helpers.js';
import { makeNetmender, makeVillager } from '../../core/characters.js';

const STONE = 0xb9b2a2, WOOD = 0x8c6b4b, DARKWOOD = 0x5e4634, PLANK = 0xa07c58, ROPE = 0xc9b48a, CREAM = 0xefe7d8;
const GREENS = [0x8fbb6c, 0x84b363, 0x9cc477, 0x7fae5e, 0x95c06f];
const LAND = 0.55;      // the town's grass sits at 0.6; this plot's own ground is 0.05 above its origin
const DEEP = -3.55;     // walls and posts reach down to the sea floor, so nothing floats
// A rounded slab whose flat top sits at `top`, like the town's own, but whose outline starts on its first point.
// (Started at the centre point instead, a thin fan of ground reached out from the quay into the water.)
function slabGeo(pts, top, depth, bevel = 0.35) {
  const shape = new THREE.Shape(); shape.moveTo(pts[0].x, pts[0].y); shape.splineThru([...pts.slice(1), pts[0]]);
  const thick = bevel * 0.7;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: thick, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, top - depth - (bevel > 0 ? thick : 0), 0); return geo;
}
// the height of the town's water at a spot (the same waves the town draws)
const wave = (x, z, t) => Math.sin(x * 0.35 + t * 0.9) * 0.09 + Math.sin(z * 0.45 + t * 1.2) * 0.07;

// at: the plot's centre on the map; ground(x, z): the Shore's ground height, so the footbridge
// lands exactly on its sand. Returns the pieces the town needs.
export function createHarbourPlot({ at, ground, sandTop = 0.32 }) {
  const root = new THREE.Group(); root.position.set(at.x, LAND, at.z);       // land, quay and pier
  const sea = new THREE.Group(); sea.position.set(at.x, 0, at.z);            // things that float
  const P = [], G = [];                                                       // painted parts, glowing parts
  const lights = [], lamps = [];

  // ---------- ground ----------
  const V = (pts) => pts.map(([x, z]) => new THREE.Vector2(x, -z));
  // the front edges stay tucked behind the quay wall: a smooth curve through too few points bulged out past it
  const landPts = V([[-9.5, -2.0], [-6, -1.95], [-3, -1.95], [3, -1.95], [6, -1.95], [9.5, -2.0], [9.9, -5.2], [9.4, -9.0], [0, -9.4], [-9.4, -9.0], [-9.9, -5.2]]);
  const sandPts = V([[-10.3, -1.95], [-6, -1.9], [0, -1.9], [6, -1.9], [10.3, -1.95], [10.8, -5.2], [10.2, -9.8], [0, -10.3], [-10.2, -9.8], [-10.8, -5.2]]);
  P.push(part(slabGeo(sandPts, -0.25, 3.3, 0.35), 0xe4d0a4, { n: 0.08, ns: 1.1 }));
  P.push(part(slabGeo(landPts, 0.05, 0.6, 0.3), (x, y, z) => y > 0 ? GREENS[Math.floor(((Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.1 - x * 0.4)) * 0.25 + 0.5) * GREENS.length) % GREENS.length] : 0xd8c39a, { n: 0.12, ns: 1.2 }));
  const rr = mulberry32(17);
  for (let i = 0; i < 320; i++) {
    const x = -9 + rr() * 18, z = -8.8 + rr() * 6.6;
    if (Math.abs(x - 5.4) < 1.6 && z < -1.9 && z > -4.6) continue;            // not under the net loft
    if (Math.abs(x + 2.6) < 1.7 && z < -2.0 && z > -4.0) continue;            // nor the market
    if (Math.abs(x + 7.0) < 1.6 && z < -2.1 && z > -4.3) continue;            // nor the boathouse
    if (Math.abs(x - 1.6) < 1.2 && z < -4.8 && z > -6.4) continue;            // nor the cottage
    if (Math.abs(x - 1.45) < 0.35 && z < -1.7 && z > -4.8) continue;          // nor the path
    P.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55][i % 3], { x, y: 0.13, z }));
    if (i % 7 === 0) P.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i % 4], { x: x + 0.1, y: 0.17, z }));
  }

  // ---------- quay, pier and lighthouse base ----------
  // the quay's top sits a hair above the green, and the pier's planks a hair above the quay, so no two surfaces share a height (shared heights flicker)
  for (let i = 0; i < 12; i++) P.push(part(new THREE.BoxGeometry(1.6, 3.6, 1.2), STONE, { x: -8.8 + i * 1.6, y: 0.065 - 1.8, z: -1.15, n: 0.14 }));
  for (let i = 0; i < 15; i++) {
    P.push(part(new THREE.BoxGeometry(1.2, 0.07, 0.48), PLANK, { x: 0.6, y: 0.045, z: -0.4 + i * 0.5, n: 0.12 }));
    if (i % 2 === 0) [-0.55, 0.55].forEach((dx) => P.push(part(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 5), DARKWOOD, { x: 0.6 + dx, y: -1.8, z: -0.4 + i * 0.5 })));
  }
  P.push(part(new THREE.CylinderGeometry(1.0, 1.15, 3.6, 10), STONE, { x: 0.6, y: 0.05 - 1.8, z: 7.7, n: 0.14 }));

  // ---------- the footbridge to the Shore ----------
  // From the east end of the quay, straight towards the Shore, landing a little way onto its sand.
  const toLocal = (x, y, z) => new THREE.Vector3(x - at.x, y - LAND, z - at.z);
  const bridgeCurve = (() => {
    const A = new THREE.Vector3(at.x + 9.0, 0, at.z - 0.9), shore = new THREE.Vector3(-2.6, 0, -1),   // lands on open sand, clear of the Shore's cottage and fence
      dir = shore.clone().sub(A).normalize();
    const B = A.clone();
    for (let i = 0; i < 400 && ground(B.x, B.z) < sandTop - 0.01; i++) B.addScaledVector(dir, 0.1);
    B.addScaledVector(dir, 0.45);
    const a = toLocal(A.x, LAND + 0.05, A.z), b = toLocal(B.x, sandTop, B.z), mid = a.clone().lerp(b, 0.5); mid.y += 0.45;
    return new THREE.QuadraticBezierCurve3(a, mid, b);
  })();
  {
    const len = bridgeCurve.getLength(), n = Math.round(len / 0.32), side = new THREE.Vector3(), tan = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = bridgeCurve.getPointAt(t); bridgeCurve.getTangentAt(t, tan); const ry = Math.atan2(tan.x, tan.z);
      const pm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.asin(tan.y), ry, 0, 'YXZ')).setPosition(p);
      P.push(part(new THREE.BoxGeometry(1.0, 0.06, 0.26), [PLANK, 0xa98762, 0x9f7e5a][i % 3], { m: pm, n: 0.1 }));
      side.crossVectors(up, tan).normalize();
      if (i % 3 === 0) [-1, 1].forEach((sd) => {
        const q = p.clone().addScaledVector(side, sd * 0.48);
        P.push(part(new THREE.CylinderGeometry(0.035, 0.04, 0.6, 5), DARKWOOD, { x: q.x, y: q.y + 0.3, z: q.z }));
        if (i > 0 && i < n) P.push(part(new THREE.CylinderGeometry(0.06, 0.07, q.y - DEEP, 5), DARKWOOD, { x: q.x, y: (q.y + DEEP) / 2, z: q.z }));
      });
    }
    [-1, 1].forEach((sd) => {
      const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, p = bridgeCurve.getPointAt(t); bridgeCurve.getTangentAt(t, tan); side.crossVectors(up, tan).normalize(); pts.push(p.addScaledVector(side, sd * 0.48).add(new THREE.Vector3(0, 0.52, 0))); }
      P.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 4), ROPE, { n: 0.05 }));
    });
    // lanterns at each end and in the middle
    [0.03, 0.5, 0.97].forEach((t) => {
      const p = bridgeCurve.getPointAt(t); bridgeCurve.getTangentAt(t, tan); side.crossVectors(up, tan).normalize(); const q = p.addScaledVector(side, 0.48);
      P.push(part(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 5), 0x4c5a55, { x: q.x, y: q.y + 0.52, z: q.z }));
      G.push(part(new THREE.BoxGeometry(0.11, 0.13, 0.11), 0xffd27a, { x: q.x, y: q.y + 1.1, z: q.z, n: 0 }));
      if (t === 0.5) { const l = new THREE.PointLight(0xffc56b, 0, 4.5, 2); l.position.set(q.x, q.y + 1.0, q.z); root.add(l); lamps.push(l); }
    });
  }

  // ---------- small things ----------
  const crate = (x, y, z, ry = 0, fish = true, m) => {
    P.push(part(new THREE.BoxGeometry(0.34, 0.2, 0.26), PLANK, { x, y: y + 0.1, z, ry, m, n: 0.14 }));
    if (fish) for (let i = 0; i < 3; i++) P.push(part(new THREE.ConeGeometry(0.04, 0.22, 5), 0x9fb8c4, { x: x - 0.09 + i * 0.09, y: y + 0.22, z, rz: Math.PI / 2, ry, m }));
  };
  const barrel = (x, z) => { P.push(part(new THREE.CylinderGeometry(0.17, 0.15, 0.4, 9), 0x9a7650, { x, y: 0.25, z, n: 0.12 })); P.push(part(new THREE.TorusGeometry(0.17, 0.015, 3, 10), 0x4c5a55, { x, y: 0.33, z, rx: Math.PI / 2 })); };
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffc56b, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pools = [];
  const pool = (x, z, r = 1.6) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), poolMat); m.position.set(x, 0.075, z); m.renderOrder = 2; root.add(m); pools.push(m); };
  const lampPost = (x, z, lit = true) => {
    P.push(part(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 0x4c5a55, { x, y: 0.65, z }), part(new THREE.ConeGeometry(0.13, 0.12, 6), 0x4c5a55, { x, y: 1.37, z }));
    G.push(part(new THREE.BoxGeometry(0.12, 0.14, 0.12), 0xffd27a, { x, y: 1.25, z, n: 0 }));
    if (lit === true) { const l = new THREE.PointLight(0xffc56b, 0, 4.5, 2); l.position.set(x, 1.15, z); root.add(l); lamps.push(l); }
    pool(x, z);
  };
  [[-1.6, -1.0, 0], [-1.25, -1.0, 1], [-1.42, -0.9, 2]].forEach(([x, z, k]) => crate(x, k === 2 ? 0.25 : 0.05, z, 0.1 * k, k !== 2));
  barrel(2.4, -1.0); barrel(2.8, -1.25); barrel(-5.6, -1.0);
  crate(6.4, 0.05, -1.0, 0.3, false); crate(6.8, 0.05, -1.2, -0.2, true);
  [-0.4, 1.6, -4.6, 4.2].forEach((x) => lampPost(x, -1.0)); lampPost(0.0, 3.2, false);
  // lamps on the green, lit by their pools of light alone (kinder to phones than more lights)
  [[2.0, -4.4], [-4.2, -5.6], [7.4, -4.8], [-7.9, -5.2]].forEach(([x, z]) => lampPost(x, z, 'pool'));

  // ---------- the fish market (a gull's crate sits at the front of its stall) ----------
  const MK = new THREE.Matrix4().makeRotationY(0).scale(new THREE.Vector3(1.3, 1.3, 1.3)).setPosition(-2.6, 0.05, -3.0);
  {
    const m = MK;
    P.push(part(new THREE.BoxGeometry(2.0, 0.08, 1.2), STONE, { y: 0.04, m }));
    [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]].forEach(([dx, dz]) => P.push(part(new THREE.BoxGeometry(0.08, 1.0, 0.08), WOOD, { x: dx, y: 0.55, z: dz, m })));
    const tri = new THREE.Shape(); tri.moveTo(-0.85, 0); tri.lineTo(0.85, 0); tri.lineTo(0, 0.55); tri.lineTo(-0.85, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 2.2, bevelEnabled: false }); rg.translate(0, 0, -1.1); rg.rotateY(Math.PI / 2);
    P.push(part(rg, (cx) => (Math.floor((cx + 8) * 2.4) % 2 ? 0xe8a7b4 : 0xf6efe2), { y: 1.05, m, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(1.7, 0.08, 0.5), PLANK, { y: 0.5, z: 0.2, m }));
    [-0.75, 0.75].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.06, 0.42, 0.06), WOOD, { x: dx, y: 0.29, z: 0.2, m })));
    crate(-0.5, 0.54, 0.2, 0, true, m); crate(0.48, 0.54, 0.2, 0, true, m);
    crate(0.0, 0.54, 0.2, 0, false, m);       // the gull's crate: its fish are separate meshes below
    crate(-0.6, 0.08, -0.25, 0.2, false, m); crate(-0.55, 0.28, -0.25, 0.1, false, m);
    G.push(part(new THREE.SphereGeometry(0.07, 6, 5), 0xffc870, { y: 0.92, m, n: 0 }));
    const l = new THREE.PointLight(0xffc56b, 0, 4.5, 2); l.position.copy(new THREE.Vector3(0, 0.85, 0.3).applyMatrix4(m)); root.add(l); lamps.push(l);
  }
  const fishMat = new THREE.MeshLambertMaterial({ color: 0x9fb8c4, flatShading: true });
  const mkFish = () => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 5).rotateZ(Math.PI / 2), fishMat); return f; };
  const gullCrate = new THREE.Vector3(0.0, 0.76, 0.2).applyMatrix4(MK);
  const crateFish = [-0.09, 0, 0.09].map((dx) => { const f = mkFish(); f.position.set(gullCrate.x + dx * 1.3, gullCrate.y + 0.03, gullCrate.z); root.add(f); return f; });

  // ---------- the net loft, with nets drying beside it ----------
  {
    const m = new THREE.Matrix4().makeRotationY(-0.15).scale(new THREE.Vector3(1.3, 1.3, 1.3)).setPosition(5.4, 0.05, -3.2);
    P.push(part(new THREE.BoxGeometry(1.5, 0.14, 1.3), 0x9a8a7a, { y: 0.07, m }));
    P.push(part(new THREE.BoxGeometry(1.4, 1.7, 1.2), CREAM, { y: 0.92, m, n: 0.06 }));
    [-0.68, 0.68].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.07, 1.7, 0.07), 0x7a6048, { x: dx, y: 0.92, z: 0.61, m })));
    P.push(part(new THREE.BoxGeometry(1.42, 0.07, 0.07), 0x7a6048, { y: 0.95, z: 0.61, m }));
    P.push(part(new THREE.BoxGeometry(0.34, 0.6, 0.04), DARKWOOD, { y: 0.32, z: 0.62, m }));
    P.push(part(new THREE.BoxGeometry(0.38, 0.42, 0.04), 0x6b5240, { y: 1.35, z: 0.62, m }));
    P.push(part(new THREE.BoxGeometry(0.08, 0.08, 0.5), 0x7a6048, { y: 1.82, z: 0.75, m }));
    const tri = new THREE.Shape(); tri.moveTo(-0.9, 0); tri.lineTo(0.9, 0); tri.lineTo(0, 0.85); tri.lineTo(-0.9, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.5, bevelEnabled: false }); rg.translate(0, 0, -0.75);
    P.push(part(rg, 0x9d8ab8, { y: 1.77, m, n: 0.14, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.2, 0.5, 0.2), 0x9a8a7a, { x: -0.4, y: 2.25, z: -0.25, m }));
    [[1.05, 0.25], [1.05, -0.55]].forEach(([dx, dz]) => P.push(part(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 5), WOOD, { x: dx, y: 0.65, z: dz, m })));
    P.push(part(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 4), ROPE, { x: 1.05, y: 1.25, z: -0.15, rx: Math.PI / 2, m }));
    for (let i = 0; i < 4; i++) P.push(part(new THREE.SphereGeometry(0.045, 5, 4), i % 2 ? 0xe08a5a : 0xf0d27a, { x: 1.05, y: 0.62, z: -0.48 + i * 0.22, m }));
    [-0.38, 0.38].forEach((dz) => G.push(part(new THREE.BoxGeometry(0.04, 0.24, 0.22), 0xffe2a8, { x: -0.71, y: 1.0, z: dz, m, n: 0 })));
    G.push(part(new THREE.BoxGeometry(0.22, 0.22, 0.04), 0xffe2a8, { x: 0.4, y: 0.6, z: 0.625, m, n: 0 }));   // ground floor, clear of the beam
    G.push(part(new THREE.SphereGeometry(0.06, 6, 5), 0xffc870, { x: -0.3, y: 0.72, z: 0.7, m, n: 0 }));
    { const l = new THREE.PointLight(0xffc56b, 0, 4, 2); l.position.copy(new THREE.Vector3(-0.3, 0.7, 0.9).applyMatrix4(m)); root.add(l); lamps.push(l); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.62, 8, 6), new THREE.MeshLambertMaterial({ color: ROPE, wireframe: true }));
    net.position.set(1.05, 0.93, -0.15); net.rotation.y = Math.PI / 2; net.applyMatrix4(m); root.add(net);
  }

  // ---------- the boathouse ----------
  {
    const m = new THREE.Matrix4().makeRotationY(0.1).scale(new THREE.Vector3(1.1, 1.1, 1.1)).setPosition(-7.0, 0.05, -3.2);
    P.push(part(new THREE.BoxGeometry(2.2, 1.3, 1.6), 0xd9cdb5, { y: 0.65, m, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(0.9, 0.95, 0.05), DARKWOOD, { y: 0.48, z: 0.81, m }));
    P.push(part(new THREE.BoxGeometry(0.04, 0.95, 0.06), 0x7a6048, { y: 0.48, z: 0.84, m }));
    const tri = new THREE.Shape(); tri.moveTo(-1.3, 0); tri.lineTo(1.3, 0); tri.lineTo(0, 0.75); tri.lineTo(-1.3, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.8, bevelEnabled: false }); rg.translate(0, 0, -0.9);
    P.push(part(rg, 0x7fb3ad, { y: 1.3, m, n: 0.12, ns: 3 }));
    // two oars leaning on the wall, kept below the eaves so they never poke through the roof
    [[1.3, 0.15], [1.45, 0.08]].forEach(([x, r]) => P.push(part(new THREE.BoxGeometry(0.06, 1.2, 0.14), PLANK, { x, y: 0.6, z: 0.4, rz: r, m })));
    G.push(part(new THREE.BoxGeometry(0.04, 0.26, 0.3), 0xffe2a8, { x: -1.11, y: 0.85, m, n: 0 }));
  }

  // ---------- a cottage, like the Shore's ----------
  {
    const m = new THREE.Matrix4().makeRotationY(0.1).setPosition(1.6, 0.05, -5.6);
    P.push(part(new THREE.BoxGeometry(1.7, 1.1, 1.25), CREAM, { y: 0.55, m, n: 0.06 }));
    P.push(part(new THREE.BoxGeometry(1.76, 0.14, 1.31), 0x9a8a7a, { y: 0.07, m }));
    [-0.84, -0.3, 0.3, 0.84].forEach((dx) => P.push(part(new THREE.BoxGeometry(0.06, 1.1, 0.06), 0x7a6048, { x: dx, y: 0.55, z: 0.63, m })));
    P.push(part(new THREE.BoxGeometry(0.3, 0.55, 0.04), DARKWOOD, { y: 0.3, z: 0.64, m }));
    const tri = new THREE.Shape(); tri.moveTo(-1.05, 0); tri.lineTo(1.05, 0); tri.lineTo(0, 0.88); tri.lineTo(-1.05, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.55, bevelEnabled: false }); rg.translate(0, 0, -0.775);
    P.push(part(rg, 0xe8a7b4, { y: 1.1, m, n: 0.14, ns: 3 }));
    P.push(part(new THREE.BoxGeometry(0.22, 0.65, 0.22), 0x9a8a7a, { x: 0.5, y: 1.55, z: -0.3, m }));
    [-0.6, 0.6].forEach((dx) => G.push(part(new THREE.BoxGeometry(0.24, 0.22, 0.04), 0xffe2a8, { x: dx, y: 0.7, z: 0.645, m, n: 0 })));
  }

  // ---------- the lighthouse ----------
  {
    const x = 0.6, z = 7.7, y = 0.05;
    P.push(part(new THREE.CylinderGeometry(0.75, 0.85, 0.3, 10), STONE, { x, y: y + 0.15, z, n: 0.12 }));
    for (let i = 0; i < 5; i++) P.push(part(new THREE.CylinderGeometry(0.46 - i * 0.04, 0.5 - i * 0.04, 0.5, 10), i % 2 ? 0xe8a7b4 : 0xf4eedf, { x, y: y + 0.55 + i * 0.5, z, n: 0.06 }));
    P.push(part(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), 0x4c5a55, { x, y: y + 2.84, z }));
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; P.push(part(new THREE.BoxGeometry(0.04, 0.42, 0.04), 0x4c5a55, { x: x + Math.cos(a) * 0.3, y: y + 3.09, z: z + Math.sin(a) * 0.3 })); }
    P.push(part(new THREE.ConeGeometry(0.42, 0.42, 10), 0x9d8ab8, { x, y: y + 3.5, z }));
    G.push(part(new THREE.SphereGeometry(0.2, 10, 8), 0xffe2a8, { x, y: y + 3.08, z, n: 0 }));
    const l = new THREE.PointLight(0xffd890, 0, 12, 2); l.position.set(x, y + 3.08, z); root.add(l); lights.push(l);
  }
  // the lighthouse's beam, which sweeps round when the lighthouse is tapped
  const LAMP = new THREE.Vector3(0.6, 3.13, 7.7);
  const beam = new THREE.Group(); beam.position.copy(LAMP); root.add(beam); beam.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beamGeo = new THREE.ConeGeometry(0.85, 6.5, 14, 6, true); beamGeo.translate(0, -3.25, 0);
  { const bp = beamGeo.attributes.position, bc = new Float32Array(bp.count * 3); for (let i = 0; i < bp.count; i++) { const k = Math.pow(1 + bp.getY(i) / 6.5, 1.6); bc[i * 3] = bc[i * 3 + 1] = bc[i * 3 + 2] = k; } beamGeo.setAttribute('color', new THREE.BufferAttribute(bc, 3)); }
  [0, Math.PI].forEach((a) => { const c = new THREE.Mesh(beamGeo, beamMat); c.rotation.set(0, a, 0); c.rotateX(Math.PI / 2 - 0.06); beam.add(c); });

  // ---------- the crab pot ----------
  const POT = new THREE.Vector3(4.9, 0.05, -0.9);   // clear of the Netmender, so tapping one never taps the other
  P.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.26, 8, 1, true), 0x8c6b4b, { x: POT.x, y: 0.18, z: POT.z, n: 0.2, ns: 9 }));
  P.push(part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 8), 0x7a5d42, { x: POT.x, y: 0.05, z: POT.z }));
  P.push(part(new THREE.TorusGeometry(0.2, 0.02, 3, 10), 0x7a5d42, { x: POT.x, y: 0.31, z: POT.z, rx: Math.PI / 2 }));

  // blossom trees and a stepping-stone path, so the green behind the quay is never empty
  [[-4.8, -6.6, 0], [-3.4, -7.8, 1], [-8.2, -6.8, 2], [4.0, -7.4, 0], [6.9, -6.4, 1], [8.4, -7.9, 2], [-1.2, -8.2, 1], [-5.6, -4.9, 2]].forEach(([x, z, k], i) => {
    const h = 0.55 + (i % 3) * 0.12, c = [[0xe8a7b4, 0xf0c2c0], [0xb7a3d6, 0xd2c4ea], [0x9cc479, 0xb6d68f]][k];
    P.push(part(new THREE.CylinderGeometry(0.06, 0.09, h, 5), 0x6e5745, { x, y: 0.05 + h / 2, z }));
    P.push(part(new THREE.IcosahedronGeometry(0.5, 0), c[0], { x, y: 0.05 + h + 0.3, z, n: 0.12 }));
    P.push(part(new THREE.IcosahedronGeometry(0.34, 0), c[1], { x: x + 0.28, y: 0.05 + h + 0.12, z: z + 0.1, n: 0.12 }));
  });
  for (let i = 0; i < 7; i++) P.push(part(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 7), 0xcfc6b2, { x: 1.45 + Math.sin(i * 0.9) * 0.15, y: 0.07, z: -1.9 - i * 0.42, n: 0.1 }));

  // big grey rocks along the sandy coast, like the Shore's (the quay's front stays clear for the boats and the footbridge)
  {
    const rk = mulberry32(41), Rk = (a, b) => a + rk() * (b - a);
    const rock = (x, z, s) => P.push(part(new THREE.DodecahedronGeometry(s, 0), [0x9aa39a, 0xa9b0a4, 0x8f978f][Math.floor(rk() * 3)], { x, y: -0.32 + s * 0.35, z, rx: Rk(0, 3), ry: Rk(0, 3), n: 0.15 }));
    // a light scattering, like the Shore's: a few on each side and along the back, in ones and twos
    [[-3.6, 0.45], [-4.1, 0.25], [-6.4, 0.38], [-8.6, 0.3]].forEach(([z, s]) => rock(-10.95 - Rk(0, 0.3), z, s));
    [[-3.3, 0.4], [-5.9, 0.3], [-6.3, 0.22], [-8.4, 0.42]].forEach(([z, s]) => rock(10.95 + Rk(0, 0.3), z, s));
    [[-7.2, 0.45], [-3.0, 0.3], [-2.5, 0.22], [2.4, 0.4], [6.6, 0.32]].forEach(([x, s]) => rock(x, -10.3 - Rk(0, 0.3), s));
    rock(-10.5, -0.6, 0.32);   // one stone by the quay's far corner
  }

  // ---------- the green behind the quay: gardens, washing, a duck pond ----------
  // a vegetable patch (its gardener is added with the life below)
  const PATCH = new THREE.Vector3(-2.9, 0.05, -5.3);
  P.push(part(new THREE.BoxGeometry(1.3, 0.06, 0.85), 0x8a6446, { x: PATCH.x, y: 0.08, z: PATCH.z, n: 0.2, ns: 6 }));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
    const x = PATCH.x - 0.5 + c * 0.25, z = PATCH.z - 0.27 + r * 0.27;
    if (r === 1) P.push(part(new THREE.ConeGeometry(0.035, 0.14, 4), 0x7fae5e, { x, y: 0.18, z }), part(new THREE.SphereGeometry(0.035, 4, 3), 0xe08a5a, { x, y: 0.12, z: z + 0.04 }));
    else P.push(part(new THREE.IcosahedronGeometry(0.075, 0), r ? 0x9cc479 : 0x84b363, { x, y: 0.15, z, n: 0.12 }));
  }
  // a washing line between two posts, beside the cottage
  const LINE = [new THREE.Vector3(-2.2, 0, -6.55), new THREE.Vector3(-0.2, 0, -6.75)];
  LINE.forEach((p) => P.push(part(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5), WOOD, { x: p.x, y: 0.5, z: p.z })));
  { const mid = LINE[0].clone().lerp(LINE[1], 0.5), len = LINE[0].distanceTo(LINE[1]);
    P.push(part(new THREE.CylinderGeometry(0.008, 0.008, len, 3), ROPE, { x: mid.x, y: 0.93, z: mid.z, rz: Math.PI / 2, ry: -Math.atan2(LINE[1].z - LINE[0].z, LINE[1].x - LINE[0].x) })); }
  // a rack of fish drying in the sea air
  const RACK = new THREE.Vector3(2.25, 0.05, -7.55);
  [-0.65, 0.65].forEach((dx) => [-0.12, 0.12].forEach((dz) => P.push(part(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 4), DARKWOOD, { x: RACK.x + dx, y: 0.5, z: RACK.z + dz, rx: dz * 1.6 }))));
  P.push(part(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 4), WOOD, { x: RACK.x, y: 0.92, z: RACK.z, rz: Math.PI / 2 }));
  for (let i = 0; i < 7; i++) P.push(part(new THREE.ConeGeometry(0.045, 0.24, 5), [0xb9c4c4, 0xd0b48a][i % 2], { x: RACK.x - 0.5 + i * 0.165, y: 0.76, z: RACK.z, rz: Math.PI, n: 0.08 }));
  // a little duck pond, ringed with stones
  const POND = new THREE.Vector3(-6.55, 0.05, -7.55);
  P.push(part(new THREE.CylinderGeometry(0.8, 0.8, 0.02, 16), 0x7fbfc0, { x: POND.x, y: 0.065, z: POND.z, n: 0.04 }));
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; P.push(part(new THREE.DodecahedronGeometry(0.09 + (i % 3) * 0.02, 0), 0xb9b2a2, { x: POND.x + Math.cos(a) * 0.86, y: 0.08, z: POND.z + Math.sin(a) * 0.86, ry: a, n: 0.1 })); }
  [[0.5, 0.55], [-0.62, 0.35]].forEach(([dx, dz]) => [0, 0.08, -0.07].forEach((o, j) => P.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.32 + j * 0.06, 3), 0x6e9e55, { x: POND.x + dx + o, y: 0.2 + j * 0.03, z: POND.z + dz + o * 0.5 }))));
  bake(P, root);
  bake(G, root, { mat: glow(0xffd890, 2.2), cast: false, receive: false });

  // ---------- life ----------
  // the Netmender waits on the quay
  const keeper = makeNetmender(1);
  keeper.g.position.set(3.2, 0.05, -1.25); keeper.g.rotation.y = 0.35; root.add(keeper.g);

  // the stallholder (who waves a cloth at the gull)
  const stall = makeVillager(0x9cc4b8, 0x5a3c2e, { scarf: 0xe8a7b4 });
  const STALL = new THREE.Vector3(0.1, 0.05, -0.55).applyMatrix4(MK); STALL.y = 0.05;
  stall.position.copy(STALL); root.add(stall);
  const cloth = new THREE.Group(); cloth.position.set(0.22, 0.55, 0.05); stall.add(cloth);
  bake([part(new THREE.BoxGeometry(0.03, 0.03, 0.03), 0x5e4634, {}), part(new THREE.BoxGeometry(0.22, 0.16, 0.02), 0xe8a7b4, { x: 0.1, y: 0.08 })], cloth);
  cloth.visible = false;

  // fireflies over the Harbour's green at night
  const fire = points(30, 0xffe39a, 4, { add: true, atten: false }); root.add(fire.p);
  const fr = mulberry32(23), fireSeed = Array.from({ length: 30 }, () => [-8.5 + fr() * 17, 0.5 + fr() * 1.6, -8.5 + fr() * 6.4, fr() * 6]);
  // a villager who crosses the footbridge to the Shore and back
  const crosser = makeVillager(0xe8a7b4, 0x6b4a3a, { basket: true }); root.add(crosser);
  // a villager strolling the pier and back
  const walker = makeVillager(0x7f6c9e, 0x2e2420, { hat: true }); root.add(walker);

  // the Netmender's glowing sparks, like the Tidewarden's: they show only while the Harbour is chosen
  const sparks = points(24, 0xffe3a0, 5, { add: true, atten: false, opacity: 0 }); keeper.g.add(sparks.p);
  const sr = mulberry32(29), sparkSeed = Array.from({ length: 24 }, () => [sr() * 6.28, 0.4 + sr() * 0.7, 0.3 + sr() * 1.7, 0.4 + sr() * 0.8]);
  let sparkOn = 0;

  // ---------- life on the green ----------
  // a gardener bending over the vegetable patch
  const gardener = makeVillager(0x9cc479, 0x8a5a3c, { hat: true });
  // turned first, then bent: with this order the bend never fights the turn (the other way round, he twitched)
  gardener.rotation.order = 'YXZ'; gardener.position.set(PATCH.x + 0.95, 0.05, PATCH.z + 0.1); gardener.rotation.y = -Math.PI / 2; root.add(gardener);
  // clothes pegged on the line, swaying
  const cloths = [0xe8a7b4, 0xfff4d6, 0x9cc4b8, 0xb7a3d6].map((c, i) => {
    const g = new THREE.Group(); g.position.copy(LINE[0]).lerp(LINE[1], 0.2 + i * 0.2); g.position.y = 0.92;
    g.rotation.y = -Math.atan2(LINE[1].z - LINE[0].z, LINE[1].x - LINE[0].x);
    bake([part(new THREE.BoxGeometry(0.26, 0.3 - (i % 2) * 0.08, 0.02), c, { y: -0.16 + (i % 2) * 0.04, n: 0.05 })], g); root.add(g); return g;
  });
  // a child flying a kite by the net loft
  const kid = makeVillager(0xf5d36b, 0x5a3c2e); kid.scale.setScalar(0.62); kid.position.set(5.6, 0.05, -5.8); root.add(kid);
  const kite = new THREE.Group(); root.add(kite);
  { const k = new THREE.Shape(); k.moveTo(0, 0.32); k.lineTo(0.2, 0); k.lineTo(0, -0.42); k.lineTo(-0.2, 0); k.lineTo(0, 0.32);
    bake([part(new THREE.ShapeGeometry(k), 0xc46f63, { n: 0.06 }), ...[0, 1, 2].map((j) => part(new THREE.BoxGeometry(0.08, 0.04, 0.02), [0xf5d36b, 0x9cc4b8, 0xe8a7b4][j], { y: -0.55 - j * 0.16 }))], kite, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), receive: false }); }
  const kiteString = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x6b5a4a, transparent: true, opacity: 0.7 }));
  kiteString.frustumCulled = false; root.add(kiteString);
  // a mother duck and her ducklings paddling round the pond
  const ducks = [1, 0.55, 0.5, 0.5].map((s, i) => {
    const g = new THREE.Group(); g.scale.setScalar(s); root.add(g);
    bake([part(new THREE.CapsuleGeometry(0.07, 0.1, 3, 6), i ? 0xf3dc8a : 0xf4eedf, { y: 0.05, rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.055, 6, 5), i ? 0xf3dc8a : 0x5d8a6e, { x: 0.1, y: 0.12 }),
      part(new THREE.ConeGeometry(0.022, 0.06, 4), 0xe39a4a, { x: 0.16, y: 0.115, rz: -Math.PI / 2 })], g);
    return { g, lag: i * 0.38 };
  });
  // a villager strolling along the back of the green, by the rocks
  const stroller = makeVillager(0xd99a7a, 0x3c2a22, { scarf: 0x9cc4b8 }); root.add(stroller);
  const strollPath = [new THREE.Vector3(0.3, 0.05, -8.45), new THREE.Vector3(7.0, 0.05, -8.45)];
  // butterflies over the green
  const flutters = [];
  { const fr2 = mulberry32(53);
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(); const mm = new THREE.MeshBasicMaterial({ color: [0xf7d36b, 0xf0c2c0, 0xc8b8ec, 0xffffff][i % 4], side: THREE.DoubleSide }); const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.09), mm); wl.position.x = -0.06; const wr = wl.clone(); wr.position.x = 0.06; g.add(wl, wr); root.add(g);
      flutters.push({ g, wl, wr, c: new THREE.Vector3(-7 + fr2() * 14, 0.7 + fr2() * 0.5, -8 + fr2() * 3), r: 0.5 + fr2() * 0.7, a: fr2() * 6, s: 0.6 + fr2() * 0.5 }); } }

  // ---------- tall sailing ships out at sea, so the far water is never empty ----------
  const sailShips = [];
  [[-14, 14, 0.8, 0, 1], [-5, -20, 0.75, 1, 0], [17, -5, 0.75, 0, 2]].forEach(([x, z, sc, alongX, k]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc); g.rotation.y = alongX ? 0 : Math.PI / 2; sea.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-1.8, 0); sh.lineTo(1.6, 0); sh.lineTo(2.2, 0.6); sh.lineTo(-2.0, 0.6); sh.lineTo(-1.8, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }); hg.translate(0, -0.25, -0.4);
    const Q = [part(hg, [0x6b4a3a, 0x5d7f86, 0x7a5d42][k], { n: 0.08 }), part(new THREE.BoxGeometry(3.6, 0.05, 0.82), [0xe8a7b4, 0xf5d36b, 0xefe7d8][k], { y: 0.37 })];
    [-0.9, 0.6].forEach((mx, j) => { const mh = j ? 3.2 : 2.6; Q.push(part(new THREE.CylinderGeometry(0.05, 0.06, mh, 5), DARKWOOD, { x: mx, y: 0.35 + mh / 2 }));
      [0.45, 0.72].forEach((f, q) => Q.push(part(new THREE.BoxGeometry(0.06, mh * 0.28, 1.2 - q * 0.25), 0xf6efe0, { x: mx + 0.05, y: 0.35 + mh * f, n: 0.04 })));
      Q.push(part(new THREE.ConeGeometry(0.12, 0.3, 3), 0xc46f63, { x: mx, y: 0.45 + mh, rz: -Math.PI / 2, sz: 0.2 })); });
    bake(Q, g); g.userData = { x0: x, z0: z, alongX, p: k * 2.1 }; sailShips.push(g);
  });

  // gulls on the market's ridge; the first one is the cheeky one
  const gullBody = (g) => {
    bake([part(new THREE.CapsuleGeometry(0.06, 0.12, 2, 6), 0xf6f6f2, { rz: Math.PI / 2 }), part(new THREE.SphereGeometry(0.05, 6, 5), 0xf6f6f2, { x: 0.1, y: 0.04 }), part(new THREE.ConeGeometry(0.018, 0.07, 4), 0xe8b04a, { x: 0.17, y: 0.04, rz: -Math.PI / 2 })], g);
    const wl = new THREE.Mesh(part(new THREE.BoxGeometry(0.14, 0.015, 0.16), 0xa9b2b6, { z: 0.08 }), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    const wr = wl.clone(); wr.scale.z = -1;
    g.add(wl, wr); g.userData.w = [wl, wr];
  };
  const ridgeY = new THREE.Vector3(0, 1.62, 0).applyMatrix4(MK).y;
  const gulls = [[-0.6, 0], [0.15, 0.25], [0.7, -0.1]].map(([dx, r], i) => {
    const g = new THREE.Group(); gullBody(g);
    const home = new THREE.Vector3(dx, 0, 0).applyMatrix4(MK); home.y = ridgeY;
    g.position.copy(home); g.rotation.y = r; root.add(g); g.userData.home = home; g.userData.r = r; return g;
  });
  const thief = gulls[1];
  const stolen = mkFish(); stolen.visible = false; thief.add(stolen); stolen.position.set(0.19, 0.0, 0); stolen.rotation.z = -0.4;

  // the crab that lives in the pot
  const crab = new THREE.Group(); root.add(crab);
  bake([part(new THREE.SphereGeometry(0.075, 6, 5), 0xd9785e, { sy: 0.6 }), part(new THREE.SphereGeometry(0.03, 4, 3), 0xd9785e, { x: 0.06, z: 0.07 }), part(new THREE.SphereGeometry(0.03, 4, 3), 0xd9785e, { x: 0.06, z: -0.07 })], crab);
  crab.position.set(POT.x, 0.12, POT.z); crab.visible = false;

  // the harbour cat, by the crates at the foot of the pier
  const CAT = new THREE.Vector3(-2.9, 0.05, -0.78), cat = new THREE.Group(), catHead = new THREE.Group();
  cat.position.copy(CAT); cat.rotation.y = 0.9; root.add(cat);
  bake([part(new THREE.CapsuleGeometry(0.08, 0.1, 3, 6), 0xd99a5c, { y: 0.12, rz: 0.25 }), part(new THREE.TorusGeometry(0.1, 0.022, 4, 8, Math.PI), 0xc4824a, { x: -0.1, y: 0.04, rx: Math.PI / 2 })], cat);
  catHead.position.set(0.04, 0.27, 0); cat.add(catHead);
  bake([part(new THREE.SphereGeometry(0.075, 7, 6), 0xd99a5c, {}), part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.01, y: 0.07, z: 0.045 }), part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.01, y: 0.07, z: -0.045 })], catHead);
  // the crate the cat creeps up on has one loose fish that flaps
  const CAT_CRATE = new THREE.Vector3(-1.6, 0.05, -1.0);
  const flapFish = mkFish(); flapFish.position.set(CAT_CRATE.x + 0.03, 0.3, CAT_CRATE.z + 0.02); root.add(flapFish);

  // boats moored along the pier, and a cargo ship passing beyond
  const boats = [];
  const boat = (x, z, rot, hull) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; sea.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-0.6, 0.12); sh.lineTo(0.55, 0.12); sh.lineTo(0.78, 0.32); sh.lineTo(-0.66, 0.32); sh.lineTo(-0.6, 0.12);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }); hg.translate(0, -0.2, -0.23);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0.5, 0); sail.lineTo(0, 0.75); sail.lineTo(0, 0);
    // The hull is solid, so it is drawn one-sided: two-sided, it shaded itself as it rocked and its colours flickered.
    // Only the thin sail needs both sides, and it doesn't take shadows, for the same reason.
    bake([part(hg, hull, { n: 0.1 }), part(new THREE.BoxGeometry(1.16, 0.04, 0.38), PLANK, { y: 0.135 }), part(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 5), WOOD, { y: 0.6, x: -0.05 })], g);
    bake([part(new THREE.ShapeGeometry(sail), 0xf4eedf, { x: -0.03, y: 0.2, n: 0.05 })], g, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), receive: false });
    g.userData.p = boats.length * 1.7; boats.push(g);
  };
  boat(-0.3, 1.2, Math.PI / 2 + 0.1, 0xe8a7b4); boat(1.5, 2.3, Math.PI / 2 - 0.1, 0x7fb3ad); boat(-0.3, 3.6, Math.PI / 2, 0x9d8ab8); boat(1.5, 5.0, Math.PI / 2 + 0.05, 0xf5d36b);
  const ship = new THREE.Group(); ship.position.set(-13.5, 0, 4.5); ship.rotation.y = 0.35; sea.add(ship);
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

  // ---------- chimney and funnel smoke, like the Shore's ----------
  const smoke = [];
  const puffs = (parent, base, follow) => { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false })); parent.add(m); smoke.push({ m, base, follow, t: i / 5 }); } };
  puffs(root, new THREE.Vector3(0.5, 1.95, -0.3).applyMatrix4(new THREE.Matrix4().makeRotationY(0.1).setPosition(1.6, 0.05, -5.6)));
  puffs(root, new THREE.Vector3(-0.4, 2.5, -0.25).applyMatrix4(new THREE.Matrix4().makeRotationY(-0.15).scale(new THREE.Vector3(1.3, 1.3, 1.3)).setPosition(5.4, 0.05, -3.2)));
  puffs(sea, new THREE.Vector3(), new THREE.Vector3(-1.85, 1.7, 0));

  // ---------- little fish that leap, and gulls that go after them ----------
  const leapFish = new THREE.Mesh((() => { const b = new THREE.SphereGeometry(0.09, 7, 5); b.scale(1.8, 0.9, 0.55); const tl = new THREE.ConeGeometry(0.07, 0.12, 4); tl.rotateZ(-Math.PI / 2); tl.scale(1, 1, 0.3); tl.translate(-0.2, 0, 0); const g = new THREE.BufferGeometry(); const a = b.toNonIndexed(), c = tl.toNonIndexed(); const pos = new Float32Array([...a.attributes.position.array, ...c.attributes.position.array]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; })(), new THREE.MeshLambertMaterial({ color: 0xc9d8de, flatShading: true }));
  leapFish.visible = false; sea.add(leapFish);
  const rings = [];
  const ring = (x, z, size) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8f4f2, transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(x, 0, z); sea.add(m); rings.push({ m, age: 0, size }); };
  const skyGulls = [[-3.5, 2.0, 3.0], [5.5, 2.4, 2.6]].map(([cx, cz, r], i) => { const g = new THREE.Group(); gullBody(g); sea.add(g); return { g, cx, cz, r, a: i * 2.4, dive: -1, from: new THREE.Vector3() }; });
  const leapSpots = () => { const zone = Math.random() < 0.5 ? [-8, -1.4] : [2.6, 8.4]; return new THREE.Vector3(zone[0] + Math.random() * (zone[1] - zone[0]), 0, 0.5 + Math.random() * 3.0); };
  let nextLeap = 3, leapAt = null, leapT = -1, leapSide = 1;

  // ---------- tap areas for the surprises ----------
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (geo, name, pos) => { const m = new THREE.Mesh(geo, hitMat); m.position.copy(pos); m.userData.surprise = name; root.add(m); return m; };
  const hits = [
    hit(new THREE.SphereGeometry(1.25, 8, 6), 'gulls', new THREE.Vector3(0, 1.6, 0).applyMatrix4(MK)),
    hit(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 8), 'pot', new THREE.Vector3(POT.x, 0.5, POT.z)),
    hit(new THREE.SphereGeometry(0.8, 8, 6), 'cat', new THREE.Vector3(CAT.x - 0.1, 0.4, CAT.z)),
    hit(new THREE.CylinderGeometry(0.95, 0.95, 4.2, 8), 'lighthouse', new THREE.Vector3(0.6, 2.1, 7.7))
  ];
  // tapping the Netmender shows the Harbour (his quay lesson comes later)
  { const k = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), hitMat); k.position.set(3.2, 0.9, -1.25); k.userData.go = 'harbour'; root.add(k); hits.push(k); }
  // tapping the net loft goes inside, like tapping the Tidewarden's hut
  { const l = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 3.0, 8), hitMat); l.position.set(5.4, 1.5, -3.25); l.userData.go = 'loft'; root.add(l); hits.push(l); }

  // ---------- the surprises ----------
  const clock = { gulls: -1, pot: -1, cat: -1, lighthouse: -1 };
  const LENGTH = { gulls: 7.5, pot: 7.5, cat: 7, lighthouse: 6 };
  const pace = reduced ? 0.6 : 1;
  function surprise(name) {
    if (!(name in clock) || clock[name] >= 0) return false;
    clock[name] = 0; return true;
  }
  const v = new THREE.Vector3();
  const arc = (a, b, k, lift) => v.copy(a).lerp(b, k).setY(lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * lift);
  function updateSurprises(t, dt) {
    for (const k in clock) if (clock[k] >= 0) { clock[k] += dt * pace; if (clock[k] > LENGTH[k]) clock[k] = -1; }
    // the cheeky gull
    const g = clock.gulls, home = thief.userData.home;
    const grab = gullCrate.clone().add(new THREE.Vector3(0, 0.12, 0.05));
    const away = home.clone().add(new THREE.Vector3(2.2, 2.6, 3.5));
    // it flies out in front of the stall first and dips in under the roof's edge, never through it
    const front = grab.clone().add(new THREE.Vector3(0, 0.25, 1.6));
    let flap = 0;
    if (g < 0) { thief.position.copy(home); thief.rotation.set(0, thief.userData.r, 0); stolen.visible = false; crateFish[1].visible = true; cloth.visible = false; stall.rotation.y = 0; }
    else if (g < 0.8) { thief.position.copy(arc(home, front, ease(g / 0.8), 0.6)); thief.rotation.set(0, -Math.PI / 2, 0); flap = 1; }
    else if (g < 1.2) { thief.position.copy(front).lerp(grab, smooth((g - 0.8) / 0.4)); thief.rotation.set(0, Math.PI / 2, 0); flap = 0.8; }
    else if (g < 1.6) { thief.position.copy(grab); stolen.visible = true; crateFish[1].visible = false; flap = 0.5; }
    else if (g < 2.0) { thief.position.copy(grab).lerp(front, smooth((g - 1.6) / 0.4)); thief.rotation.set(0, -Math.PI / 2, 0); flap = 1; }
    else if (g < 4.2) { const k = smooth((g - 2.0) / 2.2); thief.position.copy(arc(front, away, k, 0.6)); thief.rotation.set(0, -0.6, 0.15); flap = 1; }
    else if (g < 6.6) { const k = smooth((g - 4.2) / 2.4); thief.position.copy(arc(away, home, k, 1.0)); thief.rotation.set(0, Math.PI - 0.3, 0); flap = 1 - k * 0.6; if (k > 0.3) stolen.visible = false; }
    else { thief.position.copy(home); thief.rotation.set(0, thief.userData.r, 0); flap = 0; if (g > 6.9) crateFish[1].visible = true; }
    const fw = flap ? Math.sin(t * 22) * 0.7 * flap : 0;
    thief.userData.w[0].rotation.x = fw; thief.userData.w[1].rotation.x = -fw;
    gulls.forEach((o, i) => { if (o !== thief) { const lift = g > 0.2 && g < 2.2 ? Math.max(0, Math.sin((g - 0.2) / 2 * Math.PI)) * 0.25 : 0; o.position.y = o.userData.home.y + lift; const f = lift > 0.02 ? Math.sin(t * 20 + i) * 0.6 : 0; o.userData.w[0].rotation.x = f; o.userData.w[1].rotation.x = -f; } });
    // the stallholder turns and waves a cloth after it
    if (g >= 1.3 && g < 4.6) { cloth.visible = true; cloth.rotation.z = Math.sin(t * 9) * 0.7; stall.rotation.y = Math.sin(Math.min(1, (g - 1.3) / 0.5) * Math.PI / 2) * 0.9; }
    else if (g >= 4.6) { cloth.visible = false; stall.rotation.y = 0.9 * (1 - smooth((g - 4.6) / 0.8)); }

    // the crab and the pot
    const c = clock.pot;
    crab.visible = c >= 0;
    if (c >= 0) {
      const rim = 0.36, ground = 0.1, side = new THREE.Vector3(POT.x + 0.35, ground, POT.z), far = new THREE.Vector3(POT.x + 1.05, ground, POT.z + 0.05);
      crab.rotation.set(0, 0, 0);
      if (c < 1.0) crab.position.set(POT.x, lerp(0.12, rim, ease(c)), POT.z);
      else if (c < 1.6) crab.position.copy(arc(new THREE.Vector3(POT.x, rim, POT.z), side, (c - 1.0) / 0.6, 0.08));
      else if (c < 3.4) { crab.position.copy(side).lerp(far, smooth((c - 1.6) / 1.8)); crab.position.y = ground + Math.abs(Math.sin(t * 16)) * 0.015; }
      else if (c < 4.3) { crab.position.copy(far); crab.rotation.y = Math.sin((c - 3.4) * 5) * 0.4; }
      else if (c < 6.1) { crab.position.copy(far).lerp(side, smooth((c - 4.3) / 1.8)); crab.position.y = ground + Math.abs(Math.sin(t * 16)) * 0.015; }
      else if (c < 6.7) crab.position.copy(arc(side, new THREE.Vector3(POT.x, rim, POT.z), (c - 6.1) / 0.6, 0.08));
      else crab.position.set(POT.x, lerp(rim, 0.12, ease((c - 6.7) / 0.8)), POT.z);
    }

    // the lighthouse: two slow rounds of its beam, fading in and out
    const lh = clock.lighthouse;
    beam.visible = lh >= 0;
    if (lh >= 0) {
      const k = Math.min(1, lh / 5.6);
      beam.rotation.y = ease(k) * Math.PI * 4;
      beamMat.opacity = (0.35 + 0.35 * nightNow) * Math.min(1, lh / 0.5, (6 - lh) / 0.6);
    }
    // the harbour cat
    const k = clock.cat, toward = new THREE.Vector3(CAT_CRATE.x - 0.3, 0.05, CAT_CRATE.z + 0.08);
    cat.scale.set(1, 1, 1); catHead.rotation.set(0, 0, 0); flapFish.rotation.set(0, 0, 0); flapFish.position.y = 0.3;
    if (k < 0) { cat.position.copy(CAT); cat.rotation.y = 0.9; }
    else if (k < 2.2) { const e = smooth(k / 2.2); cat.position.copy(CAT).lerp(toward, e); cat.rotation.y = Math.atan2(-(toward.z - CAT.z), toward.x - CAT.x); cat.scale.set(1.1, 0.8, 1); }
    else if (k < 3.3) {
      cat.position.copy(toward); cat.rotation.y = Math.atan2(-(toward.z - CAT.z), toward.x - CAT.x);
      if (k < 2.9) { flapFish.rotation.z = Math.sin(t * 30) * 0.5; flapFish.position.y = 0.3 + Math.abs(Math.sin(t * 15)) * 0.06; }
      if (k > 2.4) { const j = Math.min(1, (k - 2.4) / 0.8); cat.position.y = 0.05 + Math.sin(j * Math.PI) * 0.45; }
    }
    else if (k < 5.6) { cat.position.copy(toward); cat.rotation.y = 0.2; catHead.rotation.z = -0.35 + Math.sin(t * 7) * 0.12; }
    else { const e = smooth((k - 5.6) / 1.4), back = Math.atan2(-(CAT.z - toward.z), CAT.x - toward.x); cat.position.copy(toward).lerp(CAT, e); cat.rotation.y = e < 0.8 ? back : lerp(back, 0.9, (e - 0.8) / 0.2); }
  }

  // ---------- the moving parts ----------
  let nightNow = 0;
  const pierPath = [new THREE.Vector3(0.75, 0.05, -0.7), new THREE.Vector3(0.75, 0.05, 6.4)];
  function update(t, dt, look) {
    // everything afloat rides the town's own waves, so the water never washes over a hull
    const ride = (o, lift) => { const wx = at.x + o.position.x, wz = at.z + o.position.z; o.position.y = wave(wx, wz, t) + lift; o.rotation.x = Math.cos(wz * 0.45 + t * 1.2) * 0.07 * 0.45 * 1.2; o.rotation.z = -Math.cos(wx * 0.35 + t * 0.9) * 0.09 * 0.35 * 1.2; };
    boats.forEach((b) => ride(b, 0.02));
    ship.position.x = -13.5 + Math.sin(t * 0.03) * 2.0; ride(ship, 0.05);
    // smoke drifts up and away
    smoke.forEach((sm) => { if (sm.follow) sm.base.copy(sm.follow).applyMatrix4(ship.matrix); sm.t = (sm.t + dt * 0.18) % 1; sm.m.position.set(sm.base.x + sm.t * 0.6, sm.base.y + sm.t * 1.8, sm.base.z + Math.sin(t + sm.t * 4) * 0.1); sm.m.scale.setScalar(0.6 + sm.t * 1.6); sm.m.material.opacity = 0.55 * (1 - sm.t); });
    // a fish leaps now and then; the nearer gull swoops after it and misses
    const lp = dt * (reduced ? 0.6 : 1);
    nextLeap -= lp;
    if (nextLeap <= 0 && leapT < 0) {
      leapAt = leapSpots(); leapT = 0; leapSide = Math.random() < 0.5 ? 1 : -1; nextLeap = (reduced ? 7 : 4) + Math.random() * 4;
      ring(leapAt.x, leapAt.z, 1.4);
      const near = skyGulls.reduce((a, b) => (Math.hypot(a.g.position.x - leapAt.x, a.g.position.z - leapAt.z) < Math.hypot(b.g.position.x - leapAt.x, b.g.position.z - leapAt.z) ? a : b));
      if (near.dive < 0) { near.dive = 0; near.from.copy(near.g.position); near.target = leapAt.clone(); }
    }
    leapFish.visible = leapT >= 0;
    if (leapT >= 0) {
      leapT += lp; const k = Math.min(1, leapT / 0.9);
      const wy = wave(at.x + leapAt.x, at.z + leapAt.z, t);
      leapFish.position.set(leapAt.x + (k - 0.5) * 0.7 * leapSide, wy + Math.sin(k * Math.PI) * 0.75, leapAt.z);
      leapFish.rotation.set(0, leapSide > 0 ? 0 : Math.PI, Math.cos(k * Math.PI) * 1.1);
      if (k >= 1) { ring(leapAt.x + 0.35 * leapSide, leapAt.z, 1.1); leapT = -1; }
    }
    skyGulls.forEach((sg, i) => {
      sg.a += lp * 0.35;
      const circle = new THREE.Vector3(sg.cx + Math.cos(sg.a) * sg.r, 3.4 + Math.sin(t * 0.8 + i) * 0.2, sg.cz + Math.sin(sg.a) * sg.r);
      let pos = circle, flap = 0.5;
      if (sg.dive >= 0) {
        sg.dive += lp;
        const low = sg.target.clone().setY(0.7);
        if (sg.dive < 0.7) pos = sg.from.clone().lerp(low, ease(sg.dive / 0.7));
        else if (sg.dive < 2.3) { pos = low.clone().lerp(circle, smooth((sg.dive - 0.7) / 1.6)); flap = 1; }
        else sg.dive = -1;
      }
      const prev = sg.g.position.clone(); sg.g.position.copy(pos);
      const d = pos.clone().sub(prev); if (d.lengthSq() > 1e-6) sg.g.rotation.set(0, Math.atan2(-d.z, d.x), 0);
      const f = Math.sin(t * (flap > 0.8 ? 20 : 9) + i) * 0.6 * flap; sg.g.userData.w[0].rotation.x = f; sg.g.userData.w[1].rotation.x = -f;
    });
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.age += lp; const k = r.age / 1.6; r.m.position.y = wave(at.x + r.m.position.x, at.z + r.m.position.z, t) + 0.03; r.m.scale.setScalar(1 + k * r.size * 2.5); r.m.material.opacity = 0.8 * (1 - k); if (k >= 1) { sea.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); } }
    keeper.marker.position.y = 2.05 + Math.sin(t * 2.2) * 0.1; keeper.marker.rotation.y += dt * 1.5;
    keeper.light.intensity = 2.6 + Math.sin(t * 9) * 0.3 + Math.sin(t * 13) * 0.2;
    keeper.g.rotation.y = 0.35 + Math.sin(t * 0.4) * 0.25;
    keeper.body.position.y = Math.abs(Math.sin(t * 2)) * 0.02;
    sparkOn += ((chosen ? 1 : 0) - sparkOn) * Math.min(1, dt * 2.5);
    sparks.p.material.opacity = sparkOn; sparks.p.visible = sparkOn > 0.01;
    if (sparks.p.visible) { for (let i = 0; i < 24; i++) { const [a, r, h, sp] = sparkSeed[i]; const aa = a + t * sp * 0.5; sparks.arr[i * 3] = Math.cos(aa) * r; sparks.arr[i * 3 + 1] = (h + t * 0.25 * sp) % 2.2; sparks.arr[i * 3 + 2] = Math.sin(aa) * r; } sparks.geo.attributes.position.needsUpdate = true; }
    // life on the green
    const slow = reduced ? 0.6 : 1;
    { const b = Math.sin(t * 0.6 * slow); gardener.rotation.x = smooth(Math.max(0, b)) * 0.45; }
    cloths.forEach((g, i) => { g.rotation.x = Math.sin(t * 2 + i) * 0.25; });
    kid.position.y = 0.05 + Math.abs(Math.sin(t * 3 * slow)) * 0.04;
    kite.position.set(6.6 + Math.sin(t * 0.5 * slow) * 0.6, 3.1 + Math.sin(t * 0.8 * slow) * 0.3, -7.6 + Math.cos(t * 0.4 * slow) * 0.3);
    kite.rotation.set(0, -0.4, Math.sin(t * 1.3 * slow) * 0.25);
    kid.rotation.y = Math.atan2(kite.position.x - kid.position.x, kite.position.z - kid.position.z);
    { const a = kiteString.geometry.attributes.position; const hand = kid.position.clone().add(new THREE.Vector3(0, 0.45, -0.05));
      a.setXYZ(0, hand.x, hand.y, hand.z); a.setXYZ(1, kite.position.x, kite.position.y - 0.4, kite.position.z); a.needsUpdate = true; }
    ducks.forEach((d, i) => { const ang = t * 0.25 * slow - d.lag, r = 0.45;
      d.g.position.set(POND.x + Math.cos(ang) * r, 0.07 + Math.sin(t * 2 + i) * 0.005, POND.z + Math.sin(ang) * r); d.g.rotation.y = -ang - Math.PI / 2; });
    { const su = (t * (reduced ? 0.015 : 0.025) + 0.6) % 2, sk = su < 1 ? su : 2 - su, se = smooth(Math.min(1, Math.max(0, (sk - 0.05) / 0.9)));
      stroller.position.copy(strollPath[0]).lerp(strollPath[1], se); stroller.position.y += Math.abs(Math.sin(t * 7)) * 0.03; stroller.rotation.y = su < 1 ? Math.PI / 2 : -Math.PI / 2; }
    flutters.forEach((f) => { f.a += dt * f.s; f.g.position.set(f.c.x + Math.cos(f.a) * f.r, f.c.y + Math.sin(f.a * 2.3) * 0.2, f.c.z + Math.sin(f.a) * f.r); f.g.rotation.y = -f.a; const w = Math.sin(t * 18 + f.a * 5) * 0.9; f.wl.rotation.y = w; f.wr.rotation.y = -w; });
    sailShips.forEach((g) => { const u = g.userData, d = Math.sin(t * 0.02 + u.p) * 4;
      if (u.alongX) g.position.x = u.x0 + d; else g.position.z = u.z0 + d; ride(g, 0.04); });
    // the pier walker goes to the end and back, slowly
    const u = (t * (reduced ? 0.02 : 0.035)) % 2, k = u < 1 ? u : 2 - u, e = smooth(Math.min(1, Math.max(0, (k - 0.05) / 0.9)));
    walker.position.copy(pierPath[0]).lerp(pierPath[1], e); walker.position.y += Math.abs(Math.sin(t * 7)) * 0.03;
    walker.rotation.y = u < 1 ? 0 : Math.PI; // villagers face +z when unturned
    lights.forEach((l) => { l.intensity = 0.4 + 4.0 * look.night; });
    lamps.forEach((l) => { l.intensity = 3.2 * look.night; });
    poolMat.opacity = 0.5 * look.night;
    nightNow = look.night;
    fire.p.material.opacity = look.night * (0.65 + 0.3 * Math.sin(t * 2));
    if (look.night > 0.01) { for (let i = 0; i < 30; i++) { const [x, y, z, p] = fireSeed[i]; fire.arr[i * 3] = x + Math.sin(t * 0.4 + p) * 0.6; fire.arr[i * 3 + 1] = y + Math.sin(t * 0.7 + p * 2) * 0.3; fire.arr[i * 3 + 2] = z + Math.cos(t * 0.35 + p) * 0.6; } fire.geo.attributes.position.needsUpdate = true; }
    // the crosser walks over the footbridge, waits a while on the Shore's sand, and comes back
    const cu = (t * (reduced ? 0.012 : 0.02) + 0.3) % 2, cw = cu < 1 ? cu : 2 - cu, ce = smooth(Math.min(1, Math.max(0, (cw - 0.1) / 0.8)));
    crosser.position.copy(bridgeCurve.getPointAt(ce)); crosser.position.y += 0.03 + (ce > 0 && ce < 1 ? Math.abs(Math.sin(t * 7)) * 0.03 : 0);
    const ahead = bridgeCurve.getPointAt(Math.min(1, Math.max(0, ce + (cu < 1 ? 0.02 : -0.02))));
    crosser.lookAt(root.localToWorld(new THREE.Vector3(ahead.x, crosser.position.y, ahead.z)));
    updateSurprises(t, dt);
  }

  let chosen = false;
  return { root, sea, keeper, hits, surprise, update, setChosen(on) { chosen = on; }, centre: new THREE.Vector3(at.x, LAND, at.z) };
}
