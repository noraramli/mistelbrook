// On-screen helpers: the navigation pad and compass, the floating world labels
// (kept from overlapping), and the first-visit "Look around" tip.
import * as THREE from 'three';
import { $, store, typeText, stopType } from './helpers.js';

// ---------- floating labels ----------
export function mkTag(text, cls) {
  const el = document.createElement('div'); el.className = 'tag ' + (cls || ''); el.textContent = text;
  el.style.opacity = 0; el.setAttribute('aria-hidden', 'true'); $('tags').appendChild(el); return el;
}
const v3 = new THREE.Vector3();
// tags: [{el, pos, follow?, off?, prio?, anchor?}], placed for one camera.
// anchor: 'above' (default, centred above the point), 'call' (above, on a little stick),
// 'left' (to the left of the point) or 'right' (to the right of it).
// Overlapping labels are nudged upwards, so the more important one stays put,
// and every label is kept inside the screen.
const ANCHOR = {
  above: (x, y, w, h) => ({ l: x - w / 2, t: y - h }),
  call: (x, y, w, h) => ({ l: x - w / 2, t: y - h - 18 }),
  left: (x, y, w, h) => ({ l: x - w, t: y - h / 2 }),
  right: (x, y, w, h) => ({ l: x + 8, t: y - h / 2 })
};
// avoid: screen boxes (like the navigation buttons) that labels step left of or just below, so nothing hides under them.
export function placeTags(tags, cam, visible, w, h, minTop = 8, avoid = []) {
  const shown = [];
  tags.forEach((t) => {
    if (!visible(t)) { t.el.style.opacity = 0; if (t.click || t.tap) t.el.style.pointerEvents = 'none'; return; }
    if (t.follow) t.follow.localToWorld(t.pos.copy(t.off));
    v3.copy(t.pos).project(cam);
    if (v3.z > 1 || v3.z < -1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { t.el.style.opacity = 0; if (t.click || t.tap) t.el.style.pointerEvents = 'none'; return; }
    // inside a lesson, a label whose point is off the side of the screen stays hidden rather than pointing at nothing (#358)
    if (avoid.length && Math.abs(v3.x) > 1) { t.el.style.opacity = 0; return; }
    // (#380) a label whose point is hidden behind the buttons points at its other spot, if it has one, or hides: moved
    // aside, it used to point at nothing ("The hut" over empty sky at the Shore's stop 6 on a sideways iPad)
    const under = (px, py) => avoid.some((r) => px > r.left - 4 && px < r.right + 4 && py > r.top - 4 && py < r.bottom + 4);
    let px = (v3.x + 1) / 2 * w, py = (1 - v3.y) / 2 * h;
    if (under(px, py)) {
      if (t.alt) { v3.copy(t.alt).project(cam); px = (v3.x + 1) / 2 * w; py = (1 - v3.y) / 2 * h; }
      if (!t.alt || under(px, py) || Math.abs(v3.x) > 1) { t.el.style.opacity = 0; if (t.click || t.tap) t.el.style.pointerEvents = 'none'; return; }
    }
    shown.push({ t, x: px, y: py, x0: px, y0: py, bw: t.el.offsetWidth, bh: t.el.offsetHeight, a: ANCHOR[t.anchor || 'above'] });
  });
  shown.sort((a, b) => (b.t.prio || 0) - (a.t.prio || 0));
  const placed = [];
  shown.forEach((s) => {
    const box = () => { const o = s.a(s.x, s.y, s.bw, s.bh); return { l: o.l, r: o.l + s.bw, t: o.t, b: o.t + s.bh }; };
    // keep labels inside the screen
    let b = box();
    if (b.l < 8) s.x += 8 - b.l; else if (b.r > w - 8) s.x -= b.r - (w - 8);
    if (!s.t.anchor || s.t.anchor === 'above' || s.t.anchor === 'call') {
      for (let guard = 0; guard < 6; guard++) {
        const me = box(), hit = placed.find((p) => me.l < p.r + 4 && me.r > p.l - 4 && me.t < p.b + 4 && me.b > p.t - 4);
        if (!hit) break; s.y -= me.b - hit.t + 6;
      }
    }
    b = box(); const pushed = b.t < minTop; if (pushed) s.y += minTop - b.t;
    // a label beside its point (left or right) that the top cards pushed down, and that lands on another one,
    // steps down below it, so the two never sit on top of each other (labels left where they belong, like the
    // grove's depth ruler, are never moved)
    if (pushed && (s.t.anchor === 'left' || s.t.anchor === 'right')) {
      for (let guard = 0; guard < 6; guard++) {
        const me = box(), hit = placed.find((p) => me.l < p.r + 4 && me.r > p.l - 4 && me.t < p.b + 4 && me.b > p.t - 4);
        if (!hit) break; s.y += hit.b - me.t + 6;
      }
    }
    // a label above its point that went up to make room, was pushed back down by the top cards and landed on another
    // one steps sideways instead, to whichever side has room (#328: "Warming gas" sat on "Smoke" on an upright iPad)
    if (pushed && (!s.t.anchor || s.t.anchor === 'above' || s.t.anchor === 'call')) {
      for (let guard = 0; guard < 4; guard++) {
        const me = box(), hit = placed.find((p) => me.l < p.r + 4 && me.r > p.l - 4 && me.t < p.b + 4 && me.b > p.t - 4);
        if (!hit) break;
        const right = hit.r + 6 - me.l, left = me.r - (hit.l - 6);
        if (me.r + right <= w - 8 && (right <= left || me.l - left < 8)) s.x += right; else s.x -= left;
      }
    }
    // a step-in label crowded far from what it points at (on small screens with several districts open) stays
    // hidden rather than floating somewhere misleading; the same button is always in the hint bar
    if (s.t.click && Math.abs(s.y - s.y0) > s.bh * 1.6) { s.t.el.style.opacity = 0; s.t.el.style.pointerEvents = 'none'; return; }
    b = box(); avoid.forEach((r) => { if (b.l < r.right + 6 && b.r > r.left - 6 && b.t < r.bottom + 6 && b.b > r.top - 6) {
      // step left of it, or just below it when that's the shorter way (#358)
      const left = b.r - (r.left - 8), down = r.bottom + 7 - b.t;
      if (down < left && down < 60) s.y += down; else s.x -= left;
      b = box(); } });
    // (#380) a label on a stick that had to step aside keeps its stick leading to its own point, slanting if need be;
    // one that would have to go far from it (what it names is at the screen's edge, by the buttons) hides instead
    if (s.t.anchor === 'call' && Math.abs(s.x0 - s.x) > 60) { s.t.el.style.opacity = 0; if (s.t.click || s.t.tap) s.t.el.style.pointerEvents = 'none'; return; }
    placed.push(box());
    s.t.el.style.left = s.x.toFixed(1) + 'px'; s.t.el.style.top = s.y.toFixed(1) + 'px'; s.t.el.style.opacity = 1;
    if (s.t.anchor === 'call') {
      const dx = s.x0 - s.x, dy = s.y0 - s.y + 18, moved = Math.abs(dx) > 0.5 || Math.abs(dy - 18) > 0.5;
      s.t.el.style.setProperty('--stick', moved ? Math.max(6, Math.hypot(dx, dy)).toFixed(1) + 'px' : '');
      s.t.el.style.setProperty('--tilt', moved ? Math.atan2(-dx, dy).toFixed(4) + 'rad' : '');
    }
    if (s.t.click || s.t.tap) s.t.el.style.pointerEvents = 'auto';
  });
}

// ---------- navigation pad ----------
export function createNav(onNav) {
  ['left', 'right', 'up', 'down', 'in', 'out', 'reset'].forEach((k) => $('np-' + k).addEventListener('click', () => onNav(k)));
  const rose = $('compass');
  return { setHeading(rad) { const s = rose.querySelector('svg'); if (s) s.style.transform = `rotate(${(rad * 180 / Math.PI).toFixed(1)}deg)`; } };
}

// ---------- first-visit tip ----------
const TIP_KEY = 'mistelbrook-tip-seen';
export function createTip() {
  const el = $('coach'); let timer = null;
  const seen = () => store.get(TIP_KEY) === '1';
  function hide() { el.classList.add('fading'); setTimeout(() => { el.hidden = true; }, 600); }
  $('coachX').addEventListener('click', () => { store.set(TIP_KEY, '1'); hide(); });
  return {
    show() { if (seen()) return; el.hidden = false; el.classList.remove('fading'); },
    // after the first look around, the tip fades and is not shown again
    interacted() { if (el.hidden || timer || seen()) return; store.set(TIP_KEY, '1'); timer = setTimeout(hide, 2500); },
    hideNow() { el.hidden = true; }
  };
}

// ---------- the walking tip (#357) ----------
// Shown once, the first time someone walks about in any place, worded for how they're playing (touch, or mouse and keys).
// It goes a few seconds after they first walk or look round; those seconds only pass while it can be seen.
export function createWalkTip({ words, announce }) {
  const KEY = 'mistelbrook-walk-tip', el = $('walkTip');
  let touch = matchMedia('(pointer: coarse)').matches, waited = 0, left = null, done = store.get(KEY) === '1';
  const text = () => (touch ? words.touch : words.mouse);
  const write = () => { $('walkTipTitle').textContent = words.title; $('walkTipText').textContent = text(); announce(`${words.title}: ${text()}`); };
  function end() { if (done) return; done = true; store.set(KEY, '1'); if (el.hidden) return; el.classList.add('fading'); setTimeout(() => { el.hidden = true; }, 600); }
  $('walkTipX').addEventListener('click', end);
  addEventListener('pointerdown', (e) => {
    const was = touch; touch = e.pointerType === 'touch';
    if (touch !== was && !done && !el.hidden) write();
  }, true);
  return {
    /** the visitor walked or looked round of their own accord */
    used() { if (!done && !el.hidden && left === null) { left = 5; store.set(KEY, '1'); } },
    /** every frame; free: walking about, and not talking to anyone */
    tick(dt, free) {
      if (done || !free) return;
      if (el.hidden) { waited += dt; if (waited > 1.2) { el.hidden = false; write(); } return; }
      if (left !== null) { left -= dt; if (left <= 0) end(); }
    }
  };
}

// ---------- the guided tour: dialogue box, stops, notebook and all sources ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

// lesson: the lesson file; scene: the step-inside scene (flyTo, setShow, setControls, frameView);
// districts: the district list; onFinish(lesson): called when the last line is done; onExit: back to town.
// One tour serves every district: use(lesson, scene) switches to a lesson before start().
export function createTour({ lesson, scene, districts, reducedMotion, announce, onFinish, onExit, onEnd = null, speakerOf = null }) {
  let S, stops;
  let stop = 0, lineI = 0, typing = null, finishLine = null, farewellOn = false;
  const seen = new Set();
  const nav = $('stops'), lineEl = $('line'), notebook = $('notebook'), sheet = $('allSources');

  function use(l, sc) {
    lesson = l; scene = sc;
    const words = lesson.grove || lesson.scene;
    S = Object.fromEntries(lesson.sources.map((s) => [s.id, s])); stops = lesson.stops;
    $('groveEyebrow').textContent = words.eyebrow;
    $('groveTitle').querySelector('h2').textContent = words.title;
    $('keeperTitle').textContent = lesson.keeper.title;
    $('allSourcesEyebrow').textContent = lesson.name;
    nav.innerHTML = '';
    stops.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.title = s.name;
      b.setAttribute('aria-label', `Stop ${i + 1}: ${s.name}`); b.addEventListener('click', () => goStop(i)); nav.appendChild(b);
    });
    $('allSourcesList').innerHTML = lesson.sources.map((s) => sourceItem(s.id)).join('');
  }

  // a lesson only finishes once every stop has been visited (stops open in order, so this is only a safety net)
  const unseen = () => stops.findIndex((_, i) => !seen.has(i));
  const atEnd = () => stop === stops.length - 1 && lineI === stops[stop].lines.length - 1;
  const isLast = () => atEnd() && unseen() < 0;
  function showLine() {
    const s = stops[stop], L = s.lines[lineI];
    $('stopName').textContent = `Stop ${stop + 1} of ${stops.length} · ${s.name}`;
    stopType(typing); typing = null;
    finishLine = () => { stopType(typing); typing = null; lineEl.textContent = L.text; };
    if (reducedMotion) finishLine();
    else typing = typeText(lineEl, L.text, () => { typing = null; });
    // (#388) others can speak in a lesson in their own voice, with their own portrait (a line's "who")
    const sp = speakerOf ? speakerOf(L.who) : null, who = (sp && sp.title) || lesson.keeper.title;
    if (sp) { $('keeperTitle').textContent = who; if (sp.src) $('dlgPortrait').src = sp.src; }
    // screen readers hear the whole line once, not the typing
    announce(`${who}: ${L.text}`);
    // a line can change the scene as it's spoken (#252: the last line plants the forest back)
    if (scene.onLine) scene.onLine(L);
    $('next').textContent = isLast() ? (onEnd ? districts.labels.book.finish : 'Back to town') : lineI === s.lines.length - 1 ? 'Next stop' : 'Next';
    $('prev').hidden = stop === 0 && lineI === 0;
  }
  function goStop(i, line = 0) {
    farewellOn = false; $('next').hidden = false;
    stop = Math.max(0, Math.min(i, stops.length - 1)); lineI = line; seen.add(stop);
    const s = stops[stop];
    // stops open in order, like turning a storybook's pages: a stop not reached yet shows faintly and can't be chosen
    [...nav.children].forEach((b, j) => {
      if (j === stop) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('seen', seen.has(j)); b.disabled = !seen.has(j);
      b.setAttribute('aria-label', `Stop ${j + 1}: ${stops[j].name}${seen.has(j) ? '' : ' (not reached yet)'}`);
    });
    clearChoices();
    scene.setControls(s.controls || []);
    scene.setShow(s.show);
    showLine();
    if (!notebook.hidden) renderNotes();
    requestAnimationFrame(() => { scene.frameView(); scene.flyTo(s); });
  }
  function next() {
    if (farewellOn) return;     // the keeper's last question waits for one of its buttons (#315)
    if (typing) { finishLine(); return; }
    // (#450) a place can hold the line while its job's conversation is still going: Next carries the conversation on
    if (scene.onNext && scene.onNext()) return;
    const s = stops[stop];
    if (lineI < s.lines.length - 1) { lineI++; showLine(); }
    else if (stop < stops.length - 1) goStop(stop + 1);
    else if (unseen() >= 0) goStop(unseen());
    // the last line: the lesson is finished, and its keeper's notebook page opens (stage 6) before going back to town
    else { onFinish(lesson); if (onEnd) onEnd(lesson); else onExit(); }
  }
  function prev() {
    if (scene.onBack && scene.onBack()) return;     // (#450) Back steps back through a job's conversation first
    if (lineI > 0) { lineI--; showLine(); }
    else if (stop > 0) goStop(stop - 1, stops[stop - 1].lines.length - 1);
  }
  // while looking around (free roam), the same buttons belong to the roam instead
  const roaming = () => document.body.dataset.roam === 'on';
  $('next').addEventListener('click', () => { if (!roaming()) next(); });
  $('prev').addEventListener('click', () => { if (!roaming()) prev(); });

  // the notebook page: only this stop's notes, caveats and sources
  function sourceItem(id) { const s = S[id]; return `<li value="${id}">${md(s.citation)} ${s.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</li>`; }
  function renderNotes() {
    const s = stops[stop], n = s.notes;
    const cav = lesson.caveats.filter((c) => c.stops.includes(s.id));
    // every source this stop uses: its notes, its caveats and its spoken lines (#245: a line's new source was missing)
    const used = [...new Set([...(n.takeaway.src || []), ...n.more.flatMap((m) => m.src || []), ...cav.flatMap((c) => c.src || []), ...s.lines.flatMap((l) => l.src || [])])].sort((a, b) => a - b);
    const last = stop === stops.length - 1;
    const name = (id) => { const d = districts.districts.find((x) => x.id === id); return d ? d.name : id; };
    $('notebookIn').innerHTML = `
      <p class="eyebrow">${esc((lesson.grove || lesson.scene).notesEyebrow)} · Stop ${stop + 1} · ${esc(n.title)}</p>
      <h2 class="take" id="nbTake" tabindex="-1">${esc(n.takeaway.text)}</h2>
      <button class="more-toggle" id="nbMoreBtn" type="button" aria-expanded="false" aria-controls="nbMore">Tell me more</button>
      <div id="nbMore" hidden>${n.more.map((m) => `<p>${esc(m.text)}</p>`).join('')}</div>
      ${cav.length ? `<section class="tidy"><h3>The real world is less tidy</h3><ul>${cav.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul></section>` : ''}
      ${used.length ? `<section class="srcs"><h3>Sources</h3><ol>${used.map(sourceItem).join('')}</ol></section>` : ''}
      ${last ? `<section class="paths"><h3>Paths from here</h3>${lesson.paths.map((p) => `<p><b>${esc(name(p.to))}</b>: ${esc(p.text)}</p>`).join('')}</section><button class="linkish" id="nbAll" type="button">All sources</button>` : ''}`;
    $('nbMoreBtn').addEventListener('click', (e) => { const open = e.currentTarget.getAttribute('aria-expanded') !== 'true'; e.currentTarget.setAttribute('aria-expanded', String(open)); $('nbMore').hidden = !open; e.currentTarget.classList.toggle('open', open); });
    if (last) $('nbAll').addEventListener('click', openSources);
  }
  function openNotes() {
    renderNotes(); notebook.hidden = false;
    requestAnimationFrame(() => { notebook.classList.add('open'); $('nbTake').focus({ preventScroll: true }); });
    $('openNotes').setAttribute('aria-expanded', 'true');
  }
  function closeNotes() { notebook.classList.remove('open'); notebook.hidden = true; $('openNotes').setAttribute('aria-expanded', 'false'); $('openNotes').focus({ preventScroll: true }); }
  $('openNotes').addEventListener('click', () => (notebook.hidden ? openNotes() : closeNotes()));
  $('nbClose').addEventListener('click', closeNotes);

  // one page listing every source (filled in by use())
  function openSources() { sheet.hidden = false; $('closeSources').focus({ preventScroll: true }); }
  function closeSources() { sheet.hidden = true; const b = $('nbAll'); (b || $('openNotes')).focus({ preventScroll: true }); }
  $('closeSources').addEventListener('click', closeSources);
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSources(); });

  // Choice buttons in the dialogue box, for the keeper's requests and the villagers' errands (built in later stages).
  // choices(options, onPick): options are [{ text, ... }]; onPick(option, button) decides what happens.
  // Nothing is ever locked or scored: mark() styles a button, and clearChoices() takes them away.
  const choiceBox = $('dlgChoices');
  function choices(options, onPick) {
    choiceBox.innerHTML = '';
    options.forEach((o) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'answer';
      b.innerHTML = '<span class="mark" aria-hidden="true"></span><span class="txt"></span>'; b.querySelector('.txt').textContent = o.text;
      if (o.glow) b.classList.add('invite');
      b.addEventListener('click', () => onPick(o, b));
      choiceBox.appendChild(b);
    });
    choiceBox.hidden = false;
    requestAnimationFrame(() => choiceBox.firstElementChild && choiceBox.firstElementChild.focus({ preventScroll: true }));
  }
  // mark(button, 'right' | 'wrong'): a right answer glows with a tick; a wrong one gets a soft dashed edge and can be tried again
  function mark(b, how) {
    b.classList.toggle('right', how === 'right'); b.classList.toggle('wrong', how === 'wrong');
    b.querySelector('.mark').textContent = how === 'right' ? '✓' : '';
    if (how === 'right') [...choiceBox.children].forEach((x) => { x.disabled = true; });
  }
  function clearChoices() { choiceBox.hidden = true; choiceBox.innerHTML = ''; }

  use(lesson, scene);
  return {
    use,
    choices, mark, clearChoices,
    get lesson() { return lesson; },
    // allOpen: the visitor has finished this lesson before, so every stop is open to revisit
    start(allOpen = false) { seen.clear(); if (allOpen) stops.forEach((_, i) => seen.add(i)); goStop(0); },
    next, prev,
    // (#366) the cottage button: only the view goes back; the keeper, the job and everyone in it carry on undisturbed
    replayStop() { scene.flyTo(stops[stop], true); },
    // Escape closes the top-most thing first; returns false when nothing was open
    closeTop() { if (!sheet.hidden) { closeSources(); return true; } if (!notebook.hidden) { closeNotes(); return true; } return false; },
    hideAll() { clearChoices(); sheet.hidden = true; notebook.classList.remove('open'); notebook.hidden = true; stopType(typing); typing = null; $('next').hidden = false; farewellOn = false; },
    // after the last line and the notebook page (#315): the keeper says one more thing, with choice buttons instead of
    // Back and Next (the lesson's own buttons are put away)
    farewell(text, options, onPick) {
      stopType(typing); typing = null; farewellOn = true;
      scene.setControls([]); if (!notebook.hidden) { notebook.classList.remove('open'); notebook.hidden = true; }
      $('next').hidden = true; $('prev').hidden = true;
      if (reducedMotion) lineEl.textContent = text;
      else typing = typeText(lineEl, text, () => { typing = null; });
      announce(`${lesson.keeper.title}: ${text}`);
      choices(options, onPick);
    }
  };
}

