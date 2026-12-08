// Free roam inside a district's scene (stage 2, #218–#232): before the lesson, the visitor walks the scene in first
// person and taps who and what they find there. Nothing is marked: they are found by surprise (#226).
// Only people talk (#232): they say one line at a time, in little conversations (#276: tap them to start one, "Next"
// carries it on, tap them again for their next conversation; the last loops to the first).
// Animals and some things play a little surprise instead, like the town's (no words on screen, a line for screen
// readers); other things show a one-line note. The keeper offers "Begin the lesson". Nothing is tested or scored.
// All the words come from the lesson file's `roam` section; the scene supplies the spots (scene.roamSpots).
import { $, typeText, stopType } from './helpers.js';

export function createRoam({ announce, reducedMotion, isFinished, isNight, isGolden = () => false, choices, clearChoices, onBegin, portraitOf, errands, curios = null }) {
  let lesson = null, scene = null, R = null, on = false, talking = null, typing = null, finishLine = null;
  const chatIdx = {};            // which conversation each character starts next, for this visit
  let cur = null;                // the conversation under way: its lines, and which one is showing
  const lineEl = $('line'), whoBtn = $('roamWhoBtn'), whoList = $('roamWhoList');

  // who and what can be met in this scene: the keeper first, then characters, then things
  function entries() {
    const list = [{ id: 'keeper', kind: 'keeper', title: lesson.keeper.title }];
    (R.characters || []).forEach((c) => list.push({ ...c, kind: 'character' }));
    (R.surprises || []).forEach((c) => list.push({ ...c, kind: 'surprise' }));
    (R.objects || []).forEach((o) => list.push({ ...o, kind: 'object' }));
    // the other crabs, so keyboard and screen-reader visitors can count them too (stage 5)
    (R.more || []).forEach((o) => list.push({ ...o, kind: 'surprise' }));
    // (#455) a curio hidden somewhere this visit (keyboard and screen-reader visitors can find it in the list too)
    if (lesson.curios && curios) list.push({ id: 'curio:0', kind: 'curio', title: curios.labels.who });
    // (#461) someone who isn't out right now (not today's visitor, or gone home for the evening) isn't there to meet
    return list.filter((e) => (scene.roamSpots[e.id] || (scene.hasSpot && scene.hasSpot(e.id))) && (!scene.here || scene.here(e.id)));
  }

  function use(l, sc) {
    lesson = l; scene = sc; R = l.roam;
    // (#455) one curio not yet found is hidden somewhere new this visit
    if (l.curios && curios && scene.setCurio) scene.setCurio(l.curios.finds, curios.found(l.id || 'shore'));
    buildWho();
    whoBtn.textContent = R.who;
    errands.use(l);
    // a reward already earned stands in the scene on every visit
    (l.errands || []).forEach((e) => { if (e.reward && scene.setReward) scene.setReward(e.reward.id, errands.hasReward(e.reward.id)); });
    // things already found on an earlier visit stay found (the floats stay out of the water)
    (l.errands || []).forEach((e) => { if (scene.setFound) scene.setFound(e.thing, errands.found(e)); });
    // an errand already under way carries on where it was (the Mill's hen stays wherever she was shooed to)
    (l.errands || []).forEach((e) => { if (errands.state(e) === 'on') errandOn(e); });
  }
  // tell the scene an errand is on, and give it a way to say "the runaway has got loose"
  function errandOn(e) {
    if (scene.errandOn) scene.errandOn(e, errands.found(e), !!progress0(e).loose, () => { errands.mark(e, 'loose'); if (e.loose) announce(e.loose); });
  }

  const progress0 = (e) => (errands.record ? errands.record(e) : {});
  // "crab:3" is one of the crabs: it answers like the crab does
  const find = (id) => entries().find((e) => e.id === id) || (id.includes(':') ? entries().find((e) => e.id === id.split(':')[0]) : null);
  // A character's words come as little conversations (#276): in the lesson file each entry of 'before', 'after' or
  // 'night' is one conversation, either a single line or a list of lines that belong together. Tapping someone starts
  // their next conversation; "Next" carries on through its lines, and at its last line only "Goodbye" is left. Tapping
  // them again starts the conversation after (the last loops back to the first).
  function chatsOf(e) {
    const L = e.lines || {}, done = isFinished(lesson.id || 'shore');
    const er = errands.forGiver(e.id), erR = errands.forReceiver(e.id);
    // once their errand is done, a character says their thank-you lines instead of their usual daytime ones (for a
    // delivery, that's whoever received it)
    const thanked = [er, erR].find((x) => x && errands.state(x) === 'done' && (x.receiver || x.giver) === e.id);
    const part = thanked && thanked.done && thanked.done.length ? 'done' : done && L.after && L.after.length ? 'after' : 'before';
    const day = (part === 'done' ? thanked.done : L[part]) || [];
    const night = isNight() && L.night && L.night.length;
    // (#487) someone whose work changes at golden hour (the hill's neighbour taking her washing in) can have 'golden' lines
    const golden = !night && isGolden() && part === 'before' && L.golden && L.golden.length;
    // (#457) each conversation remembers which it is, so a line can set something moving (the kite climbs as the girl
    // says it will): the character's `moves` list names the part, the conversation and the line, counted from 1
    const chats = (night ? L.night : golden ? L.golden : day).map((c, n) => Object.assign(Array.isArray(c) ? [...c] : [c], { part: night ? 'night' : golden ? 'golden' : part, n: n + 1 }));
    // an errand not yet taken on is asked for at the end of whichever conversation they're having (stage 5: nothing is
    // marked, they ask when you talk to them)
    if (er && errands.state(er) === 'new') { if (!chats.length) chats.push([]); chats.forEach((c) => c.push(er.ask)); }
    return chats;
  }
  // a character's line; their errand's request comes with two choices, "I'll help" and "Not now"
  function sayLine(e, lines, i) {
    cur = { lines, i };
    say(e.title, lines[i] || '');
    const mv = (e.moves || []).find((m) => m.when === lines.part && m.chat === lines.n && m.line === i + 1);
    if (mv && scene.lineMove) scene.lineMove(e.id, mv.do);
    const er = errands.forGiver(e.id), asking = er && errands.state(er) === 'new' && i === lines.length - 1;
    clearChoices();
    $('next').hidden = asking || i >= lines.length - 1; $('next').textContent = 'Next';
    $('prev').hidden = asking;
    if (asking) choices([{ text: er.yes, yes: true }, { text: er.no }], (o) => {
      if (!o.yes) { close(); return; }
      errands.accept(er); errandOn(er); clearChoices(); cur = null;
      say(e.title, er.accepted); $('next').hidden = true; $('prev').hidden = false;
      $('prev').focus({ preventScroll: true });
    });
  }
  function say(who, text) {
    $('keeperTitle').textContent = who;
    stopType(typing); typing = null;
    finishLine = () => { stopType(typing); typing = null; lineEl.textContent = text; };
    if (reducedMotion) finishLine();
    else typing = typeText(lineEl, text, () => { typing = null; });
    announce(`${who}: ${text}`);
  }

  // tapping a spot that is already talking moves on to its next line
  // an animal or a thing with a surprise plays it (any of the crabs can be tapped: "crab:3" is the fourth)
  function tap(id) {
    if (!on) return;
    // (#455) a curio: it hops into your hands, goes into the notebook, and the box says what it is
    if (id.startsWith('curio')) { if (talking) close(); const c = scene.takeCurio && scene.takeCurio(); if (c) foundCurio(c); return; }
    const e = find(id.split(':')[0]);
    if (e && e.kind === 'surprise') {
      if (talking) close();
      // one of a kind may have a line of its own (the fisher's float caught in the nets, #341); otherwise its kind's line
      const own = find(id), says = (own && own.id === id && own.says) || e.says;
      if (scene.surprise(id) && says) announce(says);
      // an errand may be looking for it: the big crab by the boardwalk is "crab:0". A thing that is collected (the
      // fisher's floats) leaves the scene once counted; the crabs stay where they are.
      // (a scene can say which one it is right now: the Mill's hen counts each shoo, and not at all while in her run)
      const thing = scene.thingOf ? scene.thingOf(id) : id.includes(':') ? id : id + ':0';
      if (thing && errands.spotted(thing) && scene.collect) scene.collect(thing);
      return;
    }
    // tapping the person you're talking to carries on their conversation, or, once it has ended, starts their next one
    if (talking === id && cur && cur.i < cur.lines.length - 1) next(); else talk(id);
  }
  function talk(id) {
    const e = find(id); if (!e) return;
    talking = id; cur = null; document.body.dataset.talking = 'on';
    // the person turns to face the visitor while they talk (#268)
    if (scene.attend) scene.attend(id);
    const pic = portraitOf(id); $('dlgPortrait').hidden = !pic; if (pic) $('dlgPortrait').src = pic;
    $('stopName').textContent = '';
    $('prev').hidden = false; $('prev').textContent = R.goodbye;
    clearChoices();
    if (e.kind === 'keeper') {
      say(e.title, R.keeper.offer[0]);
      // her own "Not yet" does what Goodbye would, so only her two choices show
      $('next').hidden = true; $('prev').hidden = true;
      choices([{ text: R.keeper.begin, begin: true }, { text: R.keeper.later }], (o) => { if (o.begin) begin(); else close(); });
    } else if (e.kind === 'object') {
      say(e.title, e.caption); $('next').hidden = true;
    } else {
      const er = errands.forGiver(id), erR = errands.forReceiver(id);
      if (erR && errands.state(erR) === 'on') {
        // a delivery's receiver: they take it once the runaway is home, and thank the visitor
        if (errands.count(erR) >= erR.count) { say(e.title, erR.thanks); errands.complete(erR); chatIdx[id] = 0; }
        else say(e.title, errands.found(erR).length || progress0(erR).loose ? erR.receiverWait : erR.receiverEarly || erR.receiverWait);
        $('next').hidden = true;
      } else if (er && er.receiver && errands.state(er) === 'on') {
        // a delivery's giver, while it's on its way
        say(e.title, er.progress); $('next').hidden = true;
      } else if (er && errands.state(er) === 'on') {
        // counting: they say how many so far, or, once everything is found, thank the visitor and give the reward
        const n = errands.count(er);
        if (n >= er.count) { say(e.title, er.thanks); errands.complete(er); chatIdx[id] = 0; }
        else say(e.title, er.progress.replace('{n}', n));
        $('next').hidden = true;
      } else {
        const chats = chatsOf(e), c = (chatIdx[id] || 0) % Math.max(1, chats.length);
        chatIdx[id] = c + 1;
        sayLine(e, chats[c] || [''], 0);
      }
    }
    requestAnimationFrame(() => { scene.frameView(); ($('next').hidden ? (document.querySelector('#dlgChoices button') || $('prev')) : $('next')).focus({ preventScroll: true }); });
  }
  // the next line of this conversation (it stops at the conversation's last line)
  function next() {
    if (!talking) return;
    if (typing) { finishLine(); return; }
    const e = find(talking); if (!e || e.kind !== 'character') return;
    if (!cur || cur.i >= cur.lines.length - 1) return;
    sayLine(e, cur.lines, cur.i + 1);
  }
  function foundCurio(c) {
    curios.add(lesson.id || 'shore', c.id);
    talking = 'curio:0'; cur = null; document.body.dataset.talking = 'on';
    const pic = curios.picture(c.id); $('dlgPortrait').hidden = !pic; if (pic) $('dlgPortrait').src = pic;
    $('stopName').textContent = ''; clearChoices();
    say(c.name, `${c.line} ${curios.labels.kept}`);
    $('next').hidden = true; $('prev').hidden = false; $('prev').textContent = R.goodbye;
    requestAnimationFrame(() => { scene.frameView(); $('prev').focus({ preventScroll: true }); });
  }
  // back to looking around
  function close() {
    if (!talking) return false;
    talking = null; cur = null; delete document.body.dataset.talking;
    if (scene.attend) scene.attend(null);
    stopType(typing); typing = null; clearChoices();
    // back to walking; keyboard visitors land back on the (hidden until focused) list of who's nearby
    if (document.activeElement && document.activeElement.closest('#dialogue')) whoBtn.focus({ preventScroll: true });
    return true;
  }
  // the whole world fades away as the view rises into the cut-open slice for the lesson
  function begin() { stop(true); onBegin(); }

  $('next').addEventListener('click', () => { if (on) next(); });
  $('prev').addEventListener('click', () => { if (on) close(); });

  // the keyboard list of who's here (built again each time it opens, as people come and go with the time of day)
  function buildWho() {
    whoList.innerHTML = '';
    if (!lesson) return;
    entries().forEach((e) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = e.title; b.addEventListener('click', () => { showWho(false); tap(e.id); });
      const li = document.createElement('li'); li.appendChild(b); whoList.appendChild(li);
    });
  }
  function showWho(show) { if (show) buildWho(); whoList.hidden = !show; whoBtn.setAttribute('aria-expanded', String(show)); if (show) whoList.querySelector('button').focus({ preventScroll: true }); }
  whoBtn.addEventListener('click', () => showWho(whoList.hidden));
  document.addEventListener('menus:close', () => { if (!whoList.hidden) showWho(false); });

  function start() {
    on = true; talking = null; document.body.dataset.roam = 'on'; delete document.body.dataset.talking;
    scene.setControls([]); scene.setShow({}); scene.setRoam(false);
    scene.walkStart();
    showWho(false);
    errands.show(true);
  }
  function stop(fade = false) {
    if (on && scene && scene.walking) scene.walkStop(fade);
    on = false; talking = null; delete document.body.dataset.roam; delete document.body.dataset.talking;
    errands.show(false);
    stopType(typing); typing = null; clearChoices(); showWho(false);
    $('dlgPortrait').hidden = false; $('prev').textContent = 'Back'; $('next').hidden = false;
  }

  return {
    use, start, stop, talk, tap, next, close,
    get on() { return on; }, get talking() { return talking; },
    tags: [],
    // "reset view" while walking: look along the boardwalk again
    home() { if (talking) close(); scene.walkFace(); },
    has: (l) => !!(l && l.roam)
  };
}
