/* demos/tracky.js — owner: lane L9 demos-suite (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A mock of Tracky's menu bar panel: today's total, a deep-work ring, a day timeline of
   project blocks (hover or focus shows the app and duration; arrow keys move along it), the
   project list, and a Review tab with a short sample daily review. "Next day" cycles three
   invented days. Static: no timers at all. Projects and apps are generic placeholders. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;
  var NS = "http://www.w3.org/2000/svg";
  var GOAL_MIN = 240;           // the sample deep-work goal: 4h
  var DAY_START = 8, DAY_END = 19;

  var PROJECTS = {
    website: { label: "Website", color: "#1f9fb3", deep: true },
    demo: { label: "Demo app", color: "#2f7cf6", deep: true },
    design: { label: "Design", color: "#8b5cf6", deep: true },
    reading: { label: "Reading", color: "#16a34a", deep: true },
    email: { label: "Email", color: "#e07b1f", deep: false }
  };

  // Invented sample days. Each block: project, start, end, the app it mostly happened in.
  var DAYS = [
    {
      name: "Monday", switches: 3, blocks: [
        ["email", "08:40", "09:05", "Mail"],
        ["website", "09:10", "10:35", "Code editor"],
        ["demo", "10:45", "11:30", "Code editor"],
        ["reading", "11:30", "12:00", "Reader"],
        ["demo", "13:00", "14:20", "Code editor"],
        ["email", "14:30", "14:50", "Mail"],
        ["design", "15:00", "16:05", "Design tool"],
        ["website", "16:10", "16:40", "Browser"]
      ],
      review: [
        "A focused day: most of the time went to the Demo app and the Website, in long stretches.",
        "The longest deep stretch was the morning Website block, before any email got in the way.",
        "Email stayed in two short windows, which kept switching low.",
        "Design picked up after lunch; tomorrow could start there while it is fresh."
      ]
    },
    {
      name: "Tuesday", switches: 7, blocks: [
        ["email", "08:15", "08:55", "Mail"],
        ["design", "09:00", "09:25", "Design tool"],
        ["email", "09:40", "10:05", "Mail"],
        ["website", "10:10", "10:35", "Browser"],
        ["demo", "11:00", "11:35", "Terminal"],
        ["email", "11:35", "12:10", "Mail"],
        ["reading", "13:30", "14:30", "Reader"],
        ["demo", "14:40", "15:10", "Code editor"],
        ["email", "15:30", "16:00", "Mail"],
        ["website", "16:10", "17:00", "Code editor"]
      ],
      review: [
        "A scattered day: email showed up four times and broke the work into short pieces.",
        "Deep work fell just short of the goal.",
        "The hour of reading after lunch was the longest clean stretch.",
        "One idea for tomorrow: batch email into the start and end of the day."
      ]
    },
    {
      name: "Wednesday", switches: 2, blocks: [
        ["reading", "08:30", "09:10", "Reader"],
        ["demo", "09:15", "11:40", "Code editor"],
        ["email", "11:45", "12:05", "Mail"],
        ["design", "13:00", "14:10", "Design tool"],
        ["demo", "14:15", "15:45", "Code editor"],
        ["website", "16:00", "16:30", "Browser"],
        ["email", "16:30", "16:45", "Mail"]
      ],
      review: [
        "The strongest day of the three: the Demo app got two long blocks and the goal was passed by early afternoon.",
        "The morning stretch ran almost two and a half hours without a switch.",
        "Email took about half an hour in total.",
        "The Website only got a short check-in, so it is the obvious place to start next."
      ]
    }
  ];

  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function dur(m) { return Math.floor(m / 60) + "h" + (m % 60 < 10 ? "0" : "") + (m % 60); }
  function spoken(m) {
    var hh = Math.floor(m / 60), mm = m % 60;
    return (hh ? hh + " hour" + (hh === 1 ? "" : "s") : "") + (hh && mm ? " " : "") + (mm || !hh ? mm + " minutes" : "");
  }
  function svg(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  // Totals for one day: per project, deep minutes, and the longest single deep block.
  function summarize(day) {
    var blocks = day.blocks.map(function (b) { return { p: b[0], s: mins(b[1]), e: mins(b[2]), app: b[3], from: b[1], to: b[2] }; });
    var per = {}, active = 0, deep = 0, longest = 0;
    blocks.forEach(function (b) {
      var m = b.e - b.s;
      per[b.p] = (per[b.p] || 0) + m;
      active += m;
      if (PROJECTS[b.p].deep) {
        deep += m;
        longest = Math.max(longest, m);
      }
    });
    var order = Object.keys(per).sort(function (a, b) { return per[b] - per[a]; });
    return { blocks: blocks, per: per, order: order, active: active, deep: deep, longest: longest };
  }

  function mount(host, ctx) {
    var uid = "trk" + Math.floor(Math.random() * 1e6);
    var dayIdx = 0, tab = "today", blockBtns = [], cur = 0;

    var root = h("div", "osd osd-tracky");
    var stage = h("div", "osd-stage trk-stage");
    root.appendChild(stage);
    var panel = h("section", "osd-panel trk-panel", null, { "aria-label": "Tracky panel" });
    stage.appendChild(panel);

    // Header
    var head = h("div", "trk-head");
    var titleBox = h("div", "trk-titlebox");
    var dayTitle = h("h3", "trk-day", "");
    var daySub = h("p", "trk-sub", "");
    titleBox.appendChild(dayTitle);
    titleBox.appendChild(daySub);
    head.appendChild(titleBox);
    var nextBtn = h("button", "osd-btn trk-next", "Next day", { type: "button", "aria-label": "Show the next sample day" });
    head.appendChild(nextBtn);
    panel.appendChild(head);

    var tablist = h("div", "osd-seg trk-tabs", null, { role: "tablist", "aria-label": "Tracky views" });
    panel.appendChild(tablist);
    var TABS = [{ id: "today", label: "Today" }, { id: "review", label: "Review" }];
    var tabBtns = {}, views = {};
    TABS.forEach(function (t) {
      var b = h("button", "trk-tab", t.label, { type: "button", role: "tab", id: uid + "-t-" + t.id, "aria-controls": uid + "-v-" + t.id, "aria-selected": "false", tabindex: "-1" });
      b.addEventListener("click", function () { select(t.id, false); });
      tablist.appendChild(b);
      tabBtns[t.id] = b;
      var v = h("div", "trk-view", null, { role: "tabpanel", id: uid + "-v-" + t.id, "aria-labelledby": uid + "-t-" + t.id });
      v.hidden = true;
      panel.appendChild(v);
      views[t.id] = v;
    });
    tablist.addEventListener("keydown", function (e) {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].indexOf(e.key) < 0) return;
      e.preventDefault();
      var to = e.key === "Home" ? "today" : e.key === "End" ? "review" : (tab === "today" ? "review" : "today");
      select(to, true);
    });

    var live = h("p", "trk-sr", "", { "aria-live": "polite" });
    panel.appendChild(live);

    // ---------- Today ----------
    var tv = views.today;
    var nowCard = h("div", "trk-card trk-now");
    tv.appendChild(nowCard);
    var nowTop = h("div", "trk-now-top");
    var nowDot = h("span", "trk-dot trk-dot--lg", null, { "aria-hidden": "true" });
    var nowName = h("span", "trk-now-name", "");
    var nowDur = h("span", "trk-now-dur", "");
    nowTop.appendChild(nowDot);
    nowTop.appendChild(nowName);
    nowTop.appendChild(nowDur);
    nowCard.appendChild(nowTop);
    var nowApp = h("p", "trk-now-app", "");
    nowCard.appendChild(nowApp);

    var dayCard = h("div", "trk-card");
    tv.appendChild(dayCard);
    var dayHead = h("div", "trk-card-head");
    dayHead.appendChild(h("span", "trk-card-title", "Today"));
    var activeLbl = h("span", "trk-card-aside", "");
    dayHead.appendChild(activeLbl);
    dayCard.appendChild(dayHead);
    var ringRow = h("div", "trk-ringrow");
    dayCard.appendChild(ringRow);
    var ringBox = h("div", "trk-ringbox", null, { role: "img" });
    var ringSvg = svg("svg", { viewBox: "0 0 100 100", class: "trk-ring", "aria-hidden": "true" });
    ringSvg.appendChild(svg("circle", { cx: "50", cy: "50", r: "42", class: "trk-ring-track" }));
    var ringArc = svg("circle", { cx: "50", cy: "50", r: "42", class: "trk-ring-arc", pathLength: "100", transform: "rotate(-90 50 50)" });
    ringSvg.appendChild(ringArc);
    ringBox.appendChild(ringSvg);
    var ringVal = h("span", "trk-ring-value", "");
    ringBox.appendChild(ringVal);
    ringRow.appendChild(ringBox);
    var stats = h("dl", "trk-stats");
    function stat(label) {
      var row = h("div", "trk-stat");
      row.appendChild(h("dt", null, label));
      var dd = h("dd", null, "");
      row.appendChild(dd);
      stats.appendChild(row);
      return dd;
    }
    var sGoal = stat("Goal"), sLong = stat("Longest deep stretch"), sSwitch = stat("Switches"), sDeep = stat("Deep work");
    ringRow.appendChild(stats);

    var tl = h("div", "trk-timeline");
    dayCard.appendChild(tl);
    var track = h("div", "trk-track", null, { role: "list", "aria-label": "Day timeline. Use the arrow keys to move between blocks." });
    tl.appendChild(track);
    var tip = h("div", "trk-tip", null, { role: "tooltip", id: uid + "-tip" });
    tip.hidden = true;
    tl.appendChild(tip);
    var axis = h("div", "trk-axis", null, { "aria-hidden": "true" });
    for (var hr = DAY_START; hr <= DAY_END; hr += 2) {
      var tick = h("span", "trk-axis-tick", (hr < 10 ? "0" : "") + hr);
      tick.style.left = ((hr - DAY_START) / (DAY_END - DAY_START) * 100) + "%";
      axis.appendChild(tick);
    }
    tl.appendChild(axis);

    var projCard = h("div", "trk-card");
    tv.appendChild(projCard);
    var projHead = h("div", "trk-card-head");
    projHead.appendChild(h("span", "trk-card-title", "Projects"));
    var projTotal = h("span", "trk-card-aside", "");
    projHead.appendChild(projTotal);
    projCard.appendChild(projHead);
    var projBar = h("div", "trk-projbar", null, { "aria-hidden": "true" });
    projCard.appendChild(projBar);
    var projList = h("ul", "trk-projlist");
    projCard.appendChild(projList);

    // ---------- Review ----------
    var rv = views.review;
    var revCard = h("div", "trk-card trk-review");
    rv.appendChild(revCard);
    var revHead = h("div", "trk-card-head");
    revHead.appendChild(h("span", "trk-card-title", "Daily review"));
    revHead.appendChild(h("span", "trk-card-aside", "Sample"));
    revCard.appendChild(revHead);
    var revText = h("p", "trk-review-text", "");
    revCard.appendChild(revText);
    var revFigs = h("dl", "trk-figs");
    revCard.appendChild(revFigs);
    rv.appendChild(h("p", "trk-foot", "In the app Tracky writes this review from the day's blocks."));

    host.appendChild(root);

    // ---------- rendering ----------
    function showTip(i) {
      var b = blockBtns[i];
      if (!b) return;
      var d = b._block;
      OS.util.clear(tip);
      tip.appendChild(h("strong", null, PROJECTS[d.p].label + " · " + dur(d.e - d.s)));
      tip.appendChild(h("span", null, d.app + " · " + d.from + "–" + d.to));
      tip.hidden = false;
      var left = b.offsetLeft + b.offsetWidth / 2;
      var w = tl.clientWidth;
      tip.style.left = Math.max(70, Math.min(w - 70, left)) + "px";
    }
    function hideTip() { tip.hidden = true; }

    function render() {
      var day = DAYS[dayIdx], sum = summarize(day);
      dayTitle.textContent = day.name;
      daySub.textContent = "Sample day " + (dayIdx + 1) + " of " + DAYS.length;

      var last = sum.blocks[sum.blocks.length - 1];
      nowDot.style.background = PROJECTS[last.p].color;
      nowName.textContent = PROJECTS[last.p].label;
      nowDur.textContent = dur(last.e - last.s);
      nowApp.textContent = "Last block · " + last.app + " · " + last.from + "–" + last.to;

      activeLbl.textContent = "active " + dur(sum.active);
      var f = Math.min(1, sum.deep / GOAL_MIN);
      ringArc.setAttribute("stroke-dasharray", (f * 100).toFixed(1) + " 100");
      ringVal.textContent = dur(sum.deep);
      ringBox.setAttribute("aria-label", "Deep work " + spoken(sum.deep) + " of a " + spoken(GOAL_MIN) + " goal");
      sGoal.textContent = dur(GOAL_MIN) + (sum.deep >= GOAL_MIN ? " ✓" : "");
      sLong.textContent = dur(sum.longest);
      sSwitch.textContent = day.switches + " /hr";
      sDeep.textContent = Math.round(sum.deep / sum.active * 100) + "%";

      OS.util.clear(track);
      hideTip();
      var span = (DAY_END - DAY_START) * 60;
      blockBtns = sum.blocks.map(function (b, i) {
        var li = h("div", "trk-block-wrap", null, { role: "listitem" });
        var btn = h("button", "trk-block" + (PROJECTS[b.p].deep ? "" : " trk-block--light"), null, {
          type: "button",
          tabindex: i === 0 ? "0" : "-1",
          "aria-describedby": uid + "-tip",
          "aria-label": PROJECTS[b.p].label + ", " + b.from + " to " + b.to + ", " + spoken(b.e - b.s) + ", " + b.app
        });
        btn._block = b;
        btn.style.left = ((b.s - DAY_START * 60) / span * 100) + "%";
        btn.style.width = "calc(" + ((b.e - b.s) / span * 100) + "% - 2px)";
        btn.style.background = PROJECTS[b.p].color;
        btn.addEventListener("mouseenter", function () { showTip(i); });
        btn.addEventListener("mouseleave", function () { if (document.activeElement !== btn) hideTip(); });
        btn.addEventListener("focus", function () { cur = i; showTip(i); });
        btn.addEventListener("blur", hideTip);
        li.appendChild(btn);
        track.appendChild(li);
        return btn;
      });
      cur = 0;

      projTotal.textContent = dur(sum.active);
      OS.util.clear(projBar);
      OS.util.clear(projList);
      sum.order.forEach(function (p) {
        var seg = h("span", "trk-projseg");
        seg.style.flex = String(sum.per[p]);
        seg.style.background = PROJECTS[p].color;
        projBar.appendChild(seg);
        var li = h("li", "trk-proj");
        li.appendChild(h("span", "trk-dot", null, { style: "background:" + PROJECTS[p].color, "aria-hidden": "true" }));
        li.appendChild(h("span", "trk-proj-name", PROJECTS[p].label));
        li.appendChild(h("span", "trk-proj-dur", dur(sum.per[p])));
        projList.appendChild(li);
      });

      revText.textContent = day.review.join(" ");
      OS.util.clear(revFigs);
      [["Active", dur(sum.active)], ["Deep work", dur(sum.deep)], ["Top project", PROJECTS[sum.order[0]].label], ["Switches", day.switches + " /hr"]].forEach(function (kv) {
        var row = h("div", "trk-fig");
        row.appendChild(h("dt", null, kv[0]));
        row.appendChild(h("dd", null, kv[1]));
        revFigs.appendChild(row);
      });
      return sum;
    }

    track.addEventListener("keydown", function (e) {
      var n = blockBtns.length, to = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") to = Math.min(n - 1, cur + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = Math.max(0, cur - 1);
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = n - 1;
      else if (e.key === "Escape" && !tip.hidden) { e.preventDefault(); e.stopPropagation(); hideTip(); return; }
      if (to < 0) return;
      e.preventDefault();
      blockBtns[cur].tabIndex = -1;
      blockBtns[to].tabIndex = 0;
      blockBtns[to].focus();
    });

    function select(id, focus) {
      tab = id;
      TABS.forEach(function (t) {
        var on = t.id === id;
        tabBtns[t.id].setAttribute("aria-selected", String(on));
        tabBtns[t.id].tabIndex = on ? 0 : -1;
        views[t.id].hidden = !on;
      });
      hideTip();
      if (focus) tabBtns[id].focus();
    }

    nextBtn.addEventListener("click", function () {
      dayIdx = (dayIdx + 1) % DAYS.length;
      var sum = render();
      live.textContent = DAYS[dayIdx].name + ": active " + spoken(sum.active) + ", deep work " + spoken(sum.deep) + ".";
    });

    render();
    select("today", false);
    return function cleanup() {};
  }

  OS.registerDemo("tracky", { kind: "app", mount: mount });
})();
