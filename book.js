'use strict';
/* Mise hosted booking page. One page for every location: the slug is the first part of the URL (book.miseteams.no/kafe-torget).
   No framework, no build step. Spec: design-directions/own-bookings/design-spec.md, "Hosted booking page (phase 4, OB4)".
   The whole flow is ONE function, mount(host, slug, opts), used by the hosted page (init at the bottom), by the website box
   (embed.js mounts it inside a Shadow DOM) and by the iframe (/slug?embed=1). Nothing in it is a copy for one of them. */

/* (2026-12-11) loaded from book.miseteams.no (the hosted page, the website box, the iframe) = the live server; anywhere else
   (localhost while building) = mise-dev, so a test never writes to the live database */
const LIVE = /^https:\/\/book\.miseteams\.no\//.test((document.currentScript && document.currentScript.src) || '');
const SERVER = LIVE ? 'https://vnxcymttkvgerztqtufp.supabase.co/functions/v1/site-booking' : 'https://rrmljnnraarmqkatadys.supabase.co/functions/v1/site-booking';
const PRIVACY_URL = 'https://jannislamprianos-crypto.github.io/mise-book-test/personvern'; // (TEST COPY: test database) // the guest privacy page (book-page/personvern/index.html); absolute so the website box links there too
/* (2026-12-11) the robot check, Cloudflare Turnstile (site key of the widget "Mise booking page"; its secret is TURNSTILE_SECRET on
   the server). Only on the live page: it shows nothing unless Cloudflare asks the guest for one click, just above the button. */
const TS_KEY = '0x4AAAAAAGqyaMYo-tCvzz2t';
let tsP = null;
const tsLoad = () => tsP || (tsP = new Promise((ok) => {
  if (window.turnstile) return ok(window.turnstile);
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
  s.onload = () => ok(window.turnstile || null); s.onerror = () => { tsP = null; ok(null); }; document.head.appendChild(s);
}));
const LS_LANG = 'mise-book-lang';
const LS_FILL = 'mise-book-fill'; /* the change-or-cancel page hands name, phone and email to "Book a new table" */

/* ------------------------------------------------------------------ words (NB first, EN second) */
const T = {
  nb: {
    htmlLang: 'nb', other: 'English', yours: 'Din reservasjon', g: 'Gjester', d: 'Dato', t: 'Tid',
    kids: 'Barn teller også som gjester.', fewer: 'Færre gjester', more: 'Flere gjester',
    gN: n => n + (n === 1 ? '\u00A0gjest' : '\u00A0gjester'),
    bigQ: n => `Flere enn\u00A0${n}?`, bigCall: p => `Ring ${p}`, bigMail: 'Send oss en e-post',
    back: 'Tilbake',
    qC: 'Hva vil du reservere?', subC: 'Et bord når det passer deg, eller et av arrangementene våre.', nextC: 'Neste', tbl: 'Bord', fullC: 'Fullt', everyDay: 'Alle dager', range: (a, b) => `${a}–${b}\u00A0gjester`,
    bookEv: n => `Reserver ${n}`, endedPast: n => `${n} er over for i år.`, endedOff: n => `${n} er ikke åpent for reservasjon nå.`, endedSub: n => `Du kan fortsatt reservere bord eller se andre arrangementer hos ${n}.`, endedBtn: n => `Reserver hos ${n}`, atTime: 'kl.',
    qW: 'Når vil dere komme?', subW: 'Grå dager har ingen ledige bord for så mange gjester.', wd: ['ma', 'ti', 'on', 'to', 'fr', 'lø', 'sø'],
    nextW: 'Neste: velg tid', qT: 'Velg tid', subT: (d, g) => `${d} · ${g}`, nextT: 'Neste: dine opplysninger',
    noDays: m => `Ingen ledige dager i ${m}.`, see: m => `Se ${m}`,
    aQ: 'Ingen ledige bord denne dagen', aSub: 'Alt er reservert for så mange gjester.', aBtn: d => `Se tider ${d}`, aOther: 'Velg en annen dag',
    cQ: n => `${n} er fullbooket`, cSub: 'Det er ingen plasser igjen denne kvelden.', cBtn: d => `Se ${d}`, cBook: n => `Reserver bord hos ${n}`,
    qD: 'Dine opplysninger', subD: n => `${n} bruker dem bare til denne reservasjonen.`, first: 'Fornavn', last: 'Etternavn', mob: 'Mobil', mail: 'E-post',
    note: n => `Melding til ${n} (valgfritt)`,
    consent: `Når du reserverer, godtar du <a href="${PRIVACY_URL}?lang=nb" target="_blank" rel="noopener">personvernerklæringen</a>.`, book: 'Reserver bord',
    qX: 'Bordet er reservert', subX: n => `Velkommen til ${n}. Vi gleder oss til å se dere.`, ref: 'Referanse',
    refHelp: 'Oppgi referansen hvis du ringer oss om reservasjonen.', refHelpBare: 'Oppgi referansen hvis du tar kontakt om reservasjonen.',
    again: 'Reserver et bord til', by: 'Reservasjoner med Mise', priv: 'Personvern',
    eName: 'Skriv inn fornavn og etternavn.', eEmail: 'Sjekk e-postadressen.', ePhone: 'Sjekk mobilnummeret.',
    notFree: 'Denne tiden ble nettopp tatt. Velg en annen.', slow: 'For mange forsøk. Prøv igjen om litt.', robot: 'Vi fikk ikke sjekket at du ikke er en robot. Prøv igjen.',
    system: 'Noe gikk galt. Prøv igjen om litt.', closed: 'Reservasjon på nett er ikke åpnet ennå.', site: u => `Denne nettsiden tar ikke imot reservasjoner ennå. Reserver her: ${u}`,
    choice: 'Valget passer ikke lenger. Velg på nytt.',
    nope: 'Denne reservasjonssiden finnes ikke.', nopeSub: 'Sjekk lenken, eller ta kontakt med stedet du vil reservere hos.',
    again2: 'Prøv igjen', callUs: p => `Ring oss på ${p}.`, mailSubject: 'Forespørsel om bordreservasjon',
    title: n => `Reserver bord · ${n}`,
    /* OB7: the confirmation line on the done page, and the change-or-cancel page (design-spec-ob7.md §7) */
    sent: e => `Vi har sendt en bekreftelse til ${e}.`,
    mTitle: n => `Endre eller avbestill · ${n}`, mQ: 'Endre eller avbestill', mSub: 'Vil du endre? Avbestill og reserver på nytt.', mCancel: 'Avbestill bordet',
    mAsk: 'Avbestille bordet?', mAskSub: 'Bordet blir ledig for andre med en gang. Dette kan ikke angres.', mKeep: 'Nei, behold bordet', mYes: 'Ja, avbestill',
    mDone: 'Bordet er avbestilt', mDoneSub: 'Takk for at du sa fra. Velkommen tilbake en annen gang.', mWhen: (d, h) => `Avbestilt ${d} kl.\u00A0${h}.`, mNew: 'Reserver et nytt bord', mOne: 'Reserver et bord',
    mComing: 'Takk, vi har notert at dere kommer.', mComingTom: 'Vi gleder oss til å se dere i morgen.', mComingSub: 'Vi gleder oss til å se dere.', mAgain: 'Dere har sagt at dere kommer.',
    mPast: 'Denne reservasjonen er passert', mPastSub: 'Takk for besøket. Velkommen tilbake!', mGone: 'Denne reservasjonen er avbestilt', mGoneSub: d => `Den ble avbestilt ${d}. Bordet er ledig for andre.`,
    mMissing: 'Vi finner ikke reservasjonen', mMissingPhone: p => `Lenken kan være gammel. Ring oss på ${p}, så hjelper vi deg.`, mMissingNone: n => `Ta kontakt med ${n}.`,
    mBy: n => `Reservert av ${n}.`, mMsg: 'Din melding', qo: ['«', '»'], mComingFail: 'Vi fikk ikke notert svaret. Prøv igjen om litt.',
  },
  en: {
    htmlLang: 'en', other: 'Norsk', yours: 'Your booking', g: 'Guests', d: 'Date', t: 'Time',
    kids: 'Children count as guests too.', fewer: 'Fewer guests', more: 'More guests',
    gN: n => n + (n === 1 ? '\u00A0guest' : '\u00A0guests'),
    bigQ: n => `More than\u00A0${n}?`, bigCall: p => `Call ${p}`, bigMail: 'Email us',
    back: 'Back',
    qC: 'What would you like to book?', subC: 'A table when it suits you, or one of our events.', nextC: 'Next', tbl: 'Table', fullC: 'Full', everyDay: 'Every day', range: (a, b) => `${a}–${b}\u00A0guests`,
    bookEv: n => `Book ${n}`, endedPast: n => `${n} is over for this year.`, endedOff: n => `${n} isn't open for booking right now.`, endedSub: n => `You can still book a table or see other events at ${n}.`, endedBtn: n => `Book at ${n}`, atTime: 'at',
    qW: 'When would you like to come?', subW: 'Grey days have no free table for that many guests.', wd: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    nextW: 'Next: choose a time', qT: 'Choose a time', subT: (d, g) => `${d} · ${g}`, nextT: 'Next: your details',
    noDays: m => `No free days in ${m}.`, see: m => `See ${m}`,
    aQ: 'No free tables this day', aSub: 'Everything is booked for that many guests.', aBtn: d => `See times on ${d}`, aOther: 'Choose another day',
    cQ: n => `${n} is fully booked`, cSub: 'There are no places left this evening.', cBtn: d => `See ${d}`, cBook: n => `Book a table at ${n}`,
    qD: 'Your details', subD: n => `${n} uses them for this booking only.`, first: 'First name', last: 'Last name', mob: 'Mobile', mail: 'Email',
    note: n => `Message to ${n} (optional)`,
    consent: `By booking you accept the <a href="${PRIVACY_URL}?lang=en" target="_blank" rel="noopener">privacy notice</a>.`, book: 'Book table',
    qX: 'Your table is booked', subX: n => `Welcome to ${n}. We look forward to seeing you.`, ref: 'Reference',
    refHelp: 'Give this reference if you call us about the booking.', refHelpBare: 'Give this reference if you contact us about the booking.',
    again: 'Book another table', by: 'Bookings by Mise', priv: 'Privacy',
    eName: 'Enter your first and last name.', eEmail: 'Check the email address.', ePhone: 'Check the mobile number.',
    notFree: 'That time was just taken. Please choose another.', slow: 'Too many tries. Try again in a moment.', robot: "We couldn't check that you're not a robot. Please try again.",
    system: 'Something went wrong. Try again in a moment.', closed: 'Online booking is not open yet.', site: u => `This website can't take bookings yet. Book here: ${u}`,
    choice: 'That choice no longer fits. Please choose again.',
    nope: "This booking page doesn't exist.", nopeSub: 'Check the link, or contact the place you want to book with.',
    again2: 'Try again', callUs: p => `Call us on ${p}.`, mailSubject: 'Table request',
    title: n => `Book a table · ${n}`,
    sent: e => `We have sent a confirmation to ${e}.`,
    mTitle: n => `Change or cancel · ${n}`, mQ: 'Change or cancel', mSub: 'Want to change? Cancel and book again.', mCancel: 'Cancel the table',
    mAsk: 'Cancel the table?', mAskSub: 'The table is free for others at once. This can’t be undone.', mKeep: 'No, keep the table', mYes: 'Yes, cancel',
    mDone: 'Your table is cancelled', mDoneSub: 'Thank you for letting us know. Welcome back another time.', mWhen: (d, h) => `Cancelled on ${d} at\u00A0${h}.`, mNew: 'Book a new table', mOne: 'Book a table',
    mComing: 'Thanks, we’ve noted that you’re coming.', mComingTom: 'We look forward to seeing you tomorrow.', mComingSub: 'We look forward to seeing you.', mAgain: 'You’ve told us you’re coming.',
    mPast: 'This booking has passed', mPastSub: 'Thank you for your visit. Welcome back!', mGone: 'This booking is cancelled', mGoneSub: d => `It was cancelled on ${d}. The table is free for others.`,
    mMissing: 'We can’t find this booking', mMissingPhone: p => `The link may be old. Call us on ${p} and we will help.`, mMissingNone: n => `Contact ${n}.`,
    mBy: n => `Booked by ${n}.`, mMsg: 'Your message', qo: ['“', '”'], mComingFail: 'We couldn’t save your answer. Try again in a moment.',
  },
};

