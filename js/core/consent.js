// The visitor's cookie choice (6 December 2026, the owner's request), shared by index.html and peek.html.
// Google Analytics starts with every kind of storage denied (set in each page's head, which also applies a saved Yes before
// the tag's config line). This wires up the note "May the town remember you next time?": "Yes, remember me" lets Google
// Analytics keep its cookie, "No thanks" keeps it denied (and clears any Google Analytics cookie left from an earlier Yes).
// The choice is saved in the visitor's browser, so the note shows only until it is answered; the "Cookie choice" link
// opens it again. Nothing else waits on it: the town can be entered whether or not the note is answered.
const KEY = 'mistelbrook-analytics';
const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
const put = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode: the note simply shows again next time */ } };

// Google Analytics' cookies (_ga, _ga_…) are set on the site's own address or the one above it, so clear every version
function dropGaCookies() {
  const names = document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga/.test(n));
  const parts = location.hostname.split('.'), domains = [''];
  for (let i = 0; i < parts.length - 1; i++) domains.push('; domain=.' + parts.slice(i).join('.'));
  names.forEach((n) => domains.forEach((d) => { document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`; }));
}

const $ = (id) => document.getElementById(id);
const ask = $('cookieAsk'), yes = $('cookieYes'), no = $('cookieNo'), link = $('cookieChoice');
if (ask && yes && no && link) {
  // on the phone page the link takes the note's place once it is answered; on the intro card it stays in the footer
  const swap = link.hasAttribute('data-swap');
  const show = (open, focus) => {
    const saved = get();
    yes.setAttribute('aria-pressed', String(saved === 'yes'));
    no.setAttribute('aria-pressed', String(saved === 'no'));
    ask.hidden = !open;
    link.setAttribute('aria-expanded', String(open));
    if (swap) link.hidden = open;
    if (open && focus) {
      yes.focus({ preventScroll: true });
      ask.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  };
  const choose = (v) => {
    put(v);
    try { if (window.gtag) window.gtag('consent', 'update', { analytics_storage: v === 'yes' ? 'granted' : 'denied' }); } catch (e) {}
    if (v === 'no') dropGaCookies();
    show(false);
    // keyboard visitors carry on from where the note was: "Enter the town", or the phone page's link
    const next = $(ask.dataset.after) || link;
    if (next && !next.hidden) next.focus({ preventScroll: true });
  };
  yes.addEventListener('click', () => choose('yes'));
  no.addEventListener('click', () => choose('no'));
  link.addEventListener('click', () => show(ask.hidden, true));
  show(!get(), false);
}
