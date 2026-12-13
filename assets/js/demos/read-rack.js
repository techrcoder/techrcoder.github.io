/* demos/read-rack.js — owner: lane L7 demos-ios (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A mock of the Read-Rack iPhone app: My Library (search, status filter, progress), a book page
   (status, page progress, a reading session timer, progress over time) and Stats. Sample books are
   public-domain classics. Everything lives in memory and resets when the window closes. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;
  var SVGNS = "http://www.w3.org/2000/svg";

  /* Constant SVG strings (written here, never from data). */
  var ICON = {
    status: '<svg viewBox="0 0 68 12" width="68" height="12"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/><path d="M31 3.2a8.6 8.6 0 0 1 6 2.4l1.2-1.2A10.3 10.3 0 0 0 31 1.5a10.3 10.3 0 0 0-7.2 2.9L25 5.6a8.6 8.6 0 0 1 6-2.4Zm0 3.4a5.2 5.2 0 0 1 3.6 1.4l1.2-1.2a6.9 6.9 0 0 0-9.6 0l1.2 1.2A5.2 5.2 0 0 1 31 6.6Zm0 3.4-1.9 1.9L31 13.8l1.9-1.9Z"/><rect x="45" y="1" width="20" height="10" rx="3" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="47" y="3" width="15" height="6" rx="1.5"/><rect x="66" y="4.5" width="1.5" height="3" rx=".7" fill-opacity=".4"/></g></svg>',
    library: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="4" width="4" height="16" rx="1"/><rect x="8.5" y="7" width="4" height="13" rx="1"/><path d="m14.2 6.6 3.8-1 3.6 13.5-3.9 1Z"/><rect x="4.2" y="15" width="1.6" height="2.5" rx=".5" fill="#fff" opacity=".7"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3.5" y="11" width="3.2" height="8" rx="1"/><rect x="8.3" y="6" width="3.2" height="13" rx="1"/><rect x="13.1" y="9" width="3.2" height="10" rx="1"/><rect x="17.9" y="4" width="3.2" height="15" rx="1"/><rect x="2.5" y="20.2" width="19.5" height="1.6" rx=".8"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 12h12"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 4-8 8 8 8"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5Z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5.5" width="4" height="13" rx="1"/><rect x="13.5" y="5.5" width="4" height="13" rx="1"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>'
  };

  var STATUS = {
    want: { label: "Want to Read", color: "#ff9500" },
    reading: { label: "Reading", color: "#007aff" },
    finished: { label: "Finished", color: "#34c759" }
  };
  var FILTERS = [
    { id: "all", label: "All" },
    { id: "want", label: "Want to Read" },
    { id: "reading", label: "Reading" },
    { id: "finished", label: "Finished" }
  ];

  function icon(name, cls) {
    var s = h("span", "rr-ico" + (cls ? " " + cls : ""), null, { "aria-hidden": "true" });
    s.innerHTML = ICON[name];
    return s;
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function daysAgo(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  function shortDate(d) { return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function longDate(d) { return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(sec) {
    var hr = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    return (hr ? hr + ":" : "") + pad(m) + ":" + pad(s);
  }
  function hourLabel(hr) { var ap = hr >= 12 ? "PM" : "AM", x = hr % 12 === 0 ? 12 : hr % 12; return x + " " + ap; }

  /* Public-domain classics with invented progress. */
  function sampleBooks() {
    function e(list) { return list.map(function (p) { return { date: daysAgo(p[0]), page: p[1] }; }); }
    return [
      { id: "b1", title: "Pride and Prejudice", author: "Jane Austen", pages: 432, page: 166, status: "reading", added: daysAgo(9), entries: e([[6, 0], [5, 48], [4, 81], [2, 104], [1, 140], [0, 166]]) },
      { id: "b2", title: "The Odyssey", author: "Homer", pages: 541, page: 212, status: "reading", added: daysAgo(21), entries: e([[18, 0], [14, 60], [10, 118], [6, 170], [3, 212]]) },
      { id: "b3", title: "Little Women", author: "Louisa May Alcott", pages: 449, page: 58, status: "reading", added: daysAgo(4), entries: e([[3, 0], [2, 22], [1, 58]]) },
      { id: "b4", title: "Frankenstein", author: "Mary Shelley", pages: 280, page: 280, status: "finished", added: daysAgo(40), entries: e([[38, 0], [33, 90], [29, 170], [25, 280]]) },
      { id: "b5", title: "Great Expectations", author: "Charles Dickens", pages: 505, page: 505, status: "finished", added: daysAgo(70), entries: e([[66, 0], [58, 140], [50, 300], [44, 505]]) },
      { id: "b6", title: "Moby-Dick", author: "Herman Melville", pages: 635, page: 0, status: "want", added: daysAgo(2), entries: [] },
      { id: "b7", title: "Walden", author: "Henry David Thoreau", pages: 352, page: 0, status: "want", added: daysAgo(12), entries: [] }
    ];
  }

  OS.registerDemo("read-rack", {
    kind: "app",
    mount: function (host, ctx) {
      var reduced = !!((ctx && ctx.reduced) || OS.util.reduced());
      var books = sampleBooks();
      var week = [22, 15, 0, 30, 41, 18, 0];      // pages per day, oldest first; the last is today
      var activeHour = 21;                         // sample "most active hour"
      var timers = [];
      var tick = 0;
      var uid = 0, seq = 0;
      var tab = "library";
      var filter = "all", query = "";
      var openBook = null;                         // the book page being shown, or null for the list
      var session = null;                          // {book, startPage, sec, running}
      var sheet = null, lastFocus = null;

      function later(fn, ms) {
        var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); fn(); }, ms);
        timers.push(t);
        return t;
      }
      function id(p) { uid += 1; return "rr-" + p + "-" + uid; }

      /* ---------- shell ---------- */
      var root = h("div", "osd osd-read-rack");
      var stage = h("div", "osd-stage");
      var phone = h("div", "osd-phone");
      var screen = h("div", "osd-phone-screen");
      phone.appendChild(h("div", "osd-phone-island", null, { "aria-hidden": "true" }));
      var status = h("div", "osd-phone-status", null, { "aria-hidden": "true" });
      status.appendChild(h("span", null, "9:41"));
      status.appendChild(icon("status", "rr-status-ico"));
      screen.appendChild(status);
      var app = h("div", "rr-app");
      var body = h("div", "osd-phone-body rr-body");
      app.appendChild(body);

      var tabbar = h("div", "rr-tabs", null, { role: "tablist", "aria-label": "Read-Rack sections" });
      var tabBtns = {}, panels = {};
      [["library", "Library"], ["stats", "Stats"]].forEach(function (t) {
        var b = h("button", "rr-tab", null, { type: "button", role: "tab", id: id("tab"), "aria-selected": "false", tabindex: "-1" });
        var p = h("section", "rr-panel", null, { role: "tabpanel", id: id("panel"), "aria-labelledby": b.id, tabindex: "-1" });
        b.setAttribute("aria-controls", p.id);
        b.appendChild(icon(t[0]));
        b.appendChild(h("span", "rr-tab-label", t[1]));
        b.addEventListener("click", function () { selectTab(t[0], true); });
        tabbar.appendChild(b);
        body.appendChild(p);
        p.hidden = true;
        tabBtns[t[0]] = b;
        panels[t[0]] = p;
      });
      tabbar.addEventListener("keydown", function (e) {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].indexOf(e.key) < 0) return;
        e.preventDefault();
        var next = (e.key === "Home") ? "library" : (e.key === "End") ? "stats" : (tab === "library" ? "stats" : "library");
        selectTab(next, true);
      });
      app.appendChild(tabbar);
      screen.appendChild(app);
      var live = h("div", "rr-sr", null, { "aria-live": "polite", "aria-atomic": "true" });
      screen.appendChild(live);
      phone.appendChild(screen);
      phone.appendChild(h("div", "osd-phone-home", null, { "aria-hidden": "true" }));
      stage.appendChild(phone);
      root.appendChild(stage);
      host.appendChild(root);

      var announceT = 0, lastAnnounce = 0;
      function announce(text) {
        if (announceT) { clearTimeout(announceT); var j = timers.indexOf(announceT); if (j >= 0) timers.splice(j, 1); }
        live.textContent = "";
        announceT = later(function () { announceT = 0; lastAnnounce = Date.now(); live.textContent = text; }, 120);
      }

      function selectTab(t, focus) {
        tab = t;
        ["library", "stats"].forEach(function (k) {
          var on = k === t;
          tabBtns[k].setAttribute("aria-selected", on ? "true" : "false");
          tabBtns[k].tabIndex = on ? 0 : -1;
          panels[k].hidden = !on;
        });
        if (t === "stats") renderStats();
        body.scrollTop = 0;
        if (focus) tabBtns[t].focus();
      }

      /* ---------- small pieces ---------- */
      function ring(book, size) {
        var r = 9, c = 2 * Math.PI * r, v = book.pages ? Math.min(1, book.page / book.pages) : 0;
        var s = svgEl("svg", { viewBox: "0 0 24 24", "class": "rr-ring", "aria-hidden": "true" });
        if (size) s.style.width = s.style.height = size;
        s.appendChild(svgEl("circle", { cx: 12, cy: 12, r: r, fill: "none", "stroke-width": 3.2, "class": "rr-ring-track" }));
        var arc = svgEl("circle", { cx: 12, cy: 12, r: r, fill: "none", "stroke-width": 3.2, "stroke-linecap": "round", stroke: STATUS[book.status].color, "stroke-dasharray": (c * v).toFixed(2) + " " + c.toFixed(2), transform: "rotate(-90 12 12)" });
        if (v === 0) arc.setAttribute("stroke-dasharray", "0.01 " + c.toFixed(2));
        s.appendChild(arc);
        if (v === 0) s.appendChild(svgEl("circle", { cx: 12, cy: 12, r: 3.4, fill: STATUS[book.status].color }));
        return s;
      }
      function card(title, cls) {
        var c = h("section", "rr-card" + (cls ? " " + cls : ""));
        if (title) c.appendChild(h("h3", "rr-card-title", title));
        return c;
      }
      function pct(book) { return book.pages ? Math.round(100 * book.page / book.pages) : 0; }
      // A group of mutually exclusive buttons (role radio) with arrow keys.
      function radioGroup(label, options, current, onPick, cls) {
        var g = h("div", "rr-seg" + (cls ? " " + cls : ""), null, { role: "radiogroup", "aria-label": label });
        var btns = options.map(function (o) {
          var b = h("button", "rr-seg-btn", o.label, { type: "button", role: "radio", "aria-checked": o.id === current ? "true" : "false", tabindex: o.id === current ? "0" : "-1" });
          b.addEventListener("click", function () { pick(o.id, false); });
          g.appendChild(b);
          return b;
        });
        function pick(v, focus) {
          options.forEach(function (o, i) {
            var on = o.id === v;
            btns[i].setAttribute("aria-checked", on ? "true" : "false");
            btns[i].tabIndex = on ? 0 : -1;
            if (on && focus) btns[i].focus();
          });
          onPick(v);
        }
        g.addEventListener("keydown", function (e) {
          var i = btns.indexOf(document.activeElement);
          if (i < 0) return;
          var n = null;
          if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % btns.length;
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + btns.length) % btns.length;
          if (n == null) return;
          e.preventDefault();
          pick(options[n].id, true);
        });
        return g;
      }

      /* ---------- Library list ---------- */
      var listEl = null, searchInput = null;
      function renderLibrary(focusSel) {
        var p = panels.library;
        OS.util.clear(p);
        if (openBook) { renderDetail(p, focusSel); return; }
        var top = h("div", "rr-topbar");
        var addBtn = h("button", "rr-add", null, { type: "button", "aria-label": "Add book", title: "Add book" });
        addBtn.appendChild(icon("plus"));
        addBtn.addEventListener("click", openAddSheet);
        top.appendChild(addBtn);
        p.appendChild(top);
        p.appendChild(h("h2", "rr-large", "My Library"));
        var sw = h("label", "rr-search");
        sw.appendChild(icon("search"));
        searchInput = h("input", "rr-search-input", null, { type: "search", placeholder: "Search", "aria-label": "Search your library", autocomplete: "off" });
        searchInput.value = query;
        searchInput.addEventListener("input", function () { query = searchInput.value; fillList(); });
        sw.appendChild(searchInput);
        p.appendChild(sw);
        p.appendChild(radioGroup("Filter by status", FILTERS, filter, function (v) { filter = v; fillList(); }, "rr-filter"));
        listEl = h("ul", "rr-list", null, { "aria-label": "Books" });
        listEl.addEventListener("keydown", function (e) {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          var items = [].slice.call(listEl.querySelectorAll(".rr-row"));
          var i = items.indexOf(document.activeElement);
          if (i < 0) return;
          e.preventDefault();
          items[e.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1)].focus();
        });
        p.appendChild(listEl);
        fillList();
        if (focusSel) { var f = p.querySelector(focusSel); if (f) f.focus(); }
      }
      function fillList(flashId) {
        OS.util.clear(listEl);
        var q = query.trim().toLowerCase();
        var shown = books.filter(function (b) {
          if (filter !== "all" && b.status !== filter) return false;
          return !q || (b.title + " " + b.author).toLowerCase().indexOf(q) >= 0;
        });
        shown.forEach(function (b) {
          var li = h("li", "rr-li");
          var row = h("button", "rr-row" + (b.id === flashId && !reduced ? " is-new" : ""), null, { type: "button", "data-book": b.id });
          var names = h("span", "rr-row-names");
          names.appendChild(h("span", "rr-row-title", b.title));
          names.appendChild(h("span", "rr-row-author", b.author));
          row.appendChild(names);
          if (session && session.book === b) row.appendChild(h("span", "rr-live-chip", session.running ? "Reading now" : "Paused"));
          row.appendChild(h("span", "rr-row-pages", b.page + "/" + b.pages));
          row.appendChild(ring(b));
          row.appendChild(icon("chevron", "rr-chev"));
          row.setAttribute("aria-label", b.title + " by " + b.author + ", " + STATUS[b.status].label + ", page " + b.page + " of " + b.pages);
          row.addEventListener("click", function () { openBook = b; renderLibrary(); body.scrollTop = 0; var bk = panels.library.querySelector(".rr-back"); if (bk) bk.focus(); });
          li.appendChild(row);
          listEl.appendChild(li);
        });
        if (!shown.length) listEl.appendChild(h("li", "rr-empty", q ? "No books match “" + query.trim() + "”." : "No books here yet."));
      }

      /* ---------- Book page ---------- */
      var timerEl = null, sessionCard = null;
      function renderDetail(p, focusSel) {
        var b = openBook;
        var nav = h("div", "rr-navbar");
        var back = h("button", "rr-back", null, { type: "button" });
        back.appendChild(icon("back"));
        back.appendChild(h("span", null, "My Library"));
        back.addEventListener("click", function () {
          var bid = b.id;
          openBook = null;
          renderLibrary();
          var row = listEl.querySelector('[data-book="' + bid + '"]');
          (row || searchInput).focus();
        });
        nav.appendChild(back);
        var dotEl = h("span", "rr-nav-dot", null, { "aria-hidden": "true" });
        dotEl.style.background = STATUS[b.status].color;
        nav.appendChild(dotEl);
        p.appendChild(nav);
        p.appendChild(h("h2", "rr-large rr-large--book", b.title));

        var details = card("Book Details");
        details.appendChild(h("p", "rr-line", "Author: " + b.author));
        details.appendChild(h("p", "rr-line", "Page Count: " + b.pages));
        p.appendChild(details);

        var prog = card("Progress");
        prog.appendChild(radioGroup("Reading status", [{ id: "want", label: "Want to Read" }, { id: "reading", label: "Reading" }, { id: "finished", label: "Finished" }], b.status, function (v) {
          b.status = v;
          if (v === "finished" && session && session.book === b) { session = null; stopTicking(); }
          if (v === "finished" && b.page < b.pages) { b.page = b.pages; b.entries.push({ date: daysAgo(0), page: b.page }); }
          updateDetail();
          announce(b.title + ": " + STATUS[v].label);
        }, "rr-status-seg"));
        var pl = h("div", "rr-progress-line");
        var pageText = h("span", "rr-page-text");
        var pctText = h("span", "rr-pct");
        pl.appendChild(pageText);
        pl.appendChild(pctText);
        prog.appendChild(pl);
        var meter = h("div", "osd-meter rr-meter", null, { role: "progressbar", "aria-label": "Progress", "aria-valuemin": "0" });
        prog.appendChild(meter);
        p.appendChild(prog);

        sessionCard = card("Reading Session", "rr-session");
        p.appendChild(sessionCard);

        var chartCard = card("Reading Progress Over Time");
        var chartHost = h("div", "rr-chart");
        chartCard.appendChild(chartHost);
        p.appendChild(chartCard);

        var notes = card("Notes");
        notes.appendChild(h("p", "rr-line", "Added to Library: " + longDate(b.added)));
        var started = h("p", "rr-line");
        notes.appendChild(started);
        p.appendChild(notes);

        function updateDetail() {
          dotEl.style.background = STATUS[b.status].color;
          pageText.textContent = "Page " + b.page + " of " + b.pages;
          pctText.textContent = pct(b) + "%";
          meter.style.setProperty("--v", String(b.pages ? b.page / b.pages : 0));
          meter.setAttribute("aria-valuemax", String(b.pages));
          meter.setAttribute("aria-valuenow", String(b.page));
          meter.setAttribute("aria-valuetext", "Page " + b.page + " of " + b.pages);
          [].forEach.call(prog.querySelectorAll(".rr-seg-btn"), function (btn, i) {
            var on = ["want", "reading", "finished"][i] === b.status;
            btn.setAttribute("aria-checked", on ? "true" : "false");
            btn.tabIndex = on ? 0 : -1;
          });
          started.textContent = b.entries.length ? "Started Reading: " + longDate(b.entries[0].date) : "Not started yet";
          drawChart(chartHost, b);
          renderSession();
        }
        b.updateDetail = updateDetail;
        updateDetail();
        if (focusSel) { var f = p.querySelector(focusSel); if (f) f.focus(); }
      }

      function drawChart(hostEl, b) {
        OS.util.clear(hostEl);
        if (b.entries.length < 2) { hostEl.appendChild(h("p", "rr-chart-empty", "Log a reading session to start the chart.")); return; }
        var W = 300, H = 140, L = 6, R = 34, T = 10, B = 22;
        var t0 = b.entries[0].date.getTime(), t1 = b.entries[b.entries.length - 1].date.getTime();
        var span = Math.max(1, t1 - t0);
        var maxP = Math.max(50, Math.ceil(b.pages / 50) * 50);
        var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, "class": "rr-chart-svg", role: "img", "aria-label": "Pages read over time: from page " + b.entries[0].page + " on " + shortDate(b.entries[0].date) + " to page " + b.entries[b.entries.length - 1].page + " on " + shortDate(b.entries[b.entries.length - 1].date) });
        function x(t) { return L + (W - L - R) * (t - t0) / span; }
        function y(pg) { return T + (H - T - B) * (1 - pg / maxP); }
        [0, 0.5, 1].forEach(function (f) {
          var v = Math.round(maxP * f);
          svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), "class": "rr-grid" }));
          var tx = svgEl("text", { x: W - R + 6, y: y(v) + 4, "class": "rr-axis" });
          tx.textContent = String(v);
          svg.appendChild(tx);
        });
        var first = b.entries[0], last = b.entries[b.entries.length - 1];
        [first, last].forEach(function (en, i) {
          var tx = svgEl("text", { x: i ? W - R : L, y: H - 6, "class": "rr-axis", "text-anchor": i ? "end" : "start" });
          tx.textContent = shortDate(en.date);
          svg.appendChild(tx);
        });
        var d = b.entries.map(function (en, i) { return (i ? "L" : "M") + x(en.date.getTime()).toFixed(1) + " " + y(en.page).toFixed(1); }).join(" ");
        var area = d + " L" + x(t1).toFixed(1) + " " + y(0) + " L" + x(t0).toFixed(1) + " " + y(0) + " Z";
        svg.appendChild(svgEl("path", { d: area, "class": "rr-area" }));
        svg.appendChild(svgEl("path", { d: d, "class": "rr-line-path" }));
        svg.appendChild(svgEl("circle", { cx: x(t1), cy: y(last.page), r: 3.5, "class": "rr-point" }));
        hostEl.appendChild(svg);
      }

      /* ---------- Reading session timer ---------- */
      function renderSession() {
        if (!sessionCard || !openBook) return;
        var b = openBook;
        while (sessionCard.childNodes.length > 1) sessionCard.removeChild(sessionCard.lastChild);
        var mine = session && session.book === b;
        if (session && !mine) {
          sessionCard.appendChild(h("p", "rr-line rr-dim", "A session for “" + session.book.title + "” is in progress. One session runs at a time."));
          return;
        }
        if (b.status === "finished") {
          sessionCard.appendChild(h("p", "rr-line rr-dim", "Finished. Switch the status back to Reading to log another session."));
          return;
        }
        timerEl = h("div", "rr-timer" + (mine && session.running ? " is-running" : ""), clock(mine ? session.sec : 0), { role: "timer", "aria-label": "Session time" });
        sessionCard.appendChild(timerEl);
        sessionCard.appendChild(h("p", "rr-timer-sub", mine ? (session.running ? "Reading since page " + session.startPage : "Paused at " + clock(session.sec)) : "Start a timer when you sit down to read."));
        var row = h("div", "rr-session-actions");
        if (!mine) {
          var start = h("button", "rr-btn rr-btn--primary rr-start", null, { type: "button" });
          start.appendChild(icon("play"));
          start.appendChild(h("span", null, "Start Session"));
          start.addEventListener("click", function () { startSession(b); });
          row.appendChild(start);
        } else {
          var pr = h("button", "rr-btn rr-pause", null, { type: "button" });
          pr.appendChild(icon(session.running ? "pause" : "play"));
          pr.appendChild(h("span", null, session.running ? "Pause" : "Resume"));
          pr.addEventListener("click", function () { session.running ? pauseSession() : resumeSession(); });
          var end = h("button", "rr-btn rr-btn--primary rr-end", null, { type: "button" });
          end.appendChild(icon("stop"));
          end.appendChild(h("span", null, "End Session"));
          end.addEventListener("click", function () { if (session.running) pauseSession(true); openSaveSheet(); });
          row.appendChild(pr);
          row.appendChild(end);
        }
        sessionCard.appendChild(row);
      }
      function startTicking() {
        stopTicking();
        tick = setInterval(function () {
          if (!session || !session.running) return;
          session.sec += 1;
          if (timerEl && openBook === session.book) timerEl.textContent = clock(session.sec);
          if (session.sec % 60 === 0 && Date.now() - lastAnnounce > 30000) announce(Math.floor(session.sec / 60) + " minute" + (session.sec >= 120 ? "s" : "") + " read");
        }, 1000);
      }
      function stopTicking() { if (tick) { clearInterval(tick); tick = 0; } }
      function startSession(b) {
        if (session) return;
        session = { book: b, startPage: b.page, sec: 0, running: true, hour: new Date().getHours() };
        if (b.status === "want") { b.status = "reading"; }
        startTicking();
        b.updateDetail();
        focusIn(".rr-pause");
        announce("Session started for " + b.title);
      }
      function pauseSession(quiet) {
        session.running = false;
        stopTicking();
        if (!quiet) { renderSession(); focusIn(".rr-pause"); announce("Paused at " + clock(session.sec)); }
      }
      function resumeSession() {
        session.running = true;
        startTicking();
        renderSession();
        focusIn(".rr-pause");
        announce("Resumed");
      }
      function focusIn(sel) { var n = panels.library.querySelector(sel); if (n) n.focus(); }

      /* ---------- Sheets (dialogs) ---------- */
      function openSheetShell(title, build) {
        if (sheet) return null;
        lastFocus = document.activeElement;
        var scrim = h("div", "rr-scrim");
        var dlg = h("div", "rr-sheet", null, { role: "dialog", "aria-modal": "true", "aria-labelledby": "rr-sheet-title-" + (++seq) });
        dlg.appendChild(h("span", "rr-grabber", null, { "aria-hidden": "true" }));
        var bar = h("div", "rr-sheet-bar");
        var cancel = h("button", "rr-text-btn", "Cancel", { type: "button" });
        var ok = h("button", "rr-text-btn rr-text-btn--strong", "Save", { type: "button" });
        bar.appendChild(cancel);
        bar.appendChild(h("h3", "rr-sheet-title", title, { id: "rr-sheet-title-" + seq }));
        bar.appendChild(ok);
        dlg.appendChild(bar);
        var api = { dlg: dlg, ok: ok, cancel: cancel, scrim: scrim, onCancel: null, onOk: null };
        build(api);
        cancel.addEventListener("click", function () { closeSheet(); if (api.onCancel) api.onCancel(); });
        scrim.addEventListener("click", function () { closeSheet(); if (api.onCancel) api.onCancel(); });
        ok.addEventListener("click", function () { if (!ok.disabled && api.onOk) api.onOk(); });
        dlg.addEventListener("keydown", function (e) {
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSheet(); if (api.onCancel) api.onCancel(); return; }
          if (e.key !== "Tab") return;
          var f = [].filter.call(dlg.querySelectorAll("button, input"), function (n) { return !n.disabled && n.tabIndex !== -1; });
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
        app.inert = true;
        app.setAttribute("aria-hidden", "true");
        screen.appendChild(scrim);
        screen.appendChild(dlg);
        sheet = api;
        if (reduced) dlg.classList.add("is-instant");
        else void dlg.offsetWidth;
        dlg.classList.add("is-open");
        scrim.classList.add("is-open");
        return api;
      }
      function closeSheet(focusTarget) {
        if (!sheet) return;
        var s = sheet;
        sheet = null;
        app.inert = false;
        app.removeAttribute("aria-hidden");
        s.dlg.remove();
        s.scrim.remove();
        var t = focusTarget || (lastFocus && root.contains(lastFocus) ? lastFocus : null);
        if (t) t.focus();
      }

      function openAddSheet() {
        var api = openSheetShell("Add Book", function (a) {
          a.ok.textContent = "Add";
          a.ok.disabled = true;
          var form = h("div", "rr-form");
          function field(label, type, attrs) {
            var lid = id("f");
            var wrap = h("div", "rr-field");
            wrap.appendChild(h("label", "rr-field-label", label, { "for": lid }));
            var inp = h("input", "rr-field-input", null, Object.assign({ id: lid, type: type, autocomplete: "off" }, attrs || {}));
            wrap.appendChild(inp);
            form.appendChild(wrap);
            return inp;
          }
          var t = field("Title", "text", { placeholder: "e.g. The Time Machine", maxlength: "80" });
          var au = field("Author", "text", { placeholder: "e.g. H. G. Wells", maxlength: "60" });
          var pg = field("Total pages", "number", { placeholder: "e.g. 118", min: "1", max: "5000", inputmode: "numeric" });
          a.dlg.appendChild(h("p", "rr-sheet-section", "Book Info"));
          a.dlg.appendChild(form);
          a.dlg.appendChild(h("p", "rr-sheet-hint", "New books start in Want to Read."));
          function valid() { var n = parseInt(pg.value, 10); return t.value.trim() && au.value.trim() && n >= 1 && n <= 5000; }
          [t, au, pg].forEach(function (inp) {
            inp.addEventListener("input", function () { a.ok.disabled = !valid(); });
            inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (valid()) a.onOk(); } });
          });
          a.onOk = function () {
            if (!valid()) return;
            var b = { id: "n" + (++seq), title: t.value.trim(), author: au.value.trim(), pages: parseInt(pg.value, 10), page: 0, status: "want", added: daysAgo(0), entries: [] };
            books.unshift(b);
            filter = "all";
            query = "";
            closeSheet();
            renderLibrary();
            fillList(b.id);
            var row = listEl.querySelector('[data-book="' + b.id + '"]');
            if (row) row.focus();
            announce("Added " + b.title + " to Want to Read");
          };
          a.focusFirst = t;
        });
        if (api) api.focusFirst.focus();
      }

      function openSaveSheet() {
        var s = session, b = s.book;
        var value = Math.min(b.pages, s.startPage + Math.max(1, Math.round(s.sec / 90)));
        if (value <= s.startPage) value = Math.min(b.pages, s.startPage + 1);
        var api = openSheetShell("Save Session", function (a) {
          a.ok.textContent = "Save";
          a.dlg.appendChild(h("p", "rr-save-lede", b.title));
          a.dlg.appendChild(h("p", "rr-sheet-hint", "Time read: " + clock(s.sec) + ". Started on page " + s.startPage + "."));
          var lid = id("pg");
          a.dlg.appendChild(h("label", "rr-sheet-section", "What page did you reach?", { "for": lid }));
          var step = h("div", "rr-stepper");
          var minus = h("button", "rr-step-btn", null, { type: "button", "aria-label": "One page back" });
          minus.appendChild(icon("minus"));
          var inp = h("input", "rr-step-input", null, { id: lid, type: "number", min: String(s.startPage), max: String(b.pages), inputmode: "numeric" });
          var plus = h("button", "rr-step-btn", null, { type: "button", "aria-label": "One page forward" });
          plus.appendChild(icon("plus"));
          var of = h("span", "rr-step-of", "of " + b.pages);
          step.appendChild(minus);
          step.appendChild(inp);
          step.appendChild(plus);
          step.appendChild(of);
          a.dlg.appendChild(step);
          var quick = h("div", "rr-quick");
          [5, 10, 25].forEach(function (n) {
            var q = h("button", "rr-chip", "+" + n, { type: "button", "aria-label": "Add " + n + " pages" });
            q.addEventListener("click", function () { set(value + n); });
            quick.appendChild(q);
          });
          a.dlg.appendChild(quick);
          var note = h("p", "rr-sheet-hint rr-save-note", null, { "aria-live": "polite" });
          a.dlg.appendChild(note);
          function set(v) {
            v = Math.max(s.startPage, Math.min(b.pages, isNaN(v) ? s.startPage : v));
            value = v;
            inp.value = String(v);
            minus.disabled = v <= s.startPage;
            plus.disabled = v >= b.pages;
            note.textContent = (v - s.startPage) + " page" + (v - s.startPage === 1 ? "" : "s") + " this session" + (v >= b.pages ? ". This finishes the book." : ".");
          }
          minus.addEventListener("click", function () { set(value - 1); if (minus.disabled) inp.focus(); });
          plus.addEventListener("click", function () { set(value + 1); if (plus.disabled) inp.focus(); });
          inp.addEventListener("change", function () { set(parseInt(inp.value, 10)); });
          inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); set(parseInt(inp.value, 10)); a.onOk(); } });
          set(value);
          a.onCancel = function () { renderSession(); focusIn(".rr-pause"); };
          a.onOk = function () {
            set(parseInt(inp.value, 10));
            var read = value - s.startPage;
            b.page = value;
            if (!b.entries.length) b.entries.push({ date: daysAgo(0), page: s.startPage });
            b.entries.push({ date: new Date(), page: value });
            if (b.status === "want" && value > 0) b.status = "reading";
            var finished = value >= b.pages;
            if (finished) b.status = "finished";
            week[6] += read;
            activeHour = s.hour;
            session = null;
            stopTicking();
            closeSheet();
            if (openBook === b && b.updateDetail) b.updateDetail();
            var f = panels.library.querySelector(".rr-start") || panels.library.querySelector(".rr-back");
            if (f) f.focus();
            announce(finished ? "Saved. You finished " + b.title + "." : "Saved. Page " + value + " of " + b.pages + ", " + read + " pages this session.");
          };
          a.focusFirst = inp;
        });
        if (api) { api.focusFirst.focus(); api.focusFirst.select(); }
      }

      /* ---------- Stats ---------- */
      function renderStats() {
        var p = panels.stats;
        OS.util.clear(p);
        p.appendChild(h("div", "rr-topbar"));
        p.appendChild(h("h2", "rr-large", "Reading Statistics"));
        var finished = books.filter(function (b) { return b.status === "finished"; }).length;
        var best = 0, run = 0;
        week.forEach(function (n) { run = n > 0 ? run + 1 : 0; best = Math.max(best, run); });
        var total = week.reduce(function (a, n) { return a + n; }, 0);
        var grid = h("div", "rr-stat-grid");
        [
          [String(finished), "Books Finished"],
          [best ? best + (best === 1 ? " Day" : " Days") : "No Streak", "Longest Streak"],
          [String(Math.round(total / 7)), "Average Pages per Day"],
          [hourLabel(activeHour), "Most Active Reading Hour"]
        ].forEach(function (s) {
          var c = h("div", "rr-stat");
          c.appendChild(h("span", "rr-stat-value", s[0]));
          c.appendChild(h("span", "rr-stat-key", s[1]));
          grid.appendChild(c);
        });
        p.appendChild(grid);

        var trend = card("Your Reading Trend");
        trend.appendChild(h("p", "rr-line rr-dim", total + " pages in the last 7 days"));
        var max = Math.max.apply(null, week.concat([10]));
        var bars = h("ol", "rr-bars", null, { "aria-label": "Pages per day, last 7 days" });
        week.forEach(function (n, i) {
          var d = daysAgo(6 - i);
          var li = h("li", "rr-bar" + (i === 6 ? " is-today" : ""));
          var col = h("span", "rr-bar-col", null, { "aria-hidden": "true" });
          var fill = h("span", "rr-bar-fill");
          fill.style.height = Math.max(n ? 6 : 0, Math.round(100 * n / max)) + "%";
          col.appendChild(fill);
          li.appendChild(h("span", "rr-bar-n", String(n), { "aria-hidden": "true" }));
          li.appendChild(col);
          var lab = i === 6 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" });
          li.appendChild(h("span", "rr-bar-day", i === 6 ? "Today" : lab.slice(0, 1), { "aria-hidden": "true" }));
          li.appendChild(h("span", "rr-sr", lab + ": " + n + " pages"));
          bars.appendChild(li);
        });
        trend.appendChild(bars);
        p.appendChild(trend);

        var shelf = card("On the Shelf");
        ["reading", "want", "finished"].forEach(function (st) {
          var n = books.filter(function (b) { return b.status === st; }).length;
          var row = h("div", "rr-shelf-row");
          var dt = h("span", "rr-shelf-dot", null, { "aria-hidden": "true" });
          dt.style.background = STATUS[st].color;
          row.appendChild(dt);
          row.appendChild(h("span", "rr-shelf-label", STATUS[st].label));
          row.appendChild(h("span", "rr-shelf-n", String(n)));
          shelf.appendChild(row);
        });
        p.appendChild(shelf);
      }

      renderLibrary();
      selectTab("library");

      return function cleanup() {
        stopTicking();
        timers.forEach(clearTimeout);
        timers.length = 0;
        session = null;
        sheet = null;
      };
    }
  });
})();