/* ------------------------------------------------------------------ the flow, one function for page, box and iframe
   host: the element or ShadowRoot to draw in.  opts: { page: owns the document (title, history, saved language),
   doc: may set <html lang> and the title, embed: the website box or the iframe (no page chrome, no language button),
   lang: 'nb'|'en', frame: it is the iframe (posts its height) } */
function mount(host, slug, opts) {
opts = opts || {};
const embed = !!opts.embed;
const mb = document.createElement('div'); mb.className = 'mb'; if (embed) mb.dataset.embed = '';
const app = document.createElement('div'); app.className = 'mbi'; mb.appendChild(app); host.appendChild(mb);
/* ------------------------------------------------------------------ small helpers */
const $ = (s, r) => (r || mb).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* the page's own tokens, read from CSS so no timing is typed in JS ('280ms' -> 280) */
const cs = () => getComputedStyle(mb);
const tok = n => parseFloat(cs().getPropertyValue(n)) || 0;
const ease = n => cs().getPropertyValue(n).trim() || 'ease';
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

/* the card height glides (phone and mid only: in the wide layout the card has a fixed height, so nothing can jump).
   fn() makes the DOM change; glide measures the stage before and after and animates the height between them (Web Animations,
   calm 280 ms, the "move" easing). A second change in the middle of a glide starts from where the first one visibly is. */
let inGlide = false;
function glide(fn) {
  const st = reduced || MODE === 'wide' || inGlide ? null : $('.stage');
  if (!st) { fn(); return; }
  const h0 = st.getBoundingClientRect().height;
  if (st._glide) { st._glide.cancel(); st._glide = null; st.style.overflow = ''; }
  inGlide = true;
  try { fn(); } finally { inGlide = false; }
  const h1 = st.getBoundingClientRect().height;
  if (Math.abs(h1 - h0) < 1) return;
  st.style.overflow = 'clip';
  const a = st.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: tok('--m-calm'), easing: ease('--e-move') });
  st._glide = a;
  const end = () => { if (st._glide === a) { st._glide = null; st.style.overflow = ''; } };
  a.onfinish = end; a.oncancel = end;
}

/* an element that is leaving (the old step, a note) stays for one short fade as a "ghost": taken out of the flow at exactly the
   place it was, made inert, then removed. The new content is already in place, so nothing waits and nothing flickers. */
function retire(el, cls) {
  if (!el) return;
  if (reduced || !el.isConnected) { el.remove(); return; }
  const L = el.offsetLeft, T = el.offsetTop, W = el.offsetWidth, H = el.offsetHeight;
  el.inert = true; el.setAttribute('aria-hidden', 'true');
  [el, ...el.querySelectorAll('[id],[data-act],[data-f],[data-ts]')].forEach(n => ['id', 'data-act', 'data-f', 'data-ts'].forEach(a => n.removeAttribute(a)));
  el.classList.remove('note-o', 'note-i', 'in-s', 'in-f', 'in-u', 'step-in', 'arrive', 'note-in', 'go-f', 'go-b');
  Object.assign(el.style, { left: L + 'px', top: T + 'px', width: W + 'px', height: H + 'px' });
  el.classList.add('ghost', ...cls.split(' '));
  const rm = () => el.remove();
  el.addEventListener('animationend', e => { if (e.target === el) rm(); });
  setTimeout(rm, tok('--m-calm') + 100); /* safety: never leave a ghost behind */
}

/* a chosen day or time settles once (the colour change itself is the CSS transition) */
function settle(b) { /* (2026-12-11, motion rules) a picked day or time only changes colour, like a picked card: no pop */ }

/* the guest number rolls: dir +1 = up (plus), -1 = down (minus). The old number leaves while the new one comes in, in the same grid cell, so the width never changes. */
const gWord = n => '\u00A0' + t().gN(n).split('\u00A0').slice(1).join('\u00A0'); // (only the number rolls; the word stays still)
function rollNum(n, dir) {
  const w = $('#gnum .gn-w'); if (w) w.textContent = gWord(n);
  const b = $('#gnum .gn-n'); if (!b) return; const text = String(n);
  if (reduced) { b.innerHTML = `<span class="rn">${text}</span>`; return; }
  const cur = [...b.querySelectorAll('.rn')], old = cur[cur.length - 1];
  cur.slice(0, -1).forEach(e => e.remove());
  const dy = dir > 0 ? 'dy-u' : 'dy-d';
  const nu = document.createElement('span'); nu.className = `rn rn-in ${dy}`; nu.textContent = text; b.appendChild(nu);
  if (old) {
    old.className = `rn rn-out ${dy}`; old.setAttribute('aria-hidden', 'true');
    const rm = () => old.remove(); old.addEventListener('animationend', rm, { once: true }); setTimeout(rm, tok('--m-base') + 60);
  }
}

/* the Book button after a successful answer: spinner fades, a tick draws. Resolves when the tick is on screen. */
async function bookTick(btn) {
  if (!btn || reduced) return;
  btn.classList.add('is-done');
  btn.insertAdjacentHTML('beforeend', `<span class="bt-ic" aria-hidden="true">${I.check}</span>`);
  await wait(tok('--m-calm'));
}


const I = {
  ticket: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  globe: '<svg class="m-i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
  phone: '<svg class="m-i" viewBox="0 0 24 24"><path d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4z"/></svg>',
  minus: '<svg class="m-i" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  plus: '<svg class="m-i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg class="m-i" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg class="m-i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  check: '<svg class="m-i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  people: '<svg class="m-i" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.4c1.6.6 2.7 2.2 3 4.6"/></svg>',
};

/* dates are plain "YYYY-MM-DD" strings; the weekday and the names come from UTC so the guest's time zone never shifts a day */
const utc = d => new Date(d + 'T12:00:00Z');
const osloToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date());
const addDays = (d, n) => new Date(utc(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const addMonth = (m, n) => { const [y, mo] = m.split('-').map(Number), x = new Date(Date.UTC(y, mo - 1 + n, 1)); return x.toISOString().slice(0, 7); };
const locale = () => (S.lang === 'en' ? 'en-GB' : 'nb-NO');
const nbd = s => (S.lang === 'en' ? s.replace(/(\d+) (?=[A-Za-z])/, '$1\u00A0') : s.replace(/(\d+\.) /, '$1\u00A0')); /* no break inside a date (owner, 2026-12-11) */
const dateLong = d => nbd(new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(utc(d)));
const dateShort = d => { const x = new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(utc(d)); return S.lang === 'en' ? x.replace(/(\d+) /, '$1\u00A0') : x.replace(/ /g, '\u00A0'); };
const monthName = m => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', month: 'long' }).format(utc(m + '-01'));
const monthHead = m => { const s = new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(utc(m + '-01')); return s[0].toUpperCase() + s.slice(1); };

/* ------------------------------------------------------------------ the one server call */
async function api(action, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ place: S.slug, action, ...body }), signal: ctl.signal });
    const j = await r.json().catch(() => null);
    if (!j) return { error: r.status === 404 ? 'place' : 'system' };
    return j;
  } catch (e) { return { error: 'system' }; } finally { clearTimeout(t); }
}