// ---------- the quiz in the keeper's hut ----------
// Five friendly questions from the lesson. A kind reply either way, a gentle count at the end.
export function createQuiz({ lesson, reducedMotion, announce, onExit, onLayout = () => {} }) {
  let Q, who, n;
  const lineEl = $('quizLine'), answers = $('quizAnswers'), nextBtn = $('quizNext'), altBtn = $('quizAlt'), step = $('quizStep'), dots = $('quizDots');
  // one quiz serves every district: use(lesson) switches to a lesson's questions before start()
  function use(l, layout) {
    lesson = l; if (layout) onLayout = layout;
    Q = lesson.quiz; who = lesson.keeper.title; n = Q.questions.length;
    $('quizWho').textContent = who; $('hutEyebrow').textContent = (lesson.grove || lesson.scene).eyebrow; $('hutHeading').textContent = Q.place;
    dots.innerHTML = Q.questions.map(() => '<span></span>').join('');
    altBtn.textContent = Q.again;
  }
  use(lesson);
  let state = 'intro', qi = 0, score = 0, typing = null, finishLine = null;

  function say(text, spoken = text) {
    stopType(typing); typing = null;
    finishLine = () => { stopType(typing); typing = null; lineEl.textContent = text; };
    if (reducedMotion) finishLine();
    else typing = typeText(lineEl, text, () => { typing = null; });
    announce(`${who}: ${spoken}`);
  }
  function setDots() { [...dots.children].forEach((d, i) => { d.classList.toggle('done', i < qi || (i === qi && state === 'answered') || state === 'end'); d.classList.toggle('now', i === qi && (state === 'ask' || state === 'answered')); }); }
  function intro() {
    state = 'intro'; qi = 0; score = 0;
    step.textContent = ''; answers.hidden = true; answers.innerHTML = ''; altBtn.hidden = true;
    nextBtn.textContent = 'Next'; nextBtn.hidden = false; setDots(); onLayout();
    say(Q.intro.map((l) => l.text).join(' '));
  }
  function ask(i) {
    state = 'ask'; qi = i; const q = Q.questions[i];
    step.textContent = `Question ${i + 1} of ${n}`;
    // the answers come in a different order each time
    const opts = q.options.map((o) => ({ o, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.o);
    answers.innerHTML = '';
    opts.forEach((o) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'answer';
      b.innerHTML = `<span class="mark" aria-hidden="true"></span><span class="txt"></span>`; b.querySelector('.txt').textContent = o.text;
      b.addEventListener('click', () => choose(b, o, q));
      answers.appendChild(b);
    });
    answers.hidden = false; nextBtn.hidden = true; altBtn.hidden = true; setDots(); onLayout();
    say(q.ask);
    requestAnimationFrame(() => answers.firstElementChild.focus({ preventScroll: true }));
  }
  function choose(btn, o, q) {
    if (state !== 'ask') return;
    state = 'answered'; if (o.right) score++;
    [...answers.children].forEach((b, i) => {
      const right = q.options.find((x) => x.text === b.querySelector('.txt').textContent).right;
      b.disabled = true;
      if (right) { b.classList.add('right'); b.querySelector('.mark').textContent = '✓'; b.insertAdjacentHTML('beforeend', '<span class="sr-only"> (the right answer)</span>'); }
      if (b === btn) { b.classList.add('chosen'); if (!right) b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<span class="sr-only"> (your answer)</span>'); }
    });
    nextBtn.textContent = 'Next'; nextBtn.hidden = false; setDots();
    say((o.right ? q.right : q.wrong).text);
    nextBtn.focus({ preventScroll: true });
  }
  function end() {
    state = 'end'; answers.hidden = true; answers.innerHTML = '';
    step.textContent = Q.score.replace('{n}', score).replace('{total}', n);
    altBtn.hidden = false; nextBtn.textContent = Q.leave; nextBtn.hidden = false; setDots(); onLayout();
    const fin = Q.finish.map((l) => l.text).join(' ');
    say(fin, `${step.textContent} ${fin}`);
    nextBtn.focus({ preventScroll: true });
  }
  function next() {
    if (typing) { finishLine(); return; }
    if (nextBtn.hidden) return;
    if (state === 'intro') ask(0);
    else if (state === 'answered') { if (qi < n - 1) ask(qi + 1); else end(); }
    else if (state === 'end') onExit();
  }
  nextBtn.addEventListener('click', next);
  altBtn.addEventListener('click', () => { intro(); nextBtn.focus({ preventScroll: true }); });

  return { use, start: intro, next, stop() { stopType(typing); typing = null; } };
}
