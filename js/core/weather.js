// The weather of the day (#453, the owner's pick 2.1 on review/life-ideas.html; the quay first, #455).
// Each day has its own gentle weather, the same all day for everyone, on top of the light the visitor chose: clear,
// breezy, a misty morning, a light shower followed by a rainbow, or still and glassy. Never stormy, never so misty you
// can't see. It only shows while walking about, and fades as the lesson begins.
// No sounds yet: any new sound waits for the owner's ear.
// One weather for the whole town each day (#471): it was picked per place, so the quay could be wet while the hill was
// sunny. Rain and mist clear before anyone starts their work outdoors (the birdwatcher, the washing): `clear` says when.
// Testing: ?weather=clear | breezy | mist | shower | still
import * as THREE from 'three';
import { mulberry32, reduced, smooth, clamp, mistTex } from './helpers.js';

export const WEATHERS = ['clear', 'breezy', 'mist', 'shower', 'still'];
// the day number by the visitor's own clock, so "the weather of the day" and "the visitors of the day" change at midnight
export const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
// a different, steady pick for each day and each place (and each kind of pick), from the day number
export const dayRandom = (salt) => mulberry32(today() * 7919 + salt);

export function weatherOfDay() {
  const q = new URLSearchParams(location.search).get('weather');
  if (WEATHERS.includes(q)) return q;
  const r = dayRandom(2 * 31 + 5)();   // the quay's old pick (salt 2), now the whole town's
  // most days are clear or breezy; showers and mist now and then; a still, glassy day now and then
  return r < 0.34 ? 'clear' : r < 0.56 ? 'breezy' : r < 0.72 ? 'mist' : r < 0.88 ? 'shower' : 'still';
}

