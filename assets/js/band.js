/* Experience timeline band (DESIGN.md, "Experience timeline band").
   Standalone: no figure.js, no library. Loaded only by experience.html (front matter `scripts`).
   Markup: _includes/xp-band.html. Styles: styles/band.css.

   The band is complete static HTML: every bar is a link. This script adds two things.

   1. LINKING, always (also under reduced motion, where it is simply instant).
      A bar's data-ref joins a row or card's data-band. One entry is lit at a time:
      the hovered one, else the one a touch picked, else the focused one, else the role
      crossing the middle of the window while the band is still on screen. Lit means:
      .is-lit on the bar and its echo on the Tech lane, .xp-band-lit over its months, its
      name and link in the readout, which sits under those months, and .is-band-lit on its
      row or card. With nothing lit the current role (the readout's first link) is marked
      the same way with .is-rest, without its row.
      Mouse: the pointer snaps to the nearest bar within 10px. Touch: a tap or a sideways
      scrub picks the nearest bar within 24px and the readout is the link that jumps.
      Keyboard: Left and Right inside a lane, Up and Down to the nearest bar in the next
      lane, Home and End. A jump moves focus to the row or card it lands on.

   2. THE CANVAS, above 640px with motion allowed.
      One canvas over the plot, aria-hidden, pointer-events none, pixel ratio capped at 2,
      built as soon as the band is near the viewport. It reads the rendered bar boxes and
      fills each with dots on a 4px pitch (at most 6,000, else the pitch widens), then adds
      .is-live to the band so the static fills step aside. No text is drawn. Finance is
      round dots, Tech square ones, the third lane smaller round ones. Months whose source
      is not exact (.xp-soft) are the same dots at about a third of the ink. A finance
      role's echo on the Tech lane is a hollow ring of small squares.
      Each dot is on a spring in y only: x is a date and never moves.
      - Entrance, once, when the band is first on screen: the baselines run out, then the
        bars rise from them left to right through time, one lane after the other, in
        about 900ms.
      - The lit bar rises by its lane's --xb-lift (the resting current role by --xb-rest)
        and leaves a row of faint dots where it stood; bars near it ripple once.
      - Dots near the pointer rise toward it, up to 6px (3px on the lit bar, which is
        already up), so a low swell follows the pointer along the bars.
      The plot and its labels are never tilted, scaled or blurred; band.css moves the label
      above a lit bar up with it in whole pixels.
      The loop runs only while something moves: it sleeps after 12 settled frames and stops
      off screen or in a hidden tab. There is no idle animation.
      The canvas carries data-points (the dot count) and data-awake ("true" or "false").

   No canvas under prefers-reduced-motion, html[data-reduce-motion], forced colors or print;
   all are watched live. Colours come from the tokens through each lane's --xb-ink and are
   read again when the theme or mode changes. */

