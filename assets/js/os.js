/* Mini OS engine: the Projects page (projects.html, styles/os.css, assets/js/os-apps.js).

   A small desktop that lives inside .os-screen: menu bar, desktop icons, a dock, draggable
   windows, a Finder over the folders in #os-data, and project windows. Other scripts add apps
   (Contact, Terminal, Photos) and project demos through window.OS (below).

   window.OS is created at parse time so other scripts can register before the page is ready.
   The full contract (shapes, routes, ownership) is .claude/plans/rohanos-build.md. In short:
     OS.register(name, {title, icon, dock, order, width, height, flush, keywords, search, mount(body, ctx, opts)})
                                         an app window; opts.path is the part of the route after "#name/"
     OS.registerDemo(name, def)          def.kind: "inline" (inside a project window, mount(el, ctx)),
                                         "app" (own window, mount(el, ctx)), "script" (Terminal, run(io, args)),
                                         "web" (Browser page, page: {...}). Lazy demos are listed in
                                         _data/os_demos.yml and loaded on first open (OS.loadDemo).
     OS.registerScript(name, def)        = registerDemo with kind "script"
     OS.registerPage(id, page)           a page the Browser can show
     OS.registerSpotlight({open, close, toggle, isOpen})   the Spotlight overlay (menu bar button, Cmd/Ctrl+Space)
     OS.registerLocation(id, def)        a nested, lazily loaded Finder location (sidebar, desktop icon, #id/<path>);
                                         def: {name, ready(), load(cb), isFile(path), view(path), viewer, index(), phone}
     OS.open(name, opts) / OS.openTarget(target)            open or focus things; targets are {kind, ...}
     OS.parse(hash) / OS.hashFor(target)                    the route grammar, shared with the phone view
     OS.index() / OS.search(query)                          everything searchable (Spotlight, Terminal)
     OS.data() / OS.folders() / OS.docs() / OS.demoList() / OS.pages() / OS.page(id, cb) / OS.util
   mount and run may return a cleanup function, called when the window closes or the script stops.

   The engine only boots when <html> has class "os-on" (set by projects.html for a big window and
   a mouse). Then it adds "os-live". If boot fails, "os-on" is removed so the plain list shows.
   The read-only API (data, index, parse, loadDemo) also works without booting, for the phone view.
   All text from the data goes in with textContent, never innerHTML. Routes: see parseHash(). */

