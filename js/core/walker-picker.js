// Choosing your walker on the intro card (the owner's picks, #333): option C, "pick a friend, then
// change a little", sitting beside light and sound (option A of "when you choose"). Six ready-made walkers as picture
// discs; "Change a little" opens the parts (size, skin, hair, hair colour, top, pattern, trousers, hat, hat colour)
// with a full-length picture of the walker as it stands. Pictures are tiny 3D models, like the game's buttons.
import * as THREE from 'three';
import { makePerson } from './characters.js';
import { CHOICES, READY, personOf } from './walker.js';

const RING = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.2" fill="#f7f6ec" stroke="#c9cdb9" stroke-width="1.2"/><circle cx="24" cy="24" r="18" fill="none" stroke="#e1e3d4" stroke-width="1"/></svg>';
const hex = (v) => '#' + new THREE.Color(v).getHexString();
const same = (a, b) => ['size', 'skin', 'hairStyle', 'hair', 'top', 'stripes', 'legs', 'hat', 'hatCol'].every((k) => (a[k] ?? null) === (b[k] ?? null) || (k === 'hatCol' && !a.hat && !b.hat));

// a remembered walker, or the first ready-made one
export function savedWalker(raw) {
  try { const w = JSON.parse(raw); if (w && CHOICES.size.some((c) => c.id === w.size)) return w; } catch (e) { /* nothing saved */ }
  return { ...READY[0] };
}

export function createWalkerPicker({ row, more, box, initial, onChange }) {
  let cur = { ...initial }, open = false, r = null;
  // ---------- the pictures ----------
  function renderer() {
    if (r) return r;
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; return r;
  }
  function shot(w, full) {
    const R = renderer(), W = full ? 150 : 112, H = full ? 210 : 112; R.setSize(W, H);
    const scene = new THREE.Scene(), p = makePerson(personOf(w), 1); scene.add(p.g);
    scene.add(new THREE.HemisphereLight(0xf8f2e6, 0x6b8f7a, 1.2)); const s = new THREE.DirectionalLight(0xfff0d6, 2.0); s.position.set(2, 4, 5); scene.add(s);
    const hh = w.size === 'child' ? 0.66 : 1, up = w.size === 'child' ? 0.06 : 0, cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
    if (full) { p.g.rotation.y = 0.35; cam.position.set(0, 0.66 * hh, 3.0 * hh); cam.lookAt(0, 0.64 * hh, 0); }
    else { cam.position.set(-0.35 * hh, 1.25 * hh + up, 1.35 * hh); cam.lookAt(0, 1.1 * hh + up - (w.hat === 'sunhat' ? 0 : 0.02), 0.04); }
    R.setClearColor(0x000000, 0); R.render(scene, cam);
    scene.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
    return R.domElement.toDataURL('image/png');
  }
  const BASE = { ...READY[0] };
  const PIC = {
    ready: Object.fromEntries(READY.map((w) => [w.id, shot(w)])),
    size: { child: shot({ ...BASE, size: 'child' }), grown: shot({ ...BASE, size: 'grown' }) },
    hairStyle: Object.fromEntries(CHOICES.hairStyle.map((c) => [c.v, shot({ ...BASE, hat: null, hairStyle: c.v, size: 'grown' })])),
    hat: Object.fromEntries(CHOICES.hat.map((c) => [String(c.v), shot({ ...BASE, hat: c.v, size: 'grown' })]))
  };

  // ---------- the six friends ----------
  const disc = (label, inner, on, cls = '') => `<button type="button" class="disc-choice ${cls}${on ? ' chosen' : ''}" aria-pressed="${on}" aria-label="${label}" title="${label}"><span class="med">${RING}${inner}</span></button>`;
  const img = (src) => `<img alt="" draggable="false" src="${src}">`;
  function drawRow() {
    row.innerHTML = READY.map((w) => disc(w.name, img(PIC.ready[w.id]), same(w, cur))).join('');
    row.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => set({ ...READY[i] }, 'row', i)));
    const friend = READY.find((w) => same(w, cur));
    more.querySelector('.walker-name').textContent = friend ? `You'll walk as ${friend.name.replace(/^The/, 'the')}.` : 'You’ll walk as your own walker.';
  }
  // ---------- changing a little ----------
  const PARTS = [
    ['size', 'Size', (c) => img(PIC.size[c.id]), (c) => c.id],
    ['skin', 'Skin', (c) => `<i style="background:${hex(c.v)}"></i>`], ['hairStyle', 'Hair', (c) => img(PIC.hairStyle[c.v])],
    ['hair', 'Hair colour', (c) => `<i style="background:${hex(c.v)}"></i>`], ['top', 'Top', (c) => `<i style="background:${hex(c.v)}"></i>`],
    ['stripes', 'Pattern', (c) => (c.v ? `<i class="stripy" style="--a:${hex(cur.top)};--b:${hex(c.v)}"></i>` : `<i style="background:${hex(cur.top)}"></i>`)],
    ['legs', 'Trousers', (c) => `<i style="background:${hex(c.v)}"></i>`], ['hat', 'Hat', (c) => img(PIC.hat[String(c.v)])],
    ['hatCol', 'Hat colour', (c) => `<i style="background:${hex(c.v)}"></i>`]
  ];
  function drawBox() {
    box.hidden = !open; more.querySelector('button').setAttribute('aria-expanded', String(open));
    more.querySelector('button').textContent = open ? 'Done' : 'Change a little';
    if (!open) return;
    box.innerHTML = `<img class="walker-full" alt="" src="${shot(cur, true)}"><div class="walker-parts">${PARTS.map(([k, cap, inner, val]) => (k === 'hatCol' && !cur.hat ? '' :
      `<div class="walker-part" role="group" aria-label="${cap}"><b>${cap}</b><div class="discs">${CHOICES[k].map((c) => disc(`${cap}: ${c.name}`, inner(c), (val ? val(c) : c.v) === (cur[k] ?? null), 'small')).join('')}</div></div>`)).join('')}</div>`;
    box.querySelectorAll('.walker-part').forEach((rowEl) => {
      const P = PARTS.find((p) => p[1] === rowEl.getAttribute('aria-label'));
      rowEl.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
        const c = CHOICES[P[0]][i]; set({ ...cur, id: null, name: null, [P[0]]: P[3] ? P[3](c) : c.v }, rowEl.getAttribute('aria-label'), i);
      }));
    });
  }
  // keep keyboard focus on the disc that was pressed when the box redraws
  function set(w, part, i) {
    cur = w; drawRow(); drawBox(); onChange(cur);
    if (part === 'row') row.children[i]?.focus({ preventScroll: true });
    else if (part != null) box.querySelector(`.walker-part[aria-label="${part}"] .discs`)?.children[i]?.focus({ preventScroll: true });
  }
  more.querySelector('button').addEventListener('click', () => { open = !open; drawBox(); });
  drawRow(); drawBox();
  return {
    get walker() { return cur; },
    // a head-and-shoulders picture of the walker as it stands (for the medallion's menu)
    face() { return shot(cur); },
    // the pictures' renderer is let go once the card closes (a new one is made if it opens again)
    release() { if (r) { r.dispose(); r.forceContextLoss(); r = null; } }
  };
}
