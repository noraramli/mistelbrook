// The visitor's progress, kept in one saved record in their own browser (no accounts, no tracking).
// It remembers which districts have opened, which lessons are finished, and, later, errands and rewards.
// If saving is blocked (a private window, say), every read comes back empty and the game simply starts fresh.
import { store } from './helpers.js';

const KEY = 'mistelbrook-progress';
const OLD_KEY = 'mistelbrook-open'; // the record before November 2026: only the lifted mist
const TIP_KEY = 'mistelbrook-tip-seen';

// book: the places whose page in the Mistelbrook notebook has been opened since its seal was earned (stage 6)
// quizzes: the places whose quiz (in the keeper's home) has been opened at least once (#314)
// curios: the small finds picked up while walking about, as "place:id" (#455); curiosSeen: how many the Curios page
// showed when it was last opened (the notebook glows while there's a new one)
const empty = () => ({ v: 1, open: [], finished: [], errands: {}, rewards: [], book: [], quizzes: [], curios: [], curiosSeen: 0 });

function read() {
  let p = null;
  try { p = JSON.parse(store.get(KEY) || 'null'); } catch (e) { p = null; }
  if (!p || typeof p !== 'object') {
    p = empty();
    // a visitor from before keeps the districts they had already opened
    try { const old = JSON.parse(store.get(OLD_KEY) || '[]'); if (Array.isArray(old)) p.open = old.filter((x) => typeof x === 'string'); } catch (e) { /* nothing saved */ }
  }
  const base = empty();
  for (const k of Object.keys(base)) if (p[k] === undefined || typeof p[k] !== typeof base[k] || Array.isArray(p[k]) !== Array.isArray(base[k])) p[k] = base[k];
  return p;
}

export function createProgress() {
  const q = new URLSearchParams(location.search);
  // testing shortcut: ?mist=reset starts as a first visit
  if (q.get('mist') === 'reset') { store.remove(KEY); store.remove(OLD_KEY); }
  const p = read();
  // testing the Commons before it's live (?show=commons, #444): nothing from that visit is saved, so finishing its
  // lesson never changes a saved town
  const trying = (q.get('show') || '').split(',').includes('commons');
  const save = () => { if (!trying) store.set(KEY, JSON.stringify(p)); };

  // testing shortcut: ?open=harbour (or mill) opens districts for this visit only, without saving them
  const extra = q.get('open') ? q.get('open').split(',') : [];
  const openNow = () => {
    const ids = new Set([...p.open, ...extra]);
    // opening the Mill opens the Harbour before it, as a visitor would find them
    if (ids.has('mill')) ids.add('harbour');
    return ids;
  };

  return {
    /** the districts whose mist has lifted */
    opened: openNow,
    open(id) { if (!p.open.includes(id)) { p.open.push(id); save(); } },
    /** lessons finished (every stop visited, to the last line) */
    isFinished: (id) => p.finished.includes(id),
    finish(id) { if (!p.finished.includes(id)) { p.finished.push(id); save(); } },
    /** true once the visitor has done anything worth starting afresh from */
    get started() { return p.open.length > 0 || p.finished.length > 0 || Object.keys(p.errands).length > 0 || p.rewards.length > 0 || p.curios.length > 0; },
    /** errands and rewards are filled in at a later stage of the build */
    errands: p.errands, rewards: p.rewards, save,
    /** the notebook: has this place's page been read since its seal was earned? */
    bookRead: (id) => p.book.includes(id),
    markRead(id) { if (!p.book.includes(id)) { p.book.push(id); save(); } },
    /** the quiz in the keeper's home: has the visitor been in yet? (until then it glows softly, #314) */
    quizSeen: (id) => p.quizzes.includes(id),
    markQuiz(id) { if (!p.quizzes.includes(id)) { p.quizzes.push(id); save(); } },
    /** Curios (#455): the finds of one place, and finding one; a new one makes the notebook glow until its page is read */
    curiosOf: (place) => p.curios.filter((c) => c.startsWith(place + ':')).map((c) => c.slice(place.length + 1)),
    findCurio(place, id) { const k = place + ':' + id; if (!p.curios.includes(k)) { p.curios.push(k); save(); } },
    get curiosNew() { return p.curios.length > p.curiosSeen; },
    curiosRead() { if (p.curiosSeen !== p.curios.length) { p.curiosSeen = p.curios.length; save(); } },
    /** "Start the town afresh": forget progress and the first-visit tip; light and sound choices stay */
    reset() { store.remove(KEY); store.remove(OLD_KEY); store.remove(TIP_KEY); store.remove('mistelbrook-map-seen'); store.remove('mistelbrook-map-tip'); store.remove('mistelbrook-walk-tip'); }
  };
}
