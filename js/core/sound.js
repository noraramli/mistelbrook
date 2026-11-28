// Calming music and nature sounds, made by the page itself (no sound files).
// The music is slow, soft chords with no beat, plus the odd quiet chime. It follows the
// light (brighter in the morning, warmer at golden hour, slower and softer at night)
// and grows closer and more hushed inside the grove. Nature sounds are lapping water
// and the odd bird call; birds fall quiet at night. Up the Mill's hill, a babbling stream and
// the soft creak of the windmill's sails join the nature sounds. Choices are remembered.
import { $, store } from './helpers.js';
import { setDisc } from './icons.js';

const KEYS = { music: 'mistelbrook-music', nature: 'mistelbrook-nature' };
const FADE = 2.5; // seconds, the same as the light

// chords as semitones above A2 (110 Hz)
const MOODS = {
  morning: { chords: [[3, 10, 14, 19, 26], [8, 15, 19, 24, 31], [0, 7, 12, 15, 22], [10, 17, 22, 26, 29]], hold: 7, bright: 2600, level: 1, chime: 5, chimeNotes: [27, 29, 31, 34, 36, 39] },
  golden: { chords: [[8, 15, 19, 24, 27], [5, 12, 15, 20, 24], [1, 8, 13, 17, 20], [3, 10, 15, 19, 22]], hold: 8, bright: 1600, level: 0.9, chime: 8, chimeNotes: [24, 27, 29, 31, 32, 36] },
  night: { chords: [[0, 7, 12, 15, 19], [-4, 3, 8, 12, 15], [3, 10, 15, 19, 22], [-5, 2, 7, 10, 14]], hold: 11, bright: 900, level: 0.7, chime: 14, chimeNotes: [19, 22, 24, 27, 31] }
};
const hz = (semi) => 110 * Math.pow(2, semi / 12);

