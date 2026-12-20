(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var DATA = window.COURSE_DATA || { refs: {}, assign: {}, ideas: {} };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- tables: wrap for horizontal scroll on phones ---------------- */
  $$('.project-body table').forEach(function (tbl) {
    if (tbl.parentElement && tbl.parentElement.classList.contains('table-scroll')) return;
    var w = document.createElement('div');
    w.className = 'table-scroll';
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'جدول قابل للتمرير أفقياً');
    w.tabIndex = 0;
    tbl.parentNode.insertBefore(w, tbl);
    w.appendChild(tbl);
  });

  /* ---------------- reveal on scroll ---------------- */
  var revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -7% 0px' });
    revealEls.forEach(function (el) { rio.observe(el); });
    // make sure everything already inside the first viewport is visible immediately
    requestAnimationFrame(function () {
      revealEls.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.95 && r.bottom > 0) el.classList.add('is-in');
      });
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------------- scroll progress + active nav ---------------- */
  var bar = $('#progressBar');
  function updateProgress() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? Math.max(0, Math.min(1, window.scrollY / h)) * 100 : 0) + '%';
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  updateProgress();

  var navLinks = $$('.nav a[data-nav]');
  var navSections = ['lectures', 'project', 'challenges', 'interview'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  function setActiveNav(id) {
    navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-nav') === id); });
  }
  if ('IntersectionObserver' in window && navSections.length) {
    var nio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActiveNav(en.target.id); });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    navSections.forEach(function (s) { nio.observe(s); });
  }
  var projLinks = $$('.proj-nav a');
  var psecs = $$('.psec');
  function setActiveProj(id) {
    projLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + id); });
  }
  if ('IntersectionObserver' in window && psecs.length) {
    var pio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActiveProj(en.target.id); });
    }, { rootMargin: '-28% 0px -64% 0px', threshold: 0 });
    psecs.forEach(function (s) { pio.observe(s); });
  }

  /* ---------------- calculator: آلة العيار ---------------- */
  var BASE24 = 1000000;
  var calc = { karat: 21, weight: 8.45, making: 50000 };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  function calcUpdate() {
    var gram = BASE24 * calc.karat / 24;
    var gold = calc.weight * gram;
    var make = calc.weight * calc.making;
    var total = gold + make;
    var wOut = $('#weightOut'); if (wOut) wOut.textContent = calc.weight.toFixed(3) + ' غ';
    var set = function (id, v) { var el = $(id); if (el) el.textContent = v; };
    set('#kOut', String(calc.karat));
    set('#gramVal', fmt(gram) + ' ل.س');
    set('#goldVal', fmt(gold) + ' ل.س');
    set('#makeVal', fmt(make) + ' ل.س');
    set('#totalVal', fmt(total));
  }
  var segBtns = $$('#calc .seg button');
  function setKarat(k, focus) {
    calc.karat = k;
    segBtns.forEach(function (b) {
      var on = b.getAttribute('data-karat') === String(k);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    calcUpdate();
  }
  segBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { setKarat(parseInt(b.getAttribute('data-karat'), 10), false); });
    b.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) === -1) return;
      e.preventDefault();
      var next = (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 1 : -1) + segBtns.length) % segBtns.length;
      setKarat(parseInt(segBtns[next].getAttribute('data-karat'), 10), true);
    });
  });
  var wInput = $('#weight'), mInput = $('#making');
  if (wInput) wInput.addEventListener('input', function () { calc.weight = parseFloat(wInput.value) || 0; calcUpdate(); });
  if (mInput) mInput.addEventListener('input', function () {
    var v = parseFloat(mInput.value); calc.making = isFinite(v) && v >= 0 ? v : 0; calcUpdate();
  });
  calcUpdate();

  /* ---------------- lecture tabs ---------------- */
  var tabs = $$('.lec-tab');
  var panels = $$('.lec-panel');
  function setLec(id, focusTab) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-lec') === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focusTab) t.focus();
    });
    panels.forEach(function (p) { p.hidden = p.id !== 'panel-' + id; });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { setLec(t.getAttribute('data-lec'), false); });
    t.addEventListener('keydown', function (e) {
      var k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(k) === -1) return;
      e.preventDefault();
      var next = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : (i + (k === 'ArrowLeft' ? 1 : -1) + tabs.length) % tabs.length;
      setLec(tabs[next].getAttribute('data-lec'), true);
      tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  });

  /* ---------------- interview accordion ---------------- */
  var qas = $$('.qa');
  function setQA(item, open) {
    var btn = $('.qa-q', item), ans = $('.qa-a', item);
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    ans.hidden = !open;
  }
  qas.forEach(function (item) {
    var btn = $('.qa-q', item);
    btn.addEventListener('click', function () {
      var willOpen = !item.classList.contains('is-open');
      qas.forEach(function (o) { if (o !== item) setQA(o, false); });
      setQA(item, willOpen);
    });
  });

  /* ---------------- overlays: drawer + lightbox ---------------- */
  var drawer = $('#drawer'), backdrop = $('#backdrop'), drawerBody = $('#drawerBody'), drawerTitle = $('#drawerTitle'), drawerClose = $('#drawerClose');
  var lightbox = $('#lightbox'), lbStage = $('#lbStage'), lbCaption = $('#lbCaption'), lbClose = $('#lbClose');
  var activeTrigger = null, drawerOpen = false, lbOpen = false, overlayTimer = null;
  var lastFocusDrawer = null, lastFocusLb = null, currentIdea = null;

  function syncLock() { document.body.classList.toggle('is-locked', drawerOpen || lbOpen); }

  function refImgButton(refId, cls) {
    var m = DATA.refs[refId]; if (!m) return '';
    return '<button type="button" class="' + cls + '" data-ref="' + esc(refId) + '" aria-label="تكبير صورة المرجع: ' + esc(m.title) + '">' +
      '<img src="' + esc(m.src) + '" alt="' + esc(m.title + ' — محاضرة ' + m.lec + ' صفحة ' + m.page) + '" width="' + m.w + '" height="' + m.h + '" loading="lazy"></button>';
  }

  function renderIdea(id) {
    var d = DATA.ideas[id]; if (!d) return false;
    drawerTitle.textContent = d.title;
    var h = '';
    // 1) where requested
    h += '<section class="d-sec"><h3 class="d-label">أين طُلبت في نص الوظيفة؟</h3>';
    if (d.assign && d.assign.length) {
      d.assign.forEach(function (key) {
        var a = DATA.assign[key]; if (!a) return;
        h += '<div class="d-assign"><button type="button" class="d-img" data-assign="' + esc(key) + '" aria-label="تكبير صورة من نص الوظيفة">' +
             '<img src="' + esc(a.src) + '" alt="' + esc(a.label) + '" loading="lazy"></button>' +
             '<div class="d-assign-meta"><b>' + esc(a.label) + '</b><span>' + esc(a.quote) + '</span></div></div>';
      });
    } else {
      h += '<div class="d-empty">هذه الفكرة قرار تصميمي داخلي وليست بنداً حرفياً في نص الوظيفة؛ طُلبت ضمن حزمة التسليم ككل.</div>';
    }
    h += '</section>';
    // 2) why
    h += '<section class="d-sec"><h3 class="d-label">لماذا كتبناها هكذا؟</h3><p class="d-text">' + esc(d.why) + '</p></section>';
    // 3) lecture reference
    h += '<section class="d-sec"><h3 class="d-label">مرجع المحاضرة — اضغط الصورة للتكبير</h3>';
    if (d.refs && d.refs.length) {
      h += '<div class="d-refs">';
      d.refs.forEach(function (rid) {
        var m = DATA.refs[rid]; if (!m) return;
        h += '<div class="d-ref">' + refImgButton(rid, 'd-ref-img') +
             '<p class="d-ref-title">' + esc(m.title) + '</p>' +
             '<p class="d-ref-cap">محاضرة ' + m.lec + ' · صفحة ' + m.page + ' — ' + esc(m.caption) + '</p></div>';
      });
      h += '</div>';
    } else {
      h += '<div class="d-empty">هذه الفكرة من <b>نص الوظيفة مباشرة</b> (إرشادات البحث والتطوير) ولا توجد لها شريحة مطابقة في المحاضرات المرفقة؛ لذلك يظهر دليلها من الوظيفة أعلاه، ونمذجتها في المحاضرات تأتي عبر مخططات Use Case وClass وStatechart المذكورة في المشروع.</div>';
    }
    h += '</section>';
    // 4) helper note
    h += '<section class="d-sec"><h3 class="d-label">ملاحظة تفهمك</h3><p class="d-note">' + esc(d.note) + '</p></section>';
    drawerBody.innerHTML = h;
    drawerBody.scrollTop = 0;
    return true;
  }

  function openIdea(id, trigger) {
    if (!renderIdea(id)) return;
    currentIdea = id;
    $$('.idea-link.is-active, .idea-chip.is-active').forEach(function (el) { el.classList.remove('is-active'); });
    if (trigger) { trigger.classList.add('is-active'); activeTrigger = trigger; }
    lastFocusDrawer = trigger || document.activeElement;
    clearTimeout(overlayTimer);
    backdrop.hidden = false; drawer.hidden = false;
    // force style flush so the transition runs
    void drawer.offsetWidth;
    requestAnimationFrame(function () {
      drawer.classList.add('is-open'); backdrop.classList.add('is-on');
      drawerClose.focus({ preventScroll: true });
    });
    drawerOpen = true; syncLock();
  }

  function closeIdea() {
    if (!drawerOpen) return;
    drawer.classList.remove('is-open'); backdrop.classList.remove('is-on');
    drawerOpen = false; syncLock();
    overlayTimer = setTimeout(function () {
      if (drawerOpen) return;
      drawer.hidden = true; backdrop.hidden = !lbOpen;
    }, reduceMotion ? 0 : 340);
    if (activeTrigger) activeTrigger.classList.remove('is-active');
    if (lastFocusDrawer && typeof lastFocusDrawer.focus === 'function' && !lbOpen) lastFocusDrawer.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-idea]') : null;
    if (trigger) {
      e.preventDefault();
      openIdea(trigger.getAttribute('data-idea'), trigger);
      return;
    }
    var refBtn = e.target.closest ? e.target.closest('[data-ref]') : null;
    if (refBtn) { e.preventDefault(); openRef(refBtn.getAttribute('data-ref'), refBtn); return; }
    var asBtn = e.target.closest ? e.target.closest('[data-assign]') : null;
    if (asBtn) { e.preventDefault(); openAssign(asBtn.getAttribute('data-assign'), asBtn); return; }
    var zBtn = e.target.closest ? e.target.closest('[data-zoom]') : null;
    if (zBtn) { e.preventDefault(); openDiagram(zBtn.getAttribute('data-zoom'), zBtn); return; }
  });
  if (drawerClose) drawerClose.addEventListener('click', closeIdea);
  if (backdrop) backdrop.addEventListener('click', closeIdea);

  /* lightbox */
  function showLightbox(html, caption, trigger) {
    lbStage.innerHTML = html; lbCaption.textContent = caption || '';
    lastFocusLb = trigger || document.activeElement;
    lightbox.hidden = false;
    lbOpen = true; syncLock();
    openOverlaysStack.push('lb');
    lbClose.focus({ preventScroll: true });
    lbStage.scrollTop = 0;
  }
  var openOverlaysStack = [];
  function closeLightbox() {
    if (!lbOpen) return;
    lightbox.hidden = true; lbStage.innerHTML = ''; lbOpen = false; syncLock();
    if (openOverlaysStack.length) openOverlaysStack.pop();
    if (lastFocusLb && typeof lastFocusLb.focus === 'function') lastFocusLb.focus({ preventScroll: true });
  }
  function openRef(id, trigger) {
    var m = DATA.refs[id]; if (!m) return;
    showLightbox('<img src="' + esc(m.src) + '" alt="' + esc(m.title) + '">',
      'محاضرة ' + m.lec + ' · صفحة ' + m.page + ' — ' + m.title, trigger);
  }
  function openAssign(key, trigger) {
    var a = DATA.assign[key]; if (!a) return;
    showLightbox('<img src="' + esc(a.src) + '" alt="' + esc(a.label) + '">', a.label + ' ' + a.quote, trigger);
  }
  function openDiagram(key, trigger) {
    var fig = document.getElementById('pfig-' + key); if (!fig) return;
    var wrap = fig.querySelector('.pfig-svg'); if (!wrap) return;
    var titleEl = fig.querySelector('.pfig-title');
    var two = wrap.classList.contains('pfig-two');
    showLightbox('<div class="lb-svg' + (two ? ' lb-svg-tall' : '') + '">' + wrap.innerHTML + '</div>',
      titleEl ? titleEl.textContent : 'مخطط', trigger);
  }
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lightbox) lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox || e.target === lbStage) closeLightbox();
  });

  /* keyboard: Esc + focus trap */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (lbOpen) { closeLightbox(); return; }
      if (drawerOpen) { closeIdea(); return; }
    }
    if (e.key === 'Tab') {
      var container = lbOpen ? lightbox : (drawerOpen ? drawer : null);
      if (!container) return;
      var f = $$('button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', container).filter(function (el) {
        return el.offsetParent !== null || el === document.activeElement;
      });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* make anchor links close nothing; smooth scroll handled by CSS. */
})();
