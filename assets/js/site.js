/*
  Artemis Aslanidou Esthétique: behaviour.
  Plain JavaScript, no libraries, no tracking, no cookies. The only storage is the language choice in localStorage.
  1. Language: English, French or Greek, chosen from ?lang=, then localStorage, then navigator.language
  2. Mobile drawer and submenu
  3. Scroll reveal that reproduces AOS (offset 120px, ease, once), driven by an IntersectionObserver
  4. Small touches: today's row in the hours table, the year
*/
(function () {
  "use strict";

  var root = document.documentElement;
  var KEY = "artemis-lang";
  var NB = " ";
  var LANGS = ["en", "fr", "el"];
  var DICT = window.ARTEMIS_I18N || {};
  var originals = new WeakMap();

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function saved(el) {
    var o = originals.get(el);
    if (!o) { o = {}; originals.set(el, o); }
    return o;
  }
  /* the copy for a key in a language; English has no dictionary, its copy is the HTML itself */
  function tr(lang, key) {
    var v = (DICT[lang] || {})[key];
    return typeof v === "string" ? v.replace(/~/g, NB) : undefined;
  }
  function known(lang) { return LANGS.indexOf(lang) !== -1; }

  /* ---------- 1. Language ---------- */
  var TO = { en: " to ", fr: " à ", el: " έως " };
  var UNIT = { en: " min", fr: " min", el: NB + "λεπτά" };
  function amount(n, lang) { return lang === "fr" || lang === "el" ? n + NB + "€" : "€" + n; }
  function minutes(range, lang) {
    var parts = range.split("-");
    return (parts.length > 1 ? parts[0] + TO[lang] + parts[1] : parts[0]) + UNIT[lang];
  }
  function clock(range, lang) {
    var p = range.split("-");
    if (lang === "fr") { return p[0].replace(":", "h") + " à " + p[1].replace(":", "h"); }
    return p[0] + TO[lang] + p[1];
  }

  function applyLang(lang) {
    root.lang = lang;

    $$("[data-i18n]").forEach(function (el) {
      var o = saved(el);
      if (o.text === undefined) { o.text = el.textContent; }
      var v = tr(lang, el.getAttribute("data-i18n"));
      el.textContent = v !== undefined ? v : o.text;
    });
    $$("[data-i18n-html]").forEach(function (el) {
      var o = saved(el);
      if (o.html === undefined) { o.html = el.innerHTML; }
      var v = tr(lang, el.getAttribute("data-i18n-html"));
      el.innerHTML = v !== undefined ? v : o.html;
    });
    $$("[data-i18n-attr]").forEach(function (el) {
      var o = saved(el);
      o.attrs = o.attrs || {};
      el.getAttribute("data-i18n-attr").split("|").forEach(function (pair) {
        var i = pair.indexOf(":");
        var attr = pair.slice(0, i), key = pair.slice(i + 1);
        if (o.attrs[attr] === undefined) { o.attrs[attr] = el.getAttribute(attr); }
        var v = tr(lang, key);
        el.setAttribute(attr, v !== undefined ? v : o.attrs[attr]);
      });
    });
    $$("[data-amount]").forEach(function (el) { el.textContent = amount(el.getAttribute("data-amount"), lang); });
    $$("[data-min]").forEach(function (el) { el.textContent = minutes(el.getAttribute("data-min"), lang); });
    $$("[data-range]").forEach(function (el) { el.textContent = clock(el.getAttribute("data-range"), lang); });
    $$("[data-only]").forEach(function (el) { el.hidden = el.getAttribute("data-only") !== lang; });
    $$("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang)); });
  }

  function remember(lang) {
    try { localStorage.setItem(KEY, lang); } catch (e) { /* private mode: the choice just is not kept */ }
  }

  var startLang = known(root.lang) ? root.lang : "en";
  try {
    var q = new URLSearchParams(location.search).get("lang");
    if (known(q)) { remember(q); }
  } catch (e) { /* no URLSearchParams */ }

  applyLang(startLang);
  root.classList.remove("i18n-wait");

  $$("[data-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      var lang = b.getAttribute("data-lang");
      applyLang(lang);
      remember(lang);
      /* a ?lang= in the address would win again on refresh, so keep it in step with the choice */
      try {
        var url = new URL(location.href);
        if (url.searchParams.has("lang")) { url.searchParams.set("lang", lang); history.replaceState(history.state, "", url); }
      } catch (e) { /* old browser: the saved choice still applies */ }
    });
  });

  /* ---------- 2. Drawer and submenu ---------- */
  var toggle = $("#nav-toggle"), nav = $("#main-nav"), overlay = $("#drawer-overlay"), closeBtn = $("#drawer-close");
  var narrow = window.matchMedia("(max-width: 921px)");

  function isOpen() { return nav && nav.classList.contains("is-open"); }
  /* while the drawer is open, the page behind it is out of reach for keyboard and screen reader users too */
  function setBackgroundInert(on) {
    $$(".skip-link, .header-band, #nav-toggle, main, .site-footer, .sticky-bar").forEach(function (el) { el.inert = on; });
  }
  function openDrawer() {
    nav.classList.add("is-open");
    overlay.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    setBackgroundInert(true);
    closeBtn.focus();
  }
  function closeDrawer(returnFocus) {
    nav.classList.remove("is-open");
    overlay.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    setBackgroundInert(false);
    if (returnFocus) { toggle.focus(); }
  }
  function focusables() {
    return $$("a[href], button:not([disabled])", nav).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () { if (isOpen()) { closeDrawer(true); } else { openDrawer(); } });
    closeBtn.addEventListener("click", function () { closeDrawer(true); });
    overlay.addEventListener("click", function () { closeDrawer(true); });
    nav.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (a && isOpen()) { closeDrawer(false); }
    });
    nav.addEventListener("keydown", function (e) {
      if (e.key !== "Tab" || !isOpen()) { return; }
      var f = focusables();
      if (!f.length) { return; }
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    var onChange = function () { if (!narrow.matches && isOpen()) { closeDrawer(false); } };
    if (narrow.addEventListener) { narrow.addEventListener("change", onChange); } else if (narrow.addListener) { narrow.addListener(onChange); }
  }

  $$(".submenu-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      /* reopening after Escape: drop the dismissal so the list really shows */
      if (open) { btn.closest(".has-submenu").classList.remove("is-dismissed"); }
    });
  });
  $$(".has-submenu").forEach(function (li) {
    var clear = function () { li.classList.remove("is-dismissed"); };
    li.addEventListener("mouseleave", clear);
    li.addEventListener("focusout", function (e) { if (!li.contains(e.relatedTarget)) { clear(); } });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") { return; }
    if (isOpen()) { closeDrawer(true); return; }
    $$(".has-submenu").forEach(function (li) {
      var btn = $(".submenu-toggle", li);
      var wasOpen = btn.getAttribute("aria-expanded") === "true" || li.matches(":hover") || li.contains(document.activeElement);
      btn.setAttribute("aria-expanded", "false");
      if (wasOpen) {
        li.classList.add("is-dismissed");
        if (li.contains(document.activeElement)) { btn.focus(); }
      }
    });
  });
  document.addEventListener("click", function (e) {
    $$(".has-submenu").forEach(function (li) {
      if (!li.contains(e.target)) { $(".submenu-toggle", li).setAttribute("aria-expanded", "false"); }
    });
  });

  /* ---------- 3. Scroll reveal (AOS behaviour) ---------- */
  var targets = $$("[data-aos]");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (targets.length) {
    if (reduce || !("IntersectionObserver" in window)) {
      root.classList.remove("aos-on");
      targets.forEach(function (el) { el.classList.add("aos-animate"); });
    } else {
      var OFFSET = 120; // AOS default: an element reveals once its top is 120px inside the bottom of the viewport
      // AOS measures positions without the starting transform, so take its effect out: fade-up starts 100px low,
      // zoom-in starts at 0.6 scale (its box top sits 20% of its height lower).
      var shiftOf = function (el) {
        var type = el.getAttribute("data-aos");
        if (type === "fade-up") { return 100; }
        if (type === "zoom-in") { return Math.round(el.offsetHeight * 0.2); }
        return 0;
      };
      targets.forEach(function (el) {
        el.style.setProperty("--aos-delay", (el.getAttribute("data-aos-delay") || 0) + "ms");
        el.style.setProperty("--aos-duration", (el.getAttribute("data-aos-duration") || 500) + "ms");
      });
      root.classList.add("aos-on"); // already set by the inline script in the head, so nothing flashes before this runs
      void root.offsetWidth;        // make the hidden state the starting point of every transition
      var observers = {};
      var observerFor = function (margin) {
        if (!observers[margin]) {
          observers[margin] = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
              var passed = en.rootBounds && en.boundingClientRect.top < en.rootBounds.top;
              if (en.isIntersecting || passed) {
                en.target.classList.add("aos-animate");
                observers[margin].unobserve(en.target);
              }
            });
          }, { rootMargin: margin, threshold: 0 });
        }
        return observers[margin];
      };
      // Init pass, as AOS does: whatever is already inside the trigger zone animates in at once, no scroll needed.
      // The class goes on after two frames so the hidden state has been drawn and the transition really runs.
      var line = window.innerHeight - OFFSET;
      var inView = [];
      targets.forEach(function (el) {
        var shift = shiftOf(el);
        if (el.getBoundingClientRect().top - shift < line) {
          inView.push(el);
        } else {
          observerFor("0px 0px " + (shift - OFFSET) + "px 0px").observe(el);
        }
      });
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          inView.forEach(function (el) { el.classList.add("aos-animate"); });
        });
      });
    }
  }
  window.__aosReady = true;

  /* ---------- 4. Small touches ---------- */
  try {
    var weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Europe/Brussels" }).format(new Date()).toLowerCase();
    var row = $('.hours tr[data-day="' + weekday + '"]');
    if (row) { row.classList.add("is-today"); row.setAttribute("aria-current", "date"); }
  } catch (e) { /* Intl timezone not available */ }
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
