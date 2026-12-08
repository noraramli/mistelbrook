// Boot, renderer, modes (descent, intro, town, transition, grove, hut) and the main loop.
import * as THREE from 'three';
import { $, reduced, runTweens, tweens, tween, lerp, clamp, store, mistTex, points } from './core/helpers.js';
import { createPost } from './core/post.js';
import { createLight } from './core/light.js';
import { createSound } from './core/sound.js';
import { renderIcons, fillDiscs, setDisc } from './core/icons.js';
import { renderWalkerIcons } from './core/walker.js';
import { createWalkerPicker, savedWalker } from './core/walker-picker.js';
import { mkTag, placeTags, createNav, createTip, createWalkTip, createTour, createQuiz } from './core/ui.js';
import { createTown } from './world/town.js';
import { createOpening } from './world/opening.js';
import { createProgress } from './core/progress.js';
import { createErrands } from './core/errands.js';
import { createKeepsakes } from './core/keepsakes.js';
import { createRoam } from './core/roam.js';
import { createGrove } from './districts/shore/grove.js';
import { createHut } from './districts/shore/hut.js';
import { createQuay, QUAY_TALKERS } from './districts/harbour/quay.js';
import { GROVE_LOOKS } from './districts/shore/grove-life.js';
const GROVE_TALKERS = { gbirdwatcher: GROVE_LOOKS.birdwatcher };
import { createLoft } from './districts/harbour/loft.js';
import { createHill, MILL_TALKERS } from './districts/mill/hill.js';
import { createWindmillRoom } from './districts/mill/windmill.js';
import { createCommonsLesson, COMMONS_TALKERS } from './districts/commons/green.js';

// The visitor's progress (lifted mist, finished lessons) is one saved record: see core/progress.js.
// For testing: ?open=harbour opens one for this visit, ?mist=reset starts as a first visit.
const progress = createProgress();
async function loadJSON(path) { const r = await fetch(path); if (!r.ok) throw new Error(`Could not load ${path}`); return r.json(); }

try {
  const [shore, districts] = await Promise.all([loadJSON('content/shore.json'), loadJSON('content/districts.json')]);
  // testing only (build phase 2, December 2026): ?show=commons opens the Commons and its lesson for this visit, before
  // visitors can see it (its words are in content/commons.json, which the game doesn't read otherwise). Nothing is saved.
  if ((new URLSearchParams(location.search).get('show') || '').split(',').includes('commons')) {
    const c = districts.districts.find((d) => d.id === 'commons'); if (c) { c.content = 'content/commons.json'; c.status = 'open'; } }
  // every other district that has its own content file (the Harbour, the Mill, ...)
  const more = districts.districts.filter((d) => d.content && d.id !== 'shore');
  const lessons = Object.fromEntries(await Promise.all(more.map(async (d) => [d.id, await loadJSON(d.content)])));
  await window.turned;   // (#369) nothing is painted until the tablet is turned: a busy iPad can't redraw the screen as it turns, and stretched it instead
  await boot(shore, districts, lessons);
} catch (err) {
  console.error(err);
  $('loaderPct').hidden = true;
  $('loaderText').textContent = location.protocol === 'file:'
    ? 'Mistelbrook needs to be opened from a web address, not straight from a file.'
    : 'The town could not be painted. Please reload the page.';
}

// (#359) the loading screen's percentage: fetching the files is its first half (counted by the page itself, see
// index.html), painting the town the second; before each big piece of painting the screen gets a moment to show it
function breath(pct) { return new Promise((go) => { window.loading?.(pct); requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); }); }   // (the second timer: a tab in the background draws no frames)