/* ------------------------------------------------------------------ state */
const MKEY = !embed && /^[A-Za-z0-9_-]{32}$/.test(opts.b || '') ? opts.b : ''; /* a secret in the link: this is the change-or-cancel page */
const S = {
  manage: !!MKEY, m: null, ms: '', comingFail: false, cancelledAt: '',
  lang: opts.lang === 'en' ? 'en' : 'nb', slug: slug || '', place: null, cards: [], open: true, phone: '', email: '', photo: '', photoBad: false, first: null, mail: false,
  card: 1, ev: null, evSlug: String(opts.event || '').toLowerCase(), choice: false, logo: '', pnote: '', ended: null,
  state: 'loading', // loading | page | nope | fail | ended
  step: 'when', guests: 2, min: 1, max: 8,
  month: '', date: '', time: '', days: null, times: null, waitMonth: false, waitDay: false,
  form: { first: '', last: '', code: '+47', phone: '', email: '', note: '' }, errs: {}, note: '', busy: false, ref: '',
  monthCache: new Map(), dayCache: new Map(), seqM: 0, seqD: 0,
};
let MODE = '';
/* the layout follows the width of what we sit in: the window for the page, the box itself for the website box and the iframe */
const widthNow = () => (embed ? mb.clientWidth : innerWidth);
const modeNow = () => { const w = widthNow(); return !w ? (MODE || 'wide') : w <= 600 ? 'phone' : w <= 1017 ? 'mid' : 'wide'; };

/* ------------------------------------------------------------------ accent: the location's colour, darkened until white on it reaches 4.5:1 */
const hexRgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const mixTo = (c, to, t) => c.map((v, i) => Math.round(v + (to[i] - v) * t));
const css = c => 'rgb(' + c.join(',') + ')';
function applyAccent(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return;
  const st = mb.style, cs = getComputedStyle(mb);
  const ink = hexRgb(cs.getPropertyValue('--c-ink').trim()), white = [255, 255, 255];
  const a500 = hexRgb(hex);
  const a100 = mixTo(a500, white, .76);
  let k6 = .33, a600 = mixTo(a500, ink, k6);
  while ((ratio(a600, a100) < 4.5 || ratio(a600, white) < 4.5) && k6 < 1) { k6 += .05; a600 = mixTo(a500, ink, k6); }
  let k = 0, main = a500.slice();
  while (ratio(white, main) < 4.5 && k < 1) { k += .05; main = mixTo(a500, ink, k); }
  st.setProperty('--c-a50', css(mixTo(a500, white, .85))); st.setProperty('--c-a100', css(a100)); st.setProperty('--c-a200', css(mixTo(a500, white, .58)));
  st.setProperty('--c-a300', css(mixTo(a500, white, .36))); st.setProperty('--c-a400', css(mixTo(a500, white, .15)));
  st.setProperty('--c-a500', css(a500)); st.setProperty('--c-a600', css(a600));
  st.setProperty('--c-main', css(main)); st.setProperty('--c-main-hover', css(mixTo(a500, ink, Math.min(1, k + .15))));
}

/* ------------------------------------------------------------------ pieces of markup */
const t = () => T[S.lang];
const name = () => S.place ? S.place.name : '';
const telHref = p => 'tel:' + String(p).replace(/[^\d+]/g, '');
const addrHTML = a => { a = String(a || ''); const i = a.lastIndexOf(','); return i < 0 ? `<span class="nb">${esc(a)}</span>` : `${esc(a.slice(0, i + 1))} <span class="nb">${esc(a.slice(i + 1).trim())}</span>`; };
const hasPhoto = () => !!S.photo && !S.photoBad;
const evWhen = () => { /* "fre. 11. og 18. des. kl. 19.00" / "hver torsdag kl. 18.30" from the event card */
  const e = S.ev && S.ev.ev; if (!e) return '';
  const L = locale(), hm = x => (S.lang === 'nb' ? String(x).replace(':', '.') : x), at = `${t().atTime} ${hm(e.start)}`;
  if (e.kind === 'weekly') { const ds = e.days.map(d => new Date(Date.UTC(2024, 0, d)).toLocaleDateString(L, { weekday: 'long', timeZone: 'UTC' })); return `${S.lang === 'nb' ? 'hver' : 'every'} ${ds.join(', ')} ${at}`; }
  const xs = e.dates.map(d => new Date(d + 'T12:00:00')); if (!xs.length) return at;
  const day = x => x.toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/ /g, '\u00A0');
  return `${xs.length > 2 ? xs.slice(0, 2).map(day).join(', ') + ' …' : xs.map(day).join(S.lang === 'nb' ? ' og ' : ' and ')} ${at}`;
};
const topHTML = (part) => (((S.logo && part !== 'note') || ((S.pnote || (S.ev && S.ev.text)) && part !== 'logo'))) ? `<div class="pg-top">${S.logo && part !== 'note' ? `<img class="pg-logo" src="${esc(S.logo)}" alt="${esc(name())}">` : ''}${(S.pnote || (S.ev && S.ev.text)) && part !== 'logo' ? `<div class="pg-note">${S.pnote ? `<p>${esc(S.pnote).replace(/\n/g, '<br>')}</p>` : ''}${S.ev && S.ev.text ? `<p class="ev"><b>${esc(S.ev.name)}.</b> ${esc(S.ev.text)}</p>` : ''}</div>` : ''}</div>` : '';
const headName = () => S.ev ? `<h1 class="name">${esc(S.ev.name)}</h1><div class="evplace">${esc(name())}</div>` : `<h1 class="name">${esc(name())}</h1>`;
const choiceBody = () => `<div class="cho" role="radiogroup" aria-label="${esc(t().qC)}">${S.cards.map(c => {
  const sub = c.ev ? (() => { const keep = S.ev; S.ev = c; const w = evWhen(); S.ev = keep; const v = w.replace(/ (kl\.|at) .*$/, ''); return v.charAt(0).toUpperCase() + v.slice(1); })() /* (a card line starts with a capital, like "Alle dager") */ : t().everyDay, img = c.image || (c.id === 1 ? S.photo : '');
  return `<button type="button" class="cho-r" role="radio" aria-checked="${S.card === c.id}" data-act="pick" data-c="${c.id}"${c.full ? ' disabled aria-disabled="true"' : ''}>${img ? `<img class="cho-th" src="${esc(img)}" alt="">` : `<span class="cho-th none"></span>`}<span class="cho-t"><b>${esc(c.id === 1 ? t().tbl : c.name)}</b>${c.full ? `<small>${esc(t().fullC)}</small>` : `<small>${esc(sub)}</small><small>${esc(t().range(c.min, c.max))}</small>`}</span><i class="cho-dot" aria-hidden="true"></i></button>`; }).join('')}</div>`;
function endedBody() {
  const e = S.ended || {};
  return `<div class="end-c"><span class="end-ic">${I.ticket}</span><div class="end-q">${esc(e.why === 'off' ? t().endedOff(e.name || '') : t().endedPast(e.name || ''))}</div><div class="end-sub">${esc(t().endedSub(name()))}</div><a class="m-btn main" href="/${encodeURIComponent(S.slug)}?lang=${S.lang}">${esc(t().endedBtn(name()))}</a></div>`;
}
const photoHTML = () => hasPhoto() ? `<img class="photo" src="${esc(S.photo)}" alt="" decoding="async">` : '';
const telHTML = () => S.phone ? `<a class="tel" href="${esc(telHref(S.phone))}">${I.phone}${esc(S.phone)}</a>` : '';
const langBtn = cls => embed ? '' : `<button class="lang ${cls || ''}" data-act="lang" type="button">${I.globe}${t().other}</button>`;
const footHTML = () => `<footer class="foot-line">${t().by}<span class="dot">·</span><a href="${PRIVACY_URL}?lang=${S.lang}" target="_blank" rel="noopener">${t().priv}</a></footer>`;

const orderI = { when: 0, time: 1, details: 2, done: 3 };
function summaryVals() {
  if (S.manage && S.m) { const m = S.m; return [[t().g, t().gN(m.guests), false, ''], [t().d, MODE === 'wide' ? dateLong(m.date) : dateShort(m.date), false, ''], [t().t, m.time, false, '']]; }
  const at = orderI[S.step];
  const g = t().gN(S.guests), d = at >= 0 && S.date ? (MODE === 'wide' ? dateLong(S.date) : dateShort(S.date)) : '', tm = at >= 1 && S.date && S.time ? S.time : '';
  const can = [at >= 1 && at < 3, at >= 1 && at < 3 && !!d, at >= 2 && at < 3 && !!tm];
  const to = ['when', 'when', 'time'];
  return [[t().g, g, can[0], to[0]], [t().d, d, can[1], to[1]], [t().t, tm, can[2], to[2]]];
}
const valHTML = v => v[1] ? (v[2] ? `<button class="sv" type="button" data-act="goto" data-to="${v[3]}">${esc(v[1])}</button>` : esc(v[1])) : '–';
const vAttr = v => `data-v="${esc(v[1] || '')}" data-c="${v[2] ? '1' : ''}"`;
function sumHTML() {
  const rows = summaryVals().map(v => `<div class="sum-r"><span>${v[0]}</span><b class="${v[1] ? '' : 'none'}" ${vAttr(v)}>${valHTML(v)}</b></div>`).join('');
  return `<div class="sum-l">${t().yours}</div>${rows}`;
}
function stripHTML() {
  return summaryVals().map(v => `<div><span>${v[0]}</span><b class="${v[1] ? '' : 'none'}" ${vAttr(v)}>${valHTML(v)}</b></div>`).join('');
}