export function createSound({ icons }) {
  const state = { music: store.get(KEYS.music) !== 'off', nature: store.get(KEYS.nature) !== 'off' };
  const btn = $('soundBtn'), menu = $('soundMenu'), intro = $('introSound');
  // entered: the visitor has pressed "Enter the town", so the browser allows sound
  let ctx = null, nodes = null, moodKey = 'morning', place = 'town', entered = false;

  // ---------- choices ----------
  function set(which, on) { state[which] = on; store.set(KEYS[which], on ? 'on' : 'off'); refresh(); applyLevels(); }
  function refresh() {
    const any = state.music || state.nature;
    setDisc(btn.querySelector('[data-icon]'), any ? 'sound' : 'soundoff', icons);
    const desc = state.music && state.nature ? 'music and nature sounds on' : state.music ? 'music on, nature sounds off' : state.nature ? 'music off, nature sounds on' : 'off';
    btn.setAttribute('aria-label', `Sound: ${desc}. Change the sound`); btn.title = `Sound: ${desc}`;
    menu.querySelectorAll('[data-which]').forEach((b) => { const on = state[b.dataset.which] === (b.dataset.on === '1'); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('chosen', on); });
    intro.querySelectorAll('[data-on]').forEach((b) => { const on = any === (b.dataset.on === '1'); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('chosen', on); });
  }
  [['music', 'Music'], ['nature', 'Nature sounds']].forEach(([which, label]) => {
    const row = document.createElement('div'); row.className = 'sound-row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', label);
    row.innerHTML = `<b>${label}</b>` + [1, 0].map((on) => `<button type="button" class="disc-choice small" data-which="${which}" data-on="${on}"><span data-icon="${on ? 'sound' : 'soundoff'}"></span><span>${on ? 'On' : 'Off'}</span></button>`).join('');
    menu.appendChild(row);
  });
  menu.addEventListener('click', (e) => { const b = e.target.closest('[data-which]'); if (b) { set(b.dataset.which, b.dataset.on === '1'); if (entered) begin(); } });
  const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { const open = menu.hidden; document.dispatchEvent(new CustomEvent('menus:close')); menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('menus:close', closeMenu);
  [1, 0].forEach((on) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'disc-choice'; b.dataset.on = on;
    b.innerHTML = `<span data-icon="${on ? 'sound' : 'soundoff'}"></span><span>${on ? 'On' : 'Off'}</span>`;
    b.addEventListener('click', () => { state.music = state.nature = !!on; store.set(KEYS.music, on ? 'on' : 'off'); store.set(KEYS.nature, on ? 'on' : 'off'); refresh(); });
    intro.appendChild(b);
  });

  // ---------- the sound itself ----------
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // a soft echo gives the chords room to breathe
    const music = ctx.createGain(); music.gain.value = 0;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2000; tone.Q.value = 0.3;
    const echo = ctx.createDelay(2); echo.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const echoTone = ctx.createBiquadFilter(); echoTone.type = 'lowpass'; echoTone.frequency.value = 1400;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    music.connect(tone); tone.connect(master); tone.connect(echo); echo.connect(echoTone); echoTone.connect(fb); fb.connect(echo); echoTone.connect(wet); wet.connect(master);
    // nature: lapping water (shaped noise) and birds
    const nature = ctx.createGain(); nature.gain.value = 0; nature.connect(master);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const sea = ctx.createBiquadFilter(); sea.type = 'lowpass'; sea.frequency.value = 520;
    const swell = ctx.createGain(); swell.gain.value = 0.25;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 0.2;
    lfo.connect(lfoAmt); lfoAmt.connect(swell.gain);
    src.connect(sea); sea.connect(swell); swell.connect(nature); src.start(); lfo.start();
    // the stream up the hill: the same soft noise, brighter and quicker, with a gentle burble
    const brook = ctx.createBufferSource(); brook.buffer = noise; brook.loop = true; brook.playbackRate.value = 1.6;
    const brookTone = ctx.createBiquadFilter(); brookTone.type = 'bandpass'; brookTone.frequency.value = 1400; brookTone.Q.value = 0.9;
    const burble = ctx.createOscillator(); burble.frequency.value = 3.1; const burbleAmt = ctx.createGain(); burbleAmt.gain.value = 380;
    burble.connect(burbleAmt); burbleAmt.connect(brookTone.frequency);
    const stream = ctx.createGain(); stream.gain.value = 0;
    brook.connect(brookTone); brookTone.connect(stream); stream.connect(nature); brook.start(); burble.start();
    nodes = { master, music, tone, wet, nature, sea, stream };
    return true;
  }
  function voice(semi, start, dur, peak, type = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(semi); o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(peak, start + dur * 0.4); g.gain.linearRampToValueAtTime(0, start + dur);
    o.connect(g); g.connect(nodes.music); o.start(start); o.stop(start + dur + 0.1);
  }
  let chordI = 0, nextChord = 0, nextChime = 0, nextBird = 0, nextCreak = 0;
  function schedule() {
    if (!ctx) return;
    const now = ctx.currentTime, M = MOODS[moodKey];
    // chords overlap gently, so there is never a gap or a sudden change
    if (now + 0.5 > nextChord) {
      const start = Math.max(now + 0.05, nextChord), dur = M.hold * 1.6;
      M.chords[chordI % M.chords.length].forEach((s, i) => { voice(s, start, dur, i === 0 ? 0.055 : 0.032); if (i < 3) voice(s + 12, start + 0.2, dur, 0.008, 'triangle'); });
      chordI++; nextChord = start + M.hold;
    }
    if (now > nextChime) {
      if (nextChime) { const n = M.chimeNotes[Math.floor(Math.random() * M.chimeNotes.length)]; voice(n, now + 0.05, 3.2, 0.02, 'triangle'); }
      nextChime = now + M.chime * (0.6 + Math.random() * 0.8);
    }
    if (now > nextBird) {
      if (nextBird && moodKey !== 'night') bird(now + 0.05);
      nextBird = now + 5 + Math.random() * 9;
    }
    if (now > nextCreak) {
      if (nextCreak && place === 'hill') creak(now + 0.05);
      nextCreak = now + 6 + Math.random() * 7;
    }
  }
  function bird(t) {
    const notes = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1400;
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.16;
      o.type = 'sine'; o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), s + 0.09);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.03, s + 0.02); g.gain.linearRampToValueAtTime(0, s + 0.11);
      o.connect(g); g.connect(nodes.nature); o.start(s); o.stop(s + 0.15);
    }
  }
  // the windmill's sails creak softly as they turn: a low wooden groan that slides down, very quiet
  function creak(t) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), dur = 0.9 + Math.random() * 0.5, f0 = 150 + Math.random() * 40;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.72, t + dur);
    f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 2.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 0.25); g.gain.linearRampToValueAtTime(0.008, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f); f.connect(g); g.connect(nodes.nature); o.start(t); o.stop(t + dur + 0.1);
  }
  function applyLevels() {
    if (!ctx) return;
    const t = ctx.currentTime, M = MOODS[moodKey], grove = place === 'grove';
    const k = FADE / 4; // time constant so a change settles in about 2.5 seconds
    nodes.music.gain.setTargetAtTime(state.music ? M.level * (grove ? 0.75 : 1) : 0, t, k);
    nodes.tone.frequency.setTargetAtTime(M.bright * (grove ? 0.6 : 1), t, k);
    nodes.wet.gain.setTargetAtTime(grove ? 0.55 : 0.35, t, k);
    nodes.nature.gain.setTargetAtTime(state.nature ? (grove ? 1.1 : 0.8) : 0, t, k);
    nodes.sea.frequency.setTargetAtTime(grove ? 420 : 520, t, k);
    nodes.stream.gain.setTargetAtTime(place === 'hill' ? 0.32 : 0, t, k);
    nodes.master.gain.setTargetAtTime(document.hidden || !entered ? 0 : 0.5, t, document.hidden ? 0.3 : 0.8);   // silent until "Enter the town"
  }
  let timer = null, unlocked = false;
  // An iPad only lets a page's sound start during a tap itself (#238). "Enter the town" starts the sound a moment
  // later, once the card has slid away, which an iPad refused, so there was no sound at all. So on every tap or key
  // press, until sound is running, the sound is woken up there and then (silently: nothing plays until the visitor
  // enters the town, and nothing at all if they chose sound off).
  function unlock() {
    if (!state.music && !state.nature) return;
    if (!ctx && !build()) return;
    if (ctx.state !== 'running') ctx.resume();
    if (!unlocked) { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); unlocked = true; }
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { capture: true, passive: true }));
  function begin() {
    entered = true;
    if (!state.music && !state.nature) return;
    if (!ctx && !build()) return;
    if (ctx.state !== 'running') ctx.resume();   // also after the iPad pauses it (another app, a call)
    if (!timer) timer = setInterval(schedule, 250);
    schedule(); applyLevels();
  }
  // fade out when the visitor switches to another tab, and back in when they return
  document.addEventListener('visibilitychange', applyLevels);

  return {
    start: refresh,
    begin,
    setMood(light, where) { if (light === moodKey && where === place) return; moodKey = MOODS[light] ? light : 'morning'; place = where; applyLevels(); },
    get state() { return { ...state }; }
  };
}
