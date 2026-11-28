// The Mill as it stands in town (agreed sketch, November 2026, #143): a gentle hill on its own land to the
// left of the Shore. A windmill with lilac sails and a weathervane cockerel on top, a stream from near the top
// past the watermill to the sea, a cottage with sun-tiles, and at the foot the old furnace house with its tall chimney.
// A humped stone bridge crosses the stream's mouth to the Shore's sand (#133). (A causeway to the Harbour's quay
// was tried and taken out: it walled off the water the Harbour's ships and boats sail in, #150.) Instead, a small
// wooden jetty at the back of the Mill, with a rowing boat tied up, hints that the Harbour is reached by boat (#151). Its five surprises: the gust, the frog on the
// wheel, the stubborn donkey, the weathervane and the sunbathing cat (on the grass, not the sun-tiles, #152). Hidden in the mist until it opens.
//
// Everything here is placed in the town's own coordinates (the plot's root sits at the origin), and every
// moving thing keeps to a route checked against what stands near it (see the notes by each one).
import * as THREE from 'three';
import { part, bake, glow, mulberry32, lerp, clamp, smooth, ease, reduced, points, dotTex, mistTex, slabGeo } from '../../core/helpers.js';
import { makeMillwright, makeVillager } from '../../core/characters.js';

const STONE = 0xb9b2a2, WOOD = 0x8c6b4b, DARKWOOD = 0x5e4634, PLANK = 0xa07c58, ROPE = 0xc9b48a, CREAM = 0xefe7d8;
const BRICK = 0xb98a6e, LILAC_SAIL = 0xb7a3d6, SACK = 0xd9c49a;      // hessian, not white, so sacks never read as people (#166)
const GREENS = [0x8fbb6c, 0x84b363, 0x9cc477, 0x7fae5e, 0x95c06f];
const GRASS = 0.6, SAND = 0.32;     // the same heights as the Shore's grass and sand
// the height of the town's water at a spot (the same waves the town draws)
const wave = (x, z, t) => Math.sin(x * 0.35 + t * 0.9) * 0.09 + Math.sin(z * 0.45 + t * 1.2) * 0.07;

// ---------- the land ----------
// The outline, going round: the tongue of land that reaches towards the Shore (its tip stops just short of
// the Shore's sand, clear of the mangroves' roots and of the fisher's boat), then the round body of the hill's
// land. The west side keeps clear of the tall ship's lane (x -28), the back of the cargo ship.
const OUTLINE = [[-13.6, 1.4], [-11.2, 0.1], [-9.2, -0.55], [-8.6, -0.35], [-8.05, 0.35], [-8.35, 1.15], [-9.6, 2.7], [-11.6, 5.4], [-13.2, 7.0],
  [-13.6, 9.0], [-14.6, 11.4], [-17.2, 13.4], [-20.4, 13.9], [-23.4, 12.6], [-25.3, 10.0], [-25.6, 7.0], [-24.6, 4.0], [-22.6, 2.0], [-19.8, 1.3], [-16.4, 1.2]];
// the hill has a small flat top, where the windmill stands and the donkey's cart walks round it
const HILL = { x: -21.0, z: 6.6, top: 2.3, r: 4.6, h: 2.4 };
// the jetty at the back, pointing towards the Harbour: from the sand out over the water (it stops well short of
// the cargo ship's and the tall ship's routes, and of the Harbour)
const JETTY = { x: -21.5, z0: 2.3, z1: -1.4, top: 0.5 };
const STREAM = [[-18.6, 4.9], [-17.4, 4.6], [-15.6, 3.9], [-13.6, 2.8], [-11.6, 1.5], [-9.8, 0.45], [-8.6, 0.0], [-7.85, -0.45]];
// the spring the stream rises from, in a little level hollow just below the hilltop (#157, #164)
const SPRING_AT = [STREAM[0][0] + 0.15, STREAM[0][1] - 0.15];
const TRACK = [[-8.6, 0.62], [-9.8, 1.5], [-11.6, 2.5], [-13.2, 3.6], [-15.0, 5.0], [-17.3, 6.5], [-19.0, 7.25]];

