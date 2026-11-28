// Errands (stage 5, #253–#254): little requests from the people met in a district's free roam, just for fun: no facts,
// no sources and no score (#235). The Shore has one: the child asks the visitor to help count the crabs.
// Nothing is marked in the world (#226): the child asks when the visitor talks to them. While an errand is on, a small
// tally card under the scene's title (the errand's picture, for example the child's bucket, the count and a dot per thing found) keeps track. Progress is saved in the visitor's browser, so
// they can leave, come back and carry on; the reward stays once it's given.
// All the words come from the lesson file's `errands` section.
import { $ } from './helpers.js';

export function createErrands({ progress, announce, icons, onReward }) {
  let list = [], shown = false, fadeT = null;
  const card = $('tally'), pic = $('tallyPic'), num = $('tallyN'), of = $('tallyOf'), pips = $('tallyPips'), doneLine = $('tallyDone');

  const rec = (e) => {
    const r = progress.errands[e.id];
    if (r && typeof r === 'object' && Array.isArray(r.found)) return r;
    return (progress.errands[e.id] = { state: 'new', found: [] });
  };
  const state = (e) => { const r = progress.errands[e.id]; return (r && r.state) || 'new'; };
  const count = (e) => { const r = progress.errands[e.id]; return r && Array.isArray(r.found) ? r.found.length : 0; };
  const hasReward = (id) => progress.rewards.includes(id);

  function use(lesson) { list = lesson.errands || []; render(); }

  // the card shows while looking around with an errand on, and glows once everything is found
  // A delivery (type 'deliver', the Mill's flour, #289) says what to do next instead of a count: carry it, shoo the
  // runaway home (a dot for each shoo), then hand it over.
  function render() {
    const e = list.find((x) => state(x) === 'on');
    clearTimeout(fadeT);
    if (!e || !shown) { card.hidden = true; return; }
    const n = count(e), all = n >= e.count;
    pic.src = icons[e.icon || 'bucket'] || '';
    if (e.type === 'deliver') {
      const loose = !!(progress.errands[e.id] && progress.errands[e.id].loose);
      num.textContent = ''; of.textContent = all ? e.cardGive : loose ? e.cardShoo : e.cardCarry;
      if (pips.children.length !== e.count) { pips.innerHTML = ''; for (let i = 0; i < e.count; i++) pips.appendChild(document.createElement('i')); }
      [...pips.children].forEach((d, i) => d.classList.toggle('on', i < n)); pips.hidden = !loose || all;   // the dots count hens only while shooing (#294: with the flour to give, three dots read as three sacks)
      pips.setAttribute('aria-label', e.cardCount.replace('{n}', n).replace('{of}', e.count));
      doneLine.hidden = true; card.classList.toggle('done', false); card.hidden = false; return;
    }
    pips.hidden = false;
    num.textContent = n; of.textContent = e.cardOf.replace('{of}', e.count);
    if (pips.children.length !== e.count) { pips.innerHTML = ''; for (let i = 0; i < e.count; i++) pips.appendChild(document.createElement('i')); }
    [...pips.children].forEach((d, i) => d.classList.toggle('on', i < n));
    pips.setAttribute('aria-label', e.cardCount.replace('{n}', n).replace('{of}', e.count));
    doneLine.textContent = e.cardDone; doneLine.hidden = !all;
    card.classList.toggle('done', all);
    card.hidden = false;
  }

  return {
    use,
    /** show the card (while looking around) or hide it (in the lesson, or back in town) */
    show(on) { shown = on; render(); },
    forGiver: (id) => list.find((e) => e.giver === id),
    /** a delivery's receiver: the person the thing is taken to */
    forReceiver: (id) => list.find((e) => e.receiver === id),
    record: (e) => progress.errands[e.id] || {},
    /** remember a step of an errand (for example the hen getting loose), and redraw the card */
    mark(e, key) { rec(e)[key] = true; progress.save(); render(); },
    state, count, hasReward,
    /** what has been found so far, for example ["float:0", "float:2"] */
    found: (e) => { const r = progress.errands[e.id]; return r && Array.isArray(r.found) ? [...r.found] : []; },
    accept(e) { rec(e).state = 'on'; progress.save(); render(); },
    /** something was tapped (for example "crab:3"): if an errand is looking for it, count it once; true if it counted */
    spotted(thing) {
      const e = list.find((x) => state(x) === 'on' && thing.split(':')[0] === x.thing); if (!e) return false;
      const r = rec(e); if (r.found.includes(thing) || r.found.length >= e.count) return false;
      r.found.push(thing); progress.save(); render();
      announce(r.found.length >= e.count ? e.allFound : e.found.replace('{n}', r.found.length));
      return true;
    },
    /** the giver has been told: the errand is done and the reward given */
    complete(e) {
      const r = rec(e); r.state = 'done';
      if (e.reward && !hasReward(e.reward.id)) progress.rewards.push(e.reward.id);
      progress.save();
      // the card glows a moment longer, then goes
      card.classList.add('done'); doneLine.textContent = e.cardDone; doneLine.hidden = false;
      fadeT = setTimeout(() => { card.hidden = true; }, 1600);
      // screen readers hear about the reward once the thank-you has been read out
      if (e.reward) { onReward(e.reward.id); setTimeout(() => announce(e.reward.says), 2000); }
    }
  };
}