// The effects, for one place. The place says where its puddles lie, where the rainbow stands, where mist can lie low
// (over water and the far edges, never on the paths), and how to make a ring on the water.
// `scale` is how big the place is drawn against a person (the mangroves are drawn bigger): the rain, the leaves and the
// mist's layers grow with it. `waterY(x, z)` gives the water's height for rain rings the weather draws itself, where a
// place has no rings of its own (`waterRing`).
export function createWeather({ scene, camera, groundAt, puddles = [], rainbow = null, mistSpots = [], waterRing = null, onWater = () => false, waterY = null, scale = 1, salt = 1 }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  let kind = 'clear', on = false, T = 0, key = 'morning';
  // what the place reads each frame: how strong the breeze is and how big the waves (eased, never jumping)
  const now = { wind: 1, waves: 1, dim: 0, fog: 0 };
  const want = { wind: 1, waves: 1 };
  const mats = [];

  // ---------- the shower: soft streaks of rain round the visitor, rings on the water, puddles, then a rainbow ----------
  const N = Math.round(420 * Math.min(3.5, scale * scale)), BOX = { x: 14 * scale, y: 9 * scale, z: 14 * scale };   // as thick where the place is drawn bigger
  const rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(N * 6), drops = new Float32Array(N * 3);
  const rr = mulberry32(455);
  for (let i = 0; i < N; i++) { drops[i * 3] = (rr() - 0.5) * BOX.x; drops[i * 3 + 1] = rr() * BOX.y; drops[i * 3 + 2] = (rr() - 0.5) * BOX.z; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; root.add(rain);
  // puddles on the paving: flat, pale, a little shiny, growing while it rains and drying slowly after
  const pudMat = new THREE.MeshLambertMaterial({ color: 0x9fb6bf, transparent: true, opacity: 0, depthWrite: false });
  mats.push(pudMat);
  const pud = puddles.map(([x, z, r, ry]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 14).rotateX(-Math.PI / 2), pudMat); m.scale.set(1.5, 1, 1); m.rotation.y = ry || 0; m.position.set(x, groundAt(x, z) + 0.012, z); m.renderOrder = 1; root.add(m); return m; });
  // the rainbow: a soft arc of seven bands standing far out over the water, by day and at golden hour only
  let bow = null;
  if (rainbow) {
    // (#474, the owner: it looked like "a swirl of candy", too sharp) the colours now melt into each other across the
    // band instead of seven hard stripes, the band fades away softly at both edges, and it is half as wide again
    // (red outside, violet inside, as in a real rainbow)
    const cols = [0xb79ad0, 0x9a9ad6, 0x8fbfd9, 0x9fcf8e, 0xf1dc83, 0xeeb27a, 0xe58b8b].map((h) => new THREE.Color(h));
    const bw = 1.5 * scale, geo = new THREE.RingGeometry(rainbow.r - bw, rainbow.r, 96, 28, 0, Math.PI), c = [], p = geo.attributes.position, col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const f = clamp((Math.hypot(p.getX(i), p.getY(i)) - (rainbow.r - bw)) / bw, 0, 1), u = f * 6, k = Math.min(5, Math.floor(u));
      col.copy(cols[k]).lerp(cols[k + 1], smooth(u - k));
      c.push(col.r, col.g, col.b, Math.pow(Math.sin(f * Math.PI), 0.9));   // soft at both edges, fullest in the middle
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
    bow = new THREE.Mesh(geo, m); bow.position.set(rainbow.x, rainbow.y || 0, rainbow.z); bow.rotation.y = rainbow.ry || 0; bow.renderOrder = -1; root.add(bow);
  }
  // when the shower comes: a little while after you arrive, for about 50 seconds; the rainbow after it
  const SHOWER = { at: 12, len: 50 }, BOW = { len: 75 };

  // ---------- the misty morning: soft mist lying low over the water and the far edges, lifting slowly ----------
  // (#458) the mist lies flat, in three thin soft layers just above the water or the grass: upright clouds dipped into
  // the sea, which cut them off along a hard straight line. Each layer sits clear of the highest ground under it.
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, color: 0xf4f2ea, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const mistGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mist = [];
  mistSpots.forEach(([x, , z, s], i) => {
    let base = -Infinity;
    for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2]]) {
      const px = x + a * s, pz = z + b * s; base = Math.max(base, onWater(px, pz) ? 0.02 : groundAt(px, pz));
    }
    [[0.12, 1, 0, 0], [0.3, 0.82, 0.12, -0.08], [0.52, 0.66, -0.1, 0.1]].forEach(([dy, k, ox, oz], j) => {
      const m = new THREE.Mesh(mistGeo, mistMat); m.scale.set(s * k, 1, s * 0.62 * k); m.rotation.y = (i * 0.7 + j * 0.9) % 3;
      m.position.set(x + ox * s, base + dy * scale, z + oz * s); m.renderOrder = 2;
      m.userData = { x: x + ox * s, z: z + oz * s, p: i * 1.3 + j * 0.4 }; root.add(m); mist.push(m);
    });
  });

  // ---------- the breeze: a few leaves and petals carried past you ----------
  // (#456) a leaf's own shape, not a little square: pointed at both ends, widest just past the middle, and folded a
  // little along its middle so its two halves catch the light differently as it tumbles
  function leafGeometry() {
    const L = 0.13, W = 0.034, fold = 0.012;
    const rib = [[-L / 2, 0], [-L * 0.25, 0], [0, 0], [L * 0.25, 0], [L / 2, 0]];
    const half = (sgn) => [[-L / 2, 0], [-L * 0.25, W * 0.62], [0, W], [L * 0.25, W * 0.8], [L / 2, 0]].map(([x, y]) => [x, y * sgn]);
    const pos = [];
    [1, -1].forEach((sgn) => {
      const edge = half(sgn);
      for (let i = 0; i < 4; i++) {
        const a = rib[i], b = rib[i + 1], c = edge[i], d = edge[i + 1], z = (q) => (q[1] === 0 ? 0 : fold);
        // two triangles between the middle and the edge (the end ones are thin slivers that close to the points)
        pos.push(a[0], a[1], z(a), b[0], b[1], z(b), d[0], d[1], z(d));
        pos.push(a[0], a[1], z(a), d[0], d[1], z(d), c[0], c[1], z(c));
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }
  const LEAVES = 14, leafMesh = new THREE.InstancedMesh(leafGeometry(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }), LEAVES);
  leafMesh.frustumCulled = false; root.add(leafMesh);
  const leafCols = [0x7cad62, 0x9cc479, 0xf3b8c4, 0xd9c39a];
  for (let i = 0; i < LEAVES; i++) leafMesh.setColorAt(i, new THREE.Color(leafCols[i % 4]));
  const leaves = Array.from({ length: LEAVES }, () => ({ p: new THREE.Vector3(), t: -1, s: 0 }));
  const WIND = new THREE.Vector3(1, 0, 0.35).normalize();   // the breeze comes in off the land, out over the water
  const dummy = new THREE.Object3D();

  // rain rings the weather draws itself: a small pool of thin pale rings that spread and fade on the water
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe8f6f2, transparent: true, opacity: 0, depthWrite: false });
  const myRings = waterY ? Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.1 * scale, 0.006 * scale, 3, 18).rotateX(Math.PI / 2), ringMat.clone()); m.visible = false; root.add(m); return { m, t: 9 }; }) : [];
  let ringNext = 0;
  function ownRing(x, z) { const r = myRings[ringNext++ % myRings.length]; r.t = 0; r.m.position.set(x, waterY(x, z) + 0.01, z); r.m.visible = true; }
  const isDayish = () => key !== 'night';
  function start(k, lightKey) {
    kind = k; key = lightKey; on = true; T = 0; root.visible = true;
    want.wind = kind === 'breezy' ? 1.8 : kind === 'still' ? 0.25 : kind === 'shower' ? 1.3 : 1;
    want.waves = kind === 'breezy' ? 1.45 : kind === 'still' ? 0.35 : 1;
    now.wind = want.wind; now.waves = want.waves; now.dim = 0; now.fog = kind === 'mist' && key === 'morning' ? 1 : 0;
    rainMat.opacity = 0; pudMat.opacity = 0; if (bow) bow.material.opacity = 0; mistMat.opacity = 0;
    leaves.forEach((l) => { l.t = -1; }); for (let i = 0; i < LEAVES; i++) { dummy.scale.setScalar(0.0001); dummy.updateMatrix(); leafMesh.setMatrixAt(i, dummy.matrix); } leafMesh.instanceMatrix.needsUpdate = true;
  }
  function stop() { on = false; root.visible = false; now.wind = 1; now.waves = 1; now.dim = 0; now.fog = 0; }

  const ease = (v, goal, rate, dt) => v + (goal - v) * Math.min(1, dt * rate);
  function update(t, dt, lightKey) {
    if (!on) return;
    key = lightKey; T += dt;
    const sp = reduced ? 0.5 : 1;
    // ----- the shower -----
    let wet = 0;
    if (kind === 'shower') {
      const s = T - SHOWER.at;
      wet = s < 0 ? 0 : s < 6 ? smooth(s / 6) : s < SHOWER.len - 8 ? 1 : s < SHOWER.len ? 1 - smooth((s - (SHOWER.len - 8)) / 8) : 0;
      rainMat.opacity = 0.32 * wet * (key === 'night' ? 0.6 : 1);
      rain.visible = wet > 0.01;
      if (rain.visible) {
        const c = camera.position, fall = 7 * sp * scale, slant = 0.6 * now.wind * scale;
        for (let i = 0; i < N; i++) {
          let y = drops[i * 3 + 1] - fall * dt; if (y < 0) y += BOX.y; drops[i * 3 + 1] = y;
          const x = c.x + drops[i * 3], z = c.z + drops[i * 3 + 2], yy = c.y - 3 * scale + y;
          rainPos[i * 6] = x; rainPos[i * 6 + 1] = yy; rainPos[i * 6 + 2] = z;
          rainPos[i * 6 + 3] = x - slant * 0.05; rainPos[i * 6 + 4] = yy + 0.32 * scale; rainPos[i * 6 + 5] = z - slant * 0.02;
        }
        rainGeo.attributes.position.needsUpdate = true;
        // rings where drops land on the water nearby
        if ((waterRing || waterY) && Math.random() < dt * (waterRing ? 5 : 9) * wet) { const a = Math.random() * Math.PI * 2, d = (1 + Math.random() * 6) * scale, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (onWater(x, z)) { if (waterRing) waterRing(x, z, 0.35 * scale); else ownRing(x, z); } }
      }
      // puddles grow while it rains and dry slowly after (about a minute and a half)
      const pudGoal = s < 0 ? 0 : s < SHOWER.len ? Math.min(1, s / 20) : Math.max(0, 1 - (s - SHOWER.len) / 90);
      pudMat.opacity = 0.5 * pudGoal;
      // the rainbow, once the rain has passed (not at night)
      if (bow) { const b = s - SHOWER.len + 2, k = b < 0 ? 0 : b < 8 ? smooth(b / 8) : b < BOW.len - 10 ? 1 : b < BOW.len ? 1 - smooth((b - BOW.len + 10) / 10) : 0; bow.material.opacity = ease(bow.material.opacity, isDayish() ? 0.62 * k : 0, 1.5, dt); bow.visible = bow.material.opacity > 0.005; }
    }
    now.dim = ease(now.dim, wet * 0.3, 1.2, dt);
    myRings.forEach((r) => { if (!r.m.visible) return; r.t += dt * sp; const u = Math.min(1, r.t / 1.1); r.m.scale.setScalar(0.4 + u * 2.4); r.m.material.opacity = (1 - u) * 0.6 * (key === 'night' ? 0.5 : 1); if (u >= 1) r.m.visible = false; });
    // ----- the misty morning: only by day; it lifts slowly over the first few minutes, and goes if the light turns -----
    // (#471) it lifts right away over about two minutes, so the day's work can start once it's clear
    const mistGoal = kind === 'mist' && key === 'morning' ? Math.max(0, 1 - T / 120) : 0;
    now.fog = ease(now.fog, mistGoal, 0.6, dt);
    mistMat.opacity = 0.2 * now.fog;
    mist.forEach((m) => { m.visible = now.fog > 0.01; m.position.x = m.userData.x + Math.sin(t * 0.03 * sp + m.userData.p) * 1.6; m.position.z = m.userData.z + Math.cos(t * 0.025 * sp + m.userData.p) * 0.8; });
    // ----- the breeze, and the waves it makes -----
    now.wind = ease(now.wind, want.wind, 0.5, dt); now.waves = ease(now.waves, want.waves, 0.5, dt);
    const blowing = kind === 'breezy' ? 1 : 0;
    if (blowing || leaves.some((l) => l.t >= 0)) {
      const c = camera.position;
      leaves.forEach((l, i) => {
        if (l.t < 0) {
          if (!blowing || Math.random() > dt * 1.2) { dummy.scale.setScalar(0.0001); dummy.updateMatrix(); leafMesh.setMatrixAt(i, dummy.matrix); return; }
          // starts upwind of you, a little above head height, and is carried past
          const side = (Math.random() - 0.5) * 8;
          l.p.set(c.x - (WIND.x * 6 + WIND.z * side) * scale, c.y + (0.4 + Math.random() * 1.2) * scale, c.z - (WIND.z * 6 - WIND.x * side) * scale); l.t = 0; l.s = Math.random() * 6;
        }
        l.t += dt * sp;
        l.p.addScaledVector(WIND, dt * 1.9 * sp * scale); l.p.y -= dt * 0.18 * sp * scale;
        dummy.position.set(l.p.x, l.p.y + Math.sin(l.t * 3 + l.s) * 0.12 * scale, l.p.z);
        dummy.rotation.set(Math.sin(l.t * 4 + l.s) * 1.3, l.t * 2.5 + l.s, Math.cos(l.t * 3 + l.s) * 0.9); dummy.scale.setScalar(scale);
        if (l.t > 7 || l.p.y < groundAt(l.p.x, l.p.z)) { l.t = -1; dummy.scale.setScalar(0.0001); }
        dummy.updateMatrix(); leafMesh.setMatrixAt(i, dummy.matrix);
      });
      leafMesh.instanceMatrix.needsUpdate = true;
    }
  }
  // follow the walking world's fade as the lesson begins
  function fade(op) { root.visible = on && op > 0.02; }

  // (#471) has the weather cleared enough for work outdoors? Not while a shower is on its way or falling (it comes a
  // little after you arrive), nor while a misty morning's mist still lies about
  const clear = () => !on || (kind === 'shower' ? T > SHOWER.at + SHOWER.len : kind === 'mist' && key === 'morning' ? now.fog < 0.08 && T > 20 : true);
  return { start, stop, update, fade, now, get kind() { return kind; }, get on() { return on; }, get clear() { return clear(); },
    // for checking: jump the clock (to see the shower or the rainbow straight away)
    skip(s) { T += s; } };
}
