// Shared building blocks: seeded randomness, noise, the per-face "painted" look,
// geometry helpers, soft textures, particles, tweens and small page utilities.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const $ = (id) => document.getElementById(id);
// Reduced motion follows the visitor's device setting. Adding ?motion=reduced to the
// address tries it out without changing the device.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).get('motion') === 'reduced';
export const isPhone = () => innerWidth < 640;

export const store = {
  get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } },
  remove(key) { try { localStorage.removeItem(key); } catch (e) { /* private mode */ } }
};

export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const mixHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const glow = (hex, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// colour every face, with a little dappled variation so surfaces read as painted
export function paint(g, color, amt = 0.1, scale = 0.7) {
  const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  const fn = typeof color === 'function' ? color : () => color;
  for (let i = 0; i < n; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    _c.set(fn(cx, cy, cz));
    const k = 1 + amt * ((vnoise(cx * scale + cy * 0.3, cz * scale - cy * 0.2) - 0.5) * 2) + amt * 0.5 * (hash2(cx * 9.1, cz * 7.3 + cy) - 0.5);
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = _c.r * k; col[(i + j) * 3 + 1] = _c.g * k; col[(i + j) * 3 + 2] = _c.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function part(geo, color, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.clearGroups();
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e);
  _s.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
  _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q, _s);
  g.applyMatrix4(_m);
  if (o.m) g.applyMatrix4(o.m);
  return paint(g, color, o.n ?? 0.08, o.ns ?? 0.7);
}
export function bake(parts, parent, opts = {}) {
  if (!parts.length) { const e = new THREE.Group(); parent.add(e); return e; }
  const m = new THREE.Mesh(mergeGeometries(parts, false), opts.mat || vcMat);
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true;
  parent.add(m); return m;
}
export function tubeArc(a, b, c, r, seg = 7) { return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), seg, r, 5); }
export function blob(cx, cz, r, n, jit, seed) {
  const rr = mulberry32(seed), radii = [];
  for (let i = 0; i < n; i++) radii.push(r * (1 + (rr() - 0.5) * 2 * jit));
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) radii[i] = (radii[(i + n - 1) % n] + radii[i] * 2 + radii[(i + 1) % n]) / 4;
  return radii.map((rad, i) => { const a = (i / n) * Math.PI * 2; return new THREE.Vector2(cx + Math.cos(a) * rad, -(cz + Math.sin(a) * rad)); });
}
// A rounded slab whose flat top sits exactly at `top`.
// (The prototype forgot that the bevel adds height above the slab, so its grass sat
// 0.21 units higher than everything placed on it. That is corrected here.)
export function slabGeo(pts, top, depth, bevel = 0.35) {
  const shape = new THREE.Shape(); shape.splineThru([...pts, pts[0]]);
  const thick = bevel * 0.7;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: thick, bevelSize: bevel, bevelSegments: 2, curveSegments: 3 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, top - depth - (bevel > 0 ? thick : 0), 0); return geo;
}
export function inPoly(x, z, pts) { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const xi = pts[i].x, zi = -pts[i].y, xj = pts[j].x, zj = -pts[j].y; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }

