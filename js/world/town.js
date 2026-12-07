// The town of Mistelbrook: an isometric diorama of the Shore and its life.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mulberry32, lerp, clamp, smooth, ease, reduced, part, bake, glow, tubeArc, blob, slabGeo, inPoly, mistTex, points, isPhone, mixHex } from '../core/helpers.js';
import { makeKeeper, makeVillager, makeCrab } from '../core/characters.js';
import { createHarbourPlot } from '../districts/harbour/plot.js';
import { createMillPlot } from '../districts/mill/plot.js';
import { createCommonsPlot } from '../districts/commons/plot.js';

// lessons: the content of every district beyond the Shore, by id (the Harbour, the Mill, ...)
export function createTown({ renderer, getLook, mkTag, shore, districts, lessons = {} }) {
  const harbour = lessons.harbour;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd3e6df, 48, 95);
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  const target = new THREE.Vector3(-1, 0, 1.2);
  // where the camera rests: on tall screens it looks down from a little higher,
  // so the island fills more of the height instead of leaving empty sea
  const LAND_HOME = new THREE.Vector3(27, 25, 27);
  const TALL_HOME = new THREE.Vector3().setFromSpherical(new THREE.Spherical(LAND_HOME.length(), 0.8, Math.PI / 4));
  const home = LAND_HOME.clone();
  camera.position.copy(target).add(home); camera.lookAt(target);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minPolarAngle = 0.5; controls.maxPolarAngle = 1.15; controls.minZoom = 0.7; controls.maxZoom = 2.8; controls.rotateSpeed = 0.6;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x6b8f7a, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 2.1); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 80 });  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const sunCentre = new THREE.Vector3(), lastSunPos = new THREE.Vector3(14, 22, 9);

  const rng = mulberry32(11), R = (a, b) => a + rng() * (b - a), R0 = R;
  const statics = [], glows = [];

  // ground: sea floor, island base, mud, sand, grass
  const MUD_C = [-5.2, 5.0], MUD_R = 4.1;
  const MUD = blob(MUD_C[0], MUD_C[1], MUD_R, 20, 0.18, 5), SAND = blob(1.5, -1, 7.2, 26, 0.16, 7), GRASS = blob(2.2, -1.6, 5.7, 24, 0.14, 9);
  const TOP = { grass: 0.6, sand: 0.32, mud: -0.06, sea: -0.9 };
  // the height of the ground at any spot, so nothing floats or sinks
  const ground = (x, z) => inPoly(x, z, GRASS) ? TOP.grass : inPoly(x, z, SAND) ? TOP.sand : inPoly(x, z, MUD) ? TOP.mud : TOP.sea;
  const GREENS = [0x8fbb6c, 0x84b363, 0x9cc477, 0x7fae5e, 0x95c06f];
  statics.push(part(new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2), 0x3f7f86, { y: -3, n: 0.05, ns: 0.15 }));
  statics.push(part(slabGeo(blob(0.5, 0.5, 11.5, 28, 0.14, 3), TOP.sea, 1.6, 0.6), (x, y) => y > -1.2 ? 0xa6d3c1 : 0x86bfb0, { n: 0.08, ns: 0.4 }));
  statics.push(part(slabGeo(MUD, TOP.mud, 0.8, 0.25), 0x7a6450, { n: 0.14, ns: 1.2 }));
  statics.push(part(slabGeo(SAND, TOP.sand, 1.4, 0.4), 0xe4d0a4, { n: 0.08, ns: 1.1 }));
  // grass painted in patches of several greens rather than one flat colour
  statics.push(part(slabGeo(GRASS, TOP.grass, 0.6, 0.3), (x, y, z) => y > TOP.grass - 0.05 ? GREENS[Math.floor(((Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 1.1 - x * 0.4)) * 0.25 + 0.5) * GREENS.length) % GREENS.length] : 0x7d6a52, { n: 0.13, ns: 0.8 }));

  // water
  const waterGeo = new THREE.PlaneGeometry(150, 150, 90, 90).rotateX(-Math.PI / 2);
  const wBase = waterGeo.attributes.position.array.slice();
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, transparent: true, opacity: 0.78, flatShading: true });
  const water = new THREE.Mesh(waterGeo, waterMat); water.receiveShadow = true; scene.add(water);
  const foamPts = [];
  { const shape = new THREE.Shape(); shape.splineThru([...SAND, SAND[0]]);
    shape.getSpacedPoints(120).forEach((p) => { const v = new THREE.Vector2(p.x - 1.5, p.y + 1).multiplyScalar(1.09); foamPts.push(new THREE.Vector3(v.x + 1.5, 0.06, -(v.y - 1))); }); }
  const foam = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf5faf6, transparent: true, opacity: 0.75 }), foamPts.length);
  scene.add(foam);

  // mangroves
  const leafC = [0x4f7d4a, 0x5d8f4f, 0x6fa05a, 0x557f47];
  const HUT = new THREE.Vector3(-3.0, 0, 3.6), WALK_A = new THREE.Vector3(-0.6, 0, 1.6);
  function nearWalk(x, z) {
    const a = new THREE.Vector2(WALK_A.x, WALK_A.z), b = new THREE.Vector2(HUT.x, HUT.z), p = new THREE.Vector2(x, z);
    const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
    return a.add(ab.multiplyScalar(t)).distanceTo(p) < 1.3 || p.distanceTo(new THREE.Vector2(HUT.x, HUT.z)) < 1.6;
  }
  function mangrove(x, z, s) {
    statics.push(part(new THREE.CylinderGeometry(0.07, 0.11, 1.5, 5), 0x6b5440, { x, y: 1.0 * s, z, s }));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + R(-0.3, 0.3), out = R(0.55, 0.85), sy = R(0.6, 1.0);
      statics.push(part(tubeArc(new THREE.Vector3(0, sy, 0), new THREE.Vector3(Math.cos(a) * out * 0.75, sy + 0.15, Math.sin(a) * out * 0.75), new THREE.Vector3(Math.cos(a) * out, -0.1, Math.sin(a) * out), 0.032, 6), 0x6b5440, { x, z, s }));
    }
    for (let i = 0; i < 6; i++) statics.push(part(new THREE.IcosahedronGeometry(R(0.42, 0.66), 0), leafC[i % 4], { x: x + R(-0.45, 0.45) * s, y: R(1.7, 2.15) * s, z: z + R(-0.45, 0.45) * s, s, n: 0.12 }));
    for (let i = 0; i < 4; i++) statics.push(part(new THREE.ConeGeometry(0.025, 0.22, 4), 0x6b5440, { x: x + R(-0.9, 0.9), y: TOP.mud + 0.08, z: z + R(-0.9, 0.9) }));
  }
  { const placed = [];
    for (let tries = 0; tries < 400 && placed.length < 14; tries++) {
      const a = R(0, Math.PI * 2), r = Math.sqrt(rng()) * (MUD_R - 0.6);
      const x = MUD_C[0] + Math.cos(a) * r, z = MUD_C[1] + Math.sin(a) * r;
      if (nearWalk(x, z) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.1)) continue;
      placed.push([x, z]); mangrove(x, z, R(0.85, 1.15));
    } }

  // stilt hut + boardwalk
  const hutLights = [];
  { const m = new THREE.Matrix4().makeRotationY(0.5).setPosition(HUT);
    [[-0.75, -0.65], [0.75, -0.65], [-0.75, 0.65], [0.75, 0.65]].forEach(([x, z]) => statics.push(part(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 5), 0x5e4634, { x, y: 0.2, z, m })));
    statics.push(part(new THREE.BoxGeometry(1.9, 0.12, 1.7), 0x8c6b4b, { y: 0.82, m }));
    statics.push(part(new THREE.BoxGeometry(1.45, 0.85, 1.25), 0xb08a5e, { y: 1.3, m, n: 0.18, ns: 4 }));
    // the door, on the side facing the boardwalk, near the front corner where it can be seen (owner's choice)
    statics.push(part(new THREE.BoxGeometry(0.04, 0.55, 0.34), 0x5e4634, { x: 0.745, y: 1.15, z: 0.3, m }));
    statics.push(part(new THREE.ConeGeometry(1.3, 0.95, 4), 0xcfae68, { y: 2.18, ry: Math.PI / 4, m, n: 0.16, ns: 3 }));
    statics.push(part(new THREE.ConeGeometry(1.42, 0.3, 4, 1, true), 0xb8964f, { y: 1.78, ry: Math.PI / 4, m }));
    statics.push(part(new THREE.ConeGeometry(0.2, 0.25, 4), 0xb8964f, { y: 2.72, ry: Math.PI / 4, m }));
    [[1.05, -0.62], [1.05, -0.12]].forEach(([x, z]) => statics.push(part(new THREE.BoxGeometry(0.05, 0.6, 0.05), 0x5e4634, { x, y: 1.15, z, m })));
    statics.push(part(new THREE.BoxGeometry(0.04, 0.04, 0.55), 0x5e4634, { x: 1.05, y: 1.42, z: -0.37, m }));
    for (let i = 0; i < 3; i++) statics.push(part(new THREE.ConeGeometry(0.05, 0.22, 4), 0xc8c2b0, { x: 1.05, y: 1.3, z: -0.54 + i * 0.17, rx: Math.PI, m }));
    // the hut glows in every light, like the cottages. Windows sit low so they show beneath the deep thatch:
    // two on the front wall, two on the back wall and two on the far side. None on the wall facing the
    // Tidewarden, where her own lantern already glows (owner's choice).
    [-0.36, 0.3].forEach((dx) => {
      glows.push(part(new THREE.BoxGeometry(0.3, 0.28, 0.04), 0xffe2a8, { x: dx, y: 1.2, z: 0.645, m, n: 0 }));
      statics.push(part(new THREE.BoxGeometry(0.38, 0.04, 0.06), 0x5e4634, { x: dx, y: 1.03, z: 0.66, m }));
    });
    [-0.4, 0.4].forEach((dx) => glows.push(part(new THREE.BoxGeometry(0.28, 0.28, 0.04), 0xffe2a8, { x: dx, y: 1.2, z: -0.645, m, n: 0 })));
    [-0.3, 0.3].forEach((dz) => glows.push(part(new THREE.BoxGeometry(0.04, 0.28, 0.26), 0xffe2a8, { x: -0.745, y: 1.2, z: dz, m, n: 0 })));
    // a lantern hanging from the roof corner away from the Tidewarden, seen from above
    [[-1.05, 1.0]].forEach(([dx, dz]) => {
      statics.push(part(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 3), 0x3a3028, { x: dx, y: 1.6, z: dz, m }));
      statics.push(part(new THREE.ConeGeometry(0.1, 0.07, 6), 0x4a4038, { x: dx, y: 1.47, z: dz, m }));
      glows.push(part(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6), 0xffd890, { x: dx, y: 1.36, z: dz, m, n: 0 }));
    });
    { const lt = new THREE.PointLight(0xffc56b, 0, 3.5, 2); lt.position.copy(new THREE.Vector3(0, 1.3, 1.1).applyMatrix4(m)); scene.add(lt); hutLights.push(lt); }
    glows.push(part(new THREE.SphereGeometry(0.07, 6, 5), 0xffc870, { x: 0.7, y: 1.55, z: 0.75, m, n: 0 }));
  }
  // the child's crab sign, a reward for counting the crabs in the grove (stage 5, #254): a tiny one stands on the mud
  // beside the hut once it's earned, the same round driftwood board with a painted crab and five shells.
  const crabSign = new THREE.Group(); crabSign.visible = false; scene.add(crabSign);
  // It stands on the sand at the hut's front corner, where the town's view can see it (in front of the hut it was hidden
  // by the mangroves), clear of the Tidewarden's boardwalk and of every stroller's route (watched, #254)
  { crabSign.position.set(-1.95, TOP.sand, 4.35); crabSign.rotation.y = 0.35; crabSign.scale.setScalar(0.4);
    const P = [];
    P.push(part(new THREE.CylinderGeometry(0.05, 0.07, 1.75, 6), 0x9a8a72, { y: 0.6, n: 0.18 }));
    P.push(part(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16), 0xb3a284, { y: 1.5, rx: Math.PI / 2, n: 0.12, ns: 4 }));
    for (let i = 0; i < 5; i++) P.push(part(new THREE.SphereGeometry(0.055, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xf2e6d2, { x: -0.28 + i * 0.14, y: 1.2, z: 0.03, rx: Math.PI / 2, sy: 0.6, n: 0.06 }));
    bake(P, crabSign);
    const outer = new THREE.Group(); outer.position.set(0, 1.58, 0.036); outer.rotation.z = Math.PI / 2; crabSign.add(outer);
    const mid = new THREE.Group(); mid.rotation.x = Math.PI / 2; outer.add(mid);
    const pc = makeCrab(0xd9643f, 0.7); pc.scale.y = 0.7 * 0.22; pc.position.y = -0.01; mid.add(pc); }
  { const a = WALK_A.clone(), b = HUT.clone().add(new THREE.Vector3(0.6, 0, -0.5));
    const dir = b.clone().sub(a).normalize(), ang = Math.atan2(dir.x, dir.z), steps = Math.floor(a.distanceTo(b) / 0.26);
    for (let i = 0; i <= steps; i++) {
      const p = a.clone().lerp(b, i / steps);
      statics.push(part(new THREE.BoxGeometry(0.9, 0.06, 0.2), i % 3 ? 0x8c6b4b : 0x7e6044, { x: p.x, y: 0.72, z: p.z, ry: ang + R(-0.04, 0.04) }));
      if (i % 4 === 0) [-0.42, 0.42].forEach((o) => statics.push(part(new THREE.CylinderGeometry(0.045, 0.05, 1.1, 5), 0x5e4634, { x: p.x + Math.cos(ang) * o, y: 0.2, z: p.z - Math.sin(ang) * o })));
    } }

  // cottages
  const chimneys = [];
  function cottage(x, z, rot, roof, wall = 0xefe7d8) {
    const m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, ground(x, z), z);
    statics.push(part(new THREE.BoxGeometry(1.7, 1.1, 1.25), wall, { y: 0.55, m, n: 0.06 }));
    statics.push(part(new THREE.BoxGeometry(1.76, 0.14, 1.31), 0x9a8a7a, { y: 0.07, m }));
    [-0.84, -0.3, 0.3, 0.84].forEach((dx) => statics.push(part(new THREE.BoxGeometry(0.06, 1.1, 0.06), 0x7a6048, { x: dx, y: 0.55, z: 0.63, m })));
    statics.push(part(new THREE.BoxGeometry(1.72, 0.06, 0.06), 0x7a6048, { y: 0.62, z: 0.63, m }));
    statics.push(part(new THREE.BoxGeometry(0.3, 0.55, 0.04), 0x5e4634, { y: 0.3, z: 0.64, m }));
    const tri = new THREE.Shape(); tri.moveTo(-1.05, 0); tri.lineTo(1.05, 0); tri.lineTo(0, 0.88); tri.lineTo(-1.05, 0);
    const rg = new THREE.ExtrudeGeometry(tri, { depth: 1.55, bevelEnabled: false }); rg.translate(0, 0, -0.775);
    statics.push(part(rg, roof, { y: 1.1, m, n: 0.14, ns: 3 }));
    statics.push(part(new THREE.BoxGeometry(0.22, 0.65, 0.22), 0x9a8a7a, { x: 0.5, y: 1.55, z: -0.3, m }));
    [-0.6, 0.6].forEach((dx) => glows.push(part(new THREE.BoxGeometry(0.24, 0.22, 0.04), 0xffe2a8, { x: dx, y: 0.7, z: 0.645, m, n: 0 })));
    statics.push(part(new THREE.BoxGeometry(0.6, 0.12, 0.25), 0x8a6a4e, { x: 0.6, y: 0.48, z: 0.75, m }));
    for (let i = 0; i < 4; i++) statics.push(part(new THREE.SphereGeometry(0.07, 5, 4), [0xe8a7b4, 0xf5d36b, 0xb7a3d6, 0xfff4d6][i], { x: 0.4 + i * 0.13, y: 0.58, z: 0.75, m }));
    chimneys.push(new THREE.Vector3(0.5, 1.95, -0.3).applyMatrix4(m));
  }
  cottage(3.8, -3.6, -0.15, 0x9d8ab8);
  cottage(5.9, 0.2, -0.9, 0xb58fa8);
  cottage(0.6, -5.0, 0.25, 0x8f7eb0, 0xe9e1d0);

  // well
  statics.push(part(new THREE.CylinderGeometry(0.35, 0.38, 0.4, 10), 0xa7a090, { x: 3.0, y: TOP.grass + 0.2, z: -1.2, n: 0.18, ns: 5 }));
  statics.push(part(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), 0x3c6d72, { x: 3.0, y: TOP.grass + 0.38, z: -1.2 }));
  [-0.35, 0.35].forEach((dx) => statics.push(part(new THREE.BoxGeometry(0.05, 0.6, 0.05), 0x5e4634, { x: 3.0 + dx, y: TOP.grass + 0.6, z: -1.2 })));
  statics.push(part(new THREE.ConeGeometry(0.48, 0.3, 4), 0x9d8ab8, { x: 3.0, y: TOP.grass + 1.0, z: -1.2, ry: Math.PI / 4 }));

  // lamp posts (they light the paths at night)
  const lampLights = [];
  [[0.0, 0.45], [4.4, 1.6], [5.1, -2.6], [-0.1, -3.5], [2.2, 2.0]].forEach(([x, z]) => {
    const gy = ground(x, z);
    const lt = new THREE.PointLight(0xffc56b, 0, 4.5, 2); lt.position.set(x, gy + 1.0, z); scene.add(lt); lampLights.push(lt);
    statics.push(part(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 5), 0x4a4038, { x, y: gy + 0.45, z }));
    statics.push(part(new THREE.BoxGeometry(0.16, 0.04, 0.16), 0x4a4038, { x, y: gy + 0.9, z }));
    glows.push(part(new THREE.BoxGeometry(0.1, 0.13, 0.1), 0xffd27a, { x, y: gy + 0.98, z, n: 0 }));
    statics.push(part(new THREE.ConeGeometry(0.11, 0.1, 4), 0x4a4038, { x, y: gy + 1.09, z, ry: Math.PI / 4 }));
  });
  function fence(x0, z0, x1, z1) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.45), ang = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); statics.push(part(new THREE.BoxGeometry(0.06, 0.35, 0.06), 0xd9cfb8, { x, y: ground(x, z) + 0.18, z })); }
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0), gy = ground(mx, mz);
    [0.12, 0.28].forEach((y) => statics.push(part(new THREE.BoxGeometry(0.03, 0.04, len), 0xd9cfb8, { x: mx, y: gy + y, z: mz, ry: ang })));
  }
  fence(4.6, -5.1, 6.6, -4.0); fence(6.9, -1.4, 7.0, 1.4); fence(-0.9, -6.1, 1.2, -6.6);
  for (let i = 0; i < 26; i++) { const a = R(0, 6.28), r = R(7.6, 9.6); const x = 1.5 + Math.cos(a) * r, z = -1 + Math.sin(a) * r * 0.85; if (Math.hypot(x - MUD_C[0], z - MUD_C[1]) < MUD_R + 0.5) continue; statics.push(part(new THREE.DodecahedronGeometry(R(0.2, 0.55), 0), 0x9aa39a, { x, y: R(-0.1, 0.1), z, rx: R(0, 3), ry: R(0, 3), n: 0.15 })); }
  // stepping stones along the villagers' path, which loops between the houses
  const LOOP = { cx: 2.5, cz: -1.0, rx: 2.5, rz: 1.7 };
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; statics.push(part(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 6), 0xd8c9a6, { x: LOOP.cx + Math.cos(a) * LOOP.rx, y: TOP.grass + 0.02, z: LOOP.cz + Math.sin(a) * LOOP.rz, ry: R(0, 1) })); }
  for (let i = 0; i < 40; i++) { const a = R(-0.6, 2.4), r = MUD_R + R(-0.1, 0.5); statics.push(part(new THREE.ConeGeometry(0.02, R(0.35, 0.6), 3), [0x8a9a54, 0x9aa860, 0xb0a868][i % 3], { x: MUD_C[0] + Math.cos(a) * r, y: 0.15, z: MUD_C[1] + Math.sin(a) * r, rz: R(-0.2, 0.2) })); }

  // blossom trees
  const PINK = [0xe8a7b4, 0xf0c2c0, 0xdc94a6], GREEN = [0x7aa65c, 0x8fb86b, 0xa4c47a], GOLD = [0xd9c27a, 0xc9b268, 0xe3d18e];
  function blossom(x, z, colors, s = 1) {
    const y = ground(x, z);
    statics.push(part(new THREE.CylinderGeometry(0.06, 0.09, 0.8, 5), 0x6e5745, { x, y: y + 0.4 * s, z, s }));
    for (let i = 0; i < 7; i++) statics.push(part(new THREE.IcosahedronGeometry(R(0.28, 0.46), 0), colors[i % colors.length], { x: x + R(-0.38, 0.38) * s, y: y + R(0.9, 1.4) * s, z: z + R(-0.38, 0.38) * s, s, n: 0.12 }));
  }
  blossom(2.0, 1.35, PINK, 1.1); blossom(5.2, -2.1, PINK); blossom(-0.6, -2.6, GREEN, 1.1); blossom(6.6, -3.6, GOLD, 0.9);
  blossom(1.6, -6.8, GREEN, 0.8); blossom(-1.6, -4.6, PINK, 0.9); blossom(7.3, 2.1, GREEN, 0.9); blossom(3.5, 2.6, GOLD, 0.8);

  // the washing line: a rope strung between two posts, with clothes pegged on it
  const LINE_A = new THREE.Vector3(4.9, 0, 3.2), LINE_B = new THREE.Vector3(6.9, 0, 2.6);
  const lineY = Math.max(ground(LINE_A.x, LINE_A.z), ground(LINE_B.x, LINE_B.z));
  [LINE_A, LINE_B].forEach((p) => { const gy = ground(p.x, p.z); statics.push(part(new THREE.CylinderGeometry(0.04, 0.045, lineY - gy + 1.25, 5), 0x6e5745, { x: p.x, y: (gy + lineY + 1.25) / 2, z: p.z })); });
  const lineDir = LINE_B.clone().sub(LINE_A), lineLen = lineDir.length(); lineDir.normalize();
  const lineYaw = Math.atan2(-lineDir.z, lineDir.x);
  { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, lineLen, 4), new THREE.MeshBasicMaterial({ color: 0x6e5745 }));
    rope.position.copy(LINE_A).lerp(LINE_B, 0.5); rope.position.y = lineY + 1.2;
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lineDir); scene.add(rope); }
  const cloths = [0xf0c2c0, 0x9fc3e0, 0xf5e6b8].map((c, i) => {
    const g = new THREE.Group(); g.position.copy(LINE_A).lerp(LINE_B, (i + 1) / 4); g.position.y = lineY + 1.2; g.rotation.order = 'YXZ'; g.rotation.y = lineYaw; scene.add(g);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); m.position.y = -0.21; g.add(m);
    [-0.13, 0.13].forEach((dx) => { const peg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.03), new THREE.MeshLambertMaterial({ color: 0xd9cfb8 })); peg.position.set(dx, -0.01, 0); g.add(peg); });
    return g;
  });

  bake(statics, scene);
  bake(glows, scene, { mat: glow(0xffd890, 2.2), cast: false, receive: false });

  // grass tufts in several greens, and small flowers gathered in patches
  { const n = isPhone() ? 380 : 700, nf = 180;
    // shorter tufts than before (#270: the Shore's grass looked busy beside the Harbour's)
    const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.19, 3), new THREE.MeshLambertMaterial({ flatShading: true }), n);
    const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 5, 4), new THREE.MeshLambertMaterial({ flatShading: true }), nf);
    const d = new THREE.Object3D(), c = new THREE.Color(); let k = 0, f = 0, tries = 0;
    const TUFT_C = [0x7aa65c, 0x6f9a52, 0x94bf70, 0x86b062, 0xa6c97f, 0x5f8f4a, 0xb2cf83];
    const FLOWER_C = [0xfff4d6, 0xe8a7b4, 0xb7a3d6, 0xf5d36b];
    const patches = Array.from({ length: 9 }, () => [R(-0.5, 6.5), R(-6.5, 2.5), FLOWER_C[Math.floor(R(0, 4))]]).filter(([x, z]) => inPoly(x, z, GRASS));
    if (!patches.length) patches.push([2.5, -1.5, FLOWER_C[1]]);
    while ((k < n || f < nf) && tries++ < 12000) {
      if (k < n) {
        const x = R(-4, 8.5), z = R(-7.5, 4.5); if (!inPoly(x, z, GRASS)) continue;
        d.position.set(x, TOP.grass + 0.1, z); d.rotation.set(R(-0.2, 0.2), R(0, 3), R(-0.2, 0.2)); d.scale.set(1, R(0.6, 1.5), 1).multiplyScalar(R(0.7, 1.2)); d.updateMatrix();
        tuft.setMatrixAt(k, d.matrix); tuft.setColorAt(k, c.set(TUFT_C[Math.floor(R(0, TUFT_C.length))])); k++;
      } else {
        const [px, pz, pc] = patches[f % patches.length]; const a = R(0, 6.28), r = Math.sqrt(rng()) * 0.7, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
        if (!inPoly(x, z, GRASS) || Math.abs(Math.hypot((x - LOOP.cx) / LOOP.rx, (z - LOOP.cz) / LOOP.rz) - 1) < 0.12) continue;
        d.position.set(x, TOP.grass + 0.06, z); d.rotation.set(0, 0, 0); d.scale.setScalar(R(0.7, 1.2)); d.updateMatrix();
        fl.setMatrixAt(f, d.matrix); fl.setColorAt(f, c.set(rng() < 0.75 ? pc : FLOWER_C[Math.floor(R(0, 4))])); f++;
      }
    }
    // only about half of them show (#270), spread evenly since they were scattered at random; all are still made, so
    // the rest of the town's seeded layout stays exactly as it was
    tuft.count = Math.round(k * 0.45); fl.count = f; tuft.receiveShadow = true; scene.add(tuft, fl); }

  // chimney smoke
  const smoke = [];
  chimneys.forEach((c) => { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0.6, flatShading: true })); scene.add(m); smoke.push({ m, base: c, t: i / 5 }); } });

  // villagers walk the stepping-stone loop, which keeps clear of the houses
  const loop = new THREE.EllipseCurve(LOOP.cx, LOOP.cz, LOOP.rx, LOOP.rz, 0, Math.PI * 2);
  const villagers = [
    [0x8a6fa8, 0x5a3c2e, { hat: true }], [0xc77f63, 0x2e2420, { basket: true }], [0x6f9a7a, 0x9a7a52, { hat: true }],
    [0xd9b45f, 0x3a2a22, { scarf: 0xc46f63 }], [0x6d84a8, 0x6b4a36, { basket: true, hat: true }]
  ].map(([c, h, o], i) => { const g = makeVillager(c, h, o); scene.add(g); return { g, t: i / 5, base: i / 5, speed: 0.018, dir: 1, ph: i * 1.7 }; });
  // (#311: they used to walk at three speeds, one the other way round, so they caught up and walked through each other.
  // Now all go the same way at the same pace, spread evenly round the loop (a fifth of it apart, about 2.7), each
  // drifting a little ahead or behind on their own (at most 0.025 of the loop), so any two always stay at least 0.15 of
  // the loop (about 2.0) apart.)
  let loopT = 0;
  const kids = [0xe3c65f, 0x9fc3e0].map((c, i) => { const g = makeVillager(c, 0x5a3c2e); g.scale.setScalar(0.62); const x = 5.6 + i * 0.6, z = 4.2 - i * 0.4; g.position.set(x, ground(x, z), z); scene.add(g); return { g, y: g.position.y }; });
  const chickens = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(); bake([part(new THREE.SphereGeometry(0.1, 6, 5), 0xf6f2e8, { y: 0.1, sx: 1.25 }), part(new THREE.SphereGeometry(0.06, 6, 5), 0xf6f2e8, { x: 0.1, y: 0.2 }), part(new THREE.ConeGeometry(0.02, 0.05, 4), 0xe0a040, { x: 0.17, y: 0.2, rz: -Math.PI / 2 }), part(new THREE.SphereGeometry(0.025, 4, 3), 0xd2483a, { x: 0.1, y: 0.27 })], g);
    g.position.set(6.05 + R(-0.25, 0.25), TOP.grass, -2.75 + R(-0.25, 0.25)); scene.add(g); chickens.push({ g, p: R(0, 6), home: g.position.clone() });
  }
  const crabs = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); bake([part(new THREE.SphereGeometry(0.09, 6, 4), 0xd9643f, { y: 0.04, sy: 0.5, sx: 1.3 }), part(new THREE.SphereGeometry(0.04, 4, 3), 0xe07a52, { x: 0.12, y: 0.05, z: 0.06 }), part(new THREE.SphereGeometry(0.04, 4, 3), 0xe07a52, { x: 0.12, y: 0.05, z: -0.06 })], g);
    let x, z; do { const a = R(0, 6.28), r = Math.sqrt(rng()) * (MUD_R - 1.0); x = MUD_C[0] + Math.cos(a) * r; z = MUD_C[1] + Math.sin(a) * r; } while (!inPoly(x, z, MUD) || inPoly(x, z, SAND));
    g.position.set(x, TOP.mud, z); scene.add(g); crabs.push({ g, p: R(0, 6), base: g.position.clone() });
  }
  const flutters = [];
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); const mm = new THREE.MeshBasicMaterial({ color: [0xf7d36b, 0xf0c2c0, 0xc8b8ec, 0xffffff][i % 4], side: THREE.DoubleSide }); const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.09), mm); wl.position.x = -0.06; const wr = wl.clone(); wr.position.x = 0.06; g.add(wl, wr); scene.add(g); flutters.push({ g, wl, wr, c: new THREE.Vector3(R(0, 6), R(1.2, 1.8), R(-5, 2)), r: R(0.6, 1.3), a: R(0, 6), s: R(0.6, 1.1) }); }
  const heron = new THREE.Group(); heron.position.set(-8.4, 0, 6.6); heron.rotation.y = 0.8; scene.add(heron);
  bake([part(new THREE.SphereGeometry(0.22, 7, 6), 0xf1f1ea, { y: 0.75, sx: 1.5, sy: 0.9, sz: 0.9 }), part(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), 0x3a3a34, { y: 0.3, z: -0.06 }), part(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), 0x3a3a34, { y: 0.3, z: 0.06 })], heron);
  const neck = new THREE.Group(); neck.position.set(0.25, 0.85, 0); heron.add(neck);
  bake([part(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 5), 0xf1f1ea, { x: 0.05, y: 0.22, rz: -0.2 }), part(new THREE.SphereGeometry(0.08, 6, 5), 0xf1f1ea, { x: 0.12, y: 0.48 }), part(new THREE.ConeGeometry(0.03, 0.25, 5), 0xd9a63a, { x: 0.28, y: 0.47, rz: -Math.PI / 2 })], neck);
  let fisher = null;
  const boat = new THREE.Group(); boat.position.set(-10.5, 0, -2); boat.rotation.y = 0.5; scene.add(boat);
  { const hs = new THREE.Shape(); hs.moveTo(-0.9, 0); hs.quadraticCurveTo(0, -0.5, 0.9, 0); hs.lineTo(1.1, 0.3); hs.lineTo(-1.1, 0.3); hs.lineTo(-0.9, 0);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.6, bevelEnabled: false }); hg.translate(0, 0, -0.3);
    bake([part(hg, 0x8a6446, { n: 0.15, ns: 4 }), part(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 5), 0x5e4634, { y: 1.1 }), part(new THREE.BoxGeometry(0.3, 0.2, 0.3), 0xd8b66a, { x: -0.5, y: 0.35 }), part(new THREE.CylinderGeometry(0.01, 0.012, 1.4, 3), 0x5e4634, { x: 0.9, y: 0.9, z: 0.3, rz: -0.9, rx: 0.3 })], boat);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0, 1.4); sail.lineTo(0.95, 0.05); sail.lineTo(0, 0);
    const sm = new THREE.Mesh(new THREE.ShapeGeometry(sail), new THREE.MeshLambertMaterial({ color: 0xf6f1e4, side: THREE.DoubleSide })); sm.position.set(0.04, 0.4, 0); boat.add(sm);
    fisher = makeVillager(0x6d84a8, 0x2e2420, { hat: true }); fisher.position.set(0.45, 0.22, 0); boat.add(fisher); }
  const birds = [];
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); const wl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.12), new THREE.MeshLambertMaterial({ color: 0xf6f6f0 })); wl.position.x = -0.2; const wr = wl.clone(); wr.position.x = 0.2; g.add(wl, wr); scene.add(g); birds.push({ g, wl, wr, a: i * 1.3, r: 7 + i * 1.2, h: 6 + i * 0.5 }); }

  // the keeper waits at the grove's edge
  const keeper = makeKeeper(1);
  const KEEPER_POS = WALK_A.clone().lerp(HUT, 0.45);
  keeper.g.position.set(KEEPER_POS.x, 0.75, KEEPER_POS.z); scene.add(keeper.g);
  const keeperHit = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  keeperHit.position.y = 0.8; keeper.g.add(keeperHit);
  const groveHit = new THREE.Mesh(new THREE.CylinderGeometry(MUD_R, MUD_R, 3, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  groveHit.position.set(MUD_C[0], 1.2, MUD_C[1]); scene.add(groveHit);
  // the keeper's hut: tap it to visit
  const hutHit = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hutHit.position.set(HUT.x, 1.4, HUT.z); hutHit.userData.go = 'hut'; scene.add(hutHit);
  const sparks = points(24, 0xffe3a0, 5, { add: true, atten: false }); keeper.g.add(sparks.p);
  const sparkSeed = Array.from({ length: 24 }, () => [R(0, 6.28), R(0.4, 1.1), R(0.3, 2.0), R(0.4, 1.2)]);
  let chosen = 'shore', sparkOn = 1;


  // ---------- three little surprises: tap the well, the chickens or the fisher's boat ----------
  // Each plays once, then everything drifts back to normal. Nothing in them is needed for the lesson.
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hit = (geo, name, parent, x, y, z) => { const m = new THREE.Mesh(geo, hitMat); m.position.set(x, y, z); m.userData.surprise = name; parent.add(m); return m; };
  const WELL = new THREE.Vector3(3.0, TOP.grass, -1.2), CHICK_HOME = new THREE.Vector3(6.05, TOP.grass, -2.75);
  const surpriseHits = [
    hit(new THREE.CylinderGeometry(0.6, 0.6, 1.4, 8), 'well', scene, WELL.x, TOP.grass + 0.6, WELL.z),
    hit(new THREE.CylinderGeometry(0.8, 0.8, 0.7, 8), 'chickens', scene, CHICK_HOME.x, TOP.grass + 0.3, CHICK_HOME.z),
    hit(new THREE.SphereGeometry(1.4, 8, 6), 'boat', boat, 0.2, 0.7, 0)
  ];
  const clock = { well: -1, chickens: -1, boat: -1 };
  const LENGTH = { well: 9, chickens: 6.5, boat: 7.5 };
  const pace = reduced ? 0.6 : 1;

  // ripples on still water
  const ripples = [];
  function ripple(parent, x, y, z, size) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8f4f2, transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.set(x, y, z); parent.add(m); ripples.push({ m, age: 0, size });
  }

  // the well: the strolling villagers wander over, peer in, and a drop plinks
  const gatherW = (s) => s < 0 ? 0 : s < 2.5 ? smooth(s / 2.5) : s < 6.5 ? 1 : s < 9 ? 1 - smooth((s - 6.5) / 2.5) : 0;
  // each villager takes a spot on their own side of the well, so nobody walks through it;
  // neighbours are spread apart so they don't bump into each other
  function wellSpots() {
    const order = villagers.map((v, i) => { const p = loop.getPoint(v.t); return { i, a: Math.atan2(p.y - WELL.z, p.x - WELL.x) }; }).sort((x, y) => x.a - y.a);
    const gap = 1.05;
    for (let it = 0; it < 30; it++) order.forEach((o, k) => {
      const n = order[(k + 1) % order.length]; let d = n.a - o.a; if (k === order.length - 1) d += Math.PI * 2;
      if (d < gap) { const push = (gap - d) / 2; o.a -= push; n.a += push; }
    });
    order.forEach(({ i, a }) => { villagers[i].spot = [WELL.x + Math.cos(a) * 0.78, WELL.z + Math.sin(a) * 0.78]; });
  }

  // the chickens: each flaps off in a clear direction, then pecks its way home
  const OBSTACLES = [[5.2, -2.1, 0.55], [6.6, -3.6, 0.55], [5.1, -2.6, 0.3], [3.8, -3.6, 1.1], [5.9, 0.2, 1.1], [3.0, -1.2, 0.5],
    ...[0, 0.25, 0.5, 0.75, 1].map((k) => [lerp(4.6, 6.6, k), lerp(-5.1, -4.0, k), 0.3])];
  const clear = (x, z) => inPoly(x, z, GRASS) && OBSTACLES.every(([ox, oz, r]) => Math.hypot(x - ox, z - oz) > r + 0.15);
  function scatterDirs() {
    chickens.forEach((c) => {
      const from = c.g.position; c.from = from.clone(); c.away = new THREE.Vector3();
      for (let i = 0; i < 24; i++) {
        const a = rng() * Math.PI * 2, d = 0.9 + rng() * 0.5, x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
        if (clear(x, z) && clear(from.x + Math.cos(a) * d / 2, from.z + Math.sin(a) * d / 2)) { c.away.set(Math.cos(a) * d, 0, Math.sin(a) * d); break; }
      }
    });
  }
  const feathers = points(16, 0xfffaf0, 5, { atten: false });
  scene.add(feathers.p);
  const featherSeed = Array.from({ length: 16 }, () => [R(-0.3, 0.3), R(0.6, 1.2), R(-0.3, 0.3), R(0, 6)]);

  // the fisher's catch: a line drops, tugs, and up comes an old boot, which plops back in
  const ROD = new THREE.Vector3(0.9, 0.9, 0.3).add(new THREE.Vector3(0, 0.7, 0).applyEuler(new THREE.Euler(0.3, 0, -0.9)));
  const fishLine = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 3), new THREE.MeshBasicMaterial({ color: 0x3a3028 }));
  const boot = new THREE.Group();
  bake([part(new THREE.BoxGeometry(0.13, 0.24, 0.13), 0x5a4632, { y: 0.12, n: 0.1 }), part(new THREE.BoxGeometry(0.26, 0.1, 0.14), 0x5a4632, { x: 0.065, y: -0.01, n: 0.1 }), part(new THREE.BoxGeometry(0.27, 0.03, 0.15), 0x3a2e24, { x: 0.065, y: -0.065 })], boot);
  fishLine.visible = boot.visible = false; boat.add(fishLine, boot);
  const lineEnd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let tug = 0;
  function stringLine(bottom) {
    const d = ROD.clone().sub(bottom), len = d.length();
    fishLine.scale.set(1, len, 1); fishLine.position.copy(bottom).addScaledVector(d, 0.5); fishLine.quaternion.setFromUnitVectors(up, d.normalize());
  }

  function surprise(name) {
    for (const id in plots) if (mistTarget[id] === 0 && plots[id].surprise(name)) return true;
    if (!(name in clock) || clock[name] >= 0) return false;
    clock[name] = 0;
    if (name === 'chickens') scatterDirs();
    if (name === 'well') wellSpots();
    return true;
  }
  function updateSurprises(t, dt) {
    const prev = { ...clock };
    for (const k in clock) if (clock[k] >= 0) { clock[k] += dt * pace; if (clock[k] > LENGTH[k]) clock[k] = -1; }
    const crossed = (k, at) => prev[k] >= 0 && prev[k] < at && clock[k] >= at;
    // the well
    if (crossed('well', 3.2)) ripple(scene, WELL.x, TOP.grass + 0.41, WELL.z, 2.4);
    if (crossed('well', 4.0)) ripple(scene, WELL.x, TOP.grass + 0.41, WELL.z, 1.8);
    // the boat
    const b = clock.boat;
    fishLine.visible = b >= 0; boot.visible = b >= 2.6 && b < 6.2;
    if (b >= 0) {
      const water = -0.05, top = ROD.y - 0.5;
      let y = water;
      if (b < 0.8) y = lerp(ROD.y - 0.1, water - 0.3, ease(b / 0.8));
      else if (b < 2.6) y = water - 0.3 + Math.sin(b * 14) * 0.06;
      else if (b < 3.6) y = lerp(water - 0.3, top, ease((b - 2.6) / 1.0));
      else if (b < 5.6) y = top;
      else if (b < 6.2) y = lerp(top, water - 0.4, Math.pow((b - 5.6) / 0.6, 2));
      else y = lerp(water - 0.3, ROD.y - 0.1, ease(Math.min(1, (b - 6.4) / 0.8)));
      lineEnd.set(ROD.x, y + (boot.visible ? 0.24 : 0), ROD.z);
      stringLine(lineEnd);
      boot.position.set(ROD.x - 0.04, y, ROD.z); boot.rotation.z = b > 3.4 && b < 5.6 ? Math.sin(b * 3.2) * 0.35 : 0;
      tug = b > 0.8 && b < 2.6 ? Math.sin(b * 14) * 0.05 : 0;
      fisher.position.y = 0.22 + (b > 0.8 && b < 2.6 ? Math.abs(Math.sin(b * 10)) * 0.05 : 0);
      fisher.rotation.z = b > 3.8 && b < 5.2 ? Math.sin((b - 3.8) * 9) * 0.18 : 0;
      if (crossed('boat', 2.6)) ripple(boat, ROD.x, 0.03, ROD.z, 1.6);
      if (crossed('boat', 6.1)) ripple(boat, ROD.x, 0.03, ROD.z, 2.2);
    } else if (fisher) { fisher.position.y = 0.22; fisher.rotation.z = 0; tug = 0; }
    // ripples spread and fade
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; r.age += dt * pace; const k = r.age / 1.6;
      r.m.scale.setScalar(1 + k * r.size * 2.5); r.m.material.opacity = 0.8 * (1 - k);
      if (k >= 1) { r.m.parent.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); ripples.splice(i, 1); }
    }
    // feathers drift down where the chickens were
    const c = clock.chickens;
    feathers.p.visible = c >= 0 && c < 2.6;
    if (feathers.p.visible) {
      for (let i = 0; i < 16; i++) { const [x, h, z, p] = featherSeed[i], k = c / 2.6; feathers.arr[i * 3] = CHICK_HOME.x + x * (1 + k * 3) + Math.sin(t * 3 + p) * 0.08; feathers.arr[i * 3 + 1] = TOP.grass + h * Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - k * 0.85); feathers.arr[i * 3 + 2] = CHICK_HOME.z + z * (1 + k * 3); }
      feathers.geo.attributes.position.needsUpdate = true; feathers.p.material.opacity = 1 - c / 2.6;
    }
  }

  // districts still in the mist: a faint plot under drifting mist, at its place on the map
  // A district that has been built (the Harbour) stands under the mist until it opens;
  // the others are still a faint placeholder.
  const mists = [];
  const plots = {};
  // a district appears in the mist only once the one before it is open (the Shore's next is always shown)
  const nextOf = { shore: shore.finish && shore.finish.liftsMistOn };
  Object.entries(lessons).forEach(([id, L]) => { nextOf[id] = L.finish && L.finish.liftsMistOn; });
  const statusOf = (id) => (districts.districts.find((x) => x.id === id) || {}).status;
  const revealed = (id) => { const by = Object.keys(nextOf).find((k) => nextOf[k] === id); return !by || by === 'shore' || statusOf(by) === 'open'; };
  const hiddenIds = new Set(), placeholders = {};
  const BUILT = { harbour: createHarbourPlot, mill: createMillPlot, commons: createCommonsPlot };
  const locked = districts.districts.filter((d) => (d.status !== 'open' || BUILT[d.id]) && d.map);
  locked.forEach((d, di) => {
    if (BUILT[d.id]) {
      const plot = BUILT[d.id]({ at: d.map, ground, sandTop: TOP.sand }); scene.add(plot.root, plot.sea); plots[d.id] = plot;
      const open = d.status === 'open';
      plot.hits.forEach((h) => h.layers.set(open ? 0 : 1));
      plot.root.visible = plot.sea.visible = open;   // nothing peeks through the mist until it opens
      // later districts stand under the very same faint placeholder and mist they had before they were built,
      // so the town looks exactly as it did until their mist lifts (then the placeholder goes, under the mist)
      if (d.id !== 'harbour') { if (open) return; }
      else {
      // the same drifting puffs as before, plus more to cover the whole harbour, never over the island
      const R = R0, mr = mulberry32(31 + di), M = (a, b) => a + mr() * (b - a);
      for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: open ? 0 : 0.9, depthWrite: false })); s.position.set(d.map.x + R(-5, 5), R(1, 4), d.map.z + R(-5, 5)); s.scale.setScalar(R(6, 10)); scene.add(s); mists.push({ s, base: s.position.clone(), p: R(0, 6), id: d.id }); }
      for (let i = 0; i < 40 && mists.filter((m) => m.id === d.id).length < 36; i++) {
        const x = d.map.x + M(-10, 10), z = d.map.z + M(-9, 8.5);
        if (Math.hypot(x - 0.5, z - 0.5) < 15.5) continue;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: open ? 0 : 0.9, depthWrite: false })); s.position.set(x, M(1, 4.5), z); s.scale.setScalar(M(6, 10)); scene.add(s); mists.push({ s, base: s.position.clone(), p: M(0, 6), id: d.id });
      }
      // smaller puffs over the pier and lighthouse, the end nearest the Shore
      [[0.6, 1.5], [0.6, 4.5], [0.6, 7.7], [2.4, 6.2], [-1.4, 5.8]].forEach(([x, z]) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: open ? 0 : 0.9, depthWrite: false })); s.position.set(d.map.x + x, M(1.5, 3.5), d.map.z + z); s.scale.setScalar(M(5, 6.5)); scene.add(s); mists.push({ s, base: s.position.clone(), p: M(0, 6), id: d.id });
      });
      return;
      }
    }
    const P = [];
    P.push(part(slabGeo(blob(d.map.x, d.map.z, d.mapRadius || 5, 18, 0.2, 21 + di), 0.4, 1, 0.4), 0xb9c7bd, { n: 0.05 }));
    [[-1.5, 1], [0.5, -1], [1.5, 1.5], [-1, -2]].forEach(([dx, dz], i) => { P.push(part(new THREE.BoxGeometry(1.3, 0.9 + i * 0.2, 1), 0xc7d0c8, { x: d.map.x + dx, y: 0.85, z: d.map.z + dz })); P.push(part(new THREE.ConeGeometry(0.95, 0.7, 4), 0xaab8b0, { x: d.map.x + dx, y: 1.65 + i * 0.1, z: d.map.z + dz, ry: Math.PI / 4 })); });
    placeholders[d.id] = bake(P, scene, { cast: false });
    if (!revealed(d.id)) { hiddenIds.add(d.id); placeholders[d.id].visible = false; }
    // districts still to come have their own randomness, so adding one never shifts the Shore's
    const rr = mulberry32(51 + di), Rr = (a, b) => a + rr() * (b - a);
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.9, depthWrite: false })); s.position.set(d.map.x + Rr(-5, 5), Rr(1, 4), d.map.z + Rr(-5, 5)); s.scale.setScalar(Rr(6, 10)); scene.add(s); mists.push({ s, base: s.position.clone(), p: Rr(0, 6), id: d.id }); }
  });
  // a little haze far out at sea, only on the far side so it never covers the town
  const haze = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; if (Math.cos(a) + Math.sin(a) > -0.6) continue; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.45, depthWrite: false })); s.position.set(target.x + Math.cos(a) * 22, 2, target.z + Math.sin(a) * 22); s.scale.setScalar(12); scene.add(s); haze.push(s); }
  const mistTarget = Object.fromEntries(locked.map((d) => [d.id, d.status === 'open' ? 0 : d.status === 'next' ? 0.4 : 0.9]));
  // a district whose mist has lifted while the visitor was away keeps its mist until they're back to watch it clear (R3, #260)
  const held = new Set();
  const mistGoal = (id) => (held.has(id) ? 0.9 : mistTarget[id]);
  // The town grows: once a built district opens, the view widens to hold it beside the Shore.
  // Each set of open districts has its own view: where it centres, how much wider it is than the
  // Shore alone, and how far the sun's shadows reach.
  const SHORE_VIEW = target.clone(), WIDE_VIEW = new THREE.Vector3(-7.6, 0, -7.4), WIDE = 1.55;
  // With the Mill open too, the view moves left to hold it; on tall screens it widens further (tall), so all
  // three districts fit across a phone.
  const VIEWS = { harbour: { centre: WIDE_VIEW, spread: WIDE, reach: 27 }, 'harbour,mill': { centre: new THREE.Vector3(-15.6, 0, -5.6), spread: 1.62, tall: 2.15, reach: 34 },
    // with the Commons open too, to the Shore's right (build phase 1, December 2026: tuned in the browser)
    'commons,harbour,mill': { centre: new THREE.Vector3(-3.6, 0, -7.5), spread: 1.95, tall: 2.95, reach: 40 } };
  let spread = 1, view = null;
  function fitView() {
    const open = Object.keys(plots).filter((id) => mistTarget[id] === 0).sort().join(',');
    const V = open ? (VIEWS[open] || VIEWS.harbour) : null, wide = !!V; view = V;
    target.copy(wide ? V.centre : SHORE_VIEW); spread = wide ? V.spread : 1;
    // the sun's shadows cover the whole town: with the Harbour open they are centred between the two
    // (at its edge they streaked across the quay); with only the Shore they are exactly as before
    const reach = wide ? V.reach : 19;
    sunCentre.copy(wide ? V.centre : new THREE.Vector3()); sun.target.position.copy(sunCentre);
    sun.position.copy(lastSunPos).add(sunCentre);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach }); sun.shadow.camera.updateProjectionMatrix();
    controls.target.copy(target); camera.position.copy(target).add(home); camera.lookAt(target);
    if (frame.free !== undefined) resize(frame.w, frame.h, frame.free);
  }

  const tFire = points(60, 0xffe39a, 4, { add: true, atten: false }); scene.add(tFire.p);
  const tFireSeed = Array.from({ length: 60 }, () => [R(-8, 9), R(0.8, 2.6), R(-7, 7), R(0, 6)]);

  // floating labels
  const lab = districts.labels;
  const tags = [
    // keepers' name labels can be tapped like the keepers themselves (keeperOf: their district)
    { el: mkTag(shore.keeper.title, 'keeper'), pos: new THREE.Vector3(), follow: keeper.g, off: new THREE.Vector3(0, 2.45, 0), prio: 2, keeperOf: 'shore', tap: true },
    // each district's step-in label belongs to that district: only the chosen district's shows
    { el: mkTag(shore.town.enter, 'go'), pos: new THREE.Vector3(MUD_C[0] - 1.4, 3.4, MUD_C[1] + 1.2), prio: 1, place: 'shore', click: true },
    // (#302: the floating "in the mist" / "the mist is lifting" labels over districts still to come were taken out:
    // too much on screen. The map still lists the next district, and its mist still shows in town.)
    // each opened district's keeper is named, and its step-in label floats where its plot says (once it has a lesson)
    ...Object.entries(plots).filter(([id]) => lessons[id]).flatMap(([id, pl]) => {
      const L = lessons[id], shut = districts.districts.find((d) => d.id === id).status !== 'open';
      const goAt = pl.goAt || (id === 'harbour' ? pl.centre.clone().add(new THREE.Vector3(-3.4, 0.1, 3.4)) : null);
      return [{ el: mkTag(L.keeper.title, 'keeper'), pos: new THREE.Vector3(), follow: pl.keeper.g, off: pl.keeperTagOff || new THREE.Vector3(0, 2.45, 0), prio: 2, id: id + '-keeper', keeperOf: id, tap: true, hidden: shut },
        ...(goAt ? [{ el: mkTag(L.town.enter, 'go'), pos: goAt, prio: 1, place: id, id: id + '-go', click: true, hidden: shut }] : [])];
    })
  ];

  const dummy = new THREE.Object3D();
  const pos = waterGeo.attributes.position;
  function update(t, dt) {
    glideShift(dt);
    const look = getLook();
    for (let i = 0; i < pos.count; i++) { const x = wBase[i * 3], z = wBase[i * 3 + 2]; pos.array[i * 3 + 1] = Math.sin(x * 0.35 + t * 0.9) * 0.09 + Math.sin(z * 0.45 + t * 1.2) * 0.07; }
    pos.needsUpdate = true;
    foamPts.forEach((p, i) => { const s = 0.8 + 0.5 * Math.sin(t * 1.6 + i * 0.7); dummy.position.set(p.x, 0.07 + Math.sin(t + i) * 0.03, p.z); dummy.scale.set(s, 1, s); dummy.updateMatrix(); foam.setMatrixAt(i, dummy.matrix); });
    foam.instanceMatrix.needsUpdate = true;
    updateSurprises(t, dt);
    Object.values(plots).forEach((pl) => pl.update(t, dt, look));
    greetUpdate(dt);
    const ws = clock.well, gw = gatherW(ws);
    villagers.forEach((v, i) => {
      if (i === 0) loopT = (loopT + v.speed * dt * (1 - gw)) % 1;
      v.t = ((v.base + loopT + 0.025 * Math.sin(t * 0.2 + v.ph)) % 1 + 1) % 1;
      const p = loop.getPoint(v.t), q = loop.getPoint((v.t + 0.01 * v.dir + 1) % 1);
      const [sx, sz] = v.spot || [p.x, p.y], still = gw > 0.98;
      v.g.position.set(lerp(p.x, sx, gw), TOP.grass + (still ? 0 : Math.abs(Math.sin(t * 7 + v.t * 40)) * 0.04), lerp(p.y, sz, gw));
      if (gw < 0.02) v.g.lookAt(q.x, v.g.position.y, q.y);
      else if (ws < 6.5) { v.g.lookAt(WELL.x, v.g.position.y, WELL.z); if (ws > 2.6 && ws < 6.3) v.g.rotateX(0.3 * Math.sin(Math.min(1, (ws - 2.6) / 0.6, (6.3 - ws) / 0.6) * Math.PI / 2)); }
      else v.g.lookAt(p.x, v.g.position.y, p.y);
    });
    kids.forEach((k, i) => { k.g.position.y = k.y + Math.abs(Math.sin(t * 4 + i * 1.5)) * 0.25; k.g.rotation.y = t * (i ? -1 : 1); });
    const cs = clock.chickens;
    chickens.forEach((c) => {
      const peck = Math.sin(t * 3 + c.p) > 0.6;
      c.g.rotation.z = peck ? -0.5 : 0; c.g.position.x = c.home.x + Math.sin(t * 0.3 + c.p) * 0.3; c.g.position.z = c.home.z + Math.cos(t * 0.25 + c.p) * 0.3; c.g.position.y = TOP.grass; c.g.rotation.y = Math.cos(t * 0.3 + c.p) > 0 ? 0 : Math.PI;
      if (cs < 0 || !c.away) return;
      // flap away, rest a moment, then wander home
      let k = 0;
      if (cs < 1.0) { k = ease(cs); c.g.position.y += Math.abs(Math.sin(cs * Math.PI * 3)) * 0.22 * (1 - cs); c.g.rotation.z = Math.sin(t * 30 + c.p) * 0.35; c.g.rotation.y = Math.atan2(-c.away.z, c.away.x); }
      else if (cs < 2.0) k = 1;
      else { k = 1 - smooth((cs - 2) / 4.5); if (cs < 6) c.g.rotation.y = Math.atan2(c.away.z, -c.away.x); }
      // blend from where the chicken was when startled, so it never jumps
      const w = smooth(Math.min(1, cs / 0.25)) * (cs > 6 ? 1 - (cs - 6) / 0.5 : 1);
      c.g.position.x = lerp(c.g.position.x, c.from.x, w) + c.away.x * k; c.g.position.z = lerp(c.g.position.z, c.from.z, w) + c.away.z * k;
    });
    crabs.forEach((c) => { c.g.position.x = c.base.x + Math.sin(t * 0.7 + c.p) * 0.4; });
    cloths.forEach((g, i) => { g.rotation.x = Math.sin(t * 2 + i) * 0.25; });
    smoke.forEach((s) => { s.t = (s.t + dt * 0.18) % 1; s.m.position.set(s.base.x + s.t * 0.6, s.base.y + s.t * 1.8, s.base.z + Math.sin(t + s.t * 4) * 0.1); s.m.scale.setScalar(0.6 + s.t * 1.6); s.m.material.opacity = 0.55 * (1 - s.t); });
    boat.position.y = Math.sin(t * 1.1) * 0.06; boat.rotation.z = Math.sin(t * 0.9) * 0.05 + tug; boat.position.x = -10.5 + Math.sin(t * 0.08) * 1.5;
    neck.rotation.z = Math.sin(t * 0.5) > 0.85 ? -0.9 : 0;
    birds.forEach((bd) => { bd.a += dt * 0.25; bd.g.position.set(Math.cos(bd.a) * bd.r, bd.h + Math.sin(t + bd.r) * 0.3, Math.sin(bd.a) * bd.r); bd.g.rotation.y = -bd.a; const f = Math.sin(t * 8 + bd.r) * 0.5; bd.wl.rotation.z = f; bd.wr.rotation.z = -f; });
    flutters.forEach((f) => { f.a += dt * f.s; f.g.position.set(f.c.x + Math.cos(f.a) * f.r, f.c.y + Math.sin(f.a * 2.3) * 0.25, f.c.z + Math.sin(f.a) * f.r); f.g.rotation.y = -f.a; const w = Math.sin(t * 18 + f.a * 5) * 0.9; f.wl.rotation.y = w; f.wr.rotation.y = -w; });
    keeper.marker.position.y = 2.05 + Math.sin(t * 2.2) * 0.1; keeper.marker.rotation.y += dt * 1.5;
    keeper.light.intensity = 3.2 + Math.sin(t * 9) * 0.3 + Math.sin(t * 13) * 0.2;
    keeper.g.rotation.y = Math.sin(t * 0.4) * 0.3 - 0.4;
    keeper.body.position.y = Math.abs(Math.sin(t * 2)) * 0.03;
    // the keeper of the chosen district glows with sparks; the other keeper keeps only their marker
    sparkOn += ((chosen === 'shore' ? 1 : 0) - sparkOn) * Math.min(1, dt * 2.5); sparks.p.material.opacity = sparkOn; sparks.p.visible = sparkOn > 0.01;
    for (let i = 0; i < 24; i++) { const [a, r, h, sp] = sparkSeed[i]; const aa = a + t * sp * 0.5; sparks.arr[i * 3] = Math.cos(aa) * r; sparks.arr[i * 3 + 1] = (h + t * 0.25 * sp) % 2.2; sparks.arr[i * 3 + 2] = Math.sin(aa) * r; }
    sparks.geo.attributes.position.needsUpdate = true;
    // far haze never sits over an opened district
    haze.forEach((h) => { const over = locked.some((d) => plots[d.id] && mistTarget[d.id] === 0 && !held.has(d.id) && Math.hypot(h.position.x - d.map.x, h.position.z - d.map.z) < 16); h.material.opacity += ((over ? 0 : 0.45) - h.material.opacity) * 0.02; h.visible = h.material.opacity > 0.005; });
    mists.forEach((m) => { m.s.position.x = m.base.x + Math.sin(t * 0.15 + m.p) * 0.8; m.s.material.opacity += (mistGoal(m.id) - m.s.material.opacity) * (mistGoal(m.id) === 0 ? 0.02 : 0.01); m.s.visible = !hiddenIds.has(m.id) && m.s.material.opacity > 0.005; });
    tFire.p.material.opacity = look.night * (0.65 + 0.3 * Math.sin(t * 2));
    if (look.night > 0.01) { for (let i = 0; i < 60; i++) { const [x, y, z, p] = tFireSeed[i]; tFire.arr[i * 3] = x + Math.sin(t * 0.4 + p) * 0.6; tFire.arr[i * 3 + 1] = y + Math.sin(t * 0.7 + p * 2) * 0.3; tFire.arr[i * 3 + 2] = z + Math.cos(t * 0.35 + p) * 0.6; } tFire.geo.attributes.position.needsUpdate = true; }
  }

  // Frame the town in the space left free by the cards: `free` is {top, bottom} in pixels.
  const frame = { w: 1, h: 1, free: null, tall: undefined }, shift = { w: 0, h: 0, hw: 1, hh: 1, at: 0, to: 0 };
  fitView();
  function resize(w, h, free) {
    Object.assign(frame, { w, h, free });
    const a = w / h; let hw, hh;
    if (a >= 1) { hh = 10.5 * spread; hw = hh * a; } else { hw = 10.2 * eff(a); hh = hw / a; }
    const tall = a < 0.85;
    if (tall !== frame.tall) {
      home.copy(tall ? TALL_HOME : LAND_HOME);
      controls.minPolarAngle = tall ? 0.4 : 0.5;
      if (frame.tall !== undefined) { camera.position.copy(controls.target).add(home); camera.lookAt(controls.target); }
    }
    frame.tall = tall;
    let d = 0;
    if (free) { const c = (free.top + free.bottom) / 2; d = clamp(hh * (2 * c / h - 1), -hh * 0.5, hh * 0.5); }
    // (#369) when only the cards' heights change (another district's words), the view glides to its new framing
    const snap = reduced || shift.w !== w || shift.h !== h;
    Object.assign(shift, { w, h, hw, hh, to: d }); if (snap) shift.at = d;
    applyShift();
  }
  function applyShift() { Object.assign(camera, { left: -shift.hw, right: shift.hw, top: shift.hh + shift.at, bottom: -shift.hh + shift.at }); camera.updateProjectionMatrix(); }
  function glideShift(dt) {
    const gap = shift.to - shift.at; if (!gap) return;
    shift.at = Math.abs(gap) < 0.002 ? shift.to : shift.at + gap * (1 - Math.exp(-3 * dt)); applyShift();
  }
  function applyLook(L) {
    scene.background = new THREE.Color(L.bg); scene.fog.color.set(L.bg);
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; lastSunPos.set(...L.sunPos); sun.position.copy(lastSunPos).add(sunCentre);
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    waterMat.color.set(L.water);
    lampLights.forEach((l) => { l.intensity = 3.2 * L.night; });
    hutLights.forEach((l) => { l.intensity = 0.6 + 2.6 * L.night; });
    foam.material.color.set(mixHex(0xf5faf6, 0x7d90aa, L.night));
    const tint = mixHex(0xffffff, 0x60708e, L.night); scene.traverse((o) => { if (o.isSprite) o.material.color.set(tint); });
  }
  // how much wider than the Shore alone the view is right now (some views widen further on tall screens)
  function eff(a = frame.w / frame.h) { return a < 1 && view && view.tall ? view.tall : spread; }
  // the mist starts to lift on a district when the one before it is finished
  // hold: the district opens (and the view widens) but its mist stays until releaseMist, so the visitor sees it clear
  function liftMist(id, hold = false) {
    if (!(id in mistTarget)) return;
    if (hold) held.add(id);
    const d = locked.find((x) => x.id === id), tg = tags.find((x) => x.id === id);
    if (plots[id]) {
      // a built district: the mist clears away and it opens, with its keeper and its surprises
      mistTarget[id] = 0; fitView();
      plots[id].root.visible = plots[id].sea.visible = true;
      if (placeholders[id]) placeholders[id].visible = false;
      plots[id].hits.forEach((h) => h.layers.set(0));
      if (tg) tg.hidden = true;
      tags.filter((x) => x.id === id + '-keeper' || x.id === id + '-go').forEach((x) => { x.hidden = false; });
      // the next district now shows in its mist
      const nx = nextOf[id];
      if (nx && hiddenIds.has(nx)) { hiddenIds.delete(nx); if (placeholders[nx]) placeholders[nx].visible = true; const nt = tags.find((x) => x.id === nx); if (nt) nt.hidden = false; }
      return;
    }
    mistTarget[id] = 0.4;
    if (d && tg) tg.el.textContent = `${d.name} · ${lab.lifting}`;
  }
  // where the view rests when a district is chosen on the map: its centre, framed as the Shore always was
  function focusOf(id) {
    if (plots[id]) return { target: plots[id].centre.clone().setY(0).add(plots[id].focusOff || new THREE.Vector3(0.3, 0, -0.6)), zoom: eff() * (plots[id].focusZoom || 0.95) };
    return { target: SHORE_VIEW.clone(), zoom: eff() };
  }
  // where the camera zooms in when stepping inside a district's places
  function placeCentre(id, which) {
    const pl = plots[id]; if (!pl) return null;
    if (which === 'lesson') return pl.keeper.g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.6, 0));
    return pl.root.localToWorld(pl.homeAt ? pl.homeAt.clone() : new THREE.Vector3(5.4, 1.0, -3.2));
  }
  function releaseMist(id) { held.delete(id); }
  // where the view rests over a district still in its mist (the Commons, until it's built)
  function mistFocus(id) { const d = locked.find((x) => x.id === id); return d ? { target: new THREE.Vector3(d.map.x, 0, d.map.z), zoom: eff() } : focusOf('shore'); }
  // a keeper greets the visitor when their district's mist lifts: two happy hops and their lantern glows brighter
  const greets = {};
  function greet(id) { if (plots[id] && plots[id].keeper) greets[id] = 0; }
  function greetUpdate(dt) {
    for (const id of Object.keys(greets)) {
      const k = plots[id].keeper, g = (greets[id] += dt / (reduced ? 3.2 : 2.4));
      const hop = g < 1 ? Math.abs(Math.sin(g * Math.PI * 2)) * (reduced ? 0.06 : 0.16) * (1 - g * 0.4) : 0;
      k.body.position.y += hop; k.light.intensity *= 1 + 1.2 * Math.sin(Math.min(1, g) * Math.PI);
      if (g >= 1) delete greets[id];
    }
  }
  function setPlace(id) { chosen = id; Object.entries(plots).forEach(([k, pl]) => pl.setChosen && pl.setChosen(k === id)); }
  const setReward = (id, on) => { if (id === 'crab-sign') crabSign.visible = on; };
  // testing only (build phase 1, December 2026): ?show=commons shows the Commons in town before it has a lesson,
  // worn as a first visitor will find it; add &mended to see it mended. Nothing is saved, and visitors never see it.
  { const q = new URLSearchParams(location.search);
    if ((q.get('show') || '').split(',').includes('commons') && plots.commons) { liftMist('commons'); plots.commons.setMended(q.has('mended')); window.commonsCheck = { camera, controls, plot: plots.commons, surprise }; } }
  return { setReward, releaseMist, mistFocus, greet, setPlace, focusOf, placeCentre, scene, camera, controls, update, resize, applyLook, liftMist, surprise, surpriseHits: [...surpriseHits, ...Object.values(plots).flatMap((p) => p.hits)], pickables: [keeperHit, groveHit, hutHit], tags, home, get target() { return target.clone(); }, groveCentre: new THREE.Vector3(MUD_C[0], 1, MUD_C[1]), hutCentre: new THREE.Vector3(HUT.x, 1.2, HUT.z), get frame() { return frame; } };
}