/* ---- the steps' bodies */
/* the large-group line under the Guests field: only at the maximum; a tel: link, else a mailto: link, else the children line stays */
function helpHTML() {
  const n = S.max;
  if (S.guests >= n && S.phone) return `${t().bigQ(n)} <a class="nb" href="${esc(telHref(S.phone))}">${esc(t().bigCall(S.phone.replace(/ /g, '\u00A0')))}</a>`;
  if (S.guests >= n && S.email) return `${t().bigQ(n)} <a class="nb" href="mailto:${esc(S.email)}?subject=${encodeURIComponent(t().mailSubject)}">${t().bigMail}</a>`;
  return t().kids;
}
function guestsField() {
  return `<div class="gf-c"><div class="gf" role="group" aria-label="${t().g}"><div class="gf-v"><span>${t().g}</span><b id="gnum" aria-live="polite"><span class="gn-n"><span class="rn">${S.guests}</span></span><span class="gn-w">${gWord(S.guests)}</span></b></div><button type="button" data-act="minus" aria-label="${t().fewer}" ${S.guests <= S.min ? 'disabled' : ''}>${I.minus}</button><button type="button" data-act="plus" aria-label="${t().more}" ${S.guests >= S.max ? 'disabled' : ''}>${I.plus}</button></div><div class="m-help gf-help" id="ghelp">${helpHTML()}</div></div>`;
}
function calHTML() {
  const [y, m] = S.month.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, today = osloToday();
  const set = new Set(S.days || []);
  let h = t().wd.map(w => `<i>${w}</i>`).join('') + '<span></span>'.repeat(lead);
  for (let d = 1; d <= n; d++) {
    const iso = `${S.month}-${String(d).padStart(2, '0')}`;
    h += `<button type="button" data-act="day" data-d="${iso}" class="${iso === today ? 'today' : ''} ${iso === S.date ? 'on' : ''}" ${set.has(iso) ? '' : 'disabled'} ${iso === S.date ? 'aria-pressed="true"' : ''}>${d}</button>`;
  }
  const minM = osloToday().slice(0, 7), maxM = addDays(osloToday(), 366).slice(0, 7);
  const head = `<div class="cal-h"><b>${monthHead(S.month)}</b><div class="arr"><button type="button" class="m-ibtn m-ibtn--quiet m-ibtn--s" data-act="prev" aria-label="‹" ${S.month <= minM ? 'disabled' : ''}>${I.left}</button><button type="button" class="m-ibtn m-ibtn--quiet m-ibtn--s" data-act="next" aria-label="›" ${S.month >= maxM ? 'disabled' : ''}>${I.right}</button></div></div>`;
  const none = S.days && !S.days.length && !S.waitMonth;
  const nextM = addMonth(S.month, 1);
  const msg = none ? `<div class="noday">${t().noDays(monthName(S.month))}${S.month < maxM ? ` <button type="button" data-act="next">${t().see(monthName(nextM))}</button>` : ''}</div>` : '';
  return head + `<div class="cal">${h}</div>` + msg;
}
/* the time step: a grid of times, or one quiet message when there is nothing to pick (a: no free times that day, c: the event is full) */
const isMsg = () => !!(S.date && S.times && !S.times.length && !S.waitDay);
const nextFree = () => (S.days || []).find(d => d > S.date) || '';
function msgHTML() {
  const nx = nextFree(), blk = (ic, q, sub, btn) => `<div class="msg"><div class="end-c"><span class="end-ic">${ic}</span><div class="end-q">${q}</div><div class="end-sub">${sub}</div>${btn}</div></div>`;
  if (S.ev) return blk(I.ticket, esc(t().cQ(S.ev.name)), t().cSub, nx ? `<button type="button" class="m-btn main" data-act="msg-day">${esc(t().cBtn(dateLong(nx)))}</button>` : `<a class="m-btn main" href="/${encodeURIComponent(S.slug)}?lang=${S.lang}">${esc(t().cBook(name()))}</a>`);
  return blk(I.cal, t().aQ, t().aSub, `<button type="button" class="m-btn main" data-act="${nx ? 'msg-day' : 'msg-back'}">${esc(nx ? t().aBtn(dateLong(nx)) : t().aOther)}</button>`);
}
function timesHTML() {
  if (S.times && S.times.length) return `<div class="times">${S.times.map(x => `<button type="button" data-act="time" data-t="${x}" class="${x === S.time ? 'on' : ''}" ${x === S.time ? 'aria-pressed="true"' : ''}>${x}</button>`).join('')}</div>`;
  return isMsg() ? msgHTML() : '<div class="times"></div>';
}
function whenBody() {
  return `<div class="d1">${guestsField()}<div id="calcol" class="calcol${S.waitMonth ? ' wait' : ''}">${calHTML()}</div></div>`;
}
function timeBody() {
  return `<div id="timecol" class="timecol${S.waitDay ? ' wait' : ''}">${timesHTML()}</div>`;
}
const err = k => S.errs[k] ? `<span class="m-help m-help--bad herr">${S.errs[k]}</span>` : '';
function detailsBody() {
  const f = S.form, ph = MODE === 'phone' ? 'p-w' : '';
  const inp = (key, ac, type, extra) => `<input class="m-input ${S.errs[key === 'first' || key === 'last' ? 'name' : key] ? 'is-error' : ''}" data-f="${key}" type="${type || 'text'}" value="${esc(f[key])}" autocomplete="${ac}" ${extra || ''}>`;
  return `<div class="form">
    <label class="m-field"><span class="m-label">${t().first}</span>${inp('first', 'given-name')}</label>
    <label class="m-field"><span class="m-label">${t().last}</span>${inp('last', 'family-name')}${err('name')}</label>
    <label class="m-field ${ph}"><span class="m-label">${t().mob}</span><div class="ph"><input class="m-input ${S.errs.phone ? 'is-error' : ''}" data-f="code" type="tel" value="${esc(f.code)}" autocomplete="tel-country-code" inputmode="tel" aria-label="+47"><input class="m-input ${S.errs.phone ? 'is-error' : ''}" data-f="phone" type="tel" value="${esc(f.phone)}" autocomplete="tel-national" inputmode="tel"></div>${err('phone')}</label>
    <label class="m-field ${ph}"><span class="m-label">${t().mail}</span>${inp('email', 'email', 'email', 'inputmode="email" autocapitalize="off" spellcheck="false"')}${err('email')}</label>
    <label class="m-field w"><span class="m-label">${t().note(esc(name()))}</span><textarea class="m-input m-input--area" data-f="note" maxlength="400" rows="3">${esc(f.note)}</textarea></label>
    <div class="consent w">${t().consent}</div>
    <input class="hp" type="text" name="website" data-f="website" tabindex="-1" autocomplete="off" aria-hidden="true" value="">
  </div><div class="ts" data-ts></div>`;
}
function doneBody() {
  const ref = S.ref ? `<div class="ref-box"><div class="ref-l">${t().ref}</div><div class="ref">${esc(S.ref)}</div><div class="ref-help">${S.phone ? t().refHelp : t().refHelpBare}</div></div>` : '';
  const sent = S.mail && S.form.email.trim() ? `<div class="q-sub conf">${t().sent(`<span class="nb">${esc(S.form.email.trim())}</span>`)}</div>` : ''; /* only when a mail really goes out (Mise's own system) */
  return `<div class="done-c"><div class="tick">${I.check}</div><div class="q">${t().qX}</div><div class="q-sub">${t().subX(esc(name()))}</div>${sent}${ref}</div>`;
}
function closedBody() {
  return `<div class="closed-c"><div class="big">${I.people}<div>${S.phone ? `<b>${t().closed}</b> ${t().callUs(`<a class="nb" href="${esc(telHref(S.phone))}">${esc(S.phone)}</a>`)}` : `<b>${t().closed}</b>`}</div></div></div>`;
}

const STEPS = () => ({
  choice: { q: t().qC, sub: t().subC, body: choiceBody(), main: t().nextC, back: false },
  when: { q: t().qW, sub: S.ev ? `${esc(S.ev.name)}: ${esc(evWhen())}` : t().subW, body: whenBody(), main: t().nextW, back: S.choice },
  time: { q: t().qT, sub: S.date ? t().subT(dateLong(S.date).replace(/^./, c => c.toUpperCase()), t().gN(S.guests)) : '', body: timeBody(), main: t().nextT, back: true },
  details: { q: t().qD, sub: t().subD(esc(name())), body: detailsBody(), main: S.ev ? t().bookEv(S.ev.name) : t().book, back: true },
  done: { done: true, body: doneBody(), main: t().again, back: false },
}[S.step]);

/* ---- OB7: the change-or-cancel page (book.miseteams.no/<slug>?b=<secret>), design-spec-ob7.md §1.3. Same frame as the booking page;
   only the head, the content and the buttons change by state: view | asked | done | coming | again | past | gone | missing */