// Soft round and streaky textures, worked out pixel by pixel rather than drawn on a canvas (#238): an iPad draws
// canvas gradients with a fine dither, and where they fade to almost see-through that dither turned into specks of
// red, green and purple (clouds and glows showed as clusters of coloured dots). Here the colour stays pure and only
// the see-through amount fades, so every device draws them the same.
function softTex(w, h, fn) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a] = fn(x + 0.5, y + 0.5), i = ((h - 1 - y) * w + x) * 4;   // rows bottom-up, so it matches the canvas version
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = Math.round(clamp(a, 0, 1) * 255);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
// a colour-stop gradient: stops are [position, value] pairs, in order
const stops = (t, S) => { if (t <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (t <= S[i][0]) return lerp(S[i - 1][1], S[i][1], (t - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return S[S.length - 1][1]; };
const radial = (x, y, c, r0, r1) => clamp((Math.hypot(x - c, y - c) - r0) / (r1 - r0), 0, 1);
export const dotTex = softTex(64, 64, (x, y) => [255, 255, 255, stops(radial(x, y, 32, 2, 32), [[0, 1], [0.45, 0.85], [1, 0]])]);
export const mistTex = softTex(128, 128, (x, y) => { const t = radial(x, y, 64, 4, 64), k = Math.min(1, t / 0.5);
  return [lerp(255, 245, k), lerp(255, 248, k), lerp(255, 244, k), stops(t, [[0, 0.95], [0.5, 0.5], [1, 0]])]; });
export const rayTex = softTex(64, 256, (x, y) => [255, 240, 200, stops(y / 256, [[0, 0], [0.25, 0.7], [1, 0]]) * (1 - stops(x / 64, [[0, 1], [0.5, 0], [1, 1]]))]);

export function points(n, color, size, opts = {}) {
  const geo = new THREE.BufferGeometry(); const arr = new Float32Array(n * 3).fill(-999);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const m = new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, depthWrite: false, opacity: opts.opacity ?? 1, sizeAttenuation: opts.atten ?? true, blending: opts.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const p = new THREE.Points(geo, m); p.frustumCulled = false; return { p, arr, geo };
}

// tweens, driven by the main loop
export const tweens = [];
export function tween(dur, fn, done) { tweens.push({ t0: performance.now(), dur: Math.max(1, dur * 1000), fn, done }); }
export function runTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], e = clamp((now - tw.t0) / tw.dur, 0, 1);
    tw.fn(ease(e), e);
    if (e >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}

// Keeps a scene centred in the space the cards leave free, gliding to a new framing
// instead of jumping (so a growing text box never makes the world jerk).
export function viewFrame(camera) {
  const v = { w: 1, h: 1, cur: 0, target: 0, fov: null, fovTo: null };
  function apply() {
    if (v.fov !== null) camera.fov = v.fov;
    if (Math.abs(v.cur) < 0.5) camera.clearViewOffset();
    else camera.setViewOffset(v.w, v.h + 2 * Math.abs(v.cur), 0, v.cur > 0 ? 2 * v.cur : 0, v.w, v.h);
    camera.updateProjectionMatrix();
  }
  return {
    // top: bottom edge of the top bar; box: height taken by the box at the bottom (0 when none).
    // fov (the quiz rooms): the usual view angle. When the box grows tall (a question and its three answers) the view
    // also widens a little, at most `most` times, so the keeper stays clear of the box (#330, #331)
    // least: widen at least this much while a box shows (#372: the quay's stop 4, so the pink boat stays in view)
    set(w, h, top, box, snap, fov, most = 1.6, least = 1) {
      v.w = w; v.h = h;
      v.target = box > 0 ? h / 2 - (top + (h - box)) / 2 : 0;
      if (fov) {
        const free = Math.max(1, h - top - box), widen = box > 0 ? Math.min(most, Math.max(least, (0.62 * h) / free)) : 1;
        v.fovTo = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * widen) * 180 / Math.PI;
        if (v.fov === null) v.fov = v.fovTo;
      } else v.fov = v.fovTo = null;
      if (snap || reduced) { v.cur = v.target; if (v.fov !== null) v.fov = v.fovTo; }
      apply();
    },
    step(dt) {
      const moveFov = v.fov !== null && Math.abs(v.fovTo - v.fov) > 0.01;
      if (Math.abs(v.target - v.cur) < 0.5 && !moveFov) return;
      const k = Math.min(1, dt * 4);
      v.cur += (v.target - v.cur) * k; if (Math.abs(v.target - v.cur) < 0.5) v.cur = v.target;
      if (moveFov) v.fov += (v.fovTo - v.fov) * k;
      apply();
    }
  };
}

// A line of dialogue appearing letter by letter, smoothly (#357). The whole line is laid out at once with every letter
// invisible, so the box takes its final size straight away and nothing reflows or jumps as it types; each letter then
// fades in over a fifth of a second, paced by the frame clock at about 100 letters a second (the old pace). Returns a
// handle: cancel() stops it where it is. onDone is called once every letter has started to show.
export function typeText(el, text, onDone) {
  el.textContent = '';
  const frag = document.createDocumentFragment(), spans = [];
  for (const ch of text) { const s = document.createElement('span'); s.className = 'ty'; s.textContent = ch; frag.appendChild(s); spans.push(s); }
  el.appendChild(frag);
  let shown = 0, raf = 0; const t0 = performance.now();
  const step = (now) => {
    const want = Math.min(spans.length, Math.floor((now - t0) / 10) + 1);
    while (shown < want) spans[shown++].classList.add('on');
    if (shown < spans.length) raf = requestAnimationFrame(step); else { raf = 0; if (onDone) onDone(); }
  };
  raf = requestAnimationFrame(step);
  return { cancel() { if (raf) cancelAnimationFrame(raf); raf = 0; } };
}
export const stopType = (h) => { if (h) h.cancel(); };

// (#362) where a place's sun draws shadows. In a lesson it covers the slice (the size it was made with); while walking
// about it covers all the ground you can walk on (area: x0, x1, z0, z1, and the heights y0 to y1 of what stands there),
// so nobody's shadow stops at an unseen edge. The sun's direction, and so the light, doesn't change. Call the result
// with true or false as walking starts and ends, and with nothing whenever the sun has moved.
export function shadowArea(sun, scene, area) {
  const cam = sun.shadow.camera, own = { left: cam.left, right: cam.right, top: cam.top, bottom: cam.bottom, far: cam.far };
  const dir = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
  let on = false, base = null; scene.add(sun.target);
  return (walking) => {
    if (walking === undefined) base = sun.position.clone();          // the place has just put its sun where its light needs it
    else { if (!base) base = sun.position.clone(); on = walking; }
    if (!on) { Object.assign(cam, own); sun.target.position.set(0, 0, 0); sun.position.copy(base); cam.updateProjectionMatrix(); return; }
    dir.copy(base).normalize(); c.set((area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2, (area.z0 + area.z1) / 2);
    m.lookAt(dir, O, up).invert();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const x of [area.x0, area.x1]) for (const y of [area.y0, area.y1]) for (const z of [area.z0, area.z1]) { p.set(x, y, z).sub(c).applyMatrix4(m); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    // and never less than it covered before, so nothing beyond the walking ground loses its shadow
    if (!area.only) { p.copy(c).negate().applyMatrix4(m); x0 = Math.min(x0, p.x + own.left); x1 = Math.max(x1, p.x + own.right); y0 = Math.min(y0, p.y + own.bottom); y1 = Math.max(y1, p.y + own.top); }
    Object.assign(cam, { left: x0 - 0.8, right: x1 + 0.8, bottom: y0 - 0.8, top: y1 + 0.8, far: 110 });
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(dir, 55); cam.updateProjectionMatrix();
  };
}
