/* Workiva Tutorial — shared behaviour: progress, quizzes, flip cards, narration, focus mode, scroll-spy, theme. */
(() => {
  'use strict';
  const KEY = 'wk-tutorial';
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  store.seen = store.seen || {}; store.quiz = store.quiz || {}; store.pref = store.pref || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const COURSE = window.COURSE || { modules: [] };

  // ---------- theme ----------
  const theme = store.pref.theme; if (theme) document.documentElement.dataset.theme = theme;
  $('#themeBtn')?.addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; store.pref.theme = next; save();
  });

  // ---------- home page: module progress rings ----------
  $$('.mcard').forEach(card => {
    const m = card.dataset.mod, ids = (COURSE.modules.find(x => x.id === m) || {}).cards || [];
    const seen = ids.filter(id => store.seen[id]).length, pct = ids.length ? seen / ids.length : 0;
    const fg = $('.fg', card), txt = $('text', card);
    if (fg) { const C = 2 * Math.PI * 24; fg.setAttribute('stroke-dasharray', `${pct * C} ${C}`); }
    if (txt) txt.textContent = pct >= 1 ? '✓' : (seen ? Math.round(pct * 100) + '%' : m.replace('m', '').padStart(2, '0'));
    card.classList.toggle('done', pct >= 1 && ids.length > 0);
  });
  const total = COURSE.modules.reduce((n, m) => n + m.cards.length, 0), seenAll = Object.keys(store.seen).length;
  const hp = $('#homeProg'); if (hp) hp.textContent = seenAll ? `${Math.min(seenAll, total)} of ${total} lessons viewed` : `${total} lessons · ${COURSE.modules.length} modules`;
  const resume = $('#resume'); if (resume && store.last) { resume.hidden = false; resume.href = store.last; }

  // ---------- module page ----------
  const cards = $$('.card');
  if (!cards.length) return;
  const modId = document.body.dataset.mod;
  const railLinks = $$('.rail a[data-card]');
  const bar = $('.mprog-bar');
  function updateProg() {
    const seen = cards.filter(c => store.seen[c.id]).length;
    if (bar) bar.style.width = (seen / cards.length * 100) + '%';
    const t = $('#modProg'); if (t) t.textContent = `${seen}/${cards.length}`;
    railLinks.forEach(a => a.classList.toggle('seen', !!store.seen[a.dataset.card]));
  }
  // reveal + mark seen + scroll-spy
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      if (e.intersectionRatio > .35 || e.target.getBoundingClientRect().height < innerHeight * .5) { store.seen[e.target.id] = 1; store.last = location.pathname.split('/').pop() + '#' + e.target.id; save(); updateProg(); }
      railLinks.forEach(a => a.classList.toggle('on', a.dataset.card === e.target.id));
    }
  }), { threshold: [0.12, 0.4], rootMargin: '-10% 0px -40% 0px' });
  cards.forEach(c => io.observe(c));
  // stagger indexes for child animations
  cards.forEach(c => $$('.tiles > *, .flips > .flip, .steps > li, ul.obj > li, .three > *, .hop, .anim [data-k]', c).forEach((el, k) => el.style.setProperty('--k', el.dataset.k ?? k)));
  updateProg();

  // flips and reveals
  $$('.flip').forEach(f => f.addEventListener('click', () => f.setAttribute('aria-pressed', f.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')));
  $('#notesBtn')?.addEventListener('click', e => { document.body.classList.toggle('notes-on'); e.currentTarget.setAttribute('aria-pressed', document.body.classList.contains('notes-on')); });
  $('#railBtn')?.addEventListener('click', () => document.body.classList.toggle('rail-open'));

  // ---------- quizzes ----------
  $$('.quiz').forEach(q => {
    const qid = q.dataset.qid, correct = +q.dataset.correct, fb = $('.fb', q), h = $('.fb-h', q);
    const mark = pick => { q.classList.add('done'); $$('.opt', q).forEach(o => { const i = +o.dataset.i; if (i === correct) o.classList.add('right'); else if (i === pick) o.classList.add('wrong'); });
      const ok = pick === correct; h.textContent = ok ? 'Correct.' : 'Not quite.'; h.className = 'fb-h ' + (ok ? 'ok' : 'no'); fb.hidden = false; };
    if (store.quiz[qid] !== undefined) mark(store.quiz[qid]);
    $$('.opt', q).forEach(o => o.addEventListener('click', () => { if (q.classList.contains('done')) return; store.quiz[qid] = +o.dataset.i; save(); mark(+o.dataset.i); updateScore(); }));
  });
  function updateScore() {
    const el = $('#score'); if (!el) return;
    const all = COURSE.quizzes || []; let ans = 0, ok = 0;
    all.forEach(([qid, c]) => { if (store.quiz[qid] !== undefined) { ans++; if (store.quiz[qid] === c) ok++; } });
    el.innerHTML = `<b>${ok}</b> / ${all.length} correct · ${ans} answered` + (ans === all.length && all.length ? (ok === all.length ? ' · perfect score' : ok >= all.length * .8 ? ' · strong result' : ' · worth a second pass on the modules you missed') : '');
  }
  updateScore();
  $('#resetBtn')?.addEventListener('click', () => { if (!confirm('Clear your progress and quiz answers on this browser?')) return; store.seen = {}; store.quiz = {}; store.last = null; save(); location.reload(); });

  // ---------- narration ----------
  const audio = new Audio(); let playingBtn = null, auto = store.pref.auto === true;
  const autoBtn = $('#autoBtn'); if (autoBtn) autoBtn.setAttribute('aria-pressed', String(auto));
  function stop() { audio.pause(); audio.removeAttribute('src'); audio.load(); if (playingBtn) { playingBtn.classList.remove('playing'); playingBtn.textContent = '🔊'; playingBtn = null; } }
  function play(card) {
    const src = card.dataset.audio, btn = $('.say', card); if (!src) return;
    if (playingBtn === btn) { stop(); return; }
    stop(); audio.src = src; audio.playbackRate = +(store.pref.rate || 1);
    audio.play().then(() => { playingBtn = btn; btn.classList.add('playing'); btn.textContent = '❚❚'; }).catch(() => {});
  }
  audio.addEventListener('ended', () => {
    const cur = playingBtn?.closest('.card'); stop();
    if (auto && cur) { const i = cards.indexOf(cur); const next = cards[i + 1]; if (next) { if (document.body.classList.contains('focus')) focusTo(i + 1); else next.scrollIntoView({ block: 'start' }); setTimeout(() => play(next), 500); } }
  });
  $$('.card').forEach(c => $('.say', c)?.addEventListener('click', () => play(c)));
  autoBtn?.addEventListener('click', () => { auto = !auto; store.pref.auto = auto; save(); autoBtn.setAttribute('aria-pressed', String(auto)); if (auto && !playingBtn) { const first = cards.find(c => c.classList.contains('on-screen')) || cards.find(c => c.getBoundingClientRect().bottom > 100) || cards[0]; play(first); } if (!auto) stop(); });
  $('#rateBtn')?.addEventListener('click', e => { const rates = [1, 0.85, 1.15]; const cur = +(store.pref.rate || 1); const next = rates[(rates.indexOf(cur) + 1) % rates.length]; store.pref.rate = next; save(); audio.playbackRate = next; e.currentTarget.textContent = next + '×'; });
  if ($('#rateBtn')) $('#rateBtn').textContent = (store.pref.rate || 1) + '×';

  // ---------- focus mode ----------
  let fi = 0;
  function focusTo(i) { fi = Math.max(0, Math.min(cards.length - 1, i)); cards.forEach((c, k) => { c.classList.toggle('focus-on', k === fi); if (k === fi) c.classList.add('in'); }); $('#focusPos').textContent = `${fi + 1} / ${cards.length}`; scrollTo({ top: 0 }); store.seen[cards[fi].id] = 1; save(); updateProg(); }
  function toggleFocus(on) { const want = on ?? !document.body.classList.contains('focus'); document.body.classList.toggle('focus', want); $('#focusBtn')?.setAttribute('aria-pressed', String(want)); if (want) { const vis = cards.findIndex(c => c.getBoundingClientRect().bottom > 120); focusTo(vis < 0 ? 0 : vis); } else { cards.forEach(c => c.classList.remove('focus-on')); cards[fi]?.scrollIntoView({ block: 'start' }); } }
  $('#focusBtn')?.addEventListener('click', () => toggleFocus());
  $('#fPrev')?.addEventListener('click', () => focusTo(fi - 1)); $('#fNext')?.addEventListener('click', () => focusTo(fi + 1)); $('#fExit')?.addEventListener('click', () => toggleFocus(false));
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (document.body.classList.contains('focus')) { if (e.key === 'ArrowRight' || k === 'j' || e.key === ' ') { e.preventDefault(); focusTo(fi + 1); } else if (e.key === 'ArrowLeft' || k === 'k') { e.preventDefault(); focusTo(fi - 1); } else if (e.key === 'Escape') toggleFocus(false); }
    else if (k === 'j' || k === 'k') { const i = cards.findIndex(c => c.getBoundingClientRect().top > 90); const cur = i < 0 ? cards.length : i; const t = cards[k === 'j' ? cur : Math.max(0, cur - 2)]; t?.scrollIntoView({ block: 'start' }); }
    if (k === 'f') toggleFocus(); else if (k === 'n') $('#notesBtn')?.click(); else if (k === 'p') { const c = cards.find(x => x.getBoundingClientRect().bottom > 120); if (c) play(c); }
  });
  if (location.hash && $(location.hash)) setTimeout(() => $(location.hash).scrollIntoView({ block: 'start' }), 50);
})();
