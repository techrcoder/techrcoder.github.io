/* demos/assisty.js — owner: lane L7 demos-ios (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A mock of the Assisty iPhone app: Today (calendar blocks and tasks with checkboxes), Calendar,
   Projects and an Assistant tab with canned suggestions. The "+" button opens a capture sheet.
   Everything lives in memory and resets when the window closes. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;

  /* Constant SVG strings (written here, never from data). */
  var ICON = {
    status: '<svg viewBox="0 0 68 12" width="68" height="12"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/><path d="M31 3.2a8.6 8.6 0 0 1 6 2.4l1.2-1.2A10.3 10.3 0 0 0 31 1.5a10.3 10.3 0 0 0-7.2 2.9L25 5.6a8.6 8.6 0 0 1 6-2.4Zm0 3.4a5.2 5.2 0 0 1 3.6 1.4l1.2-1.2a6.9 6.9 0 0 0-9.6 0l1.2 1.2A5.2 5.2 0 0 1 31 6.6Zm0 3.4-1.9 1.9L31 13.8l1.9-1.9Z"/><rect x="45" y="1" width="20" height="10" rx="3" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="47" y="3" width="15" height="6" rx="1.5"/><rect x="66" y="4.5" width="1.5" height="3" rx=".7" fill-opacity=".4"/></g></svg>',
    today: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke-linecap="round"/><circle cx="8.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
    projects: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v8.3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/></svg>',
    assistant: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 3.5c.5 3.6 2.4 5.5 6 6-3.6.5-5.5 2.4-6 6-.5-3.6-2.4-5.5-6-6 3.6-.5 5.5-2.4 6-6Z"/><path d="M17.5 13.5c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3Z" opacity=".75"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4.5 18.5 11l-1.4 1.4-4.1-4.1V19.5h-2V8.3l-4.1 4.1L5.5 11Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 12.5 4 4 8-9"/></svg>'
  };

  function icon(name, cls) {
    var s = h("span", "as-ico" + (cls ? " " + cls : ""), null, { "aria-hidden": "true" });
    s.innerHTML = ICON[name];
    return s;
  }

  function fmt(mins) {
    var hr = Math.floor(mins / 60), m = mins % 60, ap = hr >= 12 ? "PM" : "AM";
    var h12 = hr % 12 === 0 ? 12 : hr % 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + ap;
  }
  function fmtShort(mins) { return fmt(mins).replace(" AM", "").replace(" PM", ""); }

  /* Invented sample data: generic tasks and blocks, no real people, courses or employers. */
  function sampleData() {
    return {
      projects: [
        { id: "study", name: "Study", color: "#3641dd" },
        { id: "home", name: "Home", color: "#ff9500" },
        { id: "health", name: "Health", color: "#34c759" },
        { id: "inbox", name: "Inbox", color: "#8e8e93" }
      ],
      events: [
        { day: "today", start: 540, end: 615, title: "Lecture", place: "Hall B" },
        { day: "today", start: 660, end: 720, title: "Study group", place: "Library" },
        { day: "today", start: 945, end: 990, title: "Dentist", place: "Main St." },
        { day: "today", start: 1110, end: 1170, title: "Dinner", place: "Home" },
        { day: "tomorrow", start: 600, end: 660, title: "Lecture", place: "Hall B" },
        { day: "tomorrow", start: 840, end: 900, title: "Bike repair pickup", place: "Shop" }
      ],
      tasks: [
        { id: "t1", title: "Draft lab report", project: "study", day: "today", time: null, done: false, note: "" },
        { id: "t2", title: "Gym", project: "health", day: "today", time: null, done: false, note: "" },
        { id: "t3", title: "Call the landlord", project: "home", day: "today", time: null, done: false, note: "" },
        { id: "t4", title: "Read chapter 4", project: "study", day: "today", time: null, done: true, note: "" },
        { id: "t5", title: "Pay the electric bill", project: "home", day: "today", time: null, done: false, note: "Due today" },
        { id: "t6", title: "Clean out the inbox", project: "inbox", day: "today", time: null, done: false, note: "Due Friday" },
        { id: "t7", title: "Grocery run", project: "home", day: "tomorrow", time: null, done: false, note: "" },
        { id: "t8", title: "Review flashcards", project: "study", day: "tomorrow", time: null, done: false, note: "" }
      ]
    };
  }

  var SUGGESTIONS = [
    {
      id: "afternoon", label: "Plan my afternoon",
      reply: "Between study group and the dentist you have 2:00 to 3:30 PM open. “Draft lab report” fits there.",
      action: "Schedule “Draft lab report” at 2:00 PM",
      task: "t1", day: "today", time: 840,
      done: "Done. “Draft lab report” is on your schedule at 2:00 PM."
    },
    {
      id: "wait", label: "What can wait until tomorrow?",
      reply: "“Clean out the inbox” isn’t due until Friday. Moving it frees up your evening.",
      action: "Move “Clean out the inbox” to tomorrow",
      task: "t6", day: "tomorrow", time: null,
      done: "Moved. “Clean out the inbox” is on tomorrow’s list."
    },
    {
      id: "gym", label: "Find time for the gym",
      reply: "Nothing is booked from 5:00 to 6:15 PM, before dinner.",
      action: "Schedule “Gym” at 5:00 PM",
      task: "t2", day: "today", time: 1020,
      done: "Done. “Gym” is set for 5:00 PM."
    }
  ];

  var TABS = [
    { id: "today", label: "Today" },
    { id: "calendar", label: "Calendar" },
    { id: "projects", label: "Projects" },
    { id: "assistant", label: "Assistant" }
  ];

  OS.registerDemo("assisty", {
    kind: "app",
    mount: function (host, ctx) {
      var reduced = !!((ctx && ctx.reduced) || OS.util.reduced());
      var D = sampleData();
      var timers = [];
      var uid = 0, seq = 100;
      var activeTab = "today";
      var busy = false;
      var used = {};
      var lastFocus = null;
      var sheet = null;

      function later(fn, ms) {
        var t = setTimeout(function () {
          var i = timers.indexOf(t);
          if (i >= 0) timers.splice(i, 1);
          fn();
        }, ms);
        timers.push(t);
        return t;
      }
      function id(p) { uid += 1; return "as-" + p + "-" + uid; }
      function project(pid) { for (var i = 0; i < D.projects.length; i++) if (D.projects[i].id === pid) return D.projects[i]; return D.projects[3]; }
      function task(tid) { for (var i = 0; i < D.tasks.length; i++) if (D.tasks[i].id === tid) return D.tasks[i]; return null; }

      /* ---------- shell ---------- */
      var root = h("div", "osd osd-assisty");
      var stage = h("div", "osd-stage");
      var phone = h("div", "osd-phone");
      var screen = h("div", "osd-phone-screen");
      phone.appendChild(h("div", "osd-phone-island", null, { "aria-hidden": "true" }));
      var status = h("div", "osd-phone-status", null, { "aria-hidden": "true" });
      status.appendChild(h("span", null, "9:41"));
      status.appendChild(icon("status", "as-status-ico"));
      screen.appendChild(status);

      var app = h("div", "as-app");
      var main = h("div", "as-main");
      var body = h("div", "osd-phone-body as-body");
      main.appendChild(body);
      var fab = h("button", "as-fab", null, { type: "button", "aria-label": "New task", title: "New task" });
      fab.appendChild(icon("plus"));
      main.appendChild(fab);
      app.appendChild(main);

      var tabbar = h("div", "as-tabs", null, { role: "tablist", "aria-label": "Assisty sections" });
      var tabBtns = {}, panels = {};
      TABS.forEach(function (t) {
        var b = h("button", "as-tab", null, { type: "button", role: "tab", id: "as-tab-" + t.id + "-" + seq, "aria-controls": "as-panel-" + t.id + "-" + seq, "aria-selected": "false", tabindex: "-1" });
        b.appendChild(icon(t.id));
        b.appendChild(h("span", "as-tab-label", t.label));
        b.addEventListener("click", function () { selectTab(t.id, true); });
        tabbar.appendChild(b);
        tabBtns[t.id] = b;
        var p = h("section", "as-panel", null, { role: "tabpanel", id: "as-panel-" + t.id + "-" + seq, "aria-labelledby": "as-tab-" + t.id + "-" + seq, tabindex: "-1" });
        p.hidden = true;
        body.appendChild(p);
        panels[t.id] = p;
      });
      tabbar.addEventListener("keydown", function (e) {
        var i = -1;
        for (var k = 0; k < TABS.length; k++) if (TABS[k].id === activeTab) i = k;
        var n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % TABS.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + TABS.length) % TABS.length;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = TABS.length - 1;
        if (n == null) return;
        e.preventDefault();
        selectTab(TABS[n].id, true);
      });
      app.appendChild(tabbar);
      screen.appendChild(app);

      var live = h("div", "as-sr", null, { "aria-live": "polite", "aria-atomic": "true" });
      screen.appendChild(live);
      phone.appendChild(screen);
      phone.appendChild(h("div", "osd-phone-home", null, { "aria-hidden": "true" }));
      stage.appendChild(phone);
      root.appendChild(stage);
      host.appendChild(root);

      var announceT = 0;
      function announce(text) {
        if (announceT) { clearTimeout(announceT); var j = timers.indexOf(announceT); if (j >= 0) timers.splice(j, 1); }
        live.textContent = "";
        announceT = later(function () { announceT = 0; live.textContent = text; }, 120);
      }

      function selectTab(tid, focus) {
        activeTab = tid;
        TABS.forEach(function (t) {
          var on = t.id === tid;
          tabBtns[t.id].setAttribute("aria-selected", on ? "true" : "false");
          tabBtns[t.id].tabIndex = on ? 0 : -1;
          panels[t.id].hidden = !on;
        });
        fab.hidden = tid === "assistant";
        body.classList.toggle("is-chat", tid === "assistant");
        body.scrollTop = 0;
        if (focus) tabBtns[tid].focus();
      }

      /* ---------- shared pieces ---------- */
      function header(title, sub) {
        var hd = h("header", "as-head");
        hd.appendChild(h("h2", "as-title", title));
        if (sub) hd.appendChild(h("p", "as-sub", sub));
        return hd;
      }
      function sectionLabel(text, extra) {
        var row = h("div", "as-section");
        row.appendChild(h("h3", "as-section-title", text));
        if (extra) row.appendChild(extra);
        return row;
      }
      function dot(color) {
        var d = h("span", "as-dot", null, { "aria-hidden": "true" });
        d.style.background = color;
        return d;
      }
      // Calendar blocks plus tasks that have a time, sorted by start.
      function blocksFor(day) {
        var list = D.events.filter(function (e) { return e.day === day; }).map(function (e) {
          return { start: e.start, end: e.end, title: e.title, sub: e.place, color: "#6a31c6", kind: "event" };
        });
        D.tasks.forEach(function (t) {
          if (t.day === day && t.time != null) list.push({ start: t.time, end: t.time + 60, title: t.title, sub: project(t.project).name, color: project(t.project).color, kind: "task", done: t.done });
        });
        return list.sort(function (a, b) { return a.start - b.start; });
      }
      function timeline(day) {
        var ol = h("ol", "as-timeline");
        blocksFor(day).forEach(function (b) {
          var li = h("li", "as-block" + (b.kind === "task" ? " as-block--task" : "") + (b.done ? " is-done" : ""));
          li.style.setProperty("--c", b.color);
          var time = h("span", "as-block-time");
          time.appendChild(h("span", null, fmtShort(b.start)));
          time.appendChild(h("span", "as-block-ap", b.start >= 720 ? "PM" : "AM"));
          li.appendChild(time);
          var card = h("div", "as-block-card");
          card.appendChild(h("span", "as-block-title", b.title));
          card.appendChild(h("span", "as-block-sub", fmt(b.start) + " – " + fmt(b.end) + " · " + b.sub));
          li.appendChild(card);
          ol.appendChild(li);
        });
        return ol;
      }
      // Up/Down arrows move between the focusable controls of a list.
      function arrowList(list, selector) {
        list.addEventListener("keydown", function (e) {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          var items = [].slice.call(list.querySelectorAll(selector));
          var i = items.indexOf(document.activeElement);
          if (i < 0) return;
          e.preventDefault();
          var n = e.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
          items[n].focus();
        });
      }

      /* ---------- Today ---------- */
      var countEl = null;
      function updateCount() {
        if (!countEl) return;
        var list = D.tasks.filter(function (t) { return t.day === "today"; });
        var done = list.filter(function (t) { return t.done; }).length;
        countEl.textContent = done + " of " + list.length + " done";
      }
      function renderToday(flashId) {
        var p = panels.today;
        OS.util.clear(p);
        var now = new Date();
        p.appendChild(header("Today", now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })));
        p.appendChild(sectionLabel("Schedule"));
        p.appendChild(timeline("today"));
        countEl = h("span", "as-section-meta");
        p.appendChild(sectionLabel("Tasks", countEl));
        var ul = h("ul", "as-card as-tasks", null, { "aria-label": "Today's tasks" });
        D.tasks.filter(function (t) { return t.day === "today"; }).forEach(function (t) {
          var li = h("li", "as-task" + (t.done ? " is-done" : "") + (t.id === flashId && !reduced ? " is-new" : ""));
          var cid = id("chk");
          var box = h("input", "as-check", null, { type: "checkbox", id: cid });
          box.checked = t.done;
          var mark = icon("check", "as-check-mark");
          var lab = h("label", "as-task-main", null, { "for": cid });
          lab.appendChild(h("span", "as-task-title", t.title));
          var meta = h("span", "as-task-meta");
          var pr = project(t.project);
          meta.appendChild(dot(pr.color));
          meta.appendChild(h("span", null, pr.name));
          if (t.time != null) meta.appendChild(h("span", "as-task-time", fmt(t.time)));
          if (t.note) meta.appendChild(h("span", "as-task-note", t.note));
          lab.appendChild(meta);
          box.addEventListener("change", function () {
            t.done = box.checked;
            li.classList.toggle("is-done", t.done);
            if (t.done && !reduced) {
              li.classList.remove("is-pop");
              void li.offsetWidth;
              li.classList.add("is-pop");
            }
            updateCount();
            announce(t.done ? "Completed: " + t.title : "Marked not done: " + t.title);
            renderSide();
          });
          var wrap = h("span", "as-check-wrap");
          wrap.appendChild(box);
          wrap.appendChild(mark);
          li.appendChild(wrap);
          li.appendChild(lab);
          ul.appendChild(li);
        });
        arrowList(ul, ".as-check");
        p.appendChild(ul);
        updateCount();
      }

      /* ---------- Calendar ---------- */
      function renderCalendar() {
        var p = panels.calendar;
        OS.util.clear(p);
        var now = new Date();
        p.appendChild(header("Calendar", now.toLocaleDateString("en-US", { month: "long", year: "numeric" })));
        var strip = h("ol", "as-week", null, { "aria-label": "This week" });
        var start = new Date(now);
        start.setDate(now.getDate() - now.getDay());
        for (var i = 0; i < 7; i++) {
          var d = new Date(start);
          d.setDate(start.getDate() + i);
          var isToday = d.toDateString() === now.toDateString();
          var li = h("li", "as-day" + (isToday ? " is-today" : ""), null, isToday ? { "aria-current": "date" } : null);
          li.appendChild(h("span", "as-day-name", d.toLocaleDateString("en-US", { weekday: "narrow" })));
          li.appendChild(h("span", "as-day-num", String(d.getDate())));
          strip.appendChild(li);
        }
        p.appendChild(strip);
        [["today", "Today"], ["tomorrow", "Tomorrow"]].forEach(function (pair) {
          p.appendChild(sectionLabel(pair[1]));
          p.appendChild(timeline(pair[0]));
          var open = D.tasks.filter(function (t) { return t.day === pair[0] && t.time == null && !t.done; });
          if (open.length) {
            var ul = h("ul", "as-card as-allday", null, { "aria-label": pair[1] + ", anytime" });
            open.forEach(function (t) {
              var li = h("li", "as-allday-row");
              li.appendChild(dot(project(t.project).color));
              li.appendChild(h("span", "as-allday-title", t.title));
              li.appendChild(h("span", "as-allday-tag", "Anytime"));
              ul.appendChild(li);
            });
            p.appendChild(ul);
          }
        });
      }

      /* ---------- Projects ---------- */
      function renderProjects() {
        var p = panels.projects;
        OS.util.clear(p);
        p.appendChild(header("Projects", D.projects.length + " areas"));
        D.projects.forEach(function (pr) {
          var list = D.tasks.filter(function (t) { return t.project === pr.id; });
          var done = list.filter(function (t) { return t.done; }).length;
          var card = h("article", "as-card as-project");
          card.style.setProperty("--c", pr.color);
          var top = h("div", "as-project-top");
          top.appendChild(h("span", "as-project-badge", pr.name.charAt(0), { "aria-hidden": "true" }));
          var names = h("div", "as-project-names");
          names.appendChild(h("h3", "as-project-name", pr.name));
          names.appendChild(h("span", "as-project-count", (list.length - done) + " open · " + done + " done"));
          top.appendChild(names);
          card.appendChild(top);
          var meter = h("div", "osd-meter as-project-meter", null, { role: "progressbar", "aria-label": pr.name + " progress", "aria-valuemin": "0", "aria-valuemax": String(list.length || 1), "aria-valuenow": String(done) });
          meter.style.setProperty("--v", list.length ? String(done / list.length) : "0");
          card.appendChild(meter);
          var ul = h("ul", "as-project-tasks");
          list.forEach(function (t) {
            var li = h("li", "as-project-task" + (t.done ? " is-done" : ""));
            var m = h("span", "as-mini-check", null, { "aria-hidden": "true" });
            if (t.done) m.innerHTML = ICON.check;
            li.appendChild(m);
            li.appendChild(h("span", "as-project-task-title", t.title));
            li.appendChild(h("span", "as-project-task-when", t.done ? "Done" : (t.day === "today" ? "Today" : "Tomorrow")));
            ul.appendChild(li);
          });
          if (!list.length) ul.appendChild(h("li", "as-project-empty", "Nothing here yet."));
          card.appendChild(ul);
          p.appendChild(card);
        });
      }

      function renderSide() { renderCalendar(); renderProjects(); }
      function renderAll(flashId) { renderToday(flashId); renderSide(); }

      /* ---------- Assistant ---------- */
      var chat, suggestBox, composer, composerInput;
      function bubble(who, text) {
        var li = h("li", "as-msg as-msg--" + who);
        var b = h("div", "as-bubble", text);
        li.appendChild(h("span", "as-sr", who === "me" ? "You: " : "Assisty: "));
        li.appendChild(b);
        chat.appendChild(li);
        scrollChat();
        return b;
      }
      function scrollChat() { body.scrollTop = body.scrollHeight; }
      // While a reply types, controls stay focusable but do nothing (aria-disabled), so focus is never lost.
      function setBusy(on) {
        busy = on;
        [].forEach.call(panels.assistant.querySelectorAll(".as-suggest-btn, .as-composer-input, .as-send"), function (b) {
          if (on) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
        });
      }
      // Typing dots, then the reply typed out (instant with reduced motion), then done().
      function typeReply(text, done) {
        var li = h("li", "as-msg as-msg--bot");
        li.appendChild(h("span", "as-sr", "Assisty: "));
        var b = h("div", "as-bubble as-bubble--typing", null, { "aria-hidden": "true" });
        b.appendChild(h("span", "as-typing"));
        b.appendChild(h("span", "as-typing"));
        b.appendChild(h("span", "as-typing"));
        li.appendChild(b);
        chat.appendChild(li);
        scrollChat();
        later(function () {
          OS.util.clear(b);
          b.className = "as-bubble";
          b.removeAttribute("aria-hidden");
          if (reduced) { b.textContent = text; scrollChat(); announce("Assisty: " + text); done(li); return; }
          var i = 0;
          (function step() {
            i = Math.min(text.length, i + 2);
            b.textContent = text.slice(0, i);
            scrollChat();
            if (i < text.length) later(step, 22);
            else { announce("Assisty: " + text); done(li); }
          })();
        }, reduced ? 0 : 650);
      }
      function proposal(s, li) {
        var card = h("div", "as-proposal");
        card.appendChild(h("span", "as-proposal-label", "Suggested change"));
        card.appendChild(h("span", "as-proposal-text", s.action));
        var row = h("div", "as-proposal-actions");
        var no = h("button", "as-btn as-btn--quiet", "Not now", { type: "button" });
        var yes = h("button", "as-btn as-btn--primary", "Accept", { type: "button" });
        row.appendChild(no);
        row.appendChild(yes);
        card.appendChild(row);
        li.appendChild(card);
        scrollChat();
        function settle(text) {
          OS.util.clear(row);
          row.appendChild(h("span", "as-proposal-state", text));
        }
        yes.addEventListener("click", function () {
          var t = task(s.task);
          if (t) { t.day = s.day; t.time = s.time; }
          settle("Accepted");
          renderAll();
          bubble("bot", s.done);
          announce(s.done);
          composerInput.focus();
        });
        no.addEventListener("click", function () {
          settle("Dismissed");
          bubble("bot", "Okay, I’ll leave it where it is.");
          announce("Okay, I'll leave it where it is.");
          composerInput.focus();
        });
        yes.focus();
      }
      function renderSuggestions() {
        OS.util.clear(suggestBox);
        SUGGESTIONS.forEach(function (s) {
          if (used[s.id]) return;
          var b = h("button", "as-suggest-btn", s.label, { type: "button" });
          if (busy) b.setAttribute("aria-disabled", "true");
          b.addEventListener("click", function () { ask(s); });
          suggestBox.appendChild(b);
        });
        suggestBox.hidden = !suggestBox.firstChild;
      }
      function ask(s) {
        if (busy) return;
        used[s.id] = true;
        bubble("me", s.label);
        renderSuggestions();
        composerInput.focus();
        setBusy(true);
        typeReply(s.reply, function (li) {
          setBusy(false);
          proposal(s, li);
        });
      }
      function renderAssistant() {
        var p = panels.assistant;
        OS.util.clear(p);
        p.classList.add("as-panel--chat");
        p.appendChild(header("Assistant", "Works from your calendar and tasks"));
        chat = h("ol", "as-chat", null, { "aria-label": "Conversation" });
        p.appendChild(chat);
        bubble("bot", "Hi. I can look over today and suggest changes. Try one of these:");
        suggestBox = h("div", "as-suggest", null, { role: "group", "aria-label": "Suggestions" });
        p.appendChild(suggestBox);
        composer = h("form", "as-composer");
        composerInput = h("input", "as-composer-input", null, { type: "text", placeholder: "Ask Assisty", "aria-label": "Message Assisty", autocomplete: "off" });
        var send = h("button", "as-send", null, { type: "submit", "aria-label": "Send" });
        send.appendChild(icon("send"));
        composer.appendChild(composerInput);
        composer.appendChild(send);
        composer.addEventListener("submit", function (e) {
          e.preventDefault();
          if (busy) return;
          var text = composerInput.value.trim();
          if (!text) return;
          composerInput.value = "";
          bubble("me", text);
          setBusy(true);
          typeReply("This sample only answers the suggestions above.", function () {
            setBusy(false);
            composerInput.focus();
          });
        });
        p.appendChild(composer);
        renderSuggestions();
      }

      /* ---------- Capture sheet ---------- */
      function openSheet() {
        if (sheet) return;
        lastFocus = document.activeElement;
        var when = "today", proj = "inbox";
        var scrim = h("div", "as-scrim");
        var dlg = h("div", "as-sheet", null, { role: "dialog", "aria-modal": "true", "aria-labelledby": "as-sheet-title-" + seq });
        dlg.appendChild(h("span", "as-grabber", null, { "aria-hidden": "true" }));
        var bar = h("div", "as-sheet-bar");
        var cancel = h("button", "as-btn as-btn--quiet", "Cancel", { type: "button" });
        var add = h("button", "as-btn as-btn--quiet as-btn--strong", "Add", { type: "button" });
        add.disabled = true;
        bar.appendChild(cancel);
        bar.appendChild(h("h3", "as-sheet-title", "New Task", { id: "as-sheet-title-" + seq }));
        bar.appendChild(add);
        dlg.appendChild(bar);
        var input = h("input", "as-input", null, { type: "text", placeholder: "What needs doing?", "aria-label": "Task title", autocomplete: "off", maxlength: "80" });
        dlg.appendChild(input);

        function chipGroup(label, options, current, onPick) {
          var g = h("div", "as-chip-group", null, { role: "radiogroup", "aria-label": label });
          g.appendChild(h("span", "as-chip-label", label, { "aria-hidden": "true" }));
          var btns = [];
          options.forEach(function (o) {
            var b = h("button", "as-chip", null, { type: "button", role: "radio", "aria-checked": o.id === current ? "true" : "false", tabindex: o.id === current ? "0" : "-1" });
            if (o.color) b.appendChild(dot(o.color));
            b.appendChild(h("span", null, o.name));
            b.addEventListener("click", function () { pick(o.id); });
            btns.push(b);
            g.appendChild(b);
          });
          function pick(v) {
            options.forEach(function (o, i) {
              var on = o.id === v;
              btns[i].setAttribute("aria-checked", on ? "true" : "false");
              btns[i].tabIndex = on ? 0 : -1;
              if (on) btns[i].focus();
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
            pick(options[n].id);
          });
          return g;
        }
        dlg.appendChild(chipGroup("When", [{ id: "today", name: "Today" }, { id: "tomorrow", name: "Tomorrow" }], when, function (v) { when = v; }));
        dlg.appendChild(chipGroup("Project", D.projects, proj, function (v) { proj = v; }));
        dlg.appendChild(h("p", "as-sheet-hint", "Press Return to add."));

        input.addEventListener("input", function () { add.disabled = !input.value.trim(); });
        input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
        add.addEventListener("click", submit);
        cancel.addEventListener("click", closeSheet);
        scrim.addEventListener("click", closeSheet);
        dlg.addEventListener("keydown", function (e) {
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSheet(); return; }
          if (e.key !== "Tab") return;
          var f = [].filter.call(dlg.querySelectorAll("button, input"), function (n) { return !n.disabled && n.tabIndex !== -1; });
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });

        function submit() {
          var title = input.value.trim();
          if (!title) return;
          seq += 1;
          var t = { id: "n" + seq, title: title, project: proj, day: when, time: null, done: false, note: "" };
          D.tasks.push(t);
          closeSheet();
          if (when === "today" && activeTab !== "today" && activeTab !== "projects") selectTab("today");
          renderAll(t.id);
          announce("Added " + title + " to " + (when === "today" ? "Today" : "Tomorrow") + ", " + project(proj).name);
        }

        app.inert = true;
        app.setAttribute("aria-hidden", "true");
        screen.appendChild(scrim);
        screen.appendChild(dlg);
        sheet = { scrim: scrim, dlg: dlg };
        if (!reduced) {
          void dlg.offsetWidth;
          dlg.classList.add("is-open");
          scrim.classList.add("is-open");
        } else {
          dlg.classList.add("is-open", "is-instant");
          scrim.classList.add("is-open");
        }
        input.focus();
      }
      function closeSheet() {
        if (!sheet) return;
        var s = sheet;
        sheet = null;
        app.inert = false;
        app.removeAttribute("aria-hidden");
        s.dlg.remove();
        s.scrim.remove();
        var back = lastFocus && root.contains(lastFocus) && !lastFocus.hidden ? lastFocus : (fab.hidden ? tabBtns[activeTab] : fab);
        back.focus();
      }
      fab.addEventListener("click", openSheet);

      renderAll();
      renderAssistant();
      selectTab("today");

      return function cleanup() {
        timers.forEach(clearTimeout);
        timers.length = 0;
        sheet = null;
      };
    }
  });
})();
