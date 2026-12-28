/* معمل النمذجة — study app (vanilla JS, works from file://). */
(function () {
  'use strict';

  const LECTURES = (window.STUDY_LECTURES || []).slice().sort((a, b) => a.order - b.order);
  const viewHome = document.getElementById('viewHome');
  const viewStudy = document.getElementById('viewStudy');
  const studyMain = document.getElementById('studyMain');
  const rail = document.getElementById('rail');
  const mapDialog = document.getElementById('mapDialog');
  const notesDialog = document.getElementById('notesDialog');
  const toastEl = document.getElementById('toast');
  const srLive = document.getElementById('srLive');

  if (!LECTURES.length) {
    viewHome.innerHTML = '<div class="wrap" style="padding:60px 0"><h1>لم تُحمَّل ملفات المحتوى بعد.</h1></div>';
    return;
  }

  const ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة'];
  const AR_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];
  const ALL_BITES = [];
  LECTURES.forEach((L, li) => {
    L._label = L.id === 'L7' ? 'المحاضرة السابعة والثامنة' : 'المحاضرة ' + (ORD[L.order - 1] || L.order);
    L._minutes = 0;
    L.bites.forEach((b, bi) => {
      b._lecture = L; b._index = bi; b._global = ALL_BITES.length; b._li = li;
      L._minutes += Number(b.minutes) || 0;
      ALL_BITES.push(b);
    });
  });
  const TOTAL = ALL_BITES.length;
  const TOTAL_MIN = ALL_BITES.reduce((n, b) => n + (Number(b.minutes) || 0), 0);

  const KEY = 'study-lab-v1';
  let state = loadState();
  let ui = { view: 'home', lectureId: null, biteId: null };
  let mapQuery = '';
  let toastTimer = null;

  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/><path d="M10 19v-5h4v5"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
    notes: '<path d="M5 4h14v12l-4 4H5V4Z"/><path d="M15 20v-4h4"/><path d="M8 9h8M8 13h5"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16.2 9"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    external: '<path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.6h.01"/>',
    warn: '<path d="M12 4 3.2 19h17.6L12 4Z"/><path d="M12 9.5v4.2"/><path d="M12 16.6h.01"/>',
    bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M9 11H5M15 11h4M9 15H5M15 15h4M10 5l1 2M14 5l-1 2"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.9.7-1.5 1.5-1.5 2.5h-4c0-1-.6-1.8-1.5-2.5Z"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.5 15h9"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    play: '<path d="M16 5.5v13L5 12l11-6.5Z"/>',
  };
  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.info) + '</svg>';
  }

  /* ------------------------------------------------------------------ helpers */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmt(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }
  function findLecture(id) { return LECTURES.find((L) => L.id === id); }
  function findBite(id) { return ALL_BITES.find((b) => b.id === id); }
  function cleanTitle(L) { return String(L.title || '').replace(/^المحاضرة\s+[^:：]+[:：]\s*/, '').trim() || L.shortTitle; }
  function pagesLabel(pages) {
    const arr = (pages || []).slice().sort((a, b) => a - b);
    if (!arr.length) return '';
    const out = [];
    let start = arr[0], prev = arr[0];
    for (let i = 1; i <= arr.length; i++) {
      if (i < arr.length && arr[i] === prev + 1) { prev = arr[i]; continue; }
      out.push(start === prev ? String(start) : start + '-' + prev);
      if (i < arr.length) { start = prev = arr[i]; }
    }
    return out.join('، ');
  }
  function pdfHref(L, pages) {
    const p = (pages && pages[0]) || 1;
    return esc(encodeURI(L.source.pdf) + '#page=' + p);
  }
  function lectureMinutes(L) { return L.bites.reduce((n, b) => n + (Number(b.minutes) || 0), 0); }
  function hashStr(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h || 1; }
  function seededShuffle(arr, seed) {
    const a = arr.slice(); let s = seed || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ------------------------------------------------------------------ progress state */
  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && raw.bites && typeof raw.bites === 'object') return { bites: raw.bites };
    } catch (e) { /* ignore corrupted storage */ }
    return { bites: {} };
  }
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify({ bites: state.bites, updated: Date.now() })); } catch (e) { /* storage unavailable */ }
  }
  for (const id of Object.keys(state.bites)) { if (!findBite(id)) delete state.bites[id]; }
  function rec(id) { return state.bites[id] || {}; }
  function isDone(id) { const r = rec(id); return !!(r.manual || (r.interactive && r.check)); }
  function doneCount() { return ALL_BITES.filter((b) => isDone(b.id)).length; }
  function percentDone() { return TOTAL ? Math.round((doneCount() / TOTAL) * 100) : 0; }
  function firstIncomplete() { return ALL_BITES.find((b) => !isDone(b.id)) || null; }
  function canOpen() { return true; }
  function lectureDoneCount(L) { return L.bites.filter((b) => isDone(b.id)).length; }
  function lectureDone(L) { return L.bites.every((b) => isDone(b.id)); }
  function lectureUnlocked(L) { return canOpen(L.bites[0]); }
  function firstIncompleteInLecture(L) { return L.bites.find((b) => !isDone(b.id)) || null; }
  function ensureRec(id) { if (!state.bites[id]) state.bites[id] = { interactive: false, check: false, selected: null, manual: false }; return state.bites[id]; }

  function normalizeAr(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim();
  }
  function collectText(v, out) {
    if (v == null) return;
    if (typeof v === 'string' || typeof v === 'number') out.push(String(v));
    else if (Array.isArray(v)) v.forEach((x) => collectText(x, out));
    else if (typeof v === 'object') Object.keys(v).forEach((k) => collectText(v[k], out));
  }
  const BITE_TEXT = new Map();
  function biteText(b) {
    if (!BITE_TEXT.has(b.id)) {
      const out = [];
      [b.title, b.idea, b.body, b.example, b.interactive, b.check, b.note].forEach((x) => collectText(x, out));
      BITE_TEXT.set(b.id, normalizeAr(out.join(' ')));
    }
    return BITE_TEXT.get(b.id);
  }
  function biteMatches(b, q) {
    if (!q) return true;
    const hay = biteText(b);
    return q.split(' ').every((w) => hay.indexOf(w) !== -1);
  }

  const NOTE_KIND = {
    error: { label: 'تصحيح أو تنبيه', icon: 'warn' },
    gap: { label: 'ثغرة تحتاج توضيحاً', icon: 'info' },
    tip: { label: 'ربط وفهم', icon: 'bulb' },
    source: { label: 'عن المصدر', icon: 'book' },
  };
  function allNotes(lectureId) {
    const out = [];
    LECTURES.forEach((L) => {
      if (lectureId && L.id !== lectureId) return;
      (L.notes || []).forEach((n) => out.push({ kind: n.kind || 'tip', title: n.title, text: n.text, lecture: L, bite: null }));
      L.bites.forEach((b, i) => { if (b.note) out.push({ kind: 'tip', title: b.note.title, text: b.note.text, lecture: L, bite: b, order: i }); });
    });
    return out;
  }

  /* ------------------------------------------------------------------ shell + topbar */
  function setTheme(theme) { document.body.dataset.theme = theme || 'blue'; }
  function renderTopbar() {
    const pct = percentDone();
    const tp = document.getElementById('topProgress');
    if (tp) tp.style.width = pct + '%';
    const nc = document.getElementById('notesCount');
    const n = allNotes().length;
    if (nc) { nc.textContent = n; nc.hidden = n === 0; }
    const hb = document.getElementById('homeBtn');
    if (hb) { if (ui.view === 'home' || ui.view === 'complete') hb.setAttribute('aria-current', 'page'); else hb.removeAttribute('aria-current'); }
  }
  function ringSvg(pct, opts) {
    opts = opts || {};
    const r = 72, c = 2 * Math.PI * r;
    const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return '<svg viewBox="0 0 180 180" width="' + (opts.size || 178) + '" height="' + (opts.size || 178) + '" aria-hidden="true">' +
      '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + (opts.track || '#4D7DEA') + '" stroke-width="12"/>' +
      '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + (opts.stroke || '#fff') + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 90 90)"/>' +
      '</svg>';
  }

  let toastTimerId = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimerId);
    toastTimerId = setTimeout(() => toastEl.classList.remove('is-show'), 3200);
  }
  function say(msg) { if (srLive) srLive.textContent = msg; }
  function scrollTop() { window.scrollTo({ top: 0, behavior: 'auto' }); }
  function closeDialogs() { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }
  function openDialog(dlg) { if (!dlg.open) { dlg.showModal(); document.body.classList.add('modal-open'); } }

  /* ------------------------------------------------------------------ blocks */
  function notationSymbol(symbol) {
    const common = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    let tag = '', inner = '';
    const line = (dashed) => '<path d="M6 26 H122" ' + common + (dashed ? ' stroke-dasharray="5 5"' : '') + '/>';
    if (symbol === 'include' || symbol === 'extend') {
      tag = symbol === 'include' ? '«include»' : '«extend»';
      inner = line(true) + '<path d="M122 19 L134 26 L122 33" ' + common + '/>';
    } else if (symbol === 'generalization' || symbol === 'realization') {
      inner = line(symbol === 'realization') + '<path d="M134 15 L150 26 L134 37 Z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>';
    } else if (symbol === 'association') {
      inner = '<path d="M10 26 H140" ' + common + '/>';
    } else if (symbol === 'aggregation' || symbol === 'composition') {
      inner = '<path d="M34 26 H142" ' + common + '/>' +
        '<path d="M8 26 L21 15 L34 26 L21 37 Z" fill="' + (symbol === 'composition' ? 'currentColor' : '#fff') + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>';
    } else if (symbol === 'dependency') {
      inner = line(true) + '<path d="M122 19 L134 26 L122 33" ' + common + '/>';
    } else if (symbol === 'dashed-arrow') {
      inner = line(true) + '<path d="M122 19 L134 26 L122 33" ' + common + '/>';
    } else if (symbol === 'arrow') {
      inner = line(false) + '<path d="M122 19 L134 26 L122 33" ' + common + '/>';
    } else if (symbol === 'arrow-label' || symbol === 'dashed-arrow-label') {
      tag = 'رسالة';
      inner = (symbol === 'arrow-label' ? line(false) : line(true)) + '<path d="M122 19 L134 26 L122 33" ' + common + '/>';
    } else {
      return '<span class="not-svg"><span class="not-none">لا يوجد رمز خاص</span></span>';
    }
    return '<span class="not-svg" dir="ltr" aria-hidden="true"><svg viewBox="0 0 156 52">' + inner + '</svg>' + (tag ? '<span class="not-tag">' + tag + '</span>' : '') + '</span>';
  }

  function renderBlock(blk) {
    switch (blk.type) {
      case 'p': return '<p>' + fmt(blk.text) + '</p>';
      case 'h3': return '<h3>' + esc(blk.text) + '</h3>';
      case 'list': {
        const tag = blk.ordered ? 'ol' : 'ul';
        return '<' + tag + '>' + blk.items.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</' + tag + '>';
      }
      case 'steps':
        return '<ol class="block-steps">' + blk.items.map((x, i) => '<li class="bstep"><span class="bstep-num">' + (i + 1) + '</span><div><strong>' + esc(x.title) + '</strong><p>' + fmt(x.text) + '</p></div></li>').join('') + '</ol>';
      case 'compare':
        return '<div class="block-compare">' + ['left', 'right'].map((side) => '<div class="cmp-card"><h4>' + esc(blk[side].title) + '</h4><ul>' + blk[side].items.map((x) => '<li>' + fmt(x) + '</li>').join('') + '</ul></div>').join('') + '</div>';
      case 'table':
        return '<div><div class="table-wrap"><table><thead><tr>' + blk.headers.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + blk.rows.map((r) => '<tr>' + r.map((c) => '<td>' + fmt(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' + (blk.caption ? '<p class="table-cap">' + esc(blk.caption) + '</p>' : '') + '</div>';
      case 'notation':
        return '<div class="block-notation">' + blk.items.map((x) => '<div class="notation-row">' + notationSymbol(x.symbol) + '<div class="notation-copy"><strong>' + esc(x.label) + '</strong><p>' + fmt(x.note) + '</p></div></div>').join('') + '</div>';
      case 'callout': {
        const ic = blk.tone === 'warn' || blk.tone === 'bug' ? 'warn' : blk.tone === 'tip' ? 'bulb' : 'info';
        return '<div class="callout callout-' + esc(blk.tone) + '"><strong>' + icon(ic) + esc(blk.title) + '</strong><p>' + fmt(blk.text) + '</p></div>';
      }
      case 'source':
        return '<div class="block-source"><span class="src-flag">' + icon('book') + 'من المحاضرة · صفحة ' + esc(pagesLabel(blk.pages)) + '</span><p>' + fmt(blk.text) + '</p></div>';
      case 'formula':
        return '<div class="block-formula"><code>' + esc(blk.text) + '</code>' + (blk.caption ? '<p>' + fmt(blk.caption) + '</p>' : '') + '</div>';
      case 'code':
        return '<div class="block-code">' + (blk.label ? '<span class="code-label">' + esc(blk.label) + '</span>' : '') + '<pre>' + esc(blk.text) + '</pre></div>';
      default: return '';
    }
  }

  function renderExample(ex, idx) {
    return '<section class="example enter-up" style="--d:' + (60 + idx * 20) + 'ms" aria-labelledby="exTitle">' +
      '<div class="block-head"><span class="b-ic">' + icon('target') + '</span><h2 id="exTitle">مثال محلول: ' + esc(ex.title) + '</h2></div>' +
      '<p class="ex-scenario">' + fmt(ex.scenario) + '</p>' +
      '<ol class="ex-steps">' + ex.walkthrough.map((s, i) => '<li><span class="step-no">' + (i + 1) + '</span><p>' + fmt(s) + '</p></li>').join('') + '</ol>' +
      '<div class="ex-take"><strong>الخلاصة</strong><p>' + fmt(ex.takeaway) + '</p></div>' +
      '</section>';
  }

  /* ------------------------------------------------------------------ interactive widgets */
  function mountInteractive(b, root) {
    const it = b.interactive;
    const done = !!rec(b.id).interactive;
    const onAllDone = () => setInteractiveDone(b);
    const type = it.type;
    if (type === 'classify') mountClassify(root, it, done, onAllDone);
    else if (type === 'order') mountOrder(root, it, done, onAllDone);
    else if (type === 'match') mountMatch(root, it, done, onAllDone);
    else if (type === 'pick') mountPick(root, it, done, onAllDone);
  }
  const doneBanner = '<div class="w-banner">' + icon('checkCircle') + ' أنجزت التجربة</div>';

  function mountClassify(root, it, done, onAllDone) {
    const catLabel = (id) => { const c = it.categories.find((x) => x.id === id); return c ? c.label : ''; };
    const doneHtml = () => '<div class="w-done">' + doneBanner + it.items.map((x) =>
      '<div class="w-done-row"><span class="ok-ic">' + icon('check') + '</span><div><strong>' + fmt(x.text) + '<span class="w-tag">' + esc(catLabel(x.cat)) + '</span></strong><p>' + fmt(x.why) + '</p></div></div>').join('') + '</div>';
    if (done) { root.innerHTML = doneHtml(); return; }
    let idx = 0;
    function step(focusFirst) {
      if (idx >= it.items.length) { onAllDone(); root.innerHTML = doneHtml(); return; }
      const item = it.items[idx];
      root.innerHTML =
        '<div class="w-progress"><span>العنصر ' + (idx + 1) + ' من ' + it.items.length + '</span><span class="w-dots" aria-hidden="true">' + it.items.map((_, i) => '<i class="' + (i < idx ? 'ok' : i === idx ? 'on' : '') + '"></i>').join('') + '</span></div>' +
        '<div class="w-item">' + fmt(item.text) + '</div>' +
        '<div class="w-cats" role="group" aria-label="اختر الفئة المناسبة">' + it.categories.map((c) => '<button type="button" class="w-cat" data-cat="' + esc(c.id) + '">' + esc(c.label) + '</button>').join('') + '</div>' +
        '<div class="w-feedback" id="wFeedback" aria-live="polite"></div>';
      const fb = root.querySelector('#wFeedback');
      const btns = Array.prototype.slice.call(root.querySelectorAll('.w-cat'));
      btns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.dataset.cat === item.cat) {
            btns.forEach((x) => { x.disabled = true; x.classList.remove('is-wrong'); });
            fb.className = 'w-feedback is-show ok';
            fb.innerHTML = '<strong>إجابة موفقة</strong><p>' + fmt(item.why) + '</p><button type="button" class="w-next" id="wNext">' + (idx + 1 < it.items.length ? 'العنصر التالي' : 'أكملت التصنيف') + ' ' + icon('arrowLeft') + '</button>';
            const nx = fb.querySelector('#wNext');
            nx.addEventListener('click', () => { idx++; step(true); });
            nx.focus({ preventScroll: true });
          } else {
            btns.forEach((x) => x.classList.remove('is-wrong'));
            btn.classList.add('is-wrong');
            fb.className = 'w-feedback is-show bad';
            fb.innerHTML = '<strong>ليست الفئة الأنسب</strong><p>أعد قراءة العنصر وفكّر في الشرط الفاصل بين الفئات، ثم جرّب مرة أخرى.</p>';
          }
        });
      });
      if (focusFirst) { const f = root.querySelector('.w-cat'); if (f) f.focus({ preventScroll: true }); }
    }
    step(false);
  }

  function mountOrder(root, it, done, onAllDone) {
    const original = it.items;
    const n = original.length;
    const doneHtml = () => '<div class="w-done">' + doneBanner + '<div class="w-seq">' + original.map((x, i) =>
      '<div class="w-seq-slot ok"><span class="slot-no">' + (i + 1) + '</span><div class="slot-text"><strong>' + fmt(x.text) + '</strong><p class="slot-why">' + fmt(x.why) + '</p></div></div>').join('') + '</div></div>';
    if (done) { root.innerHTML = doneHtml(); return; }
    const hashBase = hashStr(it.title + '|' + it.prompt);
    let shuffled = seededShuffle(original.map((x, i) => ({ text: x.text, why: x.why, _i: i })), hashBase);
    if (shuffled.every((x, i) => x._i === i)) shuffled.push(shuffled.shift());
    let sel = [], bad = new Set(), msg = null;
    function render() {
      root.innerHTML =
        '<div class="w-progress"><span>اخترت ' + sel.length + ' من ' + n + ' خطوات</span><span class="w-dots" aria-hidden="true">' + original.map((_, i) => '<i class="' + (i < sel.length ? (bad.has(i) ? 'on' : 'ok') : '') + '"></i>').join('') + '</span></div>' +
        '<div class="w-seq" aria-label="تسلسلك">' + original.map((_, i) => {
          const id = sel[i];
          const item = id != null ? original[id] : null;
          return '<div class="w-seq-slot ' + (item ? '' : 'empty') + ' ' + (bad.has(i) ? 'bad' : '') + '"><span class="slot-no">' + (i + 1) + '</span><span class="slot-text">' + (item ? fmt(item.text) : 'اختر الخطوة التالية من الأسفل') + '</span></div>';
        }).join('') + '</div>' +
        '<div class="w-pool">' + shuffled.filter((x) => sel.indexOf(x._i) === -1).map((x) =>
          '<button type="button" class="w-pool-item" data-pick="' + x._i + '"><span>' + fmt(x.text) + '</span>' + icon('plus') + '</button>').join('') + '</div>' +
        '<div class="w-feedback ' + (msg ? 'is-show ' + msg.tone : '') + '" id="wFeedback" aria-live="polite">' + (msg ? '<strong>' + esc(msg.title) + '</strong><p>' + fmt(msg.text) + '</p>' : '') + '</div>' +
        '<div class="w-actions">' +
          (sel.length === n ? '<button type="button" class="w-check" id="wCheck">تحقق من الترتيب</button>' : '') +
          (sel.length > 0 ? '<button type="button" class="w-clear" id="wClear">أعد الترتيب</button>' : '') +
        '</div>';
      const pool = Array.prototype.slice.call(root.querySelectorAll('.w-pool-item'));
      pool.forEach((btn) => btn.addEventListener('click', () => {
        const id = Number(btn.dataset.pick);
        if (sel.indexOf(id) === -1) sel.push(id);
        msg = null; bad = new Set();
        render();
        const next = root.querySelector('.w-pool-item'); if (next) next.focus({ preventScroll: true }); else { const c = root.querySelector('#wCheck'); if (c) c.focus({ preventScroll: true }); }
      }));
      const clear = root.querySelector('#wClear');
      if (clear) clear.addEventListener('click', () => { sel = []; msg = null; bad = new Set(); render(); const f = root.querySelector('.w-pool-item'); if (f) f.focus({ preventScroll: true }); });
      const check = root.querySelector('#wCheck');
      if (check) check.addEventListener('click', () => {
        const wrong = [];
        for (let i = 0; i < n; i++) if (sel[i] !== i) wrong.push(i);
        if (!wrong.length) { onAllDone(); root.innerHTML = doneHtml(); return; }
        bad = new Set(wrong);
        msg = { tone: 'bad', title: 'الترتيب غير مكتمل', text: 'المواضع المعلّمة بالأحمر ليست في مكانها الصحيح. أعد الترتيب ثم جرّب من جديد.' };
        render();
        const c = root.querySelector('#wCheck'); if (c) c.focus({ preventScroll: true });
      });
    }
    render();
  }

  function mountMatch(root, it, done, onAllDone) {
    const pairs = it.pairs;
    const doneHtml = () => '<div class="w-done">' + doneBanner + pairs.map((p) =>
      '<div class="w-done-row"><span class="ok-ic">' + icon('check') + '</span><div><strong>' + fmt(p.left) + '<span class="w-tag">' + fmt(p.right) + '</span></strong><p>' + fmt(p.why) + '</p></div></div>').join('') + '</div>';
    if (done) { root.innerHTML = doneHtml(); return; }
    let rightOrder = seededShuffle(pairs.map((_, i) => i), hashStr(it.title + '|' + it.prompt + '|right'));
    if (rightOrder.every((x, i) => x === i)) rightOrder.push(rightOrder.shift());
    const leftOrder = pairs.map((_, i) => i);
    let selLeft = null, matched = new Set(), wrong = null, msg = null;
    function render(focusKey) {
      root.innerHTML =
        '<div class="w-match-head"><span>المصطلح أو الحالة</span><span>ما يقابله</span></div>' +
        '<div class="w-match-grid">' +
          '<div class="w-match-col">' + leftOrder.map((i) => {
            const p = pairs[i];
            const cls = matched.has(i) ? 'is-done' : (selLeft === i ? 'is-sel' : (wrong && wrong.side === 'left' && wrong.idx === i ? 'is-wrong' : ''));
            return '<button type="button" class="w-match-item ' + cls + '" data-side="left" data-idx="' + i + '" ' + (matched.has(i) ? 'disabled' : '') + '>' + (matched.has(i) ? icon('check') : '') + '<span>' + fmt(p.left) + '</span></button>';
          }).join('') + '</div>' +
          '<div class="w-match-col">' + rightOrder.map((i) => {
            const p = pairs[i];
            const cls = matched.has(i) ? 'is-done' : (wrong && wrong.side === 'right' && wrong.idx === i ? 'is-wrong' : '');
            return '<button type="button" class="w-match-item ' + cls + '" data-side="right" data-idx="' + i + '" ' + (matched.has(i) ? 'disabled' : '') + '>' + (matched.has(i) ? icon('check') : '') + '<span>' + fmt(p.right) + '</span></button>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="w-match-hint ' + (msg ? 'is-show ' + msg.tone : '') + '" id="wMatchMsg" aria-live="polite">' + (msg ? fmt(msg.text) : '') + '</div>';
      Array.prototype.slice.call(root.querySelectorAll('.w-match-item')).forEach((btn) => {
        btn.addEventListener('click', () => {
          const side = btn.dataset.side, idx = Number(btn.dataset.idx);
          if (matched.has(idx)) return;
          if (side === 'left') {
            selLeft = idx; wrong = null; msg = { tone: '', text: 'اختر الآن ما يقابل «' + pairs[idx].left + '» من العمود الثاني.' };
            render('left-' + idx);
            return;
          }
          if (selLeft === null) {
            wrong = null; msg = { tone: 'bad', text: 'اختر أولاً مصطلحاً من العمود الأول، ثم اختر ما يقابله من العمود الثاني.' };
            render('right-' + idx);
            return;
          }
          if (idx === selLeft) {
            const p = pairs[idx];
            matched.add(idx); selLeft = null; wrong = null;
            msg = { tone: 'ok', text: 'تطابق صحيح: ' + p.left + ' ↔ ' + p.right + '. ' + p.why };
            if (matched.size === pairs.length) { onAllDone(); root.innerHTML = doneHtml(); return; }
            render('next-left');
          } else {
            wrong = { side: 'right', idx: idx, leftIdx: selLeft };
            msg = { tone: 'bad', text: 'هذان العنصران لا يتطابقان. أعد المحاولة.' };
            selLeft = null;
            render('right-' + idx);
          }
        });
      });
      if (focusKey) {
        let el = null;
        if (focusKey === 'next-left') el = root.querySelector('.w-match-col .w-match-item:not(.is-done)');
        else { const parts = focusKey.split('-'); el = root.querySelector('.w-match-item[data-side="' + parts[0] + '"][data-idx="' + parts[1] + '"]'); }
        if (el) el.focus({ preventScroll: true });
      }
    }
    render('');
  }

  function mountPick(root, it, done, onAllDone) {
    const correctIdx = it.options.findIndex((o) => o.correct);
    const doneHtml = () => '<div class="w-done">' + doneBanner + '<div class="w-done-row"><span class="ok-ic">' + icon('check') + '</span><div><strong>' + fmt(it.options[correctIdx].text) + '</strong><p>' + fmt(it.options[correctIdx].feedback) + '</p></div></div></div>';
    if (done) { root.innerHTML = doneHtml(); return; }
    let disabled = new Set(), msg = null;
    function render(focusIdx) {
      root.innerHTML =
        '<div class="w-pick">' + it.options.map((o, i) => {
          const wrongCls = disabled.has(i) ? 'is-wrong' : '';
          return '<button type="button" class="w-pick-opt ' + wrongCls + '" data-opt="' + i + '" ' + (disabled.has(i) ? 'disabled' : '') + '>' + (disabled.has(i) ? '<span class="ok-ic" style="background:#A2362B">' + icon('close') + '</span>' : '') + '<span>' + fmt(o.text) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="w-feedback ' + (msg ? 'is-show ' + msg.tone : '') + '" aria-live="polite">' + (msg ? '<strong>' + esc(msg.title) + '</strong><p>' + fmt(msg.text) + '</p>' : '') + '</div>';
      Array.prototype.slice.call(root.querySelectorAll('.w-pick-opt')).forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.opt);
          if (it.options[i].correct) { onAllDone(); root.innerHTML = doneHtml(); return; }
          disabled.add(i);
          msg = { tone: 'bad', title: 'ليست الخيار الأصح', text: it.options[i].feedback };
          render(i);
        });
      });
      if (focusIdx != null) { const f = root.querySelector('.w-pick-opt:not(:disabled)'); if (f) f.focus({ preventScroll: true }); }
    }
    render(null);
  }

  /* ------------------------------------------------------------------ check + progress sync */
  function mountCheck(b, root) {
    const c = b.check;
    const r = rec(b.id);
    const already = !!r.check;
    root.innerHTML =
      '<div class="block-head"><span class="b-ic">' + icon('target') + '</span><h2 id="checkTitle">تأكد قبل أن تكمل</h2></div>' +
      '<p class="check-q">' + fmt(c.question) + '</p>' +
      '<div class="check-opts" role="group" aria-label="خيارات الإجابة">' + c.options.map((o, i) =>
        '<button type="button" class="check-opt" data-opt="' + i + '"><span class="opt-letter">' + AR_LETTERS[i] + '</span><span>' + fmt(o) + '</span></button>').join('') + '</div>' +
      '<div class="check-explain" id="checkFeedback" aria-live="polite"></div>';
    const fb = root.querySelector('#checkFeedback');
    const btns = Array.prototype.slice.call(root.querySelectorAll('.check-opt'));
    function showCorrect(announce) {
      btns.forEach((el, i) => {
        el.disabled = true;
        el.classList.toggle('is-correct', i === c.correct);
        el.classList.toggle('is-dim', i !== c.correct);
        el.classList.remove('is-wrong');
      });
      fb.className = 'check-explain is-show is-correct';
      fb.innerHTML = '<strong>' + icon('checkCircle') + ' إجابة صحيحة</strong><p>' + fmt(c.explain) + '</p>';
      if (announce) say('إجابة صحيحة. ' + c.explain);
    }
    if (already) { showCorrect(false); return; }
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.opt);
        if (i === c.correct) {
          setCheckDone(b, i);
          showCorrect(true);
        } else {
          btn.classList.add('is-wrong');
          btn.disabled = true;
          fb.className = 'check-explain is-show is-wrong';
          fb.innerHTML = '<strong>' + icon('info') + 'ليست الإجابة الصحيحة</strong><p>أعد قراءة الفكرة الأساسية في اللقمة، ثم اختر خياراً آخر.</p>';
          const nxt = root.querySelector('.check-opt:not(:disabled)');
          if (nxt) nxt.focus({ preventScroll: true });
        }
      });
    });
  }

  function setInteractiveDone(b) {
    const was = isDone(b.id);
    const r = ensureRec(b.id);
    r.interactive = true;
    saveState();
    afterProgress(b, was);
  }
  function setCheckDone(b, selected) {
    const was = isDone(b.id);
    const r = ensureRec(b.id);
    r.check = true; r.selected = selected;
    saveState();
    afterProgress(b, was);
  }
  function toggleManualDone(b) {
    const was = isDone(b.id);
    const r = ensureRec(b.id);
    if (was) { r.manual = false; r.interactive = false; r.check = false; r.selected = null; }
    else { r.manual = true; }
    saveState();
    afterProgress(b, was);
    if (!was && isDone(b.id)) toast('حُدّدت اللقمة كمكتملة.');
    else if (was && !isDone(b.id)) toast('أُلغي تحديد اللقمة كمكتملة.');
  }
  function afterProgress(b, wasDone) {
    renderRail();
    renderTopbar();
    updateNextBar(b);
    if (!wasDone && isDone(b.id)) {
      toast('أحسنت، اكتملت اللقمة. تابع إلى التالية.');
      say('اكتملت اللقمة. يمكنك الانتقال إلى اللقمة التالية.');
    }
  }

  /* ------------------------------------------------------------------ views */
  function render() {
    if (ui.view === 'home') { renderHome(); return; }
    if (ui.view === 'complete') { renderComplete(); return; }
    renderStudy();
  }

  function renderHome() {
    viewHome.hidden = false; viewStudy.hidden = true;
    studyMain.innerHTML = ''; rail.innerHTML = '';
    document.body.classList.remove('is-study');
    document.title = 'معمل النمذجة | هندسة البرمجيات 1 لقمة لقمة';
    setTheme('blue');
    const cur = firstIncomplete();
    const done = doneCount(), pct = percentDone();
    const completedLectures = LECTURES.filter(lectureDone).length;
    const notesAll = allNotes();
    const previewNotes = notesAll.slice().sort((a, b) => {
      const prio = { error: 0, gap: 1, tip: 2, source: 3 };
      return (prio[a.kind] - prio[b.kind]) || (a.lecture.order - b.lecture.order);
    }).slice(0, 3);

    const deckNext = cur
      ? '<div class="deck-next"><div class="deck-next-copy"><span>التالي في رحلتك</span><strong>' + esc(cur._lecture.shortTitle) + ': ' + esc(cur.title) + '</strong></div><button type="button" class="btn btn-primary" data-action="resume">' + (done ? 'أكمل' : 'ابدأ') + '</button></div>'
      : '<div class="deck-next"><div class="deck-next-copy"><span>أنجزت كل اللقم</span><strong>المادة كاملة بين يديك</strong></div><button type="button" class="btn btn-primary" data-action="go-complete">الإنجاز</button></div>';

    const rows = LECTURES.map((L) => {
      const ld = lectureDoneCount(L), lp = Math.round((ld / L.bites.length) * 100);
      const unlocked = lectureUnlocked(L), finished = lectureDone(L);
      const status = finished ? { cls: 'done', ic: 'checkCircle', label: 'مكتملة' }
        : unlocked ? (ld > 0 ? { cls: 'progress', ic: 'play', label: 'قيد التقدم' } : { cls: 'current', ic: 'arrowLeft', label: 'ابدأ هنا' })
        : { cls: 'locked', ic: 'lock', label: 'تُفتح لاحقاً' };
      return '<button type="button" class="lec-row theme-' + esc(L.theme) + ' ' + status.cls + '" data-open-lec="' + esc(L.id) + '">' +
        '<span class="lec-row-top"><span class="lec-label">' + esc(L._label) + '</span><span class="lec-status">' + icon(status.ic) + esc(status.label) + '</span></span>' +
        '<span class="lec-row-main"><span class="lec-titles"><strong>' + esc(L.shortTitle) + '</strong><em>' + esc(cleanTitle(L)) + '</em></span></span>' +
        '<span class="lec-desc">' + esc(L.subtitle) + '</span>' +
        '<span class="lec-row-foot"><span class="lec-meta">' + L.bites.length + ' لقم · ' + lectureMinutes(L) + ' دقيقة</span><span class="bar" aria-hidden="true"><i style="width:' + lp + '%"></i></span><span class="lec-pct">' + lp + '%</span></span>' +
        '</button>';
    }).join('');

    const notesHtml = previewNotes.length ? previewNotes.map((n) => {
      const meta = NOTE_KIND[n.kind] || NOTE_KIND.tip;
      return '<article class="note-card kind-' + n.kind + '"><div class="note-meta"><span class="note-kind">' + icon(meta.icon) + ' ' + meta.label + '</span><span class="note-src">' + esc(n.lecture._label) + '</span></div><h3>' + esc(n.title) + '</h3><p>' + fmt(n.text) + '</p></article>';
    }).join('') : '';

    viewHome.innerHTML =
      '<div class="wrap">' +
        '<section class="hero">' +
          '<div class="hero-copy">' +
            '<h1 class="enter-up" style="--d:0ms"><span class="hero-line-1">هندسة البرمجيات،</span><span class="hero-line-2">لقمة لقمة.</span></h1>' +
            '<p class="hero-lead enter-up" style="--d:70ms">شرح كامل لمحاضرات المادة السبع، مكتوب من نصوص المحاضرات نفسها. كل لقمة تشرح فكرة واحدة، بمثال محلول، وتجربة تفعلها بيدك، وسؤال تحقق. ولك أن تنتقل بين اللقم من الفهرس، أو تبحث عن أي موضوع، أو تحدّد اللقمة كمكتملة.</p>' +
            '<div class="hero-cta enter-up" style="--d:140ms">' +
              '<button type="button" class="btn btn-primary" data-action="' + (cur ? 'resume' : 'go-complete') + '">' + (cur ? (done ? 'أكمل من حيث توقفت' : 'ابدأ الرحلة') : 'استعرض إنجازك') + ' ' + icon('arrowLeft') + '</button>' +
              '<button type="button" class="btn btn-text" data-scroll="curriculum">تصفّح خريطة المحاضرات</button>' +
            '</div>' +
            '<ul class="hero-facts enter-up" style="--d:200ms">' +
              '<li><span class="fact-dot"></span><strong>' + LECTURES.length + '</strong> محاضرات</li>' +
              '<li><span class="fact-dot"></span><strong>' + TOTAL + '</strong> لقمة تفاعلية</li>' +
              '<li><span class="fact-dot"></span><strong>' + TOTAL_MIN + '</strong> دقيقة تعلّم</li>' +
            '</ul>' +
          '</div>' +
          '<aside class="progress-deck enter-up" style="--d:120ms" aria-label="ملخص تقدمك">' +
            '<div class="deck-top"><span>تقدّمك في المادة</span><span class="deck-frac">' + done + ' من ' + TOTAL + ' لقمة</span></div>' +
            '<div class="ring-wrap">' + ringSvg(pct) + '<div class="ring-center"><strong>' + pct + '%</strong><span>مكتمل</span></div></div>' +
            deckNext +
          '</aside>' +
        '</section>' +

        '<section class="how" aria-labelledby="howTitle">' +
          '<div class="how-intro"><h2 id="howTitle">لقمة واحدة تكفي كل مرة</h2><p>أنجز التجربة وأجب عن سؤال التحقق لتفتح اللقمة التالية، أو تجاوزها من الفهرس وحدّدها كمكتملة إن شئت. هكذا تبني الفهم على أساس ثابت، لا على قراءة سريعة.</p></div>' +
          '<ol class="how-steps">' +
            '<li><strong>افهم الفكرة</strong><span>شرح مركز بلغة واضحة، مع المصطلح الإنجليزي والإشارة إلى صفحة المحاضرة.</span></li>' +
            '<li><strong>تتبّع مثالاً</strong><span>مثال واقعي محلول خطوة خطوة، من أول الشرط إلى النتيجة.</span></li>' +
            '<li><strong>جرّب بيدك</strong><span>صنّف، رتّب، صِل، أو اختر داخل تجربة تفاعلية تصحح لك فوراً.</span></li>' +
            '<li><strong>أثبت الفهم</strong><span>سؤال تحقق قصير يثبّت الفكرة ويفتح اللقمة التالية بعد إجابته الصحيحة.</span></li>' +
          '</ol>' +
        '</section>' +

        '<section class="curriculum" id="curriculum" aria-labelledby="currTitle">' +
          '<div class="section-head"><div><h2 id="currTitle">خريطة المحاضرات السبع</h2><p>المسار مرتب كما في ملفات المحاضرات، والملف السابع يغطي المحاضرتين السابعة والثامنة معاً. يمكنك الانتقال بين المحاضرات واللقم بحرية من الفهرس، والبحث عن أي موضوع، والعودة دائماً إلى ما أنجزته.</p></div></div>' +
          '<div class="lec-list">' + rows + '</div>' +
        '</section>' +

        (notesHtml ? '<section class="notes-preview" aria-labelledby="notesPreviewTitle">' +
          '<div class="section-head"><div><h2 id="notesPreviewTitle">ملاحظات تستحق التوقف</h2><p>تصحيحات أو ثغرات في المحاضرات، وتوضيحات وروابط تساعدك على الفهم. لا نخترع أخطاء، وكل ملاحظة موثقة بصاحبها.</p></div></div>' +
          '<div class="notes-preview-grid">' + notesHtml + '</div>' +
          '<div class="notes-preview-foot"><button type="button" class="btn btn-tonal" data-action="open-notes">' + icon('notes') + ' كل ملاحظات المختبر (' + notesAll.length + ')</button></div>' +
        '</section>' : '') +
      '</div>' +
      '<footer class="site-footer"><div class="footer-in">' +
        '<p class="footer-title">لقمة لقمة،<br>حتى آخر مخطط.</p>' +
        '<div class="footer-row"><p class="footer-note">المحتوى مكتوب من نصوص المحاضرات السبع المفرغة، والأمثلة والتفاعلات إضافات تعليمية موضحة داخل اللقم. الملاحظات تجمع التصحيحات والثغرات والربط المفيد.</p>' +
        '<div class="footer-actions"><button type="button" class="btn btn-text" data-action="open-notes">' + icon('notes') + ' ملاحظات المختبر</button><button type="button" class="btn btn-text" data-scroll="curriculum">' + icon('layers') + ' خريطة المحاضرات</button></div></div>' +
        '<div class="footer-row"><span style="font-size:13.5px;color:#98A4B8">معمل النمذجة · هندسة البرمجيات 1 · 2026-2027</span><button type="button" class="reset-link" data-action="reset">إعادة ضبط التقدم</button></div>' +
      '</div></footer>';

    renderTopbar();
  }

  function renderRail() {
    if (ui.view === 'home' || ui.view === 'complete') return;
    const L = findLecture(ui.lectureId) || LECTURES[0];
    const ld = lectureDoneCount(L), lp = Math.round((ld / L.bites.length) * 100);
    rail.innerHTML =
      '<div class="rail-lec"><span class="rail-kicker">' + esc(L._label) + '</span><h2>' + esc(L.shortTitle) + '</h2>' +
        '<div class="rail-prog"><span class="bar" aria-hidden="true"><i style="width:' + lp + '%"></i></span><span>' + ld + ' من ' + L.bites.length + '</span></div></div>' +
      '<div class="rail-title-row"><span>لقم المحاضرة</span><button type="button" class="icon-btn" data-action="open-map" aria-label="خريطة المادة">' + icon('map') + '</button></div>' +
      '<ol class="rail-list">' + L.bites.map((b, i) => {
        const done = isDone(b.id);
        const current = b.id === ui.biteId;
        const cls = (done ? 'done ' : '') + (current ? 'current' : '');
        const ic = done ? 'check' : 'arrowLeft';
        return '<li><button type="button" class="rail-bite ' + cls + '" data-open-bite="' + esc(b.id) + '" ' + (b.id === ui.biteId ? 'aria-current="step"' : '') + '><span class="rb-ic">' + icon(ic) + '</span><span class="rb-title">' + esc(b.title) + '</span></button></li>';
      }).join('') + '</ol>' +
      '<div class="rail-foot">' +
        '<button type="button" class="btn btn-tonal btn-sm" data-open-lec="' + esc(L.id) + '">' + icon('book') + ' غلاف المحاضرة</button>' +
        '<button type="button" class="btn btn-text btn-sm" data-action="open-notes" data-lec="' + esc(L.id) + '">' + icon('notes') + ' ملاحظات المحاضرة</button>' +
      '</div>';
  }

  function renderStudy() {
    viewHome.hidden = true; viewHome.innerHTML = ''; viewStudy.hidden = false;
    document.body.classList.add('is-study');
    document.title = 'معمل النمذجة | هندسة البرمجيات 1 لقمة لقمة';
    const L = findLecture(ui.lectureId) || LECTURES[0];
    ui.lectureId = L.id;
    setTheme(L.theme);
    renderRail();
    if (ui.view === 'cover') studyMain.innerHTML = coverHtml(L);
    else if (ui.view === 'lecDone') studyMain.innerHTML = lecDoneHtml(L);
    else {
      const b = findBite(ui.biteId) || L.bites[0];
      ui.biteId = b.id;
      studyMain.innerHTML = biteHtml(b);
      const benchRoot = document.getElementById('benchMount');
      const checkRoot = document.getElementById('checkMount');
      if (benchRoot) mountInteractive(b, benchRoot);
      if (checkRoot) mountCheck(b, checkRoot);
    }
    renderTopbar();
  }

  function coverHtml(L) {
    const locked = !lectureUnlocked(L);
    const finished = lectureDone(L);
    const started = L.bites.some((b) => isDone(b.id));
    const ld = lectureDoneCount(L);
    const notes = allNotes(L.id);
    const ctaLabel = finished ? 'راجع من البداية' : started ? 'أكمل من حيث توقفت' : 'ابدأ المحاضرة';
    return '<article class="lesson" aria-labelledby="coverTitle">' +
      '<div class="cover-hero">' +
        '<span class="cover-label">' + esc(L._label) + '</span>' +
        '<h1 id="coverTitle" class="' + (cleanTitle(L).length > 34 ? 'is-long' : '') + '">' + esc(cleanTitle(L)) + '</h1>' +
        '<p class="cover-sub">' + esc(L.subtitle) + '</p>' +
        '<p class="cover-big">' + fmt(L.bigIdea) + '</p>' +
        '<div class="cover-meta"><span>' + icon('layers') + L.bites.length + ' لقم</span><span>' + icon('clock') + ' ' + lectureMinutes(L) + ' دقيقة</span><span>' + icon('book') + ' ' + L.source.pages + ' صفحة مصدر</span>' + (started ? '<span>' + icon('checkCircle') + ' أنجزت ' + ld + ' من ' + L.bites.length + '</span>' : '') + '</div>' +
      '</div>' +
      '<p class="prose" style="margin-top:24px"><span style="font-size:18.5px;line-height:1.95">' + fmt(L.intro) + '</span></p>' +
      (locked ? '<div class="cover-lock">' + icon('lock') + '<span>هذه المحاضرة تُفتح بعد إكمال اللقم الأخيرة في المحاضرة السابقة. يمكنك الآن قراءة خطتها وأهدافها.</span></div>' : '') +
      '<div class="cover-grid">' +
        '<section class="cover-panel"><h2>ماذا ستتقن في هذه المحاضرة؟</h2><ul class="outcome-list">' + (L.outcomes || []).map((o) => '<li><span class="oc-ic">' + icon('check') + '</span><span>' + fmt(o) + '</span></li>').join('') + '</ul></section>' +
        '<section class="cover-panel"><h2>ملاحظات المختبر على المحاضرة</h2><div class="cover-notes">' + notes.slice(0, 2).map((n) => {
          const meta = NOTE_KIND[n.kind] || NOTE_KIND.tip;
          return '<div class="cover-note"><span class="note-kind">' + icon(meta.icon) + ' ' + meta.label + '</span><strong>' + esc(n.title) + '</strong><p>' + fmt(n.text) + '</p></div>';
        }).join('') + '<button type="button" class="btn btn-text btn-sm cover-note-more" data-action="open-notes" data-lec="' + esc(L.id) + '">' + (notes.length > 2 ? 'كل الملاحظات (' + notes.length + ')' : 'افتح ملاحظات المختبر') + ' ' + icon('arrowLeft') + '</button></div></section>' +
      '</div>' +
      '<div class="cover-cta">' +
        (locked
          ? '<button type="button" class="btn btn-accent" disabled>' + icon('lock') + ' مقفلة الآن</button>'
          : '<button type="button" class="btn btn-accent" data-action="start-lecture" data-lec="' + esc(L.id) + '">' + esc(ctaLabel) + ' ' + icon('arrowLeft') + '</button>' +
            (finished ? '<button type="button" class="btn btn-tonal" data-action="open-lecture-done" data-lec="' + esc(L.id) + '">' + icon('checkCircle') + ' الخلاصة ومصائد الامتحان</button>' : '')) +
      '</div>' +
    '</article>';
  }

  function biteHtml(b) {
    const L = b._lecture, idx = b._index;
    const segs = L.bites.map((x, i) => {
      if (isDone(x.id)) return '<i class="done"></i>';
      if (i === idx) return '<i class="now"></i>';
      return '<i></i>';
    }).join('');
    const note = b.note
      ? '<aside class="bite-note"><span class="bn-ic">' + icon('bulb') + '</span><div><strong>' + esc(b.note.title) + '</strong><p>' + fmt(b.note.text) + '</p></div></aside>'
      : '';
    return '<article class="lesson" data-theme="' + esc(L.theme) + '">' +
      '<div class="lesson-top">' +
        '<button type="button" class="btn btn-tonal btn-sm mobile-map-btn" data-action="open-map">' + icon('map') + ' لقم المحاضرة</button>' +
        '<div class="lesson-crumb"><span class="crumb-lec">' + esc(L._label) + ' · ' + esc(L.shortTitle) + '</span><span class="crumb-sep" aria-hidden="true">/</span><span>اللقمة ' + (idx + 1) + ' من ' + L.bites.length + '</span></div>' +
        '<a class="src-link" href="' + pdfHref(L, b.sourcePages) + '" target="_blank" rel="noopener">' + icon('external') + ' المصدر: صفحة ' + esc(pagesLabel(b.sourcePages)) + '</a>' +
      '</div>' +
      '<div class="lesson-progress" aria-hidden="true">' + segs + '</div>' +
      '<h1 class="lesson-title enter-up' + (b.title.length > 56 ? ' is-xlong' : b.title.length > 40 ? ' is-long' : '') + '" style="--d:0ms">' + esc(b.title) + '</h1>' +
      '<p class="lesson-idea enter-up" style="--d:50ms">' + fmt(b.idea) + '</p>' +
      '<p class="lesson-meta enter-up" style="--d:80ms">' + icon('clock') + esc(b.minutes) + ' دقائق قراءة وتجربة</p>' +
      '<div class="prose">' + b.body.map(renderBlock).join('') + '</div>' +
      renderExample(b.example, 0) +
      '<section class="bench enter-up" style="--d:100ms" aria-labelledby="benchTitle">' +
        '<div class="block-head"><span class="b-ic">' + icon('flask') + '</span><h2 id="benchTitle">' + esc(b.interactive.title) + '</h2></div>' +
        '<p class="bench-prompt">' + fmt(b.interactive.prompt) + '</p>' +
        '<div class="bench-mount" id="benchMount"></div>' +
      '</section>' +
      '<section class="check enter-up" style="--d:140ms" aria-labelledby="checkTitle" id="checkMount"></section>' +
      note +
      nextBarHtml(b) +
    '</article>';
  }

  function nextBarHtml(b) {
    const L = b._lecture, idx = b._index, last = idx === L.bites.length - 1;
    const ready = isDone(b.id);
    const manual = !!rec(b.id).manual;
    const manualBtn = (!ready || manual)
      ? '<button type="button" class="btn btn-text btn-sm manual-toggle" data-action="toggle-manual">' + icon(manual ? 'close' : 'check') + (manual ? 'إلغاء الإكمال' : 'تحديد كمكتملة') + '</button>'
      : '';
    if (!ready) {
      return '<div class="next-bar" id="nextBar"><div class="next-hint">' + icon('lock') + '<span>أكمل التجربة وسؤال التحقق، أو حدّد اللقمة كمكتملة، ثم تابع إلى التالية.</span></div><div class="next-actions">' + manualBtn + '<button type="button" class="btn btn-accent" disabled>' + (last ? 'خاتمة المحاضرة' : 'اللقمة التالية') + ' ' + icon('arrowLeft') + '</button></div></div>';
    }
    const next = last ? null : L.bites[idx + 1];
    return '<div class="next-bar is-ready" id="nextBar"><div class="next-copy"><span>' + (last ? 'خطوة أخيرة في المحاضرة' : 'التالي في المحاضرة') + '</span><strong>' + esc(last ? 'خلاصة المحاضرة ومصائد الامتحان' : next.title) + '</strong></div><div class="next-actions">' + manualBtn + '<button type="button" class="btn btn-accent" data-next>' + (last ? 'خاتمة المحاضرة' : 'اللقمة التالية') + ' ' + icon('arrowLeft') + '</button></div></div>';
  }
  function updateNextBar(b) {
    const old = document.getElementById('nextBar');
    if (old) old.outerHTML = nextBarHtml(b);
  }

  function lecDoneHtml(L) {
    const notes = allNotes(L.id);
    const nextL = LECTURES.find((x) => x.order === L.order + 1);
    return '<article class="lesson" aria-labelledby="finishTitle">' +
      '<div class="finish-hero">' +
        '<span class="finish-mark">' + icon('check') + '</span>' +
        '<p class="finish-kicker">أنجزت ' + L.bites.length + ' من ' + L.bites.length + ' لقم</p>' +
        '<h1 id="finishTitle">أنهيت ' + esc(L._label) + ': ' + esc(L.shortTitle) + '</h1>' +
        '<p class="finish-sub">' + esc(L.subtitle) + '</p>' +
      '</div>' +
      '<section class="finish-section"><h2>خلاصة المحاضرة</h2><ul class="recap-list">' + (L.recap || []).map((x) => '<li><span class="rc-ic">' + icon('check') + '</span><span>' + fmt(x) + '</span></li>').join('') + '</ul></section>' +
      '<section class="finish-section"><h2>مصائد الامتحان</h2><div class="trap-list">' + (L.examTraps || []).map((x) => '<div class="trap">' + icon('warn') + '<span>' + fmt(x) + '</span></div>').join('') + '</div></section>' +
      '<section class="finish-section"><h2>ملاحظات المختبر على هذه المحاضرة</h2><div class="finish-notes">' + notes.map((n) => {
        const meta = NOTE_KIND[n.kind] || NOTE_KIND.tip;
        return '<article class="note-card kind-' + n.kind + '"><div class="note-meta"><span class="note-kind">' + icon(meta.icon) + ' ' + meta.label + '</span>' + (n.bite ? '<span class="note-src">' + esc(n.bite.title) + '</span>' : '') + '</div><h3>' + esc(n.title) + '</h3><p>' + fmt(n.text) + '</p></article>';
      }).join('') + '<button type="button" class="btn btn-text btn-sm" data-action="open-notes" data-lec="' + esc(L.id) + '">' + icon('notes') + ' كل ملاحظات المحاضرة</button></div></section>' +
      '<div class="next-bar is-ready"><div class="next-copy"><span>' + (nextL ? 'المحاضرة التالية' : 'وصلت إلى آخر محاضرة') + '</span><strong>' + esc(nextL ? nextL._label + ': ' + nextL.shortTitle : 'راجع إنجازك الكامل واستعرض الخريطة') + '</strong></div>' +
        (nextL
          ? '<button type="button" class="btn btn-accent" data-action="next-lecture" data-lec="' + esc(nextL.id) + '">' + icon('arrowLeft') + ' المحاضرة التالية</button>'
          : '<button type="button" class="btn btn-accent" data-action="go-complete">' + icon('checkCircle') + ' شهادة الإنجاز</button>') +
      '</div>' +
    '</article>';
  }

  function renderComplete() {
    viewHome.hidden = false; viewStudy.hidden = true;
    studyMain.innerHTML = ''; rail.innerHTML = '';
    document.body.classList.remove('is-study');
    setTheme('blue');
    const pct = 100;
    const rows = LECTURES.map((L) => '<button type="button" class="complete-row theme-' + esc(L.theme) + '" data-open-lec="' + esc(L.id) + '"><span><strong>' + esc(L._label) + ': ' + esc(L.shortTitle) + '</strong><span>' + L.bites.length + ' لقم · ' + lectureMinutes(L) + ' دقيقة</span></span><span class="row-ok">' + icon('check') + '</span></button>').join('');
    viewHome.innerHTML =
      '<div class="wrap complete-wrap">' +
        '<section class="complete-hero">' +
          '<div class="complete-copy">' +
            '<span class="complete-kicker">' + icon('checkCircle') + ' المادة كاملة</span>' +
            '<h1>وصلت إلى آخر لقمة.</h1>' +
            '<p class="complete-lead">أنجزت ' + TOTAL + ' لقمة عبر ' + LECTURES.length + ' محاضرات. لم تكن قراءة سريعة: أمام كل فكرة توقفت عند مثال، وجرّبت بيدك، وأثبت الفهم. خذ جولة مراجعة على الخلاصات ومصائد الامتحان قبل أن تغلق الدفتر.</p>' +
            '<div class="hero-cta"><button type="button" class="btn btn-primary" data-action="open-notes">' + icon('notes') + ' ملاحظات المختبر</button><button type="button" class="btn btn-text" data-action="home">العودة إلى الرئيسية</button></div>' +
          '</div>' +
          '<div class="complete-deck">' +
            '<div class="ring-wrap">' + ringSvg(pct, { size: 190 }) + '<div class="ring-center"><strong>100%</strong><span>مكتمل</span></div></div>' +
            '<div class="complete-stats"><div><strong>' + TOTAL + '</strong><span>لقمة</span></div><div><strong>' + LECTURES.length + '</strong><span>محاضرات</span></div><div><strong>' + TOTAL_MIN + '</strong><span>دقيقة</span></div></div>' +
          '</div>' +
        '</section>' +
        '<section class="complete-list" aria-label="المحاضرات المكتملة">' + rows + '</section>' +
      '</div>';
    renderTopbar();
    document.title = 'أنجزت المادة | معمل النمذجة';
  }

  /* ------------------------------------------------------------------ map dialog */
  function renderMap() {
    const pct = percentDone(), done = doneCount();
    const summary = document.getElementById('mapSummary');
    if (summary) summary.innerHTML = '<strong>' + pct + '%</strong><span>' + done + ' من ' + TOTAL + ' لقمة</span><span class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span>';
    const body = document.getElementById('mapBody');
    const q = normalizeAr(mapQuery);
    let shown = 0;
    const html = LECTURES.map((L) => {
      const hits = L.bites.filter((b) => biteMatches(b, q));
      if (!hits.length) return '';
      shown += hits.length;
      const ld = lectureDoneCount(L), lp = Math.round((ld / L.bites.length) * 100);
      const bites = hits.map((b) => {
        const ok = isDone(b.id);
        const cls = ok ? 'done' : 'open';
        const num = ok ? icon('check') : (b._index + 1);
        return '<button type="button" class="map-bite ' + cls + '" data-map-bite="' + esc(b.id) + '"><span class="map-bite-num">' + num + '</span><span>' + esc(b.title) + '</span></button>';
      }).join('');
      return '<section class="map-lec theme-' + esc(L.theme) + '">' +
        '<div class="map-lec-head"><div><span class="map-kicker">' + esc(L._label) + (lectureDone(L) ? ' · مكتملة' : '') + '</span><h3>' + esc(L.shortTitle) + '</h3></div>' +
        '<div class="map-lec-side"><span class="map-count">' + ld + ' من ' + L.bites.length + '</span><span class="bar" aria-hidden="true"><i style="width:' + lp + '%"></i></span></div></div>' +
        '<div class="map-bites">' + bites + '</div></section>';
    }).join('');
    body.innerHTML = (q ? '<p class="map-result-count">' + (shown ? 'نتائج البحث: ' + shown + ' من ' + TOTAL + ' لقمة' : 'لا توجد لقمة تطابق بحثك. جرّب كلمة أخرى.') + '</p>' : '') + html;
  }
  function openMap() {
    mapQuery = '';
    const search = document.getElementById('mapSearch');
    if (search) search.value = '';
    renderMap();
    openDialog(mapDialog);
  }

  /* ------------------------------------------------------------------ notes dialog */
  function noteCardHtml(n, showBite) {
    const meta = NOTE_KIND[n.kind] || NOTE_KIND.tip;
    let action = '';
    if (showBite && n.bite) {
      action = canOpen(n.bite)
        ? '<div class="note-actions"><button type="button" class="note-link" data-goto-bite="' + esc(n.bite.id) + '">' + icon('arrowLeft') + ' اذهب إلى اللقمة</button></div>'
        : '<div class="note-actions"><span class="note-locked">تفتح هذه اللقمة بعد إكمال ما قبلها.</span></div>';
    }
    return '<article class="note-card kind-' + n.kind + '">' +
      '<div class="note-meta"><span class="note-kind">' + icon(meta.icon) + ' ' + meta.label + '</span>' + (showBite && n.bite ? '<span class="note-src">' + esc(n.bite.title) + '</span>' : '') + '</div>' +
      '<h3>' + esc(n.title) + '</h3><p>' + fmt(n.text) + '</p>' + action + '</article>';
  }
  function renderNotes(lectureId) {
    const L = lectureId ? findLecture(lectureId) : null;
    const title = document.getElementById('notesTitle');
    const sub = document.getElementById('notesSub');
    const body = document.getElementById('notesBody');
    const all = allNotes(lectureId || undefined);
    title.textContent = L ? 'ملاحظات ' + L._label : 'ملاحظات المختبر';
    sub.textContent = L
      ? 'تصحيحات أو ثغرات أو توضيحات مرتبطة بهذه المحاضرة. الملاحظات هنا للمساعدة، وليست بديلاً عن الرجوع إلى الشريحة الأصلية.'
      : 'ملاحظات على المحاضرات نفسها وتوضيحات تساعد على الفهم. لا نخترع أخطاء: كل ما هنا إما تصحيح أو ثغرة شرح أو ربط مفيد، ومصدره مذكور.';
    if (!all.length) { body.innerHTML = '<p style="padding:20px 0;color:var(--ink-2)">لا توجد ملاحظات بعد.</p>'; return; }
    if (L) {
      body.innerHTML = '<div class="notes-stack" style="margin-top:16px">' + all.map((n) => noteCardHtml(n, true)).join('') + '</div>';
    } else {
      body.innerHTML = LECTURES.map((lec) => {
        const items = all.filter((n) => n.lecture.id === lec.id);
        if (!items.length) return '';
        return '<section class="note-group theme-' + esc(lec.theme) + '"><h3>' + esc(lec._label) + ': ' + esc(lec.shortTitle) + '</h3><div class="notes-stack">' + items.map((n) => noteCardHtml(n, true)).join('') + '</div></section>';
      }).join('');
    }
  }
  function openNotes(lectureId) { renderNotes(lectureId || null); openDialog(notesDialog); }

  /* ------------------------------------------------------------------ navigation */
  function goHome() {
    ui = { view: 'home', lectureId: null, biteId: null };
    render(); scrollTop();
  }
  function goResume() {
    const b = firstIncomplete();
    if (!b) { openComplete(); return; }
    openBite(b.id);
  }
  function openLecture(id) {
    const L = findLecture(id); if (!L) return;
    ui = { view: 'cover', lectureId: L.id, biteId: null };
    render(); scrollTop();
  }
  function openBite(id) {
    const b = findBite(id); if (!b) return;
    if (!canOpen(b)) {
      toast('أكمل اللقمة الحالية أولاً، ثم تُفتح لك هذه اللقمة.');
      return;
    }
    ui = { view: 'bite', lectureId: b._lecture.id, biteId: b.id };
    render(); scrollTop();
    say('اللقمة ' + (b._index + 1) + ' من ' + b._lecture.bites.length + ': ' + b.title);
  }
  function startLecture(id) {
    const L = findLecture(id); if (!L) return;
    const target = firstIncompleteInLecture(L) || L.bites[0];
    openBite(target.id);
  }
  function openLectureDone(id) {
    const L = findLecture(id); if (!L) return;
    if (!lectureDone(L)) { openBite((firstIncompleteInLecture(L) || L.bites[0]).id); return; }
    ui = { view: 'lecDone', lectureId: L.id, biteId: null };
    render(); scrollTop();
  }
  function openComplete() {
    if (firstIncomplete()) { goResume(); return; }
    ui = { view: 'complete', lectureId: null, biteId: null };
    render(); scrollTop();
  }
  function goNext() {
    if (ui.view !== 'bite') return;
    const b = findBite(ui.biteId); if (!b || !isDone(b.id)) { toast('أكمل التجربة وسؤال التحقق أولاً.'); return; }
    const L = b._lecture, idx = b._index;
    if (idx < L.bites.length - 1) openBite(L.bites[idx + 1].id);
    else openLectureDone(L.id);
  }
  function goPrev() {
    if (ui.view !== 'bite') return;
    const b = findBite(ui.biteId); if (!b) return;
    if (b._index > 0) openBite(b._lecture.bites[b._index - 1].id);
    else openLecture(b._lecture.id);
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action], [data-open-lec], [data-open-bite], [data-map-bite], [data-goto-bite], [data-scroll], [data-next]');
    if (!t) return;
    if (t.disabled) return;
    if (t.hasAttribute('data-next')) { goNext(); return; }
    if (t.dataset.scroll) {
      const el = document.getElementById(t.dataset.scroll);
      if (el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    if (t.dataset.gotoBite) { closeDialogs(); openBite(t.dataset.gotoBite); return; }
    if (t.dataset.mapBite) { closeDialogs(); openBite(t.dataset.mapBite); return; }
    if (t.dataset.openBite) { openBite(t.dataset.openBite); return; }
    if (t.dataset.openLec) { openLecture(t.dataset.openLec); return; }
    const action = t.dataset.action;
    if (!action) return;
    switch (action) {
      case 'home': goHome(); break;
      case 'resume': goResume(); break;
      case 'open-map': openMap(); break;
      case 'toggle-manual': { const b = findBite(ui.biteId); if (b) toggleManualDone(b); break; }
      case 'open-notes': openNotes(t.dataset.lec || null); break;
      case 'close-dialog': { const d = t.closest('dialog'); if (d) d.close(); break; }
      case 'start-lecture': startLecture(t.dataset.lec); break;
      case 'open-lecture-done': openLectureDone(t.dataset.lec); break;
      case 'next-lecture': openLecture(t.dataset.lec); break;
      case 'go-complete': openComplete(); break;
      case 'reset': {
        if (window.confirm('هل تريد مسح كل تقدمك والبدء من جديد؟')) {
          state = { bites: {} }; saveState(); closeDialogs(); goHome(); toast('مسحنا التقدم. رحلتك تبدأ من جديد.');
        }
        break;
      }
    }
  });

  const mapSearch = document.getElementById('mapSearch');
  if (mapSearch) mapSearch.addEventListener('input', () => { mapQuery = mapSearch.value; renderMap(); });

  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.body.classList.remove('modal-open'); });
  });

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (ui.view !== 'bite') return;
    if (e.key === 'ArrowLeft') { const b = findBite(ui.biteId); if (b && isDone(b.id)) { e.preventDefault(); goNext(); } }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goPrev(); }
  });

  /* ------------------------------------------------------------------ init */
  render();
})();
