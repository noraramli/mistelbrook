// Inside the windmill: the Millwright's workroom, where the Mill's quiz happens. The back half of the round
// tower, cut open at the front like the Tidewarden's hut (agreed sketch, November 2026, #142-#145): beams
// overhead, a crown wheel and a brake wheel turning slowly, the shaft down to the millstones under their
// hopper, flour sacks with a mouse at the spilt grain, the workbench with the open notebook, and a round
// window that shows the real sails sweeping past. Outside, the watermill on its stream and the sun-tile cottage.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, mulberry32, part, bake, glow, points, mixHex, viewFrame, reduced } from '../../core/helpers.js';
import { makeMillwright } from '../../core/characters.js';
import { STONE, WOOD, DARKWOOD, PLANK, ROPE, windmill as buildWindmill, watermill as buildWatermill, sunCottage, sack, tree, ribbon } from './parts.js';

export function createWindmillRoom({ renderer, host, getMode }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  controls.rotateSpeed = 0.45; controls.zoomSpeed = 0.6;

  const hemi = new THREE.HemisphereLight(0xfdf3e3, 0x8a6a4e, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd2, 1.4); sun.position.set(4, 9, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff6ea, 0.45); fill.position.set(0.3, 3, 9); scene.add(fill);

  const rr = mulberry32(61), R = 3.0, H = 3.1, P = [], D = [];
  const dsMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

  // ---------- outside: the hilltop falling away, so the room never floats in empty space ----------
  P.push(part(new THREE.CylinderGeometry(16, 22, 2.0, 18), 0x8fbb6c, { y: -1.12, n: 0.12, ns: 0.4 }));
  P.push(part(new THREE.CylinderGeometry(R + 0.35, R + 0.45, 0.3, 8), STONE, { y: -0.12, n: 0.12 }));
  for (let i = 0; i < 240; i++) {
    const a = rr() * 6.28, r = R + 0.7 + rr() * 9, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x > 3.9 && x < 6.6 && z > -4 && z < 6) continue;           // not on the stream or the watermill
    if (Math.hypot(x + 5.0, z - 1.2) < 1.4) continue;               // nor the cottage
    P.push(part(new THREE.ConeGeometry(0.05, 0.16, 4), [0x7fae5e, 0x9cc479, 0x6e9e55][i % 3], { x, y: -0.04, z }));
    if (i % 8 === 0) P.push(part(new THREE.SphereGeometry(0.045, 4, 3), [0xe8a7b4, 0xf5d36b, 0xb7a3d6][i % 3], { x: x + 0.1, y: 0.0, z }));
  }
  [[-6.2, -4], [-7.8, 1.0], [7.6, -4.5], [8.6, 2.5], [-2.5, -6.5], [3.0, -6.8], [-9, -2.5]].forEach(([x, z], k) => tree(P, x, -0.12, z, 1.3, k));

  // ---------- the floor, the back half of the round wall, beams and the cut edges ----------
  const FZ0 = -R * 0.96, FZ1 = 1.1;      // the floor reaches a little in front of the cut, not a whole stage (#183)
  for (let i = 0; i < 9; i++) P.push(part(new THREE.BoxGeometry(0.66, 0.1, FZ1 - FZ0), [0xa98762, 0xb39069, 0x9f7e5a][i % 3], { x: -R + 0.34 + i * 0.665, y: 0.05, z: (FZ0 + FZ1) / 2, n: 0.1 }));
  D.push(part(new THREE.CylinderGeometry(R, R, H, 8, 1, true, Math.PI / 2, Math.PI), 0xd9cdb5, { y: H / 2, n: 0.08 }));
  D.push(part(new THREE.CylinderGeometry(R + 0.16, R + 0.16, H, 8, 1, true, Math.PI / 2, Math.PI), 0xe9dfc8, { y: H / 2, n: 0.08 }));
  [-1, 1].forEach((s) => P.push(part(new THREE.BoxGeometry(0.22, H, 0.22), 0xc9bba0, { x: s * (R + 0.06), y: H / 2, z: 0, n: 0.08 })));
  [-1.2, 0, 1.2].forEach((x) => P.push(part(new THREE.BoxGeometry(0.14, 0.16, 2 * R), DARKWOOD, { x, y: H + 0.02, z: -0.1 })));
  P.push(part(new THREE.BoxGeometry(2 * R + 0.3, 0.16, 0.16), DARKWOOD, { y: H + 0.02, z: -1.2 }));
  // ---------- the millstones on their platform, the hopper above, and the shaft ----------
  P.push(part(new THREE.BoxGeometry(1.7, 0.5, 1.5), PLANK, { x: 0.05, y: 0.35, z: -0.9, n: 0.12 }));
  P.push(part(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 12), 0xb8b2a6, { x: 0.05, y: 0.69, z: -0.9, n: 0.1 }));
  P.push(part(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 12, 1, true), WOOD, { x: 0.05, y: 0.89, z: -0.9 }));
  P.push(part(new THREE.ConeGeometry(0.42, 0.55, 4, 1, true), PLANK, { x: 0.05, y: 1.45, z: -0.9, rx: Math.PI, ry: Math.PI / 4 }));
  [[-0.3, -1.25], [0.4, -1.25], [-0.3, -0.55], [0.4, -0.55]].forEach(([x, z]) => P.push(part(new THREE.BoxGeometry(0.05, 0.62, 0.05), WOOD, { x, y: 1.35, z })));
  P.push(part(new THREE.CylinderGeometry(0.07, 0.07, H - 1.0, 8), DARKWOOD, { x: 0.05, y: 1.0 + (H - 1.0) / 2, z: -0.9 }));
  // a little heap of flour where the stones let it out
  P.push(part(new THREE.ConeGeometry(0.22, 0.12, 8), 0xf3efe6, { x: 0.05, y: 0.66, z: -0.12 }));
  // ---------- flour sacks and spilt grain ----------
  sack(P, -2.15, 0.1, -0.85, false, 0.3); sack(P, -1.8, 0.1, -0.45, false, -0.4); sack(P, -2.3, 0.1, 0.2, true, 0.9); sack(P, -2.25, 0.1, 0.7, false, 0.2);
  for (let i = 0; i < 18; i++) P.push(part(new THREE.SphereGeometry(0.022, 4, 3), 0xe8c27a, { x: -1.6 + rr() * 0.4, y: 0.11, z: 0.3 + rr() * 0.4 }));
  // ---------- the workbench with the Millwright's notebook, a spanner and a hammer ----------
  P.push(part(new THREE.BoxGeometry(1.5, 0.1, 0.65), PLANK, { x: 1.7, y: 0.85, z: -1.3, ry: -0.35 }));
  [[1.05, -1.25], [2.25, -1.85], [1.25, -0.75], [2.45, -1.3]].forEach(([x, z]) => P.push(part(new THREE.BoxGeometry(0.08, 0.8, 0.08), WOOD, { x, y: 0.45, z })));
  P.push(part(new THREE.BoxGeometry(0.28, 0.025, 0.36), 0xf1e6c8, { x: 1.55, y: 0.92, z: -1.15, ry: -0.35, rz: 0.08 }), part(new THREE.BoxGeometry(0.28, 0.025, 0.36), 0xf1e6c8, { x: 1.83, y: 0.92, z: -1.25, ry: -0.35, rz: -0.08 }), part(new THREE.BoxGeometry(0.6, 0.012, 0.38), 0x7f6c9e, { x: 1.69, y: 0.9, z: -1.2, ry: -0.35 }));
  P.push(part(new THREE.BoxGeometry(0.3, 0.025, 0.04), 0x8a9298, { x: 2.15, y: 0.92, z: -1.55, ry: 0.4 }), part(new THREE.TorusGeometry(0.05, 0.015, 4, 8, Math.PI * 1.5), 0x8a9298, { x: 2.33, y: 0.92, z: -1.63, rx: Math.PI / 2 }));
  P.push(part(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 5), WOOD, { x: 1.2, y: 0.92, z: -0.95, rz: Math.PI / 2, ry: 0.6 }), part(new THREE.BoxGeometry(0.06, 0.06, 0.13), 0x6f777c, { x: 1.08, y: 0.93, z: -1.05, ry: 0.6 }));
  // ---------- a shelf of jars and a coil of rope on a peg ----------
  P.push(part(new THREE.BoxGeometry(1.0, 0.06, 0.26), PLANK, { x: 1.85, y: 1.9, z: -2.0, ry: -0.4 }));
  for (let k = 0; k < 5; k++) P.push(part(new THREE.CylinderGeometry(0.06, 0.07, 0.18 + (k % 3) * 0.04, 7), [0x9cc4b8, 0xe8c27a, 0xb7a3d6, 0xd9a07a][k % 4], { x: 1.5 + k * 0.17, y: 2.03, z: -1.85 - k * 0.07 }));
  [0, 0.06].forEach((dz) => P.push(part(new THREE.TorusGeometry(0.2, 0.05, 5, 12), ROPE, { x: 2.55, y: 1.55, z: -1.0 + dz, ry: -Math.PI / 2.6, n: 0.2, ns: 8 })));
  // ---------- the lantern over the workbench, on its chain ----------
  P.push(part(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 3), 0x4c5a55, { x: 1.6, y: H - 0.35, z: -1.15 }));
  // the roof: the back half of the windmill's rounded cap, warm boards inside and brown outside, cut open at the
  // front like the hut's and the net loft's, so its rafters show (#183)
  D.push(part(new THREE.SphereGeometry(R + 0.02, 14, 6, Math.PI, Math.PI, 0, Math.PI / 2), 0xc2a07a, { y: H + 0.08, sy: 0.62, n: 0.1, ns: 4 }));
  D.push(part(new THREE.SphereGeometry(R + 0.2, 14, 6, Math.PI, Math.PI, 0, Math.PI / 2), 0x7a6048, { y: H + 0.08, sy: 0.66, n: 0.12, ns: 3 }));
  for (let k = 0; k <= 6; k++) P.push(part(new THREE.TorusGeometry(R - 0.04, 0.06, 4, 12, Math.PI / 2), DARKWOOD, { y: H + 0.08, ry: k * Math.PI / 6, sy: 0.62 }));
  P.push(part(new THREE.TorusGeometry(R + 0.02, 0.08, 4, 16, Math.PI), DARKWOOD, { y: H + 0.1, rx: -Math.PI / 2 }));   // the rim where the cap sits on the wall
  bake(P, scene); bake(D, scene, { mat: dsMat });
  const lanternGlow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffcf72, 2.2)); lanternGlow.position.set(1.6, H - 0.75, -1.15); scene.add(lanternGlow);
  const lanternLight = new THREE.PointLight(0xffc56b, 1.6, 6, 2); lanternLight.position.set(1.6, H - 0.85, -1.15); scene.add(lanternLight);

  // ---------- the gears overhead: the big crown wheel and the brake wheel, turning slowly ----------
  const crown = new THREE.Group(); crown.position.set(0.05, H - 0.45, -0.9); scene.add(crown);
  { const CP = [part(new THREE.TorusGeometry(0.85, 0.07, 5, 20), WOOD, { rx: Math.PI / 2 })];
    for (let k = 0; k < 4; k++) CP.push(part(new THREE.BoxGeometry(1.7, 0.08, 0.1), DARKWOOD, { ry: k * Math.PI / 4 }));
    for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10; CP.push(part(new THREE.BoxGeometry(0.08, 0.14, 0.12), PLANK, { x: Math.cos(a) * 0.85, y: 0.09, z: Math.sin(a) * 0.85, ry: -a })); }
    bake(CP, crown); }
  const brake = new THREE.Group(); brake.position.set(0.05, H - 0.2, -2.1); scene.add(brake);
  { const BP = [part(new THREE.TorusGeometry(0.55, 0.06, 5, 18), WOOD, {}), part(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 8), DARKWOOD, { z: -0.4, rx: Math.PI / 2 })];
    for (let k = 0; k < 3; k++) BP.push(part(new THREE.BoxGeometry(1.1, 0.07, 0.07), DARKWOOD, { rz: k * Math.PI / 3 }));
    for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; BP.push(part(new THREE.BoxGeometry(0.1, 0.12, 0.12), PLANK, { x: Math.cos(a) * 0.55, y: Math.sin(a) * 0.55, z: 0.08, rz: a })); }
    bake(BP, brake); }

  // ---------- the round window: a small live view of the real sails sweeping past outside ----------
  const wa = Math.PI + Math.PI / 8, wr = (R - 0.04) * Math.cos(Math.PI / 8), wpos = new THREE.Vector3(Math.sin(wa) * wr, 1.75, Math.cos(wa) * wr);
  const rt = new THREE.WebGLRenderTarget(256, 256);
  const wScene = new THREE.Scene(); wScene.background = new THREE.Color(0x9cd0d4);
  const wHemi = new THREE.HemisphereLight(0xfffaf0, 0x8fbb6c, 1.5); wScene.add(wHemi);
  const wsun = new THREE.DirectionalLight(0xfff0d6, 1.6); wsun.position.set(3, 5, 4); wScene.add(wsun);
  const outside = buildWindmill(wScene, { y: -2.25 });
  const wCam = new THREE.PerspectiveCamera(46, 1, 0.1, 50); wCam.position.set(0.75, -0.55, 2.7); wCam.lookAt(0.75, -0.55, 0);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), new THREE.MeshBasicMaterial({ map: rt.texture })); win.position.copy(wpos); win.lookAt(0, 1.75, 0); scene.add(win);
  const frameM = bake([part(new THREE.TorusGeometry(0.48, 0.07, 6, 20), DARKWOOD, {}), part(new THREE.BoxGeometry(0.92, 0.04, 0.04), DARKWOOD, {}), part(new THREE.BoxGeometry(0.04, 0.92, 0.04), DARKWOOD, {})], scene);
  frameM.position.copy(wpos); frameM.lookAt(0, 1.75, 0); frameM.translateZ(0.02);

  // ---------- the mouse nibbling spilt grain ----------
  const mouse = new THREE.Group(); mouse.position.set(-1.35, 0.1, 0.55); mouse.rotation.y = -2.4; scene.add(mouse);
  bake([part(new THREE.CapsuleGeometry(0.05, 0.07, 3, 6), 0x9a9490, { y: 0.05, rz: Math.PI / 2 }), part(new THREE.TorusGeometry(0.08, 0.008, 3, 8, Math.PI), 0xc9a9a0, { x: -0.1, y: 0.02, rx: Math.PI / 2 })], mouse);
  const mhead = new THREE.Group(); mhead.position.set(0.07, 0.06, 0); mouse.add(mhead);
  bake([part(new THREE.ConeGeometry(0.04, 0.09, 6), 0x9a9490, { x: 0.03, rz: -Math.PI / 2 }), part(new THREE.SphereGeometry(0.025, 5, 4), 0xc9a9a0, { y: 0.04, z: 0.03 }), part(new THREE.SphereGeometry(0.025, 5, 4), 0xc9a9a0, { y: 0.04, z: -0.03 })], mhead);

  // ---------- outside: the watermill on its stream (right) and the cottage with sun-tiles (left) ----------
  const waterMats = [];
  const sPts = []; for (let z = -7; z <= 7; z += 0.3) sPts.push(new THREE.Vector3(4.55 + Math.sin(z * 0.35) * 0.3, -0.06, z));
  { const m = new THREE.MeshLambertMaterial({ color: 0x5aa3a8, flatShading: true }); waterMats.push(m); scene.add(new THREE.Mesh(ribbon(sPts, 0.55, 0), m)); }
  const wmill = buildWatermill(scene, { x: 5.45, y: -0.12, z: 0.2, ry: 0.15, s: 0.85, footing: 0.3 });
  const tileMat = new THREE.MeshStandardMaterial({ color: 0x34546f, roughness: 0.3, metalness: 0.35, flatShading: true });
  sunCottage(scene, tileMat, { x: -5.0, y: -0.1, z: 1.2, ry: 0.5, s: 0.9, footing: 0.3 });

  // ---------- the Millwright, by her millstones ----------
  const keeper = makeMillwright(1); keeper.marker.visible = false; keeper.g.position.set(-0.55, 0.1, 0.45); scene.add(keeper.g);

  // ---------- flour dust drifting in the lantern light ----------
  const motes = points(24, 0xfff1c8, 0.05, { add: true, opacity: 0.6 }); scene.add(motes.p);
  const moteSeed = Array.from({ length: 24 }, () => [-1.2 + rr() * 3.4, 0.6 + rr() * 1.9, -1.8 + rr() * 2.2, rr() * 6]);

  const sp = reduced ? 0.35 : 1;
  function update(t, dt) {
    view.step(dt);
    crown.rotation.y = t * 0.25 * sp; brake.rotation.z = -t * 0.25 * sp; outside.sails.rotation.z = -t * 0.6 * sp;
    wmill.wheel.rotation.z = -t * 1.2 * sp;
    // draw the window's little view of the sails
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(wScene, wCam); renderer.setRenderTarget(prev);
    mhead.rotation.z = -0.35 - Math.abs(Math.sin(t * 4 * sp)) * 0.25;
    keeper.light.intensity = 1.6 + Math.sin(t * 9) * 0.2 + Math.sin(t * 13) * 0.15;
    keeper.body.position.y = Math.abs(Math.sin(t * 1.8)) * 0.02;
    const want = Math.atan2(camera.position.x - keeper.g.position.x, camera.position.z - keeper.g.position.z) * 0.8;
    keeper.g.rotation.y += (want - keeper.g.rotation.y) * Math.min(1, dt * 3);
    lanternLight.intensity = lanternBase + Math.sin(t * 7) * 0.12;
    for (let i = 0; i < 24; i++) { const [x, y, z, p] = moteSeed[i]; motes.arr[i * 3] = x + Math.sin(t * 0.2 + p) * 0.3; motes.arr[i * 3 + 1] = y + Math.sin(t * 0.15 + p * 2) * 0.25; motes.arr[i * 3 + 2] = z + Math.cos(t * 0.18 + p) * 0.3; }
    motes.geo.attributes.position.needsUpdate = true;
  }

  // keep the room in the space between the top bar and the quiz box
  // aimed low enough that the Millwright stands clear of the question box, three-quarters of her or more (#329)
  const HOME = { pos: new THREE.Vector3(0.3, 2.25, 8.8), target: new THREE.Vector3(0, 1.0, -0.5) };
  const view = viewFrame(camera);
  function frameView(snap) {
    const w = host.clientWidth, h = host.clientHeight, d = $('quizBox'), top = $('hutTop');
    const inside = getMode() === 'hut';
    camera.aspect = w / h;
    // (the view also widens a little while a question's answers make the box tall, #330)
    view.set(w, h, inside && top ? top.getBoundingClientRect().bottom : 0, inside && d ? d.getBoundingClientRect().height + 16 : 0, snap, w / h < 0.8 ? 60 : 40);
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
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1] * 0.6;
    hemi.color.set(mixHex(L.hemi[0], 0xc9b494, L.night * 0.5)); hemi.groundColor.set(mixHex(L.hemi[1], 0x6e5745, 0.5)); hemi.intensity = L.hemi[2] * (1 + L.night * 0.5) + 0.15;
    fill.intensity = 0.45 + L.night * 0.3;
    lanternBase = 1.6 + L.night * 3.2;
    motes.p.material.opacity = 0.6 * (1 - L.night * 0.7);
    waterMats.forEach((m) => m.color.set(L.water));
    tileMat.color.set(L.night ? 0x1c2a38 : 0x34546f);
    // the view through the window follows the light too
    wScene.background = new THREE.Color(mixHex(mixHex(L.bg, 0x9cd0d4, 0.45), 0x34506a, L.night));
    wHemi.intensity = 1.5 - L.night * 0.9; wsun.intensity = 1.6 - L.night * 1.2;
  }

  return { scene, camera, controls, update, frameView, applyLook, arrive };
}