const osloDay = iso => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date(iso));
const osloHM = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const glue = (x, max = 24) => (x.length <= max ? x.replace(/ /g, '\u00A0') : x.replace(/ (?=[^ ]+$)/, '\u00A0'));
function refBox(help, withMsg) {
  const m = S.m;
  return `<div class="ref-box"><div class="ref-l">${t().ref}</div><div class="ref">${esc(m.ref)}</div>${help ? `<div class="ref-help">${help}</div>` : ''}${withMsg && m.note ? `<div class="box-sep"></div><div class="box-l">${t().mMsg}</div><div class="box-t">${t().qo[0]}${esc(m.note)}${t().qo[1]}</div>` : ''}</div>`;
}
function mSt() {
  const m = S.m, by = m.by ? t().mBy(esc(glue(m.by))) : '', stack = x => `<div class="stack">${x}</div>`, tick = `<div class="tick">${I.check}</div>`;
  const when = m.cancelled_at || S.cancelledAt;
  switch (S.ms) {
    case 'asked': return { q: t().mAsk, sub: t().mAskSub, body: stack(refBox(by, true)) };
    case 'done': return { done: true, body: `<div class="done-c">${tick}<div class="q">${t().mDone}</div><div class="q-sub">${t().mDoneSub}</div>${stack(refBox(t().mWhen(dateLong(osloDay(S.cancelledAt)), osloHM(S.cancelledAt))))}</div>` };
    case 'coming': return { done: true, body: `<div class="done-c">${tick}<div class="q">${t().mComing}</div><div class="q-sub">${m.date === addDays(osloToday(), 1) ? t().mComingTom : t().mComingSub}</div>${stack(refBox(S.phone ? t().refHelp : t().refHelpBare) + (S.comingFail ? `<div class="help">${t().mComingFail}</div>` : `<div class="help">${t().mSub}</div>`))}</div>` };
    case 'again': return { q: t().mAgain, sub: t().mComingSub, body: stack(refBox(by)) };
    case 'past': return { q: t().mPast, sub: t().mPastSub, body: stack(refBox(by)) };
    case 'gone': return { q: t().mGone, sub: t().mGoneSub(dateLong(osloDay(when || new Date().toISOString()))), body: stack(refBox(by)) };
    case 'missing': return { q: t().mMissing, sub: S.phone ? t().mMissingPhone(`<a class="nb" href="${esc(telHref(S.phone))}">${esc(S.phone.replace(/ /g, '\u00A0'))}</a>`) : t().mMissingNone(esc(glue(name()))), body: '' };
    default: return { q: t().mQ, sub: t().mSub, body: stack(refBox(by, true)) };
  }
}
function mActs() {
  const l = MODE === 'wide' ? ' m-btn--l' : '', g = MODE === 'wide' ? '<span class="grow"></span>' : '';
  const btn = (act, label, cls, extra) => `<button type="button" class="m-btn${cls ? ' ' + cls : ''}${l} main${S.busy && act === 'm-yes' ? ' is-loading' : ''}" data-act="${act}" ${extra || ''}>${label}</button>`;
  const fresh = S.open ? btn('m-new', S.ms === 'missing' ? t().mOne : t().mNew) : '';
  if (S.ms === 'asked') return `<button type="button" class="m-btn m-btn--soft${l}" data-act="m-keep" ${S.busy ? 'disabled' : ''}>${t().mKeep}</button>${g}${btn('m-yes', t().mYes, 'm-btn--danger', S.busy ? 'aria-busy="true"' : '')}`;
  if (S.ms === 'done' || S.ms === 'past' || S.ms === 'gone' || S.ms === 'missing') return g + fresh;
  if (S.ms === 'coming' && S.comingFail) return g + btn('m-retry', t().again2, 'm-btn--soft');
  return g + btn('m-ask', t().mCancel, 'm-btn--soft');
}
async function loadManage() {
  const j = await api('manage', { b: MKEY });
  if (j.error === 'place' || (!j.error && !j.name)) return 'nope';
  if (j.error || !j.state) return 'fail';
  S.m = j; S.place = j; S.phone = String(j.phone || '').trim(); S.email = String(j.email || '').trim(); S.photo = String(j.photo || '').trim();
  S.open = j.open !== false; S.mail = true; applyAccent(j.accent);
  if (!opts.langSet && (j.lang === 'en' || j.lang === 'nb')) S.lang = j.lang;
  const a = opts.a, st = j.state;
  S.ms = j.state === 'missing' ? 'missing' : st === 'gone' ? 'gone' : st === 'past' ? 'past' : a === 'cancel' ? 'asked' : a === 'coming' ? (j.coming ? 'again' : 'coming') : 'view';
  return 'page';
}
async function saveComing() {
  const r = await api('coming', { b: MKEY });
  if (r.error === 'past' || r.error === 'gone') { const x = await loadManage(); if (x === 'page') render(false); return; }
  S.comingFail = !r.ok; render(false);
}
/* a change of state that keeps the card still: the head and the buttons cross-fade, nothing else moves */
function paintM(focusKeep) {
  const h = $('#mhead'), a = $('#acts'), st = mSt();
  if (!h || st.done || !a) { render(true); return; }
  h.innerHTML = `<div class="q">${st.q}</div>${st.sub ? `<div class="q-sub">${st.sub}</div>` : ''}`; a.innerHTML = mActs();
  if (!reduced) [h, a].forEach(e => { e.classList.remove('step-in'); void e.offsetWidth; e.classList.add('step-in'); });
  paintNote();
  if (focusKeep) { const k = $('[data-act=m-keep]'); if (k) k.focus({ preventScroll: true }); }
}
async function mCancel() {
  if (S.busy) return;
  S.busy = true; S.note = ''; paintChrome(); paintNote();
  const r = await api('cancel', { b: MKEY });
  S.busy = false;
  if (r.ok) { S.cancelledAt = new Date().toISOString(); S.ms = 'done'; render(true); return; }
  if (r.error === 'past' || r.error === 'gone' || r.error === 'missing') { const x = await loadManage(); if (x === 'page') { render(true); return; } }
  S.note = t().system; paintChrome(); paintNote();
}
function mNew() {
  const m = S.m || {};
  try { if (m.g_first) sessionStorage.setItem(LS_FILL, JSON.stringify({ first: m.g_first || '', last: m.g_last || '' })); } catch (e) { /* private mode */ }
  location.href = `/mise-book-test/${encodeURIComponent(S.slug)}?lang=${S.lang}`;
}

const noteHTML = cls => S.note ? `<div class="m-note m-note--bad ${cls}" role="alert" data-k="${esc(S.note)}">${S.note}</div>` : '';
function actsInner() {
  if (S.manage) return mActs();
  if (!S.open) return '';
  const st = STEPS(), l = MODE === 'wide' ? ' m-btn--l' : '';
  const off = (S.step === 'time' && !S.time) || (S.step === 'when' && !S.date);
  if (S.step === 'choice') return `<span class="grow"></span><button type="button" class="m-btn${l} main" data-act="main">${st.main}</button>`;
  const back = st.back ? `<button type="button" class="m-btn m-btn--soft${l}" data-act="back">${t().back}</button>` : '';
  const main = `<button type="button" class="m-btn${l} main ${st.done ? 'm-btn--soft' : ''} ${S.busy ? 'is-loading' : ''}" data-act="main" ${off ? 'disabled' : ''} ${S.busy ? 'aria-busy="true"' : ''}>${st.main}</button>`;
  if (S.step === 'time' && isMsg()) return back; /* a message holds the one action, so the row keeps only Back */
  return back + (MODE === 'wide' ? '<span class="grow"></span>' : '') + main;
}

