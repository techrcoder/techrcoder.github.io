/* demos/statisty.js — owner: lane L9 demos-suite (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A mock of Statisty, the menu bar monitor: a strip that imitates the menu bar with Statisty's
   compact readouts (a button that opens and closes the panel), and the frosted panel with four
   tabs (Compute, Memory, Power, Fans). Every reading is a seeded random walk advanced by one
   1 s interval, paused while the page is hidden and never started under reduced motion. App
   names are generic placeholders. Live text for screen readers updates at most every 5 s. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;
  var NS = "http://www.w3.org/2000/svg";
  var HISTORY = 60;          // points in each sparkline
  var MEM_TOTAL = 16;        // GB in the sample machine
  var CORES = ["P1", "P2", "P3", "P4", "P5", "P6", "E1", "E2"];
  var TABS = [
    { id: "compute", label: "Compute" },
    { id: "memory", label: "Memory" },
    { id: "power", label: "Power" },
    { id: "fans", label: "Fans" }
  ];
  var SINKS = [
    { id: "cpu", label: "CPU", color: "#5b8def" },
    { id: "gpu", label: "GPU", color: "#a07cf0" },
    { id: "display", label: "Display", color: "#f2c14e" },
    { id: "other", label: "Other", color: "#5cc1c4" }
  ];
  var SOURCES = [
    { id: "adapter", label: "Adapter", color: "#5fc46e" },
    { id: "battery", label: "Battery", color: "#9bd65a" }
  ];
  var ADAPTER_CAP = 24;      // sample adapter watts; above it the battery tops up

  function el(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function seeded(seed) {   // mulberry32
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A sparkline: line and soft area in one SVG, redrawn from a value list (0..max).
  function sparkline(cls, label, gradId, from, to) {
    var s = el("svg", { viewBox: "0 0 300 48", preserveAspectRatio: "none", class: "sty-spark " + cls, role: "img", "aria-label": label });
    var defs = el("defs");
    var g = el("linearGradient", { id: gradId, x1: "0", x2: "1", y1: "0", y2: "0" });
    g.appendChild(el("stop", { offset: "0", "stop-color": from }));
    g.appendChild(el("stop", { offset: "1", "stop-color": to }));
    defs.appendChild(g);
    s.appendChild(defs);
    var area = el("path", { class: "sty-spark-area", fill: "url(#" + gradId + ")" });
    var line = el("path", { class: "sty-spark-line", stroke: "url(#" + gradId + ")", "vector-effect": "non-scaling-stroke" });
    s.appendChild(area);
    s.appendChild(line);
    return {
      node: s,
      draw: function (values, max) {
        var n = values.length, step = 300 / (HISTORY - 1), x0 = 300 - (n - 1) * step, d = "";
        for (var i = 0; i < n; i++) {
          var y = 46 - (clamp(values[i] / max, 0, 1) * 42);
          d += (i ? "L" : "M") + (x0 + i * step).toFixed(1) + " " + y.toFixed(1);
        }
        line.setAttribute("d", d);
        area.setAttribute("d", n ? d + "L300 48L" + x0.toFixed(1) + " 48Z" : "");
      }
    };
  }

  // A ring: background track plus a stroke whose length is the value.
  function ring(cls, gradId, from, to) {
    var s = el("svg", { viewBox: "0 0 80 80", class: "sty-ring " + cls, "aria-hidden": "true" });
    var defs = el("defs");
    var g = el("linearGradient", { id: gradId, x1: "0", x2: "1", y1: "0", y2: "1" });
    g.appendChild(el("stop", { offset: "0", "stop-color": from }));
    g.appendChild(el("stop", { offset: "1", "stop-color": to }));
    defs.appendChild(g);
    s.appendChild(defs);
    s.appendChild(el("circle", { cx: "40", cy: "40", r: "33", class: "sty-ring-track" }));
    var arc = el("circle", { cx: "40", cy: "40", r: "33", class: "sty-ring-arc", stroke: "url(#" + gradId + ")", pathLength: "100", transform: "rotate(-90 40 40)" });
    s.appendChild(arc);
    return { node: s, set: function (v) { arc.setAttribute("stroke-dasharray", clamp(v, 0, 100).toFixed(1) + " 100"); } };
  }

  // A fan gauge: a 240-degree arc whose fill follows rpm / max.
  function gauge() {
    var s = el("svg", { viewBox: "0 0 120 96", class: "sty-gauge", "aria-hidden": "true" });
    var d = "M 22.4 81.6 A 46 46 0 1 1 97.6 81.6";
    s.appendChild(el("path", { d: d, class: "sty-gauge-track", pathLength: "100" }));
    var arc = el("path", { d: d, class: "sty-gauge-arc", pathLength: "100" });
    s.appendChild(arc);
    return { node: s, set: function (f) { arc.setAttribute("stroke-dasharray", (clamp(f, 0, 1) * 100).toFixed(1) + " 100"); } };
  }

  function mount(host, ctx) {
    var uid = "sty" + Math.floor(Math.random() * 1e6);
    var rand = seeded(20261212);
    var reduced = !!(ctx && ctx.reduced) || OS.util.reduced();
    var timer = 0, ticks = 0, tab = "compute", open = true;

    // ---------- the sample machine ----------
    var st = {
      cpu: 24, gpu: 12, cores: CORES.map(function (_, i) { return i < 6 ? 18 + i * 3 : 34; }),
      app: 6.1, wired: 2.2, compressed: 0.9, cached: 3.4, swap: 0.4,
      cpuW: 4.2, gpuW: 1.6, displayW: 3.1, otherW: 1.8,
      temp: 52, fans: [1650, 1720],
      cpuHist: [], gpuHist: [], powerHist: []
    };
    function walk(v, lo, hi, step, mean, pull) {
      return clamp(v + (rand() - 0.5) * 2 * step + (mean - v) * pull, lo, hi);
    }
    function advance() {
      // An occasional burst, like a build or a page load, keeps the graphs interesting.
      var burst = rand() < 0.05 ? 15 + rand() * 25 : 0;
      st.cpu = clamp(walk(st.cpu, 3, 96, 7, 22, 0.12) + burst * 0.6, 3, 98);
      st.gpu = walk(st.gpu, 1, 90, 6, 14, 0.15) + (burst ? burst * 0.25 : 0);
      st.gpu = clamp(st.gpu, 1, 95);
      st.cores = st.cores.map(function (c, i) {
        var mean = i < 6 ? st.cpu * (1.15 - i * 0.07) : 30 + st.cpu * 0.3;
        return walk(c, 1, 100, 10, mean, 0.35);
      });
      st.app = walk(st.app, 4.2, 9.5, 0.25, 6.2, 0.05);
      st.compressed = walk(st.compressed, 0.2, 2.6, 0.12, 0.9, 0.05);
      st.cached = walk(st.cached, 1.5, 5, 0.15, 3.4, 0.05);
      st.swap = walk(st.swap, 0, 2, 0.05, 0.4, 0.03);
      st.cpuW = 0.6 + st.cpu * 0.16 + rand() * 0.4;
      st.gpuW = 0.3 + st.gpu * 0.11 + rand() * 0.3;
      st.displayW = walk(st.displayW, 2.6, 3.6, 0.1, 3.1, 0.1);
      st.otherW = walk(st.otherW, 1.2, 2.6, 0.15, 1.8, 0.1);
      st.temp = walk(st.temp, 38, 92, 1.5, 44 + st.cpu * 0.45, 0.2);
      var target = st.temp < 50 ? 1300 : 1300 + (st.temp - 50) * 85;
      st.fans = st.fans.map(function (f, i) { return Math.round(walk(f, 1200, 5600, 60, target + i * 70, 0.3)); });
      push(st.cpuHist, st.cpu);
      push(st.gpuHist, st.gpu);
      push(st.powerHist, totalW());
    }
    function push(list, v) { list.push(v); if (list.length > HISTORY) list.shift(); }
    function totalW() { return st.cpuW + st.gpuW + st.displayW + st.otherW; }
    function memUsed() { return st.app + st.wired + st.compressed; }
    function pressure() { return clamp((memUsed() - 4) / (MEM_TOTAL - 4), 0, 1); }

    // Prefill the graphs so the panel opens with a history, like the real app after a while.
    for (var i = 0; i < HISTORY; i++) advance();

    // ---------- layout ----------
    var root = h("div", "osd osd-statisty");
    var stage = h("div", "osd-stage sty-stage");
    root.appendChild(stage);

    // Menu bar strip
    var bar = h("div", "sty-menubar");
    var left = h("div", "sty-mb-left");
    left.appendChild(h("span", "sty-mb-app", "Finder"));
    ["File", "Edit", "View"].forEach(function (w) { left.appendChild(h("span", "sty-mb-menu", w)); });
    bar.appendChild(left);
    var items = h("button", "sty-mb-items", null, { type: "button", "aria-expanded": "true", "aria-controls": uid + "-panel", "aria-label": "Statisty in the menu bar: open or close the panel" });
    function mbItem(label) {
      var wrap = h("span", "sty-mb-item");
      wrap.appendChild(h("span", "sty-mb-label", label));
      var v = h("span", "sty-mb-value", "");
      wrap.appendChild(v);
      items.appendChild(wrap);
      return v;
    }
    var mb = { cpu: mbItem("CPU"), gpu: mbItem("GPU"), mem: mbItem("MEM"), pwr: mbItem("PWR") };
    var right = h("div", "sty-mb-right");
    right.appendChild(items);
    right.appendChild(h("span", "sty-mb-clock", "Mon 9:41"));
    bar.appendChild(right);
    stage.appendChild(bar);

    var area = h("div", "sty-area");
    stage.appendChild(area);
    var hint = h("p", "sty-hint", "Click the readouts in the menu bar to open the panel.");
    hint.hidden = true;
    area.appendChild(hint);

    var panel = h("section", "osd-panel sty-panel", null, { id: uid + "-panel", "aria-label": "Statisty panel" });
    area.appendChild(panel);

    var head = h("div", "sty-head");
    var title = h("div", "sty-title");
    title.appendChild(h("span", "sty-logo", null, { "aria-hidden": "true" }));
    title.appendChild(h("span", "sty-title-text", "Statisty"));
    head.appendChild(title);
    head.appendChild(h("span", "osd-chip sty-chip", "Simulated"));
    panel.appendChild(head);

    var tablist = h("div", "osd-seg sty-tabs", null, { role: "tablist", "aria-label": "Statisty sections" });
    panel.appendChild(tablist);
    var tabBtns = {}, views = {};
    TABS.forEach(function (t) {
      var b = h("button", "sty-tab", t.label, { type: "button", role: "tab", id: uid + "-tab-" + t.id, "aria-controls": uid + "-view-" + t.id, "aria-selected": "false", tabindex: "-1" });
      b.addEventListener("click", function () { select(t.id, false); });
      tablist.appendChild(b);
      tabBtns[t.id] = b;
      var v = h("div", "sty-view", null, { role: "tabpanel", id: uid + "-view-" + t.id, "aria-labelledby": uid + "-tab-" + t.id, tabindex: "0" });
      v.hidden = true;
      panel.appendChild(v);
      views[t.id] = v;
    });
    tablist.addEventListener("keydown", function (e) {
      var idx = TABS.map(function (t) { return t.id; }).indexOf(tab), n = TABS.length, to = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") to = (idx + 1) % n;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = (idx + n - 1) % n;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = n - 1;
      if (to < 0) return;
      e.preventDefault();
      select(TABS[to].id, true);
    });

    var live = h("p", "sty-sr", "", { "aria-live": "polite" });
    panel.appendChild(live);

    // ---------- Compute ----------
    var cv = views.compute;
    var cpuCard = h("div", "sty-card");
    cv.appendChild(cpuCard);
    var cpuTop = h("div", "sty-ringrow");
    var cpuRing = ring("sty-ring--cpu", uid + "-gcpu", "#6f8cff", "#c472d8");
    var ringWrap = h("div", "sty-ringwrap");
    ringWrap.appendChild(cpuRing.node);
    var cpuPct = h("span", "sty-ring-value", "");
    ringWrap.appendChild(cpuPct);
    cpuTop.appendChild(ringWrap);
    var cpuStats = h("dl", "sty-kv");
    function kv(parent, key, dot) {
      var row = h("div", "sty-kv-row");
      var dt = h("dt", null, null);
      if (dot) dt.appendChild(h("span", "sty-dot", null, { style: "background:" + dot, "aria-hidden": "true" }));
      dt.appendChild(document.createTextNode(key));
      var dd = h("dd", null, "");
      row.appendChild(dt);
      row.appendChild(dd);
      parent.appendChild(row);
      return dd;
    }
    var kUser = kv(cpuStats, "User", "#6f8cff");
    var kSys = kv(cpuStats, "System", "#c472d8");
    var kTemp = kv(cpuStats, "Temperature");
    cpuTop.appendChild(cpuStats);
    cpuCard.appendChild(h("h3", "sty-card-title", "CPU"));
    cpuCard.appendChild(cpuTop);
    var cpuSpark = sparkline("sty-spark--cpu", "", uid + "-scpu", "#6f8cff", "#c472d8");
    cpuCard.appendChild(cpuSpark.node);

    var coresCard = h("div", "sty-card");
    cv.appendChild(coresCard);
    coresCard.appendChild(h("h3", "sty-card-title", "Cores"));
    var coreRow = h("div", "sty-cores", null, { role: "img" });
    var coreBars = CORES.map(function (name) {
      var col = h("div", "sty-core" + (name[0] === "E" ? " sty-core--e" : ""));
      var track = h("div", "sty-core-track");
      var fill = h("div", "sty-core-fill");
      track.appendChild(fill);
      col.appendChild(track);
      col.appendChild(h("span", "sty-core-name", name));
      coreRow.appendChild(col);
      return fill;
    });
    coresCard.appendChild(coreRow);

    var gpuCard = h("div", "sty-card");
    cv.appendChild(gpuCard);
    var gpuHead = h("div", "sty-card-head");
    gpuHead.appendChild(h("h3", "sty-card-title", "GPU"));
    var gpuPct = h("span", "sty-big", "");
    gpuHead.appendChild(gpuPct);
    gpuCard.appendChild(gpuHead);
    var gpuSpark = sparkline("sty-spark--gpu", "", uid + "-sgpu", "#5b8def", "#7aa7ff");
    gpuCard.appendChild(gpuSpark.node);

    var appsCard = h("div", "sty-card");
    cv.appendChild(appsCard);
    appsCard.appendChild(h("h3", "sty-card-title", "Top apps"));
    function appList(parent, names) {
      var ul = h("ul", "sty-apps");
      parent.appendChild(ul);
      return names.map(function (n, i) {
        var li = h("li", "sty-app");
        li.appendChild(h("span", "sty-app-icon sty-app-icon--" + i, n[0], { "aria-hidden": "true" }));
        li.appendChild(h("span", "sty-app-name", n));
        var v = h("span", "sty-app-value", "");
        li.appendChild(v);
        ul.appendChild(li);
        return v;
      });
    }
    var cpuApps = appList(appsCard, ["Browser", "Editor", "Music"]);

    // ---------- Memory ----------
    var mv = views.memory;
    var memCard = h("div", "sty-card");
    mv.appendChild(memCard);
    var memHead = h("div", "sty-card-head");
    memHead.appendChild(h("h3", "sty-card-title", "Memory"));
    var memBig = h("span", "sty-big", "");
    memHead.appendChild(memBig);
    memCard.appendChild(memHead);
    var stack = h("div", "sty-stack", null, { role: "img" });
    var MEM_PARTS = [
      { id: "app", label: "App", color: "#8a7cf6" },
      { id: "wired", label: "Wired", color: "#c06fd4" },
      { id: "compressed", label: "Compressed", color: "#e88fb5" },
      { id: "cached", label: "Cached", color: "#b9c3d6" }
    ];
    var segs = {};
    MEM_PARTS.forEach(function (p) {
      var s = h("span", "sty-stack-seg", null, { style: "background:" + p.color });
      stack.appendChild(s);
      segs[p.id] = s;
    });
    memCard.appendChild(stack);
    var memLegend = h("dl", "sty-kv sty-kv--grid");
    var memVals = {};
    MEM_PARTS.forEach(function (p) { memVals[p.id] = kv(memLegend, p.label, p.color); });
    memCard.appendChild(memLegend);

    var presCard = h("div", "sty-card");
    mv.appendChild(presCard);
    var presHead = h("div", "sty-card-head");
    presHead.appendChild(h("h3", "sty-card-title", "Pressure"));
    var presVal = h("span", "sty-big sty-big--sm", "");
    presHead.appendChild(presVal);
    presCard.appendChild(presHead);
    var presMeter = h("div", "osd-meter sty-pressure", null, { role: "meter", "aria-valuemin": "0", "aria-valuemax": "100", "aria-label": "Memory pressure" });
    presCard.appendChild(presMeter);
    var presKv = h("dl", "sty-kv");
    var kSwap = kv(presKv, "Swap used");
    var kFree = kv(presKv, "Free");
    presCard.appendChild(presKv);

    var memAppsCard = h("div", "sty-card");
    mv.appendChild(memAppsCard);
    memAppsCard.appendChild(h("h3", "sty-card-title", "Top apps by memory"));
    var memApps = appList(memAppsCard, ["Browser", "Editor", "Music"]);

    // ---------- Power ----------
    var pv = views.power;
    var pwrCard = h("div", "sty-card");
    pv.appendChild(pwrCard);
    var pwrHead = h("div", "sty-card-head");
    pwrHead.appendChild(h("h3", "sty-card-title", "System power"));
    var pwrBig = h("span", "sty-big", "");
    pwrHead.appendChild(pwrBig);
    pwrCard.appendChild(pwrHead);
    var pwrSpark = sparkline("sty-spark--pwr", "", uid + "-spwr", "#5fc46e", "#5cc1c4");
    pwrCard.appendChild(pwrSpark.node);

    var flowCard = h("div", "sty-card");
    pv.appendChild(flowCard);
    var flowHead = h("div", "sty-card-head");
    flowHead.appendChild(h("h3", "sty-card-title", "Power flow"));
    var flowNote = h("span", "sty-note", "");
    flowHead.appendChild(flowNote);
    flowCard.appendChild(flowHead);
    var flow = el("svg", { viewBox: "0 0 340 170", class: "sty-flow", role: "img" });
    var fdefs = el("defs");
    flow.appendChild(fdefs);
    var bands = [], srcNodes = [], sinkNodes = [], sinkLabels = [], srcLabels = [];
    SOURCES.forEach(function (src, si) {
      SINKS.forEach(function (sink, ki) {
        var id = uid + "-f" + si + ki;
        var g = el("linearGradient", { id: id, x1: "0", x2: "1", y1: "0", y2: "0" });
        g.appendChild(el("stop", { offset: "0", "stop-color": src.color, "stop-opacity": "0.42" }));
        g.appendChild(el("stop", { offset: "1", "stop-color": sink.color, "stop-opacity": "0.5" }));
        fdefs.appendChild(g);
        var p = el("path", { fill: "url(#" + id + ")", class: "sty-band" });
        flow.appendChild(p);
        bands.push({ si: si, ki: ki, path: p });
      });
    });
    SOURCES.forEach(function (src) {
      srcNodes.push(flow.appendChild(el("rect", { x: "68", width: "7", rx: "3.5", fill: src.color })));
      var t = flow.appendChild(el("text", { x: "60", "text-anchor": "end", class: "sty-flow-label" }));
      srcLabels.push(t);
    });
    SINKS.forEach(function (sink) {
      sinkNodes.push(flow.appendChild(el("rect", { x: "252", width: "7", rx: "3.5", fill: sink.color })));
      sinkLabels.push(flow.appendChild(el("text", { x: "267", class: "sty-flow-label" })));
    });
    flowCard.appendChild(flow);

    var battCard = h("div", "sty-card");
    pv.appendChild(battCard);
    battCard.appendChild(h("h3", "sty-card-title", "Battery"));
    var battKv = h("dl", "sty-kv");
    var kBatt = kv(battKv, "Charge");
    var kAdapter = kv(battKv, "Adapter");
    battCard.appendChild(battKv);

    // ---------- Fans ----------
    var fv = views.fans;
    var fansCard = h("div", "sty-card");
    fv.appendChild(fansCard);
    var fansHead = h("div", "sty-card-head");
    fansHead.appendChild(h("h3", "sty-card-title", "Fans"));
    fansHead.appendChild(h("span", "osd-chip", "Auto"));
    fansCard.appendChild(fansHead);
    var gaugeRow = h("div", "sty-gauges");
    var fanUi = ["Left fan", "Right fan"].map(function (name) {
      var g = gauge();
      var box = h("div", "sty-gaugebox", null, { role: "img" });
      box.appendChild(g.node);
      var val = h("span", "sty-gauge-value", "");
      box.appendChild(val);
      box.appendChild(h("span", "sty-gauge-unit", "rpm"));
      box.appendChild(h("span", "sty-gauge-name", name));
      gaugeRow.appendChild(box);
      return { g: g, val: val, box: box, name: name };
    });
    fansCard.appendChild(gaugeRow);
    var thermCard = h("div", "sty-card");
    fv.appendChild(thermCard);
    thermCard.appendChild(h("h3", "sty-card-title", "Thermals"));
    var thermKv = h("dl", "sty-kv");
    var kCpuT = kv(thermKv, "CPU");
    var kGpuT = kv(thermKv, "GPU");
    var kSsdT = kv(thermKv, "SSD");
    thermCard.appendChild(thermKv);
    var modes = h("p", "sty-note sty-modes", "Modes in the app: Auto, Quiet, Balanced, Cool, Max, Manual.");
    fv.appendChild(modes);

    host.appendChild(root);

    // ---------- rendering ----------
    function pct(v) { return Math.round(v) + "%"; }
    function gb(v) { return v.toFixed(1) + " GB"; }
    function w(v) { return v.toFixed(1) + " W"; }

    function renderBar() {
      mb.cpu.textContent = pct(st.cpu);
      mb.gpu.textContent = pct(st.gpu);
      mb.mem.textContent = pct(memUsed() / MEM_TOTAL * 100);
      mb.pwr.textContent = Math.round(totalW()) + "W";
    }

    function renderCompute() {
      cpuRing.set(st.cpu);
      cpuPct.textContent = pct(st.cpu);
      kUser.textContent = pct(st.cpu * 0.68);
      kSys.textContent = pct(st.cpu * 0.32);
      kTemp.textContent = Math.round(st.temp) + "°";
      cpuSpark.draw(st.cpuHist, 100);
      cpuSpark.node.setAttribute("aria-label", "CPU history, last minute; now " + pct(st.cpu));
      coreBars.forEach(function (f, i) { f.style.height = st.cores[i].toFixed(0) + "%"; });
      coreRow.setAttribute("aria-label", "Per-core load: " + CORES.map(function (c, i) { return c + " " + pct(st.cores[i]); }).join(", "));
      gpuPct.textContent = pct(st.gpu);
      gpuSpark.draw(st.gpuHist, 100);
      gpuSpark.node.setAttribute("aria-label", "GPU history, last minute; now " + pct(st.gpu));
      cpuApps[0].textContent = pct(st.cpu * 0.42);
      cpuApps[1].textContent = pct(st.cpu * 0.21);
      cpuApps[2].textContent = pct(1.5 + st.cpu * 0.03);
    }

    function renderMemory() {
      var used = memUsed();
      memBig.textContent = used.toFixed(1) + " / " + MEM_TOTAL + " GB";
      MEM_PARTS.forEach(function (p) {
        segs[p.id].style.width = (st[p.id] / MEM_TOTAL * 100).toFixed(2) + "%";
        memVals[p.id].textContent = gb(st[p.id]);
      });
      stack.setAttribute("aria-label", "Memory: " + MEM_PARTS.map(function (p) { return p.label + " " + gb(st[p.id]); }).join(", ") + " of " + MEM_TOTAL + " GB");
      var pr = pressure();
      presVal.textContent = pr < 0.5 ? "Normal" : pr < 0.8 ? "Elevated" : "High";
      presMeter.style.setProperty("--v", pr.toFixed(3));
      presMeter.setAttribute("aria-valuenow", String(Math.round(pr * 100)));
      presMeter.classList.toggle("is-warn", pr >= 0.5);
      kSwap.textContent = gb(st.swap);
      kFree.textContent = gb(Math.max(0, MEM_TOTAL - used - st.cached));
      memApps[0].textContent = gb(st.app * 0.38);
      memApps[1].textContent = gb(st.app * 0.2);
      memApps[2].textContent = gb(0.3 + st.app * 0.03);
    }

    function renderPower() {
      var total = totalW();
      pwrBig.textContent = w(total);
      pwrSpark.draw(st.powerHist, 40);
      pwrSpark.node.setAttribute("aria-label", "System power history, last minute; now " + w(total));
      var sinks = [st.cpuW, st.gpuW, st.displayW, st.otherW];
      var adapter = Math.min(total, ADAPTER_CAP), battery = total - adapter;
      var srcs = [adapter, battery];
      flowNote.textContent = battery > 0.05 ? "Battery topping up" : "On adapter";
      // Scale: 150 px of band height for the larger of 40 W or the current total.
      var scale = 132 / Math.max(total, 18), gap = 6, top = 10;
      var sy = [], ky = [], y = top;
      srcs.forEach(function (v, i) {
        var hgt = Math.max(v * scale, v > 0.05 ? 2 : 0);
        sy.push(y);
        srcNodes[i].setAttribute("y", y.toFixed(1));
        srcNodes[i].setAttribute("height", Math.max(hgt, 0.01).toFixed(1));
        srcNodes[i].setAttribute("opacity", v > 0.05 ? "1" : "0");
        srcLabels[i].setAttribute("y", (y + Math.max(hgt, 10) / 2 + 4).toFixed(1));
        srcLabels[i].textContent = v > 0.05 ? SOURCES[i].label + " " + w(v) : "";
        y += hgt + (v > 0.05 ? gap : 0);
      });
      y = top;
      var sinkH = sinks.map(function (v) { return v * scale; });
      sinks.forEach(function (v, i) {
        ky.push(y);
        sinkNodes[i].setAttribute("y", y.toFixed(1));
        sinkNodes[i].setAttribute("height", sinkH[i].toFixed(1));
        sinkLabels[i].setAttribute("y", (y + sinkH[i] / 2 + 4).toFixed(1));
        sinkLabels[i].textContent = SINKS[i].label + " " + w(v);
        y += sinkH[i] + gap * 1.6;
      });
      // Each source feeds every sink in proportion; offsets stack inside each node.
      var srcOff = [0, 0], sinkOff = [0, 0, 0, 0];
      bands.forEach(function (b) {
        var share = total > 0 ? srcs[b.si] / total : 0;
        var t = sinks[b.ki] * share * scale;
        var y0 = sy[b.si] + srcOff[b.si], y1 = ky[b.ki] + sinkOff[b.ki];
        srcOff[b.si] += t;
        sinkOff[b.ki] += t;
        if (t < 0.05) { b.path.setAttribute("d", ""); return; }
        var x0 = 75, x1 = 252, xm = (x0 + x1) / 2;
        b.path.setAttribute("d",
          "M" + x0 + " " + y0.toFixed(1) +
          "C" + xm + " " + y0.toFixed(1) + " " + xm + " " + y1.toFixed(1) + " " + x1 + " " + y1.toFixed(1) +
          "L" + x1 + " " + (y1 + t).toFixed(1) +
          "C" + xm + " " + (y1 + t).toFixed(1) + " " + xm + " " + (y0 + t).toFixed(1) + " " + x0 + " " + (y0 + t).toFixed(1) + "Z");
      });
      flow.setAttribute("aria-label", "Power flow: " + SOURCES.map(function (s, i) { return s.label + " " + w(srcs[i]); }).join(", ") +
        " into " + SINKS.map(function (s, i) { return s.label + " " + w(sinks[i]); }).join(", "));
      kBatt.textContent = "82%";
      kAdapter.textContent = ADAPTER_CAP + " W (sample)";
    }

    function renderFans() {
      fanUi.forEach(function (f, i) {
        f.g.set((st.fans[i] - 1000) / 4800);
        f.val.textContent = st.fans[i].toLocaleString("en-US");
        f.box.setAttribute("aria-label", f.name + " " + st.fans[i] + " rpm");
      });
      kCpuT.textContent = Math.round(st.temp) + "°";
      kGpuT.textContent = Math.round(st.temp - 6 + st.gpu * 0.05) + "°";
      kSsdT.textContent = Math.round(36 + st.temp * 0.1) + "°";
    }

    var RENDER = { compute: renderCompute, memory: renderMemory, power: renderPower, fans: renderFans };
    function render() {
      renderBar();
      if (open) RENDER[tab]();
    }

    function announce() {
      var t = { compute: "CPU " + pct(st.cpu) + ", GPU " + pct(st.gpu),
                memory: "Memory " + memUsed().toFixed(1) + " of " + MEM_TOTAL + " GB, pressure " + presVal.textContent,
                power: "System power " + w(totalW()),
                fans: "Fans " + st.fans[0] + " and " + st.fans[1] + " rpm" };
      live.textContent = t[tab] + ".";
    }

    function select(id, focus) {
      tab = id;
      TABS.forEach(function (t) {
        var on = t.id === id;
        tabBtns[t.id].setAttribute("aria-selected", String(on));
        tabBtns[t.id].tabIndex = on ? 0 : -1;
        views[t.id].hidden = !on;
      });
      if (focus) tabBtns[id].focus();
      render();
    }

    function setOpen(on) {
      open = on;
      panel.hidden = !on;
      hint.hidden = on;
      items.setAttribute("aria-expanded", String(on));
      if (on) render();
    }
    items.addEventListener("click", function () { setOpen(!open); });
    panel.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      items.focus();
    });

    // ---------- clock ----------
    function tick() {
      advance();
      render();
      ticks++;
      if (ticks % 5 === 0) announce();
    }
    function start() { if (!timer && !reduced && document.visibilityState !== "hidden") timer = setInterval(tick, 1000); }
    function stop() { if (timer) { clearInterval(timer); timer = 0; } }
    function onVisibility() { if (document.visibilityState === "hidden") stop(); else start(); }
    document.addEventListener("visibilitychange", onVisibility);

    select("compute", false);
    start();

    return function cleanup() {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }

  OS.registerDemo("statisty", { kind: "app", mount: mount });
})();
