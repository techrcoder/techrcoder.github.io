/* os-phone.js — owner: lane L6 phone (RohanOS one-pass build).
   Phone view: an iPhone-style home screen in [data-os-phone] whenever the desktop media query
   (OS.media) does not match (phones, tablets, touch laptops, small windows), and full-screen
   sheets for projects, documents, photos, demos and contact. The plain .projects-fallback list
   stays one tap away ("List view"); without JavaScript it is all a visitor sees.
   Contract: .claude/plans/rohanos-build.md. Engine API: assets/js/os.js (read its header).

   History: every sheet pushes an entry ({osp: depth}, URL = OS.hashFor(target) when the sheet has
   a route); closing a pushed sheet goes back, so the phone's back gesture closes sheets too. A deep
   link opens its sheet on activation without pushing. Nothing is stored: the List view choice lives
   in memory. Data goes into the DOM with textContent; innerHTML only for constant SVG below and for
   the site-owned _details html (as the engine does). */
(function () {
  "use strict";
  var OS = window.OS, docEl = document.documentElement;
  if (!OS || !OS.util) return;
  var U = OS.util, h = U.h, clear = U.clear, plain = U.plain;

  var root, list, mq;
  var P = { active: false, built: false, view: "home", stack: [], seq: 0, pendingAll: false, listBtn: null, homeBtn: null };

  /* ───────────── constant icons (trusted SVG, not data) ───────────── */

  var SVG = {
    photos: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" rx="14" fill="#fff"/>' +
      '<g transform="translate(30 30)" opacity=".92"><ellipse rx="6" ry="12" cy="-9" fill="#fbbc05"/><ellipse rx="6" ry="12" cy="-9" fill="#ff8a00" transform="rotate(45)"/>' +
      '<ellipse rx="6" ry="12" cy="-9" fill="#ea4335" transform="rotate(90)"/><ellipse rx="6" ry="12" cy="-9" fill="#c2185b" transform="rotate(135)"/>' +
      '<ellipse rx="6" ry="12" cy="-9" fill="#7b4dd6" transform="rotate(180)"/><ellipse rx="6" ry="12" cy="-9" fill="#3d7cf0" transform="rotate(225)"/>' +
      '<ellipse rx="6" ry="12" cy="-9" fill="#1fb5c8" transform="rotate(270)"/><ellipse rx="6" ry="12" cy="-9" fill="#34a853" transform="rotate(315)"/></g></svg>',
    documents: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" rx="14" fill="#fff"/>' +
      '<path d="M11 19a4 4 0 014-4h10l4 4h16a4 4 0 014 4v18a4 4 0 01-4 4H15a4 4 0 01-4-4z" fill="#1a8cff"/>' +
      '<path d="M11 25a4 4 0 014-4h30a4 4 0 014 4v16a4 4 0 01-4 4H15a4 4 0 01-4-4z" fill="#5cb3ff"/></svg>',
    demos: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><defs><linearGradient id="osp-g-demo" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#7d7aff"/><stop offset="1" stop-color="#4b3fd8"/></linearGradient></defs><rect width="60" height="60" rx="14" fill="url(#osp-g-demo)"/>' +
      '<rect x="13" y="16" width="34" height="24" rx="4" fill="none" stroke="#fff" stroke-width="3"/><path d="M26 23l9 5-9 5z" fill="#fff"/>' +
      '<path d="M22 46h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
    contact: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><defs><linearGradient id="osp-g-mail" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#5fc6ff"/><stop offset="1" stop-color="#1a7cf5"/></linearGradient></defs><rect width="60" height="60" rx="14" fill="url(#osp-g-mail)"/>' +
      '<rect x="12" y="18" width="36" height="25" rx="4" fill="#fff"/><path d="M13 20l17 13 17-13" fill="none" stroke="#1a7cf5" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    brain: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><defs><linearGradient id="osp-g-brain" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#3a3c44"/><stop offset="1" stop-color="#16171b"/></linearGradient></defs><rect width="60" height="60" rx="14" fill="url(#osp-g-brain)"/>' +
      '<path d="M12 20a3 3 0 013-3h9l3.5 3.5H45a3 3 0 013 3V41a3 3 0 01-3 3H15a3 3 0 01-3-3z" fill="#8e9099"/>' +
      '<path d="M12 25a3 3 0 013-3h30a3 3 0 013 3v16a3 3 0 01-3 3H15a3 3 0 01-3-3z" fill="#d9dbe1"/>' +
      '<path d="M20 30h14M20 35h20" stroke="#6b6e78" stroke-width="2.4" stroke-linecap="round"/><rect x="40" y="27" width="5" height="5" fill="#ff5a52"/></svg>',
    close: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 12 20" width="10" height="17" aria-hidden="true" focusable="false"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chev: '<svg viewBox="0 0 8 14" width="7" height="12" aria-hidden="true" focusable="false"><path d="M1.5 1.5L6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function svg(cls, key) { var s = h("span", cls); s.innerHTML = SVG[key]; return s; }   // constant SVG only
  function btn(cls, text, label) {
    var b = h("button", cls, text, { type: "button" });
    if (label) b.setAttribute("aria-label", label);
    return b;
  }
  function itemTitle(item) { return plain(item.title); }
  function folderLabel(name) { return plain(name).replace(/^_+/, ""); }
  function img(src, alt, w, ht, cls) {
    var i = h("img", cls || null, null, { src: src, alt: alt || "", loading: "lazy", decoding: "async" });
    if (w) i.setAttribute("width", w);
    if (ht) i.setAttribute("height", ht);
    return i;
  }

  function findEntry(folderId, slug) {
    var fs = OS.folders();
    for (var i = 0; i < fs.length; i++) if (fs[i].id === folderId)
      for (var j = 0; j < fs[i].items.length; j++) if (fs[i].items[j].slug === slug) return fs[i].items[j];
    return null;
  }
  function docsFolder() {
    var fs = OS.folders();
    for (var i = 0; i < fs.length; i++) if (fs[i].type === "documents") return fs[i];
    return null;
  }
  function findDoc(slug) {
    var d = OS.docs();
    for (var i = 0; i < d.length; i++) if (d[i].slug === slug) return d[i];
    return null;
  }
  function albums() { var d = OS.data(); return (d && d.photos && d.photos.albums) || []; }
  function findAlbum(id) { var a = albums(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }

  // The project's icon image (its icon block, else the scene icon), or as a last resort a monogram
  // tile in one of 8 hues, chosen as on the desktop so same-letter projects differ.
  function projectIcon(entry, cls) {
    var box = h("span", cls), it = entry.item, ic = U.iconOf ? U.iconOf(it) : (it.icon && it.icon.src ? it.icon : null);
    if (ic) box.appendChild(img(ic.src, "", ic.width, ic.height));
    else {
      var letter = (plain(it.title).match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase();
      box.appendChild(h("span", "osp-tile", letter, { "data-hue": U.tileHue ? U.tileHue(entry) : entry.idx % 8 }));
    }
    return box;
  }

  function docIcon(entry, cls) {
    var box = h("span", cls), it = entry.item;
    if (it.thumb && it.thumb.src) box.appendChild(img(it.thumb.src, ""));
    else box.appendChild(h("span", "osp-docglyph", it.kind === "images" || it.kind === "image" ? "IMG" : "PDF"));
    return box;
  }

  /* ───────────── home screen ───────────── */

  function buildHome() {
    var home = h("div", "osp-home");
    var top = h("div", "osp-home-top");
    top.appendChild(h("h2", "osp-home-title", "RohanOS"));
    P.listBtn = btn("osp-switch", "List view", "Show the projects as a list");
    P.listBtn.addEventListener("click", function () { setView("list", true); });
    top.appendChild(P.listBtn);
    home.appendChild(top);

    OS.folders().forEach(function (f) {
      if (f.type === "documents" || !f.items.length) return;
      var sec = h("section", "osp-sec", null, { "aria-label": folderLabel(f.name) });
      sec.appendChild(h("h3", "osp-sec-label", folderLabel(f.name)));
      var grid = h("ul", "osp-grid");
      f.items.forEach(function (entry) {
        var li = h("li");
        var title = itemTitle(entry.item);
        var b = btn("osp-app", null, title + (entry.item.status ? ", " + plain(entry.item.status) : ""));
        b.appendChild(projectIcon(entry, "osp-icon"));
        b.appendChild(h("span", "osp-app-label", title, { "aria-hidden": "true" }));
        b.addEventListener("click", function () { openSheet({ kind: "project", folder: entry.folderId, slug: entry.slug }, b); });
        li.appendChild(b);
        grid.appendChild(li);
      });
      sec.appendChild(grid);
      home.appendChild(sec);
    });

    // Archive: nested Finder locations (the Second brain, under its short name), Jarvis and Music.
    var locs = OS.locations ? OS.locations().filter(function (l) { return typeof l.phone === "function"; }) : [];
    var arch = [];
    locs.forEach(function (l) {
      arch.push([l.short || l.name, svg("osp-icon", "brain"), { kind: "loc", id: l.id, path: "" }]);
    });
    if (jarvisReady()) {
      var ji = h("span", "osp-icon");
      ji.appendChild(img(window.OSJarvis.iconSrc, "", 256, 256));
      arch.push([window.OSJarvis.title || "Jarvis", ji, { kind: "app", name: "jarvis" }]);
    }
    if (musicReady()) {
      var mi = h("span", "osp-icon");
      mi.innerHTML = window.OSMusic.icon;            // constant SVG from os-music.js
      arch.push([window.OSMusic.title, mi, { kind: "app", name: "music" }]);
    }
    if (arch.length) {
      var sec = h("section", "osp-sec", null, { "aria-label": "Archive" });
      sec.appendChild(h("h3", "osp-sec-label", "Archive"));
      var ag = h("ul", "osp-grid");
      arch.forEach(function (a) {
        var li = h("li"), b = btn("osp-app", null, a[0]);
        b.appendChild(a[1]);
        b.appendChild(h("span", "osp-app-label", a[0], { "aria-hidden": "true" }));
        b.addEventListener("click", function () { openSheet(a[2], b); });
        li.appendChild(b);
        ag.appendChild(li);
      });
      sec.appendChild(ag);
      home.appendChild(sec);
    }

    var dock = h("ul", "osp-dock", null, { "aria-label": "Dock" });
    [["photos", "Photos", { kind: "app", name: "photos" }],
     ["documents", "Documents", { kind: "documents" }],
     ["demos", "Demos", { kind: "demos" }],
     ["contact", "Contact", { kind: "app", name: "contact" }]].forEach(function (d) {
      var li = h("li");
      var b = btn("osp-app osp-app--dock", null, d[1]);
      b.appendChild(svg("osp-icon", d[0]));
      b.appendChild(h("span", "osp-app-label", d[1], { "aria-hidden": "true" }));
      b.addEventListener("click", function () { openSheet(d[2], b); });
      li.appendChild(b);
      dock.appendChild(li);
    });
    home.appendChild(dock);
    home.addEventListener("keydown", gridKeys);
    return home;
  }

  // Arrow keys move between icons: left/right in order, up/down to the nearest icon in the next row.
  function gridKeys(e) {
    var k = e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].indexOf(k) < 0) return;
    var all = Array.prototype.slice.call(root.querySelectorAll(".osp-app"));
    var i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var to = i;
    if (k === "ArrowLeft") to = Math.max(0, i - 1);
    else if (k === "ArrowRight") to = Math.min(all.length - 1, i + 1);
    else if (k === "Home") to = 0;
    else if (k === "End") to = all.length - 1;
    else {
      var r = all[i].getBoundingClientRect(), down = k === "ArrowDown", best = -1, bestD = Infinity, rowY = null;
      all.forEach(function (b, j) {
        var q = b.getBoundingClientRect();
        if (down ? q.top <= r.top + 4 : q.top >= r.top - 4) return;
        if (rowY !== null && Math.abs(q.top - rowY) > 4 && (down ? q.top > rowY : q.top < rowY)) return;
        var dx = Math.abs(q.left - r.left);
        if (rowY === null || (down ? q.top < rowY - 4 : q.top > rowY + 4)) { rowY = q.top; bestD = Infinity; }
        if (dx < bestD) { bestD = dx; best = j; }
      });
      if (best >= 0) to = best;
    }
    all[to].focus();
  }

  function setView(v, focus) {
    P.view = v;
    docEl.classList.toggle("osp-list", v === "list");
    if (!focus) return;
    if (v === "list" && P.homeBtn) P.homeBtn.focus();
    else if (v === "home" && P.listBtn) P.listBtn.focus();
  }

  /* ───────────── sheets ───────────── */

  function topSheet() { return P.stack[P.stack.length - 1] || null; }
  function baseUrl() { return location.pathname + location.search; }

  // The URL a sheet shows; null keeps the current one (Demos list, photo viewer).
  function urlFor(t) {
    var hash = "";
    if (t.kind === "documents") { var f = docsFolder(); hash = f ? OS.hashFor({ kind: "folder", id: f.id }) : ""; }
    else if (t.kind !== "demos" && t.kind !== "viewer") hash = OS.hashFor(t);
    return hash ? baseUrl() + hash : null;
  }

  // Any engine target (or OS.parse result) -> the sheet that shows it, or null.
  function toSheet(t) {
    if (!t) return null;
    switch (t.kind) {
      case "project": return findEntry(t.folder, t.slug) ? { kind: "project", folder: t.folder, slug: t.slug } : null;
      case "doc": return findDoc(t.slug) ? { kind: "doc", slug: t.slug } : null;
      case "folder": var df = docsFolder(); return df && t.id === df.id ? { kind: "documents" } : null;
      case "album": return findAlbum(t.id) ? { kind: "album", id: t.id } : null;
      case "page": return { kind: "page", id: t.id };
      case "script": case "demo": return OS.demo(t.name) ? { kind: "demo", name: t.name } : null;
      case "documents": case "demos": case "viewer": return t;
      case "loc": return OS.location && OS.location(t.id) ? { kind: "loc", id: t.id, path: t.path || "" } : null;
      case "app":
        var path = t.path || "";
        if (t.name === "contact") return { kind: "app", name: "contact" };
        if (t.name === "jarvis") return jarvisReady() ? { kind: "app", name: "jarvis", path: path } : null;
        if (t.name === "music") return musicReady() ? { kind: "app", name: "music", path: path } : null;
        if (t.name === "photos") return path ? toSheet({ kind: "album", id: path }) : { kind: "app", name: "photos" };
        if (t.name === "terminal") return /^run\//.test(path) ? toSheet({ kind: "demo", name: path.slice(4) }) : { kind: "demos" };
        if (t.name === "browser") return path ? { kind: "page", id: path } : null;
        if (t.name === "preview") return path ? toSheet({ kind: "doc", slug: path }) : { kind: "documents" };
    }
    return null;
  }

  // Open a sheet for target t. opener gets focus back on close. o.push false: a deep link (no new entry).
  function openSheet(t, opener, o) {
    t = toSheet(t);
    if (!t) return null;
    o = o || {};
    var sheet = makeSheet(t);
    sheet.opener = opener || document.activeElement;
    var below = topSheet();
    P.stack.push(sheet);
    docEl.classList.add("osp-lock");
    document.body.appendChild(sheet.el);
    fill(sheet);
    if (below) { below.el.classList.add("osp-under"); if (U.pauseVideos) U.pauseVideos(below.el); }
    if (!o.history) {
      var url = urlFor(t);
      if (o.push === false) history.replaceState(Object.assign({}, history.state, { osp: P.stack.length }), "", url || baseUrl());
      else { history.pushState({ osp: P.stack.length }, "", url || location.href); sheet.pushed = true; }
    } else sheet.pushed = true;
    sheet.el.focus({ preventScroll: true });
    return sheet;
  }

  // The shell: header (Back, title, tools, Close) and a body. Content comes from fill().
  function makeSheet(t) {
    var id = "osp-sheet-" + (++P.seq), below = topSheet();
    var el = h("div", "osp-sheet", null, { role: "dialog", "aria-modal": "true", "aria-labelledby": id, tabindex: "-1", "data-kind": t.kind });
    if (U.reduced()) el.classList.add("osp-still");
    var head = h("header", "osp-sheet-head");
    var indexed = P.directoryBtn && matchMedia("(max-width: 740px)").matches && !docEl.classList.contains("phone-launcher");
    var backLabel = below ? below.title : indexed ? "Projects" : "Home";
    var back = btn("osp-back", null, "Back to " + backLabel);
    back.appendChild(svg("osp-back-ico", "back"));
    back.appendChild(h("span", "osp-back-text", backLabel));
    var title = h("h2", "osp-sheet-title", "", { id: id });
    var tools = h("div", "osp-sheet-tools");
    var close = btn("osp-close", null, "Close");
    close.appendChild(svg("osp-close-ico", "close"));
    head.appendChild(back);
    head.appendChild(title);
    head.appendChild(tools);
    head.appendChild(close);
    var body = h("div", "osp-sheet-body");
    el.appendChild(head);
    el.appendChild(body);
    var sheet = { el: el, head: head, body: body, titleEl: title, tools: tools, target: t, title: "", cleanups: [], pushed: false };
    back.addEventListener("click", function () { closeSheet(sheet); });
    close.addEventListener("click", closeAll);
    el.addEventListener("keydown", function (e) { onSheetKey(e, sheet); });
    return sheet;
  }

  function setTitle(sheet, text) { sheet.title = text; sheet.titleEl.textContent = text; }

  function onSheetKey(e, sheet) {
    if (topSheet() !== sheet) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSheet(sheet); return; }
    if (e.key !== "Tab") return;
    var f = focusables(sheet.el);
    if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === sheet.el)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }

  function focusables(el) {
    return Array.prototype.filter.call(el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'),
      function (n) { return n.offsetParent !== null || n === document.activeElement; });
  }

  // Focus that leaves the top sheet (a click outside is impossible; this catches programmatic moves).
  function onFocusIn(e) {
    var s = topSheet();
    if (s && !s.el.contains(e.target)) s.el.focus({ preventScroll: true });
  }

  // Close the top sheet from the UI: go back when it pushed an entry (popstate removes it).
  function closeSheet(sheet) {
    if (topSheet() !== sheet) return;
    if (sheet.pushed) { history.back(); return; }
    removeTop();
    var s = topSheet();
    history.replaceState(Object.assign({}, history.state, { osp: P.stack.length }), "", (s && urlFor(s.target)) || baseUrl());
  }

  function closeAll() {
    var k = 0;
    P.stack.forEach(function (s) { if (s.pushed) k++; });
    if (k) { P.pendingAll = true; history.go(-k); return; }
    while (P.stack.length) removeTop();
    history.replaceState(Object.assign({}, history.state, { osp: 0 }), "", baseUrl());
  }

  // Remove the top sheet's DOM, run its cleanups, and give focus back.
  function removeTop(silent) {
    var s = P.stack.pop();
    if (!s) return;
    s.cleanups.forEach(function (fn) { try { fn(); } catch (err) { console.error("[os-phone]", err); } });
    s.el.remove();
    var under = topSheet();
    if (under) under.el.classList.remove("osp-under");
    else docEl.classList.remove("osp-lock");
    if (silent) return;
    var back = s.opener && s.opener.isConnected && s.opener.offsetParent !== null ? s.opener : under ? under.el : null;
    // A jump of several history steps can land where the opener is hidden (launcher or directory).
    if (!back && s.opener && s.opener !== document.body && P.directoryBtn) {
      back = docEl.classList.contains("phone-launcher") ? P.directoryBtn : root.querySelector(".phone-launch");
    }
    if (back) back.focus({ preventScroll: true });
  }

  // Going back to a filter URL such as #apps also names a section of the hidden fallback list, so
  // the browser drops focus after popstate. Give it back to the control that opened the sheet.
  // onPop sets P.refocus and clears it on every history step, so it never acts on a later one.
  function keepFocus() {
    var back = P.refocus;
    P.refocus = null;
    if (back && back.isConnected && !P.stack.length && document.activeElement === document.body) back.focus({ preventScroll: true });
  }

  function onPop(e) {
    if (!P.active) return;
    var had = P.stack.length;
    P.refocus = null;
    followHistory(e);
    if (had && !P.stack.length) P.refocus = document.activeElement;
  }

  function followHistory(e) {
    var st = e.state, d = st && typeof st.osp === "number" ? st.osp : null;
    if (d === null) {                    // an entry the phone did not write: a typed hash, an anchor, the desktop's
      var t = toSheet(OS.parse(location.hash));
      while (P.stack.length) removeTop();
      openDeep(t);
      return;
    }
    while (P.stack.length > d) removeTop();
    if (P.pendingAll) {
      P.pendingAll = false;
      if (P.stack.length) { while (P.stack.length) removeTop(); history.replaceState(Object.assign({}, st, { osp: 0 }), "", baseUrl()); }
      return;
    }
    if (P.stack.length < d) {            // forward: reopen what the URL names
      var t2 = toSheet(OS.parse(location.hash));
      if (t2 && P.stack.length === d - 1) openSheet(t2, null, { history: true });
    }
  }

  /* ───────────── sheet content ───────────── */

  function fill(sheet) {
    var t = sheet.target;
    switch (t.kind) {
      case "project": return fillProject(sheet, findEntry(t.folder, t.slug));
      case "documents": return fillDocuments(sheet);
      case "doc": return fillDoc(sheet, findDoc(t.slug));
      case "album": return fillAlbum(sheet, findAlbum(t.id));
      case "viewer": return fillViewer(sheet, t);
      case "demos": return fillDemos(sheet);
      case "demo": return fillDemo(sheet, t.name);
      case "page": return fillPage(sheet, t.id);
      case "app": return t.name === "contact" ? fillContact(sheet) : t.name === "jarvis" ? fillMounted(sheet, t, window.OSJarvis) :
        t.name === "music" ? fillMounted(sheet, t, window.OSMusic) : fillPhotos(sheet);
      case "loc": return fillLoc(sheet, t);
    }
  }

  // A nested location (the Second brain): its own script fills the sheet; folders and files open
  // as further sheets, so Back walks up the tree.
  function fillLoc(sheet, t) {
    var def = OS.location(t.id);
    setTitle(sheet, def.name || t.id);
    def.phone({
      body: sheet.body, path: t.path || "",
      setTitle: function (text) { setTitle(sheet, String(text)); },
      open: function (target, opener) { return openSheet(target, opener); },
      rows: rows, note: note
    });
  }

  // Jarvis (os-jarvis.js) and Music (os-music.js): the desktop app's mount, run in a sheet with the phone ctx.
  function jarvisReady() { return !!(window.OSJarvis && typeof window.OSJarvis.mount === "function"); }
  function musicReady() { return !!(window.OSMusic && typeof window.OSMusic.mount === "function"); }
  function fillMounted(sheet, t, app) {
    setTitle(sheet, app.title);
    sheet.body.classList.add("osp-sheet-body--flush");
    try {
      var c = app.mount(sheet.body, makeCtx(sheet, null), { path: t.path || "" });
      if (typeof c === "function") sheet.cleanups.push(c);
    } catch (err) {
      console.error("[os-phone] " + app.title + " failed:", err);
      sheet.body.appendChild(note(app.title + " could not start."));
    }
  }

  function makeCtx(sheet, item) {
    return {
      host: "phone", data: OS.data(), item: item || null, reduced: U.reduced(),
      win: {
        el: sheet.el, body: sheet.body,
        close: function () { closeSheet(sheet); },
        setTitle: function (text) { setTitle(sheet, String(text)); },
        isFront: function () { return topSheet() === sheet; }
      },
      open: function (name, opts) { return openSheet({ kind: "app", name: name, path: (opts && opts.path) || "" }); },
      openTarget: function (target) { return openSheet(target); },
      openProject: function (folderId, slug) { return openSheet({ kind: "project", folder: folderId, slug: slug }); },
      onRoute: function () {},
      setRoute: function () {}
    };
  }

  // A list of tappable rows: [{icon, title, meta, onClick | href}]
  function rows(items, label) {
    var ul = h("ul", "osp-rows", null, label ? { "aria-label": label } : null);
    items.forEach(function (r) {
      var li = h("li");
      var row = r.href ? h("a", "osp-row", null, { href: r.href }) : btn("osp-row");
      if (r.href && r.external) { row.target = "_blank"; row.rel = "noopener"; }
      if (r.icon) row.appendChild(r.icon);
      var txt = h("span", "osp-row-text");
      txt.appendChild(h("span", "osp-row-title", r.title));
      if (r.meta) txt.appendChild(h("span", "osp-row-meta", r.meta));
      row.appendChild(txt);
      row.appendChild(svg("osp-row-chev", "chev"));
      if (r.onClick) row.addEventListener("click", function () { r.onClick(row); });
      li.appendChild(row);
      ul.appendChild(li);
    });
    ul.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var all = Array.prototype.slice.call(ul.querySelectorAll(".osp-row")), i = all.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      all[Math.max(0, Math.min(all.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))].focus();
    });
    return ul;
  }

  function note(text) { return h("p", "osp-note", text); }

  /* Project: like the desktop project window (one column): header, actions, summary, figures,
     screenshots, sections, the inline demo, then facts, links and the note. */
  function fillProject(sheet, entry) {
    var item = entry.item, w = item.window || null, d = OS.data();
    var detail = item.url && d.details && d.details[item.url];
    var detailHtml = !w && detail && detail.html ? detail.html : "";
    setTitle(sheet, itemTitle(item));
    var box = h("article", "osp-project");
    var head = h("header", "osp-project-head");
    head.appendChild(projectIcon(entry, "osp-icon osp-icon--big"));
    var info = h("div", "osp-project-info");
    info.appendChild(h("h3", "osp-project-title", itemTitle(item)));
    var sub = (w && w.subtitle) || item.subtitle;
    if (sub) info.appendChild(h("p", "osp-sub", plain(sub)));
    var meta = h("div", "osp-meta");
    if (item.status) meta.appendChild(h("span", "osp-pill", plain(item.status), item.status_color ? { "data-tone": item.status_color } : null));
    var date = item.date || (detail && detail.date);
    if (date) meta.appendChild(h("span", null, plain(date)));
    var tagList = Array.isArray(item.tags) ? item.tags.filter(Boolean) : [];
    if (tagList.length) {
      var tags = h("ul", "osp-tags", null, { "aria-label": "Tags" });
      tagList.forEach(function (t) { tags.appendChild(h("li", null, plain(t))); });
      meta.appendChild(tags);
    }
    if (meta.firstChild) info.appendChild(meta);
    head.appendChild(info);
    box.appendChild(head);

    var inline = item.demo && OS.getDemo(item.demo);
    var host = inline && inline.kind === "inline" && typeof inline.mount === "function" ? h("div", "osp-inline-demo") : null;
    var acts = OS.projectActions ? OS.projectActions(entry) : { actions: [], note: null };
    var tr = actionRow(sheet, acts, host);
    if (tr) box.appendChild(tr);
    if (w) windowDetail(box, w, item);
    else if (item.text && !detailHtml) box.appendChild(h("p", "osp-text", plain(item.text)));
    if (detailHtml) {
      var det = h("div", "osp-detail");
      det.innerHTML = detailHtml;            // site-owned html rendered from _details, not user data
      box.appendChild(det);
    }
    if (!(w && w.gallery && w.gallery.length)) {
      var image = item.image && item.image.src ? item.image : detail && detail.image && detail.image.src ? detail.image : null;
      if (image) { var fig = h("figure", "osp-shot"); fig.appendChild(img(image.src, image.alt, image.width, image.height)); box.appendChild(fig); }
    }
    if (host) {
      box.appendChild(host);
      try {
        var c = inline.mount(host, makeCtx(sheet, item));
        if (typeof c === "function") sheet.cleanups.push(c);
      } catch (err) { console.error("[os-phone] demo failed:", item.demo, err); }
    }
    if (w) infoBlock(box, w);
    var hrefs = {};
    acts.actions.forEach(function (a) { if (a.href) hrefs[a.href] = true; });
    var links = h("div", "osp-links");
    var internal = item.url && !/^https?:/i.test(item.url);
    if (item.url && !internal && !hrefs[item.url]) links.appendChild(linkBtn("Read more ↗", item.url, true, "osp-btn osp-btn--quiet"));
    if (item.source && item.source.url && !hrefs[item.source.url]) links.appendChild(linkBtn((plain(item.source.text || "") || "Source") + " ↗", item.source.url, true, "osp-btn osp-btn--quiet"));
    if (internal && !hrefs[item.url]) links.appendChild(linkBtn("Open as a page", item.url, false, "osp-btn osp-btn--quiet"));
    if (links.firstChild) box.appendChild(links);
    if (w && w.note) box.appendChild(h("p", "osp-small osp-note-foot", w.note));
    sheet.body.appendChild(box);
  }

  function linkBtn(text, url, newTab, cls) {
    var a = h("a", cls || "osp-btn", text, { href: url });
    if (newTab) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  // The engine's action list (shared with the desktop), as phone buttons. Script demos replay in a
  // console sheet here, so their label says so.
  function actionRow(sheet, acts, host) {
    if (!acts.actions.length) return null;
    var row = h("div", "osp-actions");
    var btns = h("div", "osp-actions-btns");
    acts.actions.forEach(function (a) {
      var cls = "osp-btn " + (a.primary ? "osp-btn--primary" : "osp-btn--quiet");
      var label = a.type === "demo-script" ? "Run the script" : a.type === "demo-web" ? "Open the page" : a.label;
      var b;
      if (a.href) b = linkBtn(label + (a.external ? " ↗" : ""), a.href, !!a.external, cls);
      else {
        b = btn(cls, label);
        b.addEventListener("click", function () {
          if (a.type === "inline") {
            if (!host) return;
            var body = sheet.body;
            var top = host.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 12;
            body.scrollTo({ top: Math.max(0, top), behavior: U.reduced() ? "auto" : "smooth" });
            var first = host.querySelector("button, input");
            if (first) first.focus({ preventScroll: true });
            return;
          }
          var t = toSheet(a.target);
          if (t) openSheet(t, b);
        });
      }
      btns.appendChild(b);
    });
    row.appendChild(btns);
    if (acts.note) row.appendChild(h("p", "osp-try-note", acts.note));
    return row;
  }

  function windowDetail(box, w, item) {
    if (w.summary) box.appendChild(h("p", "osp-lede", w.summary));
    if (w.figures && w.figures.length) {
      var stats = h("dl", "osp-stats");
      w.figures.forEach(function (f) {
        if (!f) return;
        var cell = h("div", "osp-stat");
        cell.appendChild(h("dt", null, f.key));
        cell.appendChild(h("dd", null, f.value));
        stats.appendChild(cell);
      });
      box.appendChild(stats);
    }
    var video = U.buildVideo && U.buildVideo(w.video, item);
    if (video) box.appendChild(video);
    if (w.gallery && w.gallery.length) box.appendChild(gallery(w.gallery, item));
    [["What it does", w.what], ["Why I built it", w.why], ["How it works", w.how]].forEach(function (s) {
      if (!s[1] || (Array.isArray(s[1]) && !s[1].length)) return;
      var sec = h("section", "osp-section");
      sec.appendChild(h("h4", "osp-h", s[0]));
      if (Array.isArray(s[1])) {
        var ul = h("ul", "osp-bullets");
        s[1].forEach(function (line) { ul.appendChild(h("li", null, line)); });
        sec.appendChild(ul);
      } else sec.appendChild(h("p", null, s[1]));
      box.appendChild(sec);
    });
  }

  function infoBlock(box, w) {
    if (!(w.facts && w.facts.length)) return;
    var dl = h("dl", "osp-facts");
    w.facts.forEach(function (f) { if (f) { dl.appendChild(h("dt", null, f.key)); dl.appendChild(h("dd", null, f.value)); } });
    box.appendChild(dl);
  }

  // Screenshots: boxes sized from width/height before load (first 3 eager), bleeding to the sheet
  // edges; a tap opens the shot full screen.
  function gallery(list, item) {
    var shots = list.filter(function (g) { return g && g.src; });
    var strip = h("div", "osp-gallery" + (shots.length > 1 ? " is-multi" : ""), null, { role: "region", tabindex: "0", "aria-label": "Screenshots of " + itemTitle(item) });
    shots.forEach(function (g, i) {
      var frame = /^(phone|wide|mac|panel)$/.test(g.frame) ? g.frame : "wide";
      var fig = h("figure", "osp-gallery-item", null, { "data-frame": frame });
      var ar = U.galleryRatio ? U.galleryRatio(g) : 0;
      if (ar) fig.style.setProperty("--ar", ar.toFixed(4));
      var b = btn("osp-gallery-shot", null, "Show larger" + (g.alt ? ": " + g.alt : ""));
      var im = img(g.src, g.alt, g.width, g.height);
      if (i < 3) im.setAttribute("loading", "eager");
      b.appendChild(im);
      b.addEventListener("click", function () {
        openSheet({ kind: "viewer", title: itemTitle(item), index: i,
          items: shots.map(function (s) { return { src: s.src, alt: s.alt || "", caption: s.caption || "" }; }) }, b);
      });
      fig.appendChild(b);
      if (g.caption) fig.appendChild(h("figcaption", null, g.caption));
      strip.appendChild(fig);
    });
    strip.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      strip.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * strip.clientWidth * 0.8, behavior: U.reduced() ? "auto" : "smooth" });
    });
    return strip;
  }

  /* Documents and one document. */
  function fillDocuments(sheet) {
    var f = docsFolder();
    setTitle(sheet, f ? folderLabel(f.name) : "Documents");
    if (f && f.note) sheet.body.appendChild(note(f.note));
    var docs = OS.docs();
    if (!docs.length) { sheet.body.appendChild(note("No documents yet.")); return; }
    sheet.body.appendChild(rows(docs.map(function (entry) {
      var it = entry.item;
      return { icon: docIcon(entry, "osp-row-icon osp-row-icon--doc"), title: plain(it.title), meta: [it.kind_label || (it.kind === "pdf" || !it.kind ? "PDF document" : it.kind === "images" ? (it.pages || []).length + " pages" : "Image"), it.date].filter(Boolean).join(" · "),
        onClick: function (row) { openSheet({ kind: "doc", slug: entry.slug }, row); } };
    }), "Documents"));
  }

  function fillDoc(sheet, entry) {
    var it = entry.item;
    setTitle(sheet, plain(it.title));
    var box = h("div", "osp-doc");
    var head = h("header", "osp-doc-head");
    head.appendChild(docIcon(entry, "osp-row-icon osp-row-icon--doc osp-row-icon--big"));
    var info = h("div");
    info.appendChild(h("h3", "osp-project-title", plain(it.title)));
    if (it.date) info.appendChild(h("p", "osp-meta", plain(it.date)));
    head.appendChild(info);
    box.appendChild(head);
    if (it.description) box.appendChild(h("p", "osp-text", plain(it.description)));
    var pdf = it.kind === "pdf" || !it.kind ? it.src : it.pdf;
    if (pdf) {
      var links = h("div", "osp-links");
      links.appendChild(linkBtn("Open PDF ↗", pdf, true, "osp-btn osp-btn--primary"));
      box.appendChild(links);
    }
    var pages = it.kind === "images" ? it.pages || [] : it.kind === "image" && it.src ? [{ src: it.src, alt: it.alt || plain(it.title) }] : [];
    if (pages.length) {
      var stack = h("div", "osp-pages");
      pages.forEach(function (p, i) { stack.appendChild(img(p.src, p.alt || plain(it.title) + ", page " + (i + 1), p.width, p.height, "osp-page")); });
      box.appendChild(stack);
    }
    sheet.body.appendChild(box);
  }

  /* Photos: albums, an album's thumbnails, a full-screen viewer. */
  function fillPhotos(sheet) {
    setTitle(sheet, "Photos");
    var grid = h("ul", "osp-albums");
    albums().forEach(function (a) {
      var li = h("li");
      var items = a.items || [];
      var b = btn("osp-album", null, a.name + ", " + items.length + " photos");
      var cover = h("span", "osp-album-cover");
      if (items[0]) cover.appendChild(img(items[0].thumb, ""));
      b.appendChild(cover);
      b.appendChild(h("span", "osp-album-name", a.name, { "aria-hidden": "true" }));
      b.appendChild(h("span", "osp-album-count", String(items.length), { "aria-hidden": "true" }));
      b.addEventListener("click", function () { openSheet({ kind: "album", id: a.id }, b); });
      li.appendChild(b);
      grid.appendChild(li);
    });
    sheet.body.appendChild(grid);
    var d = OS.data();
    if (d.photos && d.photos.href) {
      var links = h("div", "osp-links");
      links.appendChild(linkBtn("All photography", d.photos.href, false, "osp-btn osp-btn--quiet"));
      sheet.body.appendChild(links);
    }
  }

  function fillAlbum(sheet, album) {
    setTitle(sheet, album.name);
    var items = album.items || [];
    var grid = h("ul", "osp-thumbs", null, { "aria-label": album.name });
    items.forEach(function (p, i) {
      var li = h("li");
      var b = btn("osp-thumb", null, (p.alt || "Photo") + " (" + (i + 1) + " of " + items.length + ")");
      b.appendChild(img(p.thumb, ""));
      b.addEventListener("click", function () { openSheet({ kind: "viewer", album: album.id, index: i }, b); });
      li.appendChild(b);
      grid.appendChild(li);
    });
    if (!items.length) sheet.body.appendChild(note("No photos yet."));
    sheet.body.appendChild(grid);
  }

  function fillViewer(sheet, t) {
    var album = t.items ? null : findAlbum(t.album), items = t.items || (album && album.items) || [], i = t.index || 0;
    sheet.el.classList.add("osp-sheet--dark");
    sheet.body.classList.add("osp-sheet-body--flush");
    var stage = h("div", "osp-viewer");
    var pic = h("img", "osp-viewer-img", null, { decoding: "async" });
    var cap = h("p", "osp-viewer-cap", null, { "aria-live": "polite" });
    var bar = h("div", "osp-viewer-bar");
    var prev = btn("osp-btn osp-btn--dark", "Previous", t.items ? "Previous screenshot" : "Previous photo");
    var next = btn("osp-btn osp-btn--dark", "Next", t.items ? "Next screenshot" : "Next photo");
    if (items.length < 2) { prev.hidden = true; next.hidden = true; }
    bar.appendChild(prev);
    bar.appendChild(next);
    stage.appendChild(pic);
    stage.appendChild(cap);
    stage.appendChild(bar);
    sheet.body.appendChild(stage);
    function show(n) {
      i = (n + items.length) % items.length;
      var p = items[i];
      pic.src = p.src;
      pic.alt = p.alt || "";
      cap.textContent = (p.caption ? p.caption + " · " : "") + (i + 1) + " of " + items.length;
      setTitle(sheet, t.title || (album ? album.name : "Photos"));
    }
    prev.addEventListener("click", function () { show(i - 1); });
    next.addEventListener("click", function () { show(i + 1); });
    sheet.el.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); show(i + (e.key === "ArrowRight" ? 1 : -1)); }
    });
    var x0 = null, y0 = 0;                 // swipe: a mostly sideways drag of 40px or more
    stage.addEventListener("pointerdown", function (e) { x0 = e.clientX; y0 = e.clientY; });
    stage.addEventListener("pointerup", function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(i + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener("pointercancel", function () { x0 = null; });
    if (items.length) show(i);
  }

  /* Demos: the list, then each demo by kind. */
  function kindLabel(k) { return k === "script" ? "Script · runs in a console" : k === "web" ? "Web page" : "App demo"; }

  function fillDemos(sheet) {
    setTitle(sheet, "Demos");
    sheet.body.appendChild(note("Small versions of what I built, running here on made-up sample data. Nothing is saved or sent."));
    sheet.body.appendChild(rows(OS.demoList().map(function (dm) {
      return { icon: demoIcon(dm), title: dm.title, meta: kindLabel(dm.kind) + (dm.summary ? ": " + dm.summary : ""),
        onClick: function (row) { openSheet({ kind: "demo", name: dm.name }, row); } };
    }), "Demos"));
  }

  function demoIcon(dm) {
    var parts = String(dm.project || "").split("/"), entry = parts.length === 2 ? findEntry(parts[0], parts[1]) : null;
    if (entry) return projectIcon(entry, "osp-row-icon");
    var box = h("span", "osp-row-icon");
    box.appendChild(h("span", "osp-tile", dm.title.charAt(0).toUpperCase(), { "data-hue": "6" }));
    return box;
  }

  function chip(sheet) {
    sheet.tools.appendChild(h("span", "osp-chip", "Sample data", { title: "A demo with made-up data. Nothing here is saved or sent." }));
  }

  function fillDemo(sheet, name) {
    var info = OS.demo(name);
    if (info.kind === "web") return fillPage(sheet, info.page || name, info);
    setTitle(sheet, info.title);
    chip(sheet);
    sheet.body.classList.add("osp-sheet-body--flush");
    var wait = h("p", "osp-loading", "Opening " + info.title + "…");
    sheet.body.appendChild(wait);
    OS.loadDemo(name, function (def) {
      if (P.stack.indexOf(sheet) < 0) return;
      wait.remove();
      if (!def) { sheet.body.appendChild(note("This demo could not start.")); return; }
      if (def.kind === "script") return runScript(sheet, name, def);
      var parts = String(info.project || "").split("/"), entry = parts.length === 2 ? findEntry(parts[0], parts[1]) : null;
      var host = h("div", "osp-demo-host os-demo-host", null, { "data-osd-host": "phone", "data-demo": name });
      sheet.body.appendChild(host);
      try {
        var c = def.mount(host, makeCtx(sheet, entry ? entry.item : null));
        if (typeof c === "function") sheet.cleanups.push(c);
      } catch (err) {
        console.error("[os-phone] demo failed:", name, err);
        host.appendChild(note("This demo could not start."));
      }
    });
  }

  // A phone console for script demos: the io contract of rohanos-build.md 3.2.
  function runScript(sheet, name, def) {
    var reduced = U.reduced();
    var con = h("div", "osp-con");
    var out = h("div", "osp-con-out", null, { role: "log", "aria-live": "polite", tabindex: "0", "aria-label": "Console output" });
    var form = h("form", "osp-con-ask");
    var prompt = h("label", "osp-con-prompt", ">", { for: "osp-con-in-" + P.seq });
    var input = h("input", "osp-con-in", null, { id: "osp-con-in-" + P.seq, type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    var send = h("button", "osp-btn osp-btn--primary", "Enter", { type: "submit" });
    form.appendChild(prompt);
    form.appendChild(input);
    form.appendChild(send);
    form.hidden = true;
    con.appendChild(out);
    con.appendChild(form);
    sheet.body.appendChild(con);
    var stopBtn = btn("osp-tool", "Stop");
    sheet.tools.appendChild(stopBtn);

    var run = null;                         // the current run: {timers, stopped, ended, ask, stop}
    function line(text, tone) {
      var d = h("div", "osp-con-line", text);
      if (tone) d.setAttribute("data-tone", tone);
      out.appendChild(d);
      out.scrollTop = out.scrollHeight;
    }
    function cols() {
      var probe = h("span", "osp-con-line", "0000000000");
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
      out.appendChild(probe);
      var cw = probe.getBoundingClientRect().width / 10;
      probe.remove();
      return cw ? Math.max(24, Math.floor((out.clientWidth - 24) / cw)) : 40;
    }
    function start() {
      clear(out);
      var r = { timers: [], stopped: false, ended: false, ask: null, stop: null };
      run = r;
      stopBtn.textContent = "Stop";
      line("$ run " + name, "accent");
      var io = {
        print: function (text, tone) { if (!r.stopped) line(String(text == null ? "" : text), tone); },
        lines: function (list, done) {
          var i = 0;
          (function next() {
            if (r.stopped) return;
            if (reduced) { while (i < list.length) emit(list[i++]); if (done) done(); return; }
            if (i >= list.length) { if (done) done(); return; }
            emit(list[i++]);
            io.after(35, next);
          })();
          function emit(l) { if (typeof l === "string") io.print(l); else if (l) io.print(l.text, l.tone); }
        },
        after: function (ms, fn) {
          var id = setTimeout(function () { r.timers.splice(r.timers.indexOf(id), 1); if (!r.stopped) fn(); }, ms);
          r.timers.push(id);
          return id;
        },
        ask: function (question, cb) {
          if (r.stopped) return;
          line(String(question), "label");
          r.ask = cb;
          form.hidden = false;
          input.value = "";
          input.focus({ preventScroll: true });
        },
        end: function () {
          if (r.ended) return;
          r.ended = true;
          r.ask = null;
          form.hidden = true;
          r.timers.forEach(clearTimeout);
          r.timers = [];
          stopBtn.textContent = "Run again";
          if (sheet.el.contains(document.activeElement) && document.activeElement !== stopBtn) stopBtn.focus({ preventScroll: true });
        },
        cols: cols(), reduced: reduced, host: "phone"
      };
      r.io = io;
      try { r.stop = def.run(io, []); }
      catch (err) { console.error("[os-phone] script failed:", name, err); io.print("The script stopped with an error.", "err"); io.end(); }
    }
    function halt(quiet) {
      var r = run;
      if (!r || r.ended) return;
      if (typeof r.stop === "function") { try { r.stop(); } catch (err) { console.error("[os-phone]", err); } }
      if (!quiet) line("^C", "dim");
      r.stopped = true;
      r.io.end();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var r = run, cb = r && r.ask;
      if (!cb) return;
      var answer = input.value.trim();
      r.ask = null;
      form.hidden = true;
      line("> " + answer);
      cb(answer);
    });
    stopBtn.addEventListener("click", function () { if (run && !run.ended) halt(false); else start(); });
    sheet.cleanups.push(function () { halt(true); });
    start();
  }

  /* A web page: screenshots stacked, or a sandboxed frame (no same-origin). */
  function fillPage(sheet, id, info) {
    setTitle(sheet, info ? info.title : "Page");
    if (info) chip(sheet);
    sheet.body.classList.add("osp-sheet-body--flush");
    var wait = h("p", "osp-loading", "Loading…");
    sheet.body.appendChild(wait);
    OS.page(id, function (page) {
      if (P.stack.indexOf(sheet) < 0) return;
      wait.remove();
      if (!page || page.kind === "start") { sheet.body.appendChild(note("This page could not load.")); return; }
      setTitle(sheet, page.title || id);
      var wrap = h("div", "osp-web");
      var bar = h("div", "osp-web-bar");
      bar.appendChild(h("span", "osp-web-addr", page.address || page.title || id));
      wrap.appendChild(bar);
      if (page.kind === "shots") {
        var shots = h("div", "osp-web-shots", null, { tabindex: "0", role: "region", "aria-label": page.title || id });
        (page.shots || []).forEach(function (s) { shots.appendChild(img(s.src, s.alt, s.width, s.height)); });
        wrap.appendChild(shots);
      } else {
        var frame = h("iframe", "osp-web-frame", null, { sandbox: "allow-scripts", title: page.title || id, loading: "lazy", referrerpolicy: "no-referrer" });
        if (page.kind === "src" && page.src) frame.src = page.src;
        else frame.srcdoc = typeof page.html === "function" ? page.html() : String(page.html || "");
        var design = +page.width || 0;
        if (design && window.ResizeObserver) {
          // A page laid out for a fixed width (the 1440 px tours) is scaled down to the sheet width.
          var fbox = h("div", "osp-web-framebox");
          fbox.appendChild(frame);
          wrap.appendChild(fbox);
          var fit = function () {
            var fw = fbox.clientWidth, fh = fbox.clientHeight;
            if (!fw || !fh) return;
            var sc = Math.min(1, fw / design);
            frame.style.width = (sc < 1 ? design : fw) + "px";
            frame.style.height = (sc < 1 ? fh / sc : fh) + "px";
            frame.style.transform = sc < 1 ? "scale(" + sc + ")" : "";
          };
          var ro = new ResizeObserver(fit);
          ro.observe(fbox);
          sheet.cleanups.push(function () { ro.disconnect(); });
        } else wrap.appendChild(frame);
      }
      if (page.description) wrap.appendChild(h("p", "osp-small osp-web-desc", page.description));
      sheet.body.appendChild(wrap);
    });
  }

  /* Contact: large tappable rows. */
  function fillContact(sheet) {
    var c = (OS.data() || {}).contact || {};
    setTitle(sheet, "Contact");
    sheet.body.appendChild(h("h3", "osp-project-title", c.heading || "Get in touch."));
    if (c.text) sheet.body.appendChild(note(c.text));
    sheet.body.appendChild(rows((c.links || []).map(function (l) {
      var icon = h("span", "osp-row-icon");
      icon.appendChild(h("span", "osp-tile", (l.name || "?").charAt(0).toUpperCase(), { "data-hue": { email: 5, linkedin: 6, github: 7, instagram: 0 }[l.key] || 4 }));
      return { icon: icon, title: l.name, meta: l.handle, href: l.url, external: !!l.external || /^https?:/i.test(l.url || "") };
    }), "Contact links"));
  }

  /* ───────────── activation ───────────── */

  // The compact directory is another way to open the same sheets as the launcher.
  function buildDirectory() {
    var directory = h("section", "phone-directory", null, { hidden: "", "aria-label": "Projects" });
    var header = h("header", "phone-directory-head");
    header.appendChild(h("p", "mono-label", "03 / The Lab"));
    header.appendChild(h("h1", null, "Projects"));
    var launcher = btn("phone-launch", "RohanOS", "Open RohanOS home screen");
    // Keep the launcher one history step above the filtered directory. The
    // existing sheet stack manages the steps above the launcher as usual.
    function showLauncher(open) {
      docEl.classList.toggle("phone-launcher", open);
      setView("home");
      (open ? P.directoryBtn : launcher).focus({ preventScroll: true });
    }
    launcher.addEventListener("click", function () {
      history.pushState({ osp: 0, ospLauncher: true }, "", location.href);
      showLauncher(true);
    });
    header.appendChild(launcher);
    directory.appendChild(header);
    var filters = h("div", "phone-filters", null, { role: "group", "aria-label": "Project category" });
    var results = h("div", "phone-results");
    var groups = OS.folders().filter(function (f) { return f.type !== "documents" && f.items.length; });
    var featured = groups.find(function (f) { return f.id === "apps"; })?.items[0];
    var categories = {};

    function select(id) {
      if (!categories[id]) id = "all";
      Object.keys(categories).forEach(function (key) {
        categories[key].setAttribute("aria-pressed", String(key === id));
      });
      Array.from(results.children).forEach(function (row) {
        row.hidden = id !== "all" && row.dataset.group !== id;
      });
    }
    function filter(id, label) {
      var b = btn("phone-filter", label);
      b.addEventListener("click", function () {
        select(id);
        var hash = id === "all" ? "" : OS.hashFor({ kind: "folder", id: id });
        history.replaceState(history.state, "", baseUrl() + hash);
      });
      categories[id] = b;
      filters.appendChild(b);
    }
    filter("all", "All");
    groups.forEach(function (group) {
      filter(group.id, group.id === "other" ? "Side projects" : folderLabel(group.name));
      group.items.forEach(function (entry) {
        var item = entry.item, info = item.window || {};
        var lead = entry === featured && info.gallery && info.gallery.length;
        var block = h("div", lead ? "phone-lead" : "phone-item", null, { "data-group": group.id });
        var row = btn("phone-project", null);
        row.appendChild(projectIcon(entry, "phone-icon"));
        var copy = h("span", "phone-copy");
        copy.appendChild(h("strong", null, itemTitle(item)));
        copy.appendChild(h("span", null, plain(info.phone || info.subtitle || item.text)));
        row.appendChild(copy);
        row.appendChild(svg("phone-next", "chev"));
        row.addEventListener("click", function () {
          openSheet({ kind: "project", folder: entry.folderId, slug: entry.slug }, row);
        });
        block.appendChild(row);
        if (lead) {
          var art = h("div", "phone-art", null, { "aria-hidden": "true" });
          info.gallery.slice(0, 2).forEach(function (screen) {
            art.appendChild(img(screen.src, "", screen.width, screen.height));
          });
          row.appendChild(art);
          var foot = h("div", "phone-actions");
          if (info.figures && info.figures.length) {
            var figure = info.figures[0];
            foot.appendChild(h("span", null, figure.value + " " + figure.key));
          }
          var demo = OS.demoList().find(function (d) { return d.project === entry.key; });
          if (demo) {
            var tryIt = btn("phone-demo", "Try demo →", "Try demo: " + itemTitle(item));
            tryIt.addEventListener("click", function () { openSheet({ kind: "demo", name: demo.name }, tryIt); });
            foot.appendChild(tryIt);
          }
          block.appendChild(foot);
        }
        results.appendChild(block);
      });
    });
    directory.append(filters, results);
    P.directoryBtn = btn("phone-return", "← Projects");
    P.directoryBtn.hidden = true;
    P.directoryBtn.addEventListener("click", function () {
      if (history.state && history.state.ospLauncher) history.back();
      else showLauncher(false);
    });
    root.prepend(P.directoryBtn, directory);
    function restoreLauncher() {
      var state = history.state;
      if (!P.active || (state && state.osp > 0)) return;
      var open = !!(state && state.ospLauncher);
      if (open !== docEl.classList.contains("phone-launcher")) showLauncher(open);
    }
    window.addEventListener("popstate", restoreLauncher);
    restoreLauncher();
    function followFolder() {
      var route = OS.parse(location.hash);
      if (route && route.kind === "folder" && route.id !== "documents") select(route.id);
    }
    select("all");
    followFolder();
    window.addEventListener("hashchange", followFolder);
  }


  function build() {
    root.appendChild(buildHome());
    var compact = matchMedia("(max-width: 740px)");
    function offerDirectory() {
      if (!compact.matches || P.directoryBtn) return;
      buildDirectory();
      compact.removeEventListener("change", offerDirectory);
    }
    compact.addEventListener("change", offerDirectory);
    offerDirectory();
    if (list) {
      var bar = h("div", "osp-listbar container-wide");
      P.homeBtn = btn("osp-switch", "Home screen", "Show the projects as a home screen");
      P.homeBtn.addEventListener("click", function () { setView("home", true); });
      bar.appendChild(P.homeBtn);
      list.insertBefore(bar, list.firstChild);
    }
    P.built = true;
  }

  function activate() {
    if (!OS.data()) return;
    P.active = true;
    if (!P.built) build();
    root.hidden = false;
    docEl.classList.add("os-phone");
    setView(P.view);
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", keepFocus);
    document.addEventListener("focusin", onFocusIn);
    var st = history.state;
    if (!st || typeof st.osp !== "number") history.replaceState(Object.assign({}, st, { osp: 0 }), "", location.href);
    openDeep(toSheet(OS.parse(location.hash)));
  }

  // A deep link: open it without new history entries. A file or folder inside a location gets its
  // parent folders underneath, so Back walks up the tree rather than straight to Home.
  function openDeep(t) {
    if (!t) return;
    if (t.kind === "loc" && t.path) {
      var segs = t.path.split("/");
      for (var i = 0; i < segs.length; i++) openSheet({ kind: "loc", id: t.id, path: segs.slice(0, i).join("/") }, null, { push: false });
    }
    openSheet(t, null, { push: false });
  }

  function deactivate() {
    P.active = false;
    while (P.stack.length) removeTop(true);
    root.hidden = true;
    docEl.classList.remove("os-phone", "osp-list", "osp-lock");
    window.removeEventListener("popstate", onPop);
    window.removeEventListener("hashchange", keepFocus);
    document.removeEventListener("focusin", onFocusIn);
  }

  function sync() {
    var on = !(mq && mq.matches);
    if (on && !P.active) activate();
    else if (!on && P.active) deactivate();
  }

  function init() {
    root = document.querySelector("[data-os-phone]");
    list = document.querySelector(".projects-fallback");
    if (!root) return;
    mq = window.matchMedia ? matchMedia(OS.media) : null;
    try { sync(); } catch (err) { console.error("[os-phone] could not start, showing the list:", err); deactivate(); docEl.classList.add("osp-off"); return; }
    if (mq) { if (mq.addEventListener) mq.addEventListener("change", sync); else mq.addListener(sync); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
