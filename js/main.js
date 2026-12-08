/* Reutershäger Tagespflege – Interaktion & Scroll-Animationen
   Abschnitte: Einstellungen · Header/Navigation · Loader & Hero · Willkommen ·
   Räume-Durchflug · Ein Tag bei uns · Leistungen · Kosten-Rechner · Kleinkram
*/
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // Bewegung: Nutzerwahl auf der Seite (an/aus) hat Vorrang vor der Systemeinstellung
  var systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motionOn = root.classList.contains('motion-on');
  var motionOff = root.classList.contains('motion-off');
  var prefersReduced = motionOff || (systemReduced && !motionOn);
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  var MOTION = !prefersReduced && !!gsap && !!ScrollTrigger;
  if (MOTION) root.classList.add('motion');

  var lenis = null;
  var swan = null;

  /* ---------- Einstellungen: Schriftgröße & Bewegung ---------- */
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  var fontBtn = $('[data-font-toggle]');
  function syncFontBtn() { fontBtn && fontBtn.setAttribute('aria-pressed', root.classList.contains('font-large') ? 'true' : 'false'); }
  syncFontBtn();
  fontBtn && fontBtn.addEventListener('click', function () {
    var on = root.classList.toggle('font-large');
    store('rtp-font', on ? 'large' : null);
    syncFontBtn();
    if (ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 60);
  });

  var motionBtn = $('[data-motion-toggle]');
  if (motionBtn) {
    motionBtn.setAttribute('aria-pressed', prefersReduced ? 'true' : 'false');
    motionBtn.textContent = prefersReduced ? 'Animationen einschalten' : 'Animationen reduzieren';
    motionBtn.addEventListener('click', function () {
      // gespeichert wird nur, was von der Systemeinstellung abweicht
      var wantOn = prefersReduced;
      store('rtp-motion', wantOn ? (systemReduced ? 'on' : null) : (systemReduced ? null : 'off'));
      window.location.reload();
    });
  }

  // Hinweis, wenn das Betriebssystem Animationen abschaltet und noch nichts gewählt wurde
  var note = $('[data-motion-note]');
  if (note && systemReduced && !motionOn && !motionOff && window.gsap) {
    note.hidden = false;
    $('[data-motion-enable]', note).addEventListener('click', function () { store('rtp-motion', 'on'); window.location.reload(); });
    $('[data-motion-dismiss]', note).addEventListener('click', function () { store('rtp-motion', 'off'); note.hidden = true; });
  }

  var year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Header & Navigation ---------- */
  var header = $('[data-header]');
  var burger = $('[data-burger]');
  var nav = $('#nav');
  var lastY = 0, upRun = 0;

  // Menü erscheint erst nach bewusstem Hochscrollen (~180px am Stück), nicht bei jedem kleinen Ruck
  function onScroll(y) {
    if (!header) return;
    header.classList.toggle('is-scrolled', y > 40);
    var menuOpen = nav && nav.classList.contains('is-open');
    var d = y - lastY;
    upRun = d < 0 ? upRun - d : (d > 2 ? 0 : upRun);
    if (y < 500 || menuOpen || upRun > 180) header.classList.remove('is-hidden');
    else if (d > 4) header.classList.add('is-hidden');
    lastY = y;
  }

  function setMenu(open) {
    if (!nav || !burger) return;
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  burger && burger.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  document.addEventListener('keydown', function (e) {
    var open = nav && nav.classList.contains('is-open');
    if (e.key === 'Escape' && open) { setMenu(false); burger && burger.focus(); return; }
    // offenes Menü: Tab bleibt in der Kopfzeile (Menü, A+, Anrufen, Schließen)
    if (e.key === 'Tab' && open && header) {
      var f = $$('a[href], button', header).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!header.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  // Ankerlinks: weich scrollen, Menü schließen
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var el = $(id);
      if (!el) return;
      e.preventDefault();
      setMenu(false);
      var offset = id === '#top' ? 0 : -(header ? header.offsetHeight : 0) + 1;
      if (lenis) lenis.scrollTo(el, { offset: offset, duration: 1.4 });
      else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: prefersReduced ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', id);
      // Fokus für Tastatur/Screenreader auf das Ziel setzen
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });
  });

  /* ---------- Nach-oben-Knopf ---------- */
  var toTop = $('[data-to-top]');
  if (toTop) {
    // ausblenden, wenn der Knopf gerade über einem Link/Knopf im Kontakt oder Footer läge
    var toTopAvoid = $$('.contact__links a, .footer a, .footer button');
    var toTopCheck = function () {
      var show = window.scrollY > window.innerHeight * 1.5;
      if (show) {
        var t = toTop.getBoundingClientRect();
        for (var k = 0; k < toTopAvoid.length; k++) {
          var r = toTopAvoid[k].getBoundingClientRect();
          if (r.right > t.left - 8 && r.left < t.right + 8 && r.bottom > t.top - 8 && r.top < t.bottom + 8) { show = false; break; }
        }
      }
      toTop.classList.toggle('is-visible', show);
    };
    var toTopTick = false;
    window.addEventListener('scroll', function () {
      if (toTopTick) return;
      toTopTick = true;
      requestAnimationFrame(function () { toTopTick = false; toTopCheck(); });
    }, { passive: true });
    toTopCheck();
  }

  /* ---------- Öffnungsstatus (Ortszeit Rostock, Feiertage M-V) ---------- */
  var openEl = $('[data-open-status]');
  if (openEl && window.Intl) {
    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var easter = function (y) { // Gauß/Anonymous Gregorian
      var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      return new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
    };
    var holidays = function (y) {
      var e = easter(y), off = function (n) { var d = new Date(e); d.setUTCDate(d.getUTCDate() + n); return pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); };
      // Neujahr, Frauentag (M-V seit 2023), Karfreitag, Ostermontag, 1. Mai, Himmelfahrt, Pfingstmontag,
      // Tag der Dt. Einheit, Reformationstag, 1./2. Weihnachtstag
      return ['01-01', '03-08', off(-2), off(1), '05-01', off(39), off(50), '10-03', '10-31', '12-25', '12-26'];
    };
    var berlinNow = function () {
      var parts = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
      return { y: +parts.year, md: parts.month + '-' + parts.day, wd: parts.weekday, min: (+parts.hour) * 60 + (+parts.minute) };
    };
    var updateOpen = function () {
      var n = berlinNow();
      var workday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(n.wd) > -1 && holidays(n.y).indexOf(n.md) < 0;
      var open = workday && n.min >= 480 && n.min < 960;
      var txt;
      if (open) txt = 'Jetzt geöffnet – rufen Sie gern an';
      else if (workday && n.min < 480) txt = 'Geschlossen – heute ab 8 Uhr erreichbar';
      else txt = 'Gerade geschlossen – am nächsten Werktag ab 8 Uhr erreichbar';
      openEl.textContent = txt;
      openEl.classList.toggle('is-open', open);
      openEl.hidden = false;
    };
    try { updateOpen(); setInterval(updateOpen, 60000); } catch (err) { openEl.hidden = true; }
  }

  /* ---------- FAQ: weich auf- und zuklappen ---------- */
  $$('.faq__list details').forEach(function (d) {
    var sum = $('summary', d), body = $('summary + div', d);
    if (!sum || !body) return;
    sum.addEventListener('click', function (e) {
      if (prefersReduced || !window.gsap) return; // native Verhalten
      e.preventDefault();
      gsap.killTweensOf(body);
      var refresh = function () { if (window.ScrollTrigger) ScrollTrigger.refresh(); };
      if (!d.open) {
        d.open = true;
        var pb = getComputedStyle(body).paddingBottom;
        gsap.fromTo(body, { height: 0, opacity: 0, paddingBottom: 0 }, { height: 'auto', opacity: 1, paddingBottom: pb, duration: 0.5, ease: 'power3.out', clearProps: 'height,opacity,paddingBottom', onComplete: refresh });
      } else {
        gsap.to(body, { height: 0, opacity: 0, paddingBottom: 0, duration: 0.35, ease: 'power2.in', onComplete: function () { d.open = false; gsap.set(body, { clearProps: 'height,opacity,paddingBottom' }); refresh(); } });
      }
    });
  });

  /* ---------- Kosten-Rechner ---------- */
  // Leistungsbeträge Tages-/Nachtpflege § 41 SGB XI, Stand 01.01.2025
  var BUDGET = { 1: 0, 2: 721, 3: 1357, 4: 1685, 5: 2085 };
  var calc = $('[data-calc]');
  if (calc) {
    var amountEl = $('[data-amount]', calc), plusEl = $('[data-plus]', calc), barEl = $('[data-bar]', calc);
    var amountWrap = amountEl.parentNode;
    var shown = 721;
    var fmt = function (n) { return Math.round(n).toLocaleString('de-DE'); };
    var setGrade = function (g, animate) {
      $$('[data-grade]', calc).forEach(function (b) { b.setAttribute('aria-checked', b.dataset.grade === String(g) ? 'true' : 'false'); });
      var val = BUDGET[g];
      var live = $('[data-calc-live]', calc);
      if (live && animate) {
        live.textContent = 'Pflegegrad ' + g + ': ' + (g === 1
          ? 'noch kein eigenes Tagespflege-Budget, Entlastungsbetrag 131 Euro im Monat.'
          : fmt(val) + ' Euro im Monat für die Tagespflege, dazu 131 Euro Entlastungsbetrag.');
      }
      if (g === 1) {
        amountWrap.classList.add('is-text');
        amountWrap.innerHTML = 'Noch kein eigenes Tagespflege-Budget';
        plusEl.innerHTML = 'Den Entlastungsbetrag von 131&nbsp;€ im Monat können Sie trotzdem für die Tagespflege einsetzen.';
        barEl.style.width = '6%';
        shown = 0;
        return;
      }
      if (amountWrap.classList.contains('is-text')) {
        amountWrap.classList.remove('is-text');
        amountWrap.innerHTML = '<span data-amount>0</span>&nbsp;€';
        amountEl = $('[data-amount]', amountWrap);
      }
      plusEl.innerHTML = '+ 131&nbsp;€ Entlastungsbetrag für den Eigenanteil';
      barEl.style.width = (val / BUDGET[5] * 100).toFixed(1) + '%';
      if (countTw) countTw.kill();
      if (animate && MOTION) {
        counter.v = shown;
        countTw = gsap.to(counter, { v: val, duration: 0.9, ease: 'power3.out', onUpdate: function () { shown = counter.v; amountEl.textContent = fmt(counter.v); } });
      } else {
        amountEl.textContent = fmt(val);
        shown = val;
      }
    };
    var counter = { v: 0 }, countTw = null;
    $$('[data-grade]', calc).forEach(function (b) {
      b.addEventListener('click', function () { setGrade(+b.dataset.grade, true); });
      b.addEventListener('keydown', function (e) {
        // Pfeiltasten wie bei einer Radiogruppe
        var g = +b.dataset.grade, n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = g === 5 ? 1 : g + 1;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = g === 1 ? 5 : g - 1;
        if (n) { e.preventDefault(); setGrade(n, true); $('[data-grade="' + n + '"]', calc).focus(); }
      });
    });
    setGrade(2, false);
    // beim ersten Erscheinen von 0 hochzählen (nur mit Animationen, und nur wenn noch nichts gewählt wurde)
    if (MOTION) {
      var touched = false;
      calc.addEventListener('click', function () { touched = true; }, true);
      calc.addEventListener('keydown', function () { touched = true; }, true);
      ScrollTrigger.create({
        trigger: calc, start: 'top 75%', once: true,
        onEnter: function () {
          if (touched) return;
          counter.v = 0;
          countTw = gsap.to(counter, { v: BUDGET[2], duration: 1.4, ease: 'power3.out', onUpdate: function () { shown = counter.v; amountEl.textContent = fmt(counter.v); } });
        }
      });
      // Druck vor dem Hochzählen: richtigen Betrag zeigen
      window.addEventListener('beforeprint', function () {
        if (!touched && amountEl.isConnected) { if (countTw) countTw.kill(); shown = BUDGET[2]; amountEl.textContent = fmt(BUDGET[2]); }
      });
    }
  }

  /* ---------- 3D-Schwan ---------- */
  var canvas = $('.hero__canvas');
  var swanReady = canvas && window.SwanScene
    ? window.SwanScene.init(canvas).then(function (s) {
        swan = s;
        if (!s) root.classList.add('no-webgl');
        else requestAnimationFrame(function () { root.classList.add('swan-ready'); });
        return s;
      })
    : Promise.resolve(null).then(function () { root.classList.add('no-webgl'); });

  if (canvas && !prefersReduced) {
    window.addEventListener('pointermove', function (e) {
      if (!swan) return;
      swan.setPointer(e.clientX / window.innerWidth * 2 - 1, e.clientY / window.innerHeight * 2 - 1);
    }, { passive: true });
    // Klick/Tipp aufs Wasser zieht Kreise (nicht auf Links, Knöpfen oder Text)
    var stage = $('.hero__stage');
    stage && stage.addEventListener('pointerdown', function (e) {
      if (!swan || !swan.ripple || e.button > 0) return;
      if (e.target.closest('a, button, h1, p, li, .eyebrow')) return;
      swan.ripple(e.clientX, e.clientY);
    });
  }

  /* ---------- Loader ---------- */
  var loader = $('.loader');
  // Langsames Netz: Die CSS-Animation hat den Loader schon ausgeblendet, bevor dieses Skript lief.
  // Dann den Hero nicht nochmal verstecken und einblenden (sonst flackert der Text).
  var late = !!(loader && loader.getAnimations && loader.getAnimations().some(function (a) {
    return a.animationName === 'loader-out' && a.currentTime > 1300;
  }));
  function hideLoader() {
    if (!loader || loader.classList.contains('is-done')) return;
    loader.classList.add('is-done');
    if (MOTION && !late) {
      gsap.to(loader, { yPercent: -100, duration: 0.9, ease: 'power3.inOut', onComplete: function () { loader.remove(); } });
      heroIntro();
    } else {
      loader.remove();
    }
  }
  // Zeiten ab Seitenaufruf rechnen (nicht ab Skriptstart): auf langsamen Handys startet das Skript spät
  var since = function (ms) { return Math.max(0, ms - (window.performance ? performance.now() : 0)); };
  var minTime = new Promise(function (r) { setTimeout(r, MOTION ? since(1100) : 0); });
  var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  // auf den Schwan nur kurz warten – er blendet weich ein, wenn er später fertig ist
  var swanShort = Promise.race([swanReady, new Promise(function (r) { setTimeout(r, since(1600)); })]);
  Promise.all([minTime, fonts, swanShort]).then(hideLoader, hideLoader);
  setTimeout(hideLoader, since(2500)); // Sicherheitsnetz
  // Wenn das CSS-Sicherheitsnetz den Loader ausblendet, sofort das Hero-Intro starten
  if (loader) loader.addEventListener('animationstart', function (e) { if (e.animationName === 'loader-out') hideLoader(); });

  // Die Riesenschrift steht ganz über der Horizontlinie (auch die Unterlängen von g und p) –
  // auch ohne Animationen, denn die Wasserfläche liegt immer vor ihr.
  // swan.js meldet, wo der Horizont liegt; wir messen die echte Schrift und schieben sie notfalls höher.
  var giant = $('.hero__giant'), horizonY = 0, measureCtx = null;
  function fitGiant() {
    if (!giant || !horizonY || !giant.lastElementChild) return;
    giant.style.top = ''; giant.style.fontSize = '';
    var stage = giant.offsetParent || giant.parentElement;
    var sr = stage.getBoundingClientRect();
    var minTop = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 4.5) * 16 * 0.9;
    for (var pass = 0; pass < 2; pass++) {
      var cs = getComputedStyle(giant), fs = parseFloat(cs.fontSize);
      measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
      measureCtx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
      var word = giant.lastElementChild, ch = word.firstElementChild || word;
      var m = measureCtx.measureText(word.textContent);
      var saved = ch.style.transform; ch.style.transform = 'none';
      var range = document.createRange(); range.selectNodeContents(ch);
      var rr = range.getBoundingClientRect();
      ch.style.transform = saved;
      if (!rr.height) return;
      // Range-Rechteck = Inhaltsbereich der Schrift: oben = Grundlinie − Oberlänge der Schrift
      var inkBottom = rr.top - sr.top + m.fontBoundingBoxAscent + m.actualBoundingBoxDescent;
      var over = inkBottom - (horizonY - Math.max(10, sr.height * 0.015));
      if (over <= 0) return;
      var top = giant.offsetTop - over;
      if (top >= minTop) { giant.style.top = top + 'px'; return; }
      // passt nicht mehr unter die Kopfzeile: oben anlegen und Schrift entsprechend kleiner machen
      giant.style.top = minTop + 'px';
      var room = horizonY - Math.max(10, sr.height * 0.015) - minTop;
      giant.style.fontSize = Math.max(fs * 0.6, fs * room / Math.max(1, inkBottom - giant.offsetTop)) + 'px';
    }
  }
  window.addEventListener('swan:horizon', function (e) { horizonY = e.detail; fitGiant(); });
  if (window.swanHorizon) { horizonY = window.swanHorizon; fitGiant(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitGiant);

  /* ========== ab hier nur mit Animationen ========== */
  if (!MOTION) {
    staticLayout();
    window.addEventListener('scroll', function () { onScroll(window.scrollY); }, { passive: true });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // Gepinnte Szenen: nach dem Neuladen oben beginnen (außer bei Ankerlinks)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) window.scrollTo(0, 0);

  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', function (e) { ScrollTrigger.update(); onScroll(e.scroll); });
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  } else {
    window.addEventListener('scroll', function () { onScroll(window.scrollY); }, { passive: true });
  }

  // Startzustand Hero (bis der Loader weg ist)
  if (!late) gsap.set('.hero__title .line > span', { yPercent: 110 });
  // Riesenschrift in Buchstaben zerlegen: sie tauchen aus dem Teich auf und versinken beim Scrollen wieder
  // (die Wasserfläche der 3D-Szene liegt davor und verdeckt alles unterhalb der Horizontlinie)
  var giantChars = [];
  $$('.hero__giant > span').forEach(function (word) {
    var txt = word.textContent; word.textContent = '';
    txt.split('').forEach(function (ch) {
      var c = document.createElement('span'); c.className = 'ch'; c.textContent = ch;
      word.appendChild(c); giantChars.push(c);
    });
  });

  if (!late) {
    gsap.set(giantChars, { yPercent: 115, opacity: 0 });
    gsap.set(['.hero__lead', '.hero__actions', '.hero__facts li', '.hero__content .eyebrow'], { y: 24, opacity: 0 });
  }

  function heroIntro() {
    var tl = gsap.timeline({ delay: 0.35, defaults: { ease: 'power4.out' } });
    tl.to(giantChars, { yPercent: 0, opacity: 1, duration: 1.8, stagger: { each: 0.06, from: 'center' } })
      .to('.hero__content .eyebrow', { y: 0, opacity: 1, duration: 0.9 }, 0.35)
      .to('.hero__title .line > span', { yPercent: 0, duration: 1.2, stagger: 0.1 }, 0.4)
      .to(['.hero__lead', '.hero__actions'], { y: 0, opacity: 1, duration: 1, stagger: 0.1 }, 0.7)
      .to('.hero__facts li', { y: 0, opacity: 1, duration: 0.9, stagger: 0.08 }, 0.85);
  }

  /* ---------- Hero: gepinnt, Kamera fliegt um den Schwan ---------- */
  var heroTl = gsap.timeline({
    scrollTrigger: {
      trigger: '.hero', start: 'top top', end: '+=110%', pin: '.hero__stage', scrub: true, invalidateOnRefresh: true,
      onUpdate: function (self) { if (swan) swan.setProgress(self.progress); }
    }
  });
  heroTl
    // eigene Eigenschaft (y in px) – das Intro animiert yPercent, so kommen sich beide nie in die Quere
    .fromTo(giantChars, { y: 0 }, {
      y: function (i, el) { return el.offsetHeight * 2.1; },
      ease: 'power2.in', duration: 0.5, stagger: { each: 0.025, from: 'edges' }, immediateRender: false
    }, 0)
    .to('.hero__giant', { opacity: 0, ease: 'none', duration: 0.18 }, 0.22)
    .to('.hero__content', { y: -80, opacity: 0, ease: 'none', duration: 0.6 }, 0.05)
    .to(['.hero__facts', '.hero__scroll'], { opacity: 0, ease: 'none', duration: 0.3 }, 0);

  // Szenen unterhalb des ersten Bildschirms nacheinander einrichten, mit Pausen dazwischen:
  // so blockiert der Start auf schwachen Handys nicht sekundenlang den Hauptthread.
  var sceneQueue = [];
  function later(fn) { sceneQueue.push(fn); }
  /* ---------- Willkommen: Wörter leuchten nacheinander auf ---------- */
  later(function () {
    $$('[data-words]').forEach(function (el) {
      splitWords(el);
      gsap.fromTo($$('.w', el), { opacity: function (i, w) { return w.closest('em') ? 0.8 : 0.55; } }, {
        opacity: 1, stagger: 0.05, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 45%', scrub: true }
      });
    });

    function splitWords(el) {
      var walk = function (node) {
        $$('*', node); // noop für ältere Browser
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              var s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1) walk(n);
        });
      };
      walk(el);
    }

    // Rundes Siegel dreht sich mit dem Scrollen
    gsap.to('.badge__ring', {
      rotate: 200, ease: 'none',
      scrollTrigger: { trigger: '.welcome', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.badge', { scale: 0.6, opacity: 0, duration: 1.2, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.welcome', start: 'top 70%' } });
  });

  /* ---------- Einblenden beim Scrollen ---------- */
  later(function () {
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%',
      onEnter: function (els) { gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09, overwrite: true }); }
    });
    // Teamfotos öffnen sich wie die Bogentüren im Raum-Durchflug
    ScrollTrigger.batch('.person__img', {
      start: 'top 90%', once: true,
      onEnter: function (els) {
        gsap.fromTo(els,
          { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 0px 0px)' },
          {
            clipPath: function (i, el) { var r = getComputedStyle(el).borderTopLeftRadius || '0px'; return 'inset(0% 0% 0% 0% round ' + r + ' ' + r + ' ' + r + ' ' + r + ')'; },
            duration: 1.3, ease: 'power3.inOut', stagger: 0.1, clearProps: 'clipPath'
          });
        var imgs = els.map(function (e) { return $('img', e); }).filter(Boolean);
        // CSS-Transition (Hover-Zoom) solange abschalten, sonst ruckelt der Tween
        imgs.forEach(function (im) { im.style.transition = 'none'; });
        if (imgs.length) gsap.fromTo(imgs, { scale: 1.25 }, {
          scale: 1, duration: 1.6, ease: 'power3.out', stagger: 0.1, clearProps: 'transform',
          onComplete: function () { imgs.forEach(function (im) { im.style.transition = ''; }); }
        });
      }
    });
    $$('.h2').forEach(function (h) {
      gsap.from(h, { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
  });

  /* ---------- Räume: Fotos legen sich wie Karten übereinander ---------- */
  later(function () {
    var frames = $$('[data-room]');
    var labels = $$('[data-room-label]');
    if (frames.length) {
      // Nur transform/opacity -> flüssig auch auf schwachen Handys
      frames.forEach(function (f, i) {
        gsap.set(f, { zIndex: i + 1, yPercent: i === 0 ? 0 : 100, transformOrigin: '50% 0%' });
      });
      gsap.set(labels, { autoAlpha: 0, y: 30 });

      // Einfahrt: erstes Foto zoomt sanft auf, Titel erscheint
      gsap.fromTo($('img', frames[0]), { scale: 1.15 }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.rooms', start: 'top bottom', end: 'top top', scrub: true }
      });
      gsap.fromTo(labels[0], { autoAlpha: 0, y: 40 }, {
        autoAlpha: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger: '.rooms', start: 'top 55%', end: 'top 5%', scrub: true }
      });

      var STEP = 1.6;  // pro Raum: 1 Übergang + 0.6 Verweilen mit Titel
      var roomsTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '.rooms', start: 'top top', end: function () { return '+=' + (frames.length - 1) * window.innerHeight * 1.2; },
          pin: '.rooms__pin', scrub: 0.8, anticipatePin: 1,
          onUpdate: function (self) { gsap.set('.rooms__progress span', { scaleY: self.progress }); }
        }
      });
      roomsTl.to({}, { duration: 0.4 }); // erster Raum: kurz verweilen
      for (var i = 1; i < frames.length; i++) {
        var S = 0.4 + (i - 1) * STEP;
        roomsTl
          .to(labels[i - 1], { autoAlpha: 0, y: -30, duration: 0.25 }, S)
          // ganz verdeckte Fotos ausblenden, sonst scheinen die halbtransparenten durcheinander
          .set(i > 1 ? frames[i - 2] : {}, { autoAlpha: 0 }, S)
          // altes Foto tritt zurück: kleiner, dunkler
          .to(frames[i - 1], { scale: 0.9, autoAlpha: 0.35, duration: 1, ease: 'power1.inOut' }, S)
          // neues Foto fährt als Karte von unten herein und wird bildschirmfüllend
          .fromTo(frames[i], { yPercent: 100, borderRadius: 28 }, { yPercent: 0, borderRadius: 0, duration: 1, ease: 'power2.inOut' }, S)
          .fromTo($('img', frames[i]), { yPercent: -12, scale: 1.12 }, { yPercent: 0, scale: 1, duration: 1, ease: 'power2.out' }, S)
          .fromTo(labels[i], { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.35, immediateRender: false }, S + 0.75);
      }
      roomsTl.to({}, { duration: 0.35 }); // kurz stehen bleiben am Ende
    }
  });

  /* ---------- Ein Tag bei uns: horizontale Zeitleiste mit Sonnenbogen ---------- */
  later(function () {
    var track = $('.day__track');
    // Sehr niedrige Fenster (Handy quer): gepinnte Zeitleiste hätte die Karten unter dem Rand -> Karten untereinander
    if (track && window.innerHeight < 520) {
      root.classList.add('static-day');
      track = null;
    }
    if (track) {
      var arcPath = $('.day__arc-fg');
      var arcLen = arcPath.getTotalLength();
      var sunEl = $('.day__sun'), clockEl = $('.day__clock'), sky = $('.day__sky');
      // Der Bogen ist mit preserveAspectRatio="none" gestreckt und hat non-scaling-stroke:
      // Strichmuster zählen dann in Bildschirm-Pixeln, also die Länge auf dem Bildschirm messen.
      var screenLen = 0, screenW = -1, screenH = -1;
      var measureArc = function () {
        var w = sky.clientWidth, h = sky.clientHeight;
        if (w === screenW && h === screenH) return;
        screenW = w; screenH = h; screenLen = 0;
        var prev = null;
        for (var k = 0; k <= 60; k++) {
          var q = arcPath.getPointAtLength(arcLen * k / 60);
          var x = q.x / 1000 * w, y = q.y / 220 * h;
          if (prev) screenLen += Math.hypot(x - prev[0], y - prev[1]);
          prev = [x, y];
        }
        screenLen = Math.ceil(screenLen) + 2;
        arcPath.style.strokeDasharray = screenLen + ' ' + screenLen * 2;
      };

      var placeSun = function (p) {
        measureArc();
        var pt = arcPath.getPointAtLength(arcLen * p);
        var w = sky.clientWidth, h = sky.clientHeight;
        gsap.set(sunEl, { x: pt.x / 1000 * w, y: pt.y / 220 * h });
        arcPath.style.strokeDashoffset = screenLen * (1 - p);
        var minutes = 8 * 60 + Math.round(p * 8 * 60 / 15) * 15;
        clockEl.textContent = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
      };
      placeSun(0);

      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: {
          trigger: '.day', start: 'top top', end: function () { return '+=' + Math.max(dist(), window.innerHeight); },
          pin: '.day__pin', scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: function (self) { placeSun(self.progress); },
          onRefresh: function (self) { placeSun(self.progress); }
        }
      });
      // Karten leicht versetzt
      $$('.slot', track).forEach(function (s, i) { gsap.set(s, { y: i % 2 ? 28 : 0 }); });
    }
  });

  /* ---------- Leistungen: Hausskizze zeichnet sich ---------- */
  later(function () {
    $$('[data-draw] path').forEach(function (p) {
      var len = p.getTotalLength ? p.getTotalLength() : 600;
      if (p.classList.contains('thin')) return;
      gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, {
        strokeDashoffset: 0, ease: 'none',
        scrollTrigger: { trigger: '.services', start: 'top 70%', end: 'center 50%', scrub: true }
      });
    });
    gsap.fromTo('.services__slant', { xPercent: 30 }, {
      xPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.services', start: 'top bottom', end: 'top 20%', scrub: true }
    });
    $$('.svc-group .ico').forEach(function (svg) {
      gsap.from(svg, { scale: 0.6, rotate: -12, opacity: 0, duration: 0.8, ease: 'back.out(2)', scrollTrigger: { trigger: svg, start: 'top 92%' } });
    });
  });

  /* ---------- Schritte: Linie verbindet die Nummern ---------- */
  later(function () {
    var stepLine = $('.steps__line path');
    if (stepLine && stepLine.getTotalLength) {
      // gestrecktes SVG + non-scaling-stroke: Strichlänge in Bildschirm-Pixeln messen
      // einmal pro Refresh messen (getScreenCTM erzwingt Layout, getPointAtLength ist teuer)
      var stepLenCache = 0;
      ScrollTrigger.addEventListener('refreshInit', function () { stepLenCache = 0; });
      var stepLen = function () {
        if (stepLenCache) return stepLenCache;
        var m = stepLine.getScreenCTM(), total = stepLine.getTotalLength();
        if (!m) return total;
        var len = 0, prev = null;
        for (var k = 0; k <= 24; k++) {
          var q = stepLine.getPointAtLength(total * k / 24);
          var x = q.x * m.a, y = q.y * m.d;
          if (prev) len += Math.hypot(x - prev[0], y - prev[1]);
          prev = [x, y];
        }
        return (stepLenCache = Math.ceil(len) + 4);
      };
      gsap.fromTo(stepLine, {
        strokeDasharray: function () { var l = stepLen(); return l + ' ' + l * 2; },
        strokeDashoffset: function () { return stepLen(); }
      }, {
        strokeDashoffset: 0, ease: 'none',
        scrollTrigger: { trigger: '.steps__track', start: 'top 80%', end: 'top 35%', scrub: true, invalidateOnRefresh: true }
      });
    }
    gsap.from('.step__num', {
      scale: 0.4, opacity: 0, duration: 0.8, ease: 'back.out(2.2)', stagger: 0.18,
      scrollTrigger: { trigger: '.steps__track', start: 'top 78%' }
    });
  });

  /* ---------- Kosten: Karte schwebt ein ---------- */
  later(function () {
    gsap.from('.calc', { y: 80, rotate: 2, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.costs', start: 'top 60%' } });
  });

  /* ---------- Parallaxe ---------- */
  later(function () {
    $$('[data-parallax]').forEach(function (el) {
      var k = parseFloat(el.dataset.parallax) || 0.1;
      gsap.fromTo(el, { yPercent: -k * 100 }, {
        yPercent: k * 100, ease: 'none',
        scrollTrigger: { trigger: el.parentNode, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    // Kontakt: Ziffern der Telefonnummer steigen nacheinander auf
    var phone = $('.contact__phone');
    if (phone && !phone.querySelector('.dg')) {
      var num = phone.textContent;
      phone.textContent = '';
      var mask = document.createElement('span');
      mask.className = 'dg-mask';
      mask.setAttribute('aria-hidden', 'true');
      num.split('').forEach(function (ch) {
        var s = document.createElement('span');
        s.className = 'dg';
        s.textContent = ch === ' ' ? ' ' : ch;
        mask.appendChild(s);
      });
      phone.appendChild(mask);
      gsap.from($$('.dg', phone), {
        yPercent: 110, duration: 0.9, ease: 'power4.out', stagger: 0.035,
        scrollTrigger: { trigger: phone, start: 'top 88%' }
      });
    }

    // Ausflugsfotos: liegen erst als Stapel in der Mitte und fächern sich beim Scrollen auf
    var phWrap = $('.outings__photos');
    if (phWrap) {
      var phs = $$('.ph', phWrap);
      // Layout-Maße (offset*) statt getBoundingClientRect: unabhängig von laufenden Transforms
      var toCenter = function (el, axis) {
        return axis === 'x'
          ? phWrap.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2)
          : phWrap.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2);
      };
      var startRot = [-9, 7, -3], endRot = [-2, 2.5, -1];
      gsap.fromTo(phs, {
        x: function (i, el) { return toCenter(el, 'x'); },
        y: function (i, el) { return toCenter(el, 'y'); },
        rotation: function (i) { return startRot[i] || 0; },
        scale: 0.82
      }, {
        x: 0, y: 0, scale: 1, ease: 'power2.out',
        rotation: function (i) { return endRot[i] || 0; },
        stagger: 0.06,
        scrollTrigger: { trigger: phWrap, start: 'top 90%', end: 'center 50%', scrub: 0.8, invalidateOnRefresh: true }
      });
    }
    gsap.fromTo('.contact__bg img', { scale: 1.2, yPercent: -6 }, {
      scale: 1, yPercent: 6, ease: 'none',
      scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });

  /* ---------- Marquee: Richtung folgt dem Scrollen ---------- */
  later(function () {
    var mq = $('.marquee__row');
    if (mq) {
      mq.style.animation = 'none';
      var mx = 0, dir = 1, speed = 0;
      gsap.ticker.add(function (t, dt) {
        var v = lenis ? lenis.velocity : 0;
        if (v) dir = v > 0 ? 1 : -1;
        speed += ((0.035 + Math.min(Math.abs(v), 40) * 0.012) - speed) * 0.08;
        mx -= dir * speed * dt;
        var half = mq.scrollWidth / 2;
        if (mx <= -half) mx += half;
        if (mx > 0) mx -= half;
        mq.style.transform = 'translate3d(' + mx + 'px,0,0)';
      });
    }
  });

  /* ---------- aktiver Menüpunkt ---------- */
  later(function () {
    $$('.nav a[href^="#"]').forEach(function (a) {
      var sec = $(a.getAttribute('href'));
      if (!sec) return;
      ScrollTrigger.create({
        trigger: sec, start: 'top 45%', end: 'bottom 45%',
        onToggle: function (self) { a.classList.toggle('is-active', self.isActive); }
      });
    });
  });

  (function runScenes() {
    var fn = sceneQueue.shift();
    if (!fn) { ScrollTrigger.refresh(); return; }
    fn();
    setTimeout(runScenes, 0);
  })();

  // Bilder laden nach -> Positionen neu berechnen
  window.addEventListener('load', function () { ScrollTrigger.refresh(); });

  /* ---------- statisches Layout ohne Animationen ---------- */
  function staticLayout() {
    root.classList.add('static-rooms', 'static-day');
    var figs = $$('[data-room]'), labs = $$('[data-room-label]');
    figs.forEach(function (f, i) {
      if (!labs[i]) return;
      var cap = document.createElement('figcaption');
      cap.className = 'room-caption';
      cap.innerHTML = labs[i].innerHTML;
      f.appendChild(cap);
    });
    $$('.room img').forEach(function (img) { img.loading = 'lazy'; });
  }
})();