/* ------------------------------------------------------------------ render */
let firstPaint = true, shown = '';
function render(anim) {
  const hadNote = !!document.querySelector('.pg-note'); queueMicrotask(() => { if (hadNote) document.querySelectorAll('.pg-note').forEach(n => { n.style.animation = 'none'; }); }); // (only a note that APPEARS fades in; a re-drawn one stays still)
  const prevMode = mb.dataset.mode;
  MODE = modeNow();
  mb.dataset.mode = MODE;
  if (opts.doc) document.documentElement.lang = t().htmlLang;
  if (S.state === 'loading') { app.innerHTML = ''; return; }
  if (opts.doc) document.title = S.place ? (S.manage ? t().mTitle(S.place.name) : t().title(S.place.name)) : 'Mise';
  if (S.state === 'ended') {
    app.innerHTML = `${langBtn('lang-l')}${topHTML()}<main class="bk ${firstPaint ? 'fade-once' : ''} ended"><aside class="side">${photoHTML()}<h1 class="name">${esc(name())}</h1><div class="addr">${addrHTML(S.place.address)}</div>${telHTML()}</aside><section class="stage wstage"><div>${endedBody()}</div></section></main>${footHTML()}`;
    firstPaint = false; return;
  }
  if (S.state === 'nope' || S.state === 'fail') {
    const fail = S.state === 'fail';
    app.innerHTML = `${langBtn('lang-l')}<main class="calm fade-once"><div class="q">${fail ? t().system : t().nope}</div>${fail ? '' : `<div class="q-sub">${t().nopeSub}</div>`}${fail ? `<button type="button" class="m-btn" data-act="retry">${t().again2}</button>` : ''}</main>${footHTML()}`;
    mb.dataset.mode = 'wide';
    return;
  }
  const st = S.manage ? mSt() : S.open ? STEPS() : { q: t().qW, sub: '', body: closedBody() };
  const nosum = (S.manage && S.ms === 'missing') || (!S.manage && (S.step === 'choice' || (MODE !== 'wide' && (S.step === 'when' || S.step === 'time')))); /* phone and mid: the strip starts on Details (the heads already say guests and day) */
  const cls = (firstPaint ? 'fade-once' : '');
  const stageEl = anim && prevMode === MODE ? $('.stage') : null;
  const patch = !!(stageEl && stageEl.firstElementChild && (!!$('#sum, #strip') === !nosum));
  const stageIn = patch ? '' : [anim ? 'step-in' : '', st.done && (anim || firstPaint) ? 'arrive' : ''].filter(Boolean).join(' ');
  const head = st.done ? '' : `<div class="q">${st.q}</div>${st.sub ? `<div class="q-sub">${st.sub}</div>` : ''}`;
  const stageHTML = `<div class="${stageIn}">${S.manage ? `<div id="mhead">${head}</div>` : head}<div class="content" id="content">${st.body}</div></div>`;
  if (patch) swapStage(stageEl, stageHTML, !!st.done);
  else if (MODE === 'wide') {
    app.innerHTML = `${langBtn('lang-l')}${topHTML()}<main class="bk ${cls}"><aside class="side">${photoHTML()}${headName()}<div class="addr">${addrHTML(S.place.address)}</div>${telHTML()}${nosum ? '' : `<div class="sum" id="sum">${sumHTML()}</div>`}</aside>
      <section class="stage wstage">${stageHTML}${noteHTML('note-o')}<div class="acts" id="acts">${actsInner()}</div></section></main>${footHTML()}`;
  } else {
    app.innerHTML = `<div class="page ${cls}"><div class="scroll">${topHTML('logo')}
      <header class="head ${hasPhoto() ? '' : 'bare'}">${photoHTML()}<h1 class="name">${esc(S.ev ? S.ev.name : name())}</h1>${langBtn()}<div class="meta">${S.ev ? `<div class="evplace">${esc(name())}</div>` : ''}<div class="addr">${addrHTML(S.place.address)}</div>${telHTML()}</div></header>${topHTML('note')}
      ${nosum ? '' : `<div class="strip" id="strip">${stripHTML()}</div>`}
      <section class="stage">${stageHTML}${noteHTML('note-i')}</section>${footHTML()}</div>
      <div class="bar" id="acts">${actsInner()}</div></div>`;
  }
  firstPaint = false; shown = S.step; markWhen();
}

let fadeSame = false; /* a change inside one step (the message's "see times") cross-fades the whole content like a step */
function swapStage(stage, html, done) {
  const holder = document.createElement('div'); holder.innerHTML = html;
  const nc = holder.firstElementChild, oc = stage.firstElementChild;
  const a = orderI[shown], b = orderI[S.step];
  const dir = fadeSame ? 1 : a != null && b != null && shown !== 'done' ? Math.sign(b - a) : 0;
  const side = dir > 0 ? 'go-f' : 'go-b';
  const swap = () => {
    const ref = oc.nextSibling;
    retire(oc, (dir ? 'out-f' : 'out-u') + ' gs'); // (2026-12-11 owner: a step change is a plain cross-fade, no sideways slide)
    stage.insertBefore(nc, oc.isConnected ? oc : ref);
    if (done) nc.classList.add('arrive');
    else if (!reduced) nc.classList.add(dir ? 'in-f' : 'in-u');
    paintSum(); paintActs(true); paintNote();
  };
  if (dir) swap(); else glide(swap); // (2026-12-11 owner: "trembling" — a step change is one cross-fade; the height does not glide under it)
}
function paintSum() {
  const vals = summaryVals();
  [['#sum', sumHTML], ['#strip', stripHTML]].forEach(([sel, html]) => {
    const box = $(sel); if (!box) return;
    const rows = box.querySelectorAll(':scope > div:not(.sum-l)');
    if (rows.length !== vals.length) { box.innerHTML = html(); return; }
    vals.forEach((v, i) => {
      const bEl = rows[i].querySelector('b'), txt = v[1] || '', c = v[2] ? '1' : '';
      if (bEl.dataset.v === txt && bEl.dataset.c === c) return;
      const changed = bEl.dataset.v !== txt && !bEl.dataset.v; // (rises in only when it first appears: a value that just changes, like the guest count, swaps quietly)
      bEl.dataset.v = txt; bEl.dataset.c = c; bEl.className = txt ? '' : 'none'; bEl.innerHTML = valHTML(v);
      if (changed && !reduced) restart(bEl, 'val-in');
    });
  });
}
function paintActs(fade) {
  const a = $('#acts'); if (!a) return;
  const tmp = document.createElement('div'); tmp.innerHTML = actsInner();
  const o = [...a.children], n = [...tmp.children];
  const same = o.length === n.length && o.every((e, i) => e.tagName === n[i].tagName && e.dataset.act === n[i].dataset.act && e.innerHTML === n[i].innerHTML);
  if (!same) { a.innerHTML = tmp.innerHTML; return; } // (the buttons swap quietly; the step itself cross-fades)
  o.forEach((e, i) => { e.className = n[i].className; ['disabled', 'aria-busy'].forEach(at => { if (n[i].hasAttribute(at)) e.setAttribute(at, n[i].getAttribute(at)); else e.removeAttribute(at); }); });
}
function markWhen() { /* remember what is drawn, so an identical repaint does nothing */
  const c = $('#calcol'), tm = $('#timecol');
  if (c) { c._h = calHTML(); c._m = S.month; }
  if (tm) tm._h = timesHTML();
}
function paintChrome() { paintSum(); paintActs(false); }
function paintNote() {
  const cur = mb.querySelector('.note-o,.note-i');
  if (!S.note) { if (cur) glide(() => retire(cur, 'out-u')); return; }
  if (cur) { if (cur.dataset.k !== S.note) { cur.dataset.k = S.note; cur.innerHTML = S.note; } return; }
  const host = MODE === 'wide' ? $('.wstage') : $('.stage'); if (!host) return;
  const el = document.createElement('div'); el.innerHTML = noteHTML(MODE === 'wide' ? 'note-o' : 'note-i');
  const n = el.firstElementChild;
  glide(() => { if (MODE === 'wide') host.insertBefore(n, $('#acts')); else host.appendChild(n); if (!reduced) n.classList.add('note-in'); });
}
function paintWhen() {
  const c = $('#calcol'), tm = $('#timecol');
  glide(() => {
    if (c) {
      const h = calHTML();
      if (c._h !== h) {
        const moved = c._m && c._m !== S.month, side = S.month > c._m ? 'go-f' : 'go-b';
        c.innerHTML = h; c._h = h;
        if (moved && !reduced) c.querySelectorAll('.cal-h b,.cal').forEach(e => e.classList.add('in-s', side));
      }
      c._m = S.month; c.classList.toggle('wait', S.waitMonth);
    }
    if (tm) {
      const h = timesHTML();
      if (tm._h !== h) { tm.innerHTML = h; tm._h = h; } // (the step cross-fades in; a changed list swaps quietly)
      tm.classList.toggle('wait', S.waitDay);
    }
  });
}

/* ------------------------------------------------------------------ the flow */
/* only the hosted page uses the browser's history (Back works); a box on someone else's site never touches their history */
const pushH = step => { if (opts.page) history.pushState({ step }, ''); };
const toTop = () => { if (!embed) window.scrollTo(0, 0); else { const r = mb.getBoundingClientRect(); if (r.top < 0) window.scrollBy(0, r.top - 16); } };
function goStep(to) { /* Back: the page's popstate and the box's own Back button both land here */
  if (S.step === 'done' || !to || to === 'done') { if (S.step !== 'when' && S.step !== 'done') { S.step = 'when'; render(true); settleWhen(); } return; }
  if (to === S.step) return;
  S.step = to; S.note = ''; render(true);
  if (to === 'when') settleWhen();
}
function setStep(step, push, anim = true) {
  if (S.step === step) return;
  S.step = step; S.note = ''; S.errs = {};
  if (push) pushH(step);
  render(anim);
  if (step === 'when') settleWhen();
  if (step === 'details' && LIVE) preCheck();
  if (step === 'details') { const f = $('[data-f=first]'); if (f && MODE === 'wide') f.focus({ preventScroll: true }); }
  toTop();
}