export function createMillPlot({ ground }) {
  const root = new THREE.Group();                 // the land and all that stands on it
  const sea = new THREE.Group();                  // nothing floats here yet, but the town expects one
  const P = [], G = [];                           // painted parts, always-glowing parts
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // the outline, smoothed, and how far a spot is inside it (negative outside)
  const edge = new THREE.CatmullRomCurve3(OUTLINE.map(([x, z]) => V3(x, 0, z)), true, 'centripetal').getSpacedPoints(180).map((p) => [p.x, p.z]);
  function inside(x, z) { let c = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [xi, zi] = edge[i], [xj, zj] = edge[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
  function depthIn(x, z) {
    let d = Infinity;
    for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
      const [ax, az] = edge[j], [bx, bz] = edge[i], vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L)); d = Math.min(d, Math.hypot(ax + vx * k - x, az + vz * k - z));
    }
    return inside(x, z) ? d : -d;
  }
  const hill = (x, z) => { const r = Math.hypot(x - HILL.x, z - HILL.z); return r <= HILL.top ? HILL.h : r < HILL.r ? HILL.h * (0.5 + 0.5 * Math.cos(Math.PI * (r - HILL.top) / (HILL.r - HILL.top))) : 0; };
  // the ground's height: grass inland, a sandy bank round the edge, then the shallows falling away
  const springLevel = GRASS + hill(SPRING_AT[0], SPRING_AT[1]);
  function height(x, z) {
    const d = depthIn(x, z);
    if (d >= 1.0) {
      // the spring sits in a little level hollow, so its pond lies flat on the slope
      const y = GRASS + hill(x, z), sp = Math.hypot(x - SPRING_AT[0], z - SPRING_AT[1]);
      if (sp < 0.55) return springLevel - 0.06;
      if (sp < 1.15) return lerp(springLevel - 0.06, y, smooth((sp - 0.55) / 0.6));
      return y;
    }
    if (d >= 0.35) return SAND + (GRASS - SAND) * smooth((d - 0.35) / 0.65) + hill(x, z);
    if (d >= -0.3) return lerp(-0.9, SAND, (d + 0.3) / 0.65);
    // beyond the beach the ground drops out of sight under the deep sea floor; the rounded shallows below show instead
    return -0.9 - Math.min(2.9, (-d - 0.3) * 2.4);
  }
  const H = (x, z) => height(x, z);

  { // the ground: a fine grid shaped to the hill and the shore
    const g = new THREE.PlaneGeometry(21.2, 16.8, 106, 84); g.rotateX(-Math.PI / 2); g.translate(-16.6, 0, 6.6);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    P.push(part(g, (x, y, z) => y > 0.5 ? GREENS[Math.floor(((Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.1 - x * 0.4)) * 0.25 + 0.5) * GREENS.length) % GREENS.length]
      : y > -0.2 ? 0xe4d0a4 : y > -1.2 ? 0xa6d3c1 : 0x86bfb0, { n: 0.12, ns: 1.0 }));
  }
  { // the shallows round the Mill: a smooth rounded shelf, like the Shore's, a hair lower so the two never flicker
    const out = [];
    for (let i = 0; i < edge.length; i += 6) {
      const a = edge[(i - 3 + edge.length) % edge.length], b = edge[(i + 3) % edge.length], [x, z] = edge[i];
      let nx = b[1] - a[1], nz = -(b[0] - a[0]); const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
      if (inside(x + nx * 0.2, z + nz * 0.2)) { nx = -nx; nz = -nz; }
      out.push(new THREE.Vector2(x + nx * 1.7, -(z + nz * 1.7)));
    }
    P.push(part(slabGeo(out, -0.92, 1.6, 0.6), (x, y) => y > -1.2 ? 0xa6d3c1 : 0x86bfb0, { n: 0.08, ns: 0.4 }));
  }
  const curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V3(x, 0, z))).getSpacedPoints(n).map((q) => V3(q.x, H(q.x, q.z), q.z));
  // a flat strip that follows the ground (the stream, the track and the lane)
  function ribbon(pts, width, lift) {
    const A = [], half = width / 2;
    const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1; return [-tz / L * half, tx / L * half]; });
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1], s = side[i], u = side[i + 1];
      const a = [p.x - s[0], p.y + lift, p.z - s[1]], b = [p.x + s[0], p.y + lift, p.z + s[1]], c = [q.x - u[0], q.y + lift, q.z - u[1]], d = [q.x + u[0], q.y + lift, q.z + u[1]];
      A.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); geo.computeVertexNormals(); return geo;
  }
  const streamPts = curve(STREAM, 90), trackPts = curve(TRACK, 70);
  P.push(part(ribbon(streamPts, 0.5, 0.02), 0x8a7a5c, { n: 0.08 }));
  P.push(part(ribbon(trackPts, 0.42, 0.03), 0xcdb48c, { n: 0.12 }));
  // the track runs on to the windmill's door (#156); the cart's route still ends where the track did
  const DOOR = V3(HILL.x + Math.sin(Math.PI / 4) * 0.95, 0, HILL.z + Math.cos(Math.PI / 4) * 0.95);
  const doorPts = curve([TRACK[TRACK.length - 1], [(TRACK[TRACK.length - 1][0] + DOOR.x) / 2, (TRACK[TRACK.length - 1][1] + DOOR.z) / 2 + 0.15], [DOOR.x, DOOR.z]], 16);
  P.push(part(ribbon(doorPts, 0.4, 0.035), 0xcdb48c, { n: 0.12 }));
  const streamMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true });
  { const w = new THREE.Mesh(ribbon(streamPts, 0.34, 0.05), streamMat); w.receiveShadow = true; root.add(w); }
  // the stream rises from a little spring pond ringed with stones, just below the hilltop (#157)
  const SPRING = V3(SPRING_AT[0], 0, SPRING_AT[1]); SPRING.y = H(SPRING.x, SPRING.z);
  { const pond = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), streamMat); pond.position.copy(SPRING).setY(SPRING.y + 0.04); pond.receiveShadow = true; root.add(pond);
    P.push(part(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 14), 0x8a7a5c, { x: SPRING.x, y: SPRING.y + 0.01, z: SPRING.z }));
    const out = Math.atan2(STREAM[2][1] - SPRING.z, STREAM[2][0] - SPRING.x);      // where the stream flows out: no stone there
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - out), Math.cos(a - out))) < 0.55) continue;
      P.push(part(new THREE.DodecahedronGeometry(0.1 + (k % 3) * 0.03, 0), [0x9a9a92, 0xa9a69c, 0x8c8c86][k % 3], { x: SPRING.x + Math.cos(a) * 0.5, y: SPRING.y + 0.06, z: SPRING.z + Math.sin(a) * 0.5, sy: 0.7, n: 0.12 })); }
  }

  // ---------- the buildings ----------
  const near = (x, z, pts, r) => pts.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r);
  const KEEP_CLEAR = [];            // [x, z, r]: grass and flowers stay off these spots
  // the windmill on the hilltop, its door and sails facing the town
  const WM = V3(HILL.x, H(HILL.x, HILL.z) - 0.05, HILL.z), WM_S = 1.05, FACE = Math.PI / 4;
  const windmill = new THREE.Group(); windmill.position.copy(WM); windmill.scale.setScalar(WM_S); root.add(windmill);
  { const W = [];
    W.push(part(new THREE.CylinderGeometry(0.62, 0.86, 0.5, 8), STONE, { y: -0.05, n: 0.12 }));
    W.push(part(new THREE.CylinderGeometry(0.52, 0.76, 2.1, 8), 0xe9dfc8, { y: 1.29, n: 0.08 }));
    W.push(part(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 8), WOOD, { y: 1.1 }));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; W.push(part(new THREE.BoxGeometry(0.06, 0.06, 0.32), WOOD, { x: Math.sin(a) * 0.72, y: 1.08, z: Math.cos(a) * 0.72, ry: a })); }
    W.push(part(new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x7a6048, { y: 2.32, n: 0.12, ns: 3 }));
    W.push(part(new THREE.BoxGeometry(0.34, 0.6, 0.06), DARKWOOD, { y: 0.52, z: 0.72, rx: -0.05, m: new THREE.Matrix4().makeRotationY(FACE) }));
    W.push(part(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), 0x4c5a55, { y: 3.12 }));
    bake(W, windmill);
    // windows that glow in every light, on the side away from the Millwright's lantern
    [[FACE + 2.0, 1.45], [FACE - 2.3, 0.9], [FACE + Math.PI, 1.6]].forEach(([a, h]) => { const r = 0.7 - h * 0.075; G.push(part(new THREE.BoxGeometry(0.16, 0.24, 0.04), 0xffe2a8, { x: WM.x + Math.sin(a) * r * WM_S, y: WM.y + h * WM_S, z: WM.z + Math.cos(a) * r * WM_S, ry: a, s: WM_S, n: 0 })); });
  }
  const vane = new THREE.Group(); vane.position.y = 3.3; windmill.add(vane);
  bake([part(new THREE.BoxGeometry(0.42, 0.015, 0.015), 0x4c5a55, {}), part(new THREE.ConeGeometry(0.035, 0.08, 4), 0x4c5a55, { x: 0.22, rz: -Math.PI / 2 }),
    part(new THREE.SphereGeometry(0.07, 6, 5), 0xc9a454, { y: 0.1, sx: 1.3 }), part(new THREE.SphereGeometry(0.045, 6, 5), 0xc9a454, { x: 0.08, y: 0.17 }), part(new THREE.ConeGeometry(0.06, 0.12, 4), 0xc9a454, { x: -0.1, y: 0.16, rz: 0.6 }),
    part(new THREE.BoxGeometry(0.03, 0.04, 0.02), 0xc46f63, { x: 0.09, y: 0.23 })], vane);
  const sailHub = new THREE.Group(); sailHub.rotation.y = FACE; sailHub.position.y = 2.25; windmill.add(sailHub);
  const sails = new THREE.Group(); sails.position.z = 0.68; sailHub.add(sails);
  { const S = [part(new THREE.SphereGeometry(0.1, 6, 5), DARKWOOD, {}), part(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), DARKWOOD, { z: -0.12, rx: Math.PI / 2 })];
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Matrix4().makeRotationZ(k * Math.PI / 2);
      S.push(part(new THREE.BoxGeometry(0.055, 1.75, 0.055), DARKWOOD, { y: 0.9, m }));
      S.push(part(new THREE.BoxGeometry(0.36, 1.32, 0.02), LILAC_SAIL, { x: 0.21, y: 1.05, z: -0.02, m, n: 0.06 }));
      for (let r = 0; r < 5; r++) S.push(part(new THREE.BoxGeometry(0.4, 0.022, 0.03), 0x6b5a7f, { x: 0.21, y: 0.45 + r * 0.3, m }));
    }
    bake(S, sails, { mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }) }); }
  KEEP_CLEAR.push([WM.x, WM.z, 1.1]);

  // the watermill halfway down the stream, its wheel turning in the water
  const WP = streamPts[22], WT = streamPts[24].clone().sub(streamPts[20]).setY(0).normalize();
  const WHOUSE = WP.clone().add(V3(WT.z, 0, -WT.x).multiplyScalar(0.84));       // on the far bank, its wheel in the water
  const wRot = Math.atan2(WT.x, WT.z);          // its wheel side faces the stream, its door downstream
  const watermill = new THREE.Group(); watermill.position.set(WHOUSE.x, H(WHOUSE.x, WHOUSE.z) - 0.02, WHOUSE.z); watermill.rotation.y = wRot; watermill.scale.setScalar(0.95); root.add(watermill);
  { const W = [];
    W.push(part(new THREE.BoxGeometry(1.3, 1.0, 1.1), 0x9a8a7a, { y: -0.45 }));                     // footing, down into the slope
    W.push(part(new THREE.BoxGeometry(1.2, 0.95, 1.0), 0xd9cdb5, { y: 0.48, n: 0.06 }));
    [-0.58, 0.58].forEach((dx) => W.push(part(new THREE.BoxGeometry(0.06, 0.95, 0.06), 0x7a6048, { x: dx, y: 0.48, z: 0.51 })));
    W.push(part(new THREE.BoxGeometry(0.28, 0.5, 0.04), DARKWOOD, { x: 0.25, y: 0.27, z: 0.51 }));
    const tri = new THREE.Shape(); tri.moveTo(-0.75, 0); tri.lineTo(0.75, 0); tri.lineTo(0, 0.6); tri.lineTo(-0.75, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.2, bevelEnabled: false }); rg.translate(0, 0, -0.6);
    W.push(part(rg, 0xe8a7b4, { y: 0.95, n: 0.14, ns: 3 }));
    W.push(part(new THREE.BoxGeometry(0.18, 0.5, 0.18), 0x9a8a7a, { x: 0.35, y: 1.45, z: -0.2 }));
    W.push(part(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5), DARKWOOD, { x: -0.75, y: 0.42, rz: Math.PI / 2 }));
    bake(W, watermill);
    G.push(part(new THREE.BoxGeometry(0.22, 0.2, 0.04), 0xffe2a8, { x: -0.25, y: 0.6, z: 0.52, n: 0, m: watermill.matrix.clone().compose(watermill.position, watermill.quaternion, watermill.scale) }));
  }
  const wheelHolder = new THREE.Group(); wheelHolder.position.set(-0.9, 0.42, 0); wheelHolder.rotation.y = Math.PI / 2; watermill.add(wheelHolder);
  const wheel = new THREE.Group(); wheelHolder.add(wheel);
  { const W = [part(new THREE.TorusGeometry(0.48, 0.035, 5, 16), WOOD, {}), part(new THREE.TorusGeometry(0.48, 0.035, 5, 16), WOOD, { z: 0.16 }), part(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), DARKWOOD, { z: 0.08, rx: Math.PI / 2 })];
    for (let k = 0; k < 6; k++) W.push(part(new THREE.BoxGeometry(0.03, 0.92, 0.03), WOOD, { z: 0.08, rz: k * Math.PI / 6 }));
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; W.push(part(new THREE.BoxGeometry(0.16, 0.03, 0.2), PLANK, { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5, z: 0.08, rz: a })); }
    bake(W, wheel); }
  KEEP_CLEAR.push([WHOUSE.x, WHOUSE.z, 1.0]);

  // the cottage with sun-tiles: its door, windows and sunny roof slope all face the town (#159)
  const SC = V3(-17.6, 0, 10.2), scRot = Math.PI / 4;
  const scM = new THREE.Matrix4().makeRotationY(scRot).setPosition(SC.x, H(SC.x, SC.z) + 0.1, SC.z);
  const tileMat = new THREE.MeshStandardMaterial({ color: 0x34546f, roughness: 0.3, metalness: 0.35, flatShading: true, emissive: 0xfff2c8, emissiveIntensity: 0 });
  { const m = scM, C = [];
    C.push(part(new THREE.BoxGeometry(1.76, 0.6, 1.31), 0x9a8a7a, { y: -0.22, m }));
    C.push(part(new THREE.BoxGeometry(1.7, 1.05, 1.25), CREAM, { y: 0.55, m, n: 0.06 }));
    [-0.84, 0.84].forEach((dx) => C.push(part(new THREE.BoxGeometry(0.06, 1.05, 0.06), 0x7a6048, { x: dx, y: 0.55, z: 0.63, m })));
    C.push(part(new THREE.BoxGeometry(0.3, 0.55, 0.04), DARKWOOD, { x: 0.25, y: 0.3, z: 0.64, m }));
    C.push(part(new THREE.BoxGeometry(0.5, 0.06, 0.25), STONE, { x: 0.25, y: 0.03, z: 0.75, m }));            // the doorstep
    // the roof's ridge runs along the front, so one slope faces the town and the sun
    const tri = new THREE.Shape(); tri.moveTo(-0.8, 0); tri.lineTo(0.8, 0); tri.lineTo(0, 0.78); tri.lineTo(-0.8, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.95, bevelEnabled: false }); rg.translate(0, 0, -0.975); rg.rotateY(Math.PI / 2);
    C.push(part(rg, 0x9d8ab8, { y: 1.07, m, n: 0.14, ns: 3 }));
    C.push(part(new THREE.BoxGeometry(0.22, 0.6, 0.22), 0x9a8a7a, { x: -0.5, y: 1.6, z: -0.3, m }));
    P.push(...C);
    [-0.45, 0.62].forEach((dx) => G.push(part(new THREE.BoxGeometry(0.24, 0.22, 0.04), 0xffe2a8, { x: dx, y: 0.68, z: 0.645, m, n: 0 })));
    const al2 = Math.atan2(0.78, 0.8), T = [];
    for (const d of [0.3, 0.64]) for (const px of [-0.63, -0.21, 0.21, 0.63]) {
      const gg = new THREE.BoxGeometry(0.36, 0.03, 0.3); gg.rotateX(al2);
      gg.translate(px, 1.07 + 0.78 - d * Math.sin(al2) + 0.03 * Math.cos(al2), d * Math.cos(al2) + 0.03 * Math.sin(al2)); gg.applyMatrix4(m); T.push(gg);
    }
    const tm = new THREE.Mesh(mergeAll(T), tileMat); tm.castShadow = true; root.add(tm);
  }
  KEEP_CLEAR.push([SC.x, SC.z, 1.25]);

  // the old furnace house at the foot of the hill, where fuel is burned (#171; it was a kiln, but a kiln fires
  // bricks and pots rather than making power): a brick house with a slate roof, a tall chimney and a glowing furnace door
  const KL = V3(-22.6, 0, 11.2), klRot = 0.75;
  const kiln = new THREE.Group(); kiln.position.set(KL.x, H(KL.x, KL.z) - 0.02, KL.z); kiln.rotation.y = klRot; kiln.scale.setScalar(0.9); root.add(kiln);
  { const K = [];
    K.push(part(new THREE.BoxGeometry(1.8, 0.4, 1.4), 0x9a8a7a, { y: -0.12, n: 0.1 }));                               // its stone footing, into the slope
    K.push(part(new THREE.BoxGeometry(1.7, 1.15, 1.3), BRICK, { y: 0.575, n: 0.14, ns: 4 }));
    for (let r = 0; r < 3; r++) K.push(part(new THREE.BoxGeometry(1.72, 0.03, 1.32), 0x9a6a54, { y: 0.3 + r * 0.33 }));   // brick courses
    const tri = new THREE.Shape(); tri.moveTo(-1.0, 0); tri.lineTo(1.0, 0); tri.lineTo(0, 0.6); tri.lineTo(-1.0, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.5, bevelEnabled: false }); rg.translate(0, 0, -0.75);
    K.push(part(rg, 0x6f6a72, { y: 1.15, n: 0.12, ns: 3 }));                                                           // slate roof
    K.push(part(new THREE.BoxGeometry(0.42, 3.6, 0.42), 0xa6735c, { x: 0.55, y: 1.65, z: -0.35, n: 0.12 }));             // the tall chimney
    K.push(part(new THREE.BoxGeometry(0.52, 0.14, 0.52), 0x7a5444, { x: 0.55, y: 3.48, z: -0.35 }));
    K.push(part(new THREE.BoxGeometry(0.62, 0.66, 0.06), 0x3a3230, { y: 0.33, z: 0.66 }));                              // the furnace door's iron frame
    K.push(part(new THREE.BoxGeometry(0.7, 0.08, 0.1), 0x4c5a55, { y: 0.7, z: 0.68 }));
    bake(K, kiln); }
  const kilnMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a) });
  { const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.05), kilnMat); mouth.position.set(0, 0.3, 0.68); kiln.add(mouth);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.04), glow(0xffd890, 2.2)); win.position.set(-0.58, 0.78, 0.66); kiln.add(win); }
  const kilnLight = new THREE.PointLight(0xff9a4a, 0, 4, 2); kilnLight.position.set(0, 0.4, 1.2); kiln.add(kilnLight);
  const CHIMNEY = new THREE.Vector3(0.55, 3.6, -0.35).applyMatrix4(new THREE.Matrix4().compose(kiln.position, kiln.quaternion, kiln.scale));
  KEEP_CLEAR.push([KL.x, KL.z, 1.3]);
  { // the heap of dark fuel beside it
    const rr = mulberry32(5), FX = KL.x + 1.3, FZ = KL.z + 0.7;
    for (let i = 0; i < 14; i++) { const a = rr() * 6.28, r = rr() * 0.55, h = (0.6 - r) * 0.75; P.push(part(new THREE.DodecahedronGeometry(0.14 + rr() * 0.07, 0), [0x3b3836, 0x2f2d2c, 0x45403c][i % 3], { x: FX + Math.cos(a) * r, y: H(FX, FZ) + Math.max(0.06, h * rr()), z: FZ + Math.sin(a) * r, n: 0.1 })); }
    KEEP_CLEAR.push([FX, FZ, 0.8]);
  }

  // ---------- the crossings ----------
  // the humped stone bridge over the stream's mouth, landing a little way onto the Shore's sand
  const bridgeCurve = (() => {
    // From the tip of the tongue straight across to the Shore's sand. The Shore's grey rocks lie in the water
    // between, so the bridge's feet stand clear of them and its hump carries it high over them; it passes
    // below the mangroves' lowest leaves and clear of their roots.
    const A = V3(-8.5, 0, 0.55), dir = V3(1, 0, 0), B = A.clone();
    for (let i = 0; i < 200 && ground(B.x, B.z) < SAND - 0.01; i++) B.addScaledVector(dir, 0.1);
    B.addScaledVector(dir, 0.35);
    const a = V3(A.x, H(A.x, A.z), A.z), b = V3(B.x, SAND, B.z), mid = a.clone().lerp(b, 0.5); mid.y += 1.55;
    return new THREE.QuadraticBezierCurve3(a, mid, b);
  })();
  { const len = bridgeCurve.getLength(), n = Math.max(6, Math.round(len / 0.24)), side = new THREE.Vector3(), tan = new THREE.Vector3(), up = V3(0, 1, 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = bridgeCurve.getPointAt(t); bridgeCurve.getTangentAt(t, tan); const ry = Math.atan2(tan.x, tan.z);
      const pm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.asin(tan.y), ry, 0, 'YXZ')).setPosition(p);
      P.push(part(new THREE.BoxGeometry(0.92, 0.2, 0.26), [STONE, 0xa79f8f, 0xc4bdad][i % 3], { y: -0.06, m: pm, n: 0.1 }));
      side.crossVectors(up, tan).normalize();
      [-1, 1].forEach((sd) => { const q = p.clone().addScaledVector(side, sd * 0.42); P.push(part(new THREE.BoxGeometry(0.1, 0.22, 0.26), 0xa79f8f, { x: q.x, y: q.y + 0.13, z: q.z, ry, n: 0.12 })); });
    }
    // its two feet
    const a = bridgeCurve.getPointAt(0), b = bridgeCurve.getPointAt(1), ry = Math.atan2(b.x - a.x, b.z - a.z);
    [a, b].forEach((q) => P.push(part(new THREE.BoxGeometry(0.95, 1.2, 0.5), 0xa79f8f, { x: q.x, y: q.y - 0.68, z: q.z, ry, n: 0.12 })));
  }
  // a signpost at the Mill's end of the bridge
  { const x = -9.12, z = 1.79, y = H(x, z);   // a step back from the track, so walkers pass it comfortably (#179)
    P.push(part(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 5), WOOD, { x, y: y + 0.47, z }));
    P.push(part(new THREE.BoxGeometry(0.42, 0.1, 0.03), PLANK, { x: x + 0.12, y: y + 0.82, z, ry: 0.2 }));
    P.push(part(new THREE.BoxGeometry(0.42, 0.1, 0.03), PLANK, { x: x - 0.08, y: y + 0.68, z, ry: -1.2 }));
    KEEP_CLEAR.push([x, z, 0.3]); }

  // ---------- the jetty and its rowing boat ----------
  { const J = JETTY, n = Math.round((J.z0 - J.z1) / 0.26);
    for (let i = 0; i <= n; i++) {
      const z = lerp(J.z0, J.z1, i / n);
      P.push(part(new THREE.BoxGeometry(1.05, 0.06, 0.22), [PLANK, 0xa98762, 0x9f7e5a][i % 3], { x: J.x, y: J.top, z, ry: (i % 2 ? 0.02 : -0.02), n: 0.1 }));
      if (i % 4 === 0 || i === n) [-0.5, 0.5].forEach((dx) => P.push(part(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 5), DARKWOOD, { x: J.x + dx, y: J.top - 1.05, z })));
    }
    // a bollard with a coil of rope at the far end, and a lantern on a post
    P.push(part(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 7), 0x4c5a55, { x: J.x - 0.38, y: J.top + 0.15, z: J.z1 + 0.35 }));
    P.push(part(new THREE.TorusGeometry(0.1, 0.03, 4, 10), ROPE, { x: J.x - 0.38, y: J.top + 0.06, z: J.z1 + 0.35, rx: Math.PI / 2 }));
    P.push(part(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 5), 0x4c5a55, { x: J.x + 0.42, y: J.top + 0.4, z: J.z1 + 0.15 }));
    G.push(part(new THREE.SphereGeometry(0.07, 8, 6), 0xffe2a8, { x: J.x + 0.42, y: J.top + 0.84, z: J.z1 + 0.15, n: 0 }));
    KEEP_CLEAR.push([J.x, J.z0, 0.8]);
  }
  // the rowing boat, tied up alongside the jetty on its west side; it rides the town's own waves
  const rowboat = new THREE.Group(); rowboat.position.set(JETTY.x - 1.15, 0, JETTY.z1 + 0.75); rowboat.rotation.y = Math.PI / 2; root.add(rowboat);
  { const sh = new THREE.Shape(); sh.moveTo(-0.55, 0.0); sh.lineTo(0.5, 0.0); sh.lineTo(0.72, 0.22); sh.lineTo(-0.62, 0.22); sh.lineTo(-0.55, 0.0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false }); hg.translate(0, -0.08, -0.21);
    const B = [part(hg, 0xe8a7b4, { n: 0.1 }), part(new THREE.BoxGeometry(1.02, 0.03, 0.36), PLANK, { y: 0.06 }), part(new THREE.BoxGeometry(0.12, 0.04, 0.38), PLANK, { x: -0.05, y: 0.13 })];
    [-1, 1].forEach((sd) => B.push(part(new THREE.BoxGeometry(0.9, 0.025, 0.04), WOOD, { x: 0.05, y: 0.16, z: sd * 0.2, ry: sd * 0.12 })));     // the oars, shipped along its sides
    bake(B, rowboat); }
  const ropeLine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 3), new THREE.MeshLambertMaterial({ color: ROPE })); root.add(ropeLine);
  const BOLLARD = V3(JETTY.x - 0.38, JETTY.top + 0.2, JETTY.z1 + 0.35);

  // ---------- lamps along the track, lit at night ----------
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffc56b, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const lamps = [], lampSpots = [];
  const lampPost = (x, z, lit, y = H(x, z)) => {
    P.push(part(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 6), 0x4c5a55, { x, y: y + 0.6, z }), part(new THREE.ConeGeometry(0.13, 0.12, 6), 0x4c5a55, { x, y: y + 1.32, z }));
    G.push(part(new THREE.BoxGeometry(0.12, 0.14, 0.12), 0xffd27a, { x, y: y + 1.2, z, n: 0 }));
    if (lit) { const l = new THREE.PointLight(0xffc56b, 0, 4.5, 2); l.position.set(x, y + 1.1, z); root.add(l); lamps.push(l); }
    lampSpots.push([x, z]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), poolMat); m.position.set(x, y + 0.06, z); m.renderOrder = 2; root.add(m);
    KEEP_CLEAR.push([x, z, 0.25]);
  };
  // beside the track on its uphill side, 1.0 from its middle (0.6 clear of the cart), away from where the cart turns
  [[0.12, true], [0.24, false], [0.58, false], [0.78, true]].forEach(([u, lit]) => {
    const i = Math.round(u * (trackPts.length - 1)), p = trackPts[i], q = trackPts[Math.min(trackPts.length - 1, i + 1)], a = trackPts[Math.max(0, i - 1)];
    const tx = q.x - a.x, tz = q.z - a.z, L = Math.hypot(tx, tz), up = tx / L > 0 ? 1 : -1;   // the side away from the stream
    lampPost(p.x - tz / L * 1.0 * up, p.z + tx / L * 1.0 * up, lit);
  });
  // a street lamp at the Shore end of the bridge, on the Shore's sand, lights its stones at night (#154)
  { const q = bridgeCurve.getPointAt(1); lampPost(q.x + 0.15, q.z - 0.6, true, SAND); }
  // a small lantern on a post at the bridge's Mill end
  // a small lantern at the Mill end of the bridge (a street lamp stands at the Shore end, below)
  [bridgeCurve.getPointAt(0)].forEach((q, i) => {
    const x = q.x + (i ? 0.15 : -0.15), z = q.z + (i ? -0.6 : 0.6), y = i ? SAND : H(x, z);
    P.push(part(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 5), 0x4c5a55, { x, y: y + 0.27, z }));
    G.push(part(new THREE.SphereGeometry(0.07, 8, 6), 0xffe2a8, { x, y: y + 0.6, z, n: 0 }));
  });

  // ---------- trees, rocks, grass and flowers ----------
  const TREES = [[-23.9, 3.6, 1.0], [-24.7, 9.6, 1.1], [-14.0, 10.6, 1.0], [-14.4, 6.6, 0.9], [-16.0, 2.2, 0.85]];
  TREES.forEach(([x, z, s], k) => {
    const y = H(x, z);
    P.push(part(new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 0.7 * s, 6), DARKWOOD, { x, y: y + 0.35 * s, z }));
    P.push(part(new THREE.IcosahedronGeometry(0.55 * s, 0), [0x7fae5e, 0x6e9e55, 0x8fbb6c][k % 3], { x, y: y + 1.0 * s, z, n: 0.14 }));
    P.push(part(new THREE.IcosahedronGeometry(0.38 * s, 0), [0x8fbb6c, 0x7fae5e, 0x9cc479][k % 3], { x: x + 0.25 * s, y: y + 1.3 * s, z: z - 0.1 * s, n: 0.14 }));
    KEEP_CLEAR.push([x, z, 0.35]);
  });
  { const rr = mulberry32(19);   // grey rocks on the sandy bank, as on the Shore and the Harbour
    for (let i = 0, made = 0; i < 400 && made < 11; i++) {
      const p = edge[Math.floor(rr() * edge.length)], x = p[0] + (rr() - 0.5) * 0.4, z = p[1] + (rr() - 0.5) * 0.4, d = depthIn(x, z);
      if (d < 0.05 || d > 0.6 || x > -9.5 || (Math.abs(x - JETTY.x) < 1.8 && z < 3.2)) continue;      // not on the tongue nor by the jetty
      P.push(part(new THREE.DodecahedronGeometry(0.22 + rr() * 0.22, 0), [0x9a9a92, 0xa9a69c, 0x8c8c86][made % 3], { x, y: H(x, z) + 0.05, z, sy: 0.7, n: 0.12 })); made++;
    } }
  { const rr = mulberry32(23);
    for (let i = 0; i < 900; i++) {
      const x = -26 + rr() * 19, z = -0.6 + rr() * 15;
      if (depthIn(x, z) < 1.05 || near(x, z, streamPts, 0.42) || near(x, z, trackPts, 0.32) || near(x, z, doorPts, 0.3) || near(x, z, [SPRING], 0.62) || KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
      const y = H(x, z);
      P.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55][i % 3], { x, y: y + 0.07, z }));
      if (i % 9 === 0) P.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i % 4], { x: x + 0.1, y: y + 0.12, z }));
    } }

  // flour sacks by the miller, at the hill's foot on the town side
  const MILLER = V3(-21.6, 0, 9.7);
  // three plump sacks with tied necks, two standing and one lying down, so they read as sacks, not people (#166)
  const sack = (x, z, lying, ry) => {
    const y = H(x, z), m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lying ? Math.PI / 2 : 0, ry, 0, 'YXZ')).setPosition(x, y + (lying ? 0.15 : 0.16), z);
    P.push(part(new THREE.SphereGeometry(0.18, 8, 6), SACK, { sy: 0.9, m, n: 0.14, ns: 6 }));
    P.push(part(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 6), SACK, { y: 0.18, m, n: 0.14 }));
    P.push(part(new THREE.TorusGeometry(0.055, 0.016, 3, 8), ROPE, { y: 0.2, rx: Math.PI / 2, m }));
    P.push(part(new THREE.ConeGeometry(0.06, 0.07, 5), SACK, { y: 0.27, rx: Math.PI, m }));
  };
  sack(MILLER.x + 0.5, MILLER.z - 0.15, false, 0.3); sack(MILLER.x + 0.82, MILLER.z + 0.05, false, -0.4); sack(MILLER.x + 0.62, MILLER.z + 0.38, true, 0.9);

  bake(P, root);
  bake(G, root, { mat: glow(0xffd890, 2.2), cast: false, receive: false });

  // ---------- the people and the animals ----------
  // the Millwright, at the front edge of the flat hilltop, just beyond the ring the cart walks round the windmill
  const keeper = makeMillwright(1);
  const KP = V3(WM.x + Math.sin(FACE) * 2.8, 0, WM.z + Math.cos(FACE) * 2.8); KP.y = H(KP.x, KP.z);
  keeper.g.position.copy(KP); keeper.g.rotation.y = FACE - 0.2; root.add(keeper.g);
  const sparks = points(24, 0xffe3a0, 5, { add: true, atten: false, opacity: 0 }); keeper.g.add(sparks.p);
  const sr = mulberry32(37), sparkSeed = Array.from({ length: 24 }, () => [sr() * 6.28, 0.4 + sr() * 0.7, 0.3 + sr() * 1.7, 0.4 + sr() * 0.8]);
  let sparkOn = 0;
  // the boatman, sitting in the rowing boat at the jetty, waiting to row folk across to the Harbour (#155)
  const boatman = makeVillager(0x5d7f86, 0x3b2f2a, { hat: true }); boatman.scale.setScalar(0.62); boatman.position.set(-0.12, -0.02, 0); boatman.rotation.y = -Math.PI / 2; rowboat.add(boatman);
  // the watermiller at the watermill's door, on the far bank (#158)
  watermill.updateMatrixWorld(true);
  const WMILLER = watermill.localToWorld(V3(0.25, 0, 1.05)); WMILLER.y = H(WMILLER.x, WMILLER.z);
  const watermiller = makeVillager(0xe8c27a, 0x6b4532, { scarf: 0x9cc4b8 }); watermiller.scale.setScalar(0.88); watermiller.position.copy(WMILLER); watermiller.rotation.y = wRot + 0.5; root.add(watermiller);
  // the miller beside his sacks
  // a blue coat and a white scarf dusted with flour, so he stands apart from his sacks (#166)
  const miller = makeVillager(0x8fa3b8, 0x8a7360, { scarf: 0xf3efe6 }); miller.scale.setScalar(0.9); miller.position.set(MILLER.x, H(MILLER.x, MILLER.z), MILLER.z); miller.rotation.y = 0.6; root.add(miller);

  // Short walks for the miller and the watermiller (#168). Each walks a straight beat between two spots, pauses,
  // and walks back, turning smoothly. The miller's beat runs from beside his sacks up the hill, ending 2.7 from the
  // windmill's middle (the cart's loop reaches 2.1); the watermiller's runs along his own bank, kept 0.55 or more
  // from the stream's middle, on the grass and clear of the trees. Both ends are checked here as the town is built.
  const walker = (fig, A, B, speed, pause, faceA, faceB, phase, leanAtA = 0) => {
    fig.rotation.order = 'YXZ';
    const L = Math.hypot(B.x - A.x, B.z - A.z), walk = L / speed, cycle = 2 * walk + 2 * pause, go = Math.atan2(B.x - A.x, B.z - A.z);
    let yaw = faceA, lean = 0;
    return (t, dt) => {
      const u = (t + phase) % cycle; let k, face, moving = true, bend = 0;
      if (u < pause) { k = 0; face = faceA; moving = false; bend = leanAtA * Math.sin(Math.min(1, u / pause) * Math.PI); }
      else if (u < pause + walk) { k = smooth((u - pause) / walk); face = go; }
      else if (u < 2 * pause + walk) { k = 1; face = faceB; moving = false; }
      else { k = 1 - smooth((u - 2 * pause - walk) / walk); face = go + Math.PI; }
      const x = A.x + (B.x - A.x) * k, z = A.z + (B.z - A.z) * k;
      fig.position.set(x, H(x, z) + (moving ? Math.abs(Math.sin(t * 7)) * 0.03 : 0), z);
      yaw += Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)) * Math.min(1, dt * 4); lean += (bend - lean) * Math.min(1, dt * 3);
      fig.rotation.set(lean, yaw, 0);
    };
  };
  const MILLER_B = V3(-22.4, 0, 8.9);
  const millerWalk = walker(miller, MILLER, MILLER_B, 0.32, 3.2, Math.atan2(0.6, -0.1), Math.atan2(-0.6, 0.8), 0, 0.45);
  // the watermiller's beat: the longest clear stroll from his door (up to 1.6), trying every direction; each step
  // stays on the grass, 0.55 or more from the stream's middle, 0.95 from the watermill's middle and 0.7 from trees
  let WM_B = WMILLER.clone();
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2; let last = null;
    for (let r = 0.1; r <= 1.6; r += 0.05) {
      const q = V3(WMILLER.x + Math.cos(a) * r, 0, WMILLER.z + Math.sin(a) * r);
      if (depthIn(q.x, q.z) < 1.05 || streamPts.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 0.55) || Math.hypot(q.x - WHOUSE.x, q.z - WHOUSE.z) < 0.95 || TREES.some(([tx, tz]) => Math.hypot(tx - q.x, tz - q.z) < 0.7)) break;
      last = q;
    }
    if (last && last.distanceTo(WMILLER) > WM_B.distanceTo(WMILLER)) WM_B = last;
  }
  const towardStream = Math.atan2(WP.x - WHOUSE.x, WP.z - WHOUSE.z);
  const watermillerWalk = walker(watermiller, WMILLER, WM_B, 0.28, 3.6, wRot + 0.5, towardStream, 4.5);

  // the donkey and cart. Its route, checked against everything near it: up the track from where the tongue of
  // land is widest, once round the windmill at 1.75 from its middle (the tower's base is 0.9; the Millwright,
  // 2.8 away, the miller and the stream's spring further; the sails sweep above the cart), back down the
  // track, and round a loop on the open grass at the bottom before going up again. It never turns on the spot.
  const donkey = new THREE.Group(); donkey.name = 'donkey'; root.add(donkey);
  const donkeyBody = new THREE.Group(); donkey.add(donkeyBody);
  const donkeyRear = new THREE.Group(); donkeyRear.position.set(0.22, 0.3, 0); donkeyBody.add(donkeyRear);
  { const D = 0x8f8378, Q = [], R = [];
    Q.push(part(new THREE.CapsuleGeometry(0.13, 0.3, 3, 7), D, { x: 0.38, y: 0.42, rz: Math.PI / 2, n: 0.1 }));
    [[0.52, 0.08], [0.52, -0.08]].forEach(([dx, dz]) => Q.push(part(new THREE.CylinderGeometry(0.03, 0.025, 0.32, 5), D, { x: dx, y: 0.16, z: dz })));
    Q.push(part(new THREE.CapsuleGeometry(0.07, 0.18, 3, 6), D, { x: 0.7, y: 0.6, rz: -0.9 }));
    Q.push(part(new THREE.SphereGeometry(0.07, 6, 5), 0xd8d0c4, { x: 0.82, y: 0.54, sx: 1.2 }));
    [-1, 1].forEach((s) => Q.push(part(new THREE.ConeGeometry(0.03, 0.2, 4), D, { x: 0.68, y: 0.8, z: s * 0.05, rz: 0.25, rx: s * 0.25 })));
    bake(Q, donkeyBody);
    [[0, 0.08], [0, -0.08]].forEach(([dx, dz]) => R.push(part(new THREE.CylinderGeometry(0.03, 0.025, 0.32, 5), D, { x: dx, y: -0.14, z: dz })));
    R.push(part(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 4), 0x5e5248, { x: -0.1, y: 0.12, rz: 0.6 }));
    bake(R, donkeyRear);
    const C = [part(new THREE.BoxGeometry(0.7, 0.2, 0.52), PLANK, { x: -0.38, y: 0.38, n: 0.14 })];
    [-1, 1].forEach((s) => { C.push(part(new THREE.TorusGeometry(0.2, 0.03, 4, 10), DARKWOOD, { x: -0.38, y: 0.22, z: s * 0.3 })); C.push(part(new THREE.BoxGeometry(0.75, 0.03, 0.03), WOOD, { x: 0.25, y: 0.42, z: s * 0.15 })); });
    [[0, 0], [0.16, 0.12], [-0.14, -0.1]].forEach(([dx, dz], i) => C.push(part(new THREE.CapsuleGeometry(0.1, 0.12, 3, 7), SACK, { x: -0.38 + dx, y: 0.6, z: dz, rz: Math.PI / 2 + (i - 1) * 0.2, n: 0.12, ns: 6 })));
    bake(C, donkey); }
  const cartPath = (() => {
    const up = trackPts.slice(Math.round(0.38 * (trackPts.length - 1)));
    const top = up[up.length - 1], ra = Math.atan2(top.z - WM.z, top.x - WM.x), R = 1.75, ring = [];
    for (let k = 1; k <= 11; k++) { const a = ra - k * (Math.PI * 2 / 12); ring.push(V3(WM.x + Math.cos(a) * R, 0, WM.z + Math.sin(a) * R)); }
    const down = up.slice().reverse();
    // the loop at the bottom, on the grass on the track's uphill side (the stream is on the other)
    const b = up[0], c = up[3], tx = c.x - b.x, tz = c.z - b.z, L = Math.hypot(tx, tz), nx = -tz / L, nz = tx / L, sgn = nz > 0 ? 1 : -1;
    const loop = [V3(b.x - tx / L * 0.5 + nx * sgn * 0.5, 0, b.z - tz / L * 0.5 + nz * sgn * 0.5), V3(b.x + nx * sgn * 1.15, 0, b.z + nz * sgn * 1.15), V3(b.x + tx / L * 0.7 + nx * sgn * 0.7, 0, b.z + tz / L * 0.7 + nz * sgn * 0.7)];
    const pts = [...up.filter((_, i) => i % 3 === 0), ...ring, ...down.filter((_, i) => i % 3 === 0 && i > 0), ...loop];
    return new THREE.CatmullRomCurve3(pts.map((p) => V3(p.x, 0, p.z)), true, 'centripetal');
  })();
  const cartLen = cartPath.getLength();
  let cartS = 0.1, donkeyWalk = 0;

  // a villager from the Shore strolls over the stone bridge and up the track to meet the donkey and cart (#179).
  // Route: from the Shore's sand, over the bridge's deck, then up the middle of the track to a meeting spot just
  // below the cart's turning loop, chosen so the donkey and cart pass no closer than 1.2. She waits there until the
  // cart has come by, turning to watch it, then walks home and rests on the sand a while before setting off again.
  const visitorFig = makeVillager(0xd99a8a, 0x4a3628, { scarf: 0xf5d36b }); visitorFig.scale.setScalar(0.88); root.add(visitorFig);
  const BRIDGE_ON = 0.04;
  const cartSamples = Array.from({ length: 240 }, (_, i) => cartPath.getPointAt(i / 240));
  const cartGap = (q) => Math.min(...cartSamples.map((c) => Math.hypot(c.x - q.x, c.z - q.z)));
  let meetI = 0;
  for (let i = 0; i < trackPts.length; i++) { if (cartGap(trackPts[i]) < 1.2) break; meetI = i; }
  const visitRoute = (() => {
    const R = [], b1 = bridgeCurve.getPointAt(1), b0 = bridgeCurve.getPointAt(0);
    R.push(V3(b1.x + 0.55, SAND, b1.z));                                                         // on the Shore's sand
    for (let k = 0; k <= 24; k++) { const q = bridgeCurve.getPointAt(1 - k / 24); R.push(V3(q.x, q.y + BRIDGE_ON, q.z)); }   // over the bridge
    for (let i = 0; i <= meetI; i++) { const q = trackPts[i]; if (Math.hypot(q.x - b0.x, q.z - b0.z) > 0.3) R.push(V3(q.x, H(q.x, q.z), q.z)); }
    return R;
  })();
  const vLen = visitRoute.slice(1).map((q, i) => q.distanceTo(visitRoute[i])), vTotal = vLen.reduce((x, y) => x + y, 0);
  const visitAt = (u) => { let d = clamp(u, 0, 1) * vTotal, i = 0; while (i < vLen.length - 1 && d > vLen[i]) { d -= vLen[i]; i++; } return visitRoute[i].clone().lerp(visitRoute[i + 1], Math.min(1, d / vLen[i])); };
  const visit = { state: 'home', u: 0, t: 6, met: false, yaw: Math.PI / 2 };
  if (location.search.includes('debug')) {
    // the route checked on paper: its nearest approach to the lamps, the signpost, the trees and the cart's path
    const obst = [...lampSpots.map(([x, z]) => [x, z, 0.06, 'lamp']), [-9.12, 1.79, 0.05, 'signpost'], ...TREES.map(([x, z]) => [x, z, 0.35, 'tree'])];
    let worst = [9, '']; for (let k = 0; k <= 400; k++) { const q = visitAt(k / 400); for (const [x, z, r, n] of obst) { const g = Math.hypot(q.x - x, q.z - z) - r - 0.2; if (g < worst[0]) worst = [g, n]; } }
    console.log('bridge walker: nearest', worst[1], worst[0].toFixed(2), '| cart gap at the meeting spot', cartGap(visitRoute[visitRoute.length - 1]).toFixed(2), '| route', vTotal.toFixed(1));
  }

  // children rolling a hoop to and fro on the flat grass beside the cottage (clear of it, the trees and the track)
  const kids = [0xe3c65f, 0x9fc3e0].map((c) => { const g = makeVillager(c, 0x5a3c2e); g.scale.setScalar(0.62); root.add(g); return g; });
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 4, 14), new THREE.MeshLambertMaterial({ color: 0xc46f63 })); root.add(hoop);
  // birds riding the wind high over the hill, and butterflies over the grass
  const bird = () => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xf6f6f0 }); const w = [-1, 1].map((s) => { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.12), m); b.position.x = s * 0.2; p.add(b); g.add(p); return p; }); g.userData.w = w; root.add(g); return g; };
  const birds = [0, 1, 2].map(bird);
  // butterflies flutter above head height, so they never meet the children or the cart
  const flutters = [[-16.6, 8.0, 0xf5d36b], [-23.2, 8.6, 0xe8a7b4], [-17.4, 12.0, 0xb7a3d6]].map(([x, z, c]) => {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    const w = [-1, 1].map((s) => { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.CircleGeometry(0.07, 5), m); b.rotation.x = -Math.PI / 2; b.position.x = s * 0.07; p.add(b); g.add(p); return p; });
    g.userData = { w, x, z, a: Math.random() * 6 }; root.add(g); return g;
  });
  // smoke from the furnace house's chimney and the cottage's
  const smokeMat = () => new THREE.SpriteMaterial({ map: mistTex, color: 0xd9d6cc, transparent: true, opacity: 0, depthWrite: false });
  const smokes = [];
  const smokeFrom = (pos, n, size, rise) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(smokeMat()); root.add(s); smokes.push({ s, base: pos.clone(), p: i / n, size, rise }); } };
  smokeFrom(CHIMNEY, 7, 0.9, 3.0);
  smokeFrom(new THREE.Vector3(-0.5, 1.95, -0.3).applyMatrix4(scM), 4, 0.5, 1.6);

  // the sunbathing cat: curled on the grass in front of the cottage, it follows a patch of sunshine along the
  // front of the house (#152). Its walk runs parallel to the wall, 1.35 out from the cottage's middle,
  // clear of the doorstep, the children's hoop and the trees.
  const FRONT = V3(Math.sin(scRot), 0, Math.cos(scRot)), ALONG = V3(Math.cos(scRot), 0, -Math.sin(scRot));
  const catAt = (u) => { const p = SC.clone().addScaledVector(FRONT, 1.35).addScaledVector(ALONG, u); p.y = H(p.x, p.z); return p; };
  const cat = new THREE.Group(); cat.name = 'suncat'; root.add(cat);
  const catBody = new THREE.Group(); cat.add(catBody);
  { const C = 0xd99a5c;
    bake([part(new THREE.CapsuleGeometry(0.08, 0.12, 3, 6), C, { y: 0.09, rz: Math.PI / 2 }), part(new THREE.TorusGeometry(0.1, 0.022, 4, 8, Math.PI), 0xc4824a, { x: -0.12, y: 0.05, rx: Math.PI / 2 })], catBody); }
  const catHead = new THREE.Group(); catHead.position.set(0.14, 0.12, 0); catBody.add(catHead);
  bake([part(new THREE.SphereGeometry(0.075, 7, 6), 0xd99a5c, {}), ...[-1, 1].map((s) => part(new THREE.ConeGeometry(0.03, 0.06, 4), 0xc4824a, { x: 0.01, y: 0.07, z: s * 0.045 }))], catHead);
  const sunPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff1c0, map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(sunPatch);

  // the frog on its stone at the stream's edge, beside the wheel
  const FROG_HOME = WP.clone().add(WT.clone().multiplyScalar(0.75)).add(V3(-WT.z, 0, WT.x).multiplyScalar(0.38)); FROG_HOME.y = H(FROG_HOME.x, FROG_HOME.z);
  P.length = 0;
  const frogStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: 0x9a9a92, flatShading: true }));
  frogStone.position.copy(FROG_HOME).add(V3(0, 0.02, 0)); frogStone.scale.y = 0.6; root.add(frogStone);
  const frog = new THREE.Group(); frog.name = 'frog'; root.add(frog);
  bake([part(new THREE.SphereGeometry(0.07, 7, 5), 0x7fae5e, { y: 0.05, sx: 1.2, sy: 0.75 }), ...[-1, 1].map((s) => part(new THREE.SphereGeometry(0.025, 5, 4), 0xe9f0d0, { x: 0.05, y: 0.1, z: s * 0.035 })),
    ...[-1, 1].map((s) => part(new THREE.SphereGeometry(0.035, 5, 4), 0x6e9e55, { x: -0.05, y: 0.025, z: s * 0.06, sx: 1.4 }))], frog);
  const frogSit = FROG_HOME.clone().add(V3(0, 0.08, 0));

  // flour puffs from the gust, and ripples on the stream
  const flour = points(18, 0xfffaf0, 6, { atten: false }); root.add(flour.p); flour.p.visible = false;
  const flourSeed = Array.from({ length: 18 }, (_, i) => [Math.sin(i * 2.4) * 0.6, 0.6 + (i % 5) * 0.22, Math.cos(i * 1.7) * 0.6, i * 0.4]);
  const ripples = [];
  const ripple = (pos, size) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.12, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); m.position.copy(pos); root.add(m); ripples.push({ m, age: 0, size }); };

  // ---------- tap areas: the keeper, and the five surprises ----------
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (geo, name, pos, go) => { const m = new THREE.Mesh(geo, hitMat); m.position.copy(pos); if (go) m.userData.go = go; else m.userData.surprise = name; root.add(m); return m; };
  const sailCentre = V3(0, 2.25, 0.68).applyAxisAngle(V3(0, 1, 0), FACE).multiplyScalar(WM_S).add(WM);
  const hits = [
    hit(new THREE.SphereGeometry(1.0, 8, 6), 'gust', sailCentre),
    hit(new THREE.SphereGeometry(0.45, 8, 6), 'vane', V3(WM.x, WM.y + 3.45 * WM_S, WM.z)),
    hit(new THREE.SphereGeometry(0.75, 8, 6), 'frog', WP.clone().setY(WP.y + 0.4)),
    hit(new THREE.SphereGeometry(0.8, 8, 6), 'donkey', V3()),
    hit(new THREE.SphereGeometry(0.75, 8, 6), 'suncat', catAt(-0.5).setY(catAt(-0.5).y + 0.3))
  ];
  const donkeyHit = hits[3];
  // tapping the Millwright chooses the Mill, and once it is chosen leads up the hill into her lesson
  // (#308: her tap area hugs her body; a big ball round her used to cover the windmill's tower standing behind her)
  hits.push(hit(new THREE.CapsuleGeometry(0.42, 0.8, 3, 8), null, KP.clone().setY(KP.y + 0.8), 'mill'));
  // tapping the windmill's tower goes inside, where the quiz happens. Only its lower part, below the sails'
  // own tap area (the gust), so a tap on the sails still sets them spinning.
  hits.push(hit(new THREE.CylinderGeometry(0.85, 0.95, 1.25, 10), null, V3(WM.x, WM.y + 0.6, WM.z), 'windmill'));

  // ---------- the surprises ----------
  const clock = { gust: -1, frog: -1, donkey: -1, vane: -1, suncat: -1 };
  const LENGTH = { gust: 6, frog: 9.5, donkey: 6, vane: 5, suncat: 8.5 };
  const pace = reduced ? 0.6 : 1;
  function surprise(name) {
    if (!(name in clock) || clock[name] >= 0) return false;
    clock[name] = 0;
    if (name === 'frog') frogRide = null;
    return true;
  }
  let sailAngle = 0, sailSpeed = 0.9, vaneAngle = 0.6, wheelAngle = 0, frogRide = null, sitDown = 0;

  // ---------- the moving parts ----------
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function update(t, dt, look) {
    const lp = dt * pace, sp = reduced ? 0.35 : 1;
    for (const k in clock) if (clock[k] >= 0) { clock[k] += lp; if (clock[k] > LENGTH[k]) clock[k] = -1; }
    const night = look.night;
    // the sails turn with the breeze; the gust spins them wildly, then they ease back
    const g = clock.gust, gustK = g < 0 ? 0 : g < 0.6 ? smooth(g / 0.6) : g < 2.2 ? 1 : 1 - smooth((g - 2.2) / 3.4);
    sailSpeed = 0.9 + gustK * 5.5;
    sailAngle -= dt * sailSpeed * sp; sails.rotation.z = sailAngle;
    flour.p.visible = g >= 0.4 && g < 4.6;
    if (flour.p.visible) {
      const k = (g - 0.4) / 4.2, door = tmp.set(Math.sin(FACE) * 0.8, 0.6, Math.cos(FACE) * 0.8).multiplyScalar(WM_S).add(WM);
      for (let i = 0; i < 18; i++) { const [x, h, z, p] = flourSeed[i]; flour.arr[i * 3] = door.x + x * k * 2.2 + Math.sin(t * 2 + p) * 0.08 + k * 1.2; flour.arr[i * 3 + 1] = door.y + h * k * 1.6; flour.arr[i * 3 + 2] = door.z + z * k * 2.2 + k * 1.2; }
      flour.geo.attributes.position.needsUpdate = true; flour.p.material.opacity = 0.9 * (1 - k);
    }
    // the weathervane points into the breeze, and spins every which way when tapped
    const v = clock.vane;
    if (v < 0) vaneAngle += (0.6 + Math.sin(t * 0.3) * 0.15 - vaneAngle) * Math.min(1, dt * 2);
    else if (v < 2.2) vaneAngle += dt * (14 - v * 4) * sp;
    else if (v < 4.2) { if (Math.floor(v * 2.5) !== Math.floor((v - lp) * 2.5)) vaneAngle += (Math.sin(v * 37) * 2.4); }
    else vaneAngle += (0.6 - vaneAngle % (Math.PI * 2)) * Math.min(1, dt * 3);
    vane.rotation.y = vaneAngle;
    // the rowing boat rides the waves, held by its rope
    rowboat.position.y = wave(rowboat.position.x, rowboat.position.z, t) + 0.12;
    rowboat.rotation.z = Math.cos(rowboat.position.x * 0.35 + t * 0.9) * 0.03;
    { const bow = tmp.set(0.55, 0.18, 0).applyMatrix4(rowboat.matrixWorld), dd = tmp2.copy(BOLLARD).sub(bow), len = dd.length();
      ropeLine.position.copy(bow).addScaledVector(dd, 0.5); ropeLine.scale.set(1, len, 1); ropeLine.quaternion.setFromUnitVectors(V3(0, 1, 0), dd.normalize()); }
    // the waterwheel always turns, because the stream keeps running
    const wStep = dt * 1.2 * sp; wheelAngle -= wStep; wheel.rotation.z = wheelAngle;
    streamMat.color.set(look.water).lerp(new THREE.Color(0xffffff), 0.12 * (1 - night));

    // the frog: hops onto the wheel, rides it all the way round, hops off with a plop and back to its stone
    const f = clock.frog;
    if (f < 0) { frog.position.copy(frogSit); frog.rotation.set(0, wRot + Math.PI, 0); frog.scale.setScalar(1); }
    else {
      const paddle = (a) => wheel.localToWorld(tmp2.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.08));
      if (f < 0.7) {
        if (!frogRide) { frogRide = { a: -wheelAngle - Math.PI / 2 + 0.5, turned: 0 }; }
        const to = paddle(frogRide.a), k = smooth(f / 0.7); frog.position.copy(frogSit).lerp(to, k); frog.position.y += Math.sin(k * Math.PI) * 0.35;
      } else if (frogRide.turned < Math.PI * 2) {
        frogRide.turned += wStep; frog.position.copy(paddle(frogRide.a)); frog.position.y += 0.05; frog.rotation.z = wheelAngle;
        clock.frog = Math.min(f, 6.9);
      } else if (f < 7.5) {
        if (!frogRide.off) { frogRide.off = frog.position.clone(); frogRide.splash = WP.clone().add(WT.clone().multiplyScalar(-0.55)); frogRide.splash.y = WP.y + 0.04; clock.frog = 7.0; }
        const k = smooth((clock.frog - 7.0) / 0.5); frog.position.copy(frogRide.off).lerp(frogRide.splash, k); frog.position.y += Math.sin(k * Math.PI) * 0.3; frog.rotation.z = 0;
        if (k >= 0.99 && !frogRide.plopped) { frogRide.plopped = true; ripple(frogRide.splash, 1.6); }
      } else {
        const k = smooth(Math.min(1, (f - 7.5) / 1.4)); frog.position.copy(frogRide.splash).lerp(frogSit, k); frog.position.y += Math.abs(Math.sin(k * Math.PI * 3)) * 0.12; frog.scale.setScalar(k < 0.15 ? 0.6 + k * 2.6 : 1);
      }
    }
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.age += lp; const k = r.age / 1.6; r.m.scale.setScalar(1 + k * r.size * 2.5); r.m.material.opacity = 0.8 * (1 - k); if (k >= 1) { root.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); ripples.splice(i, 1); } }

    // the donkey and cart: plods round its route, and sits down and won't budge when tapped
    const d = clock.donkey; sitDown = d < 0 ? Math.max(0, sitDown - dt * 2) : d < 0.6 ? smooth(d / 0.6) : d < 3.8 ? 1 : 1 - smooth((d - 3.8) / 1.2);
    const moving = d < 0 || d > 5.2 ? 1 : 0;
    donkeyWalk += (moving - donkeyWalk) * Math.min(1, dt * 2);
    cartS = (cartS + dt * 0.22 * sp * donkeyWalk / cartLen) % 1;
    cartPath.getPointAt(cartS, tmp); cartPath.getTangentAt(cartS, tmp2);
    // the donkey and cart lean with the slope, so neither sinks into the hill nor floats off it
    const fx = tmp.x + tmp2.x * 0.6, fz = tmp.z + tmp2.z * 0.6, bx = tmp.x - tmp2.x * 0.6, bz = tmp.z - tmp2.z * 0.6, hf = H(fx, fz), hb = H(bx, bz);
    donkey.position.set(tmp.x, (hf + hb) / 2 + 0.02, tmp.z); donkey.rotation.set(0, Math.atan2(-tmp2.z, tmp2.x), Math.atan2(hf - hb, 1.2), 'YXZ');
    donkeyBody.position.y = donkeyWalk * Math.abs(Math.sin(t * 6)) * 0.02;
    donkeyRear.rotation.z = sitDown * 0.9; donkeyRear.position.y = 0.3 - sitDown * 0.12; donkeyBody.rotation.z = sitDown * 0.18;
    donkeyHit.position.copy(donkey.position).add(V3(0, 0.45, 0));

    // the children and their hoop, to and fro
    const s = Math.sin(t * 0.35 * sp), hx = -15.2 + s * 0.7, hz = 9.0 - s * 0.26, dir = Math.cos(t * 0.35 * sp) >= 0 ? 1 : -1;
    hoop.position.set(hx, H(hx, hz) + 0.16, hz); hoop.lookAt(hx + 0.3, hoop.position.y, hz + 0.8); hoop.rotateZ(-t * 3 * sp * dir);
    kids.forEach((k, i) => { const kx = hx - dir * 0.8 * (0.45 + i * 0.4), kz = hz + dir * 0.3 * (0.45 + i * 0.4) + 0.18 - i * 0.12; k.position.set(kx, H(kx, kz) + Math.abs(Math.sin(t * 6 + i)) * 0.03, kz); k.lookAt(kx + dir * 0.8, k.position.y, kz - dir * 0.3); });

    // birds and butterflies
    birds.forEach((b, i) => { const a = t * 0.22 * sp + i * 2.1; b.position.set(HILL.x + Math.cos(a) * (3.4 + i * 0.6), 8.2 + i * 0.5 + Math.sin(a * 2) * 0.2, HILL.z + Math.sin(a) * (2.8 + i * 0.4)); b.rotation.set(0, -a, Math.sin(a) * 0.3); b.userData.w.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 5 + i) * 0.35; }); });
    flutters.forEach((fl, i) => { const u = fl.userData; u.a += dt * 0.6 * sp; fl.position.set(u.x + Math.cos(u.a) * 0.6, H(u.x, u.z) + 1.1 + Math.sin(u.a * 3) * 0.12, u.z + Math.sin(u.a * 1.3) * 0.45); fl.rotation.y = -u.a; u.w.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.abs(Math.sin(t * 14 + i)) * 1.1; }); });

    // smoke curls from the chimneys (blue-grey at night, like the town's mist)
    smokes.forEach((o) => { const k = (o.p + t * 0.09 * sp) % 1; o.s.position.set(o.base.x + Math.sin(k * 5 + o.p * 9) * 0.2 + k * 0.5, o.base.y + k * o.rise, o.base.z - k * 0.3); o.s.scale.setScalar(o.size * (0.4 + k * 1.4)); o.s.material.opacity = Math.sin(k * Math.PI) * 0.6; o.s.material.color.set(night > 0.5 ? 0x8a97ab : 0xd9d6cc); });

    // the sunbathing cat follows a patch of sunshine along the front of the cottage, then settles back by the door
    const c = clock.suncat;
    let cu = -0.5, patchU = -0.5, patchOn = 0, walking = 0, back = false;
    if (c >= 0) {
      patchOn = Math.min(1, c / 0.6, (LENGTH.suncat - c) / 0.8);
      patchU = c < 6.5 ? -0.55 + 1.15 * smooth(Math.min(1, c / 6.0)) : 0.6;
      const target = Math.min(0.55, patchU - 0.1); cu = c < 0.8 ? -0.5 : lerp(-0.5, target, smooth(Math.min(1, (c - 0.8) / 5.2)));
      walking = (c > 0.8 && c < 6.0) || (c > 7.2 && c < 8.4) ? 1 : 0;
      if (c > 7.2) { cu = lerp(target, -0.5, smooth((c - 7.2) / 1.2)); back = true; }
    }
    cat.position.copy(catAt(cu)); cat.rotation.set(0, back ? scRot + Math.PI : scRot, 0);   // faces the sunshine, and faces home on the way back
    catBody.position.y = walking * Math.abs(Math.sin(t * 9)) * 0.015;
    catBody.scale.set(walking ? 1.15 : 1, walking ? 1.05 : 0.85, 1); catHead.rotation.z = walking ? 0 : -0.4;
    sunPatch.position.copy(catAt(patchU)).setY(catAt(patchU).y + 0.03); sunPatch.material.opacity = 0.75 * patchOn * (1 - night);
    // the sun-tiles glint in sunlight and go dark at night
    tileMat.color.set(night > 0.5 ? 0x1c2a38 : 0x34546f); tileMat.roughness = lerp(0.3, 0.85, night);
    tileMat.emissiveIntensity = (1 - night) * (0.05 + 0.04 * Math.sin(t * 1.3));

    // the keeper: her lantern flickers, her marker turns, and her sparks show while the Mill is chosen
    keeper.marker.position.y = 2.05 + Math.sin(t * 2.2) * 0.1; keeper.marker.rotation.y += dt * 1.5;
    keeper.light.intensity = 2.6 + Math.sin(t * 9) * 0.3 + Math.sin(t * 13) * 0.2;
    keeper.g.rotation.y = FACE - 0.2 + Math.sin(t * 0.4) * 0.25;
    keeper.body.position.y = Math.abs(Math.sin(t * 2)) * 0.02;
    sparkOn += ((chosen ? 1 : 0) - sparkOn) * Math.min(1, dt * 2.5);
    sparks.p.material.opacity = sparkOn; sparks.p.visible = sparkOn > 0.01;
    if (sparks.p.visible) { for (let i = 0; i < 24; i++) { const [a, r, h, spd] = sparkSeed[i]; const aa = a + t * spd * 0.5; sparks.arr[i * 3] = Math.cos(aa) * r; sparks.arr[i * 3 + 1] = (h + t * 0.25 * spd) % 2.2; sparks.arr[i * 3 + 2] = Math.sin(aa) * r; } sparks.geo.attributes.position.needsUpdate = true; }
    millerWalk(t, dt); watermillerWalk(t, dt);
    // the bridge walker: home on the sand, over the bridge, waits for the cart, and home again
    { const V = visit, spd = (reduced ? 0.2 : 0.34) / vTotal;
      if (V.state === 'home') { V.t -= dt; if (V.t <= 0) { V.state = 'go'; V.met = false; } }
      else if (V.state === 'go') { V.u += dt * spd; if (V.u >= 1) { V.u = 1; V.state = 'wait'; V.t = 0; } }
      else if (V.state === 'wait') { V.t += dt; const g = Math.hypot(donkey.position.x - visitorFig.position.x, donkey.position.z - visitorFig.position.z);
        if (g < 2.4) V.met = true; if ((V.met && g > 3.6) || V.t > 120) V.state = 'back'; }
      else if (V.state === 'back') { V.u -= dt * spd; if (V.u <= 0) { V.u = 0; V.state = 'home'; V.t = 14 + Math.random() * 10; } }
      const q = visitAt(V.u), walking = V.state === 'go' || V.state === 'back';
      visitorFig.position.set(q.x, q.y + (walking ? Math.abs(Math.sin(t * 7)) * 0.03 : 0), q.z);
      let want = V.yaw;
      if (walking) { const a2 = visitAt(V.u + (V.state === 'go' ? 0.01 : -0.01)); if (a2.distanceToSquared(q) > 1e-6) want = Math.atan2(a2.x - q.x, a2.z - q.z); }
      else if (V.state === 'wait') want = Math.atan2(donkey.position.x - q.x, donkey.position.z - q.z);
      else want = Math.atan2(-1, 0.3);                                                     // at home she looks out over the bridge
      V.yaw += Math.atan2(Math.sin(want - V.yaw), Math.cos(want - V.yaw)) * Math.min(1, dt * 3);
      // a little nod as the donkey goes by
      visitorFig.rotation.set(V.state === 'wait' && V.met ? Math.max(0, Math.sin(t * 3)) * 0.12 : 0, V.yaw, 0); }
    boatman.rotation.y = -Math.PI / 2 + Math.sin(t * 0.3) * 0.5;

    // lamps and the furnace glow at night
    lamps.forEach((l) => { l.intensity = 3.2 * night; });
    poolMat.opacity = 0.5 * night;
    kilnMat.color.set(0xff9a4a).multiplyScalar(0.9 + 1.4 * night + Math.sin(t * 7) * 0.08);
    kilnLight.intensity = 0.4 + 2.4 * night;
  }

  let chosen = false;
  return {
    root, sea, keeper, hits, surprise, update, setChosen(on) { chosen = on; },
    centre: V3(-20, GRASS, 8),
    // the "in the mist" label stays where it has always been, over the middle of the Mill's place on the map
    mistLabelAt: V3(-20, 4.5, 8), mistSpots: [],
    // choosing the Mill frames the hill and the tongue of land towards the Shore
    focusOff: V3(3.2, 0, -4.6), focusZoom: 0.95,   // (#308: a little lower on screen, so the windmill clears the plaque)
    keeperTagOff: V3(-1.7, 1.3, 0.3),   // (#308: beside her, not over the windmill standing just behind her)
    // the "Climb the hill" label floats over the slope on the town side; stepping into the windmill zooms to its tower
    goAt: V3(-16.6, 3.1, 5.4),
    homeAt: V3(WM.x, WM.y + 1.2, WM.z)
  };
}

// merge plain geometries that share one material
function mergeAll(list) {
  const pos = [], nor = [];
  list.forEach((g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return out;
}
