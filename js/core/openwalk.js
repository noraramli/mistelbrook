// Open walking (November 2026, #332, #333): the visitor walks anywhere on open ground, not only along one line.
// Tap a spot and the walker finds a way there round everything solid; hold the arrows (or the walk buttons) to walk
// and turn. Two ways to see: "self" (your own walker, from just behind and a little above) and "eyes" (first person,
// as the game is today). The camera never pokes through walls, trunks or leaves: it slides in closer instead.
// Same calls as js/core/walk.js (start, stop, to, step, hold, look, turn, face, update), so the scene and the page
// barely change.
import * as THREE from 'three';
import { clamp, lerp, smooth, tween, reduced } from './helpers.js';

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * shapes (cam: true for things high up that only the camera must keep out of, such as leaves): solid things, each { kind: 'c', x, z, r } (a circle) or { kind: 'b', x, z, hx, hz, ry } (a box, turned by ry)
 *   or { kind: 's', ax, az, bx, bz, r } (a thick line, such as the stream); y0, y1 give its height for the camera (y1
 *   below the ground means the camera may pass over it: water)
 * bounds: { x0, x1, z0, z1 }: where anyone may walk
 * movers(): things that move (hens), as circles { x, z, r }
 * groundAt(x, z): the height of the ground; walker: the walker's model (a Group, feet at 0); eye(): eye height
 * scale: how big the world is next to the hill's (the grove is at full human size, about 1.9 times); distances that
 *   belong to the walker (the camera's reach, talking distance, a step) grow with it
 * floor(x, z, pad): where there's something to stand on (the grove's boardwalks); without it, anywhere in bounds
 * boom, camPitch: how far behind and how high the camera sits when seeing yourself (lower under the mangroves' leaves)
 * lifts: how far the camera may tip up to see over something low behind you (hardly at all under the leaves)
 */
export function createOpenWalk({ camera, controls, shapes, bounds, movers = () => [], groundAt, walker, eye, speed = 1.1, radius = 0.22, cell = 0.1, scale = 1, floor = null, boom = 2.9 * scale, camPitch = 0.26, lifts = [0, 0.25, 0.5, 0.75] }) {
  const k1 = scale;
  const S = {
    zoom: 1, zoomTo: 1,                                      // (#367) closer (below 1) or further (above 1)
    on: false, mode: 'self', x: 0, z: 0, yaw: 0,           // where the walker stands and which way they face
    pitch: -0.06,                                            // first person: looking up or down
    camYaw: 0, camPitch, boom, boomNow: boom,                // seeing yourself: the camera's swing round the walker
    f: 0, t: 0, v: 0, tv: 0, path: null, pi: 0, arrive: null, step: 0, bob: 0,
    blend: 1,                                                // 1: seeing yourself, 0: through your eyes (eases between)
    talk: null, talkK: 0, dragging: false, lastDrag: -9
  };
  const camPos = new THREE.Vector3(), camAim = new THREE.Vector3();

  // ---------- where you may stand: a grid of small squares, worked out once ----------
  const nx = Math.ceil((bounds.x1 - bounds.x0) / cell) + 1, nz = Math.ceil((bounds.z1 - bounds.z0) / cell) + 1;
  let grid = null, ground0 = null;
  function inShape(s, x, z, pad) {
    if (s.kind === 'c') return (x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + pad) ** 2;
    if (s.kind === 'b') { const c = Math.cos(s.ry || 0), sn = Math.sin(s.ry || 0), dx = x - s.x, dz = z - s.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c; return Math.abs(lx) < s.hx + pad && Math.abs(lz) < s.hz + pad; }
    // a thick line: distance from the point to the segment
    const vx = s.bx - s.ax, vz = s.bz - s.az, L2 = vx * vx + vz * vz, k = clamp(((x - s.ax) * vx + (z - s.az) * vz) / (L2 || 1), 0, 1);
    return (x - s.ax - vx * k) ** 2 + (z - s.az - vz * k) ** 2 < (s.r + pad) ** 2;
  }
  const inBounds = (x, z, pad = 0) => x > bounds.x0 + pad && x < bounds.x1 - pad && z > bounds.z0 + pad && z < bounds.z1 - pad;
  // (only what stands on the ground matters to the walker: the leaves overhead are left to the camera)
  let feet = shapes.filter((s) => !s.cam);
  const freeStatic = (x, z, pad = radius) => inBounds(x, z, pad) && !feet.some((s) => !s.off && inShape(s, x, z, pad)) && (!floor || floor(x, z, pad));
  // (#341) someone who moves only blocks a step that takes you closer to them: if they've come too close, you can always
  // step away (otherwise the two of you could wait for each other for ever)
  const freeNow = (x, z) => freeStatic(x, z) && !movers().some((m) => { const d2 = (x - m.x) ** 2 + (z - m.z) ** 2; return d2 < (m.r + radius) ** 2 && d2 < (S.x - m.x) ** 2 + (S.z - m.z) ** 2; });
  function buildGrid() {
    feet = shapes.filter((s) => !s.cam);
    grid = new Uint8Array(nx * nz);
    // (#337: through any gap the walker's body fits) (#366: the ground is marked once, then each solid shape only where it
    // stands, instead of testing every square against every shape, which could hang a tap on an iPad)
    const pad = radius + 0.015;
    if (!ground0) { ground0 = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = bounds.x0 + i * cell, z = bounds.z0 + j * cell; ground0[j * nx + i] = inBounds(x, z, pad) && (!floor || floor(x, z, pad)) ? 1 : 0; } }
    grid.set(ground0);
    for (const s of feet) {
      if (s.off) continue;
      const R = (s.kind === 'c' ? s.r : s.kind === 'b' ? Math.hypot(s.hx, s.hz) : s.r) + pad + cell;
      const ax = s.kind === 's' ? Math.min(s.ax, s.bx) : s.x, bx = s.kind === 's' ? Math.max(s.ax, s.bx) : s.x, az = s.kind === 's' ? Math.min(s.az, s.bz) : s.z, bz = s.kind === 's' ? Math.max(s.az, s.bz) : s.z;
      const i0 = Math.max(0, Math.floor((ax - R - bounds.x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((bx + R - bounds.x0) / cell)), j0 = Math.max(0, Math.floor((az - R - bounds.z0) / cell)), j1 = Math.min(nz - 1, Math.ceil((bz + R - bounds.z0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (grid[j * nx + i] && inShape(s, bounds.x0 + i * cell, bounds.z0 + j * cell, pad)) grid[j * nx + i] = 0;
    }
  }
  const cellOf = (x, z) => [clamp(Math.round((x - bounds.x0) / cell), 0, nx - 1), clamp(Math.round((z - bounds.z0) / cell), 0, nz - 1)];
  const ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && grid[j * nx + i] === 1;
  function lineFree(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (cell * 0.5)));
    // measured exactly (not square by square), with a little room to spare
    for (let k = 0; k <= n; k++) if (!freeStatic(lerp(ax, bx, k / n), lerp(az, bz, k / n), radius + 0.005)) return false;
    return true;
  }
  // the way from here to there, round everything in the way (or as close as it can get, if there is no way)
  // (avoid: also keep round whatever moves and is in the way right now, when finding another way round it, #341)
  function findPath(x0, z0, x1, z1, avoid = false) {
    if (!grid) buildGrid();
    const ms = avoid ? movers() : [];
    const okNow = (i, j) => ok(i, j) && !ms.some((m) => (bounds.x0 + i * cell - m.x) ** 2 + (bounds.z0 + j * cell - m.z) ** 2 < (m.r + radius + 0.05) ** 2);
    let [si, sj] = cellOf(x0, z0), [gi, gj] = cellOf(x1, z1);
    if (!ok(si, sj)) { const n = nearestFree(si, sj); if (!n) return null; [si, sj] = n; }
    if (!ok(gi, gj)) { const n = nearestFree(gi, gj); if (!n) return null; [gi, gj] = n; }
    const N = nx * nz, g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const h = (i, j) => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
    const open = [], push = (k, f) => { open.push([f, k]); let c = open.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (open[p][0] <= open[c][0]) break; [open[p], open[c]] = [open[c], open[p]]; c = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    const s = sj * nx + si, goal = gj * nx + gi; g[s] = 0; push(s, h(si, sj));
    let best = s, bestH = h(si, sj), steps = 0;
    while (open.length && steps++ < 60000) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1;
      const i = k % nx, j = (k / nx) | 0, hk = h(i, j);
      if (hk < bestH) { bestH = hk; best = k; }
      if (k === goal) { best = k; break; }
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (!okNow(a, b)) continue;
        if (di && dj && (!okNow(i + di, j) || !okNow(i, j + dj))) continue;     // never squeeze diagonally past a corner
        const q = b * nx + a, ng = g[k] + (di && dj ? Math.SQRT2 : 1);
        if (ng < g[q]) { g[q] = ng; came[q] = k; push(q, ng + h(a, b)); }
      }
    }
    const pts = []; for (let k = best; k !== -1; k = came[k]) pts.push([bounds.x0 + (k % nx) * cell, bounds.z0 + ((k / nx) | 0) * cell]);
    pts.reverse(); pts[0] = [x0, z0];
    if (best === goal && freeStatic(x1, z1)) pts[pts.length - 1] = [x1, z1];
    return straighten(pts);
  }
  // straighten a way: skip every point the walker can see past
  function straighten(pts) {
    const out = [pts[0]]; let a = 0;
    while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !lineFree(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--; out.push(pts[b]); a = b; }
    return out;
  }
  // how far it is to walk from here to every square at once (for choosing where to stand when walking up to someone)
  // (want(k, g) is told of each square as it's reached, and returns true once looking further can't find better, #366)
  function flood(x0, z0, want = null) {
    if (!grid) buildGrid();
    let [si, sj] = cellOf(x0, z0);
    if (!ok(si, sj)) { const n = nearestFree(si, sj); if (!n) return null; [si, sj] = n; }
    const N = nx * nz, g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [], push = (k, f) => { open.push([f, k]); let c = open.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (open[p][0] <= open[c][0]) break; [open[p], open[c]] = [open[c], open[p]]; c = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    const s = sj * nx + si; g[s] = 0; push(s, 0);
    while (open.length) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (want && want(k, g[k])) break;
      const i = k % nx, j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (!ok(a, b)) continue;
        if (di && dj && (!ok(i + di, j) || !ok(i, j + dj))) continue;
        const q = b * nx + a, ng = g[k] + (di && dj ? Math.SQRT2 : 1);
        if (ng < g[q]) { g[q] = ng; came[q] = k; push(q, ng); }
      }
    }
    return { g, came };
  }
  function nearestFree(i, j) {
    for (let r = 1; r < 40; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; if (ok(i + di, j + dj)) return [i + di, j + dj]; }
    return null;
  }

  // ---------- the camera, seeing yourself: never through walls, trunks or leaves ----------
  // (#337, for comfort) only bulky things move the camera: buildings, leaves, hedges and the ground itself (it used to
  // swing into the hillside). Thin posts, lamps and trunks are let pass in front of it, so it isn't nudged about by
  // every one it goes by. Water and paths never stop it.
  const THIN = 0.1 * scale;   // (posts and lamps; tree trunks count, #338)
  // (#360) each frame, only the shapes near the walker are checked (a forest's every trunk and leaf, dozens of times a
  // frame, made an iPad lag); anywhere further off still checks them all
  const near = { list: [], x: 0, z: 0, R: -1 };
  const reachOf = (s) => (s.kind === 'c' ? s.r : s.kind === 'b' ? Math.hypot(s.hx, s.hz) : s.r + Math.hypot(s.bx - s.ax, s.bz - s.az) / 2);
  function gatherNear() {
    near.x = S.px; near.z = S.pz; near.R = S.boom * Math.max(1, S.zoom) + 1.6 * k1; near.list.length = 0;
    for (const s of shapes) {
      if (s.off || s.y1 === undefined || (s.kind === 'c' && s.r < THIN)) continue;
      const x = s.kind === 's' ? (s.ax + s.bx) / 2 : s.x, z = s.kind === 's' ? (s.az + s.bz) / 2 : s.z, d = near.R + reachOf(s) + 0.1;
      if ((x - near.x) ** 2 + (z - near.z) ** 2 < d * d) near.list.push(s);
    }
  }
  // the ground's height for the camera: kept for each small square, so it isn't worked out again and again
  const groundKept = new Map();
  function camGround(x, z) {
    const a = Math.round(x * 25), b = Math.round(z * 25), key = a * 65536 + b; let y = groundKept.get(key);
    if (y === undefined) { if (groundKept.size > 60000) groundKept.clear(); y = groundAt(a / 25, b / 25); groundKept.set(key, y); }
    return y;
  }
  const floorKept = new Map();
  function onFloor(x, z) {
    const a = Math.round(x * 25), b = Math.round(z * 25), key = a * 65536 + b; let y = floorKept.get(key);
    if (y === undefined) { if (floorKept.size > 60000) floorKept.clear(); y = floor(a / 25, b / 25, 0); floorKept.set(key, y); }
    return y;
  }
  function solidAt(p, noGround = false) {
    if (!noGround && p.y < camGround(p.x, p.z) + 0.12 * k1) return true;
    const some = (p.x - near.x) ** 2 + (p.z - near.z) ** 2 < near.R * near.R && near.R > 0 ? near.list : shapes;
    for (const s of some) { if (s.off || s.y1 === undefined || p.y < s.y0 || (s.kind === 'c' && s.r < THIN)) continue; if (p.y > (s.hedge ? camGround(p.x, p.z) + 0.75 : s.y1)) continue; if (inShape(s, p.x, p.z, 0.05)) return true; }
    return false;
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3();
  const _tcLast = new THREE.Vector3(), _taLast = new THREE.Vector3();   // the last conversation view, to glide back from (#349)
  function boomLength(from, to) {
    const L = from.distanceTo(to), n = 18;
    for (let k = 1; k <= n; k++) { _p.lerpVectors(from, to, k / n); if (solidAt(_p)) return Math.max(0.05 * k1, L * (k - 1) / n - 0.08 * k1); }   // (#338: in a tight corner it may come right in to the head rather than end up inside anyone)
    return L;
  }
  const eyeH = () => eye();
  function selfPose(dt) {
    gatherNear();
    const ey = eyeH(), gy = S.eyeY === undefined ? groundAt(S.x, S.z) : S.eyeY - ey;   // (#363: eased, so no small step underfoot shakes the view)
    // aim just above the walker's head, a little to the right, so they stand left of the middle (over the shoulder)
    const right = new THREE.Vector3(Math.cos(S.cy), 0, -Math.sin(S.cy));
    // (#338) over the right shoulder, or the left if someone (or something) is close on the right, or straight behind
    // the head if both are; it moves over smoothly
    const sh = 0.3 * (ey / 0.92), head = new THREE.Vector3(S.px, gy + ey + 0.08 * k1, S.pz);
    let side = 1; if (solidAt(_b.copy(head).addScaledVector(right, sh), true)) side = solidAt(_b.copy(head).addScaledVector(right, -sh), true) ? 0 : -1;
    S.side = (S.side ?? 1) + (side - (S.side ?? 1)) * Math.min(1, dt * 3);
    _a.copy(head).addScaledVector(right, sh * S.side);   // (a child stands lower and closer)
    // something low behind you (a hedge, a fence, the slope): the camera rises over it before it moves in closer
    const L0 = S.boom * S.zoom * (0.75 + 0.25 * ey / (0.92 * k1)), dir = (p) => new THREE.Vector3(Math.sin(S.cy) * Math.cos(p), Math.sin(p), Math.cos(p) * Math.cos(S.cy));
    let lift = 0, want = 0;
    for (const up of lifts) { const pp = Math.min(1.2, S.cp + up); _b.copy(_a).addScaledVector(dir(pp), L0); const l = boomLength(_a, _b); if (l > want + 0.05) { want = l; lift = up; } if (l > L0 * 0.9) break; }
    if (reduced) lift = 0;
    S.lift = lerp(S.lift || 0, lift, Math.min(1, dt * 0.8));
    const back = dir(Math.min(1.2, S.cp + S.lift));
    _b.copy(_a).addScaledVector(back, L0); want = boomLength(_a, _b);
    // it moves in only as far as it must, and comes back out slowly; small changes are ignored, so it stays put
    // (#338) if it has ended up inside something (a person, a wall), it comes out of it promptly, so you never see
    // through anyone; otherwise it moves in gently
    const inside = solidAt(camera.position, true), inPerson = shapes.some((s) => s.person && !s.off && camera.position.y < s.y1 && inShape(s, camera.position.x, camera.position.z, 0.05));
    if (Math.abs(want - S.boomNow) > 0.25 * k1 || want < S.boomNow - 0.05 * k1) S.boomNow = want < S.boomNow ? lerp(S.boomNow, want, Math.min(1, dt * (inPerson ? 25 : inside ? 4 : 3))) : lerp(S.boomNow, want, Math.min(1, dt * 0.9));
    camPos.copy(_a).addScaledVector(back, S.boomNow);
    // never under the ground (walking downhill, the hill rises behind you)
    const under = groundAt(camPos.x, camPos.z) + 0.3 * k1; S.under = S.under === undefined ? under : Math.max(under - 0.2 * k1, lerp(S.under, under, Math.min(1, dt * (under > S.under ? 7 : 2))));   /* (#363: eased up as well as down) */ if (camPos.y < S.under) camPos.y = S.under;
    camAim.copy(_a).addScaledVector(back, -2.4 * k1); camAim.y = _a.y - Math.sin(S.cp) * 0.5 * k1;
  }
  function eyesPose() {
    const gy = groundAt(S.x, S.z);
    // (#338) steady: no bob with the steps (it made the scenery go up and down), and the view eases into every turn
    camPos.set(S.px, S.eyeY ?? gy + eyeH(), S.pz);
    camAim.set(camPos.x - Math.sin(S.vy) * Math.cos(S.vp), camPos.y + Math.sin(S.vp), camPos.z - Math.cos(S.vy) * Math.cos(S.vp));
  }
  // talking: seeing yourself, the view turns to the person you're talking to, past your own shoulder
  const _t = new THREE.Vector3(), _tc = new THREE.Vector3(), _ta = new THREE.Vector3();
  function talkPose() {
    const who = S.talk(); if (!who) return false;
    const gy = groundAt(S.x, S.z), ey = eyeH();
    _t.set(who.x, who.y, who.z);
    const dx = S.x - _t.x, dz = S.z - _t.z, d = Math.max(0.3, Math.hypot(dx, dz)), ux = dx / d, uz = dz / d;
    // behind the walker (away from the person), out to the walker's right, a little above; if a trunk, a wall or the
    // hut is in the way there, over the left shoulder or straight behind instead, whichever has the most room (#348)
    _ta.set(S.x, gy + ey, S.z);
    let best = -1;
    for (const sd of [0.7, -0.7, 0]) {
      _b.set(S.x + (ux * 1.25 - uz * sd) * k1, gy + ey + 0.3 * k1, S.z + (uz * 1.25 + ux * sd) * k1);
      const D = _ta.distanceTo(_b), L = Math.min(D, boomLength(_ta, _b));
      if (L > best + 0.05) { best = L; _tc.lerpVectors(_ta, _b, D > 1e-6 ? L / D : 0); }   // (#348: was a division by nothing, so the camera went missing and only fog showed)
      if (L >= D - 1e-6) break;
    }
    _ta.set(_t.x, _t.y - 0.05 * k1, _t.z);
    return true;
  }

  // ---------- each frame ----------
  function update(dt) {
    let moving = false; const x0 = S.x, z0 = S.z;
    // (#338) setting off, stopping and turning all ease in and out, a little slower than before
    S.v += (S.f - S.v) * Math.min(1, dt * (S.f ? 2.4 : 3));   // (#339: softer still: about half a second to get going, a little less to stop)
    S.tv += (S.t - S.tv) * Math.min(1, dt * 3);
    if (Math.abs(S.tv) > 0.005) { S.yaw += S.tv * 0.85 * dt; if (S.mode === 'self') S.camYaw += S.tv * 0.85 * dt; }
    // (#355) following a finger on a touch screen: turn gently towards the point under it and walk there at the usual
    // calm pace, easing to a stop when it's reached or the finger lifts (the walking itself is the same as the keys')
    if (!S.steer) S.steerGo = false;
    else {
      const dx = S.steer.x - S.x, dz = S.steer.z - S.z, d = Math.hypot(dx, dz); S.path = null; S.arrive = null;
      // (#359: once it has stopped at the spot, it sets off again only when the spot is clearly further off, so it never stutters)
      if (d > (S.steerGo ? 0.35 : 0.6) * k1) { S.steerGo = true; const want = Math.atan2(-dx, -dz); turnTo(want, dt, 2.2); S.f = Math.cos(wrap(want - S.yaw)) > 0.3 ? 1 : 0; } else { S.f = 0; S.steerGo = false; }
    }
    if (Math.abs(S.v) > 0.01) moving = tryMove(-Math.sin(S.yaw) * S.v * speed * dt, -Math.cos(S.yaw) * S.v * speed * dt);
    else if (S.path) moving = follow(dt);
    // turning to face someone you're talking to
    if (S.talk && S.talk()) {
      const w = S.talk(); turnTo(Math.atan2(-(w.x - S.x), -(w.z - S.z)), dt, 5);
      // through your eyes, look up (or down) to their face
      const up = w.y - (groundAt(S.x, S.z) + eyeH()), d = Math.max(0.3, Math.hypot(w.x - S.x, w.z - S.z));
      if (S.mode === 'eyes') S.pitch += (clamp(Math.atan2(up, d), -0.6, 0.6) - S.pitch) * Math.min(1, dt * 4);
    }
    // (#332) the walker's steps follow how far they really went, so the boots keep pace with the ground; the
    // stride eases in as they set off and the legs come together as they stop
    const went = Math.hypot(S.x - x0, S.z - z0), stride = walker.userData.stride || 1.2;
    S.gp = ((S.gp || 0) + (went / stride) * Math.PI * 2) % (Math.PI * 2);
    const sp0 = dt > 0 ? went / dt : 0, goal = dt > 0 ? (sp0 < speed * 0.12 ? 0 : clamp(sp0 / (speed * 0.55), 0, 1)) : (S.ga || 0);
    S.ga = (S.ga || 0) + (goal - (S.ga || 0)) * Math.min(1, dt * (goal > (S.ga || 0) ? 6 : 9));
    if (S.ga < 0.002) { S.ga = 0; S.gp = 0; }
    walker.userData.gait?.(S.gp, S.ga);
    // (#337) the camera no longer swings round behind the walker at every turn: it stays where it is, and the walker
    // walks on in the view. Only when they've been walking towards the camera for a while (their face to it) does it
    // drift slowly round behind them, and only if you haven't just looked round yourself. Never with reduced motion.
    const towards = moving && Math.cos(wrap(S.yaw - S.camYaw)) < -0.2;
    S.facing = towards ? (S.facing || 0) + dt : 0;
    if (!reduced && S.facing > 1.6 && performance.now() / 1000 - S.lastDrag > 3) S.camYaw += clamp(wrap(S.yaw - S.camYaw), -1, 1) * Math.min(1, dt * 0.45);
    // first person: the view tips with the slope while walking (as on the hill today)
    if (moving && S.mode === 'eyes') {
      const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw), g = (groundAt(S.x + fx * 0.4, S.z + fz * 0.4) - groundAt(S.x - fx * 0.4, S.z - fz * 0.4)) / 0.8;
      if (!reduced) S.pitch += (clamp(-0.06 + Math.atan(g) * 0.45, -0.35, 0.25) - S.pitch) * Math.min(1, dt * 0.8);   // (gently, #337)
    }
    // the walker: where they stand, which way they face, a gentle bob and lean as they walk
    // (#351) the boots rest on the highest ground under either of them, not just under the middle, so walking up a steep
    // slope (or onto a bridge's first plank) the uphill boot never sinks in
    const fr = 0.13 * k1; let gy = groundAt(S.x, S.z);
    for (const [ox, oz] of [[fr, 0], [-fr, 0], [0, fr], [0, -fr]]) gy = Math.max(gy, groundAt(S.x + ox, S.z + oz));
    S.footY = S.footY === undefined || gy > S.footY || S.footY - gy > 0.5 ? gy : lerp(S.footY, gy, Math.min(1, dt * 14));   // up at once (never sunk), down in a soft step
    walker.position.set(S.x, S.footY, S.z); walker.rotation.y = S.yaw + Math.PI;
    walker.rotation.x = lerp(walker.rotation.x, 0.05 * S.ga, Math.min(1, dt * 6));
    // the view: seeing yourself, through your eyes, or (talking) towards the person, easing between them
    const want = S.mode === 'self' ? 1 : 0; S.blend += (want - S.blend) * Math.min(1, dt * (reduced ? 30 : 3.2));
    if (Math.abs(S.blend - want) < 0.002) S.blend = want;
    // (#338) what you see follows where the walker and the camera point, gently: every turn (yours, the buttons', the
    // walk round a corner) eases in and out instead of starting or stopping at once
    const ez = Math.min(1, dt * 4.5);
    S.cy += wrap(S.camYaw - S.cy) * ez; S.cp += (S.camPitch - S.cp) * ez;
    S.vy += wrap(S.yaw - S.vy) * ez; S.vp += (S.pitch - S.vp) * ez;
    // the eye's height follows the ground smoothly too, so a step up onto the planks is no jolt
    { const eyeNow = gy + eyeH(); S.eyeY = S.eyeY === undefined ? eyeNow : lerp(S.eyeY, eyeNow, Math.min(1, dt * 6)); }
    // the camera follows the walker with the slightest easing, so even a sudden stop (bumping a rail) is no jolt
    if (S.px === undefined) { S.px = S.x; S.pz = S.z; } else { const kp = Math.min(1, dt * 6); S.px += (S.x - S.px) * kp; S.pz += (S.z - S.pz) * kp; }
    // (#367) closer and further: seeing yourself, the camera moves nearer or further off; through your own eyes, the view
    // narrows or widens. Either way it eases there
    { const z0 = S.zoom; S.zoom += (S.zoomTo - S.zoom) * Math.min(1, dt * (reduced ? 12 : 4)); if (Math.abs(S.zoomTo - S.zoom) < 0.002) S.zoom = S.zoomTo;
      if (S.zoom !== z0) S.boomNow *= S.zoom / z0;
      const lens = lerp(clamp(1 / S.zoom, 0.8, 1.8), 1, smooth(S.blend)); if (Math.abs(camera.zoom - lens) > 1e-4) { camera.zoom = lens; camera.updateProjectionMatrix(); } }
    eyesPose(); const eP = camPos.clone(), eA = camAim.clone();
    selfPose(dt); const sP = camPos.clone(), sA = camAim.clone();
    const k = smooth(S.blend);
    camPos.lerpVectors(eP, sP, k); camAim.lerpVectors(eA, sA, k);
    // (#349) into a conversation and back out again the camera glides, never cuts: once the talk ends it eases back
    // from the last conversation view to the walking view at the same calm pace (with reduced motion, quicker but still
    // a glide). It used to drop the conversation view the moment you said goodbye, so the view jumped in one frame.
    const talking = S.talk && S.mode === 'self' && talkPose();
    if (talking) { _tcLast.copy(_tc); _taLast.copy(_ta); S.hadTalk = true; }
    S.talkK = clamp(S.talkK + (talking ? 1 : -1) * dt / (reduced ? 0.8 : 1.3), 0, 1);   // an even, eased glide of about 1.3 s each way (0.8 with reduced motion)
    if (S.talkK > 0.001 && S.hadTalk) { const q = smooth(S.talkK); camPos.lerp(_tcLast, q); camAim.lerp(_taLast, q); } else S.hadTalk = false;
    camera.position.copy(camPos); controls.target.copy(camAim); camera.lookAt(camAim);
    // the walker hides once the camera is inside them (through your eyes, or squeezed right in close)
    walker.visible = camera.position.distanceTo(_a.set(S.x, gy + eyeH() * 0.7, S.z)) > 0.5 * k1 && S.blend > 0.15;
    return moving;
  }
  function turnTo(want, dt, rate) { S.yaw += wrap(want - S.yaw) * Math.min(1, dt * rate); }
  // (#336) against a rail, a trunk or the water's edge the walker slides smoothly along it, a little slower, or
  // stops; it never shuffles back and forth. It tries the step turned a little to either side (the nearer turn first,
  // and the same side as last time, so it doesn't flip), shortened as it turns; past a steep angle it simply stops.
  function tryMove(dx, dz) {
    const nx2 = S.x + dx, nz2 = S.z + dz;
    if (freeNow(nx2, nz2)) { S.x = nx2; S.z = nz2; S.slide = 0; return true; }
    const L = Math.hypot(dx, dz); if (L < 1e-6) return false;
    for (const a of [0.25, 0.5, 0.75, 1.0]) for (const sd of (S.slide || 0) < 0 ? [-1, 1] : [1, -1]) {
      const c = Math.cos(a * sd), sn = Math.sin(a * sd), k = Math.cos(a);
      const mx = (dx * c - dz * sn) * k, mz = (dx * sn + dz * c) * k;
      if (freeNow(S.x + mx, S.z + mz)) { S.x += mx; S.z += mz; S.slide = sd; return true; }
    }
    // (#363) caught on a corner with an opening just beside it (a bridge, a gate): step gently sideways into the opening,
    // rather than stopping dead
    const px = -dz / L, pz = dx / L, ahead = Math.max(L, 0.22 * k1);
    for (const w of [0.08, 0.16, 0.24, 0.32]) for (const sd of (S.slide || 0) < 0 ? [-1, 1] : [1, -1]) {
      const ox = px * sd * w * k1, oz = pz * sd * w * k1;
      if (!freeNow(S.x + ox, S.z + oz) || !freeNow(S.x + ox + dx / L * ahead, S.z + oz + dz / L * ahead)) continue;
      const st = Math.min(L * 0.6, w * k1), sx = px * sd * st, sz = pz * sd * st; if (!freeNow(S.x + sx, S.z + sz)) continue;
      S.x += sx; S.z += sz; S.slide = sd; return true;
    }
    S.slide = 0; return false;
  }
  function follow(dt) {
    const p = S.path, tgt = p[S.pi];
    // walking up to someone: stop as soon as you're close enough, wherever the way round has got to
    if (S.near && Math.hypot(S.near.x - S.x, S.near.z - S.z) < S.near.d + 0.1) { const done = S.arrive; S.path = null; S.arrive = null; S.near = null; if (done) done(); return false; }
    const dx = tgt[0] - S.x, dz = tgt[1] - S.z, d = Math.hypot(dx, dz);
    const last = S.pi === p.length - 1;
    if (d < (last ? 0.02 : 0.12)) {
      if (last) { const done = S.arrive; S.path = null; S.arrive = null; if (done) done(); return false; }
      S.pi++; return true;
    }
    // (#338) near a corner, and with a clear line on to the next point, it starts turning for the next stretch early,
    // so it walks round in a curve
    if (!last && d < 0.45 * k1 && lineFree(S.x, S.z, p[S.pi + 1][0], p[S.pi + 1][1])) { S.pi++; return true; }
    const want = Math.atan2(-dx, -dz); turnTo(want, dt, 4.5);
    // slow down to turn on the spot, and ease in to a stop at the end
    const align = Math.max(0.15, Math.cos(wrap(want - S.yaw))), rest = last ? d : 9;
    const sp = speed * align   /* (#339) one calm, even pace: no striding out on longer walks */ * clamp(rest / (0.6 * k1), 0.25, 1) * Math.min(1, (S.ease = Math.min(1, (S.ease || 0) + dt * 2.5)));
    const st = Math.min(d, sp * dt);
    // it walks the way it faces (it turns smoothly towards the way on), except for the last few steps to its spot
    const fx = last && d < 0.5 * k1 ? dx / d : -Math.sin(S.yaw), fz = last && d < 0.5 * k1 ? dz / d : -Math.cos(S.yaw);
    if (!tryMove(fx * st, fz * st)) {
      // something moved into the way (a hen): wait a moment, then find another way round
      S.wait = (S.wait || 0) + dt; if (S.wait > 0.6) { S.wait = 0; const nr = S.near; route(p[p.length - 1][0], p[p.length - 1][1], S.arrive, true); if (S.path) S.near = nr; }
      return false;
    }
    S.wait = 0; return true;
  }
  function route(x, z, arrive = null, avoid = false) {
    S.near = null;
    const p = findPath(S.x, S.z, x, z, avoid);
    if (!p || p.length < 2) { S.path = null; if (arrive) arrive(); return false; }
    S.path = p; S.pi = 1; S.arrive = arrive; S.ease = S.ease || 0; return true;
  }

  return {
    get on() { return S.on; }, get mode() { return S.mode; }, get pos() { return walker.position; },
    get heading() { return S.mode === 'self' ? S.cy : S.vy; },
    get yaw() { return S.yaw; },
    /** start at (x, z), facing the direction d (a Vector3) */
    start(x, z, d) {
      Object.assign(S, { zoom: 1, zoomTo: 1, on: true, x, z, f: 0, t: 0, v: 0, tv: 0, path: null, arrive: null, pitch: -0.06, camPitch, talk: null, talkK: 0, footY: undefined });
      S.yaw = Math.atan2(-d.x, -d.z); S.camYaw = S.yaw; S.boomNow = S.boom;
      S.cy = S.vy = S.yaw; S.cp = camPitch; S.vp = S.pitch; S.eyeY = undefined; S.px = undefined;
      buildGrid();
      controls.enabled = false; walker.visible = true; update(0);
    },
    stop() { camera.zoom = 1; camera.updateProjectionMatrix(); S.on = false; S.path = null; walker.visible = false; },
    setMode(m) { S.mode = m; S.zoomTo = 1; if (m === 'self') { S.camYaw = S.yaw; S.camPitch = camPitch; } else S.pitch = -0.06; },
    /** tap a spot: walk there, round anything in the way */
    to(point) { S.f = 0; S.ease = 0; route(point.x, point.z); },
    /** walk up to someone (at about arm's length, on your side of them), then call done */
    // near: how close to stop (a person: a comfortable talking distance; something small, like a hen, closer)
    approach(p, done, near) {
      const dx = S.x - p.x, dz = S.z - p.z, d = Math.hypot(dx, dz);
      if (d < (near ? near + 0.35 : 1.5 * k1)) { done(); return; }
      // of all the places to stand near them, the one that's quickest to walk to (someone down on the mud beside the
      // boardwalk is talked to from the boardwalk, not from the far side of the hut), a little further off if need be
      const r = near || (S.mode === 'eyes' ? 1.25 : 0.95) * k1, R = r * 2.4 + 0.5 * k1;
      let best = -1, bs = 1e9, bd = r;
      const F = flood(S.x, S.z, (k, g) => {
        if (g * cell >= bs) return true;
        const dp = Math.hypot(bounds.x0 + (k % nx) * cell - p.x, bounds.z0 + ((k / nx) | 0) * cell - p.z);
        if (dp >= r * 0.85 && dp <= R) { const sc = g * cell + 2 * Math.max(0, dp - r); if (sc < bs) { bs = sc; best = k; bd = dp; } }
        return false;
      });
      if (!F) { done(); return; }
      // nowhere to stand near them (someone out where you can't walk): go as close as you can get, then talk from there
      if (best < 0) {
        for (let k = 0; k < nx * nz; k++) { if (F.g[k] >= 1e9) continue; const dp = Math.hypot(bounds.x0 + (k % nx) * cell - p.x, bounds.z0 + ((k / nx) | 0) * cell - p.z); if (dp < bd || best < 0) { best = k; bd = dp; } }
        if (best < 0 || bd > 16 * k1) { done(); return; }
      }
      const pts = []; for (let k = best; k !== -1; k = F.came[k]) pts.push([bounds.x0 + (k % nx) * cell, bounds.z0 + ((k / nx) | 0) * cell]);
      pts.reverse(); pts[0] = [S.x, S.z];
      if (pts.length < 2) { done(); return; }
      S.f = 0; S.ease = 0; S.path = straighten(pts); S.pi = 1; S.arrive = done; S.near = { x: p.x, z: p.z, d: Math.max(r, bd) };
    },
    step(dir) { const L = 1.1 * k1 * dir; S.ease = 0; route(S.x - Math.sin(S.yaw) * L, S.z - Math.cos(S.yaw) * L); },
    hold(f, t) { S.f = f; S.t = t; if (f) { S.path = null; S.arrive = null; } },
    /** (#355) walk towards a point ({x, z}) and keep steering towards it as it moves; null stops (easing) */
    steer(p) { if (p) { S.steer = p; } else if (S.steer) { S.steer = null; S.f = 0; } },
    /** (#359) the spot on the ground along a ray (a THREE.Ray), worked out from the ground's height and where people stand
     *  rather than by testing every triangle in the scene (that made following a finger lag on an iPad); null if there's
     *  none within reach of the walker */
    groundAlong(r) {
      const step = 0.12 * k1, reach = 12, foot = S.footY ?? groundAt(S.x, S.z);
      const h = (x, z) => (floor && !onFloor(x, z) ? foot : camGround(x, z));   // over water, as if it were as high as where you stand
      const past = r.origin.distanceTo(walker.position), end = past + reach * 1.2;
      for (let t = 0, was = 0; t < end; was = t, t += step) {
        r.at(t, _p); let hit = _p.y < h(_p.x, _p.z);
        // someone under the finger (beyond your walker) counts as the spot, so holding on them walks you up to them
        if (!hit && t > past) for (const s of shapes) if (s.person && !s.off && _p.y > s.y0 && _p.y < s.y1 && inShape(s, _p.x, _p.z, -0.15 * k1)) { hit = true; break; }
        if (!hit || t === 0) continue;
        // closer still: halve the last step a few times, so the spot moves smoothly with the finger
        let a = was, b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; r.at(m, _p); if (_p.y < h(_p.x, _p.z)) b = m; else a = m; }
        r.at(b, _p); return Math.hypot(_p.x - S.x, _p.z - S.z) < reach ? { x: _p.x, z: _p.z } : null;
      }
      return null;
    },
    /** (#366) nothing solid (the ground, a wall, a tree's leaves) along the ray for this far; people don't count */
    clearAlong(r, dist) {
      for (let t = 0.3 * k1; t < dist; t += 0.12 * k1) {
        r.at(t, _p); if (_p.y < camGround(_p.x, _p.z)) return false;
        for (const s of shapes) {
          if (s.off || s.person || s.body || s.y1 === undefined || _p.y < s.y0 || (s.kind === 'c' && s.r < THIN)) continue;
          if (_p.y > (s.hedge ? camGround(_p.x, _p.z) + 0.75 : s.y1)) continue;
          if (inShape(s, _p.x, _p.z, -0.05)) return false;
        }
      }
      return true;
    },
    /** drag to look: through your eyes it turns your head; seeing yourself it swings the camera round you */
    look(dyaw, dpitch) {
      S.lastDrag = performance.now() / 1000;
      // (#354) seeing yourself, a sideways drag turns your walker too (the camera stays behind them), so dragging really
      // turns you, by touch as well as with a mouse; up and down still tilts the view
      if (S.mode === 'self') { S.camYaw += dyaw; S.yaw += dyaw; S.camPitch = clamp(S.camPitch - dpitch, 0.02, 0.95); }
      else { S.yaw += dyaw; S.pitch = clamp(S.pitch + dpitch, -0.75, 0.6); }
    },
    /** (#367) closer (dir 1) or further (dir -1); false if it can't go any more that way */
    zoomBy(dir) { const z = clamp(S.zoomTo * (dir > 0 ? 0.78 : 1 / 0.78), 0.55, S.mode === 'self' ? 1.7 : 1.25), moved = Math.abs(z - S.zoomTo) > 0.001; S.zoomTo = z; return moved; },
    turn(dyaw, dpitch = 0) {
      const y0 = S.yaw, c0 = S.camYaw, p0 = S.pitch, q0 = S.camPitch;
      tween(reduced ? 0.01 : 0.95, (e) => { S.yaw = y0 + dyaw * e; S.camYaw = c0 + dyaw * e; S.pitch = clamp(p0 + dpitch * e, -0.75, 0.6); S.camPitch = clamp(q0 - dpitch * e, 0.02, 0.95); });
    },
    /** reset view: look ahead, or (seeing yourself) swing back behind the walker */
    // re-centre the view (the cottage button, or C or Home, #351): back behind your walker, at the usual height, looking
    // the way they face; through your own eyes, level and straight ahead. A glide (short with reduced motion), never a cut.
    face() { S.zoomTo = 1; const c0 = S.camYaw, d = wrap(S.yaw - c0), q0 = S.camPitch, p0 = S.pitch; tween(reduced ? 0.35 : 0.8, (e) => { S.camYaw = c0 + d * e; S.camPitch = lerp(q0, camPitch, e); S.pitch = lerp(p0, -0.06, e); }); },
    /** who you're talking to: a function giving their head's position, or null */
    talkTo(fn) { S.talk = fn; },
    /** something solid appeared or went (the loaf's table): work out the ways round again */
    rebuild() { grid = null; groundKept.clear(); floorKept.clear(); },
    /** for checking: stand at (x, z), facing yaw, with the camera behind */
    place(x, z, yaw) { Object.assign(S, { x, z, yaw, camYaw: yaw, cy: yaw, vy: yaw, path: null, boomNow: S.boom, eyeY: undefined, px: undefined }); },
    update,
    // for checking: is this spot free, and the walker's own spot
    free: (x, z) => freeStatic(x, z), get xz() { return [S.x, S.z]; }, findPath
  };
}