const monthFly = new Map(); /* months on their way from the server, so a prefetch and a click share one call */
async function loadMonth(month, guests = S.guests) {
  const card = S.card, key = `${guests}|${month}`, fk = `${card}|${key}`;
  if (S.monthCache.has(key)) return S.monthCache.get(key);
  if (!monthFly.has(fk)) monthFly.set(fk, api('month', { guests, card, month }).finally(() => monthFly.delete(fk)));
  const r = await monthFly.get(fk);
  const days = Array.isArray(r.days) ? r.days : null;
  if (days && card === S.card) S.monthCache.set(key, days);
  return days;
}
async function loadDay(date) {
  const key = `${S.guests}|${date}`;
  if (S.dayCache.has(key)) return S.dayCache.get(key);
  const r = await api('day', { guests: S.guests, card: S.card, date });
  const times = Array.isArray(r.times) ? r.times : null;
  if (times) S.dayCache.set(key, times);
  return times;
}
/* make S.days / S.date / S.times agree with the chosen number of guests (and the server) */
async function settleWhen(opts = {}) {
  const sm = ++S.seqM;
  if (!S.month) S.month = (S.date || osloToday()).slice(0, 7);
  S.waitMonth = !S.monthCache.has(`${S.guests}|${S.month}`);
  S.days = S.monthCache.get(`${S.guests}|${S.month}`) || S.days;
  if (S.waitMonth) paintWhen();
  let days = await loadMonth(S.month);
  if (sm !== S.seqM) return;
  if (days && !days.length && !S.date && !opts.noSearch) { // nothing this month and nothing chosen: look ahead for the first free month
    const maxM = addDays(osloToday(), 366).slice(0, 7);
    for (let m = addMonth(S.month, 1); m <= maxM; m = addMonth(m, 1)) {
      const d = await loadMonth(m); if (sm !== S.seqM) return;
      if (d && d.length) { S.month = m; days = d; break; }
    }
  }
  S.waitMonth = false; S.days = days || [];
  if (!days) S.note = t().system;
  if (S.date && !S.days.includes(S.date)) { S.date = ''; S.time = ''; }
  if (!S.date && S.days.length) { const inM = S.days.filter(d => d.startsWith(S.month)); S.date = (inM[0] || S.days[0]); S.time = ''; }
  await settleDay(); if (sm !== S.seqM) return;
  paintWhen(); paintChrome(); paintNote();
  prefetchNear();
}
/* (2026-12-11 owner: "trembling") fetch the month for one guest more and one less in the background, so + and − answer at once */
function prefetchNear() {
  const c = S.cards.find(x => x.id === S.card) || {}, mo = S.month, card = S.card; // (card kept: a later card switch drops the answer)
  [S.guests + 1, S.guests - 1].forEach(g => {
    if (g < (c.min || 1) || g > (c.max || 99) || S.monthCache.has(`${g}|${mo}`) || card !== S.card) return;
    loadMonth(mo, g).catch(() => {});
  });
}
async function settleDay() {
  const sd = ++S.seqD;
  if (!S.date) { S.times = null; S.waitDay = false; return; }
  const cached = S.dayCache.get(`${S.guests}|${S.date}`);
  S.waitDay = !cached; if (cached) S.times = cached; else { S.times = S.times || null; paintWhen(); }
  const times = await loadDay(S.date); if (sd !== S.seqD) return;
  S.waitDay = false; S.times = times || [];
  if (!times) S.note = t().system;
  if (S.time && !S.times.includes(S.time)) S.time = '';
}

async function pickDay(d) {
  if (d === S.date && S.step === 'when') return; // (the day already chosen: nothing changes)
  S.date = d; S.time = ''; S.note = '';
  mb.querySelectorAll('.cal button').forEach(b => { const on = b.dataset.d === d; b.classList.toggle('on', on); on ? b.setAttribute('aria-pressed', 'true') : b.removeAttribute('aria-pressed'); });
  const cc = $('#calcol'); if (cc) cc._h = calHTML();
  paintChrome(); paintNote();
  await settleDay(); // (the day's times load in the background; they show on the next step)
  if (S.date !== d) return;
  paintChrome(); paintNote();
}
/* message a / c: "See times {next day}" shows the next free day's times in the same step */
async function seeDay() {
  const d = nextFree(); if (!d) return;
  S.date = d; S.time = ''; S.note = ''; S.times = null; S.waitDay = false;
  await settleDay(); if (S.date !== d || S.step !== 'time') return;
  fadeSame = true; try { render(true); } finally { fadeSame = false; }
}
function pickTime(x) {
  S.time = x; S.note = '';
  mb.querySelectorAll('.times button').forEach(b => { const on = b.dataset.t === x; b.classList.toggle('on', on); on ? b.setAttribute('aria-pressed', 'true') : b.removeAttribute('aria-pressed'); });
  const tc = $('#timecol'); if (tc) tc._h = timesHTML();
  paintChrome(); paintNote();
}
async function moveMonth(n) {
  const minM = osloToday().slice(0, 7), maxM = addDays(osloToday(), 366).slice(0, 7), m = addMonth(S.month, n);
  if (m < minM || m > maxM) return;
  S.month = m; S.note = ''; S.waitMonth = !S.monthCache.has(`${S.guests}|${m}`);
  S.days = S.monthCache.get(`${S.guests}|${m}`) || S.days || [];
  paintWhen();
  const sm = ++S.seqM, days = await loadMonth(m); if (sm !== S.seqM) return;
  S.waitMonth = false; S.days = days || []; if (!days) S.note = t().system;
  paintWhen(); paintNote();
}

function validate() {
  const f = S.form, e = {};
  if (!f.first.trim() || !f.last.trim()) e.name = t().eName;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = t().eEmail;
  const dg = f.phone.replace(/\D/g, ''), code = '+' + f.code.replace(/\D/g, '').slice(0, 4);
  if (dg.length < 6 || dg.length > 15 || code.length < 2) e.phone = t().ePhone;
  return e;
}
/* a fresh Turnstile answer for this booking ('' off the live page, or when Cloudflare can't be reached: the server then says 'check') */
/* (2026-12-11) the check runs while the guest types, so Book answers at once: the answer is kept (a Turnstile answer lasts 5 minutes,
   one use); Book takes it, or, if it isn't there yet, waits for this same check */
function preCheck() {
  if (!LIVE || (S.tsTok && Date.now() - S.tsAt < 270e3) || S.tsRun) return S.tsRun;
  S.tsTok = ''; S.tsRun = robotCheck().then((v) => { S.tsRun = null; if (v) { S.tsTok = v; S.tsAt = Date.now(); } return v; });
  return S.tsRun;
}
async function takeCheck() {
  if (!LIVE) return '';
  if (S.tsRun && S.tsBox && !S.tsBox.isConnected) S.tsRun = null; // (the form was drawn again under a running check: start a new one)
  if (!(S.tsTok && Date.now() - S.tsAt < 270e3)) await Promise.race([preCheck() || Promise.resolve(''), new Promise((ok) => setTimeout(ok, 8000))]);
  const v = S.tsTok; S.tsTok = ''; // (one use)
  return v || '';
}
async function robotCheck() {
  if (!LIVE) return '';
  const ts = await tsLoad(), box = $('[data-ts]');
  if (!ts || !box) return '';
  S.tsBox = box;
  return new Promise((ok) => {
    let done = false; const fin = (v) => { if (!done) { done = true; ok(v || ''); } };
    try {
      if (S.tsId != null) { try { ts.remove(S.tsId); } catch (e) { /* already gone */ } }
      S.tsId = ts.render(box, { sitekey: TS_KEY, appearance: 'interaction-only', language: S.lang === 'en' ? 'en' : 'nb', action: 'book',
        callback: fin, 'error-callback': () => fin(''), 'timeout-callback': () => fin('') });
    } catch (e) { fin(''); }
    setTimeout(() => fin(''), 90000);
  });
}
async function submit() {
  if (S.busy) return;
  S.errs = validate(); S.note = '';
  if (Object.keys(S.errs).length) { render(false); paintNote(); return; }
  S.busy = true; paintChrome(); /* the same button now gets .is-loading: its label fades, the spinner fades in */
  const f = S.form;
  const check = await takeCheck();
  const r = await api('book', { check,
    guests: S.guests, card: S.card, date: S.date, time: S.time, first_name: f.first.trim(), last_name: f.last.trim(), email: f.email.trim(),
    phone: f.phone.replace(/\D/g, ''), phone_code: '+' + f.code.replace(/\D/g, '').slice(0, 4), note: f.note.trim(), lang: S.lang, website: ($('[data-f=website]') || {}).value || '',
  });
  if (r.ok) {
    S.ref = r.ref || ''; S.monthCache.clear(); S.dayCache.clear();
    await bookTick($('#acts [data-act=main]')); /* spinner -> tick (one calm beat), then the confirmation takes over; S.busy stays true so a second tap does nothing */
    S.busy = false; setStep('done', true); return;
  }
  S.busy = false;
  const e = r.error || 'system';
  if (e === 'not_free') {
    S.dayCache.clear(); S.monthCache.clear(); S.time = '';
    S.step = 'time'; pushH('time'); S.errs = {};
    render(true); S.note = t().notFree; paintNote(); await settleWhen({ noSearch: true }); S.note = t().notFree; paintNote(); return;
  }
  let redraw = false; /* field errors and the robot check redraw the form as before; the other notes leave the form alone */
  if (e === 'name') { S.errs.name = t().eName; redraw = true; } else if (e === 'email') { S.errs.email = t().eEmail; redraw = true; } else if (e === 'phone') { S.errs.phone = t().ePhone; redraw = true; }
  else if (e === 'slow_down') S.note = t().slow;
  else if (e === 'check') { S.note = t().robot; redraw = true; }
  else if (e === 'closed') S.note = t().closed;
  else if (e === 'site') { const u = `https://book.miseteams.no/${encodeURIComponent(S.slug)}`; S.note = t().site(`<a class="nb" href="${u}" target="_blank" rel="noopener">book.miseteams.no/${esc(S.slug)}</a>`); }
  else if (e === 'guests' || e === 'date') S.note = t().choice;
  else S.note = t().system;
  if (redraw) render(false); else paintChrome();
  paintNote();
}

