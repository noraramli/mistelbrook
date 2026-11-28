// The little tablet on the turn-your-tablet screen (#369, the owner's pick A: in the clouds). A small 3D model that turns
// from upright to sideways, its island staying the right way up. Loaded only while that screen shows (see index.html),
// and let go as soon as it has gone, before the town is painted.
import * as THREE from 'three';
import { ICON_KIT } from './icons.js';

const { add } = ICON_KIT;
const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
const slab = (w, h, r, d) => new THREE.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: false, curveSegments: 6 });
function tablet() {
  const g = new THREE.Group(), body = new THREE.Group(), isle = new THREE.Group(); g.add(body, isle);
  add(body, slab(2.0, 1.45, 0.16, 0.14), 0x3f5249, { z: -0.07, n: 0.04 });
  add(body, slab(1.78, 1.23, 0.06, 0.02), 0xa5d2cc, { z: 0.07, n: 0.05 });
  add(body, new THREE.SphereGeometry(0.03, 8, 6), 0xc9d4c8, { x: 0.945, z: 0.06 });
  // the town's little island, standing out of the screen
  isle.position.z = 0.2; const I = new THREE.Group(); I.rotation.x = 0.5; I.position.y = -0.1; isle.add(I);
  add(I, new THREE.CylinderGeometry(0.52, 0.58, 0.14, 12), 0xe4d0a4, { y: -0.1, n: 0.06 });
  add(I, new THREE.CylinderGeometry(0.43, 0.47, 0.1, 11), 0x8fbb6c, { y: 0, n: 0.16 });
  add(I, new THREE.BoxGeometry(0.3, 0.24, 0.24), 0xf6efe0, { x: 0.08, y: 0.17, z: 0.02, n: 0.05 });
  add(I, new THREE.ConeGeometry(0.28, 0.22, 4), 0x9d8ab8, { x: 0.08, y: 0.4, z: 0.02, ry: Math.PI / 4 });
  add(I, new THREE.BoxGeometry(0.07, 0.13, 0.02), 0x7a5d40, { x: 0.03, y: 0.115, z: 0.145 }); add(I, new THREE.BoxGeometry(0.06, 0.06, 0.02), 0xf5d36b, { x: 0.16, y: 0.18, z: 0.145 });
  [[-0.24, 0.04, 0.14, 0x7cad62], [-0.1, -0.2, 0.15, 0x5d8f4f], [0.32, 0.06, 0.09, 0xe8a7b4], [-0.14, 0.25, 0.08, 0xe8a7b4]].forEach(([x, z, q, c]) => { add(I, new THREE.CylinderGeometry(0.02, 0.03, 0.2, 5), 0x6e5745, { x, y: 0.1, z }); add(I, new THREE.IcosahedronGeometry(q, 0), c, { x, y: 0.2 + q * 0.6, z }); });
  return { g, body, isle };
}

export function startTurn(canvas) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).get('motion') === 'reduced';
  const size = canvas.clientWidth, r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(size, size, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffefd2, 2.2), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50), T = tablet();
  sun.position.set(2, 4, 5); scene.add(new THREE.HemisphereLight(0xfdf3e3, 0x8fa89a, 2.0), sun, T.g);
  cam.position.set(0, 0.3, 6.1); cam.lookAt(0, 0, 0); T.g.rotation.set(-0.16, -0.14, 0);
  let on = true; const t0 = performance.now();
  (function tick(now) {
    if (!on) return;
    const p = (Math.max(0, now - t0) / 4400) % 1, k = still ? 1 : THREE.MathUtils.smootherstep(p, 0.2, 0.52), fade = still ? 1 : Math.min(1, p / 0.06, (1 - p) / 0.06);
    T.body.rotation.z = Math.PI / 2 * (1 - k); T.isle.scale.setScalar(0.84 + 0.3 * k); T.g.scale.setScalar(0.97 + 0.03 * fade);
    r.render(scene, cam); canvas.style.opacity = fade;
    if (!still) requestAnimationFrame(tick);
  })(t0);
  return () => { on = false; scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); r.dispose(); r.forceContextLoss(); };
}