(function () {
  "use strict";

  var band = document.querySelector(".xp-band");
  var plot = band && band.querySelector(".xp-band-plot");
  if (!plot || !window.matchMedia) return;

  var docEl = document.documentElement;
  var readout = band.querySelector(".xp-band-readout");
  var readoutText = band.querySelector(".xp-band-readout-text");
  var litMark = band.querySelector(".xp-band-lit");
  var LANES = ["finance", "tech", "other"];
  var slice = Array.prototype.slice;

  function cssNum(el, name) {
    return parseFloat(el.style.getPropertyValue(name)) || 0;
  }

  /* ---------- the model: spans, their second lines, their rows ---------- */

  var laneEls = slice.call(plot.querySelectorAll(".xp-lane"));
  var spans = [];
  var byRef = {};
  var touchBars = [];

  laneEls.forEach(function (laneEl, lane) {
    slice.call(laneEl.querySelectorAll(".xp-span")).forEach(function (el) {
      var s = {
        el: el,
        bar: el.querySelector(".xp-span-bar"),
        nameEl: el.querySelector(".xp-span-name"),
        ref: el.getAttribute("data-ref"),
        index: spans.length,
        lane: lane,
        a: cssNum(el, "--a"),
        b: cssNum(el, "--b"),
        hollow: laneEl.getAttribute("data-lane") === "other",
        touches: [],
        row: null,
        box: null,
        parts: []
      };
      spans.push(s);
      byRef[s.ref] = s;
    });
  });
  laneEls.forEach(function (laneEl, lane) {
    slice.call(laneEl.querySelectorAll(".xp-touch")).forEach(function (el) {
      var s = byRef[el.getAttribute("data-ref")];
      if (!s) return;
      var t = { el: el, lane: lane, span: s, box: null };
      s.touches.push(t);
      touchBars.push(t);
    });
  });
  var rows = slice.call(document.querySelectorAll("[data-band]")).filter(function (row) {
    var s = byRef[row.getAttribute("data-band")];
    if (s) s.row = row;
    return !!s;
  });
  if (!spans.length) return;

  /* ---------- geometry: boxes in the plot's own coordinates ---------- */

  var geo = { w: 0, h: 0, lanes: [], ok: false, sig: "" };

  function measure() {
    var pr = plot.getBoundingClientRect();
    function rel(r) {
      return { x: r.left - pr.left, y: r.top - pr.top, w: r.width, h: r.height };
    }
    geo.w = pr.width;
    geo.h = pr.height;
    geo.lanes = laneEls.map(function (l) {
      var r = rel(l.getBoundingClientRect());
      var cs = window.getComputedStyle(l);
      var padBottom = parseFloat(cs.getPropertyValue("--xb-pad-bottom")) || 0;
      r.base = r.y + r.h - padBottom - 0.5;          // the middle of the 1px baseline
      r.lift = parseFloat(cs.getPropertyValue("--xb-lift")) || 0;
      r.rest = parseFloat(cs.getPropertyValue("--xb-rest")) || 0;
      return r;
    });
    spans.forEach(function (s) {
      // The link's box, not the bar's: band.css lifts the bar of a lit span.
      s.box = rel(s.el.getBoundingClientRect());
      s.parts = slice.call(s.bar.children).map(function (part) {
        var p = rel(part.getBoundingClientRect());
        return { x: p.x, w: p.w, soft: part.classList.contains("xp-soft") };
      });
    });
    touchBars.forEach(function (t) {
      t.box = rel(t.el.getBoundingClientRect());
      t.open = t.el.classList.contains("is-open-end");
    });
    geo.ok = geo.w > 0;
    // A signature of the layout, so a resize callback that changed nothing costs nothing.
    geo.sig = [geo.w, geo.h].concat(spans.map(function (s) {
      return s.box.x + "," + s.box.y + "," + s.box.w + "," + s.box.h;
    })).join("|");
  }

  // A pointer event in the plot's own coordinates.
  function toPlot(e) {
    if (!geo.ok) measure();
    var pr = plot.getBoundingClientRect();
    return { x: e.clientX - pr.left, y: e.clientY - pr.top };
  }

  function nearest(p, radius) {
    var best = null, bestD = radius;
    for (var i = 0; i < spans.length; i++) {
      var b = spans[i].box;
      if (!b) continue;
      var dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w));
      var dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d <= bestD) {
        if (d === bestD && best) continue;
        best = spans[i];
        bestD = d;
      }
    }
    return best;
  }

  /* ---------- lit state ---------- */

  var src = { hover: null, focus: null, pick: null, scroll: null };
  var litRef = null;
  var rest = readout ? {
    href: readout.getAttribute("href") || "",
    lane: readout.getAttribute("data-lane"),
    text: readoutText ? readoutText.textContent : ""
  } : null;
  // The current role: lit while nothing else is.
  var restSpan = rest && rest.href.charAt(0) === "#" ? byRef[rest.href.slice(1)] || null : null;
  var mqDesk = window.matchMedia("(min-width: 900px)");

  function mark(s, cls, on) {
    s.el.classList.toggle(cls, on);
    s.touches.forEach(function (t) { t.el.classList.toggle(cls, on); });
  }

  // The readout is the caption of the bar it names: it starts under the bar's first month
  // where the text fits from there, else it ends under the last, else it runs full width.
  function placeReadout() {
    var s = litRef ? byRef[litRef] : restSpan;
    if (!readout || !readoutText || !s) return;
    readout.style.setProperty("--a", s.a);
    readout.style.setProperty("--b", s.b);
    if (!mqDesk.matches) return;                     // the compact band has it full width
    readout.setAttribute("data-align", "start");     // one line: scrollWidth is the whole text
    var w = plot.getBoundingClientRect().width;
    var n = cssNum(band, "--n") || 1;
    var need = readoutText.scrollWidth + 28;         // the swatch, the gap and a little air
    if (s.a / n * w + need <= w) return;
    readout.setAttribute("data-align", s.b / n * w - need >= 0 ? "end" : "fill");
  }

  var resolved = false;
  function resolve() {
    var next = src.hover || src.pick || src.focus || src.scroll || null;
    if (resolved && next === litRef) return;
    resolved = true;
    var old = litRef ? byRef[litRef] : null;
    if (old) {
      mark(old, "is-lit", false);
      if (old.row) old.row.classList.remove("is-band-lit");
    }
    litRef = next;
    var s = next ? byRef[next] : null;
    if (restSpan) mark(restSpan, "is-rest", !s);
    if (s) {
      mark(s, "is-lit", true);
      if (s.row) s.row.classList.add("is-band-lit");
    }
    var shown = s || restSpan;
    if (litMark) {
      if (shown) {
        litMark.style.setProperty("--a", shown.a);
        litMark.style.setProperty("--b", shown.b);
        litMark.setAttribute("data-lane", LANES[shown.lane]);
      }
      litMark.hidden = !shown;
    }
    if (readout && readoutText && rest) {
      readoutText.textContent = s ? (s.nameEl ? s.nameEl.textContent : "") : rest.text;
      readout.setAttribute("href", s ? s.el.getAttribute("href") : rest.href);
      readout.setAttribute("data-lane", s ? LANES[s.lane] : rest.lane);
      placeReadout();
    }
    dotsLit(s ? s.index : -1);
  }

  /* ---------- pointer: hover snap, touch pick ---------- */

  var snapped = null;          // the span a mouse click on the plot would open
  var touchId = null;
  var lastTouch = 0;

  function spanOf(target) {
    var a = target && target.closest ? target.closest(".xp-span") : null;
    return a ? byRef[a.getAttribute("data-ref")] : null;
  }

  // By position, not by e.target: a touch pointer stays captured by the bar it went down on.
  function pickAt(e) {
    var s = nearest(toPlot(e), 24);
    src.pick = s ? s.ref : null;
    resolve();
  }

  plot.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    lastTouch = Date.now();
    touchId = e.pointerId;
    pickAt(e);
  });

  plot.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") {
      if (e.pointerId === touchId) pickAt(e);
      return;
    }
    var p = toPlot(e);
    var direct = spanOf(e.target);
    snapped = direct || nearest(p, 10);
    plot.style.cursor = snapped && !direct ? "pointer" : "";
    src.hover = snapped ? snapped.ref : null;
    resolve();
    pointerAt(p);
  });

  plot.addEventListener("pointerleave", function (e) {
    if (e.pointerType !== "mouse") return;
    snapped = null;
    plot.style.cursor = "";
    src.hover = null;
    resolve();
    pointerOff();
  });

  function endTouch(e) {
    if (e.pointerType !== "mouse") lastTouch = Date.now();   // a long press is still a touch
    if (e.pointerId === touchId) touchId = null;
  }
  plot.addEventListener("pointerup", endTouch);
  plot.addEventListener("pointercancel", endTouch);

  // A touch pick lasts until a tap outside the band or until the scroll moves on.
  document.addEventListener("pointerdown", function (e) {
    if (src.pick && !band.contains(e.target)) {
      src.pick = null;
      resolve();
    }
  });

  /* ---------- click: the native anchor jumps, focus follows ---------- */

  function focusTarget(link) {
    var href = link.getAttribute("href") || "";
    if (href.charAt(0) !== "#") return;
    var target = document.getElementById(href.slice(1));
    if (!target) return;
    window.setTimeout(function () {
      try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
    }, 0);
  }

  plot.addEventListener("click", function (e) {
    var s = spanOf(e.target);
    // After a touch the tap has picked; the readout is the link. Keyboard clicks have detail 0.
    if (e.detail > 0 && Date.now() - lastTouch < 800) {
      if (s) e.preventDefault();
      return;
    }
    if (s) focusTarget(s.el);
    else if (snapped) snapped.el.click();
  });

  if (readout) {
    readout.addEventListener("click", function () { focusTarget(readout); });
  }

  /* ---------- rows and cards light their bar ---------- */

  rows.forEach(function (row) {
    var ref = row.getAttribute("data-band");
    row.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      src.hover = ref;
      resolve();
    });
    row.addEventListener("pointerleave", function () {
      if (src.hover !== ref) return;
      src.hover = null;
      resolve();
    });
    row.addEventListener("focusin", function () {
      src.focus = ref;
      resolve();
    });
    row.addEventListener("focusout", function () {
      if (src.focus !== ref) return;
      src.focus = null;
      resolve();
    });
  });

  band.addEventListener("focusin", function (e) {
    var s = spanOf(e.target);
    src.focus = s ? s.ref : null;
    // Keyboard focus on a bar replaces a touch pick. Focus on the readout never does: a tap
    // there, however long after the pick, must follow the link the pick put in it.
    if (s && Date.now() - lastTouch > 800) src.pick = null;
    resolve();
  });
  band.addEventListener("focusout", function (e) {
    if (!spanOf(e.target)) return;
    src.focus = null;
    resolve();
  });

  /* ---------- keyboard inside the band ---------- */

  function laneSpans(lane) {
    return spans.filter(function (s) { return s.lane === lane; });
  }

  band.addEventListener("keydown", function (e) {
    var s = spanOf(e.target);
    if (!s || e.altKey || e.ctrlKey || e.metaKey) return;
    var list = laneSpans(s.lane), at = list.indexOf(s), to = null;
    if (e.key === "ArrowRight") to = list[at + 1];
    else if (e.key === "ArrowLeft") to = list[at - 1];
    else if (e.key === "Home") to = list[0];
    else if (e.key === "End") to = list[list.length - 1];
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      var other = laneSpans(s.lane + (e.key === "ArrowDown" ? 1 : -1));
      var mid = (s.a + s.b) / 2, bestD = Infinity;
      other.forEach(function (o) {
        // distance in months from this bar's middle to the other bar
        var d = mid < o.a ? o.a - mid : mid > o.b ? mid - o.b : 0;
        if (d < bestD) { bestD = d; to = o; }
      });
    } else {
      return;
    }
    e.preventDefault();
    if (to && to !== s) to.el.focus();
  });

  /* ---------- scroll: the role passing by, while the band is on screen ---------- */

  var bandSeen = true;
  var inZone = {};

  // The zone is a thin line across the middle of the window. Where two rows meet on it,
  // the lower one, the one arriving, wins.
  function scrollActive() {
    var ref = null;
    if (bandSeen) {
      for (var i = rows.length - 1; i >= 0; i--) {
        var r = rows[i].getAttribute("data-band");
        if (inZone[r]) { ref = r; break; }
      }
    }
    if (ref !== src.scroll) {
      src.scroll = ref;
      src.pick = null;
      resolve();
    }
  }

  if ("IntersectionObserver" in window) {
    var ioRows = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        inZone[en.target.getAttribute("data-band")] = en.isIntersecting;
      });
      scrollActive();
    }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
    rows.forEach(function (row) {
      if (row.classList.contains("xp-row")) ioRows.observe(row);
    });
  }

  /* ====================================================================
     THE CANVAS
     ==================================================================== */

  var PAD = 12;                      // the canvas reaches this far above and below the plot
  var STIFF = 250;
  var DAMP = 2 * 0.58 * Math.sqrt(STIFF);
  var PITCH = 4;
  var BUDGET = 6000;
  var SWEEP_MS = 360;                // the entrance: the front crosses the plot in this long,
  var LANE_MS = 90;                  // each lane this much after the one above,
  var BASE_MS = 220;                 // and the baselines run out ahead of the bars
  var POP_KICK = 46;                 // px/s, to the dots of a bar as it lights
  var RIPPLE_R = 150;                // px around a bar that has just lit
  var RIPPLE_KICK = 54;              // px/s at its edge, falling to nothing at RIPPLE_R
  var RIPPLE_MS = 1.1;               // per px: the ripple travels outward
  var PUSH_R = 58;                   // px around the pointer where dots rise
  var PUSH_PX = 6;                   // by this much at its centre,
  var PUSH_LIT = 3;                  // less on the lit bar, so it stays under its label
  // Dot kinds. Painted in this order inside a lane.
  var K_BASE = 0, K_SOFT = 1, K_SOLID = 2, K_ECHO = 3;
  var ALPHA = [0.4, 0.36, 1, 0.7];
  var LANE_ALPHA = [1, 1, 0.8];      // the third lane a step quieter
  var ROUND_R = [1.75, 0, 1.4];     // Finance and the third lane are round dots,
  var SQUARE = 3.2;                  // Tech square ones,
  var ECHO = 2.4, BASE_DOT = 1.1;    // an echo smaller squares, a baseline a fine dot
  var LIT_SCALE = 1.1;
  var SHADOW = 0.3;                  // ink left where a risen bar stood

  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqCanvas = window.matchMedia("(min-width: 641px)");
  var mqForced = window.matchMedia("(forced-colors: active)");
  var mqLight = window.matchMedia("(prefers-color-scheme: light)");

  var cv = null, ctx = null, dpr = 1;
  var count = 0;
  var X, HOME, Y, VY, KIND, LANE, SPAN, FOOT, BORN, BIRTH, DUE, DUEV;
  var laneInk = ["", "", ""], baseInk = "";
  var raf = 0, lastT = 0, settled = 0;
  var near = false, seen = false, printing = false;
  var entered = false, entranceReady = false, enterAt = -1, enterEnd = 0;
  var litIndex = -1;
  var ptr = { on: false, x: 0, y: 0 };

  function motionOK() {
    return !mqReduce.matches && !docEl.hasAttribute("data-reduce-motion");
  }
  function canvasOK() {
    return motionOK() && mqCanvas.matches && !mqForced.matches && !printing;
  }
  function canRun() {
    return !!cv && seen && !document.hidden;
  }

  function readColors() {
    laneEls.forEach(function (l, i) {
      laneInk[i] = window.getComputedStyle(l).getPropertyValue("--xb-ink").trim() || "#888";
    });
    baseInk = window.getComputedStyle(band).getPropertyValue("--paper").trim() || "#888";
  }

  /* ---------- dots ---------- */

  // Fills `out` with [x, y, kind, lane, spanIndex, foot] for every dot at this pitch.
  // `foot` marks the bottom row of a bar: the row that leaves a shadow when the bar rises.
  function layout(pitch, out) {
    geo.lanes.forEach(function (l, lane) {
      for (var x = pitch; x < geo.w; x += pitch * 2) out.push(x, l.base, K_BASE, lane, -1, 0);
    });

    function grid(b) {
      var cols = Math.max(1, Math.floor(b.w / pitch));
      var rows = Math.max(1, Math.floor(b.h / pitch));
      return {
        cols: cols, rows: rows,
        x0: b.x + (b.w - (cols - 1) * pitch) / 2,
        y0: b.y + (b.h - (rows - 1) * pitch) / 2
      };
    }

    spans.forEach(function (s) {
      var g = grid(s.box);
      for (var c = 0; c < g.cols; c++) {
        var x = g.x0 + c * pitch;
        var soft = false;
        for (var k = 0; k < s.parts.length; k++) {
          if (x >= s.parts[k].x && x <= s.parts[k].x + s.parts[k].w) { soft = s.parts[k].soft; break; }
        }
        for (var r = 0; r < g.rows; r++) {
          out.push(x, g.y0 + r * pitch, soft ? K_SOFT : K_SOLID, s.lane, s.index, r === g.rows - 1 ? 1 : 0);
        }
      }
    });

    // An echo is the outline of the same box: top and bottom rows and the end columns.
    touchBars.forEach(function (t) {
      var g = grid(t.box);
      for (var c = 0; c < g.cols; c++) {
        for (var r = 0; r < g.rows; r++) {
          var edge = r === 0 || r === g.rows - 1 || c === 0 || (c === g.cols - 1 && !t.open);
          if (edge) out.push(g.x0 + c * pitch, g.y0 + r * pitch, K_ECHO, t.lane, t.span.index, 0);
        }
      }
    });
  }

  // How far a dot stands above its place: its bar is lit, or it is the resting current role.
  function liftOf(i) {
    var sp = SPAN[i];
    if (sp < 0) return 0;
    if (sp === litIndex) return geo.lanes[LANE[i]].lift;
    if (litIndex < 0 && restSpan && sp === restSpan.index) return geo.lanes[LANE[i]].rest;
    return 0;
  }

  function buildDots() {
    var pitch = PITCH, flat = [];
    for (;;) {
      flat.length = 0;
      layout(pitch, flat);
      if (flat.length / 6 <= BUDGET || pitch >= 12) break;
      pitch += 1;
    }
    var total = Math.min(BUDGET, flat.length / 6);
    // Painted back to front (the third lane first, Finance last) and by kind inside a lane,
    // so each run of one colour is one path.
    var order = [];
    for (var n = 0; n < flat.length / 6; n++) order.push(n);
    order.sort(function (p, q) {
      return (flat[q * 6 + 3] - flat[p * 6 + 3]) || (flat[p * 6 + 2] - flat[q * 6 + 2]) || (p - q);
    });
    count = total;
    X = new Float32Array(count);
    HOME = new Float32Array(count);
    Y = new Float32Array(count);
    VY = new Float32Array(count);
    KIND = new Uint8Array(count);
    LANE = new Uint8Array(count);
    SPAN = new Int16Array(count);
    FOOT = new Uint8Array(count);
    BORN = new Uint8Array(count);
    BIRTH = new Float32Array(count);
    DUE = new Float64Array(count);
    DUEV = new Float32Array(count);
    var t = enterAt >= 0 ? window.performance.now() - enterAt : -1;
    enterEnd = 0;
    for (var i = 0; i < count; i++) {
      var at = order[i] * 6;
      var lane = flat[at + 3];
      X[i] = flat[at];
      HOME[i] = flat[at + 1];
      KIND[i] = flat[at + 2];
      LANE[i] = lane;
      SPAN[i] = flat[at + 4];
      FOOT[i] = flat[at + 5];
      var across = X[i] / geo.w;
      BIRTH[i] = KIND[i] === K_BASE
        ? lane * LANE_MS * 0.5 + across * BASE_MS
        : 50 + lane * LANE_MS + across * SWEEP_MS;
      if (BIRTH[i] > enterEnd) enterEnd = BIRTH[i];
      // Before the entrance nothing is drawn; during it, what its front has passed; after it, all.
      BORN[i] = entered && (t < 0 || t >= BIRTH[i]) ? 1 : 0;
      Y[i] = BORN[i] ? HOME[i] - liftOf(i) : (KIND[i] === K_BASE ? HOME[i] : geo.lanes[lane].base);
    }
    cv.setAttribute("data-points", String(count));
  }

  function sizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(geo.w * dpr));
    var h = Math.max(1, Math.round((geo.h + PAD * 2) * dpr));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, geo.w, geo.h + PAD * 2);
    ctx.translate(0, PAD);
    var i, lane, kind;

    // Where a risen bar stood: its bottom row, faint, more so the higher the bar is.
    for (i = 0; i < count; i++) {
      if (!FOOT[i] || !BORN[i]) continue;
      var up = HOME[i] - Y[i];
      if (up < 1) continue;
      lane = LANE[i];
      ctx.globalAlpha = SHADOW * Math.min(1, up / 4) * (KIND[i] === K_SOLID ? 1 : 0.6);
      ctx.fillStyle = laneInk[lane];
      if (ROUND_R[lane]) {
        ctx.beginPath();
        ctx.arc(X[i], HOME[i], ROUND_R[lane] * 0.9, 0, 6.2832);
        ctx.fill();
      } else {
        ctx.fillRect(X[i] - SQUARE * 0.45, HOME[i] - SQUARE * 0.45, SQUARE * 0.9, SQUARE * 0.9);
      }
    }

    i = 0;
    while (i < count) {
      kind = KIND[i];
      lane = LANE[i];
      var round = kind !== K_BASE && kind !== K_ECHO && ROUND_R[lane] > 0;
      var size = kind === K_BASE ? BASE_DOT : kind === K_ECHO ? ECHO : round ? ROUND_R[lane] : SQUARE;
      ctx.globalAlpha = ALPHA[kind] * (kind === K_BASE ? 1 : LANE_ALPHA[lane]);
      ctx.fillStyle = kind === K_BASE ? baseInk : laneInk[lane];
      ctx.beginPath();
      for (; i < count && KIND[i] === kind && LANE[i] === lane; i++) {
        if (!BORN[i]) continue;
        var k = litIndex >= 0 && SPAN[i] === litIndex ? size * LIT_SCALE : size;
        if (round) {
          ctx.moveTo(X[i] + k, Y[i]);
          ctx.arc(X[i], Y[i], k, 0, 6.2832);
        } else {
          ctx.rect(X[i] - k / 2, Y[i] - k / 2, k, k);
        }
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- the loop ---------- */

  function step(dt, now) {
    var moving = false, i;

    var t = -1;
    if (enterAt >= 0) {
      t = now - enterAt;
      if (t > enterEnd + 20) {
        enterAt = -1;
        for (i = 0; i < count; i++) BORN[i] = 1;
        band.classList.add("is-entered");
      }
      moving = true;
    }

    for (i = 0; i < count; i++) {
      if (!BORN[i]) {
        if (t < BIRTH[i]) continue;
        BORN[i] = 1;
      }
      if (DUE[i]) {
        if (now >= DUE[i]) {
          VY[i] += DUEV[i];
          DUE[i] = 0;
        }
        moving = true;
      }
      var target = HOME[i] - liftOf(i);
      if (ptr.on && KIND[i] !== K_BASE) {
        var dx = X[i] - ptr.x;
        if (dx < PUSH_R && dx > -PUSH_R) {
          var dy = HOME[i] - ptr.y;
          if (dy < PUSH_R && dy > -PUSH_R) {
            var d = Math.sqrt(dx * dx + dy * dy);
            if (d < PUSH_R) {
              var f = 1 - d / PUSH_R;
              target -= (SPAN[i] === litIndex ? PUSH_LIT : PUSH_PX) * f * f * (3 - 2 * f);
            }
          }
        }
      }
      var off = Y[i] - target;
      VY[i] += (-STIFF * off - DAMP * VY[i]) * dt;
      Y[i] += VY[i] * dt;
      if (off > 0.05 || off < -0.05 || VY[i] > 1.5 || VY[i] < -1.5) moving = true;
    }

    return moving;
  }

  function sleep() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (cv) cv.setAttribute("data-awake", "false");
  }

  function frame(now) {
    raf = 0;
    if (!canRun()) { sleep(); return; }
    var dt = Math.min(0.034, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    settled = step(dt, now) ? 0 : settled + 1;
    draw();
    if (settled >= 12) { sleep(); return; }
    raf = window.requestAnimationFrame(frame);
  }

  function wake() {
    if (raf || !canRun()) return;
    settled = 0;
    lastT = window.performance.now() - 16;
    cv.setAttribute("data-awake", "true");
    raf = window.requestAnimationFrame(frame);
  }

  /* ---------- what the linking code tells the canvas ---------- */

  // The lit bar rises (liftOf) with a small kick; dots of the bars around it get a smaller
  // one a moment later, the further the later, so a ripple runs outward once.
  function dotsLit(index) {
    if (index === litIndex) return;
    litIndex = index;
    if (!cv) return;
    if (index >= 0 && entered) {
      var b = spans[index].box, now = window.performance.now();
      for (var i = 0; i < count; i++) {
        if (SPAN[i] === index) { VY[i] -= POP_KICK; continue; }
        var d = X[i] < b.x ? b.x - X[i] : X[i] > b.x + b.w ? X[i] - b.x - b.w : 0;
        if (d >= RIPPLE_R) continue;
        var f = 1 - d / RIPPLE_R;
        DUE[i] = now + 40 + d * RIPPLE_MS;
        DUEV[i] = -RIPPLE_KICK * f * f * (KIND[i] === K_BASE ? 0.5 : 1);
      }
    }
    draw();
    wake();
  }

  function pointerAt(p) {
    if (!cv) return;
    ptr.on = true;
    ptr.x = p.x;
    ptr.y = p.y;
    wake();
  }

  function pointerOff() {
    ptr.on = false;
    wake();
  }

  /* ---------- build, rebuild, destroy ---------- */

  // Once, when the band is first on screen: every dot starts unborn on its lane's baseline
  // and is born as the front passes its month (BIRTH), then springs up to its place.
  function tryEntrance() {
    if (entered || !cv || !entranceReady || !canRun()) return;
    entered = true;
    for (var i = 0; i < count; i++) {
      BORN[i] = 0;
      VY[i] = 0;
      Y[i] = KIND[i] === K_BASE ? HOME[i] : geo.lanes[LANE[i]].base;
    }
    enterAt = window.performance.now();
    wake();
  }

  function build() {
    if (cv || !near || !canvasOK()) return;
    measure();
    if (!geo.ok) return;
    cv = document.createElement("canvas");
    ctx = cv.getContext ? cv.getContext("2d") : null;
    if (!ctx) { cv = null; band.classList.remove("is-waiting"); return; }
    cv.className = "xp-band-canvas";
    cv.setAttribute("aria-hidden", "true");
    cv.setAttribute("data-awake", "false");
    plot.appendChild(cv);
    readColors();
    sizeCanvas();
    buildDots();
    draw();                                  // one frame first, then the fills step aside
    band.classList.add("is-live");
    if (entered) band.classList.add("is-entered");
    band.classList.remove("is-waiting");
    tryEntrance();
  }

  function destroy() {
    band.classList.remove("is-waiting");     // no canvas: the static bars show
    if (!cv) return;
    sleep();
    band.classList.remove("is-live", "is-entered");
    if (cv.parentNode) cv.parentNode.removeChild(cv);
    cv = ctx = null;
    count = 0;
    if (enterAt >= 0) entered = false;       // cut short: it plays again with the next canvas
    enterAt = -1;
    ptr.on = false;
  }

  // Built once the band is near the viewport, then kept until the canvas is no longer allowed.
  function sync() {
    if (!canvasOK()) destroy();
    else if (near && !cv) build();
  }

  var resizeQueued = false;
  function relayout() {
    resizeQueued = false;
    var before = geo.sig;
    measure();
    placeReadout();
    // Nothing moved and the pixel ratio is the same (a browser zoom can change only that).
    if (!cv || (geo.sig === before && dpr === Math.min(2, window.devicePixelRatio || 1))) return;
    if (!geo.ok) { destroy(); return; }
    sizeCanvas();
    buildDots();                             // an entrance under way carries on from its front
    draw();
    wake();
  }
  function queueRelayout() {
    if (resizeQueued) return;
    resizeQueued = true;
    window.requestAnimationFrame(relayout);
  }

  function recolor() {
    if (!cv) return;
    readColors();
    draw();
  }

  /* ---------- observers ---------- */

  function onMedia(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }

  if ("ResizeObserver" in window) new ResizeObserver(queueRelayout).observe(plot);
  window.addEventListener("resize", queueRelayout, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueRelayout);

  onMedia(mqReduce, sync);
  onMedia(mqCanvas, sync);
  onMedia(mqForced, sync);
  onMedia(mqLight, recolor);
  // The pixel ratio can change with no resize (a window dragged to another screen). Each
  // query matches one ratio, so it is dropped when it fires and a new one is set.
  (function watchRatio() {
    var mq = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");
    function changed() {
      if (mq.removeEventListener) mq.removeEventListener("change", changed);
      else if (mq.removeListener) mq.removeListener(changed);
      queueRelayout();
      watchRatio();
    }
    onMedia(mq, changed);
  })();
  // Theme, mode and the lab's reduce-motion checkbox are attributes on <html>.
  if ("MutationObserver" in window) {
    new MutationObserver(function () {
      sync();
      recolor();
    }).observe(docEl, { attributes: true, attributeFilter: ["data-theme", "data-mode", "data-reduce-motion"] });
  }
  window.addEventListener("beforeprint", function () { printing = true; sync(); });
  window.addEventListener("afterprint", function () { printing = false; sync(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) sleep();
    else { wake(); tryEntrance(); }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      near = entries[entries.length - 1].isIntersecting;
      sync();
    }, { rootMargin: "50% 0px", threshold: 0 }).observe(band);

    new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      seen = bandSeen = en.isIntersecting;
      entranceReady = en.intersectionRatio >= 0.2;
      scrollActive();
      if (seen) { wake(); tryEntrance(); }
      else sleep();
    }, { threshold: [0, 0.2] }).observe(band);
  } else {
    near = seen = entranceReady = true;
    sync();
  }

  resolve();                                 // the resting state: the current role is marked
})();