/* ------------------------------------------------------------------ events (one listener for the whole page) */
mb.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === 'lang') { S.lang = S.lang === 'nb' ? 'en' : 'nb'; if (opts.page) { try { localStorage.setItem(LS_LANG, S.lang); } catch (e) { /* private mode */ } } render(false); }
  else if (a === 'retry') { start(); }
  else if (a === 'pick') { pickCard(Number(b.dataset.c)); }
  else if (a === 'm-ask') { S.ms = 'asked'; S.note = ''; paintM(true); }
  else if (a === 'm-keep') { S.ms = 'view'; S.note = ''; paintM(); }
  else if (a === 'm-yes') mCancel();
  else if (a === 'm-new') mNew();
  else if (a === 'm-retry') { S.comingFail = false; saveComing(); }
  else if (a === 'minus' || a === 'plus') {
    S.guests = Math.min(S.max, Math.max(S.min, S.guests + (a === 'plus' ? 1 : -1)));
    rollNum(S.guests, a === 'plus' ? 1 : -1);
    $('[data-act=minus]').disabled = S.guests <= S.min; $('[data-act=plus]').disabled = S.guests >= S.max;
    const hp = $('#ghelp'); if (hp) { const h = helpHTML(); if (hp._h !== h) { hp.innerHTML = h; hp._h = h; } } // (the help line swaps quietly)
    S.time = ''; paintChrome(); prefetchMonth();
  }
  else if (a === 'main') {
    if (S.step === 'choice') { pickCard(S.card, true); }
    else if (S.step === 'when') { if (S.date) setStep('time', true); }
    else if (S.step === 'time') { if (S.time) setStep('details', true); }
    else if (S.step === 'details') submit();
    else if (S.step === 'done') { S.ref = ''; S.time = ''; S.note = ''; setStep('when', true); }
  }
  else if (a === 'back') { if (opts.page) history.back(); else goStep(S.step === 'details' ? 'time' : S.step === 'time' ? 'when' : S.step === 'when' && S.choice ? 'choice' : 'when'); }
  else if (a === 'goto') setStep(b.dataset.to, true);
  else if (a === 'msg-day') seeDay();
  else if (a === 'msg-back') setStep('when', true);
  else if (a === 'day') pickDay(b.dataset.d);
  else if (a === 'time') pickTime(b.dataset.t);
  else if (a === 'prev') moveMonth(-1);
  else if (a === 'next') moveMonth(1);
});
mb.addEventListener('input', ev => {
  const f = ev.target.dataset && ev.target.dataset.f; if (!f || f === 'website') return;
  S.form[f] = ev.target.value;
  const k = f === 'first' || f === 'last' ? 'name' : f === 'code' ? 'phone' : f;
  if (S.errs[k]) { delete S.errs[k]; render(false); const el = $(`[data-f=${f}]`); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* email inputs */ } } }
});
mb.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && S.manage && S.ms === 'asked' && !S.busy) { S.ms = 'view'; S.note = ''; paintM(); return; } /* Esc = Nei */
  if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && S.step === 'details' && ev.target.dataset.f !== 'website') { ev.preventDefault(); submit(); }
});
mb.addEventListener('error', ev => { if (ev.target.classList && ev.target.classList.contains('photo')) { S.photoBad = true; render(false); } }, true);
if (opts.page) window.addEventListener('popstate', ev => goStep(ev.state && ev.state.step));
const onMode = () => { if (S.state === 'page' || S.state === 'nope' || S.state === 'fail') { if (modeNow() !== MODE) { render(false); if (S.step === 'when' || S.step === 'time') paintWhen(); } } };
if (embed) { if (window.ResizeObserver) new ResizeObserver(onMode).observe(mb); } else window.addEventListener('resize', onMode);
/* the iframe tells the page around it how tall it is, so the page can size the frame (listener: embed.js) */
if (opts.frame && window.ResizeObserver && parent !== window) {
  let last = 0;
  new ResizeObserver(() => { const h = Math.ceil(mb.getBoundingClientRect().height); if (h !== last) { last = h; parent.postMessage({ mise: 'height', h }, '*'); } }).observe(mb);
}

/* ------------------------------------------------------------------ start */
function prefetchMonth() { if (S.open && S.month) loadMonth(S.month).then(d => { if (d && S.step === 'when') settleWhen(); }); }
function pickCard(id, go) { /* the choice step: one row chosen (radio), Next goes on */
  const c = S.cards.find(x => x.id === id) || S.cards[0];
  if (S.card !== c.id) { S.card = c.id; S.ev = c.ev ? c : null; S.monthCache.clear(); S.dayCache.clear(); S.first = null; S.date = ''; S.time = '';
    S.min = Math.max(1, Number(c.min) || 1); S.max = Math.max(S.min, Number(c.max) || S.max); S.guests = Math.min(S.max, Math.max(S.min, S.guests)); S.month = osloToday().slice(0, 7); }
  if (!go) { mb.querySelectorAll('.cho-r').forEach(r => r.setAttribute('aria-checked', String(Number(r.dataset.c) === S.card))); return; }
  loadFirst().then(() => setStep('when', true));
}
async function loadFirst() { /* the first picture of the chosen card (its next days, and its first day's times) */
  const op = await api('open', { card: S.card }); if (op && op.first) { S.first = op.first; S.guests = Math.min(S.max, Math.max(S.min, Number(op.first.guests) || S.guests)); S.date = op.first.date; S.month = op.first.date.slice(0, 7); S.dayCache.set(`${S.guests}|${S.date}`, op.first.times || []); }
}
async function start() {
  S.state = 'loading'; render(false);
  if (S.manage) {
    const x = await loadManage();
    if (x !== 'page') { S.state = x; render(false); return; }
    S.state = 'page'; S.step = 'manage'; render(false);
    if (S.ms === 'coming') saveComing();
    return;
  }
  const evr = S.evSlug ? await api('event', { event: S.evSlug }) : null;
  if (evr && evr.error === 'event') { S.state = 'nope'; render(false); return; }
  if (evr && evr.state === 'open') { S.card = evr.card.id; S.ev = evr.card; }
  const [pl, op] = await Promise.all([api('place', {}), api('open', S.ev ? { card: S.card } : {})]);
  if (pl.error === 'place' || op.error === 'place') { S.state = 'nope'; render(false); return; }
  if (pl.error || op.error || !pl.name || !Array.isArray(op.cards) || !op.cards.length) { S.state = 'fail'; render(false); return; }
  S.place = pl; S.mail = pl.max != null; S.cards = op.cards; S.logo = String(pl.logo || ''); S.pnote = String(pl.note || ''); S.open = op.open !== false && pl.open !== false;
  S.phone = String(op.phone || pl.phone || '').trim(); S.email = String(pl.email || '').trim();
  S.photo = String((S.ev && S.ev.image) || pl.image || pl.photo || op.cards[0].image || '').trim();
  if (evr && evr.state === 'ended') { S.ended = { why: evr.why, name: evr.name }; S.state = 'ended'; applyAccent(pl.accent); render(false); return; }
  if (!S.ev && op.cards.length > 1) { const cr = await api('cards', {}); S.choice = !!cr.choice; }
  const c = S.ev ? { ...S.ev, image: S.ev.image } : op.cards[0]; S.min = Math.max(1, Number(c.min) || 1); S.max = Math.max(S.min, Number(c.max) || Number(pl.max) || 8);
  S.guests = Math.min(S.max, Math.max(S.min, 2)); S.first = op.first;
  if (op.first) {
    S.guests = Math.min(S.max, Math.max(S.min, Number(op.first.guests) || S.guests));
    S.date = op.first.date; S.month = op.first.date.slice(0, 7); S.time = '';
    S.dayCache.set(`${S.guests}|${S.date}`, op.first.times || []);
  } else { S.date = ''; S.month = osloToday().slice(0, 7); }
  applyAccent(pl.accent);
  S.state = 'page'; S.step = S.choice ? 'choice' : 'when'; S.waitMonth = !S.choice && S.open;
  if (opts.page) history.replaceState({ step: S.step }, '');
  render(false);
  if (S.open && !S.choice) settleWhen(); // the calendar is the first thing the guest sees
}

  if (opts.fill) Object.assign(S.form, opts.fill);
  if (!S.slug) { S.state = 'nope'; render(false); return; }
  start();
}

/* ------------------------------------------------------------------ the hosted page and the iframe start here; the website box is started by embed.js */
window.MiseBook = { mount };
(function init() {
  const me = document.currentScript;
  if (me && me.hasAttribute('data-lib')) return; // loaded by embed.js: it calls MiseBook.mount itself
  const q = new URLSearchParams(location.search);
  let lang = q.get('lang');
  if (lang !== 'en' && lang !== 'nb') { try { lang = localStorage.getItem(LS_LANG); } catch (e) { lang = null; } }
  if (q.get('lang') === 'en' || q.get('lang') === 'nb') { try { localStorage.setItem(LS_LANG, lang); } catch (e) { /* private mode */ } }
  const seg = decodeURIComponent(location.pathname.replace(/^\/mise-book-test/, '').split('/').filter(Boolean)[0] || '').toLowerCase();
  const slug = /^[a-z0-9][a-z0-9-]{0,59}$/.test(seg) && !/^(index|404)(\.html)?$/.test(seg) ? seg : '';
  const eseg = decodeURIComponent(location.pathname.replace(/^\/mise-book-test/, '').split('/').filter(Boolean)[1] || '').toLowerCase();
  const event = /^[a-z0-9][a-z0-9-]{0,59}$/.test(eseg) ? eseg : '';
  const frame = q.get('embed') === '1';
  let fill = null; try { fill = JSON.parse(sessionStorage.getItem(LS_FILL) || 'null'); sessionStorage.removeItem(LS_FILL); } catch (e) { fill = null; } /* from "Book a new table" on the change-or-cancel page */
  if (frame) document.documentElement.classList.add('mise-embed');
  mount(document.getElementById('app'), slug, { event, page: !frame, doc: true, embed: frame, frame, lang: lang === 'en' ? 'en' : 'nb', langSet: lang === 'en' || lang === 'nb', b: frame ? '' : q.get('b') || '', a: q.get('a') || '', fill });
})();