(function () {
  "use strict";

  var docEl = document.documentElement;
  var MEDIA = "(min-width: 1024px) and (min-height: 700px) and (pointer: fine)";
  var MIN_W = 320, MIN_H = 220;      // smallest a window can be resized to
  var EDGES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];   // resize handles: four sides, four corners

  var apps = {};                     // registered apps by name
  var appOrder = [];                 // registration order (dock order, after def.order)
  var demos = {};                    // registered demos by name
  var pages = {}, pageOrder = [];    // Browser pages by id, in registration order
  var demoAliases = {};                    // old demo id -> new one
  var manifest = {}, manifestOrder = [];   // lazy demos from _data/os_demos.yml (#os-data "demos")
  var loading = {};                  // demo name -> callbacks waiting for its script
  var spotlight = null;              // the registered Spotlight overlay
  var locations = {}, locOrder = [];   // nested Finder locations by id (OS.registerLocation)

  var S = {                          // everything the running desktop knows
    live: false, failed: false,
    data: null, root: null, folders: [], byId: {}, aliases: {},
    screen: null, desktop: null, dock: null, appLabel: null, clock: null, clockTimer: 0,
    wins: [], seq: 0, cascade: 0, active: null, finder: null,
    menuLeft: null, contactItem: null, spotBtn: null,
    quiet: false,                    // true while a route is applied without moving keyboard focus
    lastHash: "",                    // the hash the desktop last showed (back closes its window)
    navN: 0,                         // position of the current history entry (history.state.osn)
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

  // Data fields written as HTML ("Investment &amp; AI") -> plain text. A <template> is inert:
  // nothing in it runs or loads.
  function plain(html) {
    var t = document.createElement("template");
    t.innerHTML = String(html == null ? "" : html);
    return t.content.textContent.replace(/\s+/g, " ").trim();
  }

  // Call fn, logging instead of throwing: one broken app must not break the desktop.
  function safe(fn, a, b) {
    try { return fn(a, b); } catch (err) { console.error("[os]", err); return null; }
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

  var ICON_SEARCH =
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
    '<circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M10.3 10.3l3.9 3.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  /* ───────────── public API ───────────── */

  var OS = {
    register: function (name, def) {
      if (!name || !def) return;
      if (!apps[name]) appOrder.push(name);
      apps[name] = def;
      if (S.live) {                    // registered after boot: catch up the dock, menu bar and route
        buildDock();
        addContactMenu();
        var t = docEl.classList.contains("os-on") ? parseHash(location.hash) : null;
        if (t && t.kind === "app" && t.name === name) quietly(function () { openApp(name, { path: t.path, push: false }); });
      }
    },
    // def.kind defaults to the manifest's kind, else "inline" (mounted inside a project window).
    registerDemo: function (name, def) {
      if (!name || !def) return;
      if (!def.kind) def.kind = manifest[name] ? manifest[name].kind : "inline";
      demos[name] = def;
      if (def.kind === "web" && def.page) {
        var m = manifest[name] || {};
        OS.registerPage(def.page.id || m.page || name, Object.assign({ demo: name, project: def.project || m.project }, def.page));
      }
      var wait = loading[name];
      if (wait) { delete loading[name]; wait.forEach(function (cb) { safe(cb, def); }); }
    },
    registerScript: function (name, def) { if (def) { def.kind = "script"; OS.registerDemo(name, def); } },
    registerPage: function (id, page) {
      if (!id || !page) return;
      if (!pages[id]) pageOrder.push(id);
      page.id = id;
      pages[id] = page;
    },
    registerSpotlight: function (def) {
      if (!def || typeof def.open !== "function") return;
      spotlight = def;
      if (S.spotBtn) S.spotBtn.hidden = false;
    },
    // A nested Finder location with its own tree (the Second brain): sidebar entry, desktop icon,
    // routes #<id>/<path segments>. def.view(path) gives the Finder {rows, header, empty, status} or
    // null while loading; def.isFile(path) sends a route to def.viewer (an app with location: id).
    registerLocation: function (id, def) {
      if (!id || !def || locations[id]) return;
      def.id = id;
      locations[id] = def;
      locOrder.push(id);
    },
    location: function (id) { return locations[id] || null; },
    locations: function () { return locOrder.map(function (id) { return locations[id]; }); },
    open: function (name, opts) { return openApp(name, opts); },
    openTarget: function (target, opts) { return openTarget(target, opts); },
    openDemo: function (name, opts) { return openTarget({ kind: "demo", name: name }, opts); },
    openProject: function (folderId, slug) { return openProject(folderId, slug, true); },
    openDoc: function (slug) { return openTarget({ kind: "doc", slug: slug }); },
    run: function (name) { return openTarget({ kind: "script", name: name }); },
    loadDemo: loadDemo,
    getDemo: function (name) { return demos[name] || null; },   // a registered def (inline demos too)
    demo: demoInfo,
    demoList: demoList,
    page: resolvePage,
    pages: listPages,
    index: buildIndex,
    search: search,
    parse: parseHash,
    hashFor: hashFor,
    data: ensureData,
    folders: function () { ensureData(); return S.folders; },
    docs: function () { ensureData(); var f = S.byId[docFolderId()]; return f ? f.items : []; },
    screen: function () { return S.screen; },
    isLive: function () { return S.live && docEl.classList.contains("os-on"); },
    projectActions: function (entry) { return projectActions(entry); },
    media: MEDIA,
    util: { h: h, clear: clear, slugify: slugify, plain: plain, reduced: reduced,
      iconOf: iconOf, monogram: monogram, tileHue: tileHue, galleryRatio: galleryRatio,
      buildVideo: buildVideo, pauseVideos: pauseVideos }
  };
  window.OS = OS;

  /* ───────────── data ───────────── */

  // Parse #os-data once (desktop boot, or the phone view through the read-only API).
  function ensureData() {
    if (S.data) return S.data;
    var el = document.getElementById("os-data");
    if (!el) return null;
    S.data = JSON.parse(el.textContent);
    indexData();
    return S.data;
  }

  // Index the folders and their items: slug, position (for the monogram colour), lookup key.
  // An item may set its own slug; otherwise it comes from the title (keep titles stable: routes use them).
  function indexData() {
    var d = S.data;
    S.root = { id: d.root.id || "coding", name: d.root.name, note: d.root.note || "" };
    S.folders = (d.folders || []).map(function (f) {
      var used = {};
      var folder = { id: f.id, name: f.name, note: f.note || "", type: f.type || "projects", aliases: f.aliases || [], items: [] };
      (f.items || []).forEach(function (item, i) {
        if (!item || !item.title) return;
        var slug = slugify(item.slug || item.title), base = slug, n = 2;
        while (used[slug]) slug = base + "-" + n++;      // keep slugs unique inside a folder
        used[slug] = true;
        folder.items.push({ item: item, folderId: f.id, slug: slug, idx: i, key: f.id + "/" + slug });
      });
      S.byId[f.id] = folder;
      folder.aliases.forEach(function (a) { S.aliases[a] = f.id; });
      return folder;
    });
    (d.demos || []).forEach(function (m) {
      if (!m || !m.name || manifest[m.name]) return;
      manifest[m.name] = m;
      manifestOrder.push(m.name);
      (m.aliases || []).forEach(function (a) { demoAliases[a] = m.name; });
    });
  }

  function findEntry(folderId, slug) {
    var folder = S.byId[folderId];
    if (!folder) return null;
    for (var i = 0; i < folder.items.length; i++) if (folder.items[i].slug === slug) return folder.items[i];
    // an old name of a renamed project (item.aliases)
    for (i = 0; i < folder.items.length; i++) if ((folder.items[i].item.aliases || []).indexOf(slug) >= 0) return folder.items[i];
    return null;
  }

  function docFolderId() {
    for (var i = 0; i < S.folders.length; i++) if (S.folders[i].type === "documents") return S.folders[i].id;
    return null;
  }

  // "apps/aritho" -> the entry, or null
  function entryForKey(key) {
    var at = String(key || "").indexOf("/");
    return at > 0 ? findEntry(key.slice(0, at), key.slice(at + 1)) : null;
  }

  /* ───────────── demos and pages ───────────── */

  // What is known about a demo: the manifest entry, overlaid by what its file registered.
  function demoInfo(name) {
    ensureData();
    name = demoAliases[name] || name;
    var m = manifest[name], d = demos[name];
    if (!m && (!d || d.kind === "inline")) return null;
    var info = Object.assign({ name: name }, m || {});
    if (d) ["title", "subtitle", "summary", "kind", "project", "width", "height", "page"].forEach(function (k) {
      if (d[k] != null) info[k] = d[k];
    });
    if (!info.title) info.title = name;
    if (!info.kind) info.kind = "app";
    return info;
  }

  // Every non-inline demo: manifest order first, then any registered without a manifest entry.
  function demoList() {
    ensureData();
    var names = manifestOrder.slice();
    Object.keys(demos).forEach(function (n) { if (demos[n].kind !== "inline" && names.indexOf(n) < 0) names.push(n); });
    return names.map(demoInfo).filter(Boolean);
  }

  // Load a lazy demo's script (and style sheet) once, then call cb(def), or cb(null) on failure.
  function loadDemo(name, cb) {
    ensureData();
    cb = cb || function () {};
    var d = demos[name];
    if (d && (d.kind !== "inline" || !manifest[name])) { cb(d); return; }
    var m = manifest[name];
    if (!m || !m.src) { cb(null); return; }
    if (loading[name]) { loading[name].push(cb); return; }
    loading[name] = [cb];
    if (m.css && !document.querySelector('link[data-os-demo="' + name + '"]')) {
      var link = h("link", null, null, { rel: "stylesheet", href: m.css, "data-os-demo": name });
      document.head.appendChild(link);
    }
    var fail = function () {
      var wait = loading[name];
      if (!wait) return;
      delete loading[name];
      console.error("[os] demo could not load:", name);
      wait.forEach(function (fn) { safe(fn, null); });
    };
    var script = h("script", null, null, { src: m.src, "data-os-demo": name });
    script.async = true;
    script.onerror = fail;
    // A file that loads but never registers: give up after the script has run.
    script.onload = function () { setTimeout(function () { if (loading[name]) fail(); }, 0); };
    setTimeout(fail, 15000);
    document.head.appendChild(script);
  }

  // A Browser page by id: registered pages at once; a lazy web demo's page after its file loads.
  function resolvePage(id, cb) {
    cb = cb || function () {};
    if (pages[id]) { cb(pages[id]); return; }
    var owner = null;
    manifestOrder.forEach(function (n) { var m = manifest[n]; if (m.kind === "web" && (m.page || n) === id) owner = n; });
    if (!owner) { cb(null); return; }
    loadDemo(owner, function () { cb(pages[id] || null); });
  }

  // Registered pages, plus stubs for lazy web demos whose files have not loaded yet.
  function listPages() {
    ensureData();
    var out = pageOrder.map(function (id) { return pages[id]; });
    manifestOrder.forEach(function (n) {
      var m = manifest[n], id = m.page || n;
      if (m.kind === "web" && !pages[id]) out.push({ id: id, title: m.title, address: m.address || "", group: "demos", demo: n, project: m.project, stub: true });
    });
    return out;
  }

  /* ───────────── search index ───────────── */

  var KIND_RANK = { app: 0, project: 1, doc: 2, demo: 3, page: 4, album: 5, folder: 6, file: 7 };

  function words(list) {
    return list.map(function (v) { return Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v); }).join(" ");
  }

  // Everything Spotlight and the Terminal can find: [{id, kind, title, subtitle, keywords, icon, target, route}]
  function buildIndex() {
    if (!ensureData()) return [];
    var out = [];
    function add(e) { e.route = hashFor(e.target); out.push(e); }
    S.folders.forEach(function (folder) {
      add({ id: "folder:" + folder.id, kind: "folder", title: folder.name, subtitle: "Folder · " + plural(folder.items.length, "item"),
        keywords: words([folder.id, folder.aliases]), target: { kind: "folder", id: folder.id } });
      folder.items.forEach(function (entry) {
        var it = entry.item, doc = folder.type === "documents";
        add({
          id: (doc ? "doc:" : "project:") + entry.key, kind: doc ? "doc" : "project", title: plain(it.title),
          subtitle: doc ? (it.kind_label || "Document") : folder.name,
          keywords: plain(words([entry.slug, it.aliases, it.eyebrow, it.status, it.stack, it.tags, it.date, it.description, it.text])),
          icon: doc ? (it.icon && it.icon.src ? { src: it.icon.src } : null) : (iconOf(it) ? { src: iconOf(it).src } : null),
          target: doc ? { kind: "doc", folder: folder.id, slug: entry.slug } : { kind: "project", folder: folder.id, slug: entry.slug }
        });
      });
    });
    locOrder.forEach(function (id) {
      var def = locations[id];
      add({ id: "folder:" + id, kind: "folder", title: def.name || id, subtitle: def.subtitle || "Folder",
        keywords: words([id, def.keywords]), target: { kind: "loc", id: id, path: "" } });
      if (typeof def.index === "function") (safe(def.index) || []).forEach(add);   // lazy: [] until loaded
    });
    var albums = (S.data.photos && S.data.photos.albums) || [];
    albums.forEach(function (a) {
      add({ id: "album:" + a.id, kind: "album", title: a.name, subtitle: "Photos album · " + plural((a.items || []).length, "photo"),
        keywords: words([a.id, "photos photography"]), target: { kind: "album", id: a.id } });
    });
    appOrder.forEach(function (name) {
      var def = apps[name];
      if (def.search === false) return;
      add({ id: "app:" + name, kind: "app", title: def.title || name, subtitle: def.subtitle || "App",
        keywords: words([name, def.keywords]), target: { kind: "app", name: name } });
    });
    demoList().forEach(function (d) {
      var label = d.kind === "script" ? "Script demo · runs in Terminal" : d.kind === "web" ? "Web demo · opens in Browser" : "App demo";
      add({ id: "demo:" + d.name, kind: "demo", title: d.title + " demo", subtitle: label,
        keywords: words([d.name, d.summary, "demo try sample"]), target: { kind: "demo", name: d.name } });
    });
    listPages().forEach(function (p) {
      if (p.demo && demoInfo(p.demo)) return;            // already listed as its demo
      add({ id: "page:" + p.id, kind: "page", title: p.title || p.id, subtitle: p.address || "Web page",
        keywords: words([p.id, p.date, p.group, p.keywords]), target: { kind: "page", id: p.id } });
    });
    return out;
  }

  // Ranked matches for a query: every word must match the title, keywords or subtitle.
  function search(query, limit) {
    var q = String(query || "").toLowerCase().trim();
    if (!q) return [];
    var terms = q.split(/\s+/);
    var scored = [];
    buildIndex().forEach(function (e) {
      var title = e.title.toLowerCase(), rest = (e.keywords + " " + e.subtitle).toLowerCase(), score = 0;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], s = 0;
        if (title === q) s = 100;
        else if (title.indexOf(t) === 0) s = 80;
        else if ((" " + title).indexOf(" " + t) >= 0 || title.indexOf("-" + t) >= 0) s = 60;
        else if (title.indexOf(t) >= 0) s = 40;
        else if ((" " + rest).indexOf(" " + t) >= 0) s = 20;
        else if (rest.indexOf(t) >= 0) s = 10;
        if (!s) return;
        score += s;
      }
      scored.push({ e: e, s: score });
    });
    scored.sort(function (a, b) {
      return b.s - a.s || KIND_RANK[a.e.kind] - KIND_RANK[b.e.kind] || a.e.title.localeCompare(b.e.title);
    });
    return scored.slice(0, limit || 12).map(function (x) { return x.e; });
  }

  /* ───────────── routes ───────────── */
  /* Grammar (the hash after the page URL):
       ""                       Finder at the root            #<folder>         Finder at a folder
       #<folder>/<slug>         a project window, or a document in Preview when the folder is Documents
       #<app>                   an app window                 #<app>/<path>     an app at a path:
                                #photos/<album>, #browser/<page>, #terminal/run/<script>
       #demo/<name>             an app demo's window
     Targets ({kind, ...}) are the same places as objects: folder {id}, project {folder, slug},
     doc {slug}, app {name, path}, demo {name}, album {id}, page {id}, script {name}. */

  function currentUrl() { return location.pathname + location.search + location.hash; }
  function urlForHash(hash) { return location.pathname + location.search + (hash || ""); }

  // Each entry the desktop pushes carries its position ({osn}), so popstate can tell back from forward.
  function navIndex(state) { return state && typeof state.osn === "number" ? state.osn : 0; }

  function pushHash(hash) {
    var url = urlForHash(hash);
    if (url !== currentUrl()) history.pushState({ osn: ++S.navN }, "", url);
    S.lastHash = hash || "";
  }

  function replaceHash(hash) {
    var url = urlForHash(hash);
    if (url !== currentUrl()) history.replaceState({ osn: S.navN }, "", url);
    S.lastHash = hash || "";
  }

  function folderHash(folderId) { return hashFor({ kind: "folder", id: folderId }); }

  // Nested locations: a Finder place is "<id>" or "<id>/<path>" (path segments are node names).
  function locOf(loc) {
    if (typeof loc !== "string") return null;
    var at = loc.indexOf("/"), id = at < 0 ? loc : loc.slice(0, at);
    return locations[id] ? { id: id, def: locations[id], path: at < 0 ? "" : loc.slice(at + 1) } : null;
  }
  function locId(id, path) { return path ? id + "/" + path : id; }
  function locHash(id, path) {
    return "#" + id + (path ? "/" + String(path).split("/").map(encodeURIComponent).join("/") : "");
  }
  function locParent(id, path) {
    var at = String(path || "").lastIndexOf("/");
    return locId(id, at < 0 ? "" : path.slice(0, at));
  }
  function locReady(id) { var def = locations[id]; return !def || typeof def.ready !== "function" || def.ready(); }

  // "#..." -> target, or null when the hash is not a desktop route (the skip link, an anchor).
  function parseHash(hash) {
    if (!ensureData()) return null;
    var enc = String(hash == null ? "" : hash).replace(/^#/, ""), segs = enc.split("/");
    if (locations[segs[0]]) {                // a nested location: decode each segment on its own
      try { segs = segs.slice(1).filter(Boolean).map(decodeURIComponent); } catch (e) { return null; }
      return { kind: "loc", id: enc.split("/")[0], path: segs.join("/") };
    }
    var raw = "";
    try { raw = decodeURIComponent(String(hash == null ? "" : hash).replace(/^#/, "")); } catch (e) { return null; }
    if (raw === "") return { kind: "folder", id: S.root.id };
    var parts = raw.split("/"), first = parts[0];
    var id = S.byId[first] ? first : S.aliases[first];
    if (id) {
      var alias = !S.byId[first], entry = parts[1] ? findEntry(id, parts[1]) : null;
      if (!entry) return { kind: "folder", id: id, alias: alias };
      return { kind: S.byId[id].type === "documents" ? "doc" : "project", folder: id, slug: entry.slug, alias: alias };
    }
    if (first === "demo") return parts[1] && demoInfo(parts[1]) ? { kind: "demo", name: demoInfo(parts[1]).name } : null;
    if (first !== "finder" && apps[first]) return { kind: "app", name: first, path: parts.slice(1).join("/") };
    return null;
  }

  // target -> "#..." ("" for the root).
  function hashFor(t) {
    if (!t || !ensureData()) return "";
    switch (t.kind) {
      case "folder": {
        var L = locOf(t.id);
        if (L) return locHash(L.id, L.path);
        return t.id && t.id !== S.root.id ? "#" + t.id : "";
      }
      case "loc": return locations[t.id] ? locHash(t.id, t.path || "") : "";
      case "project": return "#" + t.folder + "/" + t.slug;
      case "doc": return docFolderId() ? "#" + (t.folder || docFolderId()) + "/" + t.slug : "";
      case "album": return "#photos/" + t.id;
      case "page": return "#browser/" + t.id;
      case "script": return "#terminal/run/" + t.name;
      case "demo": {
        var d = demoInfo(t.name);
        if (!d) return "";
        return d.kind === "script" ? "#terminal/run/" + t.name : d.kind === "web" ? "#browser/" + (d.page || t.name) : "#demo/" + t.name;
      }
      case "app":
        if (t.name === "finder") return "";
        if (t.name === "preview" && t.path) return hashFor({ kind: "doc", slug: t.path });
        if (apps[t.name] && apps[t.name].location) return locHash(apps[t.name].location, t.path || "");
        return "#" + t.name + (t.path ? "/" + t.path : "");
    }
    return "";
  }

  // Reduce a target to the window that shows it: album/page/script become app paths, a demo
  // becomes its script or page when it is one, Preview at a path becomes the document.
  function normalize(t) {
    if (!t) return null;
    switch (t.kind) {
      case "album": return { kind: "app", name: "photos", path: t.id };
      case "page": return { kind: "app", name: "browser", path: t.id };
      case "script": return { kind: "app", name: "terminal", path: "run/" + t.name };
      case "doc": return { kind: "doc", folder: t.folder || docFolderId(), slug: t.slug };
      case "loc": {                          // a file opens in the location's viewer, a folder in the Finder
        var def = locations[t.id], p = t.path || "";
        if (!def) return null;
        if (def.viewer && typeof def.isFile === "function" && def.isFile(p)) return { kind: "app", name: def.viewer, path: p };
        return { kind: "folder", id: locId(t.id, p) };
      }
      case "demo": {
        var d = demoInfo(t.name);
        if (d && d.kind === "script") return normalize({ kind: "script", name: t.name });
        if (d && d.kind === "web") return normalize({ kind: "page", id: d.page || t.name });
        return t;
      }
      case "app":
        if (t.name === "preview" && t.path) return { kind: "doc", folder: docFolderId(), slug: t.path };
        return t;
    }
    return t;
  }

  // The window a route is shown in: {app, key}.
  function windowKey(t) {
    t = normalize(t);
    if (!t) return null;
    if (t.kind === "folder") return { app: "finder", key: "finder" };
    if (t.kind === "project") return { app: "project", key: t.folder + "/" + t.slug };
    if (t.kind === "doc") return { app: "preview", key: "preview" };
    if (t.kind === "demo") return { app: "demo", key: t.name };
    if (t.kind === "app") return { app: t.name, key: t.name };
    return null;
  }

  // An alias hash (#side-projects/x) becomes its canonical one, so closing the project resets the URL.
  function canonicalise(t) {
    if (t && t.alias) replaceHash(hashFor(t));
  }

  // Run fn without moving keyboard focus (boot and popstate are not the user opening a window).
  function quietly(fn) {
    var prev = S.quiet;
    S.quiet = true;
    try { fn(); } finally { S.quiet = prev; }
  }

  // Put the desktop in the state a route describes. Never changes the URL. At boot the Finder
  // always opens behind; on back/forward it only follows folder, project and document routes.
  function applyRoute(target, boot) {
    if (target && target.kind === "loc" && !locReady(target.id)) {   // load the tree first, then come back
      if (boot) openFinder(target.id, false);
      locations[target.id].load(function () { quietly(function () { applyRoute(target, false); }); });
      return;
    }
    var t = normalize(target);
    if (!t) return;
    var viewerOf = t.kind === "app" && apps[t.name] && apps[t.name].location;
    var folder = t.kind === "folder" ? t.id : (t.kind === "project" || t.kind === "doc") ? t.folder :
      viewerOf ? locParent(viewerOf, t.path) : null;
    if (folder) openFinder(folder, false);
    else if (boot) openFinder(S.root.id, false);
    if (t.kind === "project") openProjectWindow(t.folder, t.slug);
    else if (t.kind === "doc") openDoc(t.slug, false);
    else if (t.kind === "app") openApp(t.name, { path: t.path || "", push: false });
    else if (t.kind === "demo") openDemo(t.name, { push: false });
  }

  // Back: close the window the URL is leaving (unless the new route shows the same window, e.g. the
  // Browser going back a page), then show the new route. Forward only reopens. A hash typed into the
  // address bar counts as a step forward.
  function onPopState(e) {
    if (!S.live || !docEl.classList.contains("os-on")) return;
    var st = e && e.state, back = false;
    if (st && typeof st.osn === "number") { back = st.osn < S.navN; S.navN = st.osn; }
    else { S.navN++; history.replaceState({ osn: S.navN }, "", currentUrl()); }   // a new entry: typed or a link
    var t = parseHash(location.hash);
    if (!t) return;                         // a foreign hash (skip link, anchor): leave the desktop alone
    var leaving = S.lastHash;
    canonicalise(t);
    S.lastHash = location.hash;
    quietly(function () {
      var nt = normalize(t);
      if (nt && nt.kind === "folder") syncFinderHistory(nt.id);
      var from = back ? windowForRoute(leaving) : null, dest = windowKey(t);
      if (from && !(dest && from.app === dest.app && from.key === dest.key)) closeWindow(from);
      applyRoute(t, false);
    });
  }

  function windowForRoute(hash) {
    for (var i = S.wins.length - 1; i >= 0; i--) {
      var w = S.wins[i];
      if (w.app !== "finder" && w.route != null && w.route === hash) return w;
    }
    return null;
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

  // Open whatever a target names, from the UI or an app. Pushes its URL unless opts.push is false.
  function openTarget(target, opts) {
    if (!S.live) return null;
    if (target && target.kind === "loc" && !locReady(target.id)) {
      locations[target.id].load(function () { openTarget(target, opts); });
      return null;
    }
    var t = normalize(target), push = !(opts && opts.push === false);
    if (!t) return null;
    switch (t.kind) {
      case "folder": return openFinder(t.id, push);
      case "project": return openProject(t.folder, t.slug, push);
      case "doc": return openDoc(t.slug, push);
      case "app": return openApp(t.name, { path: t.path || "", push: push });
      case "demo": return openDemo(t.name, { push: push });
    }
    return null;
  }

  /* ───────────── window manager ───────────── */

  // Null while the desktop is hidden (stage display:none): measuring then gives zeros.
  function desktopSize() {
    var w = S.desktop.clientWidth, hgt = S.desktop.clientHeight;
    return w && hgt ? { w: w, h: hgt } : null;
  }

  // For code that must place something even if the desktop is hidden right now.
  function sizeOrDefault() { return desktopSize() || { w: 1000, h: 600 }; }

  // Lowest edge for a window the OS sizes itself: just above the dock. Zoomed windows go past it.
  function dockLine() {
    var size = sizeOrDefault();
    var top = S.dock ? S.dock.offsetTop : 0;
    return top > size.h / 2 ? top - 8 : size.h;
  }

  // Move a window, keeping all of it on the desktop.
  function place(rec, x, y) {
    var size = sizeOrDefault(), w = rec.el.offsetWidth, hgt = rec.el.offsetHeight;
    rec.el.style.left = clamp(x, 0, Math.max(0, size.w - w)) + "px";
    rec.el.style.top = clamp(y, 0, Math.max(0, size.h - hgt)) + "px";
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
      opener: document.activeElement, cleanup: null, minimized: false, zoomed: false, rect: null,
      route: null, path: "", onRoute: null, quietOpen: S.quiet, observers: [], userSized: false
    };
    var bar = h("div", "os-titlebar");
    var title = h("h2", "os-window-title", spec.title, { id: id + "-title" });
    bar.appendChild(makeTraffic(rec));
    bar.appendChild(title);
    if (spec.tools) { rec.tools = h("div", "os-titlebar-tools"); bar.appendChild(rec.tools); }
    rec.titleEl = title;
    rec.body = h("div", "os-window-body" + (spec.flush ? " os-window-body--flush" : ""));
    el.appendChild(bar); el.appendChild(rec.body);
    EDGES.forEach(function (dir) {
      var grip = h("div", "os-resize os-resize--" + dir, null, { "data-edge": dir, "aria-hidden": "true" });
      grip.addEventListener("pointerdown", function (e) { startResize(rec, grip, dir, e); });
      el.appendChild(grip);
    });

    var dim = defaultSize(spec, size, startPosition(spec, size));
    el.style.width = dim.w + "px";
    el.style.height = dim.h + "px";
    S.desktop.appendChild(el);
    if (S.dockObs) S.dockObs.observe(el, { attributes: true, attributeFilter: ["style"] });
    var pos = startPosition(spec, size, true, dim);
    place(rec, pos.x, pos.y);
    rec.cascadeDx = el.offsetLeft - Math.round((size.w - el.offsetWidth) / 2);
    rec.startY = el.offsetTop;
    // Keep a new window's bottom edge above the dock.
    var room = dockLine() - el.offsetTop - 8;
    if (el.offsetHeight > room) el.style.height = room + "px";

    bar.addEventListener("pointerdown", function (e) { startDrag(rec, bar, e); });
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
      var ps = projectSize(size);
      w = ps.w;
      hgt = ps.h;
    } else {
      w = Math.min(spec.width || 480, size.w - 16);
      hgt = Math.min(spec.height || 400, maxH);
    }
    return { w: Math.max(Math.min(MIN_W, size.w), Math.round(w)), h: Math.max(Math.min(MIN_H, size.h), Math.round(hgt)) };
  }

  // Finder sits left-ish; projects start near the centre, high up (they are tall); everything else
  // cascades by 28px from the top left. The cascade only advances when commit is set.
  function startPosition(spec, size, commit, dim) {
    if (spec.app === "finder") return { x: Math.round(size.w * 0.06), y: Math.round(size.h * 0.06) };
    var n = commit ? S.cascade++ % 8 : S.cascade % 8;
    if (spec.app === "project" && dim) {
      var x0 = Math.round((size.w - dim.w) / 2) - 3 * 24;
      return { x: clamp(x0 + n * 24, 8, Math.max(8, size.w - dim.w - 8)), y: 16 + (n % 5) * 22 };
    }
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
    if (!target) target = Array.prototype.filter.call(body.querySelectorAll("[aria-current='page']"), function (n) { return n.offsetParent; })[0];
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

  // Closing the window the URL names puts the URL back on its folder (projects, documents) or on
  // the Finder's folder, so a shared link never points at a closed window.
  function fallbackHash(rec) {
    if (rec.folder) return folderHash(rec.folder);
    return S.finder && S.finder.rec.alive ? folderHash(S.finder.loc) : "";
  }

  function closeWindow(rec) {
    if (!rec.alive) return;
    rec.alive = false;
    rec.observers.forEach(function (o) { o.disconnect(); });
    rec.observers = [];
    if (typeof rec.cleanup === "function") { try { rec.cleanup(); } catch (e) { console.error(e); } }
    if (rec.onClose) rec.onClose();
    if (rec.app !== "finder" && rec.route != null && currentUrl() === urlForHash(rec.route)) replaceHash(fallbackHash(rec));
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
    pauseVideos(rec.el);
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
    if (desktopSize()) { fitWindow(rec); if (rec.app === "project") refitProject(rec); }   // the desktop may have been resized while it was hidden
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
    if (!rec.zoomed && rec.app === "project") fitProjectHeight(rec);
    raise(rec);
  }

  function fitZoomed(rec) {
    var el = rec.el;
    el.style.left = "0px"; el.style.top = "0px";
    el.style.width = sizeOrDefault().w + "px";
    el.style.height = sizeOrDefault().h + "px";   // the dock tucks away under it
  }

  /* drag and resize: Pointer Events with capture, so the pointer can leave the handle */

  // CSS zoom on the screen: offsets stay in its own px, pointer deltas are viewport px. Read once per gesture.
  function screenZoom() { return parseFloat(getComputedStyle(S.screen).zoom) || 1; }

  function startDrag(rec, bar, e) {
    if (e.button !== 0 || rec.zoomed || e.target.closest("button, a")) return;
    e.preventDefault();
    var z = screenZoom(), sx = e.clientX, sy = e.clientY, ox = rec.el.offsetLeft, oy = rec.el.offsetTop;
    bar.setPointerCapture(e.pointerId);
    function move(ev) { rec.userMoved = true; place(rec, ox + (ev.clientX - sx) / z, oy + (ev.clientY - sy) / z); }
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

  // Resize from any side or corner: the dragged edges move, the opposite ones stay put, and every
  // edge stays on the desktop.
  function startResize(rec, grip, dir, e) {
    if (e.button !== 0 || rec.zoomed) return;
    e.preventDefault();
    e.stopPropagation();
    raise(rec);
    var el = rec.el, z = screenZoom(), sx = e.clientX, sy = e.clientY;
    var r0 = { l: el.offsetLeft, t: el.offsetTop, r: el.offsetLeft + el.offsetWidth, b: el.offsetTop + el.offsetHeight };
    grip.setPointerCapture(e.pointerId);
    function move(ev) {
      var size = sizeOrDefault(), dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z;
      var minW = Math.min(MIN_W, size.w), minH = Math.min(MIN_H, size.h);
      var l = r0.l, t = r0.t, r = r0.r, b = r0.b;
      if (dir.indexOf("e") >= 0) r = clamp(r + dx, l + minW, size.w);
      if (dir.indexOf("w") >= 0) l = clamp(l + dx, 0, r - minW);
      if (dir.indexOf("s") >= 0) b = clamp(b + dy, t + minH, size.h);
      if (dir.indexOf("n") >= 0) t = clamp(t + dy, 0, b - minH);
      el.style.left = l + "px"; el.style.top = t + "px";
      el.style.width = (r - l) + "px"; el.style.height = (b - t) + "px";
    }
    function end(ev) {
      rec.userSized = true;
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
    S.wins.forEach(function (rec) {
      if (rec.minimized) return;
      fitWindow(rec);
      if (rec.app === "project") refitProject(rec);
    });
    tuckDock();
  }

  // The context an app or a demo gets (the phone view builds the same shape with host "phone").
  function makeCtx(rec, item) {
    return {
      host: "desktop",
      data: S.data, item: item || null,
      reduced: reduced(),
      win: {
        el: rec.el,
        body: rec.body,
        close: function () { closeWindow(rec); },
        setTitle: function (text) { rec.titleEl.textContent = text; rec.label = text; if (S.active === rec) S.appLabel.textContent = text; },
        isFront: function () { return S.active === rec; }
      },
      open: function (name, opts) { return openApp(name, opts); },
      openTarget: function (target, opts) { return openTarget(target, opts); },
      openProject: function (folderId, slug) { openProject(folderId, slug, true); },
      // Later route changes into this window (back/forward, a link while it is open): fn(path).
      onRoute: function (fn) { rec.onRoute = typeof fn === "function" ? fn : null; },
      // The window moved to a new path (a Browser page, a Photos album): record it in the URL.
      setRoute: function (path, o) {
        if (!rec.alive || rec.app === "demo" || rec.app === "project") return;
        rec.path = path == null ? "" : String(path);
        rec.route = hashFor({ kind: "app", name: rec.app, path: rec.path });
        if (apps[rec.app] && apps[rec.app].location) rec.folder = locParent(apps[rec.app].location, rec.path);
        if (!S.quiet) (o && o.replace ? replaceHash : pushHash)(rec.route);
      }
    };
  }

  /* ───────────── registered apps ───────────── */

  // Push a window's route unless this is a quiet route change or the caller said not to.
  function maybePush(rec, opts) {
    if (!S.quiet && !(opts && opts.push === false) && rec.route != null) pushHash(rec.route);
  }

  // Open (or focus) a registered app, optionally at a path. "finder" is built in. Returns the window record.
  function openApp(name, opts) {
    if (!S.live) return null;
    opts = opts || {};
    if (name === "finder") return openFinder(opts.folder, !!opts.push);
    var def = apps[name];
    if (!def) return null;
    var path = opts.path != null ? String(opts.path) : null;
    var rec = findWindow(name, name);
    if (rec) {
      if (path !== null && path !== rec.path) {
        rec.path = path;
        rec.route = hashFor({ kind: "app", name: name, path: path });
        if (def.location) rec.folder = locParent(def.location, path);
        if (rec.onRoute) safe(rec.onRoute, path);
      }
      maybePush(rec, opts);
      focusWindow(rec);
      return rec;
    }
    rec = createWindow({ app: name, key: name, title: def.title || name, width: def.width || 520, height: def.height || 420,
      flush: !!def.flush, tools: !!def.tools });
    rec.path = path || "";
    rec.route = hashFor({ kind: "app", name: name, path: rec.path });
    if (name === "preview" && rec.path) rec.folder = docFolderId();
    if (def.location) rec.folder = locParent(def.location, rec.path);   // closing it puts the URL on its folder
    maybePush(rec, opts);
    try {
      rec.cleanup = def.mount(rec.body, makeCtx(rec), { path: rec.path, tools: rec.tools || null });
    } catch (err) {
      console.error("[os] app failed:", name, err);
      rec.body.appendChild(h("p", "os-app-error", "This app could not start."));
    }
    focusInside(rec);
    return rec;
  }

  // A document opens in Preview (registered by os-preview.js).
  function openDoc(slug, push) {
    var folder = docFolderId();
    if (!S.live || !folder || !findEntry(folder, slug)) return null;
    var rec = openApp("preview", { path: slug, push: push });
    if (rec) rec.folder = folder;
    return rec;
  }

  /* ───────────── demo windows ───────────── */

  // An app demo in its own window, loaded on first open. Script and web demos go to the Terminal
  // and the Browser instead. The title bar says it runs on sample data and links to the project.
  function openDemo(name, opts) {
    var info = demoInfo(name);
    if (!S.live || !info) return null;
    if (info.kind === "script" || info.kind === "web") return openTarget({ kind: "demo", name: name }, opts);
    var rec = findWindow("demo", name);
    if (rec) { maybePush(rec, opts); focusWindow(rec); return rec; }
    rec = createWindow({ app: "demo", key: name, title: info.title, width: info.width || 640, height: info.height || 480, tools: true, flush: true });
    rec.route = "#demo/" + name;
    rec.el.classList.add("os-window--demo");
    buildDemoTools(rec, info);
    maybePush(rec, opts);
    var host = h("div", "os-demo-host", null, { "data-osd-host": "desktop", "data-demo": name });
    host.appendChild(h("p", "os-demo-loading", "Opening " + info.title + "…"));
    rec.body.appendChild(host);
    var entry = entryForKey(info.project);
    loadDemo(name, function (def) {
      if (!rec.alive) return;
      clear(host);
      if (!def || typeof def.mount !== "function") { host.appendChild(h("p", "os-app-error", "This demo could not start.")); return; }
      try {
        var cleanup = def.mount(host, makeCtx(rec, entry ? entry.item : null));
        if (typeof cleanup === "function") rec.cleanup = cleanup;
      } catch (err) {
        console.error("[os] demo failed:", name, err);
        host.appendChild(h("p", "os-app-error", "This demo could not start."));
      }
      // Move focus in only if the visitor opened it and is still on this window.
      var a = document.activeElement;
      if (!rec.quietOpen && S.active === rec && (a === rec.el || rec.el.contains(a) || a === document.body)) focusInside(rec);
    });
    focusInside(rec);
    return rec;
  }

  function buildDemoTools(rec, info) {
    var tools = rec.tools;
    tools.appendChild(h("span", "os-demo-chip", "Sample data", { title: "A demo with made-up data. Nothing here is saved or sent." }));
    var entry = entryForKey(info.project);
    if (entry) {
      var about = h("button", "os-demo-about", "About " + plain(entry.item.title), { type: "button" });
      about.addEventListener("click", function () { openProject(entry.folderId, entry.slug, true); });
      tools.appendChild(about);
    }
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

  // An item's icon image: its own `icon:` block, else the Experience scene's icon path. Null if neither.
  function iconOf(item) {
    if (!item) return null;
    if (item.icon && item.icon.src) return item.icon;
    if (item.scene && typeof item.scene.icon === "string" && item.scene.icon) return { src: item.scene.icon };
    if (item.scene && item.scene.icon && item.scene.icon.src) return item.scene.icon;
    return null;
  }

  function monogram(item) { return (plain(item.title).match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase(); }

  // Hue (0-7) for a monogram tile: a base hue from the letter, shifted for each earlier project with
  // the same letter (any folder), so two "C" tiles never share a colour.
  function tileHue(entry) {
    if (!entry) return 0;
    if (entry.hue != null) return entry.hue;
    ensureData();
    var seen = {};
    S.folders.forEach(function (f) {
      if (f.type === "documents") return;
      f.items.forEach(function (e) {
        var l = monogram(e.item), k = seen[l] || 0;
        seen[l] = k + 1;
        e.hue = (l.charCodeAt(0) * 5 + k * 3) % 8;
      });
    });
    return entry.hue != null ? entry.hue : entry.idx % 8;
  }

  // Folder, the item's own icon image, or (last resort) a monogram tile.
  function projectIcon(entry) {
    var box = h("span", "os-item-icon"), item = entry.item, ic = iconOf(item);
    if (ic) {
      var img = h("img", null, null, { src: ic.src, alt: "", loading: "lazy", decoding: "async" });
      if (ic.width) img.setAttribute("width", ic.width);
      if (ic.height) img.setAttribute("height", ic.height);
      box.appendChild(img);
    } else {
      box.appendChild(h("span", "os-icon-tile", monogram(item), { "data-hue": tileHue(entry) }));
    }
    return box;
  }

  // A document: its thumbnail if it has one, else a page with a folded corner and its type (PDF).
  function docIcon(entry) {
    var box = h("span", "os-item-icon"), item = entry.item;
    if (item.thumb && item.thumb.src) {
      box.classList.add("os-item-icon--thumb");
      box.appendChild(h("img", null, null, { src: item.thumb.src, alt: "", loading: "lazy" }));
    } else {
      var page = h("span", "os-icon-doc", null, { "data-type": item.kind || "pdf" });
      page.appendChild(h("span", "os-icon-doc-label", (item.kind === "images" || item.kind === "image" ? "IMG" : "PDF")));
      box.appendChild(page);
    }
    return box;
  }

  function docMeta(item) {
    if (item.kind_label) return item.kind_label;
    if (item.kind === "images") return plural((item.pages || []).length, "page");
    if (item.kind === "image") return "Image";
    return "PDF document";
  }

  /* ───────────── project windows ───────────── */

  // Open a project from the UI or an app: updates the URL, then shows the window.
  function openProject(folderId, slug, push) {
    if (!S.live || !findEntry(folderId, slug)) return null;
    var rec = openProjectWindow(folderId, slug);
    if (push && rec) pushHash(rec.route);
    return rec;
  }

  function openProjectWindow(folderId, slug) {
    var entry = findEntry(folderId, slug);
    if (!entry) return null;
    var rec = findWindow("project", entry.key);
    if (rec) { focusWindow(rec); return rec; }
    rec = createWindow({ app: "project", key: entry.key, title: plain(entry.item.title) });
    rec.entry = entry;
    rec.folder = folderId;
    rec.route = hashFor({ kind: "project", folder: folderId, slug: entry.slug });
    rec.body.appendChild(buildProject(entry, rec));
    watchProjectHeight(rec);
    focusInside(rec);
    return rec;
  }

  // A project window shrinks to its content (no blank space under short projects) and grows back,
  // up to its default height, when content grows (images, the inline demo). Stops once resized by hand.
  function watchProjectHeight(rec) {
    var root = rec.body.firstChild;
    if (!root) return;
    fitProjectHeight(rec);
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { fitProjectHeight(rec); });
      ro.observe(root);
      rec.observers.push(ro);
    }
  }

  function fitProjectHeight(rec) {
    if (!rec.alive || rec.zoomed || rec.minimized || rec.userSized || !desktopSize()) return;
    var root = rec.body.firstChild, bar = rec.el.firstChild;
    if (!root || !bar) return;
    var size = sizeOrDefault(), full = projectSize(size).h;
    var room = dockLine() - rec.el.offsetTop - 8;
    var need = Math.ceil(bar.offsetHeight + root.offsetHeight + 2);
    var hgt = Math.max(Math.min(MIN_H, size.h), Math.min(need, full, room));
    if (Math.abs(rec.el.offsetHeight - hgt) > 1) rec.el.style.height = hgt + "px";
  }

  // Full view on or off, or the desktop changed size: project windows not resized by hand take
  // their default width again (so the two-column layout appears in full view), then fit their content.
  function refitProject(rec) {
    if (rec.app !== "project" || rec.zoomed || rec.minimized || rec.userSized) return;
    var size = sizeOrDefault(), dim = projectSize(size);
    rec.el.style.width = dim.w + "px";
    // Not dragged yet: keep it at the same place relative to the centre (cascade offset kept).
    var x = rec.userMoved ? rec.el.offsetLeft : Math.round((size.w - dim.w) / 2) + (rec.cascadeDx || 0);
    rec.el.style.left = clamp(x, 0, Math.max(0, size.w - dim.w)) + "px";
    if (!rec.userMoved && rec.startY != null) rec.el.style.top = clamp(rec.startY, 0, Math.max(0, size.h - MIN_H)) + "px";
    rec.el.style.height = Math.min(dim.h, Math.max(MIN_H, dockLine() - rec.el.offsetTop - 8)) + "px";
    fitProjectHeight(rec);
  }

  // Default project window: about min(760px, 62vw) by min(82vh, 780px), clamped to the desktop.
  function projectSize(size) {
    var vw = window.innerWidth || size.w, vh = window.innerHeight || size.h;
    return {
      w: Math.round(Math.max(Math.min(MIN_W, size.w), Math.min(760, vw * 0.62, size.w - 24))),
      h: Math.round(Math.max(Math.min(MIN_H, size.h), Math.min(vh * 0.82, 780, size.h - dockRoom() + 24)))
    };
  }

  function figureFor(image) {
    var fig = h("figure", "os-project-shot");
    var img = h("img", null, null, { src: image.src, alt: image.alt || "", loading: "lazy", decoding: "async" });
    if (image.width) img.setAttribute("width", image.width);
    if (image.height) img.setAttribute("height", image.height);
    fig.appendChild(img);
    return fig;
  }

  // window.video -> the launch video with the browser's own controls (shared with the phone view).
  // Nothing but the poster loads until play. If the file fails, a link to it takes the player's place.
  function buildVideo(v, item) {
    if (!v || !v.src) return null;
    var fig = h("figure", "os-video");
    var el = h("video", null, null, { controls: "", playsinline: "", preload: "none", src: v.src,
      width: v.width || 1600, height: v.height || 900,
      "aria-label": plain(item.title) + " launch video" + (v.length ? ", " + v.length : "") });
    if (v.poster) el.setAttribute("poster", v.poster);
    el.addEventListener("error", function () {
      if (el.parentNode) fig.replaceChild(h("a", "os-video-fallback", "Open the video ↗", { href: v.src, target: "_blank", rel: "noopener" }), el);
    });
    fig.appendChild(el);
    if (v.caption) fig.appendChild(h("figcaption", null, v.caption));
    return fig;
  }

  function pauseVideos(root) {
    Array.prototype.forEach.call(root.querySelectorAll("video"), function (el) { el.pause(); });
  }

  // Layout (App Store / Get Info): header, action row, summary and figures, the video, the screenshot strip
  // across the full width, then the sections beside a narrow sidebar (facts, links, note) once the
  // window is 640px or wider (container query in os.css; one column below that).
  function buildProject(entry, rec) {
    var item = entry.item, root = h("div", "os-project"), w = item.window || null;
    var detail = item.url && S.data.details && S.data.details[item.url];
    var detailHtml = !w && detail && detail.html ? detail.html : "";
    root.appendChild(projectHead(entry, detail));

    var acts = projectActions(entry);
    var main = h("div", "os-project-main"), side = h("aside", "os-project-side", null, { "aria-label": "Information" });
    var demoBox = null;
    if (item.demo && demos[item.demo] && demos[item.demo].kind === "inline") demoBox = h("div", "os-project-demo", null, { id: rec.id + "-demo" });
    if (acts.actions.length) root.appendChild(actionRow(acts, rec, demoBox));

    if (w && w.summary) root.appendChild(h("p", "os-project-lede", w.summary));
    if (w && w.figures && w.figures.length) root.appendChild(figuresRow(w.figures));
    var video = w && buildVideo(w.video, item);
    if (video) root.appendChild(video);
    if (w && w.gallery && w.gallery.length) root.appendChild(buildGallery(w.gallery, item, rec));

    if (w) sectionsInto(main, w);
    else if (item.text && !detailHtml) main.appendChild(h("p", "os-project-text", item.text));
    if (detailHtml) {
      var box = h("div", "os-project-detail");
      box.innerHTML = detailHtml;              // site-owned html rendered from _details, not user data
      main.appendChild(box);
    }
    if (!(w && w.gallery && w.gallery.length)) {
      var image = item.image && item.image.src ? item.image : detail && detail.image && detail.image.src ? detail.image : null;
      if (image) main.appendChild(figureFor(image));
    }
    if (demoBox) {
      main.appendChild(demoBox);
      try {
        var cleanup = demos[item.demo].mount(demoBox, makeCtx(rec, item));
        if (typeof cleanup === "function") rec.cleanup = cleanup;
      } catch (err) {
        console.error("[os] demo failed:", item.demo, err);
      }
    }

    if (w && w.facts && w.facts.length) {
      var dl = h("dl", "os-project-facts");
      w.facts.forEach(function (f) {
        if (!f) return;
        var row = h("div", "os-project-fact");
        row.appendChild(h("dt", null, f.key));
        row.appendChild(h("dd", null, f.value));
        dl.appendChild(row);
      });
      side.appendChild(dl);
    }
    var links = projectLinks(item, acts);
    if (links) side.appendChild(links);
    if (w && w.note) side.appendChild(h("p", "os-project-note", w.note));

    var cols = h("div", "os-project-cols" + (side.firstChild ? "" : " os-project-cols--single"));
    if (main.firstChild) cols.appendChild(main);
    if (side.firstChild) cols.appendChild(side);
    if (cols.firstChild) root.appendChild(cols);
    return root;
  }

  // Icon | title, one subtitle line (window.subtitle), meta row: status pill · date · tags.
  function projectHead(entry, detail) {
    var item = entry.item, w = item.window || {};
    var head = h("header", "os-project-head");
    head.appendChild(projectIcon(entry));
    var info = h("div", "os-project-info");
    info.appendChild(h("h3", "os-project-title", item.title));
    var sub = w.subtitle || item.subtitle;
    if (sub) info.appendChild(h("p", "os-project-sub", sub));
    var meta = h("div", "os-project-meta");
    if (item.status) {
      var pill = h("span", "os-pill", item.status);
      if (item.status_color) pill.setAttribute("data-tone", item.status_color);
      meta.appendChild(pill);
    }
    var date = item.date || (detail && detail.date);
    if (date) {
      if (meta.firstChild) meta.appendChild(h("span", "os-meta-dot", "·", { "aria-hidden": "true" }));
      meta.appendChild(h("span", "os-project-date", date));
    }
    var tags = Array.isArray(item.tags) ? item.tags.filter(Boolean) : [];
    if (tags.length) {
      if (meta.firstChild) meta.appendChild(h("span", "os-meta-dot", "·", { "aria-hidden": "true" }));
      var ul = h("ul", "os-tags", null, { "aria-label": "Tags" });
      tags.forEach(function (t) { ul.appendChild(h("li", null, t)); });
      meta.appendChild(ul);
    }
    if (meta.firstChild) info.appendChild(meta);
    head.appendChild(info);
    return head;
  }

  /* ── actions ──
     Everything a project can open, in one list shared with the phone view:
     {label, type, primary, target | href}. type: tour, inline, demo-app, demo-web, demo-script,
     page, doc, route, link. The interface tour is the primary action when there is one; otherwise
     an action marked primary in window.actions, otherwise the first. note: the sample-data line
     for mock demos (app and web demos, or script replays), null for pages, documents and tours. */
  var NOTE_DEMO = "Runs here on made-up sample data. Nothing is saved or sent.";
  var NOTE_SCRIPT = "Replays a mock session. Nothing is run or sent.";

  function tourPageId(tour) {
    var t = String(tour || "").trim();
    return t ? (/-tour$/.test(t) ? t : t + "-tour") : "";
  }

  function pageById(id) {
    var list = listPages();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function isTourPage(p) { return !!p && (p.tour || p.group === "tours" || /-tour$/.test(p.id)); }

  // "doc:resume", "page:statisty-tour", "demo:aritho", "route:apps/statisty", "/detail-views/x.html"
  function actionTarget(spec) {
    var s = String(spec == null ? "" : spec).trim(), m = /^(doc|page|demo|route):(.+)$/.exec(s);
    if (m) {
      var v = m[2].trim();
      if (m[1] === "doc") return docFolderId() && findEntry(docFolderId(), v) ? { type: "doc", target: { kind: "doc", slug: v } } : null;
      if (m[1] === "page") return pageById(v) ? { type: isTourPage(pageById(v)) ? "tour" : "page", target: { kind: "page", id: v } } : null;
      if (m[1] === "demo") { var d = demoInfo(v); return d ? { type: "demo-" + (d.kind === "script" || d.kind === "web" ? d.kind : "app"), target: { kind: "demo", name: v } } : null; }
      var t = parseHash("#" + v.replace(/^#/, ""));
      return t ? { type: "route", target: t } : null;
    }
    if (/^\/(?!\/)/.test(s)) return { type: "link", href: s };
    if (/^https?:\/\//i.test(s)) return { type: "link", href: s, external: true };
    return null;
  }

  function projectActions(entry) {
    ensureData();
    var item = entry.item, w = item.window || {}, out = [], seen = {};
    function key(a) { return a.href ? "href:" + a.href : hashFor(a.target) || JSON.stringify(a.target); }
    function add(a) { var k = key(a); if (seen[k]) return; seen[k] = true; out.push(a); }

    var tourId = tourPageId(w.tour);
    if (tourId && pageById(tourId)) add({ label: "Open the interface tour", type: "tour", target: { kind: "page", id: tourId } });
    listPages().forEach(function (p) {
      if (p.project === entry.key && isTourPage(p) && !(p.demo && demoInfo(p.demo)))
        add({ label: p.button || "Open the interface tour", type: "tour", target: { kind: "page", id: p.id } });
    });
    if (item.demo && demos[item.demo] && demos[item.demo].kind === "inline")
      add({ label: w.demo_label || "Try the drill", type: "inline", target: { kind: "inline", name: item.demo } });
    demoList().forEach(function (d) {
      if (d.project !== entry.key) return;
      var type = d.kind === "script" ? "demo-script" : d.kind === "web" ? "demo-web" : "demo-app";
      var label = d.kind === "script" ? "Run in Terminal" : d.kind === "web" ? "Open in Browser" : "Open the demo";
      add({ label: label, type: type, target: { kind: "demo", name: d.name } });
    });
    listPages().forEach(function (p) {
      if (p.project === entry.key && !isTourPage(p) && !(p.demo && demoInfo(p.demo)))
        add({ label: p.button || "Open in Browser", type: "page", target: { kind: "page", id: p.id } });
    });
    (Array.isArray(w.actions) ? w.actions : []).forEach(function (a) {
      if (!a || !a.label) return;
      var t = actionTarget(a.target);
      if (!t) return;
      add({ label: a.label, type: t.type, target: t.target, href: t.href, external: t.external, primary: !!a.primary });
    });

    if (out.length) {
      var lead = null;
      for (var i = 0; i < out.length && !lead; i++) if (out[i].type === "tour") lead = out[i];
      for (i = 0; i < out.length && !lead; i++) if (out[i].primary) lead = out[i];
      lead = lead || out[0];
      out.forEach(function (a) { a.primary = a === lead; });
      out.splice(out.indexOf(lead), 1);
      out.unshift(lead);
    }
    var types = out.map(function (a) { return a.type; });
    var note = types.indexOf("demo-app") >= 0 || types.indexOf("demo-web") >= 0 ? NOTE_DEMO
      : types.indexOf("demo-script") >= 0 ? NOTE_SCRIPT : null;
    return { actions: out, note: note };
  }

  // Inline buttons under the header: a primary pill, then plain secondary buttons; the note below.
  function actionRow(acts, rec, demoBox) {
    var row = h("div", "os-project-actions");
    var btns = h("div", "os-project-actions-btns");
    acts.actions.forEach(function (a) {
      var cls = "os-action" + (a.primary ? " os-action--primary" : "");
      var b;
      if (a.href) {
        b = h("a", cls, a.label + (a.external ? " ↗" : ""), { href: a.href });
        if (a.external) { b.target = "_blank"; b.rel = "noopener"; }
      } else {
        b = h("button", cls, a.label, { type: "button" });
        b.addEventListener("click", function () {
          if (a.type === "inline") { if (demoBox) scrollToDemo(rec, demoBox); return; }
          openTarget(a.target);
        });
      }
      btns.appendChild(b);
    });
    row.appendChild(btns);
    if (acts.note) row.appendChild(h("p", "os-project-actions-note", acts.note));
    return row;
  }

  // Scroll the window body (not the page) to the inline demo and focus its first control.
  function scrollToDemo(rec, box) {
    var body = rec.body, z = screenZoom() || 1;
    var top = (box.getBoundingClientRect().top - body.getBoundingClientRect().top) / z + body.scrollTop - 12;
    body.scrollTo({ top: Math.max(0, top), behavior: reduced() ? "auto" : "smooth" });
    var first = box.querySelector("button, input");
    if (first) first.focus({ preventScroll: true });
  }

  // Figures: a compact strip of numbers, App Store "ratings row" style.
  function figuresRow(list) {
    var stats = h("dl", "os-project-stats");
    list.forEach(function (f) {
      if (!f) return;
      var cell = h("div", "os-project-stat");
      cell.appendChild(h("dd", null, f.value));
      cell.appendChild(h("dt", null, f.key));
      stats.appendChild(cell);
    });
    return stats;
  }

  function sectionsInto(main, w) {
    [["What it does", w.what], ["Why I built it", w.why], ["How it works", w.how]].forEach(function (s) {
      if (!s[1] || (Array.isArray(s[1]) && !s[1].length)) return;
      var sec = h("section", "os-project-section");
      sec.appendChild(h("h4", "os-project-h", s[0]));
      if (Array.isArray(s[1])) {
        var ul = h("ul", "os-project-bullets");
        s[1].forEach(function (line) { ul.appendChild(h("li", null, line)); });
        sec.appendChild(ul);
      } else sec.appendChild(h("p", null, s[1]));
      main.appendChild(sec);
    });
  }

  // Width / height of a gallery image, or 0 when unknown.
  function galleryRatio(g) {
    var w = +g.width, hgt = +g.height;
    return w > 0 && hgt > 0 ? w / hgt : 0;
  }

  // Screenshots that scroll sideways: boxes sized from width/height before load (first 3 eager),
  // wide/mac/panel frames fit the column, a fade and chevrons when it overflows, click to enlarge.
  function buildGallery(list, item, rec) {
    var shots = list.filter(function (g) { return g && g.src; });
    var wrap = h("div", "os-gallery-wrap");
    var strip = h("div", "os-gallery" + (shots.length > 1 ? " is-multi" : ""), null,
      { role: "region", tabindex: "0", "aria-label": "Screenshots of " + plain(item.title) });
    shots.forEach(function (g, i) {
      var frame = /^(phone|wide|mac|panel)$/.test(g.frame) ? g.frame : "wide";
      var fig = h("figure", "os-gallery-item", null, { "data-frame": frame });
      var ar = galleryRatio(g);
      if (ar) fig.style.setProperty("--ar", ar.toFixed(4));
      else fig.classList.add("is-unsized");
      var open = h("button", "os-gallery-shot", null, { type: "button", "aria-label": "Show larger" + (g.alt ? ": " + g.alt : "") });
      var img = h("img", null, null, { src: g.src, alt: g.alt || "", loading: i < 3 ? "eager" : "lazy", decoding: "async" });
      if (g.width) img.setAttribute("width", g.width);
      if (g.height) img.setAttribute("height", g.height);
      open.appendChild(img);
      open.addEventListener("click", function () { openLightbox(rec, shots, i, open); });
      fig.appendChild(open);
      if (g.caption) fig.appendChild(h("figcaption", null, g.caption));
      strip.appendChild(fig);
    });
    var prev = h("button", "os-gallery-nav os-gallery-nav--prev", null, { type: "button", "aria-label": "Previous screenshots", tabindex: "-1" });
    var next = h("button", "os-gallery-nav os-gallery-nav--next", null, { type: "button", "aria-label": "Next screenshots", tabindex: "-1" });
    prev.innerHTML = CHEVRON_LEFT; next.innerHTML = CHEVRON_RIGHT;   // constant SVG
    function page(d) { strip.scrollBy({ left: d * strip.clientWidth * 0.8, behavior: reduced() ? "auto" : "smooth" }); }
    prev.addEventListener("click", function () { page(-1); });
    next.addEventListener("click", function () { page(1); });
    function update() {
      var max = strip.scrollWidth - strip.clientWidth;
      var atStart = strip.scrollLeft <= 2, atEnd = strip.scrollLeft >= max - 2;
      wrap.classList.toggle("has-prev", max > 2 && !atStart);
      wrap.classList.toggle("has-next", max > 2 && !atEnd);
    }
    strip.addEventListener("scroll", update, { passive: true });
    strip.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      page(e.key === "ArrowRight" ? 1 : -1);
    });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(update);
      ro.observe(strip);
      if (rec) rec.observers.push(ro);
    }
    requestAnimationFrame(update);
    wrap.appendChild(strip);
    wrap.appendChild(prev);
    wrap.appendChild(next);
    return wrap;
  }

  var CHEVRON_LEFT = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEVRON_RIGHT = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CLOSE_X = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M4 4l8 8m0-8-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  // A screenshot shown large inside its window (Preview only opens documents). Esc, the close
  // button or a click on the backdrop closes it; arrow keys step through the strip.
  function openLightbox(rec, shots, index, opener) {
    if (!rec || !rec.alive) return;
    if (rec.lightbox) rec.lightbox.close(true);
    var i = index;
    var bar = rec.el.querySelector(".os-titlebar");
    var box = h("div", "os-lightbox", null, { role: "dialog", "aria-modal": "true", "aria-label": "Screenshot", tabindex: "-1" });
    box.style.top = (bar ? bar.offsetHeight : 38) + "px";
    var stage = h("div", "os-lightbox-stage");
    var img = h("img", "os-lightbox-img", null, { alt: "", decoding: "async" });
    stage.appendChild(img);
    var cap = h("p", "os-lightbox-cap", null, { "aria-live": "polite" });
    var close = h("button", "os-lightbox-btn os-lightbox-close", null, { type: "button", "aria-label": "Close" });
    close.innerHTML = CLOSE_X;
    var prev = h("button", "os-lightbox-btn os-lightbox-prev", null, { type: "button", "aria-label": "Previous screenshot" });
    var next = h("button", "os-lightbox-btn os-lightbox-next", null, { type: "button", "aria-label": "Next screenshot" });
    prev.innerHTML = CHEVRON_LEFT; next.innerHTML = CHEVRON_RIGHT;
    prev.hidden = next.hidden = shots.length < 2;
    box.appendChild(stage); box.appendChild(cap); box.appendChild(close); box.appendChild(prev); box.appendChild(next);
    function show(n) {
      i = (n + shots.length) % shots.length;
      var g = shots[i];
      img.src = g.src;
      img.alt = g.alt || "";
      box.setAttribute("data-frame", g.frame || "wide");
      cap.textContent = (g.caption ? g.caption + "  " : "") + (shots.length > 1 ? (i + 1) + " of " + shots.length : "");
    }
    function shut(quiet) {
      if (!box.parentNode) return;
      box.parentNode.removeChild(box);
      rec.lightbox = null;
      if (!quiet && opener && opener.isConnected) opener.focus({ preventScroll: true });
    }
    close.addEventListener("click", function () { shut(false); });
    prev.addEventListener("click", function () { show(i - 1); });
    next.addEventListener("click", function () { show(i + 1); });
    box.addEventListener("click", function (e) { if (e.target === box || e.target === stage) shut(false); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(false); }
      else if (shots.length > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); show(i + (e.key === "ArrowRight" ? 1 : -1)); }
      else if (e.key === "Tab") {                // keep focus inside
        var f = [close, prev, next].filter(function (n) { return !n.hidden; });
        var at = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    rec.lightbox = { close: shut };
    show(i);
    rec.el.appendChild(box);
    close.focus({ preventScroll: true });
  }

  // Sidebar links: an outside page, the source, and the full page on this site, unless an action
  // already opens the same address.
  function projectLinks(item, acts) {
    var hrefs = {};
    (acts && acts.actions || []).forEach(function (a) { if (a.href) hrefs[a.href] = true; });
    var list = [];
    var internal = item.url && !/^https?:/i.test(item.url);
    if (item.url && !internal && !hrefs[item.url]) list.push({ text: "Read more", url: item.url, out: true });
    if (item.source && item.source.url && !hrefs[item.source.url]) list.push({ text: item.source.text || "Source", url: item.source.url, out: true });
    if (internal && !hrefs[item.url]) list.push({ text: "Open as a page", url: item.url, out: false });
    if (!list.length) return null;
    var ul = h("ul", "os-project-links");
    list.forEach(function (l) {
      var li = h("li");
      var a = h("a", "os-project-link", l.text + " ↗", { href: l.url });
      if (l.out) { a.target = "_blank"; a.rel = "noopener"; }
      li.appendChild(a);
      ul.appendChild(li);
    });
    return ul;
  }

  /* ───────────── Finder ───────────── */

  // Open the Finder (single instance) at a folder; push is true when the URL should change.
  function openFinder(folderId, push) {
    var id = S.byId[folderId] || folderId === S.root.id || locOf(folderId) ? folderId : S.root.id;
    var f = S.finder;
    if (f && f.rec.alive) {
      if (folderId && id !== f.loc) finderGo(id, push);
      else if (push) pushHash(folderHash(id));
      focusWindow(f.rec);
      return f.rec;
    }
    var rec = createWindow({ app: "finder", key: "finder", label: "Finder", title: S.root.name, tools: true });
    f = S.finder = { rec: rec, loc: id, history: [id], idx: 0, view: "icons", selected: null, rows: [] };
    rec.onClose = function () { S.finder = null; };
    buildFinderTools(f);
    rec.el.addEventListener("keydown", finderKey);
    renderFinder();
    if (push) pushHash(folderHash(id));
    focusInside(rec);
    return rec;
  }

  function locName(id) {
    var L = locOf(id);
    if (L) return L.path ? L.path.slice(L.path.lastIndexOf("/") + 1) : L.def.name || L.id;
    return id === S.root.id ? S.root.name : S.byId[id].name;
  }

  // Go to a folder, adding it to the Finder's own history (and the URL when push is set).
  function finderGo(id, push) {
    var f = S.finder;
    if (!f || (id !== S.root.id && !S.byId[id] && !locOf(id))) return;
    if (id !== f.loc) {
      f.history = f.history.slice(0, f.idx + 1);
      f.history.push(id);
      f.idx = f.history.length - 1;
      f.loc = id;
      f.selected = null;
      f.navAt = Date.now();
      renderFinder();
    }
    if (push) pushHash(folderHash(id));
  }

  // Back (-1) or forward (+1) through the Finder's history.
  function finderStep(d) {
    var f = S.finder, to = f.idx + d;
    if (to < 0 || to >= f.history.length) return;
    f.idx = to;
    f.loc = f.history[to];
    f.selected = null;
    f.navAt = Date.now();
    pushHash(folderHash(f.loc));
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
    // Documents is a top-level location of its own; project folders sit under Coding Projects.
    var L = locOf(f.loc), trail;
    if (L) {                                  // a nested location: one part per level
      trail = [L.id];
      (L.path ? L.path.split("/") : []).forEach(function (seg, i, all) { trail.push(locId(L.id, all.slice(0, i + 1).join("/"))); });
    } else trail = f.loc === S.root.id || isTopLevel(f.loc) ? [f.loc] : [S.root.id, f.loc];
    f.rec.el.setAttribute("data-loc", L ? L.id : "");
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
    var f = S.finder, L = locOf(f.loc);
    f.locView = null;
    if (L) {
      f.locView = L.def.view(L.path) || null;   // null: still loading
      return f.locView ? f.locView.rows || [] : [];
    }
    if (f.loc === S.root.id) {
      return S.folders.filter(function (folder) { return !isTopLevel(folder.id); }).map(function (folder) {
        return {
          key: "folder:" + folder.id, kind: "folder", name: folder.name,
          meta: plural(folder.items.length, "item"),
          detail: folder.note || plural(folder.items.length, "item") + " in this folder.",
          icon: folderIcon,
          open: function () { finderGo(folder.id, true); }
        };
      });
    }
    var folder = S.byId[f.loc];
    if (folder.type === "documents") {
      return folder.items.map(function (entry) {
        return {
          key: entry.key, kind: "doc", name: entry.item.title,
          meta: docMeta(entry.item),
          detail: entry.item.description || "",
          icon: function () { return docIcon(entry); },
          open: function () { openDoc(entry.slug, true); }
        };
      });
    }
    return folder.items.map(function (entry) {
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
    var L = locOf(f.loc), v = f.locView;
    var note = L ? "" : f.loc === S.root.id ? S.root.note : S.byId[f.loc].note;
    if (note) main.appendChild(h("p", "os-finder-note", note));
    if (L && !v) {                            // the location's tree is loading: re-render when it lands
      var loc = f.loc;
      main.appendChild(h("p", "os-finder-loading", "Loading…", { role: "status" }));
      L.def.load(function () { if (S.finder === f && f.rec.alive && f.loc === loc) renderFinder(); });
    }
    if (v && v.header) main.appendChild(v.header);
    if (v && v.empty && !f.rows.length) main.appendChild(v.empty);
    else if (!L || v) main.appendChild(f.view === "list" ? buildList(f) : buildGrid(f));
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

  // Top-level locations: Coding Projects (the root) and the Documents folder. Project folders
  // (Apps, AI & automation, _Other) live inside Coding Projects and are not listed here.
  function isTopLevel(id) { return (!!S.byId[id] && S.byId[id].type === "documents") || !!locations[id]; }

  function buildSidebar(f) {
    var nav = h("nav", "os-sidebar", null, { "aria-label": "Locations" });
    nav.appendChild(h("p", "os-sidebar-heading", "Locations"));
    var L = locOf(f.loc);
    var here = L ? L.id : f.loc === S.root.id || isTopLevel(f.loc) ? f.loc : S.root.id;   // inside Apps, Coding Projects stays lit
    var places = [S.root].concat(S.folders.filter(function (folder) { return isTopLevel(folder.id); }));
    locOrder.forEach(function (id) { places.push({ id: id, name: locations[id].name || id }); });
    places.forEach(function (loc) {
      var b = h("button", "os-sidebar-item", null, { type: "button", "data-folder": loc.id });
      b.appendChild(h("span", "os-icon-folder-sm"));
      b.appendChild(document.createTextNode(loc.name));
      if (loc.id === here) b.setAttribute("aria-current", "page");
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
    bar.appendChild(h("span", "os-statusbar-count", f.locView && f.locView.status ? f.locView.status : plural(f.rows.length, "item")));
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

  // The site's favicon mark: a dark tile with an R and the red square.
  var LOGO_SVG = '<svg viewBox="0 0 64 64" width="16" height="16" aria-hidden="true">' +
    '<rect width="64" height="64" rx="12" fill="#121212"/>' +
    '<text x="29" y="46" font-family="Helvetica,Arial,sans-serif" font-weight="700" font-size="38" fill="#f5f5f2" text-anchor="middle">R</text>' +
    '<rect x="46" y="38" width="8" height="8" fill="#ff5a52"/></svg>';

  function menuButton(label, onClick) {
    var b = h("button", "os-menubar-item", label, { type: "button" });
    b.addEventListener("click", onClick);
    return b;
  }

  function buildMenubar() {
    var bar = h("div", "os-menubar");
    var left = h("div", "os-menubar-left");
    // The active window's name is still tracked, but no longer shown: the bar reads logo, name, menus.
    S.appLabel = h("span", "os-menubar-app", "Finder");
    var logo = h("span", "os-menubar-logo", null, { "aria-hidden": "true" });
    logo.innerHTML = LOGO_SVG;                  // constant markup from this file, not data
    left.appendChild(logo);
    left.appendChild(h("span", "os-menubar-brand", "Rohan Patel"));
    left.appendChild(menuButton("Projects", function () { openFinder(S.root.id, true); }));
    S.menuLeft = left;
    addContactMenu();
    var right = h("div", "os-menubar-right");
    // Spotlight: hidden until os-spotlight.js registers the overlay.
    S.spotBtn = h("button", "os-menubar-item os-menubar-spot", null, {
      type: "button", "aria-label": "Spotlight search", title: "Spotlight (Ctrl+Space)",
      "aria-keyshortcuts": "Control+Space Meta+K Control+K", "aria-haspopup": "dialog"
    });
    S.spotBtn.innerHTML = ICON_SEARCH;           // constant markup from this file
    S.spotBtn.hidden = !spotlight;
    S.spotBtn.addEventListener("click", function () { toggleSpotlight(); });
    right.appendChild(S.spotBtn);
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
    locOrder.forEach(function (id) {          // nested locations (the Second brain) after the folders
      var b = h("button", "os-desktop-icon", null, { type: "button", "data-folder": id });
      b.appendChild(h("span", "os-icon-folder"));
      b.appendChild(h("span", "os-desktop-icon-label", locations[id].name || id));
      b.addEventListener("click", function () { selectDesktopIcon(b); openFinder(id, true); });
      b.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); openFinder(id, true); }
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

  // Registered apps by def.order; without one an app's order is (registration index + 1) x 10,
  // so Contact, Terminal, Photos are 10, 20, 30. Ties keep registration order.
  function dockOrder() {
    return appOrder.map(function (name, i) {
      var o = apps[name].order;
      return { name: name, i: i, o: typeof o === "number" ? o : (i + 1) * 10 };
    }).sort(function (a, b) { return a.o - b.o || a.i - b.i; }).map(function (x) { return x.name; });
  }

  // Finder, then registered apps marked dock:true, then GitHub.
  function buildDock() {
    if (!S.dock) return;
    clear(S.dock);
    var finder = dockItem("button", "finder", "Finder", ICON_FINDER);
    finder.addEventListener("click", function () { openApp("finder"); });
    S.dock.appendChild(finder);
    dockOrder().forEach(function (name) {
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

  /* The dock rests small, swells under the pointer, and tucks away while any window is open. A pill
     stays at the bottom edge. The dock comes back when the pointer stays a moment in the lower part of
     the desktop, on a tap there, or on keyboard focus. On a bare desktop it stays out. */

  var DOCK_REACH = 96, DOCK_GROW = 0.55;       // how far the swell spreads (px) and how big it gets
  var DOCK_NEAR = 96, DOCK_NEAR_COVERED = 22;  // how far up the pointer calls it (px); less when a window is in the way
  var DOCK_WAIT = 220, DOCK_WAIT_COVERED = 320, DOCK_LEAVE = 600, DOCK_PEEK = 2600;   // ms

  function swellDock(x) {
    var items = S.dock.querySelectorAll(".os-dock-item"), reach = DOCK_REACH * screenZoom();
    var mid = Array.prototype.map.call(items, function (n) { var r = n.getBoundingClientRect(); return r.left + r.width / 2; });
    Array.prototype.forEach.call(items, function (n, i) {
      var near = x == null ? 0 : Math.max(0, 1 - Math.abs(x - mid[i]) / reach);
      if (near) n.style.setProperty("--s", (1 + DOCK_GROW * Math.sin(near * Math.PI / 2) * near).toFixed(3));
      else n.style.removeProperty("--s");
    });
  }

  function dockCovered() {
    var d = S.dock, l = d.offsetLeft - d.offsetWidth / 2, r = l + d.offsetWidth, t = d.offsetTop;
    return S.wins.some(function (w) {
      var e = w.el;
      return !w.minimized && e.offsetTop + e.offsetHeight > t && e.offsetLeft < r && e.offsetLeft + e.offsetWidth > l;
    });
  }

  function tuckDock() {
    if (!S.dock || !desktopSize()) return;
    var busy = dockCovered() || (!S.dockPeek && S.wins.some(function (w) { return !w.minimized; }));
    var tuck = busy && !S.dockHeld && !S.dock.querySelector(":focus-visible");
    S.dock.classList.toggle("is-tucked", tuck);
    S.dockPill.classList.toggle("is-shown", tuck);
  }

  // The wait runs from when the pointer arrives (or leaves); passing through does not call the dock.
  function holdDock(on, wait) {
    if (S.dockTimer && S.dockWant === on) return;
    clearTimeout(S.dockTimer);
    S.dockTimer = 0;
    if (!!S.dockHeld === on) return;
    S.dockWant = on;
    S.dockTimer = setTimeout(function () { S.dockTimer = 0; S.dockHeld = on; tuckDock(); }, wait);
  }

  // Show the dock for a moment, so a visitor knows it is there.
  function peekDock() {
    clearTimeout(S.dockPeek);
    S.dockPeek = setTimeout(function () { S.dockPeek = 0; tuckDock(); }, DOCK_PEEK);
    tuckDock();
  }

  function wireDock() {
    var frame = 0, x = null;
    function swell(at) {
      x = at;
      if (!frame) frame = requestAnimationFrame(function () { frame = 0; swellDock(x); });
    }
    S.dock.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" && !reduced()) swell(e.clientX); });
    S.dock.addEventListener("pointerleave", function () { swell(null); });
    S.dock.addEventListener("click", function (e) {
      var icon = !reduced() && e.target.closest(".os-dock-item") && e.target.closest(".os-dock-item").querySelector(".os-dock-icon");
      if (icon && icon.animate) icon.animate([{ transform: "none" }, { transform: "translateY(-32%)", easing: "ease-in" }, { transform: "none" }, { transform: "translateY(-10%)", easing: "ease-in" }, { transform: "none" }], { duration: 560, easing: "ease-out" });
    });
    function near(e) {
      if (e.buttons && e.type === "pointermove") { if (!S.dockHeld) holdDock(false); return; }   // dragging a window
      var r = S.desktop.getBoundingClientRect(), z = screenZoom(), half = S.dock.offsetWidth / 2 + 24;
      var up = (r.bottom - e.clientY) / z, off = Math.abs(e.clientX - r.left - r.width / 2) / z;
      var covered = dockCovered(), shown = !S.dock.classList.contains("is-tucked");
      var reach = shown ? S.dock.offsetHeight + 36 : covered ? DOCK_NEAR_COVERED : DOCK_NEAR;
      var on = off < half + (shown ? 0 : 60) && up < reach;
      holdDock(on, !on ? DOCK_LEAVE : covered ? DOCK_WAIT_COVERED : DOCK_WAIT);
    }
    S.desktop.addEventListener("pointermove", near);
    S.desktop.addEventListener("pointerdown", near);
    S.desktop.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") holdDock(false, DOCK_LEAVE); });
    S.dock.addEventListener("focusin", tuckDock);
    S.dock.addEventListener("focusout", function () { setTimeout(tuckDock, 0); });
    // Windows move, resize, open, close and minimize in many places; watching them covers all of it.
    S.dockObs = new MutationObserver(tuckDock);
    S.dockObs.observe(S.desktop, { childList: true });
  }

  function updateDock() {
    if (!S.dock) return;
    syncWindowItems();
    Array.prototype.forEach.call(S.dock.querySelectorAll(".os-dock-item:not(.os-dock-item--window)"), function (item) {
      var name = item.getAttribute("data-app");
      var running = S.wins.some(function (w) { return w.app === name; });
      item.classList.toggle("is-running", running);
    });
    tuckDock();
  }

  /* ───────────── global events ───────────── */

  // Esc closes the active window, except the Finder. Works from inside inputs too, but only for
  // focus inside the desktop screen and while the OS is showing. A component that handles Esc itself
  // and stops it (the Photos viewer) never reaches here.
  function onKeyDown(e) {
    if (!S.live || !docEl.classList.contains("os-on") || e.defaultPrevented) return;
    if (isSpotlightKey(e)) { e.preventDefault(); toggleSpotlight(); return; }
    if (e.key !== "Escape") return;
    var a = S.active;
    if (a && a.app !== "finder" && S.screen.contains(e.target)) { e.preventDefault(); closeWindow(a); return; }
    if (docEl.classList.contains("os-expanded")) { e.preventDefault(); setExpanded(false); }
  }

  // Ctrl+Space (Cmd+Space belongs to macOS, so it rarely arrives) or Cmd/Ctrl+K, while focus is on
  // the desktop or on the page itself (never in a field outside the desktop).
  function isSpotlightKey(e) {
    if (!spotlight || e.altKey || e.shiftKey) return false;
    var mod = e.metaKey || e.ctrlKey;
    if (!mod || !(e.key === " " || e.code === "Space" || e.key === "k" || e.key === "K")) return false;
    var t = e.target;
    if (S.screen.contains(t) || t === document.body || t === docEl) return true;
    return !(t.closest && t.closest("input, textarea, select, [contenteditable]"));
  }

  function toggleSpotlight() {
    if (!spotlight || !S.live) return;
    if (typeof spotlight.toggle === "function") safe(spotlight.toggle);
    else if (spotlight.isOpen && spotlight.isOpen()) safe(spotlight.close);
    else safe(spotlight.open);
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
      peekDock();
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

  // A glass notification that slides in from the right edge, like the Mac's, telling how to leave full
  // view. It stays until dismissed (then it does not come back this visit) and never takes focus.
  function showNotice() {
    hideNotice();
    var n = h("div", "os-notice", null, { role: "group", "aria-label": "Notification" });
    var head = h("div", "os-notice-head");
    var icon = h("span", "os-notice-icon", null, { "aria-hidden": "true" });
    icon.innerHTML = ICON_FINDER;
    head.appendChild(icon);
    head.appendChild(h("span", "os-notice-app", "Full view"));
    head.appendChild(h("span", "os-notice-when", "now", { "aria-hidden": "true" }));
    n.appendChild(head);
    n.appendChild(h("p", "os-notice-title", "Press Esc to leave"));
    n.appendChild(h("p", "os-notice-body", "The front window closes first, then full view."));
    var ok = h("button", "os-notice-btn", "Dismiss", { type: "button" });
    ok.addEventListener("click", function () {
      S.noticeSeen = true;
      var t = S.active || (S.finder && S.finder.rec.alive ? S.finder.rec : null);
      if (t) focusWindow(t);
      else {
        var icon = S.desktop.querySelector(".os-desktop-icon");
        if (icon) icon.focus({ preventScroll: true });
      }
      hideNotice(true);
    });
    n.appendChild(ok);
    S.screen.appendChild(n);
    S.notice = n;
    clearTimeout(S.srTimer);
    S.srTimer = setTimeout(function () {
      if (S.sr) S.sr.textContent = "Full view. Esc closes the front window, then exits full view.";
    }, 100);
  }

  function hideNotice(slide) {
    clearTimeout(S.srTimer);
    if (S.sr) S.sr.textContent = "";
    var n = S.notice;
    S.notice = null;
    if (!n) return;
    function gone() { if (n.parentNode) n.parentNode.removeChild(n); }
    if (!slide || reduced()) { gone(); return; }
    n.inert = true;
    n.classList.add("is-leaving");           // slides back out to the right
    setTimeout(gone, 320);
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
    if (!docEl.classList.contains("os-on") || !screen || !ensureData()) return;
    S.screen = screen;
    clear(screen);
    screen.appendChild(buildMenubar());
    S.desktop = h("div", "os-desktop");
    S.desktop.appendChild(buildDesktopIcons());
    S.dock = h("div", "os-dock");
    S.desktop.appendChild(S.dock);
    S.dockPill = h("div", "os-dock-pill", null, { "aria-hidden": "true" });
    S.desktop.appendChild(S.dockPill);
    wireDock();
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
    peekDock();
    var route = parseHash(location.hash) || { kind: "folder", id: S.root.id };   // an unknown hash shows the root
    S.navN = navIndex(history.state);
    if (!history.state || typeof history.state.osn !== "number") history.replaceState({ osn: S.navN }, "", currentUrl());
    canonicalise(route);
    S.lastHash = location.hash;
    quietly(function () { applyRoute(route, true); });   // page load must not pull focus into the desktop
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
