/* os-browser.js — owner: lane L5 browser (RohanOS one-pass build).
   Browser app ("Safari"-like): address bar, back/forward/reload, start page, old site versions, bundled web pages.
   Registers OS.register("browser", ...) and OS.registerPage(...) for its own pages.
   Contract: .claude/plans/rohanos-build.md (3.4). Engine API: assets/js/os.js (read its header).

   Nothing here touches the network on its own: pages are same-origin static files (screenshots, or HTML
   copied into assets/os/web/ and shown in a sandboxed iframe without allow-same-origin). An address that
   matches no registered page shows an in-window "not available" page; nothing is fetched.

   Routes: #browser (start page), #browser/<page-id>. The window keeps its own back/forward stack; every move
   made inside it calls ctx.setRoute(id) (push), and ctx.onRoute(id) (engine back/forward) moves the stack. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h, clear = OS.util.clear;

  /* ───────────── icons (trusted constants) ───────────── */

  // Dock icon: a compass on a blue tile (original artwork).
  var ICON =
    '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="osb-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/>' +
    '<stop offset="1" stop-color="#0a6cff"/></linearGradient></defs>' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="#fff"/>' +
    '<circle cx="24" cy="24" r="17" fill="url(#osb-g)"/>' +
    '<g stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".85">' +
    '<path d="M24 9v3M24 36v3M9 24h3M36 24h3"/></g>' +
    '<path d="M31.5 16.5 26 26l-9.5 5.5L22 22z" fill="#fff"/>' +
    '<path d="M31.5 16.5 26 26 22 22z" fill="#ff453a"/>' +
    '<circle cx="24" cy="24" r="1.6" fill="#1d1d1f"/></svg>';

  var SVG_BACK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SVG_FWD = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SVG_RELOAD = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SVG_LOCK = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><rect x="3.5" y="7" width="9" height="7" rx="1.6" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  var SVG_INFO = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 7.2v4M8 4.9v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var SVG_SEARCH = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="4.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10.3 10.3 3.2 3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var SVG_GLOBE = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

  function icon(svg) { var s = h("span", "osb-ico", null, { "aria-hidden": "true" }); s.innerHTML = svg; return s; }

  /* ───────────── pages ───────────── */

  var IMG = "/assets/images/os/old-sites/";
  var WEB = "/assets/os/web/";

  OS.registerPage("start", {
    title: "Start Page",
    address: "rohanos://start",
    kind: "start",
    description: "Web demos and earlier versions of this site.",
    keywords: "browser safari start page web demos old site versions history",
    project: "other/this-website",
    button: "Browse old versions"
  });

  // Earlier versions of this site, newest last here (the start page sorts them newest first).
  // Full-page captures at 1440 px, resized to 1200 px. The current site is left out (it would loop).
  [
    { id: "2025-05", label: "May 2025", h: 2093, proj: true,
      look: "the first dark version: a photo card, a 'What I'm Up to Right Now' feed and a contact block" },
    { id: "2026-02", label: "February 2026", h: 2139, proj: false,
      look: "the dark version with an updated feed" },
    { id: "2026-04", label: "April 2026", h: 1183, proj: true,
      look: "the first light redesign: a large name, a round portrait and three Now cards" },
    { id: "2026-07", label: "July 2026", h: 2535, proj: true,
      look: "the dark editorial version with a ticker, a stat row, Current Positions and Previously" },
    { id: "2026-12-04", label: "December 4, 2026", h: 2975, proj: true,
      look: "the warm paper version with a Journal section on the home page" },
    { id: "2026-12-10", label: "December 10, 2026", h: 3036, proj: true,
      look: "the warm paper version a week later, with revised copy" }
  ].forEach(function (v) {
    var shots = [{ src: IMG + v.id + "-home.webp", width: 1200, height: v.h, label: "Home page",
      alt: "Home page of this site as it looked in " + v.label + ": " + v.look + "." }];
    if (v.proj) shots.push({ src: IMG + v.id + "-projects.webp", width: 1200, height: 750, label: "Projects page",
      alt: "Top of the Projects page of this site in " + v.label + "." });
    OS.registerPage("site-" + v.id, {
      title: "This site, " + v.label,
      address: "techrcoder.github.io · " + v.label,
      group: "old-sites",
      kind: "shots",
      date: v.id,
      shots: shots,
      thumb: IMG + v.id + "-thumb.webp",
      description: "A screenshot of the home page" + (v.proj ? " and the Projects page" : "") + " from " + v.label + ".",
      keywords: "old site version history redesign " + v.label
    });
  });

  // Statisty's product page and interface tour: Rohan's showcase HTML, copied with its renders.
  // Laid out as 1440 x 900 slides, so the Browser scales them to the window width.
  OS.registerPage("statisty-product", {
    title: "Statisty: product page",
    address: "statisty · product page (local copy)",
    group: "web", kind: "src",
    src: WEB + "statisty/marketing.html", width: 1440,
    thumb: WEB + "statisty/thumb-product.webp",
    description: "The product showcase for Statisty, a menu bar system monitor for Apple Silicon.",
    keywords: "statisty product page marketing showcase menu bar monitor",
    project: "apps/statisty",
    button: "Open the product page"
  });
  OS.registerPage("statisty-tour", {
    title: "Statisty: interface tour",
    address: "statisty · interface tour (local copy)",
    group: "tours", kind: "src", tour: true,
    src: WEB + "statisty/interface.html", width: 1440,
    thumb: WEB + "statisty/thumb-tour.webp",
    description: "A page-by-page tour of Statisty's panel: CPU and GPU, memory, power flow and fans.",
    keywords: "statisty interface tour panel screenshots",
    project: "apps/statisty",
    button: "Open the interface tour"
  });

  // Interface tours from _data/os_tours/<id>.yml (inlined in #os-data as "tours": {id: tour}).
  // Each is a Jekyll-rendered page of 1440 x 900 slides at assets/os/web/<id>/tour.html; the page
  // id is "<id>-tour". A hand-made page already registered under that id (Statisty) wins.
  var TOUR_V = "20261214a";
  (function registerTours() {
    var data = OS.data && OS.data();
    var tours = data && data.tours && typeof data.tours === "object" ? data.tours : {};
    var have = {};
    OS.pages().forEach(function (p) { have[p.id] = true; });
    Object.keys(tours).sort().forEach(function (key) {
      var t = tours[key];
      if (!t || typeof t !== "object") return;
      var id = String(t.id || key).replace(/[^a-z0-9-]/gi, "").toLowerCase();
      if (!id) return;
      var pid = id + "-tour";
      if (have[pid]) return;
      have[pid] = true;
      var name = t.title || id;
      OS.registerPage(pid, {
        title: name + ": " + (t.subtitle ? String(t.subtitle).toLowerCase() : "interface tour"),
        address: id + " · interface tour (local copy)",
        group: "tours", kind: "src", tour: true,
        src: WEB + id + "/tour.html?v=" + TOUR_V, width: 1440,
        thumb: t.thumb ? t.thumb + (String(t.thumb).indexOf("?") < 0 ? "?v=" + TOUR_V : "") : "",
        description: t.blurb || "A page-by-page tour of " + name + "'s interface.",
        keywords: [id, name, "interface tour screenshots"].join(" "),
        project: t.project || "",
        button: "Open the interface tour"
      });
    });
  })();

  /* ───────────── helpers ───────────── */

  function norm(s) { return String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim(); }

  function findPage(id) {
    var list = OS.pages();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // What the address field typed means: a registered page by id, address or title (exact first,
  // then the first page whose words contain it). Never a network address.
  function matchAddress(q) {
    q = norm(q).replace(/^https?:\/\//, "").replace(/\/+$/, "");
    if (!q) return "start";
    var list = OS.pages(), i, p;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      if (norm(p.id) === q || norm(p.address) === q || norm(p.title) === q) return p.id;
    }
    for (i = 0; i < list.length; i++) {
      p = list[i];
      var hay = norm([p.id, p.title, p.address, p.keywords, p.date].join(" "));
      if (hay.indexOf(q) !== -1) return p.id;
    }
    return null;
  }

  function dateKey(p) { return String(p.date || ""); }

  /* ───────────── the app ───────────── */

  OS.register("browser", {
    title: "Browser",
    icon: ICON,
    dock: true,
    order: 60,
    width: 980,
    height: 640,
    flush: true,
    tools: true,
    keywords: "safari web old site versions history",
    subtitle: "Web demos and old versions of this site",
    mount: function (body, ctx, opts) {
      var tools = opts.tools || h("div");
      var win = ctx.win.el;
      win.classList.add("osb-window");

      var stack = [], at = -1;          // entries: {id} or {na: "typed text"}
      var cleanups = [];                 // per-render cleanups (ResizeObserver)
      var shown = null;                  // the entry on screen

      /* toolbar */
      var nav = h("div", "osb-nav");
      var back = h("button", "osb-btn", null, { type: "button", "aria-label": "Back", title: "Back" });
      var fwd = h("button", "osb-btn", null, { type: "button", "aria-label": "Forward", title: "Forward" });
      back.appendChild(icon(SVG_BACK)); fwd.appendChild(icon(SVG_FWD));
      nav.appendChild(back); nav.appendChild(fwd);

      var bar = h("div", "osb-address");
      var glyph = icon(SVG_LOCK); glyph.classList.add("osb-glyph");
      var field = h("input", "osb-field", null, {
        type: "text", "aria-label": "Address", spellcheck: "false", autocomplete: "off",
        autocapitalize: "off", enterkeyhint: "go", placeholder: "Search pages or enter an address"
      });
      var reload = h("button", "osb-btn osb-reload", null, { type: "button", "aria-label": "Reload page", title: "Reload" });
      reload.appendChild(icon(SVG_RELOAD));
      bar.appendChild(glyph); bar.appendChild(field); bar.appendChild(reload);
      tools.appendChild(nav); tools.appendChild(bar);
      tools.appendChild(h("div", "osb-spacer", null, { "aria-hidden": "true" }));

      /* content */
      var view = h("div", "osb-view", null, { role: "region", "aria-label": "Page", tabindex: "-1" });
      body.appendChild(view);

      function current() { return stack[at] || null; }

      function updateBar() {
        var e = current();
        back.disabled = at <= 0;
        fwd.disabled = at >= stack.length - 1;
        var page = e && e.id ? findPage(e.id) : null;
        var text = e && e.na != null ? e.na : page ? (page.address || page.title || page.id) : "";
        if (document.activeElement !== field) field.value = text;
        field.dataset.shown = text;
        glyph.innerHTML = page && page.kind !== "start" ? SVG_LOCK : e && e.na != null ? SVG_INFO : SVG_SEARCH;
        glyph.title = page && page.kind !== "start" ? "A local copy bundled with this site" : "";
      }

      function setTitle(t) { ctx.win.setTitle(t || "Browser"); }

      function runCleanups() { cleanups.splice(0).forEach(function (fn) { try { fn(); } catch (err) { /* ignore */ } }); }

      // Draw an entry. Lazy web demo pages resolve first.
      function render(e) {
        // Keep keyboard focus in the window when the focused element is about to be replaced.
        var a = document.activeElement, refocus = a && view.contains(a) && a !== view;
        shown = e;
        runCleanups();
        clear(view);
        view.scrollTop = 0;
        updateBar();
        if (e) paint(e);
        if (refocus) view.focus({ preventScroll: true });
      }

      function paint(e) {
        if (e.na != null) { renderMissing(e.na); return; }
        var id = e.id || "start";
        var page = findPage(id);
        if (page && page.stub) {
          view.appendChild(h("p", "osb-loading", "Loading\u2026"));
          OS.page(id, function (p) { if (shown === e) { clear(view); if (p) draw(p); else renderMissing(id); } });
          return;
        }
        if (!page) renderMissing(id); else draw(page);
      }

      function draw(page) {
        clear(view);
        setTitle(page.title);
        updateBar();
        if (page.kind === "start") renderStart();
        else if (page.kind === "shots") renderShots(page);
        else if (page.kind === "src" || page.kind === "html") renderFrame(page);
        else renderMissing(page.id);
      }

      /* start page */
      function renderStart() {
        setTitle("Start Page");
        var wrap = h("div", "osb-start");
        var inner = h("div", "osb-start-inner");
        wrap.appendChild(inner);
        var all = OS.pages();
        var tours = all.filter(function (p) { return p.group === "tours"; });
        var web = all.filter(function (p) { return p.group === "web" || p.group === "demos"; });
        var old = all.filter(function (p) { return p.group === "old-sites"; })
          .sort(function (a, b) { return dateKey(b) < dateKey(a) ? -1 : dateKey(b) > dateKey(a) ? 1 : 0; });
        if (tours.length) inner.appendChild(section("Interface tours", "Page-by-page tours of each app's interface.", tours, false));
        if (web.length) inner.appendChild(section("Web demos", "Pages from Rohan's projects, bundled with this site.", web, false));
        if (old.length) inner.appendChild(section("This site over time", "Screenshots of earlier versions of this website.", old, true));
        inner.appendChild(h("p", "osb-start-note", "Everything here is a local copy. Nothing is loaded from the internet."));
        view.appendChild(wrap);
      }

      function section(title, note, list, byDate) {
        var sec = h("section", "osb-section");
        var hid = "osb-h-" + Math.random().toString(36).slice(2, 8);
        sec.setAttribute("aria-labelledby", hid);
        sec.appendChild(h("h3", "osb-section-title", title, { id: hid }));
        sec.appendChild(h("p", "osb-section-note", note));
        var grid = h("ul", "osb-tiles", null, { role: "list" });
        list.forEach(function (p) {
          var li = h("li", "osb-tile-item");
          var b = h("button", "osb-tile", null, { type: "button", "data-page": p.id });
          var shot = h("span", "osb-tile-shot");
          if (p.thumb) shot.appendChild(h("img", null, null, { src: p.thumb, alt: "", loading: "lazy", decoding: "async", width: "240", height: "150" }));
          else shot.appendChild(icon(SVG_GLOBE));
          b.appendChild(shot);
          var label = byDate ? (p.title || "").replace(/^This site, /, "") : p.title;
          b.appendChild(h("span", "osb-tile-label", label));
          b.appendChild(h("span", "osb-tile-sub", byDate ? "techrcoder.github.io" : (p.description || p.address || "")));
          b.setAttribute("aria-label", (p.title || p.id) + (p.description ? ". " + p.description : ""));
          b.addEventListener("click", function () { go(p.id); });
          li.appendChild(b);
          grid.appendChild(li);
        });
        sec.appendChild(grid);
        return sec;
      }

      // Arrow keys move between start-page tiles.
      view.addEventListener("keydown", function (e) {
        var t = e.target;
        if (!t.classList || !t.classList.contains("osb-tile")) return;
        var keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
        if (!(e.key in keys) || e.metaKey || e.ctrlKey || e.altKey) return;
        var tiles = [].slice.call(view.querySelectorAll(".osb-tile"));
        var i = tiles.indexOf(t), step = keys[e.key];
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          // move by a row: the first tile below/above with roughly the same left edge
          var r = t.getBoundingClientRect(), best = null, bestD = Infinity;
          tiles.forEach(function (o) {
            var q = o.getBoundingClientRect();
            if (step > 0 ? q.top <= r.top + 4 : q.top >= r.top - 4) return;
            var d = Math.abs(q.top - r.top) * 4 + Math.abs(q.left - r.left);
            if (d < bestD) { bestD = d; best = o; }
          });
          if (best) { e.preventDefault(); best.focus(); }
          return;
        }
        var n = tiles[i + step];
        if (n) { e.preventDefault(); n.focus(); }
      });

      /* screenshots */
      function renderShots(page) {
        var wrap = h("div", "osb-shots");
        (page.shots || []).forEach(function (s, i) {
          if (i > 0 && s.label) wrap.appendChild(h("div", "osb-shot-sep", s.label));
          var fig = h("figure", "osb-shot");
          fig.appendChild(h("img", null, null, {
            src: s.src, alt: s.alt || "", width: String(s.width || 1200), height: String(s.height || 800),
            loading: i === 0 ? "eager" : "lazy", decoding: "async"
          }));
          wrap.appendChild(fig);
        });
        wrap.appendChild(h("p", "osb-shot-note", "A screenshot of an earlier version of this site. Links in it do not work."));
        view.appendChild(wrap);
      }

      /* iframes: same-origin static files (src) or generated HTML (srcdoc), always sandboxed without
         allow-same-origin, so the page runs in an opaque origin with no access to this site. */
      function renderFrame(page) {
        var box = h("div", "osb-frame-box");
        var frame = h("iframe", "osb-frame", null, {
          sandbox: "allow-scripts", referrerpolicy: "no-referrer", loading: "lazy",
          title: page.title || "Web page"
        });
        if (page.kind === "src") frame.setAttribute("src", page.src);
        else {
          var html = typeof page.html === "function" ? page.html() : page.html;
          frame.setAttribute("srcdoc", String(html == null ? "" : html));
        }
        box.appendChild(frame);
        view.appendChild(box);
        var design = +page.width || 0;
        if (design && window.ResizeObserver) {
          // Pages laid out for a fixed width are scaled down to fit the window, like zoom-to-fit.
          var fit = function () {
            var w = box.clientWidth, hgt = box.clientHeight;
            if (!w || !hgt) return;
            var s = Math.min(1, w / design);
            frame.style.width = (s < 1 ? design : w) + "px";
            frame.style.height = (s < 1 ? hgt / s : hgt) + "px";
            frame.style.transform = s < 1 ? "scale(" + s + ")" : "";
          };
          var ro = new ResizeObserver(fit);
          ro.observe(box);
          fit();
          cleanups.push(function () { ro.disconnect(); });
        }
      }

      /* not available */
      function renderMissing(text) {
        setTitle("Page not available");
        var wrap = h("div", "osb-missing");
        wrap.appendChild(icon(SVG_GLOBE));
        wrap.appendChild(h("h3", "osb-missing-title", "This page isn’t available in RohanOS"));
        var p = h("p", "osb-missing-text", "RohanOS only opens pages bundled with this site, so nothing was loaded from the internet.");
        wrap.appendChild(p);
        if (text) {
          var q = h("p", "osb-missing-query");
          q.appendChild(document.createTextNode("You typed: "));
          q.appendChild(h("strong", null, String(text).slice(0, 200)));
          wrap.appendChild(q);
        }
        var b = h("button", "osb-missing-btn", "Go to the Start Page", { type: "button" });
        b.addEventListener("click", function () { go("start"); });
        wrap.appendChild(b);
        view.appendChild(wrap);
      }

      /* navigation */
      function routeOf(e) { return e && e.id && e.id !== "start" ? e.id : ""; }

      // Move to a page from inside the window: push onto the stack and the URL.
      function go(id) {
        var e = { id: id };
        stack = stack.slice(0, at + 1);
        stack.push(e); at = stack.length - 1;
        render(e);
        ctx.setRoute(routeOf(e));
        focusContent();
      }

      function showNA(text) {
        var e = { na: text };
        stack = stack.slice(0, at + 1);
        stack.push(e); at = stack.length - 1;
        render(e);
        focusContent();
      }

      function step(d) {
        var n = at + d;
        if (n < 0 || n >= stack.length) return;
        at = n;
        var e = stack[at];
        render(e);
        if (e.id) ctx.setRoute(routeOf(e));
      }

      function doReload() { render(current()); }

      function focusContent() {
        (view.querySelector(".osb-tile, .osb-missing-btn") || view).focus({ preventScroll: true });
      }

      // A route arrived from the engine (back/forward, a link while open): show it without pushing.
      ctx.onRoute(function (path) {
        var id = path || "start";
        var cur = current();
        if (cur && cur.id === id) { render(cur); return; }
        if (stack[at - 1] && stack[at - 1].id === id) at--;
        else if (stack[at + 1] && stack[at + 1].id === id) at++;
        else { stack = stack.slice(0, at + 1); stack.push({ id: id }); at = stack.length - 1; }
        render(stack[at]);
      });

      back.addEventListener("click", function () { step(-1); });
      fwd.addEventListener("click", function () { step(1); });
      reload.addEventListener("click", doReload);

      /* address field */
      function editing() { return document.activeElement === field && field.value !== (field.dataset.shown || ""); }
      field.addEventListener("focus", function () { field.select(); });
      field.addEventListener("blur", function () { field.value = field.dataset.shown || ""; });
      field.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          var typed = field.value;
          var id = matchAddress(typed);
          field.blur();
          if (id) go(id); else showNA(typed.trim());
        } else if (e.key === "Escape" && editing()) {
          e.preventDefault(); e.stopPropagation();
          field.value = field.dataset.shown || "";
          field.select();
        }
      });

      /* shortcuts while focus is in this window */
      function onKey(e) {
        var mod = e.metaKey || e.ctrlKey;
        if (!mod || e.altKey) return;
        var k = e.key;
        if (k === "l" || k === "L") { e.preventDefault(); field.focus(); field.select(); }
        else if (k === "[" ) { e.preventDefault(); step(-1); }
        else if (k === "]") { e.preventDefault(); step(1); }
        else if ((k === "r" || k === "R") && !e.shiftKey) { e.preventDefault(); doReload(); }
      }
      win.addEventListener("keydown", onKey);

      /* first page */
      var first = { id: opts.path || "start" };
      stack.push(first); at = 0;
      render(first);

      return function cleanup() {
        runCleanups();
        win.removeEventListener("keydown", onKey);
        win.classList.remove("osb-window");
      };
    }
  });
})();
