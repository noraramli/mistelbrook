// (#378) On phones, Mistelbrook doesn't open: phones are sent here instead (the owner's firm choice), to a sneak peek of
// the Shore as a first visitor sees it, slowly turning, with a note to visit on a tablet or computer and a way to keep
// the link. Only the town is built (none of the places you step inside), so a phone has much less to load and draw.
import * as THREE from 'three';
import { runTweens, reduced, $ } from './core/helpers.js';
import { createPost } from './core/post.js';
import { LOOKS } from './core/light.js';
import { createTown } from './world/town.js';

const load = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p); return r.json(); });
const [shore, districts] = await Promise.all([load('content/shore.json'), load('content/districts.json')]);
const words = districts.labels.phone;
$('peekLine').textContent = words.line; $('peekMore').textContent = words.more; $('peekCopy').textContent = words.copy;

// the light follows the visitor's clock, as in the game: day from 6am, golden hour from 6pm, night from 8pm
const h = new Date().getHours(), qs = new URLSearchParams(location.search).get('light');
const key = qs === 'day' ? 'morning' : LOOKS[qs] ? qs : h >= 6 && h < 18 ? 'morning' : h >= 18 && h < 20 ? 'golden' : 'night';
const L = LOOKS[key];

const host = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = L.exp;
host.appendChild(renderer.domElement);
const post = createPost(renderer);
const noTag = () => document.createElement('div');   // no names float over the town here
const town = createTown({ renderer, getLook: () => L, mkTag: noTag, shore, districts, lessons: {} });
town.controls.enabled = false;
town.applyLook(L); post.bloom.strength = L.bloom; post.setGrade(L.g);
document.body.style.background = '#' + new THREE.Color(L.bg).getHexString();

// the town sits in the space above the note
function resize() {
  const w = host.clientWidth, hh = host.clientHeight, card = $('peekCard').getBoundingClientRect();
  renderer.setSize(w, hh, false); post.resize(w, hh);
  const wide = w > hh;
  town.resize(w, hh, wide ? { top: 0, bottom: hh } : { top: 0, bottom: Math.max(hh * 0.45, card.top - 8) });
  // held sideways, the note sits on the right, so the town moves into the space to its left
  if (wide) town.camera.setViewOffset(w, hh, (w - card.left + 8) / 2, 0, w, hh); else town.camera.clearViewOffset();
  town.camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// it turns slowly round the Shore, once every two minutes or so (still, with reduced motion)
const cam = town.camera, target = town.controls.target, off = new THREE.Vector3();
let last = performance.now(), t = 0;
function tick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; t += dt * (reduced ? 0.35 : 1);
  runTweens(now);
  if (!reduced) { off.copy(cam.position).sub(target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, dt * 0.05); cam.position.copy(target).add(off); cam.lookAt(target); }
  town.update(t, dt);
  post.render(town.scene, cam, dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame((now) => { last = now; tick(now); document.body.classList.add('ready'); });

// keep the link: copy it, and say so
$('peekCopy').addEventListener('click', async () => {
  const url = location.origin + location.pathname.replace(/peek\.html$/, '');
  try { await navigator.clipboard.writeText(url); $('peekDone').textContent = words.copied; }
  catch (e) { $('peekDone').textContent = words.copyFailed.replace('{url}', url.replace(/^https?:\/\//, '').replace(/\/$/, '')); }
});
