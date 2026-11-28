// The three looks (Day, Golden hour, Night; "Day" was called "Morning" until #282, and keeps its old key, 'morning'), blending between them,
// the Auto schedule that follows the visitor's clock, and the light pickers.
import { $, lerp, reduced, store, tween, mixHex } from './helpers.js';
import { setDisc } from './icons.js';

export const LOOKS = {
  morning: { bg: 0xd3e6df, sun: [0xfff0d6, 2.2], sunPos: [14, 22, 9], hemi: [0xf8f2e6, 0x6b8f7a, 1.2], bloom: 0.35, exp: 1.05,
    g: { tint: [1, 1, 1], sat: 1.05, contrast: 1.02, paper: 0.25, vign: 0.28 }, water: 0x5aa3a8, night: 0 },
  golden: { bg: 0xf0d2b4, sun: [0xffb36e, 3.1], sunPos: [20, 9, 8], hemi: [0xffd8b0, 0x5d6b8a, 1.0], bloom: 0.75, exp: 1.12,
    g: { tint: [1.06, 1.0, 0.91], sat: 1.12, contrast: 1.05, paper: 0.25, vign: 0.5 }, water: 0x5c9aa2, night: 0 },
  night: { bg: 0x1c2a3d, sun: [0xa9bde8, 0.9], sunPos: [-12, 20, 10], hemi: [0x4a5f86, 0x1a2230, 0.78], bloom: 1.1, exp: 1.0,
    g: { tint: [0.93, 0.98, 1.08], sat: 0.95, contrast: 1.04, paper: 0.2, vign: 0.6 }, water: 0x2b4b62, night: 1 }
};

const OPTS = [
  { key: 'auto', label: 'Auto', desc: 'Follows your own clock: day from 6am, golden hour from 6pm, night from 8pm.' },
  { key: 'morning', label: 'Day', desc: 'Soft daylight and clean shapes.' },
  { key: 'golden', label: 'Golden hour', desc: 'Low sun, long shadows, glowing windows.' },
  { key: 'night', label: 'Night', desc: 'Moonlight, lanterns, glowing windows and fireflies.' }
];
const STORE_KEY = 'mistelbrook-light';

function mixLook(a, b, k) {
  const n = (x, y) => lerp(x, y, k), arr = (x, y) => x.map((v, i) => n(v, y[i]));
  return { bg: mixHex(a.bg, b.bg, k), sun: [mixHex(a.sun[0], b.sun[0], k), n(a.sun[1], b.sun[1])], sunPos: arr(a.sunPos, b.sunPos),
    hemi: [mixHex(a.hemi[0], b.hemi[0], k), mixHex(a.hemi[1], b.hemi[1], k), n(a.hemi[2], b.hemi[2])], bloom: n(a.bloom, b.bloom), exp: n(a.exp, b.exp),
    g: { tint: arr(a.g.tint, b.g.tint), sat: n(a.g.sat, b.g.sat), contrast: n(a.g.contrast, b.g.contrast), paper: n(a.g.paper, b.g.paper), vign: n(a.g.vign, b.g.vign) },
    water: mixHex(a.water, b.water, k), night: n(a.night, b.night) };
}
const autoKey = () => { const h = new Date().getHours(); return h >= 6 && h < 18 ? 'morning' : h >= 18 && h < 20 ? 'golden' : 'night'; };

// apply(look) is called whenever the light changes (including during a fade).
export function createLight({ icons, apply }) {
  let pref = 'auto', key = null, shown = LOOKS.morning;
  const wanted = () => pref === 'auto' ? autoKey() : pref;

  // top-right medallion and its menu
  const btn = $('lightBtn'), menu = $('lightMenu');
  OPTS.forEach((o) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.className = 'menu-item';
    b.innerHTML = `<span data-icon="${o.key}"></span><span><b>${o.label}</b><span>${o.desc}</span></span>`;
    b.addEventListener('click', () => { setPref(o.key); closeMenu(); btn.focus(); });
    menu.appendChild(b);
  });
  const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { const open = menu.hidden; document.dispatchEvent(new CustomEvent('menus:close')); menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('menus:close', closeMenu);

  // the row of discs on the intro card
  const row = $('introLight');
  OPTS.forEach((o) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.className = 'disc-choice';
    b.innerHTML = `<span data-icon="${o.key}"></span><span>${o.label}</span>`;
    b.addEventListener('click', () => setPref(o.key));
    row.appendChild(b);
  });

  function refreshUI() {
    const label = OPTS.find((o) => o.key === pref).label;
    [...menu.children, ...row.children].forEach((b) => { const on = b.dataset.key === pref; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('chosen', on); });
    setDisc(btn.querySelector('[data-icon]'), key, icons);
    const now = OPTS.find((o) => o.key === key).label;
    btn.setAttribute('aria-label', `Light: ${label}${pref === 'auto' ? ` (${now.toLowerCase()} now)` : ''}. Change the light`);
    btn.title = `Light: ${label}`;
    $('lightNote').textContent = pref !== 'auto' ? '' : key === 'golden' ? 'It’s golden hour where you are. Night falls at 8pm.' : key === 'night' ? 'It’s night where you are. Day returns at 6am.' : 'Auto follows your own clock. Golden hour comes at 6pm by your clock.';
  }
  function go(instant) {
    const k = wanted();
    if (k !== key) {
      const from = shown, to = LOOKS[k]; key = k;
      if (instant || reduced) { shown = to; apply(to); }
      else tween(2.5, (e) => { shown = e >= 1 ? to : mixLook(from, to, e); apply(shown); });
    }
    refreshUI();
  }
  function setPref(p) { pref = OPTS.some((o) => o.key === p) ? p : 'auto'; store.set(STORE_KEY, pref); go(false); }

  // ?light=day (or the older ?light=morning), ?light=golden, ?light=night
  const fromUrl = ((l) => (l === 'day' ? 'morning' : l))(new URLSearchParams(location.search).get('light'));
  pref = [fromUrl, store.get(STORE_KEY)].find((p) => OPTS.some((o) => o.key === p)) || 'auto';
  setInterval(() => { if (pref === 'auto') go(false); }, 60000);

  return {
    start() { go(true); },
    get look() { return shown; },
    get key() { return key; }
  };
}
