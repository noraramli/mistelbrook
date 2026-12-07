// Life in the mangroves while walking about (#453, the owner's picks on review/life-ideas.html; the grove after the quay,
// #465). Like the quay's: the world notices you as you pass, with no tap and nothing marked from afar.
//  - many tiny crabs, much smaller than the six to count, on the mud among the roots: they scuttle into their burrows
//    as you come near, and a little after you've gone their eyes peek out and they climb back out
//  - the mudskippers skip away from you in a few hops, and hop back home once you've moved on
//  - the planks dip a little under your steps (the camera never bobs)
//  - a birdwatcher in the heron's hide, by day, who says one line when tapped
// The fish darting from you and the fireflies circling you at night are in grove.js, beside the fish and the flies.
// All of it only while walking about; it fades away with the walking world as the lesson begins. Reduced motion slows it.
import * as THREE from 'three';
import { part, bake, reduced, smooth, lerp, mulberry32, vcMat } from '../../core/helpers.js';
import { makeCrab, makePerson } from '../../core/characters.js';

// the birdwatcher, in the eye-level style (#266): a cream shirt under an olive field vest with pockets, a belt with a
// flask, a pouch, a magnifying glass and a notebook hanging from it (#467), a sun hat, binoculars held up to the eyes
export const GROVE_LOOKS = {
  birdwatcher: { vest: 0x6f8a5a, top: 0xefe3cf, legs: 0x7d6b4f, belt: 0x5a3f2a, tools: 'birding', hat: 'sunhat', hatCol: 0xd9c39a, hairStyle: 'short', hair: 0x8a6a4e, hold: 'binoculars', skin: 0xc98f6c }
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angTo = (a, b, k) => a + wrap(b - a) * k;

export function createGroveLife({ scene, world, shapes, gY, trees, bezAt, distToAny, heron, KF, BOAT, child, signAt, skippers, mudCrabs,
  hideAt, DECK, F0, F1, Z0, FRONT, K, PERSON, walking, me, camera, getKey, walkerBody, isClear = () => true }) {
  const mats = [];
  const sp = () => (reduced ? 0.5 : 1);
  const rng = mulberry32(465), R = (a, b) => a + rng() * (b - a);

  // ---------- where things may stand on the mud: clear of trunks, roots where they reach the mud, and everyone else ----------
  const ROOTS = [];
  trees.forEach((tr) => tr.roots.forEach((r) => { for (let f = 0.5; f <= 1.0001; f += 0.04) { const q = bezAt(r.p, f); if (q[1] < gY(q[0]) + 0.4) ROOTS.push(q[0], q[2]); } }));
  const others = [];   // [x, z, room]
  others.push([heron.position.x, heron.position.z, 1.3], [KF.dive.x, KF.dive.z, 1.1], [BOAT.x, BOAT.z, 1.9]);
  if (child) others.push([child.g.position.x, child.g.position.z, 1.1]);
  if (signAt) others.push([signAt.x, signAt.z, 0.7]);
  mudCrabs.forEach((c) => { others.push([c.x, c.z, 0.85], [c.hole.x, c.hole.z, 0.5]); });
  function mudClear(x, z, room) {
    if (x < F0 + 0.3 || x > F1 - 0.3 || z < Z0 + 0.5 || z > FRONT - 0.5) return false;
    if (trees.some((tr) => Math.hypot(tr.x - x, tr.z - z) < 0.3 * tr.s + room + 0.15)) return false;
    for (let i = 0; i < ROOTS.length; i += 2) if (Math.hypot(ROOTS[i] - x, ROOTS[i + 1] - z) < room + 0.22) return false;
    return !others.some(([ox, oz, r]) => Math.hypot(ox - x, oz - z) < r + room);
  }

  // ---------- the tiny crabs ----------
  // About a third the size of the crabs to count, on mud no deeper than a hand under the water (so their shells show), 0.9
  // to 4 m from any boardwalk; each with its own little burrow a short scuttle to the side. Drawn all at once (one
  // instanced model), so they cost the iPad almost nothing.
  const TINY_N = 28, TS = 0.42, TINY_DEEP = -0.1, NEAR = 2.7, CLEAR = 3.6;
  const tiny = [];
  for (let tries = 0; tries < 6000 && tiny.length < TINY_N; tries++) {
    const x = R(F0 + 0.3, F1 - 0.3), z = R(Z0 + 0.5, FRONT - 0.5), ry = R(0, Math.PI * 2);
    if (gY(x) < TINY_DEEP) continue;
    const d = distToAny(x, z); if (d < 0.9 || d > 4.0) continue;
    const hx = x + Math.sin(ry) * 0.28, hz = z + Math.cos(ry) * 0.28;
    if (gY(hx) < TINY_DEEP || distToAny(hx, hz) < 0.8 || !mudClear(x, z, 0.12) || !mudClear(hx, hz, 0.08)) continue;
    if (tiny.some((c) => Math.hypot(c.x - x, c.z - z) < 0.55 || Math.hypot(c.hx - x, c.hz - z) < 0.3)) continue;
    if (skippers.some((s) => Math.hypot(s.base.x - x, s.base.z - z) < 0.6)) continue;
    tiny.push({ x, z, hx, hz, ry, st: 'up', t: 0, wait: 0, k: 1, ph: R(0, 6.28), col: [1, 0.92, 0.82][tiny.length % 3] });
  }
  const crabG = (() => { const g = makeCrab(0xe07a52, 1); const m = g.children.find((o) => o.isMesh); return m.geometry.clone().scale(TS, TS, TS); })();
  const crabMat = vcMat.clone(); mats.push(crabMat);
  const tinyMesh = new THREE.InstancedMesh(crabG, crabMat, Math.max(1, tiny.length)); tinyMesh.castShadow = false; tinyMesh.receiveShadow = true; tinyMesh.frustumCulled = false;
  tiny.forEach((c, i) => tinyMesh.setColorAt(i, new THREE.Color(c.col, c.col * 0.97, c.col * 0.95)));
  world.add(tinyMesh);
  { const H = [];
    tiny.forEach((c) => { const y = gY(c.hx);
      H.push(part(new THREE.CylinderGeometry(0.04, 0.032, 0.01, 8), 0x2e241c, { x: c.hx, y: y + 0.012, z: c.hz, n: 0 }));
      H.push(part(new THREE.TorusGeometry(0.05, 0.016, 4, 9), 0x8a7356, { x: c.hx, y: y + 0.01, z: c.hz, rx: Math.PI / 2, sz: 0.6 })); });
    const holeMat = vcMat.clone(); mats.push(holeMat); bake(H, world, { mat: holeMat, cast: false }); }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  function stepTiny(t, dt, w) {
    tiny.forEach((c, i) => {
      const d = w ? Math.hypot(w.x - c.x, w.z - c.z) : 99, dh = w ? Math.hypot(w.x - c.hx, w.z - c.hz) : 99;
      c.t += dt * sp();
      if (Math.min(d, dh) < NEAR) {
        // out on the mud: a scuttle to the burrow; only peeking, or just climbing out by the burrow: straight back down
        if (c.st === 'up' || (c.st === 'out' && c.t > 0.6)) { c.st = 'run'; c.t = 0; }
        else if (c.st === 'peek' || c.st === 'out') { c.st = 'down'; c.t = 0; c.wait = R(2.5, 5.5); }
      }
      let x, z, y, show = 1, yaw = c.ry;
      if (c.st === 'up') {   // sidling a little to and fro by its burrow
        const sh = Math.sin(t * 0.7 * sp() + c.ph) * 0.05; x = c.x + Math.sin(c.ry) * sh; z = c.z + Math.cos(c.ry) * sh; y = gY(x) + 0.01; c.k = 0;
      } else if (c.st === 'run') {   // a quick scuttle sideways to the burrow, then down it
        const f = Math.min(1, c.t / 0.28), g = Math.min(1, Math.max(0, (c.t - 0.28) / 0.16));
        x = lerp(c.x, c.hx, f); z = lerp(c.z, c.hz, f); y = gY(x) + 0.01 - g * 0.09; show = 1 - g;
        if (g >= 1) { c.st = 'down'; c.t = 0; c.wait = R(2.5, 5.5); }
      } else if (c.st === 'down') {
        x = c.hx; z = c.hz; y = gY(x) - 0.1; show = 0;
        if (d > CLEAR && dh > CLEAR) { if (c.t > c.wait) { c.st = 'peek'; c.t = 0; } } else c.t = 0;
      } else if (c.st === 'peek') {   // just its eyes over the rim, looking about
        x = c.hx; z = c.hz; y = gY(x) - 0.045; show = 1; yaw = c.ry + Math.sin(c.t * 2.2) * 0.5;
        if (c.t > 1.6) { c.st = 'out'; c.t = 0; }
      } else {   // 'out': climbs up and sidles home
        const g = Math.min(1, c.t / 0.25), f = Math.min(1, Math.max(0, (c.t - 0.25) / 0.7));
        x = lerp(c.hx, c.x, smooth(f)); z = lerp(c.hz, c.z, smooth(f)); y = gY(x) + 0.01 - (1 - g) * 0.045;
        if (f >= 1) { c.st = 'up'; c.t = 0; }
      }
      _p.set(x, y, z); _q.setFromEuler(_e.set(0, yaw, 0)); _s.setScalar(show > 0.02 ? 1 : 0.0001);
      _m.compose(_p, _q, _s); tinyMesh.setMatrixAt(i, _m);
    });
    tinyMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- the mudskippers skip away from you ----------
  // Each has its home on the mud by the hut. As you come near it skips off in three hops, about a metre, away from you
  // (to a spot on the mud that's clear: never into a trunk, a root, the water's deep end, a crab or another skipper);
  // once you've moved off for a while it hops back home. In the lesson they just hop where they are, as before.
  const SK_NEAR = 2.8, SK_FAR = 4.2;
  skippers.forEach((s) => { s.st = 'home'; s.t = 0; s.from = s.base.clone(); s.to = s.base.clone(); s.at = s.base.clone(); s.far = 0; s.yaw = s.g.rotation.y; });
  function skipTo(s, w) {
    // somewhere about a metre away from you, on open mud; the hop may pass over low roots, never through a trunk
    const away = Math.atan2(s.at.x - w.x, s.at.z - w.z);
    for (const r of [1.0, 0.8, 1.3, 0.6]) for (const da of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) {
      const a = away + da, x = s.at.x + Math.sin(a) * r, z = s.at.z + Math.cos(a) * r;
      if (gY(x) < -0.08 || distToAny(x, z) < 0.7 || !mudClear(x, z, 0.08)) continue;
      let ok = true; for (let f = 0.1; f < 1; f += 0.1) { const qx = lerp(s.at.x, x, f), qz = lerp(s.at.z, z, f); if (gY(qx) < -0.1 || trees.some((tr) => Math.hypot(tr.x - qx, tr.z - qz) < 0.3 * tr.s + 0.2)) { ok = false; break; } }
      if (!ok) continue;
      if (skippers.some((o) => o !== s && (Math.hypot(o.at.x - x, o.at.z - z) < 0.5 || Math.hypot(o.to.x - x, o.to.z - z) < 0.5))) continue;
      if (tiny.some((c) => Math.hypot(c.x - x, c.z - z) < 0.3)) continue;
      return new THREE.Vector3(x, gY(x) + 0.06, z);
    }
    return null;
  }
  function stepSkippers(t, dt) {
    const w = walking() ? me() : null;
    skippers.forEach((s) => {
      const idle = Math.max(0, Math.sin(t * 2.2 * sp() + s.p));
      if (!w) {   // the lesson, or not walking: at home, hopping where they are
        s.st = 'home'; s.at.copy(s.base); s.g.position.set(s.base.x, s.base.y + idle * idle * 0.25, s.base.z); return;
      }
      const d = Math.hypot(w.x - s.at.x, w.z - s.at.z);
      s.t += dt * sp();
      if ((s.st === 'home' || s.st === 'away') && d < SK_NEAR) {
        const to = skipTo(s, w);
        if (to) { s.st = 'skip'; s.t = 0; s.from.copy(s.at); s.to.copy(to); s.hops = 3; s.dur = 1.2; s.next = 'away'; }
      }
      if (s.st === 'skip') {
        const f = Math.min(1, s.t / s.dur), n = s.hops, hop = f * n, k = hop - Math.floor(hop), whole = Math.floor(hop) / n;
        const along = f >= 1 ? 1 : whole + smooth(k) / n;
        s.at.lerpVectors(s.from, s.to, along); s.at.y = gY(s.at.x) + 0.06;
        s.yaw = angTo(s.yaw, Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z) - Math.PI / 2, Math.min(1, dt * 10));
        s.g.position.set(s.at.x, s.at.y + (f >= 1 ? 0 : Math.sin(k * Math.PI) * 0.22), s.at.z); s.g.rotation.y = s.yaw;
        if (f >= 1) { s.st = s.next; s.t = 0; s.far = 0; }
        return;
      }
      s.g.position.set(s.at.x, s.at.y + (s.st === 'home' ? idle * idle * 0.25 : idle * idle * 0.08), s.at.z);
      if (s.st === 'away') {   // back home once you've been gone a while (if home is clear of you)
        s.far = d > SK_FAR && Math.hypot(w.x - s.base.x, w.z - s.base.z) > SK_FAR ? s.far + dt : 0;
        if (s.far > 5) { s.st = 'skip'; s.t = 0; s.from.copy(s.at); s.to.copy(s.base); s.hops = 4; s.dur = 2.4; s.next = 'home'; }
      }
    });
  }

  // ---------- the planks dip under your steps ----------
  // Only the planks (and the beams just under them) near your feet, and only by a few centimetres, as wood gives a little
  // under a step. Your walker sinks with them; the camera never moves for it.
  const dipU = { value: new THREE.Vector4(0, 0, 0, 0.95) };
  function dipping(mat) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.uniforms.uDip = dipU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uDip;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 dw = modelMatrix * vec4(transformed, 1.0); float dd = length(dw.xz - uDip.xy);
          float band = step(${(DECK - 0.17).toFixed(3)}, dw.y) * step(dw.y, ${(DECK + 0.05).toFixed(3)});
          float df = 1.0 - smoothstep(0.0, uDip.w, dd); transformed.y -= uDip.z * df * df * band; }`);
    };
    mat.customProgramCacheKey = () => 'dip';
    mat.needsUpdate = true;
  }
  let dipAmt = 0, dipPh = 0, lastX = null, lastZ = null;
  function stepDip(dt) {
    const w = walking() ? me() : null;
    let want = 0;
    if (w) {
      const moved = lastX === null ? 0 : Math.hypot(w.x - lastX, w.z - lastZ); lastX = w.x; lastZ = w.z;
      const onPlanks = Math.abs(w.y - DECK) < 0.02, speed = moved / Math.max(dt, 1e-3);
      dipPh += moved * 2.6;   // about one dip for each step
      if (onPlanks) want = speed > 0.2 ? 0.03 + 0.025 * Math.abs(Math.sin(dipPh)) : 0.018;
      dipU.value.x = w.x; dipU.value.y = w.z;
    } else { lastX = null; }
    dipAmt += (want - dipAmt) * Math.min(1, dt * (reduced ? 4 : 10)) * (reduced ? 0.5 : 1);
    dipU.value.z = dipAmt;
    const body = walkerBody(); if (body) body.position.y = -dipAmt;
  }

  // ---------- the birdwatcher in the heron's hide ----------
  // By day and at golden hour, standing at the back of the hide with binoculars, watching the heron (gone home at night).
  // Solid like anyone else, and leaving most of the hide free. Walked up to, they lower the binoculars and turn to you, and say one line.
  const BW_AT = hideAt(-0.5, -0.42);
  const bird = makePerson(GROVE_LOOKS.birdwatcher, PERSON); bird.g.position.set(BW_AT.x, DECK + 0.035, BW_AT.z); world.add(bird.g);
  bird.g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); o.castShadow = true; } });
  const BW_REST = Math.atan2(heron.position.x - BW_AT.x, heron.position.z - BW_AT.z);
  bird.g.rotation.y = BW_REST;
  let birdOut = true, talkId = null, holdT = 0, bwEnv = 0;
  shapes.push({ kind: 'c', body: true, x: BW_AT.x, z: BW_AT.z, r: 0.36, y0: -20, y1: DECK + 2.0, get off() { return !birdOut; } },
    { kind: 'c', x: BW_AT.x, z: BW_AT.z, r: 0.62, y0: -20, y1: DECK + 2.3, cam: true, person: true, get off() { return !birdOut; } });
  const fr = new THREE.Frustum(), fm = new THREE.Matrix4();
  const seen = (v) => { fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(fm); return fr.containsPoint(v); };
  const _bp = new THREE.Vector3();
  function setBird(on, rebuild) { birdOut = on; bird.g.visible = on; if (rebuild) rebuild(); }
  function stepBird(t, dt, w, rebuild) {
    // (#471) he comes out only once the weather has cleared: not in a shower, nor while the morning mist lies about
    const want = getKey() !== 'night' && isClear();
    if (want !== birdOut && talkId !== 'birdwatcher' && !seen(_bp.set(BW_AT.x, DECK + 1.2, BW_AT.z))) setBird(want, rebuild);
    if (!birdOut) return;
    if (holdT > 0) holdT -= dt;
    const talk = talkId === 'birdwatcher' || holdT > 0;
    bwEnv = Math.max(0, Math.min(1, bwEnv + (talk ? 1 : -1) * dt * sp() / 1.6));   // about 1.6 s each way, at an even pace
    // watching: a slow look along the water and back. Walked up to (or talking): the binoculars come down to the chest
    // first, then they turn to face you; after goodbye they turn back to the heron and raise the binoculars again (#468)
    const scan = BW_REST + Math.sin(t * 0.18 * sp()) * 0.35 * (1 - smooth(bwEnv));
    const toYou = w ? Math.atan2(w.x - BW_AT.x, w.z - BW_AT.z) : scan;
    const lower = smooth(Math.min(1, bwEnv / 0.45)), turn = smooth(Math.max(0, (bwEnv - 0.25) / 0.75));
    bird.g.rotation.y = angTo(scan, toYou, turn);
    if (bird.arms) bird.arms.rotation.x = lower * 1.22;
    bird.body.rotation.x = Math.sin(t * 0.5 * sp()) * 0.015;
  }

  function update(t, dt, rebuild) {
    const w = walking() ? me() : null;
    if (w) stepTiny(t, dt, w);
    stepBird(t, dt, w, rebuild);
    stepDip(dt);
  }
  function start(rebuild) {
    tiny.forEach((c) => { c.st = 'up'; c.t = 0; });
    const out = getKey() !== 'night' && isClear();
    if (out !== birdOut) setBird(out, rebuild);
    talkId = null; holdT = 0; bwEnv = 0;
  }
  function stop() { dipAmt = 0; dipU.value.z = 0; const body = walkerBody(); if (body) body.position.y = 0; }
  function fade(transparent, opacity) {
    mats.forEach((m) => { if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true; } if (m.userData.op0 === undefined) m.userData.op0 = m.opacity; m.opacity = m.userData.op0 * opacity; });
  }
  // for checking: every tiny crab's home and burrow, and each skipper's spot, against everything on the mud
  function check() {
    const worst = (pts) => pts.reduce((m, [x, z]) => Math.min(m, ...trees.map((tr) => Math.hypot(tr.x - x, tr.z - z) - 0.3 * tr.s)), 9);
    return { tiny: tiny.length, tinyClear: +worst(tiny.flatMap((c) => [[c.x, c.z], [c.hx, c.hz]])).toFixed(2), deepest: +Math.min(...tiny.map((c) => gY(c.x))).toFixed(2) };
  }
  return {
    update, start, stop, fade, check, stepSkippers, dipping, tiny, bird, skippers,
    talkers: [{ id: 'birdwatcher', g: bird.g }],
    present: (id) => (id === 'birdwatcher' ? birdOut : true),
    hold(id) { if (id === 'birdwatcher') holdT = 10; },
    talk(id) { talkId = id || null; if (!id) holdT = 0; }
  };
}
