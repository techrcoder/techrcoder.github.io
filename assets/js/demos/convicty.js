/* demos/convicty.js — owner: lane L8 demos-mac (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Contract: .claude/plans/rohanos-build.md (3.1).

   A mock of Convicty, the market conviction journal: dated notes with a stance, conviction 1-5,
   a horizon and tickers; a timeline per ticker; quick capture; on-demand summaries with a preview
   of exactly what would be sent. Every ticker, company and note here is made up (Northwind,
   Contoso and Fabrikam are stock sample names). No prices, no positions, no advice. The summary
   is canned text written for these sample notes: nothing is sent. Memory only: nothing is saved. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;

  /* ───────────── sample data (invented) ───────────── */

  var TICKERS = [
    { sym: "AAA", name: "Northwind" },
    { sym: "BBB", name: "Contoso" },
    { sym: "CCC", name: "Fabrikam" }
  ];

  var NOTES = [
    { date: "2026-09-08", sym: "AAA", stance: "bullish", conv: 3, horizon: "Months", text: "Northwind's new product line seems to be landing well. Want to see the next quarterly update before I lean in harder." },
    { date: "2026-09-15", sym: "BBB", stance: "bearish", conv: 3, horizon: "Months", text: "Contoso leans heavily on one big customer. If that contract wobbles, the whole story gets harder to tell." },
    { date: "2026-10-02", sym: "AAA", stance: "bullish", conv: 4, horizon: "Months", text: "The update backed the story up: demand steady, plans unchanged. Conviction up a notch." },
    { date: "2026-10-09", sym: "CCC", stance: "neutral", conv: 2, horizon: "Months", text: "Fabrikam is new to me. Reading its last two annual reports before I form a view." },
    { date: "2026-10-20", sym: "BBB", stance: "bearish", conv: 4, horizon: "Weeks", text: "Read that the big contract's renewal slipped. The worry from September looks more real." },
    { date: "2026-10-28", sym: "", stance: "neutral", conv: 2, horizon: "Months", text: "#rates No strong view on rates. Writing that down so I can check later whether staying neutral was right." },
    { date: "2026-11-06", sym: "AAA", stance: "neutral", conv: 3, horizon: "Weeks", text: "Mood around Northwind feels stretched. Nothing broken in the story, just less edge in the near term." },
    { date: "2026-11-13", sym: "CCC", stance: "bullish", conv: 3, horizon: "Years", text: "The reports read cleaner than I expected. Early, but leaning positive over a long horizon." },
    { date: "2026-11-24", sym: "BBB", stance: "neutral", conv: 2, horizon: "Months", text: "The renewal went through after all. The bear case is weaker; stepping back to watching." },
    { date: "2026-12-01", sym: "AAA", stance: "bullish", conv: 4, horizon: "Years", text: "Long view unchanged. The near-term noise does not touch the multi-year case for the new line." },
    { date: "2026-12-08", sym: "CCC", stance: "bullish", conv: 4, horizon: "Months", text: "A second read agrees with the first. Watching how the new plant ramps up." }
  ];

  // Written in advance for the sample notes above (shown as sample output, never generated).
  var SUMMARIES = {
    all: "Across the sample notes, the view on Northwind (AAA) stayed constructive, with one pause in November when the mood felt stretched. Contoso (BBB) went from a growing bear case to neutral once the contract renewal went through. Fabrikam (CCC) moved from learning to leaning positive. The single macro note records no view on rates, on purpose, to check later.",
    AAA: "Your view on Northwind (AAA) built from cautious interest in September to higher conviction after the October update. In November you marked a short-term pause, saying the story was intact but the mood stretched. By December you were back to a long-horizon positive view. The thread running through every note is the new product line.",
    BBB: "Your view on Contoso (BBB) began as a concentration worry: too much rides on one customer. It firmed in October when the renewal slipped, then softened to neutral in late November once the renewal went through. The open question you left yourself is whether the dependence on one customer is still the real risk.",
    CCC: "On Fabrikam (CCC) you started with no view and a reading list. Reading the annual reports moved you to a tentative positive view over years, and a second read in December raised conviction. The next thing you said you would watch is how the new plant ramps up."
  };

  var STANCES = [["bullish", "Bullish"], ["neutral", "Neutral"], ["bearish", "Bearish"]];
  var HORIZONS = ["Days", "Weeks", "Months", "Years"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function parse(d) { var p = d.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmt(d) { var x = parse(d); return DAYS[x.getDay()] + " " + x.getDate() + " " + MONTHS[x.getMonth()] + " " + x.getFullYear(); }
  function short(d) { var x = parse(d); return x.getDate() + " " + MONTHS[x.getMonth()]; }
  function iso(x) { return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  function stanceLabel(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ───────────── the demo ───────────── */

  OS.registerDemo("convicty", {
    kind: "app",
    title: "Convicty",
    mount: function (host, ctx) {
      var h = OS.util.h, clear = OS.util.clear;
      var reduced = !!(ctx && ctx.reduced) || OS.util.reduced();
      var timers = [];
      var uid = "cv" + Math.random().toString(36).slice(2, 7);
      function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }

      var notes = NOTES.map(function (n, i) { var c = {}; for (var k in n) c[k] = n[k]; c.id = i + 1; c.sample = true; return c; });
      var seq = notes.length;
      var st = { scope: "all", view: "list", focus: 0, dot: null };

      var root = h("div", "osd osd-convicty");
      var live = h("div", "osd-cv-sr", null, { role: "status", "aria-live": "polite" });
      var mac = h("div", "osd-mac");
      var foot = h("p", "osd-cv-foot", "Sample notes on made-up tickers. Not a trade log, not advice.");
      root.appendChild(mac);
      root.appendChild(foot);
      root.appendChild(live);
      host.appendChild(root);
      function say(t) { live.textContent = ""; later(function () { live.textContent = t; }, 30); }

      /* sidebar */
      var side = h("nav", "osd-sidebar", null, { "aria-label": "Library" });
      var scopes = [{ id: "all", label: "All notes" }].concat(TICKERS.map(function (t) { return { id: t.sym, label: t.sym, sub: t.name }; }));
      var sideBtns = [];
      side.appendChild(h("p", "osd-sidebar-heading", "Library"));
      scopes.forEach(function (sc, i) {
        if (i === 1) side.appendChild(h("p", "osd-sidebar-heading", "Tickers"));
        var b = h("button", "osd-side-item osd-cv-scope", null, { type: "button", "aria-current": String(i === 0) });
        var badge = h("span", "osd-cv-scope-badge" + (i === 0 ? " is-all" : ""), i === 0 ? "≡" : sc.label.charAt(0));
        b.appendChild(badge);
        var t = h("span", "osd-cv-scope-text");
        t.appendChild(h("span", "osd-cv-scope-label", sc.label));
        if (sc.sub) t.appendChild(h("span", "osd-cv-scope-sub", sc.sub));
        b.appendChild(t);
        b.appendChild(h("span", "osd-cv-scope-n", ""));
        b.addEventListener("click", function () { setScope(sc.id); });
        b.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          var n = (i + d + scopes.length) % scopes.length;
          sideBtns[n].focus(); setScope(scopes[n].id);
        });
        side.appendChild(b);
        sideBtns.push(b);
      });
      mac.appendChild(side);

      /* main */
      var main = h("div", "osd-main");
      var bar = h("div", "osd-toolbar osd-cv-bar");
      var title = h("h2", "osd-toolbar-title", "All notes");
      bar.appendChild(title);
      var seg = h("div", "osd-seg osd-cv-seg", null, { role: "group", "aria-label": "View" });
      var segBtns = [["list", "List"], ["timeline", "Timeline"]].map(function (v) {
        var b = h("button", null, v[1], { type: "button", "aria-pressed": String(v[0] === "list") });
        b.addEventListener("click", function () { setView(v[0]); });
        seg.appendChild(b);
        return b;
      });
      bar.appendChild(seg);
      var sumBtn = h("button", "osd-btn", "Summarize", { type: "button", "aria-haspopup": "dialog" });
      var newBtn = h("button", "osd-btn osd-btn--primary", "New note", { type: "button", "aria-haspopup": "dialog", "aria-keyshortcuts": "N" });
      bar.appendChild(sumBtn);
      bar.appendChild(newBtn);
      main.appendChild(bar);
      var scroll = h("div", "osd-scroll osd-cv-scroll");
      main.appendChild(scroll);
      mac.appendChild(main);

      function inScope() {
        return notes.filter(function (n) { return st.scope === "all" || n.sym === st.scope; })
          .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id; });
      }
      function tickerName(sym) { for (var i = 0; i < TICKERS.length; i++) if (TICKERS[i].sym === sym) return TICKERS[i].name; return ""; }

      function setScope(id) {
        st.scope = id; st.focus = 0; st.dot = null;
        sideBtns.forEach(function (b, k) { b.setAttribute("aria-current", String(scopes[k].id === id)); });
        render();
      }
      function setView(v) {
        st.view = v;
        segBtns[0].setAttribute("aria-pressed", String(v === "list"));
        segBtns[1].setAttribute("aria-pressed", String(v === "timeline"));
        render();
      }

      function counts() {
        scopes.forEach(function (sc, k) {
          var n = notes.filter(function (x) { return sc.id === "all" || x.sym === sc.id; }).length;
          sideBtns[k].querySelector(".osd-cv-scope-n").textContent = String(n);
        });
      }

      function render() {
        counts();
        title.textContent = st.scope === "all" ? "All notes" : st.scope + " · " + tickerName(st.scope);
        clear(scroll);
        if (st.view === "list") renderList(); else renderTimeline();
      }

      function dots(conv) {
        var w = h("span", "osd-cv-dots", null, { role: "img", "aria-label": "Conviction " + conv + " of 5" });
        for (var i = 1; i <= 5; i++) w.appendChild(h("span", "osd-cv-d" + (i <= conv ? " is-on" : "")));
        return w;
      }
      function stanceChip(s) { return h("span", "osd-cv-stance osd-cv-stance--" + s, stanceLabel(s)); }

      /* list */
      function renderList() {
        var list = inScope();
        if (!list.length) { scroll.appendChild(h("p", "osd-cv-empty osd-muted", "No notes yet. Press New note to add one.")); return; }
        var ul = h("ul", "osd-cv-list", null, { role: "listbox", "aria-label": title.textContent });
        var items = [];
        st.focus = Math.min(st.focus, list.length - 1);
        list.forEach(function (n, i) {
          var li = h("li", "osd-cv-note", null, { role: "option", tabindex: i === st.focus ? "0" : "-1", "aria-selected": String(i === st.focus),
            "aria-label": fmt(n.date) + ", " + (n.sym || "no ticker") + ", " + n.stance + ", conviction " + n.conv + " of 5, horizon " + n.horizon.toLowerCase() + ". " + n.text });
          var meta = h("div", "osd-cv-meta", null, { "aria-hidden": "true" });
          meta.appendChild(h("span", "osd-cv-date", fmt(n.date)));
          if (n.sym) meta.appendChild(h("span", "osd-cv-ticker", n.sym));
          meta.appendChild(stanceChip(n.stance));
          meta.appendChild(dots(n.conv));
          meta.appendChild(h("span", "osd-cv-horizon", n.horizon));
          if (!n.sample) meta.appendChild(h("span", "osd-cv-new", "New"));
          li.appendChild(meta);
          li.appendChild(h("p", "osd-cv-text", n.text, { "aria-hidden": "true" }));
          li.addEventListener("click", function () { move(i); });
          li.addEventListener("keydown", function (e) {
            var k = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
            if (k === null) return;
            e.preventDefault();
            move(Math.max(0, Math.min(list.length - 1, k)));
          });
          ul.appendChild(li);
          items.push(li);
        });
        function move(k) {
          st.focus = k;
          items.forEach(function (el, j) { el.setAttribute("tabindex", j === k ? "0" : "-1"); el.setAttribute("aria-selected", String(j === k)); });
          items[k].focus();
        }
        scroll.appendChild(ul);
      }

      /* timeline: dots along a date axis, coloured by stance, sized by conviction */
      function renderTimeline() {
        var list = inScope().slice().reverse();
        var wrap = h("div", "osd-cv-tl");
        var legend = h("div", "osd-cv-legend", null, { "aria-hidden": "true" });
        STANCES.forEach(function (s) {
          var l = h("span", "osd-cv-leg");
          l.appendChild(h("span", "osd-cv-leg-dot osd-cv-dot--" + s[0]));
          l.appendChild(document.createTextNode(s[1]));
          legend.appendChild(l);
        });
        legend.appendChild(h("span", "osd-cv-leg osd-muted", "Size = conviction"));
        wrap.appendChild(legend);
        if (!list.length) { wrap.appendChild(h("p", "osd-cv-empty osd-muted", "No notes yet.")); scroll.appendChild(wrap); return; }

        var t0 = parse(list[0].date).getTime(), t1 = parse(list[list.length - 1].date).getTime();
        var pad = Math.max(5 * 864e5, (t1 - t0) * 0.06);
        t0 -= pad; t1 += pad;
        var pos = function (d) { return ((parse(d).getTime() - t0) / (t1 - t0)) * 100; };

        var lanes = st.scope === "all" ? TICKERS.map(function (t) { return t.sym; }).concat(list.some(function (n) { return !n.sym; }) ? [""] : []) : [st.scope];
        var chart = h("div", "osd-cv-chart");
        var all = [];
        lanes.forEach(function (sym) {
          var lane = h("div", "osd-cv-lane");
          lane.appendChild(h("span", "osd-cv-lane-label", sym || "Macro"));
          var track = h("div", "osd-cv-track", null, { role: "group", "aria-label": (sym ? sym + " · " + tickerName(sym) : "Macro notes") });
          list.filter(function (n) { return n.sym === sym; }).forEach(function (n) {
            var size = 10 + n.conv * 3;
            var b = h("button", "osd-cv-dot osd-cv-dot--" + n.stance, null, { type: "button", tabindex: "-1",
              "aria-label": short(n.date) + ", " + n.stance + ", conviction " + n.conv + ": " + n.text });
            b.style.left = pos(n.date) + "%";
            b.style.width = b.style.height = size + "px";
            b.addEventListener("click", function () { select(n.id, true); });
            track.appendChild(b);
            all.push({ n: n, el: b });
          });
          lane.appendChild(track);
          chart.appendChild(lane);
        });
        // Month ticks
        var axis = h("div", "osd-cv-axis", null, { "aria-hidden": "true" });
        var m = new Date(t0); m = new Date(m.getFullYear(), m.getMonth() + 1, 1);
        while (m.getTime() < t1) {
          var tick = h("span", "osd-cv-tick", MONTHS[m.getMonth()]);
          tick.style.left = ((m.getTime() - t0) / (t1 - t0)) * 100 + "%";
          axis.appendChild(tick);
          m = new Date(m.getFullYear(), m.getMonth() + 1, 1);
        }
        chart.appendChild(axis);
        wrap.appendChild(chart);
        wrap.appendChild(h("p", "osd-cv-small osd-muted", "Left and right arrows step through the notes in date order."));
        var detail = h("div", "osd-cv-detail", null, { "aria-live": "polite" });
        wrap.appendChild(detail);
        scroll.appendChild(wrap);

        all.sort(function (a, b) { return a.n.date < b.n.date ? -1 : a.n.date > b.n.date ? 1 : a.n.id - b.n.id; });
        function select(id, focus) {
          st.dot = id;
          var cur = 0;
          all.forEach(function (x, k) {
            var on = x.n.id === id;
            if (on) cur = k;
            x.el.classList.toggle("is-sel", on);
            x.el.setAttribute("tabindex", on ? "0" : "-1");
            x.el.setAttribute("aria-pressed", String(on));
          });
          var n = all[cur].n;
          clear(detail);
          var meta = h("div", "osd-cv-meta");
          meta.appendChild(h("span", "osd-cv-date", fmt(n.date)));
          if (n.sym) meta.appendChild(h("span", "osd-cv-ticker", n.sym));
          meta.appendChild(stanceChip(n.stance));
          meta.appendChild(dots(n.conv));
          meta.appendChild(h("span", "osd-cv-horizon", n.horizon));
          detail.appendChild(meta);
          detail.appendChild(h("p", "osd-cv-text", n.text));
          if (focus) all[cur].el.focus();
        }
        chart.addEventListener("keydown", function (e) {
          if (!e.target.classList.contains("osd-cv-dot")) return;
          var k = -1;
          all.forEach(function (x, j) { if (x.el === e.target) k = j; });
          var n = e.key === "ArrowRight" || e.key === "ArrowDown" ? k + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
          if (n === null) return;
          e.preventDefault();
          select(all[Math.max(0, Math.min(all.length - 1, n))].n.id, true);
        });
        var start = st.dot && all.some(function (x) { return x.n.id === st.dot; }) ? st.dot : all[all.length - 1].n.id;
        select(start, false);
      }

      /* sheets (New note, Summarize): modal inside the window, focus trapped, Esc closes */
      var sheet = null;
      function openSheet(label, build, opener) {
        closeSheet(false);
        var wrap = h("div", "osd-cv-sheet-wrap");
        var box = h("div", "osd-cv-sheet", null, { role: "dialog", "aria-modal": "true", "aria-label": label });
        wrap.appendChild(box);
        build(box);
        root.appendChild(wrap);
        mac.setAttribute("inert", "");
        foot.setAttribute("inert", "");
        sheet = { wrap: wrap, box: box, opener: opener };
        wrap.addEventListener("keydown", function (e) {
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSheet(true); return; }
          if (e.key !== "Tab") return;
          var f = Array.prototype.filter.call(box.querySelectorAll("button, input, select, textarea, [tabindex='0']"), function (x) { return !x.disabled && x.offsetParent !== null; });
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
        wrap.addEventListener("pointerdown", function (e) { if (e.target === wrap) closeSheet(true); });
        var first = box.querySelector("[data-autofocus]") || box.querySelector("button, input, select, textarea");
        if (first) first.focus();
      }
      function closeSheet(focusBack) {
        if (!sheet) return;
        var s = sheet;
        sheet = null;
        timers.forEach(clearTimeout); timers.length = 0;
        s.wrap.parentNode.removeChild(s.wrap);
        mac.removeAttribute("inert");
        foot.removeAttribute("inert");
        if (focusBack && s.opener) s.opener.focus();
      }

      /* New note */
      function newNote() {
        openSheet("New note", function (box) {
          box.appendChild(h("h3", "osd-cv-sheet-title", "New note"));
          var form = h("form", "osd-cv-form");
          var draft = { sym: st.scope === "all" ? "" : st.scope, stance: "neutral", conv: 3, horizon: "Months" };

          function row(labelText, control, id) {
            var r = h("div", "osd-cv-frow");
            r.appendChild(id ? h("label", "osd-cv-flabel", labelText, { "for": id }) : h("span", "osd-cv-flabel", labelText, { id: control.getAttribute("aria-labelledby") }));
            r.appendChild(control);
            form.appendChild(r);
          }
          var tSel = h("select", "osd-field", null, { id: uid + "-tk" });
          tSel.appendChild(h("option", null, "No ticker", { value: "" }));
          TICKERS.forEach(function (t) { var o = h("option", null, t.sym + " · " + t.name, { value: t.sym }); if (t.sym === draft.sym) o.selected = true; tSel.appendChild(o); });
          row("Ticker", tSel, uid + "-tk");

          function radioGroup(name, opts, value, onPick) {
            var g = h("div", "osd-seg osd-cv-radio", null, { role: "radiogroup", "aria-labelledby": uid + "-" + name });
            var btns = opts.map(function (o, k) {
              var b = h("button", "osd-cv-rb" + (name === "stance" ? " osd-cv-rb--" + o[0] : ""), o[1], { type: "button", role: "radio", "aria-checked": String(o[0] === value), tabindex: o[0] === value ? "0" : "-1" });
              if (o[2]) b.setAttribute("aria-label", o[2]);
              b.addEventListener("click", function () { pick(k); });
              b.addEventListener("keydown", function (e) {
                var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                pick((k + d + opts.length) % opts.length);
                btns[(k + d + opts.length) % opts.length].focus();
              });
              g.appendChild(b);
              return b;
            });
            function pick(k) {
              btns.forEach(function (b, j) { b.setAttribute("aria-checked", String(j === k)); b.setAttribute("tabindex", j === k ? "0" : "-1"); });
              onPick(opts[k][0]);
            }
            return g;
          }
          row("Stance", radioGroup("stance", STANCES, draft.stance, function (v) { draft.stance = v; }));
          row("Conviction", radioGroup("conv", [[1, "1", "Conviction 1"], [2, "2", "Conviction 2"], [3, "3", "Conviction 3"], [4, "4", "Conviction 4"], [5, "5", "Conviction 5"]], draft.conv, function (v) { draft.conv = v; }));
          var hSel = h("select", "osd-field", null, { id: uid + "-hz" });
          HORIZONS.forEach(function (x) { var o = h("option", null, x, { value: x }); if (x === draft.horizon) o.selected = true; hSel.appendChild(o); });
          row("Horizon", hSel, uid + "-hz");
          var ta = h("textarea", "osd-field osd-cv-ta", null, { id: uid + "-tx", rows: "3", maxlength: "400", required: "", placeholder: "What do you think, and why?", "data-autofocus": "" });
          row("Note", ta, uid + "-tx");
          var err = h("p", "osd-cv-err", "Write a note first. It is the only required field.", { hidden: "" });
          form.appendChild(err);
          var actions = h("div", "osd-cv-actions");
          var cancel = h("button", "osd-btn", "Cancel", { type: "button" });
          cancel.addEventListener("click", function () { closeSheet(true); });
          actions.appendChild(cancel);
          actions.appendChild(h("button", "osd-btn osd-btn--primary", "Add note", { type: "submit" }));
          form.appendChild(actions);
          form.appendChild(h("p", "osd-cv-small osd-muted", "Kept in this window only. Nothing is saved."));
          form.addEventListener("submit", function (e) {
            e.preventDefault();
            var text = ta.value.trim();
            if (!text) { err.hidden = false; ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
            var n = { id: ++seq, date: iso(new Date()), sym: tSel.value, stance: draft.stance, conv: draft.conv, horizon: hSel.value, text: text, sample: false };
            notes.push(n);
            closeSheet(false);
            if (st.scope !== "all" && st.scope !== n.sym) setScope("all"); else { st.focus = 0; render(); }
            st.dot = n.id;
            if (st.view === "list") { var first = scroll.querySelector(".osd-cv-note"); if (first) first.focus(); }
            else { var sel = scroll.querySelector(".osd-cv-dot.is-sel"); if (sel) sel.focus(); }
            say("Note added" + (n.sym ? " to " + n.sym : "") + ": " + n.stance + ", conviction " + n.conv + ".");
          });
          box.appendChild(form);
        }, newBtn);
      }

      /* Summarize: preview what would be sent, then a canned sample summary */
      function summarize() {
        var list = inScope().slice().reverse();
        var scopeName = st.scope === "all" ? "all my notes" : st.scope + " (" + tickerName(st.scope) + ")";
        openSheet("Summarize", function (box) {
          box.appendChild(h("h3", "osd-cv-sheet-title", "Summarize " + (st.scope === "all" ? "all notes" : st.scope)));
          var body = h("div", "osd-cv-sum");
          box.appendChild(body);
          function stepPreview() {
            clear(body);
            body.appendChild(h("p", "osd-cv-small", "This is exactly what the app would send to Claude, and only when you press Send. In this demo nothing is sent."));
            var lines = ["Summarize how my view on " + scopeName + " developed, in one paragraph. Use only these notes. Do not give advice.", ""];
            list.forEach(function (n) { lines.push(n.date + " · " + (n.sym || "no ticker") + " · " + n.stance + " · conviction " + n.conv + "/5 · " + n.horizon.toLowerCase() + "\n  " + n.text); });
            var pre = h("pre", "osd-cv-pre", lines.join("\n"), { tabindex: "0", "aria-label": "Preview of what would be sent" });
            body.appendChild(pre);
            body.appendChild(h("p", "osd-cv-small osd-muted", list.length + " notes · " + lines.join("\n").length + " characters · model: Claude"));
            var actions = h("div", "osd-cv-actions");
            var cancel = h("button", "osd-btn", "Cancel", { type: "button" });
            cancel.addEventListener("click", function () { closeSheet(true); });
            var send = h("button", "osd-btn osd-btn--primary", "Send (shows sample output)", { type: "button", "data-autofocus": "" });
            send.addEventListener("click", stepResult);
            actions.appendChild(cancel); actions.appendChild(send);
            body.appendChild(actions);
            send.focus();
          }
          function stepResult() {
            clear(body);
            var thinking = h("p", "osd-cv-thinking osd-muted", "Summarizing…");
            body.appendChild(thinking);
            var show = function () {
              clear(body);
              var card = h("div", "osd-cv-out");
              card.appendChild(h("span", "osd-cv-sample-tag", "Sample output"));
              card.appendChild(h("p", "osd-cv-out-text", SUMMARIES[st.scope] || SUMMARIES.all));
              body.appendChild(card);
              var extra = notes.some(function (n) { return !n.sample && (st.scope === "all" || n.sym === st.scope); });
              body.appendChild(h("p", "osd-cv-small osd-muted", "Written in advance for the sample notes. Nothing was sent and no model ran." + (extra ? " Notes you added are in the preview but not in this text." : "")));
              var actions = h("div", "osd-cv-actions");
              var back = h("button", "osd-btn", "Back to preview", { type: "button" });
              back.addEventListener("click", stepPreview);
              var done = h("button", "osd-btn osd-btn--primary", "Done", { type: "button" });
              done.addEventListener("click", function () { closeSheet(true); });
              actions.appendChild(back); actions.appendChild(done);
              body.appendChild(actions);
              done.focus();
              say("Sample summary shown. Nothing was sent.");
            };
            if (reduced) show(); else later(show, 700);
          }
          stepPreview();
        }, sumBtn);
      }

      newBtn.addEventListener("click", newNote);
      sumBtn.addEventListener("click", summarize);
      // "N" opens a new note when focus is on the list or timeline (not in a field).
      root.addEventListener("keydown", function (e) {
        if (sheet || e.metaKey || e.ctrlKey || e.altKey) return;
        if ((e.key === "n" || e.key === "N") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); newNote(); }
      });

      render();

      return function cleanup() {
        timers.forEach(clearTimeout);
        timers.length = 0;
      };
    }
  });
})();
