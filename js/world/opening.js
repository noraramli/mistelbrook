// The opening: drifting down through the clouds to the town, then the intro card.
import * as THREE from 'three';
import { $, mulberry32, lerp, clamp, smooth, reduced, tween, mistTex } from '../core/helpers.js';

const DESC = 5.4; // seconds of descent, counted in drawn frames so slow devices see all of it

export function createOpening({ town, host, setMode, getMode, reframe, onEnter }) {
  const cam = town.camera, ctr = town.controls;
  town.scene.add(cam);
  const clouds = [];
  { const rr = mulberry32(5);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 });
      const sp = new THREE.Sprite(m); sp.renderOrder = 999; sp.visible = false; cam.add(sp);
      clouds.push(i < 3 ? { s: sp, a: i * 2.1, r0: 0.05, base: 1.6, layer: 1.2, op: 1 } : { s: sp, a: rr() * Math.PI * 2, r0: Math.sqrt(rr()) * 0.95, base: 0.45 + rr() * 0.55, layer: rr() < 0.5 ? 1 : 1.7, op: 0.8 + rr() * 0.2 });
    } }
  const homeSph = new THREE.Spherical();
  let descent = null, introT0 = 0, introK = 0;

  // on wide screens the intro card sits on the left and the town shifts right
  function introOffset(k) {
    introK = k;
    const w = host.clientWidth, h = host.clientHeight;
    if (w >= 900 && k > 0) cam.setViewOffset(w, h, -w * 0.21 * k, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  function startDescent() {
    if (reduced) { showIntro(); return; }
    setMode('descent'); ctr.enabled = false;
    descent = { T: 0 };
    clouds.forEach((c) => { c.s.visible = true; });
    $('skip').hidden = false; $('tagline').hidden = false;
    update(0);
  }
  function update(dt) {
    if (!descent) return;
    descent.T += dt; const T = descent.T;
    homeSph.setFromVector3(town.home);
    const e = 1 - Math.pow(1 - clamp((T - 0.3) / (DESC - 0.3), 0, 1), 3);
    const sph = new THREE.Spherical(homeSph.radius, lerp(0.06, homeSph.phi, e), homeSph.theta + lerp(1.5, 0, e));
    cam.position.copy(town.target).add(new THREE.Vector3().setFromSpherical(sph)); cam.lookAt(town.target);
    cam.zoom = lerp(0.3, 0.95, e); introOffset(e);
    const fh = cam.top / cam.zoom, fw = cam.right / cam.zoom, part = smooth((T - 0.6) / 3.2);
    clouds.forEach((c) => {
      const d = c.r0 + part * 1.7 * c.layer;
      c.s.position.set(Math.cos(c.a) * d * fw, Math.sin(c.a) * d * fh, -5);
      c.s.scale.setScalar(c.base * fh * 2.2 * (1 + part * 0.8));
      c.s.material.opacity = c.op * (1 - part);
    });
    $('tagline').style.opacity = clamp((T - 0.4) / 0.7, 0, 1) * (1 - clamp((T - 3.1) / 0.8, 0, 1));
    if (T >= DESC) finishDescent();
  }
  function finishDescent() {
    if (!descent) return;
    descent = null;
    clouds.forEach((c) => { c.s.visible = false; });
    $('skip').hidden = true; $('tagline').hidden = true;
    showIntro();
  }

  function showIntro() {
    setMode('intro');
    const el = $('intro'); el.hidden = false; requestAnimationFrame(() => el.classList.remove('gone'));
    ctr.enabled = false; introT0 = performance.now() / 1000;
    cam.zoom = 0.95; introOffset(1); reframe();
    setTimeout(() => $('introEnter').focus({ preventScroll: true }), 50);
  }
  function closeIntro() {
    if (getMode() !== 'intro') return;
    // count each entry into the town in Google Analytics (6 December 2026); never in the way if it's blocked
    try { if (window.gtag) window.gtag('event', 'enter_town'); } catch (e) {}
    // and in GoatCounter, the cookie-free count
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'enter_town', title: 'Enter the town', event: true }); } catch (e) {}
    setMode('transition');
    const el = $('intro'); el.classList.add('gone'); setTimeout(() => { el.hidden = true; }, 800);
    reframe();
    const p0 = cam.position.clone(), t0 = ctr.target.clone(), z0 = cam.zoom, p1 = town.target.clone().add(town.home);
    tween(reduced ? 0.01 : 1.1, (e) => { ctr.target.lerpVectors(t0, town.target, e); cam.position.lerpVectors(p0, p1, e); cam.zoom = lerp(z0, 1, e); introOffset(1 - e); cam.lookAt(ctr.target); },
      () => { setMode('town'); cam.clearViewOffset(); cam.updateProjectionMatrix(); ctr.enabled = true; reframe(); onEnter(); });
  }
  function replay() {
    const el = $('intro'); el.classList.add('gone'); el.hidden = true;
    document.dispatchEvent(new CustomEvent('menus:close'));
    startDescent();
  }
  // while the intro card is up, the town sways gently behind it
  function sway() {
    if (getMode() !== 'intro' || reduced) return;
    const a = Math.sin((performance.now() / 1000 - introT0) * 0.18) * 0.45, h = town.home;
    cam.position.set(town.target.x + h.x * Math.cos(a) + h.z * Math.sin(a), town.target.y + h.y, town.target.z - h.x * Math.sin(a) + h.z * Math.cos(a));
    cam.lookAt(town.target);
  }

  $('skip').addEventListener('click', finishDescent);
  $('introEnter').addEventListener('click', closeIntro);
  $('replay').addEventListener('click', replay);
  $('about').addEventListener('click', replay);

  return { startDescent, update, finishDescent, closeIntro, sway, reapplyOffset: () => introOffset(introK) };
}
