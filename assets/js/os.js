/* Mini OS engine: the Projects page (projects.html, styles/os.css, assets/js/os-apps.js).

   A small desktop that lives inside .os-screen: menu bar, desktop icons, a dock, draggable
   windows, a Finder over the folders in #os-data, and project windows. Other scripts add apps
   (Contact, Terminal, Photos) and project demos through window.OS (below).

   window.OS is created at parse time so os-apps.js can register before the page is ready:
     OS.register(name, {title, icon, dock, width, height, mount(body, ctx)})   an app window
     OS.registerDemo(name, {mount(el, ctx)})                                    a demo inside a project window
     OS.open(name, opts)                                                        open or focus an app
   mount may return a cleanup function, called when the window closes.

   The engine only boots when <html> has class "os-on" (set by projects.html for a big window and
   a mouse). Then it adds "os-live". If boot fails, "os-on" is removed so the plain list shows.
   All text from the data goes in with textContent, never innerHTML. Routes: see parseRoute(). */

(function () {
  "use strict";

  var docEl = document.documentElement;
  var MEDIA = "(min-width: 1024px) and (min-height: 700px) and (pointer: fine)";
  var MIN_W = 320, MIN_H = 220;      // smallest a window can be resized to
  var KEEP = 80;                     // px of a window that must stay on the desktop sideways
  var BAR_H = 36;                    // title bar height kept on the desktop at the bottom

  var apps = {};                     // registered apps by name
  var appOrder = [];                 // registration order (dock order)
  var demos = {};                    // registered demos by name

  var S = {                          // everything the running desktop knows
    live: false, failed: false,
    data: null, root: null, folders: [], byId: {}, aliases: {},
    screen: null, desktop: null, dock: null, appLabel: null, clock: null, clockTimer: 0,
    wins: [], seq: 0, cascade: 0, active: null, finder: null,
    menuLeft: null, contactItem: null,
    quiet: false,                    // true while a route is applied without moving keyboard focus
    expandBtns: [], resizeObs: null
  };

  /* ───────────── small helpers ───────────── */

  // Create an element: class, optional text (textContent), optional attributes.
  function h(tag, cls, text, attrs) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    if (attrs) for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function reduced() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  // "Texty+" -> "texty", "Call Agent" -> "call-agent"
  function slugify(title) {
    return String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  /* ───────────── icons (trusted constants, not data) ───────────── */

  var ICON_FINDER =
    '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="#3b82f6"/>' +
    '<rect x="9" y="11" width="30" height="26" rx="4" fill="#fff"/>' +
    '<rect x="9" y="11" width="11" height="26" rx="4" fill="#cfe1fb"/>' +
    '<rect x="23" y="17" width="12" height="3" rx="1.5" fill="#3b82f6"/>' +
    '<rect x="23" y="24" width="9" height="3" rx="1.5" fill="#9bbcf0"/></svg>';

  var ICON_GITHUB =
    '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="#24292f"/>' +
    '<g transform="translate(8 8) scale(2)"><path fill="#fff" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 ' +
    '6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-' +
    '.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-' +
    '1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 ' +
    '1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 ' +
    '2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 ' +
    '8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></g></svg>';

  // Generic icon for a minimized window that has no dock button of its own.
  var ICON_WINDOW =
    '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="#6b7280"/>' +
    '<rect x="10" y="12" width="28" height="24" rx="4" fill="#fff"/>' +
    '<rect x="10" y="12" width="28" height="6" rx="3" fill="#d1d5db"/></svg>';

  var ICON_GRID =
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><g fill="currentColor">' +
    '<rect x="1" y="1" width="6" height="6" rx="1.2"/><rect x="9" y="1" width="6" height="6" rx="1.2"/>' +
    '<rect x="1" y="9" width="6" height="6" rx="1.2"/><rect x="9" y="9" width="6" height="6" rx="1.2"/></g></svg>';

  var ICON_LIST =
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><g fill="currentColor">' +
    '<rect x="1" y="2" width="14" height="2.4" rx="1.2"/><rect x="1" y="6.8" width="14" height="2.4" rx="1.2"/>' +
    '<rect x="1" y="11.6" width="14" height="2.4" rx="1.2"/></g></svg>';

  /* ───────────── public API ───────────── */

  var OS = {
    register: function (name, def) {
      if (!name || !def) return;
      if (!apps[name]) appOrder.push(name);
      apps[name] = def;
      if (S.live) {                    // registered after boot: catch up the dock, menu bar and route
        buildDock();
        addContactMenu();
        if (docEl.classList.contains("os-on") && parseRoute().app === name) quietly(function () { openApp(name); });
      }
    },
    registerDemo: function (name, def) { if (name && def) demos[name] = def; },
    open: openApp
  };
  window.OS = OS;

  /* ───────────── data ───────────── */

  // Index the folders and their items: slug, position (for the monogram colour), lookup key.
  function indexData() {
    var d = S.data;
    S.root = { id: d.root.id || "coding", name: d.root.name, note: d.root.note || "" };
    S.folders = (d.folders || []).map(function (f) {
      var used = {};
      var folder = { id: f.id, name: f.name, note: f.note || "", items: [] };
      (f.items || []).forEach(function (item, i) {
        var slug = slugify(item.title), base = slug, n = 2;
        while (used[slug]) slug = base + "-" + n++;      // keep slugs unique inside a folder
        used[slug] = true;
        folder.items.push({ item: item, folderId: f.id, slug: slug, idx: i, key: f.id + "/" + slug });
      });
      S.byId[f.id] = folder;
      (f.aliases || []).forEach(function (a) { S.aliases[a] = f.id; });
      return folder;
    });
  }

  function findEntry(folderId, slug) {
    var folder = S.byId[folderId];
    if (!folder) return null;
    for (var i = 0; i < folder.items.length; i++) if (folder.items[i].slug === slug) return folder.items[i];
    return null;
  }

  /* ───────────── routes ───────────── */

  function currentUrl() { return location.pathname + location.search + location.hash; }

  // folder id (+ slug) -> url; the root has no hash.
  function urlFor(folderId, slug) {
    if (!folderId || folderId === S.root.id) return location.pathname + location.search;
    return location.pathname + location.search + "#" + folderId + (slug ? "/" + slug : "");
  }

  function pushUrl(folderId, slug) {
    var url = urlFor(folderId, slug);
    if (url !== currentUrl()) history.pushState(null, "", url);
  }

  function replaceUrl(folderId, slug) {
    var url = urlFor(folderId, slug);
    if (url !== currentUrl()) history.replaceState(null, "", url);
  }

  // location.hash -> {folder, slug, app, alias, recognised}. An unknown hash means the root at boot,
  // but recognised is false so popstate can ignore it (in-page anchors such as the skip link).
  function parseRoute() {
    var raw = "";
    try { raw = decodeURIComponent(location.hash.replace(/^#/, "")); } catch (e) { raw = ""; }
    var parts = raw.split("/"), first = parts[0];
    var route = { folder: S.root.id, slug: null, app: null, alias: false, recognised: raw === "" };
    var id = S.byId[first] ? first : S.aliases[first];
    if (id) {
      route.folder = id;
      route.recognised = true;
      route.alias = !S.byId[first];
      if (parts[1] && findEntry(id, parts[1])) route.slug = parts[1];
    } else if (first && first !== "finder" && apps[first]) {
      route.app = first;
      route.recognised = true;
    }
    return route;
  }

  // An alias hash (#side-projects/x) becomes its canonical one, so closing the project resets the URL.
  function canonicalise(route) {
    if (route.alias) history.replaceState(null, "", urlFor(route.folder, route.slug));
  }

  // Run fn without moving keyboard focus (boot and popstate are not the user opening a window).
  function quietly(fn) {
    var prev = S.quiet;
    S.quiet = true;
    try { fn(); } finally { S.quiet = prev; }
  }

  // Put the desktop in the state a route describes. Never changes the URL.
  function applyRoute(route) {
    openFinder(route.folder, false);
    if (route.slug) openProjectWindow(route.folder, route.slug);
    if (route.app) openApp(route.app);
  }

  function onPopState() {
    if (!S.live || !docEl.classList.contains("os-on")) return;
    var route = parseRoute();
    if (!route.recognised) return;          // a foreign hash (skip link, anchor): leave the desktop alone
    canonicalise(route);
    quietly(function () {
      syncFinderHistory(route.folder);
      if (!route.slug) closeRoutedProjects();
      applyRoute(route);
    });
  }

  // Browser back/forward to a folder next to the Finder's place in its own history: step there
  // instead of adding a new entry, so the two histories stay together.
  function syncFinderHistory(folderId) {
    var f = S.finder;
    if (!f || !f.rec.alive || folderId === f.loc) return;
    var d = f.history[f.idx - 1] === folderId ? -1 : f.history[f.idx + 1] === folderId ? 1 : 0;
    if (!d) return;
    f.idx += d;
    f.loc = folderId;
    f.selected = null;
    renderFinder();
  }

  // Back button from a project's route to its folder: the routed project windows go away.
  function closeRoutedProjects() {
    S.wins.slice().forEach(function (w) { if (w.app === "project" && w.routed) closeWindow(w); });
  }

  /* ───────────── window manager ───────────── */

  // Null while the desktop is hidden (stage display:none): measuring then gives zeros.
  function desktopSize() {
    var w = S.desktop.clientWidth, hgt = S.desktop.clientHeight;
    return w && hgt ? { w: w, h: hgt } : null;
  }

  // For code that must place something even if the desktop is hidden right now.
  function sizeOrDefault() { return desktopSize() || { w: 1000, h: 600 }; }

  // Bottom edge a zoomed window may reach: just above the dock.
  function zoomBottom() {
    var size = sizeOrDefault();
    var top = S.dock ? S.dock.offsetTop : 0;
    return top > size.h / 2 ? top - 8 : size.h;
  }

  // Move a window, keeping its title bar on the desktop.
  function place(rec, x, y) {
    var size = sizeOrDefault(), w = rec.el.offsetWidth;
    rec.el.style.left = clamp(x, KEEP - w, size.w - KEEP) + "px";
    rec.el.style.top = clamp(y, 0, size.h - BAR_H) + "px";
  }

  function setSize(rec, w, hgt) {
    var size = sizeOrDefault(), el = rec.el;
    el.style.width = clamp(w, Math.min(MIN_W, size.w), Math.max(MIN_W, size.w - el.offsetLeft)) + "px";
    el.style.height = clamp(hgt, Math.min(MIN_H, size.h), Math.max(MIN_H, size.h - el.offsetTop)) + "px";
  }

  function makeTraffic(rec) {
    var box = h("div", "os-traffic");
    var close = h("button", "os-traffic-close", null, { type: "button", "aria-label": "Close window", title: "Close" });
    var min = h("button", "os-traffic-min", null, { type: "button", "aria-label": "Minimize window", title: "Minimize" });
    var zoom = h("button", "os-traffic-zoom", null, { type: "button", "aria-label": "Zoom window", title: "Zoom" });
    close.addEventListener("click", function () { closeWindow(rec); });
    min.addEventListener("click", function () { minimizeWindow(rec); });
    zoom.addEventListener("click", function () { toggleZoom(rec); });
    box.appendChild(close); box.appendChild(min); box.appendChild(zoom);
    return box;
  }

  // spec: {app, key, label, title, width, height, tools}
  function createWindow(spec) {
    var id = "os-win-" + (++S.seq), size = sizeOrDefault();
    var el = h("div", "os-window", null, {
      role: "dialog", "aria-labelledby": id + "-title", "data-app": spec.app,
      "data-window-id": id, tabindex: "-1"
    });
    var rec = {
      id: id, app: spec.app, key: spec.key, label: spec.label || spec.title, el: el, alive: true,
      opener: document.activeElement, cleanup: null, minimized: false, zoomed: false, rect: null
    };
    var bar = h("div", "os-titlebar");
    var title = h("h2", "os-window-title", spec.title, { id: id + "-title" });
    bar.appendChild(makeTraffic(rec));
    bar.appendChild(title);
    if (spec.tools) { rec.tools = h("div", "os-titlebar-tools"); bar.appendChild(rec.tools); }
    rec.titleEl = title;
    rec.body = h("div", "os-window-body");
    var grip = h("div", "os-resize");
    el.appendChild(bar); el.appendChild(rec.body); el.appendChild(grip);

    var dim = defaultSize(spec, size, startPosition(spec, size));
    el.style.width = dim.w + "px";
    el.style.height = dim.h + "px";
    S.desktop.appendChild(el);
    var pos = startPosition(spec, size, true);
    place(rec, pos.x, pos.y);
    // Keep a new window's bottom edge above the dock.
    var room = zoomBottom() - el.offsetTop - 8;
    if (el.offsetHeight > room) el.style.height = room + "px";

    bar.addEventListener("pointerdown", function (e) { startDrag(rec, bar, e); });
    grip.addEventListener("pointerdown", function (e) { startResize(rec, grip, e); });
    bar.addEventListener("dblclick", function (e) { if (!e.target.closest("button, a")) toggleZoom(rec); });
    el.addEventListener("pointerdown", function () { raise(rec); }, true);

    S.wins.push(rec);
    if (!reduced()) {
      el.classList.add("is-opening");
      var done = function () { el.classList.remove("is-opening"); };
      el.addEventListener("animationend", done, { once: true });
      setTimeout(done, 600);
    }
    raise(rec);
    updateDock();
    return rec;
  }

  // Room kept below a window for the dock, and to the right of the Finder for the desktop icons.
  function dockRoom() { return (S.dock && S.dock.offsetHeight ? S.dock.offsetHeight : 64) + 24; }
  var ICON_ROOM = 130;

  // Default size, adapted to the desktop. Finder and projects have their own proportions; other apps
  // keep their registered size, clamped to the desktop.
  function defaultSize(spec, size, pos) {
    var maxH = size.h - dockRoom(), w, hgt;
    if (spec.app === "finder") {
      w = Math.min(760, size.w * 0.72, size.w - pos.x - ICON_ROOM);
      hgt = Math.min(480, size.h * 0.78);
    } else if (spec.app === "project") {
      w = Math.min(480, size.w * 0.6);
      hgt = Math.min(620, maxH);
    } else {
      w = Math.min(spec.width || 480, size.w - 16);
      hgt = Math.min(spec.height || 400, maxH);
    }
    return { w: Math.max(Math.min(MIN_W, size.w), Math.round(w)), h: Math.max(Math.min(MIN_H, size.h), Math.round(hgt)) };
  }

  // Finder sits left-ish; everything else cascades by 28px. The cascade only advances when commit is set.
  function startPosition(spec, size, commit) {
    if (spec.app === "finder") return { x: Math.round(size.w * 0.06), y: Math.round(size.h * 0.06) };
    var n = commit ? S.cascade++ % 8 : S.cascade % 8;
    return { x: 150 + n * 28, y: 40 + n * 28 };
  }

  // Bring a window to the front and mark it active (no DOM focus change).
  function raise(rec) {
    var i = S.wins.indexOf(rec);
    if (i < 0) return;
    S.wins.splice(i, 1);
    S.wins.push(rec);
    S.wins.forEach(function (w, n) {
      w.el.style.zIndex = n + 1;
      w.el.classList.toggle("is-active", w === rec);
    });
    S.active = rec;
    S.appLabel.textContent = rec.label;
  }

  // Raise, restore if minimized, and move keyboard focus into the window.
  function focusWindow(rec) {
    if (rec.minimized) restoreWindow(rec);
    raise(rec);
    focusInside(rec);
  }

  // Focus the most useful thing in a window: the selected item, the current location, the first
  // visible control, else the window itself (project windows: the window, so reading starts at the top).
  function focusInside(rec) {
    if (S.quiet) return;
    var body = rec.body, target = body.querySelector(".is-selected");
    if (target && !target.matches("button")) target = target.querySelector(".os-row-toggle");
    if (!target) target = body.querySelector("[aria-current='page']");
    if (!target && rec.app !== "project") {
      var list = body.querySelectorAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
      for (var i = 0; i < list.length; i++) if (list[i].offsetParent && !list[i].disabled) { target = list[i]; break; }
    }
    (target || rec.el).focus({ preventScroll: true });
  }

  function topWindow() {
    for (var i = S.wins.length - 1; i >= 0; i--) if (!S.wins[i].minimized) return S.wins[i];
    return null;
  }

  function showNoActive() {
    S.active = null;
    S.appLabel.textContent = "Finder";
    S.wins.forEach(function (w) { w.el.classList.remove("is-active"); });
  }

  function closeWindow(rec) {
    if (!rec.alive) return;
    rec.alive = false;
    if (typeof rec.cleanup === "function") { try { rec.cleanup(); } catch (e) { console.error(e); } }
    if (rec.onClose) rec.onClose();
    var i = S.wins.indexOf(rec);
    if (i >= 0) S.wins.splice(i, 1);
    if (rec.el.parentNode) rec.el.parentNode.removeChild(rec.el);
    var next = topWindow();
    if (next) raise(next); else showNoActive();
    var op = rec.opener;
    if (S.quiet) { /* route change: leave focus alone */ }
    else if (op && op.isConnected && op.offsetParent && op.focus) op.focus({ preventScroll: true });
    else if (next) focusInside(next);
    updateDock();
  }

  function minimizeWindow(rec) {
    rec.minimized = true;
    rec.el.classList.add("is-minimized");
    rec.el.style.display = "none";
    rec.el.setAttribute("aria-hidden", "true");
    var next = topWindow();
    if (next) { raise(next); focusInside(next); } else showNoActive();
    updateDock();
    if (!next && !S.quiet) {
      // Nothing left to focus: put focus on this window's dock item (or the first desktop icon).
      var back = S.dock.querySelector('[data-window-id="' + rec.id + '"]') ||
        S.dock.querySelector('[data-app="' + rec.app + '"]') || S.desktop.querySelector(".os-desktop-icon");
      if (back) back.focus({ preventScroll: true });
    }
  }

  function restoreWindow(rec) {
    rec.minimized = false;
    rec.el.classList.remove("is-minimized");
    rec.el.style.display = "";
    rec.el.removeAttribute("aria-hidden");
    if (desktopSize()) fitWindow(rec);       // the desktop may have been resized while it was hidden
    updateDock();
  }

  function toggleZoom(rec) {
    var el = rec.el;
    if (rec.zoomed) {
      var r = rec.rect;
      fitRect(rec, r.x, r.y, r.w, r.h);      // the desktop may be smaller than when it was zoomed
    } else {
      rec.rect = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
      fitZoomed(rec);
    }
    rec.zoomed = !rec.zoomed;
    el.classList.toggle("is-zoomed", rec.zoomed);
    raise(rec);
  }

  function fitZoomed(rec) {
    var el = rec.el;
    el.style.left = "0px"; el.style.top = "0px";
    el.style.width = sizeOrDefault().w + "px";
    el.style.height = zoomBottom() + "px";
  }

  /* drag and resize: Pointer Events with capture, so the pointer can leave the handle */

  // CSS zoom on the screen: offsets stay in its own px, pointer deltas are viewport px. Read once per gesture.
  function screenZoom() { return parseFloat(getComputedStyle(S.screen).zoom) || 1; }

  function startDrag(rec, bar, e) {
    if (e.button !== 0 || rec.zoomed || e.target.closest("button, a")) return;
    e.preventDefault();
    var z = screenZoom(), sx = e.clientX, sy = e.clientY, ox = rec.el.offsetLeft, oy = rec.el.offsetTop;
    bar.setPointerCapture(e.pointerId);
    function move(ev) { place(rec, ox + (ev.clientX - sx) / z, oy + (ev.clientY - sy) / z); }
    function end(ev) {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", end);
      bar.removeEventListener("pointercancel", end);
      if (bar.hasPointerCapture(ev.pointerId)) bar.releasePointerCapture(ev.pointerId);
    }
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  }

  function startResize(rec, grip, e) {
    if (e.button !== 0 || rec.zoomed) return;
    e.preventDefault();
    e.stopPropagation();
    raise(rec);
    var z = screenZoom(), sx = e.clientX, sy = e.clientY, sw = rec.el.offsetWidth, sh = rec.el.offsetHeight;
    grip.setPointerCapture(e.pointerId);
    function move(ev) { setSize(rec, sw + (ev.clientX - sx) / z, sh + (ev.clientY - sy) / z); }
    function end(ev) {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      if (grip.hasPointerCapture(ev.pointerId)) grip.releasePointerCapture(ev.pointerId);
    }
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  }

  // Keep one window on the desktop (zoomed windows refill it).
  function fitWindow(rec) {
    if (rec.zoomed) { fitZoomed(rec); return; }
    fitRect(rec, rec.el.offsetLeft, rec.el.offsetTop, rec.el.offsetWidth, rec.el.offsetHeight);
  }

  // Clamp the size to the desktop, then the position to the clamped size; position first, so the
  // size cap uses the new offsets.
  function fitRect(rec, x, y, w, hgt) {
    var size = sizeOrDefault(), el = rec.el;
    w = Math.min(w, size.w);
    hgt = Math.min(hgt, size.h);
    el.style.left = clamp(x, 0, Math.max(0, size.w - w)) + "px";
    el.style.top = clamp(y, 0, Math.max(0, size.h - hgt)) + "px";
    setSize(rec, w, hgt);
  }

  // The browser window changed size: keep every window on the desktop. Does nothing while the
  // desktop is hidden, and skips minimized windows (both measure as zero); those refit on restore.
  function refitWindows() {
    if (!S.live || !docEl.classList.contains("os-on") || !desktopSize()) return;
    S.wins.forEach(function (rec) { if (!rec.minimized) fitWindow(rec); });
  }

  // The context an app or a demo gets.
  function makeCtx(rec, item) {
    return {
      data: S.data, item: item,
      win: {
        el: rec.el,
        close: function () { closeWindow(rec); },
        setTitle: function (text) { rec.titleEl.textContent = text; rec.label = text; if (S.active === rec) S.appLabel.textContent = text; }
      },
      open: openApp,
      openProject: function (folderId, slug) { openProject(folderId, slug, true); }
    };
  }

  /* ───────────── registered apps ───────────── */

  // Open (or focus) a registered app. "finder" is built in. Returns the window record.
  function openApp(name, opts) {
    if (!S.live) return null;
    if (name === "finder") return openFinder(opts && opts.folder, !!(opts && opts.push));
    var def = apps[name];
    if (!def) return null;
    var rec = findWindow(name, name);
    if (rec) { focusWindow(rec); return rec; }
    rec = createWindow({ app: name, key: name, title: def.title || name, width: def.width || 520, height: def.height || 420 });
    try {
      rec.cleanup = def.mount(rec.body, makeCtx(rec), opts);
    } catch (err) {
      console.error("[os] app failed:", name, err);
      rec.body.appendChild(h("p", "os-app-error", "This app could not start."));
    }
    focusInside(rec);
    return rec;
  }

  function findWindow(app, key) {
    for (var i = 0; i < S.wins.length; i++) if (S.wins[i].app === app && S.wins[i].key === key) return S.wins[i];
    return null;
  }

  /* ───────────── item icons ───────────── */

  function folderIcon() {
    var box = h("span", "os-item-icon");
    box.appendChild(h("span", "os-icon-folder"));
    return box;
  }

  // Folder, the item's own icon image, or a monogram tile whose hue is its index mod 8.
  function projectIcon(entry) {
    var box = h("span", "os-item-icon"), item = entry.item;
    if (item.icon && item.icon.src) {
      var img = h("img", null, null, { src: item.icon.src, alt: "", loading: "lazy" });
      if (item.icon.width) img.setAttribute("width", item.icon.width);
      if (item.icon.height) img.setAttribute("height", item.icon.height);
      box.appendChild(img);
    } else {
      var letter = (item.title.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase();
      box.appendChild(h("span", "os-icon-tile", letter, { "data-hue": entry.idx % 8 }));
    }
    return box;
  }

  /* ───────────── project windows ───────────── */

  // Open a project from the UI or an app: updates the URL, then shows the window.
  function openProject(folderId, slug, push) {
    if (!S.live || !findEntry(folderId, slug)) return null;
    if (push) pushUrl(folderId, slug);
    return openProjectWindow(folderId, slug);
  }

  function openProjectWindow(folderId, slug) {
    var entry = findEntry(folderId, slug);
    if (!entry) return null;
    var rec = findWindow("project", entry.key);
    if (rec) { rec.routed = true; focusWindow(rec); return rec; }
    rec = createWindow({ app: "project", key: entry.key, title: entry.item.title });
    rec.routed = true;
    rec.entry = entry;
    rec.route = urlFor(folderId, slug);
    rec.onClose = function () {
      // closing the project: put the URL back on its folder
      if (rec.routed && currentUrl() === rec.route) replaceUrl(folderId);
    };
    rec.body.appendChild(buildProject(entry, rec));
    focusInside(rec);
    return rec;
  }

  function metaLine(text) { return h("p", "os-project-meta", Array.isArray(text) ? text.join(", ") : text); }

  function figureFor(image) {
    var fig = h("figure", "os-project-shot");
    var img = h("img", null, null, { src: image.src, alt: image.alt || "", loading: "lazy" });
    if (image.width) img.setAttribute("width", image.width);
    if (image.height) img.setAttribute("height", image.height);
    fig.appendChild(img);
    return fig;
  }

  function buildProject(entry, rec) {
    var item = entry.item, root = h("div", "os-project");
    var detail = item.url && S.data.details && S.data.details[item.url];
    var detailHtml = detail && detail.html ? detail.html : "";
    var head = h("header", "os-project-head");
    head.appendChild(projectIcon(entry));
    var info = h("div");
    if (item.eyebrow) info.appendChild(metaLine(item.eyebrow));
    info.appendChild(h("h3", "os-project-title", item.title));
    var meta = h("p", "os-project-meta");
    if (item.status) {
      var pill = h("span", "os-pill", item.status);
      if (item.status_color) pill.setAttribute("data-tone", item.status_color);
      meta.appendChild(pill);
    }
    var date = item.date || (detail && detail.date);
    if (date) meta.appendChild(h("span", "os-project-date", date));
    if (meta.firstChild) info.appendChild(meta);
    if (item.stack && item.stack.length) info.appendChild(metaLine(item.stack));
    if (item.tags && item.tags.length) {
      var tags = h("ul", "os-tags");
      item.tags.forEach(function (t) { tags.appendChild(h("li", null, t)); });
      info.appendChild(tags);
    }
    head.appendChild(info);
    root.appendChild(head);
    if (item.text && !detailHtml) root.appendChild(h("p", "os-project-text", item.text));
    if (detailHtml) {
      var box = h("div", "os-project-detail");
      box.innerHTML = detailHtml;              // site-owned html rendered from _details, not user data
      root.appendChild(box);
    }
    var image = item.image && item.image.src ? item.image : detail && detail.image && detail.image.src ? detail.image : null;
    if (image) root.appendChild(figureFor(image));
    if (item.demo && demos[item.demo]) mountDemo(root, item, rec);
    var links = projectLinks(item);
    if (links) root.appendChild(links);
    return root;
  }

  function mountDemo(root, item, rec) {
    var box = h("div", "os-project-demo");
    root.appendChild(box);
    try {
      var cleanup = demos[item.demo].mount(box, makeCtx(rec, item));
      if (typeof cleanup === "function") rec.cleanup = cleanup;
    } catch (err) {
      console.error("[os] demo failed:", item.demo, err);
    }
  }

  // Source stays a button; the full page becomes a small secondary link (an outside address stays a button).
  function projectLinks(item) {
    var hasSource = item.source && item.source.url;
    if (!item.url && !hasSource) return null;
    var box = h("div", "os-project-links");
    var internal = item.url && !/^https?:/i.test(item.url);
    if (item.url && !internal) box.appendChild(linkButton("Read more \u2197", item.url));
    if (hasSource) box.appendChild(linkButton((item.source.text || "Source") + " \u2197", item.source.url, true));
    if (internal) {
      var wrap = h("div");
      wrap.appendChild(h("a", "os-project-pagelink", "Open as a page \u2197", { href: item.url }));
      var out = h("div");
      out.appendChild(box);
      out.appendChild(wrap);
      return box.firstChild ? out : wrap;
    }
    return box;
  }

  function linkButton(text, url, newTab) {
    var a = h("a", "os-button", text, { href: url });
    if (newTab || /^https?:/i.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  /* ───────────── Finder ───────────── */

  // Open the Finder (single instance) at a folder; push is true when the URL should change.
  function openFinder(folderId, push) {
    var id = S.byId[folderId] || folderId === S.root.id ? folderId : S.root.id;
    var f = S.finder;
    if (f && f.rec.alive) {
      if (folderId && id !== f.loc) finderGo(id, push);
      else if (push) pushUrl(id);
      focusWindow(f.rec);
      return f.rec;
    }
    var rec = createWindow({ app: "finder", key: "finder", label: "Finder", title: S.root.name, tools: true });
    f = S.finder = { rec: rec, loc: id, history: [id], idx: 0, view: "icons", selected: null, rows: [] };
    rec.onClose = function () { S.finder = null; };
    buildFinderTools(f);
    rec.el.addEventListener("keydown", finderKey);
    renderFinder();
    if (push) pushUrl(id);
    focusInside(rec);
    return rec;
  }

  function locName(id) { return id === S.root.id ? S.root.name : S.byId[id].name; }

  // Go to a folder, adding it to the Finder's own history (and the URL when push is set).
  function finderGo(id, push) {
    var f = S.finder;
    if (!f || (id !== S.root.id && !S.byId[id])) return;
    if (id !== f.loc) {
      f.history = f.history.slice(0, f.idx + 1);
      f.history.push(id);
      f.idx = f.history.length - 1;
      f.loc = id;
      f.selected = null;
      f.navAt = Date.now();
      renderFinder();
    }
    if (push) pushUrl(id);
  }

  // Back (-1) or forward (+1) through the Finder's history.
  function finderStep(d) {
    var f = S.finder, to = f.idx + d;
    if (to < 0 || to >= f.history.length) return;
    f.idx = to;
    f.loc = f.history[to];
    f.selected = null;
    f.navAt = Date.now();
    pushUrl(f.loc);
    renderFinder();
  }

  function buildFinderTools(f) {
    var tools = f.rec.tools;
    f.back = h("button", "os-nav-back", null, { type: "button", "aria-label": "Back" });
    f.fwd = h("button", "os-nav-fwd", null, { type: "button", "aria-label": "Forward" });
    f.path = h("div", "os-path", null, { role: "navigation", "aria-label": "Path" });
    var toggle = h("div", "os-view-toggle", null, { role: "group", "aria-label": "View" });
    f.viewBtns = {};
    [["icons", "Icon view", ICON_GRID], ["list", "List view", ICON_LIST]].forEach(function (v) {
      var b = h("button", null, null, { type: "button", "data-view": v[0], "aria-label": v[1], title: v[1] });
      b.innerHTML = v[2];
      b.addEventListener("click", function () { f.view = v[0]; renderFinder(); });
      f.viewBtns[v[0]] = b;
      toggle.appendChild(b);
    });
    f.back.addEventListener("click", function () { finderStep(-1); });
    f.fwd.addEventListener("click", function () { finderStep(1); });
    tools.appendChild(f.back); tools.appendChild(f.fwd); tools.appendChild(f.path); tools.appendChild(toggle);
  }

  // Back and forward buttons, path, view toggle and window title for the current folder.
  function updateFinderTools() {
    var f = S.finder;
    f.back.disabled = f.idx === 0;
    f.fwd.disabled = f.idx >= f.history.length - 1;
    clear(f.path);
    var trail = f.loc === S.root.id ? [S.root.id] : [S.root.id, f.loc];
    trail.forEach(function (id, i) {
      var b = h("button", "os-path-part", locName(id), { type: "button", "data-folder": id });
      if (i === trail.length - 1) b.setAttribute("aria-current", "page");
      b.addEventListener("click", function () { finderGo(id, true); });
      f.path.appendChild(b);
    });
    Object.keys(f.viewBtns).forEach(function (v) { f.viewBtns[v].setAttribute("aria-pressed", String(f.view === v)); });
    f.rec.titleEl.textContent = locName(f.loc);
  }

  // The things shown in the current folder, as one shape for both views.
  function currentRows() {
    var f = S.finder;
    if (f.loc === S.root.id) {
      return S.folders.map(function (folder) {
        return {
          key: "folder:" + folder.id, kind: "folder", name: folder.name,
          meta: plural(folder.items.length, "item"),
          detail: folder.note || plural(folder.items.length, "item") + " in this folder.",
          icon: folderIcon,
          open: function () { finderGo(folder.id, true); }
        };
      });
    }
    return S.byId[f.loc].items.map(function (entry) {
      return {
        key: entry.key, kind: "project", name: entry.item.title,
        meta: entry.item.status || entry.item.date || "",
        detail: entry.item.text || "",
        icon: function () { return projectIcon(entry); },
        open: function () { openProject(entry.folderId, entry.slug, true); }
      };
    });
  }

  function renderFinder() {
    var f = S.finder, body = f.rec.body;
    // The control that has focus is about to be replaced; remember where focus was.
    var was = document.activeElement, hadFocus = f.rec.el.contains(was);
    var from = !hadFocus ? "" : was.closest(".os-sidebar") ? "sidebar" : was.closest(".os-path") ? "path" :
      was.closest(".os-finder-main") ? "main" : "tools";
    clear(body);
    f.rows = currentRows();
    var root = h("div", "os-finder");
    root.appendChild(buildSidebar(f));
    var main = h("div", "os-finder-main");
    var note = f.loc === S.root.id ? S.root.note : S.byId[f.loc].note;
    if (note) main.appendChild(h("p", "os-finder-note", note));
    main.appendChild(f.view === "list" ? buildList(f) : buildGrid(f));
    main.addEventListener("click", finderClick);
    main.addEventListener("dblclick", finderDblClick);
    root.appendChild(main);
    root.appendChild(buildStatus(f));
    body.appendChild(root);
    updateFinderTools();
    if (hadFocus) restoreFinderFocus(f, was, from);
  }

  // Put focus back after a re-render: the same control if it survived, else its replacement.
  function restoreFinderFocus(f, was, from) {
    var body = f.rec.body, target = null;
    if (was.isConnected && !was.disabled) target = was;
    else if (from === "sidebar") target = body.querySelector(".os-sidebar-item[aria-current='page']");
    else if (from === "path") target = f.path.querySelector("[aria-current='page']");
    else if (from === "tools") target = !f.fwd.disabled ? f.fwd : !f.back.disabled ? f.back : null;
    if (!target) target = body.querySelector(".os-item.is-selected, .os-row.is-selected .os-row-toggle") ||
      body.querySelector(".os-item, .os-row-toggle");
    (target || f.rec.el).focus({ preventScroll: true });
  }

  function buildSidebar(f) {
    var nav = h("nav", "os-sidebar", null, { "aria-label": "Locations" });
    nav.appendChild(h("p", "os-sidebar-heading", "Locations"));
    [S.root].concat(S.folders).forEach(function (loc) {
      var b = h("button", "os-sidebar-item", null, { type: "button", "data-folder": loc.id });
      b.appendChild(h("span", "os-icon-folder-sm"));
      b.appendChild(document.createTextNode(loc.name));
      if (loc.id === f.loc) b.setAttribute("aria-current", "page");
      b.addEventListener("click", function () { finderGo(loc.id, true); });
      nav.appendChild(b);
    });
    return nav;
  }

  function buildGrid(f) {
    var grid = h("div", "os-grid");
    f.rows.forEach(function (r) {
      var b = h("button", "os-item" + (r.key === f.selected ? " is-selected" : ""), null,
        { type: "button", "data-kind": r.kind, "data-key": r.key });
      if (r.key === f.selected) b.setAttribute("aria-current", "true");
      b.appendChild(r.icon());
      b.appendChild(h("span", "os-item-name", r.name));
      b.appendChild(h("span", "os-item-meta", r.meta));
      grid.appendChild(b);
    });
    return grid;
  }

  function buildList(f) {
    var list = h("ul", "os-list");
    f.rows.forEach(function (r) {
      var li = h("li", "os-row" + (r.key === f.selected ? " is-selected" : ""), null, { "data-key": r.key, "data-kind": r.kind });
      if (r.key === f.selected) li.setAttribute("aria-current", "true");
      var toggle = h("button", "os-row-toggle", null, { type: "button", "aria-expanded": "false" });
      toggle.appendChild(h("span", "os-row-caret"));
      toggle.appendChild(r.icon());
      toggle.appendChild(h("span", "os-row-name", r.name));
      toggle.appendChild(h("span", "os-row-meta", r.meta));
      var detail = h("div", "os-row-detail");
      detail.hidden = true;
      detail.appendChild(h("p", null, r.detail));
      detail.appendChild(h("button", "os-row-open", "Open", { type: "button" }));
      li.appendChild(toggle);
      li.appendChild(detail);
      list.appendChild(li);
    });
    return list;
  }

  function buildStatus(f) {
    var bar = h("div", "os-statusbar");
    bar.appendChild(h("span", "os-statusbar-count", plural(f.rows.length, "item")));
    return bar;
  }

  function rowFor(key) {
    var rows = S.finder.rows;
    for (var i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i];
    return null;
  }

  function selectKey(key, focus) {
    var f = S.finder;
    f.selected = key;
    var main = f.rec.body.querySelector(".os-finder-main");
    Array.prototype.forEach.call(main.querySelectorAll("[data-key]"), function (node) {
      var on = node.getAttribute("data-key") === key;
      node.classList.toggle("is-selected", on);
      if (on) node.setAttribute("aria-current", "true"); else node.removeAttribute("aria-current");
      if (on && focus) (node.matches("button") ? node : node.querySelector(".os-row-toggle")).focus();
    });
  }

  function setRowOpen(li, open) {
    li.classList.toggle("is-open", open);
    li.querySelector(".os-row-toggle").setAttribute("aria-expanded", String(open));
    li.querySelector(".os-row-detail").hidden = !open;
  }

  // Icon view: one click opens. List view: a click toggles the row; double-click or "Open" opens.
  function finderClick(e) {
    var node = e.target.closest("[data-key]");
    if (!node) return;
    var key = node.getAttribute("data-key");
    selectKey(key, false);
    if (node.classList.contains("os-item")) {
      // A double-click must not open whatever lands under the pointer after the first click navigates.
      if (e.detail > 1 || Date.now() - (S.finder.navAt || 0) < 400) return;
      rowFor(key).open();
      return;
    }
    if (e.target.closest(".os-row-open")) { rowFor(key).open(); return; }
    if (e.target.closest(".os-row-toggle")) setRowOpen(node, !node.classList.contains("is-open"));
  }

  function finderDblClick(e) {
    var node = e.target.closest("[data-key]");
    if (!node || !node.classList.contains("os-row") || e.target.closest(".os-row-open")) return;
    var row = rowFor(node.getAttribute("data-key"));
    if (row) row.open();
  }

  // Keyboard inside the Finder window.
  function finderKey(e) {
    var f = S.finder, inMain = !!e.target.closest(".os-finder-main");
    var mod = e.metaKey || e.ctrlKey;
    if (e.key === "Backspace" || (mod && e.key === "[")) { e.preventDefault(); finderStep(-1); return; }
    if (mod && e.key === "]") { e.preventDefault(); finderStep(1); return; }
    if (!inMain) return;
    // The item with keyboard focus counts, not an older mouse selection.
    var node = e.target.closest("[data-key]");
    if (e.key === "Enter" && !e.target.closest(".os-row-open")) {
      var key = node ? node.getAttribute("data-key") : f.selected;
      if (key && rowFor(key)) {
        e.preventDefault();
        selectKey(key, false);
        rowFor(key).open();
      }
    } else if (/^Arrow/.test(e.key)) {
      e.preventDefault();
      if (node && node.getAttribute("data-key") !== f.selected) selectKey(node.getAttribute("data-key"), false);
      moveSelection(e.key);
    }
  }

  function moveSelection(key) {
    var f = S.finder, rows = f.rows, i = -1;
    rows.forEach(function (r, n) { if (r.key === f.selected) i = n; });
    if (i < 0) { if (rows.length) selectKey(rows[0].key, true); return; }
    var next = i;
    if (f.view === "icons") {
      var cols = gridColumns();
      if (key === "ArrowLeft") next = i - 1;
      else if (key === "ArrowRight") next = i + 1;
      else if (key === "ArrowUp") next = i - cols;
      else if (key === "ArrowDown") next = i + cols;
    } else {
      var li = f.rec.body.querySelector('.os-row[data-key="' + cssEscape(f.selected) + '"]');
      if (key === "ArrowUp") next = i - 1;
      else if (key === "ArrowDown") next = i + 1;
      else if (li) setRowOpen(li, key === "ArrowRight");
    }
    if (next !== i && next >= 0 && next < rows.length) selectKey(rows[next].key, true);
  }

  // How many items share the first row of the icon grid.
  function gridColumns() {
    var items = S.finder.rec.body.querySelectorAll(".os-item");
    if (!items.length) return 1;
    var top = items[0].offsetTop, n = 0;
    while (n < items.length && items[n].offsetTop === top) n++;
    return Math.max(1, n);
  }

  function cssEscape(s) { return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, "\\$&"); }

  /* ───────────── menu bar, desktop, dock ───────────── */

  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function clockText(d) {
    var hr = d.getHours() % 12 || 12, min = d.getMinutes();
    return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + "  " +
      hr + ":" + (min < 10 ? "0" : "") + min + " " + (d.getHours() < 12 ? "AM" : "PM");
  }

  // Update now, then again at the start of every minute.
  function tickClock() {
    var now = new Date();
    S.clock.textContent = clockText(now);
    S.clockTimer = setTimeout(tickClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
  }

  function menuButton(label, onClick) {
    var b = h("button", "os-menubar-item", label, { type: "button" });
    b.addEventListener("click", onClick);
    return b;
  }

  function buildMenubar() {
    var bar = h("div", "os-menubar");
    var left = h("div", "os-menubar-left");
    S.appLabel = h("span", "os-menubar-app", "Finder");
    left.appendChild(h("span", "os-menubar-brand", "Rohan Patel"));
    left.appendChild(S.appLabel);
    left.appendChild(menuButton("Projects", function () { openFinder(S.root.id, true); }));
    S.menuLeft = left;
    addContactMenu();
    var right = h("div", "os-menubar-right");
    S.clock = h("span", "os-menubar-clock");
    right.appendChild(S.clock);
    bar.appendChild(left); bar.appendChild(right);
    return bar;
  }

  // The Contact menu item needs the contact app; add it once, whenever that app is known.
  function addContactMenu() {
    if (!S.menuLeft || S.contactItem || !apps.contact) return;
    S.contactItem = menuButton("Contact", function () { openApp("contact"); });
    S.menuLeft.appendChild(S.contactItem);
  }

  // The three folders on the desktop: a click or Enter opens the Finder there.
  function buildDesktopIcons() {
    var box = h("div", "os-desktop-icons");
    S.folders.forEach(function (folder) {
      var b = h("button", "os-desktop-icon", null, { type: "button", "data-folder": folder.id });
      b.appendChild(h("span", "os-icon-folder"));
      b.appendChild(h("span", "os-desktop-icon-label", folder.name));
      b.addEventListener("click", function () { selectDesktopIcon(b); openFinder(folder.id, true); });
      b.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); openFinder(folder.id, true); }
      });
      box.appendChild(b);
    });
    return box;
  }

  function selectDesktopIcon(btn) {
    Array.prototype.forEach.call(S.desktop.querySelectorAll(".os-desktop-icon"), function (n) {
      n.classList.toggle("is-selected", n === btn);
    });
  }

  function dockItem(tag, name, label, svg) {
    var item = h(tag, "os-dock-item", null, { "data-app": name, "aria-label": label });
    var icon = h("span", "os-dock-icon");
    icon.innerHTML = svg;                      // trusted icon string from code, not data
    item.appendChild(icon);
    item.appendChild(h("span", "os-dock-label", label));
    item.appendChild(h("span", "os-dock-dot"));
    if (tag === "button") item.type = "button";
    return item;
  }

  // Finder, then registered apps marked dock:true, then GitHub.
  function buildDock() {
    if (!S.dock) return;
    clear(S.dock);
    var finder = dockItem("button", "finder", "Finder", ICON_FINDER);
    finder.addEventListener("click", function () { openApp("finder"); });
    S.dock.appendChild(finder);
    appOrder.forEach(function (name) {
      var def = apps[name];
      if (!def.dock) return;
      var b = dockItem("button", name, def.title || name, def.icon || ICON_FINDER);
      b.addEventListener("click", function () { openApp(name); });
      S.dock.appendChild(b);
    });
    if (S.data.github) {
      var a = dockItem("a", "github", "GitHub", ICON_GITHUB);
      a.href = S.data.github; a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("aria-label", "GitHub (opens in a new tab)");
      S.dock.appendChild(a);
    }
    updateDock();
  }

  // Minimized windows with no dock button of their own (projects) get a temporary dock item after
  // a divider; clicking it restores the window. It goes away on restore or close.
  function syncWindowItems() {
    var want = S.wins.filter(function (w) {
      return w.minimized && w.app !== "finder" && !(apps[w.app] && apps[w.app].dock);
    });
    Array.prototype.forEach.call(S.dock.querySelectorAll(".os-dock-item--window"), function (item) {
      var id = item.getAttribute("data-window-id");
      if (!want.some(function (w) { return w.id === id; })) S.dock.removeChild(item);
    });
    var divider = S.dock.querySelector(".os-dock-divider");
    if (!want.length) { if (divider) S.dock.removeChild(divider); return; }
    if (!divider) S.dock.appendChild(h("span", "os-dock-divider", null, { "aria-hidden": "true" }));
    want.forEach(function (rec) {
      if (S.dock.querySelector('.os-dock-item--window[data-window-id="' + rec.id + '"]')) return;
      var item = dockItem("button", "", rec.label, ICON_WINDOW);
      item.removeAttribute("data-app");
      item.className = "os-dock-item os-dock-item--window";
      item.setAttribute("data-window-id", rec.id);
      item.setAttribute("aria-label", rec.label + " (minimized)");
      if (rec.entry) {                         // the project's own icon, or its monogram tile
        var slot = item.querySelector(".os-dock-icon");
        clear(slot);
        slot.appendChild(projectIcon(rec.entry));
      }
      item.addEventListener("click", function () { focusWindow(rec); });
      S.dock.appendChild(item);
    });
  }

  function updateDock() {
    if (!S.dock) return;
    syncWindowItems();
    Array.prototype.forEach.call(S.dock.querySelectorAll(".os-dock-item:not(.os-dock-item--window)"), function (item) {
      var name = item.getAttribute("data-app");
      var running = S.wins.some(function (w) { return w.app === name; });
      item.classList.toggle("is-running", running);
    });
  }

  /* ───────────── global events ───────────── */

  // Esc closes the active window, except the Finder. Works from inside inputs too, but only for
  // focus inside the desktop screen and while the OS is showing. A component that handles Esc itself
  // and stops it (the Photos viewer) never reaches here.
  function onKeyDown(e) {
    if (!S.live || !docEl.classList.contains("os-on") || e.key !== "Escape" || e.defaultPrevented) return;
    var a = S.active;
    if (a && a.app !== "finder" && S.screen.contains(e.target)) { e.preventDefault(); closeWindow(a); return; }
    if (docEl.classList.contains("os-expanded")) { e.preventDefault(); setExpanded(false); }
  }

  // Full view: the monitor fills the browser window (styles do the layout; this owns the state).
  function setExpanded(on) {
    if (on === docEl.classList.contains("os-expanded")) return;
    if (on && !docEl.classList.contains("os-on")) return;
    docEl.classList.toggle("os-expanded", on);
    S.expandBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(on)); });
    requestAnimationFrame(refitWindows);     // fallback where ResizeObserver is missing
    setInertOutside(on);
    if (on) {
      var target = S.active || (S.finder && S.finder.rec.alive ? S.finder.rec : null);
      if (target) focusWindow(target);
      else {
        var icon = S.desktop.querySelector(".os-desktop-icon");
        if (icon) icon.focus({ preventScroll: true });
      }
      if (!S.noticeSeen) showNotice();
    } else {
      hideNotice();
      if (S.expandBtns[0]) S.expandBtns[0].focus({ preventScroll: true });
    }
  }

  // Full view covers the page, so everything outside the stage must not take focus. Walk from the
  // stage up to body and mark each sibling along the way.
  function setInertOutside(on) {
    var stage = S.screen && S.screen.closest("#os"), node = stage;
    while (node && node !== document.body) {
      var parent = node.parentNode;
      if (!parent) break;
      Array.prototype.forEach.call(parent.children, function (sib) {
        if (sib !== node) sib.inert = on;
      });
      node = parent;
    }
  }

  // A notification, top right like the Mac's, telling how to leave full view. It stays until the
  // visitor dismisses it (then it does not come back this visit) and never takes focus.
  function showNotice() {
    hideNotice();
    var n = h("div", "os-notice", null, { role: "group", "aria-label": "Notification" });
    var icon = h("span", "os-notice-icon", null, { "aria-hidden": "true" });
    icon.innerHTML = ICON_FINDER;
    var text = h("div", "os-notice-text");
    text.appendChild(h("p", "os-notice-title", "Full view"));
    text.appendChild(h("p", "os-notice-body", "Esc closes the front window, then exits full view."));
    var actions = h("div", "os-notice-actions");
    var exit = h("button", "os-notice-btn", "Exit", { type: "button" });
    var ok = h("button", "os-notice-btn", "Dismiss", { type: "button" });
    exit.addEventListener("click", function () { setExpanded(false); });
    ok.addEventListener("click", function () {
      S.noticeSeen = true;
      var t = S.active || (S.finder && S.finder.rec.alive ? S.finder.rec : null);
      if (t) focusWindow(t);
      else {
        var icon = S.desktop.querySelector(".os-desktop-icon");
        if (icon) icon.focus({ preventScroll: true });
      }
      hideNotice();
    });
    actions.appendChild(exit); actions.appendChild(ok);
    n.appendChild(icon); n.appendChild(text); n.appendChild(actions);
    S.screen.appendChild(n);
    S.notice = n;
    clearTimeout(S.srTimer);
    S.srTimer = setTimeout(function () {
      if (S.sr) S.sr.textContent = "Full view. Esc closes the front window, then exits full view.";
    }, 100);
  }

  function hideNotice() {
    clearTimeout(S.srTimer);
    if (S.sr) S.sr.textContent = "";
    if (S.notice && S.notice.parentNode) S.notice.parentNode.removeChild(S.notice);
    S.notice = null;
  }

  // Focus arriving in a window (Tab, or focus returned after a close) makes it the active one.
  function onFocusIn(e) {
    var el = e.target.closest && e.target.closest(".os-window");
    if (!el) return;
    for (var i = 0; i < S.wins.length; i++) if (S.wins[i].el === el && S.active !== S.wins[i]) raise(S.wins[i]);
  }

  // Clicking the bare desktop clears the desktop icon selection.
  function onDesktopDown(e) {
    if (!e.target.closest(".os-desktop-icon, .os-window, .os-dock")) selectDesktopIcon(null);
  }

  /* ───────────── boot ───────────── */

  function boot() {
    var screen = document.querySelector("[data-os-screen]");
    var dataEl = document.getElementById("os-data");
    if (!docEl.classList.contains("os-on") || !screen || !dataEl) return;
    S.data = JSON.parse(dataEl.textContent);
    S.screen = screen;
    indexData();
    clear(screen);
    screen.appendChild(buildMenubar());
    S.desktop = h("div", "os-desktop");
    S.desktop.appendChild(buildDesktopIcons());
    S.dock = h("div", "os-dock");
    S.desktop.appendChild(S.dock);
    screen.appendChild(S.desktop);
    S.sr = h("div", "os-sr-status", null, { role: "status" });
    screen.appendChild(S.sr);
    buildDock();
    tickClock();
    S.desktop.addEventListener("pointerdown", onDesktopDown);
    S.desktop.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("resize", refitWindows);
    if (window.ResizeObserver) { S.resizeObs = new ResizeObserver(refitWindows); S.resizeObs.observe(S.desktop); }
    S.expandBtns = Array.prototype.slice.call(document.querySelectorAll("[data-os-expand]"));
    S.expandBtns.forEach(function (b) { b.addEventListener("click", function () { setExpanded(!docEl.classList.contains("os-expanded")); }); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-os-expand-exit]"), function (b) {
      b.addEventListener("click", function () { setExpanded(false); });
    });
    S.live = true;
    var route = parseRoute();
    canonicalise(route);
    quietly(function () { applyRoute(route); });   // page load must not pull focus into the desktop
    docEl.classList.add("os-live");
  }

  // Boot once; on any failure undo OS mode so the plain list shows.
  function tryBoot() {
    if (S.live || S.failed) return;
    try {
      boot();
    } catch (err) {
      S.failed = true;
      S.live = false;
      clearTimeout(S.clockTimer);
      if (S.screen) clear(S.screen);
      docEl.classList.remove("os-on", "os-live", "os-expanded");
      setInertOutside(false);
      console.error("[os] could not start, showing the plain list:", err);
    }
  }

  // Follow the media query: OS mode on and off with the window, booting the first time it is on.
  function watchMedia() {
    if (!window.matchMedia) return;
    var mq = matchMedia(MEDIA);
    function change() {
      if (S.failed) return;
      docEl.classList.toggle("os-on", mq.matches);
      if (!mq.matches) { setExpanded(false); docEl.classList.remove("os-expanded"); setInertOutside(false); return; }
      if (S.live) refitWindows(); else tryBoot();
    }
    if (mq.addEventListener) mq.addEventListener("change", change); else mq.addListener(change);
  }

  watchMedia();
  // Deferred scripts run while readyState is "interactive", before os-apps.js has registered its apps,
  // so wait for DOMContentLoaded (which fires after every deferred script has run).
  if (document.readyState === "complete") tryBoot();
  else document.addEventListener("DOMContentLoaded", tryBoot);
})();
