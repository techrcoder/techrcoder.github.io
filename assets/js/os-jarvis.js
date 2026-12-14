/* os-jarvis.js: Jarvis, a mock of Rohan's Claude-style harness for RohanOS.

   A Claude-desktop-style window: projects and recent chats on the left, a chat pane with a
   composer on the right. Visitors pick a suggestion chip and a scripted reply plays: tool calls
   as collapsible rows, text streamed word by word, file names that open in the Second brain
   folder, and a closing "Filed:" line like the real wrap-chat skill.

   It is a mock. No model, no network, no storage: every reply is written out in
   _data/jarvis_demo.yml (passed in as #os-data "jarvis"). Typed text gets one canned answer and
   stays in memory until the window closes. Reduced motion shows replies whole.

   Routes: #jarvis, #jarvis/<chat-id> (a finished chat), #jarvis/<project-id> (a new chat there).
   File links go to "#brain/<path>" only when that file is in the brain tree and the route exists.
   Data goes into the DOM with textContent; innerHTML only for the constant SVG strings below. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS || typeof OS.register !== "function" || !OS.util) return;
  var U = OS.util, h = U.h, clear = U.clear;

  /* ───────────── constant icons (trusted SVG, not data) ───────────── */

  var ICON =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<linearGradient id="osj-icon-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ec9a6c"/><stop offset="1" stop-color="#b7502c"/></linearGradient>' +
    '<radialGradient id="osj-icon-sheen" cx=".5" cy=".06" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
    '<rect x="0" y="0" width="48" height="48" fill="url(#osj-icon-bg)"/><rect x="0" y="0" width="48" height="48" fill="url(#osj-icon-sheen)"/>' +
    '<path d="M18.5 12.5h11a7 7 0 017 7v6a7 7 0 01-7 7h-8.2l-5.6 4.6c-.6.5-1.4 0-1.3-.7l.7-4.4a7 7 0 01-3.6-6.1v-6.4a7 7 0 017-7z" fill="#fff"/>' +
    '<path d="M24 16.2c.6 3.2 1.9 4.5 5.1 5.1-3.2.6-4.5 1.9-5.1 5.1-.6-3.2-1.9-4.5-5.1-5.1 3.2-.6 4.5-1.9 5.1-5.1z" fill="#c45a32"/></svg>';

  var G = {
    read: '<svg viewBox="0 0 16 16"><path d="M4 1.75h5.2L12.5 5v8.25a1 1 0 01-1 1h-7.5a1 1 0 01-1-1v-10.5a1 1 0 011-1z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M9 1.9V5.2h3.3M5.5 8.5h5M5.5 11h3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    run: '<svg viewBox="0 0 16 16"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 6.5l2 1.6-2 1.6M8 10h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    write: '<svg viewBox="0 0 16 16"><path d="M10.6 2.4l3 3-7.7 7.7-3.6.6.6-3.6z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M9.2 3.8l3 3" stroke="currentColor" stroke-width="1.3"/></svg>',
    search: '<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10.2 10.2l3.6 3.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    agent: '<svg viewBox="0 0 16 16"><circle cx="8" cy="4" r="1.9" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="3.6" cy="11.6" r="1.9" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="12.4" cy="11.6" r="1.9" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7 5.7l-2.4 4.2M9 5.7l2.4 4.2M5.6 11.6h4.8" stroke="currentColor" stroke-width="1.3"/></svg>',
    mail: '<svg viewBox="0 0 16 16"><rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 4.5L8 8.6l5.5-4.1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    chev: '<svg viewBox="0 0 16 16"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.3 8.2l1.8 1.8 3.6-3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    spin: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="1.6"/><path d="M8 2a6 6 0 016 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    out: '<svg viewBox="0 0 16 16"><path d="M6.5 3.5H3.75a1 1 0 00-1 1v7.75a1 1 0 001 1h7.75a1 1 0 001-1V9.5M9.5 2.75h3.75v3.75M13 3l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    send: '<svg viewBox="0 0 16 16"><path d="M8 13V3.5M3.8 7.6L8 3.4l4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    stop: '<svg viewBox="0 0 16 16"><rect x="4.5" y="4.5" width="7" height="7" rx="1.4" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    side: '<svg viewBox="0 0 16 16"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M6 3v10" stroke="currentColor" stroke-width="1.3"/></svg>',
    folder: '<svg viewBox="0 0 16 16"><path d="M1.9 4.6a1.4 1.4 0 011.4-1.4h3l1.4 1.5h5a1.4 1.4 0 011.4 1.4v5.8a1.4 1.4 0 01-1.4 1.4H3.3a1.4 1.4 0 01-1.4-1.4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    chat: '<svg viewBox="0 0 16 16"><path d="M3.5 2.75h9a1.75 1.75 0 011.75 1.75v5.25a1.75 1.75 0 01-1.75 1.75H7.2l-3 2.3v-2.3h-.7A1.75 1.75 0 011.75 9.75V4.5A1.75 1.75 0 013.5 2.75z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    tray: '<svg viewBox="0 0 16 16"><path d="M2 9.2l1.6-5a1.3 1.3 0 011.2-.9h6.4a1.3 1.3 0 011.2.9l1.6 5v2.6a1.3 1.3 0 01-1.3 1.3H3.3A1.3 1.3 0 012 11.8z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M2.2 9.2h3.3l.9 1.5h3.2l.9-1.5h3.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    info: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 7.2v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="4.9" r=".9" fill="currentColor"/></svg>',
    mark: '<svg viewBox="0 0 16 16"><path d="M8 1.6c.6 3.6 2.8 5.8 6.4 6.4-3.6.6-5.8 2.8-6.4 6.4-.6-3.6-2.8-5.8-6.4-6.4 3.6-.6 5.8-2.8 6.4-6.4z" fill="currentColor"/></svg>'
  };

  function glyph(key, cls) {
    var s = h("span", "osj-g" + (cls ? " " + cls : ""), null, { "aria-hidden": "true" });
    s.innerHTML = G[key] || G.run;           // constant SVG only
    return s;
  }

  var TOOL_VERB = { read: "Read", run: "Ran", write: "Wrote", search: "Searched", agent: "Ran agents", mail: "Mail" };
  var TOOL_ING = { read: "Reading", run: "Running", write: "Writing", search: "Searching", agent: "Running agents", mail: "Preparing mail" };

  /* ───────────── data ───────────── */

  // The scripted conversations: #os-data "jarvis" (from _data/jarvis_demo.yml), or a separate
  // <script type="application/json" id="os-jarvis-data"> if the page provides one.
  function readData(ctx) {
    var d = ctx && ctx.data && ctx.data.jarvis;
    if (d && d.chats) return d;
    var el = document.getElementById("os-jarvis-data");
    if (el) { try { d = JSON.parse(el.textContent); } catch (e) { d = null; } }
    return d && d.chats ? d : null;
  }

  // The Second brain tree (the brain-finder lane's folder), if the page carries it.
  function brainRoot(data) {
    if (!data) return null;
    if (data.brain && data.brain.root) return data.brain.root;
    var fs = data.folders || [];
    for (var i = 0; i < fs.length; i++) if ((fs[i].type === "brain" || fs[i].id === "brain") && fs[i].root) return fs[i].root;
    return null;
  }

  function nodeAt(root, path) {
    var node = root, parts = String(path).split("/");
    for (var i = 0; i < parts.length; i++) {
      var kids = node && node.children, next = null;
      if (!kids) return null;
      for (var j = 0; j < kids.length; j++) if (kids[j].name === parts[i]) { next = kids[j]; break; }
      node = next;
    }
    return node;
  }

  function brainHash(path) {
    return "#brain/" + String(path).split("/").map(encodeURIComponent).join("/");
  }

  // A file link works only when something answers "#brain" and the file is in the public copy:
  // checked against the tree in the page data if present, else the brain location once it has
  // loaded its tree (before that, the viewer itself says when a file is missing).
  function makeLinker(data) {
    var root = brainRoot(data), routed = false;
    try { routed = !!(OS.parse && OS.parse("#brain")); } catch (e) { routed = false; }
    var loc = typeof OS.location === "function" ? OS.location("brain") : null;
    return {
      ok: function (path) {
        if (!path || !routed) return false;
        if (root) { var n = nodeAt(root, path); return !!n && n.mode !== "locked" && !n.summary; }
        if (loc && typeof loc.ready === "function" && typeof loc.isFile === "function" && loc.ready()) return !!loc.isFile(path);
        return true;
      },
      open: function (path, ctx) {
        var t = null;
        try { t = OS.parse(brainHash(path)); } catch (e) { t = null; }
        if (!t) return;
        if (ctx && typeof ctx.openTarget === "function") ctx.openTarget(t);
        else if (typeof OS.openTarget === "function") OS.openTarget(t);
      }
    };
  }

  function fileName(path) { var p = String(path).split("/"); return p[p.length - 1]; }

  /* ───────────── the app ───────────── */

  function mount(body, ctx, opts) {
    var data = readData(ctx);
    var root = h("div", "osj");
    root.setAttribute("data-host", (ctx && ctx.host) || "desktop");
    body.appendChild(root);
    if (!data) { root.appendChild(h("p", "osj-empty", "The sample conversations did not load.")); return; }

    var reduced = !!((ctx && ctx.reduced) || U.reduced());
    var link = makeLinker(ctx && ctx.data);
    var projects = data.projects || [], chats = data.chats || [];
    var byChat = {}, byProject = {};
    chats.forEach(function (c) { byChat[c.id] = c; });
    projects.forEach(function (p) { byProject[p.id] = p; });

    var S = { project: projects[0] ? projects[0].id : null, chat: null, playing: false, timers: [], finish: null, alive: true };

    /* ── layout ── */
    var side = h("nav", "osj-side", null, { "aria-label": "Jarvis projects and chats" });
    var main = h("section", "osj-main", null, { "aria-label": "Chat" });
    var scrim = h("div", "osj-scrim", null, { "aria-hidden": "true" });
    root.appendChild(side); root.appendChild(scrim); root.appendChild(main);

    // Sidebar
    var brand = h("div", "osj-brand");
    var brandMark = h("span", "osj-brand-mark", null, { "aria-hidden": "true" });
    brandMark.innerHTML = ICON;              // constant SVG
    brand.appendChild(brandMark);
    brand.appendChild(h("span", "osj-brand-name", "Jarvis"));
    side.appendChild(brand);

    var newBtn = h("button", "osj-new osj-nav", null, { type: "button" });
    newBtn.appendChild(glyph("plus", "osj-new-g"));
    newBtn.appendChild(h("span", null, "New chat"));
    newBtn.addEventListener("click", function () { newChat(S.project, true); closeSide(); });
    side.appendChild(newBtn);

    side.appendChild(h("h3", "osj-side-h", "Projects"));
    var projList = h("ul", "osj-side-list", null, { role: "list" });
    var projBtns = {};
    projects.forEach(function (p) {
      var li = h("li");
      var b = h("button", "osj-nav osj-side-item", null, { type: "button", title: p.blurb || p.name });
      b.appendChild(glyph("folder", "osj-side-g"));
      b.appendChild(h("span", "osj-side-label", p.name));
      b.addEventListener("click", function () { newChat(p.id, true); closeSide(); });
      projBtns[p.id] = b;
      li.appendChild(b); projList.appendChild(li);
    });
    side.appendChild(projList);

    side.appendChild(h("h3", "osj-side-h", "Recents"));
    var recentList = h("ul", "osj-side-list", null, { role: "list" });
    var chatBtns = {};
    chats.forEach(function (c) {
      var li = h("li");
      var b = h("button", "osj-nav osj-side-item osj-side-item--chat", null, { type: "button" });
      var txt = h("span", "osj-side-text");
      txt.appendChild(h("span", "osj-side-label", c.title));
      var p = byProject[c.project];
      txt.appendChild(h("span", "osj-side-meta", [p ? p.name : "", c.when].filter(Boolean).join(" · ")));
      b.appendChild(txt);
      b.addEventListener("click", function () { showChat(c.id, true); closeSide(); });
      chatBtns[c.id] = b;
      li.appendChild(b); recentList.appendChild(li);
    });
    side.appendChild(recentList);

    var sideFoot = h("div", "osj-side-foot");
    sideFoot.appendChild(h("span", "osj-avatar", "R", { "aria-hidden": "true" }));
    var who = h("span", "osj-who");
    who.appendChild(h("span", "osj-who-name", "Rohan"));
    who.appendChild(h("span", "osj-who-meta", data.day || "Sample day"));
    sideFoot.appendChild(who);
    side.appendChild(sideFoot);

    // Main: header, banner, thread, composer
    var head = h("header", "osj-head");
    var sideBtn = h("button", "osj-icon-btn osj-side-toggle", null, { type: "button", "aria-label": "Show projects and chats", "aria-expanded": "false" });
    sideBtn.appendChild(glyph("side"));
    head.appendChild(sideBtn);
    var crumb = h("div", "osj-crumb");
    var crumbProject = h("span", "osj-crumb-project");
    var crumbSep = h("span", "osj-crumb-sep", "/", { "aria-hidden": "true" });
    var crumbTitle = h("span", "osj-crumb-title");
    crumb.appendChild(crumbProject); crumb.appendChild(crumbSep); crumb.appendChild(crumbTitle);
    head.appendChild(crumb);
    head.appendChild(h("span", "osj-sample", "Sample"));
    main.appendChild(head);

    var banner = h("p", "osj-banner", null, { role: "note" });
    banner.appendChild(glyph("info", "osj-banner-g"));
    banner.appendChild(h("span", null, data.banner || "Mock harness: scripted replies, no AI model, nothing is sent or saved."));
    main.appendChild(banner);

    var scroller = h("div", "osj-scroll", null, { tabindex: "0", "aria-label": "Conversation" });
    var thread = h("div", "osj-thread", null, { role: "log", "aria-live": "polite", "aria-relevant": "additions" });
    scroller.appendChild(thread);
    main.appendChild(scroller);

    var foot = h("div", "osj-foot");
    var chipRow = h("div", "osj-chips", null, { role: "group", "aria-label": "Suggestions" });
    foot.appendChild(chipRow);
    var form = h("form", "osj-composer", null, { "aria-label": "Message Jarvis" });
    var inputId = "osj-input-" + Math.random().toString(36).slice(2, 8);
    form.appendChild(h("label", "osj-sr", "Message Jarvis (mock: replies are scripted)", { "for": inputId }));
    var input = h("textarea", "osj-input", null, { id: inputId, rows: "1", placeholder: "Reply to Jarvis", autocomplete: "off", spellcheck: "false" });
    form.appendChild(input);
    var bar = h("div", "osj-bar");
    var model = h("span", "osj-model");
    model.appendChild(glyph("mark", "osj-model-g"));
    model.appendChild(h("span", null, data.model || "Scripted replies"));
    bar.appendChild(model);
    var sendBtn = h("button", "osj-send", null, { type: "submit", "aria-label": "Send" });
    sendBtn.appendChild(glyph("send"));
    bar.appendChild(sendBtn);
    form.appendChild(bar);
    foot.appendChild(form);
    main.appendChild(foot);

    /* ── timers ── */
    function after(ms, fn) {
      var id = setTimeout(function () {
        S.timers = S.timers.filter(function (t) { return t !== id; });
        if (S.alive) fn();
      }, ms);
      S.timers.push(id);
      return id;
    }
    function cancelAll() { S.timers.forEach(clearTimeout); S.timers = []; }

    /* ── sidebar state ── */
    function markCurrent() {
      Object.keys(projBtns).forEach(function (id) {
        if (id === S.project && !S.chat) projBtns[id].setAttribute("aria-current", "page");
        else projBtns[id].removeAttribute("aria-current");
        projBtns[id].classList.toggle("is-project", id === S.project);
      });
      Object.keys(chatBtns).forEach(function (id) {
        if (id === S.chat) chatBtns[id].setAttribute("aria-current", "page");
        else chatBtns[id].removeAttribute("aria-current");
      });
      var p = byProject[S.project];
      crumbProject.textContent = p ? p.name : "Jarvis";
      crumbTitle.textContent = S.chat && byChat[S.chat] ? byChat[S.chat].title : "New chat";
    }

    function openSide() { root.classList.add("osj--side-open"); sideBtn.setAttribute("aria-expanded", "true"); var f = side.querySelector("[aria-current]") || newBtn; f.focus(); }
    function closeSide() { if (!root.classList.contains("osj--side-open")) return; root.classList.remove("osj--side-open"); sideBtn.setAttribute("aria-expanded", "false"); }
    sideBtn.addEventListener("click", function () { if (root.classList.contains("osj--side-open")) { closeSide(); sideBtn.focus(); } else openSide(); });
    scrim.addEventListener("click", closeSide);

    function route(path) {
      if (ctx && typeof ctx.setRoute === "function") { try { ctx.setRoute(path, { replace: true }); } catch (e) { /* phone: no-op */ } }
    }

    /* ── chips ── */
    function renderChips() {
      clear(chipRow);
      var p = byProject[S.project];
      var ids = (p && p.chips) || chats.map(function (c) { return c.id; });
      ids.forEach(function (id) {
        var c = byChat[id];
        if (!c) return;
        var b = h("button", "osj-chip", c.chip || c.title, { type: "button" });
        b.addEventListener("click", function () { play(c.id); });
        chipRow.appendChild(b);
      });
      chipRow.hidden = S.playing || !chipRow.firstChild;
      chipRow.classList.toggle("osj-chips--row", !thread.querySelector(".osj-hello"));
    }

    /* ── inline markup: **bold**, `code`, [[path|label]] ── */
    function inline(parent, text) {
      var re = /(\*\*[^*]+\*\*|`[^`]+`|\[\[[^\]]+\]\])/g, last = 0, m;
      text = String(text == null ? "" : text);
      while ((m = re.exec(text))) {
        if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
        var tok = m[0];
        if (tok.charAt(0) === "*") parent.appendChild(h("strong", null, tok.slice(2, -2)));
        else if (tok.charAt(0) === "`") parent.appendChild(h("code", "osj-code", tok.slice(1, -1)));
        else {
          var inner = tok.slice(2, -2), bar = inner.indexOf("|");
          var path = bar >= 0 ? inner.slice(0, bar) : inner, label = bar >= 0 ? inner.slice(bar + 1) : fileName(path);
          parent.appendChild(fileRef(path, label, "osj-ref"));
        }
        last = m.index + tok.length;
      }
      if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
    }

    function fileRef(path, label, cls) {
      if (!link.ok(path)) return h("code", cls + " osj-ref--plain", label, { title: path });
      var b = h("button", cls, label, { type: "button", title: "Open " + path + " in the Second brain folder" });
      b.addEventListener("click", function (e) { e.stopPropagation(); link.open(path, ctx); });
      return b;
    }

    /* ── blocks ── */
    // Each block builder returns {el, run(done)}: run reveals it (streams), done() when finished.
    function textBlock(tag, cls, text) {
      var el = h(tag, cls);
      inline(el, text);
      return { el: el, run: function (done) { streamInto(el, done); } };
    }

    function listBlock(tag, items) {
      var el = h(tag, "osj-list");
      var lis = (items || []).map(function (t) { var li = h("li"); inline(li, t); return li; });
      return {
        el: el,
        run: function (done) {
          var i = 0;
          (function next() {
            if (i >= lis.length) return done();
            var li = lis[i++];
            el.appendChild(li);
            streamInto(li, next);
          })();
        },
        all: function () { lis.forEach(function (li) { el.appendChild(li); }); }
      };
    }

    function advisorsBlock(list) {
      var el = h("div", "osj-council");
      var rows = (list || []).map(function (a) {
        var r = h("div", "osj-adv");
        r.appendChild(h("span", "osj-adv-name", a.name));
        r.appendChild(h("span", "osj-adv-line", a.line));
        return r;
      });
      return {
        el: el,
        run: function (done) {
          var i = 0;
          (function next() {
            if (i >= rows.length) return done();
            el.appendChild(rows[i++]);
            reveal(el.lastChild);
            after(260, next);
          })();
        },
        all: function () { rows.forEach(function (r) { el.appendChild(r); }); }
      };
    }

    function toolBlock(t) {
      var kind = TOOL_VERB[t.tool] ? t.tool : "run";
      var el = h("div", "osj-tool");
      el.setAttribute("data-kind", kind);
      var row = h("div", "osj-tool-row");
      var bodyId = "osj-tb-" + Math.random().toString(36).slice(2, 9);
      var toggle = h("button", "osj-tool-toggle", null, { type: "button", "aria-expanded": "false", "aria-controls": bodyId });
      var state = glyph("spin", "osj-tool-state");
      toggle.appendChild(state);
      toggle.appendChild(glyph(kind, "osj-tool-kind"));
      var label = h("span", "osj-tool-label", t.label || TOOL_VERB[kind]);
      toggle.appendChild(label);
      toggle.appendChild(glyph("chev", "osj-tool-chev"));
      row.appendChild(toggle);
      if (t.file && link.ok(t.file)) {
        var open = fileRef(t.file, fileName(t.file), "osj-tool-file");
        open.appendChild(glyph("out", "osj-tool-out"));
        open.setAttribute("aria-label", "Open " + fileName(t.file) + " in the Second brain folder");
        row.appendChild(open);
      }
      el.appendChild(row);
      var box = h("div", "osj-tool-body", null, { id: bodyId });
      box.hidden = true;
      var pre = h("pre", "osj-tool-out-text");
      pre.textContent = (t.out || []).join("\n");
      box.appendChild(pre);
      if (t.file) box.appendChild(h("p", "osj-tool-path", t.file));
      el.appendChild(box);
      toggle.addEventListener("click", function () {
        var open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", open ? "false" : "true");
        box.hidden = open;
        el.classList.toggle("is-open", !open);
      });
      function finish() {
        el.classList.remove("is-running");
        state.innerHTML = G.check;           // constant SVG
        label.removeAttribute("aria-label");
      }
      return {
        el: el,
        run: function (done) {
          el.classList.add("is-running");
          label.setAttribute("aria-label", (TOOL_ING[kind] || "Running") + ": " + (t.label || ""));
          after(380 + Math.min(420, (t.out || []).length * 90), function () { finish(); done(); });
        },
        all: finish
      };
    }

    function buildBlock(b) {
      if (b.tool) return toolBlock(b);
      if (b.h != null) return textBlock("h4", "osj-h", b.h);
      if (b.ul) return listBlock("ul", b.ul);
      if (b.ol) return listBlock("ol", b.ol);
      if (b.advisors) return advisorsBlock(b.advisors);
      return textBlock("p", "osj-p", b.p);
    }

    /* ── streaming ── */
    function reveal(node) {
      if (reduced || !node || !node.classList) return;
      node.classList.add("osj-in");
    }

    // Words appear one at a time across the block's text nodes; links and bold appear when their
    // first word does.
    function streamInto(el, done) {
      var jobs = [];
      (function walk(n) {
        for (var c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType === 3) { jobs.push({ node: c, words: c.textContent.split(/(\s+)/), wrap: c.parentNode !== el ? c.parentNode : null }); c.textContent = ""; }
          else if (c.nodeType === 1) walk(c);
        }
      })(el);
      jobs.forEach(function (j) { if (j.wrap) j.wrap.hidden = true; });
      var ji = 0, wi = 0;
      (function tick() {
        var n = 0;
        while (ji < jobs.length && n < 1) {
          var j = jobs[ji];
          if (j.wrap) j.wrap.hidden = false;
          if (wi < j.words.length) {
            var w = j.words[wi++];
            j.node.textContent += w;
            if (/\S/.test(w)) n++;
          } else { ji++; wi = 0; }
        }
        keepBottom();
        if (ji >= jobs.length) return done();
        after(24, tick);
      })();
    }

    var stick = true;
    scroller.addEventListener("scroll", function () {
      stick = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
    });
    function keepBottom(force) { if (force || stick) scroller.scrollTop = scroller.scrollHeight; }

    /* ── turns ── */
    function userBubble(text) {
      var wrap = h("div", "osj-turn osj-turn--user");
      var b = h("div", "osj-user");
      b.appendChild(h("span", "osj-sr", "You said: "));
      b.appendChild(document.createTextNode(text));
      wrap.appendChild(b);
      thread.appendChild(wrap);
      reveal(wrap);
      return wrap;
    }

    function replyShell() {
      var wrap = h("div", "osj-turn osj-turn--jarvis");
      var mark = h("span", "osj-mark", null, { "aria-hidden": "true" });
      mark.innerHTML = G.mark;               // constant SVG
      wrap.appendChild(mark);
      var col = h("div", "osj-reply");
      col.appendChild(h("span", "osj-sr", "Jarvis: "));
      wrap.appendChild(col);
      thread.appendChild(wrap);
      return col;
    }

    function filedLine(turn) {
      var text = turn.filed || turn.quiet;
      if (!text) return null;
      var p = h("p", "osj-filed" + (turn.filed ? "" : " osj-filed--quiet"));
      p.appendChild(glyph("tray", "osj-filed-g"));
      var m = /^([^:]+:)(.*)$/.exec(text), span = h("span");
      if (m && turn.filed) { span.appendChild(h("strong", null, m[1])); span.appendChild(document.createTextNode(m[2])); }
      else span.textContent = text;
      p.appendChild(span);
      return p;
    }

    // Render a turn's reply whole (reduced motion, a finished chat, or Skip).
    function renderWhole(col, turn) {
      (turn.reply || []).forEach(function (b) {
        var blk = buildBlock(b);
        if (blk.all) blk.all();
        col.appendChild(blk.el);
      });
      var f = filedLine(turn);
      if (f) col.appendChild(f);
    }

    // Stream a turn's reply block by block; done() at the end.
    function streamTurn(col, turn, done) {
      var blocks = turn.reply || [], i = 0;
      S.finish = function () {
        // Skip: finish this turn whole from block i onward.
        cancelAll();
        clear(col);
        col.appendChild(h("span", "osj-sr", "Jarvis: "));
        renderWhole(col, turn);
        done(true);
      };
      (function next() {
        if (i >= blocks.length) {
          var f = filedLine(turn);
          if (f) { col.appendChild(f); reveal(f); }
          keepBottom();
          S.finish = null;
          return done(false);
        }
        var blk = buildBlock(blocks[i++]);
        col.appendChild(blk.el);
        reveal(blk.el);
        keepBottom();
        blk.run(function () { after(blk.el.classList.contains("osj-tool") ? 90 : 160, next); });
      })();
    }

    function setPlaying(on) {
      S.playing = on;
      thread.setAttribute("aria-busy", on ? "true" : "false");
      clear(sendBtn);
      sendBtn.appendChild(glyph(on ? "stop" : "send"));
      sendBtn.setAttribute("aria-label", on ? "Skip to the end of the reply" : "Send");
      sendBtn.classList.toggle("is-stop", on);
      input.disabled = on;
      chipRow.hidden = on || !chipRow.firstChild;
      root.classList.toggle("osj--playing", on);
    }

    /* ── views ── */
    function emptyState() {
      var p = byProject[S.project];
      var e = h("div", "osj-hello");
      var mark = h("span", "osj-hello-mark", null, { "aria-hidden": "true" });
      mark.innerHTML = G.mark;               // constant SVG
      e.appendChild(mark);
      e.appendChild(h("h3", "osj-hello-h", data.greeting || "Hello."));
      e.appendChild(h("p", "osj-hello-p", data.subgreeting || ""));
      if (p) {
        var card = h("p", "osj-hello-card");
        card.appendChild(h("span", "osj-hello-k", p.name + " project"));
        card.appendChild(h("span", "osj-hello-v", p.blurb || ""));
        if (p.contract && link.ok(p.contract)) {
          var b = fileRef(p.contract, "Read its contract", "osj-ref");
          card.appendChild(b);
        }
        e.appendChild(card);
      }
      return e;
    }

    function reset() {
      cancelAll();
      S.finish = null;
      setPlaying(false);
      clear(thread);
      stick = true;
    }

    function newChat(projectId, push) {
      reset();
      if (projectId && byProject[projectId]) S.project = projectId;
      S.chat = null;
      thread.appendChild(emptyState());
      renderChips();
      markCurrent();
      if (push) route(S.project);
    }

    // A finished chat from Recents: shown whole, no streaming.
    function showChat(id, push) {
      var c = byChat[id];
      if (!c) return;
      reset();
      S.chat = id;
      if (byProject[c.project]) S.project = c.project;
      c.turns.forEach(function (t) {
        userBubble(t.user);
        renderWhole(replyShell(), t);
      });
      renderChips();
      markCurrent();
      scroller.scrollTop = 0;
      if (push) route(id);
    }

    // A chip: a fresh chat that plays turn by turn.
    function play(id) {
      var c = byChat[id];
      if (!c) return;
      reset();
      S.chat = id;
      if (byProject[c.project] && !(byProject[S.project] && (byProject[S.project].chips || []).indexOf(id) >= 0)) S.project = c.project;
      markCurrent();
      route(id);
      renderChips();
      if (reduced) {
        c.turns.forEach(function (t) { userBubble(t.user); renderWhole(replyShell(), t); });
        keepBottom(true);
        focusAfter();
        return;
      }
      setPlaying(true);
      holdFocus();
      var ti = 0, skipped = false;
      (function nextTurn() {
        if (ti >= c.turns.length) { S.finish = null; setPlaying(false); renderChips(); keepBottom(); focusAfter(); return; }
        var t = c.turns[ti++];
        if (skipped) { userBubble(t.user); renderWhole(replyShell(), t); return nextTurn(); }
        userBubble(t.user);
        keepBottom(true);
        S.finish = function () { cancelAll(); renderWhole(replyShell(), t); skipped = true; keepBottom(true); nextTurn(); };
        after(320, function () {
          var col = replyShell();
          streamTurn(col, t, function (wasSkipped) {
            if (wasSkipped) { skipped = true; return nextTurn(); }
            S.finish = function () { cancelAll(); skipped = true; nextTurn(); };
            after(ti < c.turns.length ? 520 : 0, nextTurn);
          });
        });
      })();
    }

    // While a reply plays, keyboard focus sits on the Skip button (the chip that started it is gone).
    function holdFocus() {
      var a = document.activeElement;
      if (!a || a === document.body || root.contains(a)) sendBtn.focus();
    }
    // When it ends, back to the composer, unless focus has moved elsewhere on purpose.
    function focusAfter() {
      if (ctx && ctx.win && typeof ctx.win.isFront === "function" && !ctx.win.isFront()) return;
      var a = document.activeElement;
      if (a && a !== document.body && a !== sendBtn && a !== input) return;
      input.focus();
    }

    function skip() {
      if (S.playing && S.finish) { S.finish(); keepBottom(true); }
    }

    // Free text: the one canned answer. The text stays in this window's memory only.
    function freeText(text) {
      if (S.chat !== null || thread.querySelector(".osj-hello")) {
        reset();
        S.chat = null;
        markCurrent();
      }
      var turn = { user: text, reply: data.fallback || [{ p: "This is a mock. Try a suggestion." }] };
      if (reduced) { userBubble(text); renderWhole(replyShell(), turn); renderChips(); keepBottom(true); return; }
      setPlaying(true);
      holdFocus();
      userBubble(text);
      keepBottom(true);
      after(320, function () {
        streamTurn(replyShell(), turn, function () { setPlaying(false); renderChips(); keepBottom(); focusAfter(); });
      });
    }

    /* ── input ── */
    function autosize() {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 120) + "px";
    }
    input.addEventListener("input", autosize);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
    sendBtn.addEventListener("click", function (e) {
      if (S.playing) { e.preventDefault(); skip(); }
    });
    function submit() {
      if (S.playing) return skip();
      var text = input.value.trim();
      if (!text) { input.focus(); return; }
      input.value = "";
      autosize();
      freeText(text.slice(0, 2000));
    }

    // Esc skips a playing reply or closes the narrow sidebar (and stops the engine closing the
    // window). Arrow keys move through the sidebar and the chips.
    root.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (S.playing) { e.preventDefault(); e.stopPropagation(); skip(); return; }
        if (root.classList.contains("osj--side-open")) { e.preventDefault(); e.stopPropagation(); closeSide(); sideBtn.focus(); return; }
        return;
      }
      var t = e.target;
      if (t.classList && t.classList.contains("osj-nav") && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        var items = Array.prototype.slice.call(side.querySelectorAll(".osj-nav"));
        var i = items.indexOf(t) + (e.key === "ArrowDown" ? 1 : -1);
        if (items[i]) { e.preventDefault(); items[i].focus(); }
      } else if (t.classList && t.classList.contains("osj-chip") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        var chips = Array.prototype.slice.call(chipRow.querySelectorAll(".osj-chip"));
        var k = chips.indexOf(t) + (e.key === "ArrowRight" ? 1 : -1);
        if (chips[k]) { e.preventDefault(); chips[k].focus(); }
      }
    });

    /* ── routes ── */
    function goPath(path) {
      path = String(path || "");
      if (byChat[path]) showChat(path, false);
      else if (byProject[path]) newChat(path, false);
      else if (!path) newChat(S.project, false);
    }
    if (ctx && typeof ctx.onRoute === "function") ctx.onRoute(goPath);
    if (opts && opts.path && (byChat[opts.path] || byProject[opts.path])) goPath(opts.path);
    else newChat(S.project, false);

    return function cleanup() {
      S.alive = false;
      cancelAll();
    };
  }

  OS.register("jarvis", {
    title: "Jarvis",
    icon: ICON,
    dock: true,
    order: 45,
    width: 900,
    height: 560,
    flush: true,
    subtitle: "Mock of my Claude harness",
    keywords: ["jarvis", "claude", "assistant", "chat", "second brain", "harness", "wrap", "council", "brief"],
    mount: mount
  });

  // For the phone view: the same app, mounted into a sheet (ctx.host "phone").
  window.OSJarvis = { title: "Jarvis", icon: ICON, iconSrc: "/assets/images/os/jarvis-icon.webp", mount: mount };
})();
