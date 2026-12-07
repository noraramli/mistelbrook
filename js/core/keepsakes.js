// Keepsakes and the Mistelbrook notebook (stage 6, #259–#261).
// At the end of a lesson a page from the keeper's notebook opens: the place's wax seal, three big ideas (the one-line
// takeaways of three stops, already approved with their sources), one small thing to try, and signposts to the
// neighbouring places with their keepers' pictures. The seal is kept in the Mistelbrook notebook: a medallion beside
// the light and sound ones, which glows softly while there's a page not yet read. Every page can be read again there.
// All the words come from the lesson files (`keepsake`) and content/districts.json (`labels.book`).
import { $ } from './helpers.js';

export function createKeepsakes({ lessons, districts, progress, icons, portraits, announce }) {
  const L = districts.labels.book, ORDER = ['shore', 'harbour', 'mill'];
  const btn = $('bookBtn'), menu = $('bookMenu'), sheet = $('keepsake'), page = $('ksPage');
  let onDone = null, back = null;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const dist = (id) => districts.districts.find((d) => d.id === id);
  const nameOf = (id) => (dist(id) ? dist(id).name : id);
  const BASE = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.2" fill="#f7f6ec" stroke="#c9cdb9" stroke-width="1.2"/><circle cx="24" cy="24" r="18" fill="none" stroke="#e1e3d4" stroke-width="1"/></svg>';
  const disc = (key, cls = '', alt = '') => `<span class="med ${cls}">${BASE}<img alt="${esc(alt)}" draggable="false" src="${icons[key] || ''}"></span>`;
  const has = (id) => !!(lessons[id] && lessons[id].keepsake);
  const earned = (id) => has(id) && progress.isFinished(id);

  // the page for one place: at the end of its lesson ("Finish" leads back to town) or read again from the notebook
  function show(id, mode = 'read', done = null) {
    const lesson = lessons[id], K = lesson.keepsake; if (!K) { done && done(); return; }
    onDone = done; back = document.activeElement;
    const keeper = lesson.keeper.title, name = nameOf(id);
    const ideas = K.ideas.map((sid) => lesson.stops.find((s) => s.id === sid)).filter(Boolean).map((s) => s.notes.takeaway.text);
    const paths = (lesson.paths || []).map((p) => {
      const d = dist(p.to), open = d && d.status === 'open', pic = portraits[p.to];
      return `<li class="ks-sign${open ? '' : ' mist'}"><span class="ks-pt">${open ? (pic ? `<img alt="" src="${pic}">` : '') : icons.locked ? `<img alt="" src="${icons.locked}">` : ''}</span><div><b>${esc(nameOf(p.to))}${open ? '' : ` <i>· ${esc(L.inMist)}</i>`}</b><span>${esc(p.text)}</span></div></li>`;
    }).join('');
    page.innerHTML = `
      <p class="eyebrow">${esc(L.eyebrow.replace('{keeper}', keeper))}</p>
      <h2 id="ksTitle">${esc(name)}</h2>
      <div class="ks-seal">${disc(K.seal, '', L.sealAlt.replace('{name}', name))}<p>${esc(L.sealLine)}</p></div>
      <h3>${esc(L.found)}</h3><ul class="ks-ideas">${ideas.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <h3>${esc(L.try)}</h3><p class="ks-try">${esc(K.try)}</p>
      ${paths ? `<h3>${esc(L.paths)}</h3><ul class="ks-signs">${paths}</ul>` : ''}
      <button class="btn ks-done" id="ksDone" type="button">${esc(mode === 'end' ? L.back : L.close)}</button>`;
    sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('open'));
    page.scrollTop = 0;
    $('ksDone').addEventListener('click', close);
    $('ksDone').focus({ preventScroll: true });
    if (mode === 'end') announce(L.earned.replace('{name}', name));
    else progress.markRead(id);
    refresh();
  }
  // (#455) the Curios page: every place's small finds, each found one with its little picture and a line; those still
  // to find show as empty, faint discs with nothing written (as seals not yet earned do)
  const C = L.curios;
  function showCurios() {
    onDone = null; back = document.activeElement;
    const places = ORDER.filter((id) => lessons[id] && lessons[id].curios);
    const any = places.some((id) => progress.curiosOf(id).length);
    page.innerHTML = `
      <p class="eyebrow">${esc(L.title)}</p>
      <h2 id="ksTitle">${esc(C.title)}</h2>
      <p class="ks-cur-intro">${esc(any ? C.intro : C.none)}</p>
      ${places.map((id) => { const got = progress.curiosOf(id); return `<h3>${esc(nameOf(id))}</h3><ul class="ks-curios">${lessons[id].curios.finds.map((c) => got.includes(c.id)
        ? `<li>${disc('curio_' + c.id)}<div><b>${esc(c.name)}</b><span>${esc(c.line)}</span></div></li>`
        : `<li class="faint">${disc('', 'faint')}<span class="sr-only">${esc(C.notYet)}</span></li>`).join('')}</ul>`; }).join('')}
      <button class="btn ks-done" id="ksDone" type="button">${esc(L.close)}</button>`;
    sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('open'));
    page.scrollTop = 0;
    $('ksDone').addEventListener('click', close);
    $('ksDone').focus({ preventScroll: true });
    progress.curiosRead(); refresh();
  }
  function close() {
    if (sheet.hidden) return false;
    sheet.classList.remove('open'); sheet.hidden = true;
    const d = onDone; onDone = null;
    if (d) d(); else if (back && back.focus) back.focus({ preventScroll: true });
    return true;
  }
  // a click on the dimmed space around the page closes it, like the list of sources
  sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });

  // the notebook: the seals earned so far, each a button that opens its page; places not finished yet show faintly
  // (greyed out, with no "not yet" written under them, #262; screen readers still hear it)
  function fillMenu() {
    menu.innerHTML = `<h2>${esc(L.title)}</h2><p>${esc(L.intro)}</p><div class="book-seals">${ORDER.filter(has).map((id) => {
      const ok = earned(id), n = nameOf(id);
      return `<button class="book-seal${ok && !progress.bookRead(id) ? ' new' : ''}" type="button" data-place="${id}"${ok ? '' : ' disabled'} aria-label="${esc(ok ? n : `${n}, ${L.notYet}`)}">${disc(lessons[id].keepsake.seal, ok ? '' : 'faint')}<small>${esc(n)}</small></button>`;
    }).join('')}</div>${ORDER.some((id) => lessons[id] && lessons[id].curios) ? `<button class="book-curios${progress.curiosNew ? ' new' : ''}" type="button">${disc('curio_shell')}<span>${esc(C.button)}</span></button>` : ''}`;
  }
  function refresh() {
    const unread = ORDER.some((id) => earned(id) && !progress.bookRead(id)) || progress.curiosNew;
    btn.classList.toggle('new', unread);
    if (!menu.hidden) fillMenu();
  }
  const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.setAttribute('aria-label', L.medallion); btn.title = L.medallion;
  btn.addEventListener('click', () => { const open = menu.hidden; document.dispatchEvent(new CustomEvent('menus:close')); if (open) { fillMenu(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); } });
  menu.addEventListener('click', (e) => { if (e.target.closest('.book-curios')) { closeMenu(); showCurios(); return; } const b = e.target.closest('.book-seal'); if (!b || b.disabled) return; closeMenu(); show(b.dataset.place, 'read'); });
  document.addEventListener('menus:close', closeMenu);
  refresh();

  return {
    /** the end of a lesson: its page opens, and "Back to town" carries on */
    // its seal waits in the notebook, which glows until the visitor opens its page there
    end(id, done) { show(id, 'end', () => { refresh(); done && done(); }); },
    close, refresh,
    get open() { return !sheet.hidden; },
    get menuOpen() { return !menu.hidden; }
  };
}