async function boot(shore, districts, lessons) {
  await breath(52);
  const harbour = lessons.harbour;
  const opened = progress.opened();
  // a built district opens; one still to be built shows its mist lifting
  districts.districts.forEach((d) => { if (d.status === 'mist' && opened.has(d.id)) d.status = d.content ? 'open' : 'next'; });
  // words from the content files
  $('plaqueTitle').textContent = shore.name;
  $('plaqueLede').textContent = shore.town.lede;
  $('hintText').textContent = shore.town.hint;
  $('enter').textContent = shore.town.enter;
  $('visitHut').textContent = shore.quiz.enter;
  $('mapTitle').textContent = districts.labels.mapTitle;
  // the map folds away behind its own medallion (#304): closed at first, for a cleaner look; tap to open or close it,
  // and the visitor's choice is remembered in their browser
  // (#316) the medallion glows softly, like the notebook's, until the map has been opened once
  { const btn = $('mapBtn'), card = $('districts');
    const show = (open, save) => {
      card.classList.toggle('folded', !open); btn.setAttribute('aria-expanded', String(open)); btn.classList.toggle('chosen', open);
      if (save) store.set('mistelbrook-map', open ? 'open' : 'closed');
      if (open) { store.set('mistelbrook-map-seen', '1'); btn.classList.remove('new'); hideMapTip(); }
    };
    btn.classList.toggle('new', store.get('mistelbrook-map-seen') !== '1');
    btn.setAttribute('aria-label', districts.labels.mapTitle); btn.title = districts.labels.mapTitle;
    show(store.get('mistelbrook-map') === 'open', false);
    btn.addEventListener('click', () => { document.dispatchEvent(new CustomEvent('menus:close')); show(card.classList.contains('folded'), true); }); }
  const list = $('districtList');
  // Open districts on the map are buttons: choosing one glides the view there and the plaque shows its words.
  const PLACES = { shore, ...lessons };
  let homeGlows = [];   // the glow over each keeper's home in town (#314), filled in once the town is built
  const mapItem = (d) => {
    const li = $('d-' + d.id) || list.appendChild(Object.assign(document.createElement('li'), { id: 'd-' + d.id }));
    li.className = d.status === 'open' ? '' : d.status;
    li.innerHTML = d.status === 'open' && PLACES[d.id]
      ? `<button class="map-go" type="button" data-place="${d.id}" aria-pressed="false"><span class="dot" aria-hidden="true"></span><span>${d.name}</span></button>`
      : `<span class="dot" aria-hidden="true"></span><span>${d.name}</span>${d.status === 'open' ? '' : `<span class="sr-only"> (${districts.labels[d.status === 'next' ? 'lifting' : 'inMist']})</span>`}`;
  };
  // The map shows the open districts and the next one whose mist can be seen in town: districts are unveiled
  // one by one (owner's choice, #162; the "and more in the mist" line was taken out, #169).
  const before = {};
  [shore, ...Object.values(lessons)].forEach((L) => { if (L.finish && L.finish.liftsMistOn) before[L.finish.liftsMistOn] = L === shore ? 'shore' : L.id; });
  const statusOfId = (id) => (districts.districts.find((x) => x.id === id) || {}).status;
  const onMap = (d) => d.status === 'open' || (!!before[d.id] && (before[d.id] === 'shore' || statusOfId(before[d.id]) === 'open'));
  function drawMap() { districts.districts.forEach((d) => { mapItem(d); $('d-' + d.id).hidden = !onMap(d); }); }
  drawMap();
  const announce = (text) => { const el = $('announce'); el.textContent = ''; requestAnimationFrame(() => { el.textContent = text; }); };

  // renderer and post-processing
  const host = $('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  const post = createPost(renderer);

  // pictures for the buttons and the keeper's portrait, made from little 3D models
  // the child with a bucket joins the grove in the look the owner chose (#219, #225)
  const childLook = ((shore.roam && shore.roam.characters) || []).find((c) => c.id === 'child')?.look || null;
  await breath(55);
  const icons = renderIcons(192, { childLook, people: { ...QUAY_TALKERS, ...GROVE_TALKERS, ...MILL_TALKERS, ...COMMONS_TALKERS } });
  $('dlgPortrait').src = icons.portrait; $('quizPortrait').src = icons.portrait;

  let mode = null;
  // the lesson in hand: the Shore (grove and hut) or the Harbour (quay and net loft)
  let here = shore, lessonScene = null, quizScene = null;
  const setMode = (m) => {
    mode = m; document.body.dataset.mode = m;
    $('stage').setAttribute('aria-label', m === 'grove' ? (here.grove || here.scene).description : m === 'hut' ? here.quiz.description : [shore, ...Object.keys(lessons).filter(isOpenId).map((id) => lessons[id])].map((L) => L.town.description).join(' '));
  };
  const isOpenId = (id) => { const d = districts.districts.find((x) => x.id === id); return !!d && d.status === 'open'; };
  const getMode = () => mode;

  let light = null;
  const getLook = () => light.look;
  await breath(60);
  const town = createTown({ renderer, getLook, mkTag, shore, districts, lessons });
  await breath(66);
  const grove = createGrove({ renderer, host, getLook, getMode, mkTag, lesson: shore, childLook, getKey: () => (light && light.key) || 'morning' });
  await breath(82);
  const hut = createHut({ renderer, host, getMode });
  // made after the grove, so its buttons join the grove's in the dialogue box
  await breath(83);
  // (#455) the quay's day has a rhythm (who's out follows the light), and its neighbours come from places already open
  const quay = createQuay({ renderer, host, getLook, getMode, mkTag, lesson: harbour, icons, getKey: () => (light && light.key) || 'morning', isOpen: (id) => progress.opened().has(id), childLook });
  await breath(88);
  const loft = createLoft({ renderer, host, getMode });
  await breath(89);
  const hill = createHill({ renderer, host, getMode, mkTag, lesson: lessons.mill, icons, say: announce, getKey: () => (light && light.key) || 'morning' });
  await breath(94);
  const windmillRoom = createWindmillRoom({ renderer, host, getMode });
  const green = lessons.commons ? createCommonsLesson({ renderer, host, getMode, mkTag, lesson: lessons.commons, icons }) : null;
  lessonScene = grove; quizScene = hut;
  // each district's lesson scene and its keeper's home (a district may not have them built yet)
  const SCENES = { shore: { lesson: grove, home: hut }, harbour: { lesson: quay, home: loft }, mill: { lesson: hill, home: windmillRoom }, ...(green ? { commons: { lesson: green, home: null } } : {}) };
  const INSIDE = [grove, hut, quay, loft, hill, windmillRoom, ...(green ? [green] : [])];
  await breath(95);
  light = createLight({ icons, apply(L) {
    town.applyLook(L); INSIDE.forEach((sc) => sc.applyLook(L));
    post.bloom.strength = L.bloom; renderer.toneMappingExposure = L.exp; post.setGrade(L.g);
    document.body.style.background = '#' + new THREE.Color(L.bg).getHexString();
  } });
  const sound = createSound({ icons });
  // the visitor's own walker (#333), as chosen on the intro card last time (or the first ready-made one); every place
  // with open walking dresses its walker the same way
  const WALKERS = INSIDE.filter((sc) => sc.openWalk);
  let walkerLook = savedWalker(store.get('mistelbrook-walker'));
  WALKERS.forEach((sc) => sc.dress(walkerLook));
  // the "how you see" medallion's pictures: your walker from behind, and your own boots
  await breath(96);
  Object.assign(icons, renderWalkerIcons(walkerLook));
  fillDiscs(icons);
  const tip = createTip();
  const walkTip = createWalkTip({ words: districts.labels.walkTip, announce });   // (#357)
  // ---------- your walker and how you see (#332, #333) ----------
  // Chosen on the intro card, beside light and sound: pick a friend, then change a little. The same choices open again
  // from the medallion's menu ("Change your walker"), in a card over the place, and the walker changes as you choose.
  let showView = null;
  const picker = createWalkerPicker({ row: $('introWalker'), more: $('walkerMore'), box: $('walkerBox'), initial: walkerLook,
    onChange(w) { walkerLook = w; store.set('mistelbrook-walker', JSON.stringify(w)); WALKERS.forEach((sc) => sc.dress(w)); } });
  let pickedFrom = null;   // the walker as it was when the card opened, so the pictures are drawn again only if it changed
  function openWalkerCard() {
    document.dispatchEvent(new CustomEvent('menus:close'));
    pickedFrom = walkerLook; $('walkerSlot').appendChild($('walkerPick')); $('walkerCard').hidden = false;
    $('walkerCard').querySelector('.disc-choice.chosen, .disc-choice')?.focus({ preventScroll: true });
  }
  function closeWalkerCard(back = true) {
    if ($('walkerCard').hidden) return false;
    $('walkerCard').hidden = true; $('introSound').parentElement.after($('walkerPick'));
    if (walkerLook !== pickedFrom) redrawWalkerPics(); else picker.release();
    if (back) $('viewBtn').focus({ preventScroll: true });
    return true;
  }
  // the medallion's pictures and the menu's portrait, drawn again for a new walker
  function redrawWalkerPics() {
    Object.assign(icons, renderWalkerIcons(walkerLook)); icons.walkerFace = picker.face(); picker.release();
    showView(view); $('viewMenu').querySelectorAll('[data-icon]').forEach((el) => setDisc(el, el.dataset.icon, icons));
  }
  $('walkerDone').addEventListener('click', () => closeWalkerCard());
  ['replay', 'about', 'backTown'].forEach((id) => $(id).addEventListener('click', () => closeWalkerCard(false)));
  // the medallion (only inside a place where you can walk anywhere): its picture shows how you're seeing now; its
  // menu switches between seeing yourself and seeing through your own eyes, and has "Change your walker"
  let view = store.get('mistelbrook-view') === 'eyes' ? 'eyes' : 'self';
  WALKERS.forEach((sc) => sc.setView(view));
  { const btn = $('viewBtn'), span = btn.querySelector('[data-icon]'), menu = $('viewMenu');
    const ITEMS = [['self', 'seeSelf', 'See yourself', 'Your walker, seen from just behind.'], ['eyes', 'ownEyes', 'Through your own eyes', 'As if you were standing there.'], ['pick', 'walkerFace', 'Change your walker', 'Pick a friend, or change a little.']];
    ITEMS.forEach(([m, key, name, desc]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'menu-item'; b.dataset.m = m;
      b.innerHTML = `<span data-icon="${key}"></span><span><b>${name}</b><span>${desc}</span></span>`;
      b.addEventListener('click', () => {
        closeMenu();
        if (m === 'pick') { openWalkerCard(); return; }
        view = m; WALKERS.forEach((sc) => sc.setView(m)); show(m); store.set('mistelbrook-view', m); btn.focus({ preventScroll: true });
        announce(m === 'self' ? 'Seeing yourself.' : 'Seeing through your own eyes.');
      });
      menu.appendChild(b);
    });
    icons.walkerFace = picker.face(); fillDiscs(icons, menu);
    const show = showView = (m) => {
      setDisc(span, m === 'self' ? 'seeSelf' : 'ownEyes', icons);
      btn.setAttribute('aria-label', `How you see: ${m === 'self' ? 'yourself' : 'through your own eyes'}. Your walker.`); btn.title = 'How you see, and your walker';
      menu.querySelectorAll('.menu-item').forEach((b) => { const on = b.dataset.m === m; b.classList.toggle('chosen', on); if (b.dataset.m !== 'pick') b.setAttribute('aria-pressed', String(on)); });
    };
    const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => { const open = menu.hidden; document.dispatchEvent(new CustomEvent('menus:close')); menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('menus:close', closeMenu);
    show(view); }

  // frame the town in the space the cards leave free
  function reframe() {
    const w = host.clientWidth, h = host.clientHeight;
    const hint = $('hint');
    if (hint.offsetHeight) document.documentElement.style.setProperty('--hint-h', hint.offsetHeight + 'px');
    // on phones the "Look around" tip sits just under the plaque, over open sea rather than over the town
    const plq = $('plaque'); if (plq.offsetHeight) document.documentElement.style.setProperty('--plaque-b', plq.getBoundingClientRect().bottom + 'px');
    let free = null;
    if (mode === 'intro') {
      const card = document.querySelector('.intro-card').getBoundingClientRect();
      if (w < 900 && card.height) free = { top: 8, bottom: Math.max(card.top, h * 0.25) };
    } else if (mode === 'town' || mode === 'transition') {
      const vis = (el) => el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
      const tops = [vis($('plaque')), vis($('topRight'))].filter(Boolean).map((r) => r.bottom);
      const bottoms = [vis(hint), vis($('navRow'))].filter(Boolean).map((r) => r.top);
      if (tops.length && bottoms.length) free = { top: Math.max(...tops), bottom: Math.min(...bottoms) };
    }
    town.resize(w, h, free);
  }

  const opening = createOpening({ town, host, setMode, getMode, reframe, onEnter() {
    sound.begin(); tip.show(); $('enter').focus({ preventScroll: true });
    // the walker as chosen on the intro card: the medallion's pictures are drawn again, and the card's pictures let go
    redrawWalkerPics();
  } });

  // ---------- stepping inside the mangroves, and back ----------
  function veil(to, dur, done) { const v = $('veil'), from = parseFloat(v.style.opacity || 0); tween(dur, (e) => { v.style.opacity = lerp(from, to, e); }, done); }
  const tour = createTour({ lesson: shore, scene: grove, districts, reducedMotion: reduced, announce, onFinish: finishLesson, onExit: () => backToTown(),
    // (#388) who says a line: the keeper, or (the Commons) someone else in their own voice and portrait
    speakerOf: (who) => (who ? { title: (here.speakers || {})[who] || here.keeper.title, src: icons.portraits['c' + who] || icons.portraits[who] || null } : { title: here.keeper.title, src: PORTRAIT[here.id || 'shore'] }),
    // (#314, #315) once the notebook page closes, while the keeper's quiz is still unvisited, the keeper invites you to it
    // in the dialogue box: "Visit the hut" goes straight in (the mist moment waits), "Back to town" carries on
    onEnd: (lesson) => { const id = lesson.id || 'shore'; keepsakes.end(id, () => {
      const P = PLACES[id], line = P.keepsake && P.keepsake.invite;
      if (!line || !SCENES[id] || !SCENES[id].home || progress.quizSeen(id)) { backToTown(); return; }
      tour.farewell(line, [{ text: P.quiz.enter, glow: true, quiz: true }, { text: districts.labels.book.back }], (o) => { tour.clearChoices(); backToTown(o.quiz ? id : null); });
    }); } });
  const quiz = createQuiz({ lesson: shore, reducedMotion: reduced, announce, onExit: () => backToTown(), onLayout: () => requestAnimationFrame(() => quizScene.frameView()) });
  // free roam: before the lesson, the visitor looks around the scene and taps who and what is there (#218)
  // errands in free roam (stage 5): the child's crab count, and its reward, the crab sign, in the grove and in town
  const errands = createErrands({ progress, announce, icons, onReward(id) { lessonScene.setReward && lessonScene.setReward(id, true, true); town.setReward(id, true); } });
  progress.rewards.forEach((id) => town.setReward(id, true));
  // (#455) Curios: small finds while walking about, kept in the notebook
  const CL = districts.labels.book.curios;
  const curios = { labels: CL, found: (place) => progress.curiosOf(place), picture: (id) => icons['curio_' + id] || null,
    add(place, id) { const c = (PLACES[place] && PLACES[place].curios && PLACES[place].curios.finds.find((f) => f.id === id)) || null; progress.findCurio(place, id); keepsakes.refresh(); if (c) announce(CL.found.replace('{name}', c.name)); } };
  const roam = createRoam({ errands, mkTag, announce, reducedMotion: reduced, isFinished: (id) => progress.isFinished(id), isNight: () => light.key === 'night', isGolden: () => light.key === 'golden', curios,
    choices: tour.choices, clearChoices: tour.clearChoices, portraitOf: (id) => (id === 'keeper' ? PORTRAIT[here.id || 'shore'] : id === 'child' ? icons.portraitChild || null : (({ harbour: 'q', shore: 'g' })[here.id || 'shore'] && icons.portraits[({ harbour: 'q', shore: 'g' })[here.id || 'shore'] + id]) || icons.portraits[id] || null),   // (#463) each place's own people first (#465: the mangroves' too)
    onBegin: () => { tour.start(progress.isFinished(here.id || 'shore')); requestAnimationFrame(() => $('next').focus({ preventScroll: true })); } });
  // (#366) the first pictures of a place take a moment to prepare (longer on an iPad). The mist waits for them, so it
  // lifts smoothly instead of the place appearing all at once: until a few pictures in a row have come quickly, or 3 s
  function settled(then) {
    const t0 = performance.now(); let last = t0, good = 0;
    const look = (now) => { const gap = now - last; last = now; good = gap > 0 && gap < 60 ? good + 1 : 0; if (good >= 5 || now - t0 > 3000) then(); else requestAnimationFrame(look); };
    requestAnimationFrame(look);
  }
  // zoom the town camera towards a place, cover it with mist, then step inside
  function stepInto(point, inside) {
    if (mode !== 'town') return;
    setMode('transition'); town.controls.enabled = false; tip.hideNow();
    document.dispatchEvent(new CustomEvent('menus:close'));
    const cam = town.camera, ctr = town.controls, z0 = cam.zoom, tg0 = ctr.target.clone(), tg1 = point.clone();
    const off = cam.position.clone().sub(ctr.target);
    const dur = reduced ? 0.2 : 1.3;
    tween(dur, (e) => { cam.zoom = lerp(z0, 3.4, e); ctr.target.lerpVectors(tg0, tg1, e); cam.position.copy(ctr.target).add(off); cam.lookAt(ctr.target); cam.updateProjectionMatrix(); });
    setTimeout(() => veil(1, reduced ? 0.1 : 0.55, () => { inside(); settled(() => veil(0, reduced ? 0.1 : 0.9)); }), dur * 1000 * 0.62);
  }
  // step into a district's lesson or its keeper's home (the Shore's grove and hut, the Harbour's quay and net loft)
  const PORTRAIT = { shore: icons.portrait, harbour: icons.portraitNetmender, mill: icons.portraitMillwright, commons: icons.portraitHayward };
  // keepsakes and the Mistelbrook notebook (stage 6): a page at the end of each lesson, and the notebook medallion
  const keepsakes = createKeepsakes({ lessons: PLACES, districts, progress, icons, portraits: PORTRAIT, announce });
  function enterLesson(id = place) {
    if (!SCENES[id] || !SCENES[id].lesson) return;
    if (place !== id) setPlace(id, false);
    here = PLACES[id]; lessonScene = SCENES[id].lesson;
    if (lessonScene.openWalk) document.body.dataset.openwalk = 'on'; else delete document.body.dataset.openwalk;   // the "how you see" medallion shows
    stepInto(id === 'shore' ? town.groveCentre : town.placeCentre(id, 'lesson'), () => {
      $('dlgPortrait').src = PORTRAIT[id];
      setMode('grove');
      tour.use(here, lessonScene);
      lessonScene.frameView(true); lessonScene.arrive(here.stops[0]);
      // a district with free roam opens for looking around; the keeper offers the lesson
      if (roam.has(here) && lessonScene.roamSpots) { roam.use(here, lessonScene); roam.start(); }
      else { tour.start(progress.isFinished(here.id || 'shore')); $('next').focus({ preventScroll: true }); }
    });
  }
  // the quiz opens only once that district's lesson is finished (#221); before then, a gentle nudge
  let nudgeTimer = null;
  function nudge(id) {
    const P = PLACES[id]; if (!P || !P.quiz.notYet) return;
    if (place !== id) goTo(id);
    $('hintText').textContent = P.quiz.notYet; announce(P.quiz.notYet);
    clearTimeout(nudgeTimer); nudgeTimer = setTimeout(() => { if (place === id) $('hintText').textContent = P.town.hint; }, 6000);
  }
  function enterQuiz(id = place, force = false) {
    if (!SCENES[id] || !SCENES[id].home) return;
    if (!force && !progress.isFinished(id)) { nudge(id); return; }
    if (place !== id) setPlace(id, false);
    here = PLACES[id]; quizScene = SCENES[id].home;
    stepInto(id === 'shore' ? town.hutCentre : town.placeCentre(id, 'home'), () => openQuiz(id));
  }
  function openQuiz(id) {
    here = PLACES[id]; quizScene = SCENES[id].home;
    progress.markQuiz(id); refreshInvites();
    $('quizPortrait').src = PORTRAIT[id];
    setMode('hut');
    quiz.use(here);
    quizScene.frameView(true); quizScene.arrive();
    quiz.start();
    $('quizNext').focus({ preventScroll: true });
  }
  const enterGrove = () => enterLesson('shore'), enterHut = () => enterQuiz('shore');
  // back to town from the grove or the hut; or (toQuiz: a district's id) from the end of a lesson straight into its
  // keeper's quiz (#314), with the mist moment kept for when the visitor comes back out to town
  function backToTown(toQuiz = null) {
    const from = mode;
    if (from !== 'grove' && from !== 'hut') return;
    setMode('transition'); lessonScene.controls.enabled = false; quizScene.controls.enabled = false;
    veil(1, reduced ? 0.1 : 0.55, () => {
      if (from === 'grove') { roam.stop(); tour.hideAll(); lessonScene.setCleared(false); } else quiz.stop();
      if (typeof toQuiz === 'string' && SCENES[toQuiz] && SCENES[toQuiz].home && from === 'grove') { openQuiz(toQuiz); settled(() => veil(0, reduced ? 0.1 : 0.9)); return; }
      // a district opened by this lesson opens now, under the veil (the view widens), but keeps its mist for the moment
      const lift = pendingLift; pendingLift = null;
      if (lift) town.liftMist(lift, true);
      setMode('town'); reframe();
      // back to where the visitor was: the district they stepped into, framed as on the map
      const cam = town.camera, ctr = town.controls, f = town.focusOf(place);
      ctr.target.copy(f.target); cam.position.copy(f.target).add(town.home); cam.zoom = 2.2 * f.zoom; cam.updateProjectionMatrix(); cam.lookAt(ctr.target);
      tween(reduced ? 0.1 : 1.2, (e) => { cam.zoom = lerp(2.2 * f.zoom, f.zoom, e); cam.updateProjectionMatrix(); }, () => { ctr.enabled = true; if (lift) setTimeout(() => liftMoment(lift), reduced ? 0 : 400); });
      veil(0, reduced ? 0.1 : 0.9);
      $(from === 'hut' ? 'visitHut' : 'enter').focus({ preventScroll: true });
    });
  }
  // R3 (#260): back in town after a lesson that lifts the mist, a gentle moment. The view glides to the new district as
  // its mist clears, its keeper greets the visitor, a short line says the mist has lifted, and the plaque and hint bar
  // switch to it. For a district not built yet (the Commons), the glide ends on a kind line and drifts back.
  let pendingLift = null, noteTimer = null;
  function glideTo(f, dur, done) {
    const cam = town.camera, ctr = town.controls, off = cam.position.clone().sub(ctr.target), t0 = ctr.target.clone(), z0 = cam.zoom;
    stopTownGlide(); ctr.enabled = false;
    tween(reduced ? 0.01 : dur, (e) => { ctr.target.lerpVectors(t0, f.target, e); cam.position.copy(ctr.target).add(off); cam.zoom = lerp(z0, f.zoom, e); cam.updateProjectionMatrix(); cam.lookAt(ctr.target); }, () => { ctr.enabled = true; done && done(); });
  }
  // the line shows in the hint bar, glowing softly, then the bar goes back to its usual words
  function showNote(text, secs) {
    clearTimeout(noteTimer);
    $('hintText').textContent = text; $('hint').classList.add('lifted'); requestAnimationFrame(reframe);
    noteTimer = setTimeout(() => { $('hint').classList.remove('lifted'); $('hintText').textContent = PLACES[place].town.hint; requestAnimationFrame(reframe); }, secs * 1000);
  }
  // (#316) a one-time tip beside the map medallion, the first time a second place opens: the map becomes useful then.
  // Like "Look around", it fades after the next tap, and it never shows once the map has been opened.
  $('mapTipTitle').textContent = districts.labels.mapTip.title; $('mapTipText').textContent = districts.labels.mapTip.text;
  let mapTipTimer = null;
  function hideMapTip() { const el = $('mapTip'); if (el.hidden) return; el.classList.add('fading'); setTimeout(() => { el.hidden = true; }, 600); }
  function showMapTip() {
    if (mode !== 'town' || innerWidth <= 640 || store.get('mistelbrook-map-seen') === '1' || store.get('mistelbrook-map-tip') === '1') return;
    store.set('mistelbrook-map-tip', '1');
    const el = $('mapTip'); el.hidden = false; el.classList.remove('fading');
    announce(`${districts.labels.mapTip.title}: ${districts.labels.mapTip.text}`);
    const fadeOnTap = (e) => { if (e.target.closest && e.target.closest('#mapTip')) return; document.removeEventListener('pointerdown', fadeOnTap, true); clearTimeout(mapTipTimer); mapTipTimer = setTimeout(hideMapTip, 2500); };
    setTimeout(() => document.addEventListener('pointerdown', fadeOnTap, true), 300);
  }
  $('mapTipX').addEventListener('click', hideMapTip);
  function liftMoment(id) {
    const d = districts.districts.find((x) => x.id === id); if (!d) return;
    // (#374) if the visitor has already stepped somewhere (a tap on a home or a keeper while the view was still settling),
    // the moment waits for their next return to town; it used to be lost, leaving the district under its mist until a reload
    if (mode !== 'town') { pendingLift = id; return; }
    const open = d.status === 'open', name = d.name.replace(/^The /, 'the ');
    const text = districts.labels[open ? 'liftedMoment' : 'thinningMoment'].replace('{name}', name);
    town.releaseMist(id);
    if (open) { setPlace(id, false); town.greet(id); glideTo(town.focusOf(id), 2.4); setTimeout(showMapTip, reduced ? 5200 : 5600); }
    else glideTo(town.mistFocus(id), 2.4, () => setTimeout(() => { if (mode === 'town') glideTo(town.focusOf(place), 2.0); }, reduced ? 4000 : 2600));
    showNote(text, open ? 5 : 5.5); announce(text);
  }
  // finishing the last stop lifts the mist on the next district
  function finishLesson(lesson = shore) {
    progress.finish(lesson.id || 'shore'); refreshInvites();
    const id = lesson.finish && lesson.finish.liftsMistOn; if (!id) return;
    const d = districts.districts.find((x) => x.id === id); if (!d || d.status !== 'mist') return;
    d.status = d.content ? 'open' : 'next';
    // the mist lifts once the visitor is back in town, so they see it happen (R3): see liftMoment
    pendingLift = id;
    progress.open(id);
    drawMap(); setPlace(place, false);
  }
  // "Start the town afresh": a quiet link on the intro card, shown once there is something to start afresh from.
  // It always asks first, then reloads as a first visit (light and sound choices stay).
  $('afresh').hidden = !progress.started;
  // R14 (stage 6): a returning visitor is welcomed back, with how many districts are open
  { const W = districts.labels.welcome, n = 1 + [...progress.opened()].filter((id) => isOpenId(id)).length;
    $('introWelcome').textContent = !progress.started ? W.first : n > 1 ? W.many.replace('{n}', W.numbers[n] || n) : W.one; }
  const afreshAsk = (show) => { $('afreshAsk').hidden = !show; $('afresh').setAttribute('aria-expanded', String(show)); (show ? $('afreshNo') : $('afresh')).focus({ preventScroll: true });
    // on short screens the question opens below the fold, so the card scrolls to show it
    if (show) $('afreshAsk').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); };
  $('afresh').setAttribute('aria-controls', 'afreshAsk'); $('afresh').setAttribute('aria-expanded', 'false');
  $('afresh').addEventListener('click', () => afreshAsk($('afreshAsk').hidden));
  $('afreshNo').addEventListener('click', () => afreshAsk(false));
  $('afreshYes').addEventListener('click', () => {
    progress.reset();
    const u = new URL(location.href); u.searchParams.delete('open'); u.searchParams.delete('mist'); u.hash = '';
    history.replaceState(null, '', u.toString()); location.reload();
  });
  $('enter').addEventListener('click', () => enterLesson(place));
  $('backTown').addEventListener('click', () => backToTown());   // (#320) never pass the click along: it was read as "go into the quiz"
  $('visitHut').addEventListener('click', () => enterQuiz(place));
  $('hutBack').addEventListener('click', () => backToTown());   // (#320) never pass the click along: it was read as "go into the quiz"

  // ---------- choosing a district: the plaque, the hint bar and the view follow ----------
  let place = 'shore';
  const isOpen = (id) => { const d = districts.districts.find((x) => x.id === id); return d && d.status === 'open'; };
  function setPlace(id, speak = true) {
    place = id; const P = PLACES[id]; town.setPlace(id);
    clearTimeout(noteTimer); $('hint').classList.remove('lifted');   // choosing a place ends the mist-lifting line
    $('plaqueTitle').textContent = P.name;
    $('plaqueLede').textContent = id === 'shore' && isOpen('harbour') && shore.town.ledeWithHarbour ? shore.town.ledeWithHarbour : P.town.lede;
    $('hintText').textContent = P.town.hint;
    // the hint bar's buttons lead into the chosen district's lesson and its keeper's home
    $('enter').textContent = P.town.enter; $('visitHut').textContent = P.quiz.enter;
    // a district whose lesson or keeper's home isn't built yet shows no button for it
    $('enter').hidden = !(SCENES[id] && SCENES[id].lesson); $('visitHut').hidden = !(SCENES[id] && SCENES[id].home) || !progress.isFinished(id);
    clearTimeout(nudgeTimer); refreshInvites();
    list.querySelectorAll('.map-go').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.place === id)));
    if (speak) announce(`${P.name}. ${$('plaqueLede').textContent}`);
    requestAnimationFrame(resize);
  }
  let townGlide = 0;   // (#369) the reset glide under way; any other move of the view ends it
  let townGliding = false;
  function stopTownGlide() { townGlide++; if (townGliding && mode === 'town') town.controls.enabled = true; townGliding = false; }
  function goTo(id) {
    if (mode !== 'town' || !PLACES[id] || !isOpen(id)) return;
    stopTownGlide();
    setPlace(id);
    const f = town.focusOf(id), cam = town.camera, ctr = town.controls, off = cam.position.clone().sub(ctr.target), t0 = ctr.target.clone(), z0 = cam.zoom;
    tween(reduced ? 0.01 : 1.1, (e) => { ctr.target.lerpVectors(t0, f.target, e); cam.position.copy(ctr.target).add(off); cam.zoom = lerp(z0, f.zoom, e); cam.updateProjectionMatrix(); cam.lookAt(ctr.target); });
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('.map-go'); if (b) goTo(b.dataset.place); });
  // the step-in labels floating in town can be tapped too, and lead into their district's lesson
  town.tags.filter((tg) => tg.click).forEach((tg) => tg.el.addEventListener('click', () => { if (mode === 'town') enterLesson(tg.place); }));
  // keepers' name labels act like tapping the keeper: choose their district, or step in if it's already chosen
  town.tags.filter((tg) => tg.keeperOf).forEach((tg) => tg.el.addEventListener('click', () => { if (mode !== 'town') return; tip.interacted(); if (place === tg.keeperOf) enterLesson(tg.keeperOf); else goTo(tg.keeperOf); }));
  setPlace('shore', false);

  // ---------- navigation pad and keyboard ----------
  const nav = createNav(navigate);
  const active = () => (mode === 'grove' ? lessonScene : town);
  function navigate(kind) {
    if (mode !== 'town' && mode !== 'grove') return;
    const W = active(), cam = W.camera, ctr = W.controls; tip.interacted(); stopTownGlide();
    if (kind === 'reset') {
      if (mode === 'grove') { if (roam.on) roam.home(); else tour.replayStop(); return; }
    }
    // walking the boardwalk (free roam): turn, look up or down, and step on or back
    if (mode === 'grove' && roam.on && lessonScene.walking) {
      walkTip.used();
      if (kind === 'left') lessonScene.walkTurn(0.45); if (kind === 'right') lessonScene.walkTurn(-0.45);
      if (kind === 'up') lessonScene.walkTurn(0, 0.18); if (kind === 'down') lessonScene.walkTurn(0, -0.18);
      if (kind === 'in' || kind === 'out') lessonScene.walkZoom(kind === 'in' ? 1 : -1);   // (#367: they used to take a step)
      return;
    }
    if (kind === 'reset') {
      setPlace('shore', false);
      // (#369) a slow swing round the town and back: it used to cut straight across in 0.6 s, with the drag's own drift
      // still pulling against it. Any other move of the view takes over from it.
      const p0 = cam.position.clone();
      ctr.enabled = false; ctr.enableDamping = false; ctr.update(); ctr.enableDamping = true; cam.position.copy(p0);   // the drag's drift ends here
      const t0 = ctr.target.clone(), t1 = town.target, z0 = cam.zoom, mine = townGlide; townGliding = true;
      const a = new THREE.Spherical().setFromVector3(p0.clone().sub(t0)), b = new THREE.Spherical().setFromVector3(town.home), now = new THREE.Spherical();
      const turn = Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta)), off = new THREE.Vector3();   // the short way round
      const dur = Math.min(3, 1.5 + 0.45 * Math.abs(turn));
      tween(reduced ? 0.01 : dur, (_, raw) => {
        if (mine !== townGlide || mode !== 'town') return;
        const e = 0.5 - 0.5 * Math.cos(Math.PI * raw);
        now.set(lerp(a.radius, b.radius, e), lerp(a.phi, b.phi, e), a.theta + turn * e);
        ctr.target.lerpVectors(t0, t1, e); cam.position.copy(ctr.target).add(off.setFromSpherical(now));
        cam.zoom = z0 * Math.pow(1 / z0, e); cam.updateProjectionMatrix(); ctr.update();
      }, () => { if (mine !== townGlide) return; townGliding = false; if (mode === 'town') ctr.enabled = true; });
      return;
    }
    if (kind === 'in' || kind === 'out') {
      const k = kind === 'in' ? 1.25 : 0.8;
      if (cam.isOrthographicCamera) { const z0 = cam.zoom, z1 = clamp(z0 * k, ctr.minZoom, ctr.maxZoom); tween(reduced ? 0.01 : 0.35, (e) => { cam.zoom = lerp(z0, z1, e); cam.updateProjectionMatrix(); }); }
      else { const off = cam.position.clone().sub(ctr.target), d0 = off.length(), d1 = clamp(d0 / k, ctr.minDistance, ctr.maxDistance); tween(reduced ? 0.01 : 0.35, (e) => { cam.position.copy(ctr.target).add(off.clone().setLength(lerp(d0, d1, e))); }); }
      return;
    }
    const s0 = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctr.target)), s1 = s0.clone();
    if (kind === 'left') s1.theta -= 0.4; if (kind === 'right') s1.theta += 0.4;
    if (kind === 'up') s1.phi -= 0.15; if (kind === 'down') s1.phi += 0.15;
    s1.theta = clamp(s1.theta, ctr.minAzimuthAngle, ctr.maxAzimuthAngle); s1.phi = clamp(s1.phi, ctr.minPolarAngle, ctr.maxPolarAngle);
    tween(reduced ? 0.01 : 0.4, (e) => { const s = new THREE.Spherical(s0.radius, lerp(s0.phi, s1.phi, e), lerp(s0.theta, s1.theta, e)); cam.position.copy(ctr.target).add(new THREE.Vector3().setFromSpherical(s)); cam.lookAt(ctr.target); });
  }
  const typing = (el) => el && el.matches('input, textarea, select');
  const interactive = (el) => el && el !== document.body && el.matches('button, a, input, textarea, select, summary, [tabindex]:not([tabindex="-1"])');
  addEventListener('keydown', (e) => {
    // (#351) walking about, C or Home re-centres the view, like the cottage button
    if ((e.key === 'c' || e.key === 'C' || e.key === 'Home') && mode === 'grove' && roam.on && lessonScene.walking && !(e.target && e.target.closest && e.target.closest('input, textarea'))) { e.preventDefault(); navigate('reset'); return; }
    if (e.key === 'Escape') {
      if (closeWalkerCard()) return;   // the walker card closes first (#333)
      // the keeper's notebook page closes first (at a lesson's end, that carries on back to town)
      if (keepsakes.close()) return;
      const open = !$('lightMenu').hidden || !$('soundMenu').hidden || keepsakes.menuOpen;
      document.dispatchEvent(new CustomEvent('menus:close'));
      if (open) return;
      if (mode === 'descent') opening.finishDescent();
      else if (mode === 'intro') opening.closeIntro();
      else if (mode === 'grove' && !tour.closeTop() && !(roam.on && roam.close())) backToTown();
      else if (mode === 'hut') backToTown();
      return;
    }
    if (mode === 'hut') { if ((e.key === 'Enter' || e.key === ' ') && !interactive(document.activeElement)) { e.preventDefault(); quiz.next(); } return; }
    if (mode !== 'town' && mode !== 'grove') return;
    if (!$('allSources').hidden || keepsakes.open || typing(document.activeElement)) return;
    // Enter or Space moves the dialogue on, unless a button or link has the focus
    if (mode === 'grove' && (e.key === 'Enter' || e.key === ' ') && !interactive(document.activeElement)) { e.preventDefault(); if (roam.on) roam.next(); else tour.next(); return; }
    // walking the boardwalk: hold the up and down arrows to walk, left and right to turn
    // (#355) W, A, S and D work like the arrow keys
    const wk = WASD[e.key] || e.key;
    if (mode === 'grove' && roam.on && lessonScene.walking && WALK_KEYS[wk]) { e.preventDefault(); held.add(wk); walkTip.used(); walkKeys(); return; }
    const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (k) { e.preventDefault(); navigate(k); }
  });
  const WALK_KEYS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 }, held = new Set();
  const WASD = { w: 'ArrowUp', W: 'ArrowUp', s: 'ArrowDown', S: 'ArrowDown', a: 'ArrowLeft', A: 'ArrowLeft', d: 'ArrowRight', D: 'ArrowRight' };
  // (#341) walking off ends a conversation first, as tapping someone else does (talking keeps you turned to them)
  const walkOff = () => { if (roam.talking) roam.close(); };
  function walkKeys() { if (!lessonScene.walkHold) return; if (held.has('ArrowUp') || held.has('ArrowDown')) walkOff(); lessonScene.walkHold((held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0), (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0)); }
  addEventListener('keyup', (e) => { if (held.delete(WASD[e.key] || e.key)) walkKeys(); });
  addEventListener('blur', () => { held.clear(); walkKeys(); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.tr-item')) document.dispatchEvent(new CustomEvent('menus:close')); });

  // tapping what glows in town
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let downAt = null;
  const canvas = renderer.domElement;
  // the keepers' homes in town, and the district each belongs to
  const HOMES = { hut: 'shore', loft: 'harbour', windmill: 'mill' };
  // returns 'enter' for the keeper or the mangroves, a home, a district's keeper, a surprise's name, or null
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, town.camera);
    const hits = ray.intersectObjects([...town.pickables, ...town.surpriseHits], false);
    // the hut sits inside the mangroves' tap area, so it wins when both are under the finger
    // (the windmill's tower wins too, unless the nearest thing under the finger is its sails, so their surprise still
    // works, or the Millwright herself standing in front of it, #308)
    const near = hits[0] && hits[0].object.userData, byWindmill = near && (near.surprise === 'gust' || near.go === 'mill');
    for (const home of Object.keys(HOMES)) { const i = hits.findIndex((x) => x.object.userData.go === home); if (i >= 0 && (home !== 'windmill' || i === 0 || !byWindmill)) return home; }
    const h = hits[0];
    return h ? h.object.userData.go || h.object.userData.surprise || 'enter' : null;
  }
  // the walk buttons: hold to keep walking; a keyboard press takes a few steps.
  // Only one can be held at a time (#236: on a tablet both could be pressed at once), and the click that follows a hold
  // never adds an extra step, so letting go always stops smoothly.
  let walkBy = null, heldUntil = 0;
  // (#354) and two turning signposts either side of them, held to keep turning (the walker turns, the camera follows),
  // so a tablet can turn without a keyboard
  [['walkOn', 1, 0], ['walkBack', -1, 0], ['turnLeft', 0, 1], ['turnRight', 0, -1]].forEach(([id, dir, turn]) => {
    const b = $(id);
    const letGo = (e) => { if (!walkBy || walkBy.id !== e.pointerId || walkBy.b !== b) return; walkBy = null; heldUntil = performance.now(); b.classList.remove('held'); if (lessonScene.walkHold) lessonScene.walkHold(0, 0); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!lessonScene.walking || walkBy) return;
      walkBy = { id: e.pointerId, b }; try { b.setPointerCapture(e.pointerId); } catch (err) { /* no live pointer to hold on to */ }
      walkOff(); b.classList.add('held'); lessonScene.walkHold(dir, turn); walkTip.used();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => b.addEventListener(ev, letGo));
    b.addEventListener('click', (e) => { if (e.detail === 0 && !walkBy && performance.now() - heldUntil > 500 && lessonScene.walking) { walkTip.used(); if (turn) lessonScene.walkTurn(0.45 * turn); else lessonScene.walkStep(dir); } });
  });
  // the page itself never zooms on a tablet (#237): a pinch on the cards or buttons would zoom the whole page with no
  // easy way back. The world keeps its own pinch to zoom, and the tablet's own Zoom setting still works for those who use it.
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  // a long press on a button never opens the tablet's "save image / share" menu (#236)
  document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('button, .hud, .med')) e.preventDefault(); });
  // in a lesson, some things can be dragged (the Harbour's stop 4: the crate, #284). This listens on the stage, before the
  // canvas hears it, so a press on the crate drags it instead of turning the view.
  let lessonDrag = false;
  const rayFrom = (e) => { const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, lessonScene.camera); return ray; };
  host.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas || mode !== 'grove' || roam.on || !lessonScene.lessonDragStart || tweens.length) return;
    if (lessonScene.lessonDragStart(rayFrom(e))) { lessonDrag = true; e.stopPropagation(); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ } canvas.style.cursor = 'grabbing'; }
  }, true);
  canvas.addEventListener('pointermove', (e) => { if (lessonDrag) lessonScene.lessonDragMove(rayFrom(e)); });
  const endLessonDrag = () => { if (!lessonDrag) return false; lessonDrag = false; lessonScene.lessonDragEnd(); canvas.style.cursor = ''; return true; };
  addEventListener('pointercancel', endLessonDrag);
  // walking the boardwalk: drag to look around (the lesson's orbiting view is switched off while walking)
  let lookFrom = null;
  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; lookFrom = e.pointerType === 'touch' && roamWalk() ? null : [e.clientX, e.clientY]; if (mode === 'town') tip.interacted(); });
  addEventListener('pointerup', () => { lookFrom = null; });

  // ---------- (#355) on a touch screen, follow the finger ----------
  // Press and hold on the ground (or start to slide) and your walker walks towards the spot under your finger, at the
  // usual calm pace, steering as the finger slides; lift it and they ease to a stop. A quick tap still does what it did
  // (a person walks you up to them; the ground does nothing, #338). Two fingers dragged together look around.
  const roamWalk = () => mode === 'grove' && roam.on && lessonScene.walking && lessonScene.openWalk && lessonScene.walkSteer;
  const touches = new Map();
  let steerId = null, steerAt = null, steering = false, steerTimer = 0, twoMid = null;
  const midOf = () => { const p = [...touches.values()]; return [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]; };
  function steerStop() { clearTimeout(steerTimer); if (steering && lessonScene.walkSteer) lessonScene.walkSteer(null); steering = false; steerId = null; steerAt = null; }
  function steerBegin() { if (steerId === null || touches.size !== 1 || !roamWalk()) return; steering = true; downAt = null; walkTip.used(); walkOff(); steerTick(); }
  // the spot on the ground under the finger; over the sky or far away, a spot a little way off in that direction
  function steerPoint() {
    const r = canvas.getBoundingClientRect(), cam = lessonScene.camera, [wx, wz] = lessonScene.walkSpot();
    ptr.set(((steerAt[0] - r.left) / r.width) * 2 - 1, -((steerAt[1] - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam);
    const h = lessonScene.walkGround(ray.ray);   // (#359) light enough for every frame on an iPad
    if (h) return h;
    const d = ray.ray.direction, l = Math.hypot(d.x, d.z) || 1;
    return { x: wx + (d.x / l) * 6, z: wz + (d.z / l) * 6 };
  }
  function steerTick() {
    if (!steering) return;
    if (!roamWalk() || roam.talking) { steerStop(); return; }
    lessonScene.walkSteer(steerPoint());
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (!roamWalk()) return;
    if (touches.size === 1) { steerId = e.pointerId; steerAt = [e.clientX, e.clientY]; clearTimeout(steerTimer); steerTimer = setTimeout(steerBegin, 220); }
    else { steerStop(); downAt = null; twoMid = touches.size === 2 ? midOf() : null; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (!roamWalk()) return;
    if (touches.size === 2 && twoMid) {
      const m = midOf(), k = 2.6 / Math.max(400, canvas.clientWidth);
      walkTip.used(); lessonScene.walkLook((m[0] - twoMid[0]) * k, (m[1] - twoMid[1]) * k); twoMid = m; return;
    }
    if (e.pointerId !== steerId) return;
    steerAt = [e.clientX, e.clientY];
    if (!steering && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 10) steerBegin();
  });
  const touchUp = (e) => { if (!touches.delete(e.pointerId)) return; if (touches.size < 2) twoMid = null; if (e.pointerId === steerId) steerStop(); };
  addEventListener('pointerup', touchUp); addEventListener('pointercancel', touchUp);
  addEventListener('blur', () => { touches.clear(); twoMid = null; steerStop(); });
  // in free roam, tapping a character or thing in the scene itself works as well as tapping its glowing marker
  // mark every part of a tappable thing's model with whose it is (the tap areas sit inside or beside the models)
  function ownTaps(sc) {
    if (sc.tapsOwned || !sc.pickables) return; sc.tapsOwned = true;
    sc.pickables().forEach((h) => { const id = h.userData.roam, root = h.parent; if (!id || !root || root.type === 'Scene') return;
      root.traverse((o) => { if (o.isMesh && !o.userData.roam && o.userData.roamOwner === undefined && !o.userData.self) o.userData.roamOwner = id; }); });
  }
  const _tp = new THREE.Vector3();
  function pickRoam(e) {
    if (mode !== 'grove' || !roam.on || !lessonScene.pickables) return null;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, lessonScene.camera);
    // open walking (#332): a tap lands on whatever is nearest under the finger (the ground, a wall, a person)
    if (lessonScene.openWalk && lessonScene.walking) {
      // (#366) only what can be tapped is tested, and only if it's near the finger; whether anything stands in front of it
      // is worked out from the ground and the solid shapes. (Testing every triangle in the scene made a tap hang on an iPad.)
      ownTaps(lessonScene);
      let best = null;
      for (const h of lessonScene.pickables()) {
        let shown = true; for (let q = h; q; q = q.parent) if (!q.visible) { shown = false; break; } if (!shown) continue;
        const root = h.parent && h.parent.type !== 'Scene' ? h.parent : h;
        h.getWorldPosition(_tp); if (ray.ray.distanceToPoint(_tp) > 2.2 * (lessonScene.tapSlack || 0.5) * 2) continue;
        const parts = []; root.traverse((o) => { if (o.isMesh && (o === h || o.userData.roamOwner === h.userData.roam || o.userData.roam === h.userData.roam)) parts.push(o); });
        const hit = ray.intersectObjects(parts, false)[0];
        if (hit && (!best || hit.distance < best.d)) best = { d: hit.distance, id: h.userData.roam, at: hit.point };
      }
      // something hidden on purpose (a float behind a boat, a hen, a crab) is checked exactly, so it can't be tapped through what hides it
      if (best && best.id.includes(':')) { const h = ray.intersectObjects(lessonScene.tapTargets(), false)[0]; return h && best.d - h.distance > (lessonScene.tapSlack || 0.5) ? null : best.id; }
      if (best && lessonScene.walkClear(ray.ray, best.d - (lessonScene.tapSlack || 0.5))) return best.id;
      return null;
    }
    const h = ray.intersectObjects([...lessonScene.pickables(), ...(lessonScene.planks ? [lessonScene.planks] : [])], false)[0];
    if (!h) return null;
    return h.object.userData.roam ? h.object.userData.roam : { walkTo: h.point };
  }
  canvas.addEventListener('pointerup', (e) => {
    if (endLessonDrag()) { downAt = null; return; }
    if (mode === 'grove' && roam.on) {
      const tapped = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 7; downAt = null; lookFrom = null;
      if (!tapped) return;
      const hit = pickRoam(e);
      // where you can walk anywhere, tapping a person (or a loose hen, or a float) walks you up to them first, then you talk (#332, #341)
      const person = typeof hit === 'string' && (!hit.includes(':') || hit.startsWith('hen:') || hit.startsWith('float:') || hit.startsWith('curio:') || hit.startsWith('hive:')) && hit !== 'hen' && lessonScene.approach && lessonScene.walking;
      if (person && roam.talking !== hit) { if (roam.talking) roam.close(); lessonScene.approach(hit, () => { if (roam.on && !roam.talking) roam.tap(hit); }); }
      else if (typeof hit === 'string') roam.tap(hit);
      // (#338) where you can walk anywhere, a tap on the ground no longer walks you there (it moved the walker when you
      // didn't mean it to): you walk with the signpost buttons or the arrow keys, and turn by dragging or with the buttons
      else if (hit && lessonScene.walking && !roam.talking && !lessonScene.openWalk) lessonScene.walkTo(hit.walkTo);
      return;
    }
    // in a lesson, some stops let you tap people in the scene (the Harbour's stop 4: hand the crate along, #278)
    if (mode === 'grove' && lessonScene.lessonPickables && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 7) {
      const hits = lessonScene.lessonPickables();
      if (hits.length) {
        const r = canvas.getBoundingClientRect();
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ptr, lessonScene.camera);
        const h = ray.intersectObjects(hits, false)[0];
        if (h) { downAt = null; lessonScene.lessonTap(h.object.userData.lessonTap); return; }
      }
    }
    const tap = mode === 'town' && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 7; downAt = null;
    if (!tap) return;
    const what = pick(e);
    if (what === 'enter') enterGrove();
    else if (what !== 'shore' && lessons[what]) { if (place === what) enterLesson(what); else goTo(what); }
    else if (HOMES[what]) enterQuiz(HOMES[what]);
    else if (what && town.surprise(what) && districts.surprises) announce(districts.surprises[what]);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (lookFrom && mode === 'grove' && roam.on && lessonScene.walking) {
      const k = 2.6 / Math.max(400, canvas.clientWidth);
      if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 7) walkTip.used();
      lessonScene.walkLook((e.clientX - lookFrom[0]) * k, (e.clientY - lookFrom[1]) * k); lookFrom = [e.clientX, e.clientY]; return;
    }
    if (e.pointerType !== 'mouse') return;
    if (lessonDrag) return;
    if (mode === 'grove' && roam.on) {
      if (lessonScene.openWalk && lessonScene.walking) { const now = performance.now(); if (now - handAt < 90) return; handAt = now; canvas.style.cursor = typeof pickRoam(e) === 'string' ? 'pointer' : 'grab'; return; }   // (#348)
      canvas.style.cursor = 'grab'; return;
    }
    if (mode === 'grove' && lessonScene.lessonGrabbable && lessonScene.lessonGrabbable(rayFrom(e))) { canvas.style.cursor = 'pointer'; return; }
    canvas.style.cursor = mode === 'town' && pick(e) ? 'pointer' : 'grab';
  });
  town.controls.addEventListener('start', () => tip.interacted());

  // ---------- (#348) tiny gold sparkles round whoever you can tap, once you're close and facing them ----------
  // The owner asked how visitors would know they can tap people and animals. There are still no labels or markers from
  // afar (#226): only when your walker is close (about 3 m, more in the bigger grove) and they are in front of you do a
  // few small gold motes drift slowly round them, fading in, and fading as you walk off. People and animals; never the
  // crabs, the fisher's floats or the loose hens (finding them is the game, #351). Not while you're talking. Free roam
  // only: never in town, in a lesson or in a quiz room. (She turned down a soft glow, "it looks just like a mist", and
  // chose these over a glowing outline.)
  const signs = new Map(), _gp = new THREE.Vector3(), _gd = new THREE.Vector3(), _gf = new THREE.Vector3(), _gs = new THREE.Vector3();
  function signable(id, sc) {
    const kind = id.split(':')[0];
    return kind !== 'crab' && kind !== 'float' && kind !== 'hen' && kind !== 'curio';   // (#351) never anything you're looking for in an errand (#455: nor a curio)
  }
  const MOTES = 7;
  function updateSigns(dt, t) {
    const sc = lessonScene, seen = new Set();
    if (mode === 'grove' && roam.on && sc.walking && sc.openWalk && !roam.talking) {
      const near = sc.glowNear || 3, [wx, wz] = sc.walkSpot(); sc.camera.getWorldDirection(_gf);
      sc.pickables().forEach((o) => {   // (#360: only the tap areas, not every thing in the scene)
        const id = o.userData.roam; if (typeof id !== 'string' || !signable(id, sc)) return;
        for (let q = o; q; q = q.parent) if (!q.visible) return;
        o.getWorldPosition(_gp); const from = sc.signFrom && sc.signFrom(id);   // (#350) someone out of reach is seen from a spot of the place's choosing
        if (from ? Math.hypot(from.x - wx, from.z - wz) > from.r : Math.hypot(_gp.x - wx, _gp.z - wz) > near) return;
        _gd.copy(_gp).sub(sc.camera.position).normalize(); if (_gd.dot(_gf) < 0.75) return;   // in front of you (within about 40 degrees)
        seen.add(o);
        if (!signs.has(o)) { const m = points(MOTES, 0xf2bd52, 0.07, {}); m.p.material.opacity = 0; signs.set(o, { a: 0, m, seed: Array.from({ length: MOTES }, (_, k) => [k / MOTES * 6.283 + Math.random() * 0.5, Math.random(), Math.random() * 6.283]) }); }
      });
    }
    signs.forEach((g, o) => {
      const on = seen.has(o); g.a += ((on ? 1 : 0) - g.a) * Math.min(1, dt * (on ? 1.6 : 2.6));   // fades in over about a second
      if (g.m.p.parent !== sc.scene) sc.scene.add(g.m.p);
      g.m.p.visible = g.a > 0.01; if (!g.m.p.visible) return;
      o.getWorldPosition(_gp); o.getWorldScale(_gs); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const R = o.geometry.boundingSphere.radius * _gs.x, drift = reduced ? 0 : 1;   // with reduced motion they stay still
      g.seed.forEach(([a0, h, ph], i) => { const a = a0 + t * 0.35 * drift, r = R * (0.85 + 0.12 * Math.sin(t * 0.9 * drift + ph));
        g.m.arr[i * 3] = _gp.x + Math.cos(a) * r; g.m.arr[i * 3 + 1] = _gp.y + (h - 0.4) * R * 1.6 + Math.sin(t * 0.7 * drift + ph) * 0.06 * R; g.m.arr[i * 3 + 2] = _gp.z + Math.sin(a) * r; });
      g.m.geo.attributes.position.needsUpdate = true; g.m.p.material.size = Math.max(0.07, R * 0.22) * Math.max(1, sc.camera.position.distanceTo(_gp) / 4.5);   /* (#350) a little bigger further off, so the harbour officer's read from the quay */   // warm gold, drawn solid so it reads by day too
      g.m.p.material.opacity = g.a * (reduced ? 0.9 : 0.7 + 0.25 * Math.sin(t * 2.2));
    });
  }
  // on a desktop, the pointer turns into a hand over anything you can tap (checked a few times a second, not on every move)
  let handAt = 0;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false); post.resize(w, h);
    reframe(); opening.reapplyOffset(); INSIDE.forEach((sc) => sc.frameView(true));
  }
  addEventListener('resize', resize);
  // keep the grove's action above the dialogue box, and the notebook just above it
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--dlg-h', $('dialogue').offsetHeight + 'px');
  }).observe($('dialogue'));
  // the world is reframed when a new stop starts or answers appear, never because a line of text is longer

  // (#314) once a lesson is finished, its keeper's home glows softly in town, and the hint bar's "Visit the hut" (net
  // loft, windmill) glows too, until its quiz has been opened once, so nobody misses it
  homeGlows = Object.keys(SCENES).filter((id) => SCENES[id].home).map((id) => {
    const at = id === 'shore' ? town.hutCentre.clone() : town.placeCentre(id, 'home'); if (!at) return null;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc35c, transparent: true, opacity: 0, depthWrite: false }));   // a warm glow that shows by day too
    s.position.copy(at).add(new THREE.Vector3(0, 0.5, 0)); s.scale.setScalar(3.4); s.visible = false; town.scene.add(s);
    return { id, s };
  }).filter(Boolean);
  function refreshInvites() {
    const wantsVisit = (id) => (id === 'shore' || isOpenId(id)) && progress.isFinished(id) && !progress.quizSeen(id);
    $('visitHut').classList.toggle('invite', wantsVisit(place));
    homeGlows.forEach((g) => { g.on = wantsVisit(g.id); });
  }
  refreshInvites();

  // ---------- the main loop ----------
  let last = performance.now(), elapsed = 0, first = true;
  // (#360) on a device that can't keep up inside a place, the picture is drawn a little less sharply until it's smooth
  // (1.5 dots per screen point, then 1.25, then 1). Never in town. If it doesn't help, or it's smooth, nothing changes; a
  // place keeps what it settled on for the visit.
  const SHARP = [1.5, 1.25, 1].map((p) => Math.min(devicePixelRatio, p)).filter((p, i, a) => a.indexOf(p) === i);
  const sharp = { now: 0, gaps: [], kept: new Map(), was: 0 };
  function setSharp(i) { if (i === sharp.now) return; sharp.now = i; renderer.setPixelRatio(Math.min(devicePixelRatio, SHARP[i] + (i ? 0.25 : 0.5))); post.setSharpness(SHARP[i]); }
  function sharpTick(gap) {
    if (mode === 'transition') { sharp.gaps.length = 0; return; }
    if (mode !== 'grove') { if (mode === 'town' || mode === 'hut') setSharp(0); sharp.gaps.length = 0; return; }
    // (#366: a lesson, looked at closely, never goes below the first step)
    const top = roam.on ? SHARP.length - 1 : Math.min(1, SHARP.length - 1);
    const k = sharp.kept.get(lessonScene) || { i: 0, done: false, was: 0 }; sharp.kept.set(lessonScene, k); setSharp(Math.min(k.i, top));
    if (k.done || gap > 250) return;   // (a pause, such as switching tabs, isn't slowness)
    sharp.gaps.push(gap); if (sharp.gaps.length < 110) return;
    const g = sharp.gaps.slice(20).sort((a, b) => a - b), mid = g[g.length >> 1]; sharp.gaps.length = 0;
    if (k.was && mid > k.was * 0.93) { k.i--; k.done = true; k.was = 0; return; }   // no smoother: put it back, and leave it
    if (mid < 19.5) return;                                        // smooth enough: keep watching
    if (k.i >= top) { if (roam.on) k.done = true; return; }
    k.was = mid; k.i++;
  }
  function tick(now, once) {
    const rawGap = now - last, dt = Math.max(0, Math.min(rawGap / 1000, 0.05)); last = now; elapsed += dt;   // never negative: the first frame's time can come in just before the start
    const t = elapsed * (reduced ? 0.35 : 1);
    runTweens(now); sharpTick(rawGap);
    const inGrove = mode === 'grove';
    const inHut = mode === 'hut';
    const W = inGrove ? lessonScene : inHut ? quizScene : town;
    W.update(t, dt);
    updateSigns(dt, elapsed);   // (#348)
    steerTick();   // (#355)
    walkTip.tick(dt, !!(mode === 'grove' && roam.on && lessonScene.walking && !roam.talking));   // (#357)
    { const walking = mode === 'grove' && roam.on && lessonScene.walking, rb = $('np-reset'), want = walking ? 'Re-centre the view (C)' : 'Reset the view';   // (#351) its name while walking about
      if (rb.getAttribute('aria-label') !== want) { rb.setAttribute('aria-label', want); rb.title = walking ? 'Re-centre the view (C)' : 'Start again'; } }
    if (lessonScene.setCarry) lessonScene.setCarry(mode === 'grove' && ((progress.errands || {})['deliver-flour'] || {}).state === 'on');   // the flour sack (#351)
    homeGlows.forEach((g, i) => { g.s.visible = !!g.on && mode === 'town'; if (g.s.visible) g.s.material.opacity = 0.5 + 0.2 * Math.sin(t * 2.2 + i); });
    if (mode === 'descent') opening.update(first ? 0 : dt);
    opening.sway();
    if (W.controls.enabled) W.controls.update();
    // indoors the glow is gentler, so lanterns close to the camera never hide the keeper's face
    post.bloom.strength = light.look.bloom * (inHut ? 0.5 : 1);
    post.render(W.scene, W.camera, dt);
    const w = host.clientWidth, h = host.clientHeight;
    // town labels stay below the plaque, so it never hides a keeper's name
    placeTags(town.tags, town.camera, (tg) => mode === 'town' && !tg.hidden && (!tg.place || tg.place === place), w, h, $('plaque').getBoundingClientRect().bottom + 6);
    // inside a lesson, labels keep clear of the column of navigation buttons on the right
    // (and of the low row, when it sits at the top right during a lesson: only labels that would touch it step aside,
    // rather than every label staying below it, which on an iPad pushed them all away from what they point at, #358)
    const navCol = $('navCol').getBoundingClientRect(), navR = $('navRow').getBoundingClientRect(), navUp = navR.height && navR.top < h / 2;
    const avoid = navCol.width ? [navCol] : []; if (navUp && w > 640) avoid.push(navR);
    placeTags(grove.tags, grove.camera, (tg) => inGrove && lessonScene === grove && tg.on && !tweens.length, w, h, inGrove ? $('groveTop').getBoundingClientRect().bottom + 8 : 8, avoid);
    // free roam's glowing markers, over whoever and whatever can be tapped
    placeTags(roam.tags, lessonScene.camera, () => inGrove && roam.on && !tweens.length, w, h, inGrove ? $('groveTop').getBoundingClientRect().bottom + 8 : 8, avoid);
    // the quay's labels also stay below the navigation buttons when phones put them at the top (they fill most of the width there)
    { const navTop = navUp && w <= 640 ? navR.bottom : 0;
      placeTags(quay.tags, quay.camera, (tg) => inGrove && lessonScene === quay && tg.on && !tweens.length, w, h, inGrove ? Math.max($('groveTop').getBoundingClientRect().bottom, navTop) + 8 : 8, avoid);
      placeTags(hill.tags, hill.camera, (tg) => inGrove && lessonScene === hill && tg.on && !tweens.length, w, h, inGrove ? Math.max($('groveTop').getBoundingClientRect().bottom, navTop) + 8 : 8, avoid);
      if (green) placeTags(green.tags, green.camera, (tg) => inGrove && lessonScene === green && tg.on && !tweens.length, w, h, inGrove ? Math.max($('groveTop').getBoundingClientRect().bottom, navTop) + 8 : 8, avoid); }
    nav.setHeading(inGrove && lessonScene.walking ? lessonScene.heading : W.controls.getAzimuthalAngle());
    sound.setMood(light.key, (inGrove && lessonScene === grove) || inHut ? 'grove' : inGrove && lessonScene === hill ? 'hill' : 'town');
    if (first) { first = false; window.loading?.(100); $('loader').classList.add('gone'); }
    if (!once) requestAnimationFrame(tick);
  }
  // for checking only (?frames in the address): draw frames by hand, when the page is in a background tab that draws none
  if (new URLSearchParams(location.search).has('frames')) window.__frames = (n = 1, ms = 50) => { for (let i = 0; i < n; i++) tick(last + ms, true); };

  await breath(97);
  light.start(); sound.start();
  // a direct link to the mangroves (#mangroves) skips the opening
  // shortcuts into a district's lesson or home work once that district is open
  const SHORTCUTS = { '#mangroves': ['shore', enterGrove], '#hut': ['shore', () => enterQuiz('shore', true)], '#quay': ['harbour', () => enterLesson('harbour')], '#loft': ['harbour', () => enterQuiz('harbour', true)], '#hill': ['mill', () => enterLesson('mill')], '#windmill': ['mill', () => enterQuiz('mill', true)], '#commons': ['commons', () => enterLesson('commons')] };
  const sc = SHORTCUTS[location.hash];
  if (sc && (sc[0] === 'shore' || isOpenId(sc[0]))) {
    setMode('town'); resize(); town.controls.update(); opening.finishDescent();
    $('intro').hidden = true; setMode('town'); town.controls.enabled = true; reframe();
    setTimeout(sc[1], 300);
  } else {
    setMode('descent'); resize(); town.controls.update();
    opening.startDescent();
  }
  await breath(99);
  last = performance.now();
  requestAnimationFrame(tick);
}
