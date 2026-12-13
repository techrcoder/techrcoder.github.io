/* Experience: the 3D timeline (DESIGN.md, "Experience: the 3D timeline").
   Loaded only by experience.html (front matter `scripts`). Styles: styles/xp-3d.css.
   Markup: <template id="x3-template"> at the end of experience.html (one card per entry
   with `band`: the current role first, then newest start first), cloned into .x3-slot when
   the stage goes live.

   WHEN   A desktop window (1100 x 680 and up, a fine pointer), motion allowed (no
          prefers-reduced-motion, no html[data-reduce-motion]), no forced colors, every card
          fits the stage, and the reader has not picked "List view" this session
          (sessionStorage "xp-view"). Otherwise the page is exactly the band and the list:
          this script hides nothing and builds nothing. It keeps checking as the window,
          the motion setting or the toggle change.

   WHAT   html.x3-on hides the band, the roles, Leadership and Education (they stay in the
          page) and shows the stage: a track one screen tall per few stops, with a sticky
          stage under the nav.
          - A road recedes into the screen, drawn on one canvas in the band's dot style:
            three lanes left to right, Finance (red, round dots), Tech (ink, square dots, two
            tracks), Leadership and Education (grey, four thin tracks). Every entry is a run
            of dots on its lane from its start to its end; the one in focus is at full ink and
            its months are washed across the road. Year lines cross the road, labelled on its
            left edge. Projection: a point (x, height, depth z from the camera) lands at
            (vpX + x * F / z, vpY - height * F / z); depth is time.
          - Cards are the HTML in the template. Card i stands at depth i * GAP, beside the
            road, on alternating sides (even stops left), hinged on its edge nearest the road,
            its top at one height, a stake down to the road and a tie across to its lane.
            Placed with translate3d + scale from the same projection, a slight rotateY toward
            the camera with distance; fainter with distance (fog); details (description,
            figure, tags) only on the card in focus. The card in focus at rest is at scale 1
            on whole pixels, untilted: its text is never resampled.
          - The camera is the page's scroll: stop s rests s pitches down the track, and
            the camera stands GAP * s along the road. Starts at the current role, stop 1.
            An entry newer than the stop before it (the current role goes first even when a
            later entry started after it) keeps its true months on the road: its run of dots
            ends nearer "now" than its card, and a dotted leader joins the tie to the run. It leans
            sideways toward the card in focus (PAN, more on narrow windows so the card keeps
            EDGE from the side), so card and road share the stage; the vanishing point stays.
          - HUD: the year in view, "01 / 18", the lane key (the focused lane lit). Bottom:
            the mini strip (the band in small: three lanes, a tick per year, the marker is
            the camera; a click jumps to the nearest entry). An aria-live line names the
            entry in focus once the camera rests.
          - Pointer parallax: up to PAR_X / PAR_Y px at the vanishing point, none at the
            focus depth, so the card in focus never moves for it.

   PAGING (the same feel as the Home tour, assets/js/scene-home.js, whose rules this copies):
          while the stage is pinned the script owns the wheel and turns stops by intent:
            a nudge (a trackpad gesture under COMMIT_PX): no turn, the camera gives a
              little (BAND) and eases back;
            a deliberate gesture (a wheel notch, a swipe, Page Down, Space, an arrow): one stop;
            a flick (FLICK2 / FLICK3 px per ms in its first 100ms, and far enough): 2 or 3.
          Notches within NOTCH_LOCK of a turn the same way are the same notch; once a gesture
          has turned, its inertia is spent; a delta that jumps up out of a decayed tail is a
          new swipe. The scroll position glides on a critically damped spring (OMEGA, about
          550ms a stop), written with behavior "instant". A gesture that would scroll into the
          stage from above (below) is caught on the first (last) stop; from there a new
          gesture outward is the page's own scroll. A scroll the script does not own (the
          scrollbar, find in page) settles on a stop when it stops.
          Keys: Down / Right / Page Down / Space one stop back in time, Up / Left / Page Up /
          Shift+Space one stop forward. Tab and Shift+Tab go card to card and move the camera;
          past the first or last card they leave the stage as usual. A click on a far card,
          a #hash of an entry, or the strip jumps.

   Performance: one rAF loop that runs only while something changes, transforms and opacity
   only, the canvas capped at pixel ratio 2, nothing drawn while the stage is off screen.
   window.XP3D = { on(), state(), jump(stop) } is there for checks. */

(function () {
  "use strict";

  var docEl = document.documentElement;
  var tpl = document.getElementById("x3-template");
  var slot = document.querySelector(".x3-slot");
  var toggle = document.querySelector(".x3-toggle");
  var nav = document.querySelector(".site-nav");

  if (!tpl || !slot || !("content" in tpl) || !window.matchMedia || !window.requestAnimationFrame) {
    docEl.classList.remove("x3-pre");
    return;
  }

  var mqDesk = window.matchMedia("(min-width: 1100px) and (min-height: 680px) and (pointer: fine)");
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqForced = window.matchMedia("(forced-colors: active)");
  var mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  var STORE = "xp-view";

  // World, in px at the focus depth.
  var F = 1000;              // focus distance: a card this far from the camera is at scale 1
  var GAP = 800;             // depth between two stops
  var LANE_W = 108;          // one lane of the road
  var ROAD_PAD = 12;         // road edge to the first lane
  var ROAD = 3 * LANE_W + 2 * ROAD_PAD;
  var HALF = ROAD / 2;
  var CARD_X = HALF + 44;    // a card's inner edge, from the road's middle
  var NOW_Z = -0.55 * GAP;   // depth of "now" (the end of the build month), ahead of stop 0
  var FOG = 4;               // stops ahead at which a card has faded out
  var Z_NEAR = 0.3 * F;      // nothing nearer than this is drawn
  var ANG = 9;               // a far card's turn toward the camera, degrees
  var PAR_X = 24, PAR_Y = 12;   // pointer parallax at the vanishing point, px
  var EDGE = 28;             // a focused card keeps this far from the window's side
  var GRID = 140;            // the ground's dot field, world px
  var PAN = 0.6;             // the camera leans this share of the way to centring road and card

  // Paging (see the header; values from scene-home.js).
  var PITCH = 0.62;          // scroll per stop, as a share of the stage's height
  var WHEEL_GAP = 100, COMMIT_PX = 64, NOTCH_PX = 50, NOTCH_LOCK = 180, REARM_MS = 320;
  var FLICK_MS = 260, FLICK2 = 4.5, FLICK3 = 7, FLICK2_PX = 300, FLICK3_PX = 600;
  var MAX_LEAD = 3, BAND = 0.4, BAND_MAX = 36, LINE_PX = 33, OMEGA = 14;
  var IDLE_MS = 160, NEAR = 0.04, OVER = 1;
  var LIVE_MS = 450;         // the camera rests this long before the live line speaks

  var stage = null, pin, canvas, ctx, world, strip, stripMark, liveEl, yearEl, countEl, keyItems = [];
  var cards = [], n = 0, anchors = [], mOrigin = 0, mNow = 0;
  var mode = "off";          // "off" | "on"
  var capable = false;       // the window could run the stage (the toggle shows)
  var L = { W: 1, H: 1, top: 58, pitch: 1, vpY: 0, camH: 0, topY: 0, groundY: 0, pan: 0, dpr: 1, stripW: 1, stripTop: 0 };
  var C = {};                // colours from the tokens
  var rafId = 0, dead = false, visible = true;
  var cam = { s: 0 }, drawn = { key: "" };
  var par = { x: 0, y: 0, tx: 0, ty: 0 };
  var hover = -1, focusStop = -1, liveStop = -1, liveTimer = 0;
  var drive = { on: false, y: 0, v: 0, goal: 0 }, jumpTo = -1, selfY = NaN;
  var G = null, gestureTimer = 0, lastCommitT = -1e9, lastCommitDir = 0, wheelOn = false;
  var lastY = 0, dir = 0, origin = 0, moving = false, idleTimer = 0;
  var frameT = 0;

  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function reduced() { return mqReduce.matches || docEl.hasAttribute("data-reduce-motion"); }
  function listChosen() { try { return window.sessionStorage.getItem(STORE) === "list"; } catch (e) { return false; } }
  function month(str) {
    var p = String(str || "").split("-");
    return parseInt(p[0], 10) * 12 + (parseInt(p[1], 10) || 1) - 1;
  }

  /* ---------- building the stage (once) ---------- */

  function build() {
    stage = tpl.content.firstElementChild.cloneNode(true);
    slot.appendChild(stage);
    pin = stage.querySelector(".x3-pin");
    canvas = stage.querySelector(".x3-road");
    ctx = canvas.getContext("2d");
    world = stage.querySelector(".x3-world");
    strip = stage.querySelector(".x3-strip");
    liveEl = stage.querySelector(".x3-live");
    yearEl = stage.querySelector(".x3-year");
    countEl = stage.querySelector(".x3-count-at");
    keyItems = Array.prototype.slice.call(stage.querySelectorAll(".x3-key-item"));

    mOrigin = month(stage.getAttribute("data-origin") || "2022-01");
    mNow = month(stage.getAttribute("data-now")) + 1;           // the end of the build month

    var els = stage.querySelectorAll(".x3-card");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], end = el.getAttribute("data-end");
      var m0 = month(el.getAttribute("data-start"));
      var m1 = end === "present" ? mNow : Math.min(mNow, month(end) + 1);
      var c = {
        i: i, el: el, ref: el.getAttribute("data-ref"), lane: el.getAttribute("data-lane") || "other",
        kind: el.getAttribute("data-kind"), touch: el.getAttribute("data-touch") === "tech",
        m0: m0, m1: Math.max(m0 + 1, m1), open: end === "present" || month(end) + 1 > mNow,
        softA: parseInt(el.getAttribute("data-soft-a"), 10) || 0, softB: parseInt(el.getAttribute("data-soft-b"), 10) || 0,
        slot: parseInt(el.getAttribute("data-slot"), 10) || 0, side: i % 2 ? 1 : -1,
        name: el.getAttribute("data-name") || "",
        head: el.querySelector(".x3-head"), more: el.querySelector(".x3-more"),
        fades: Array.prototype.slice.call(el.querySelectorAll(".x3-fade")),
        target: el.querySelector(".x3-link") || el,
        veil: el.appendChild(document.createElement("i")),
        headH: 0, moreH: 0, w: {}           // last written values
      };
      el.setAttribute("data-side", c.side < 0 ? "left" : "right");
      c.veil.className = "x3-veil";
      c.veil.setAttribute("aria-hidden", "true");
      cards.push(c);
    }
    n = cards.length;

    // Depth of a month: through the stops' start months (the first of a repeated month wins).
    // A card that started after an earlier stop's start is no anchor: its run of dots starts at
    // the depth of its own start month (z1), nearer "now" than its card.
    anchors = [{ m: mNow, z: NOW_Z }];
    cards.forEach(function (c) {
      var last = anchors[anchors.length - 1];
      if (c.m0 < last.m) anchors.push({ m: c.m0, z: c.i * GAP });
    });
    cards.forEach(function (c) {
      c.z1 = c.i * GAP;
      for (var k = 1; k < anchors.length && anchors[k].z < c.z1; k++) {
        if (c.m0 > anchors[k].m) { c.z1 = zOf(c.m0); break; }
      }
    });

    buildStrip();
    bindStage();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[es.length - 1].isIntersecting;
        if (visible) { drawn.key = ""; kick(); }
      }).observe(stage);
    }
  }

  function zOf(m) {
    if (m >= anchors[0].m) return anchors[0].z;
    for (var k = 1; k < anchors.length; k++) {
      var a = anchors[k - 1], b = anchors[k];
      if (m >= b.m) return a.z + (b.z - a.z) * (a.m - m) / (a.m - b.m);
    }
    var t = anchors[anchors.length - 1];
    return t.z + (t.m - m) * GAP / 12;
  }

  // The month the camera stands at (between two stops' start months).
  function monthAt(s) {
    var a = Math.floor(clamp(s, 0, n - 1)), b = Math.min(n - 1, a + 1), f = clamp(s, 0, n - 1) - a;
    return cards[a].m0 + (cards[b].m0 - cards[a].m0) * f;
  }

  var STRIP_ROWS = { finance: [[0, 5]], tech: [[8, 3], [12, 3]], other: [[18, 2], [21, 2], [24, 2], [27, 2]] };

  function buildStrip() {
    var nM = mNow - mOrigin, html = '<div class="x3-strip-plot" style="--n:' + nM + '">';
    for (var y = Math.ceil(mOrigin / 12); y * 12 < mNow; y++) {
      html += '<span class="x3-strip-year" style="--a:' + (y * 12 - mOrigin) + '">' + y + "</span>";
    }
    html += "</div>";
    strip.innerHTML = html;
    var plot = strip.firstChild;
    cards.forEach(function (c) {
      var rows = STRIP_ROWS[c.lane] || STRIP_ROWS.other;
      var row = rows[Math.min(rows.length - 1, c.lane === "finance" ? 0 : c.slot)];
      var a = clamp(c.m0 - mOrigin, 0, nM), b = clamp(c.m1 - mOrigin, a, nM);
      var bar = document.createElement("span");
      bar.className = "x3-strip-bar";
      bar.setAttribute("data-lane", c.lane);
      bar.setAttribute("style", "--a:" + a + ";--b:" + b + ";--y:" + row[0] + "px;--h:" + row[1] + "px");
      plot.appendChild(bar);
      c.bar = bar;
    });
    stripMark = document.createElement("span");
    stripMark.className = "x3-strip-mark";
    strip.appendChild(stripMark);
  }

  function readColors() {
    var cs = window.getComputedStyle(stage);
    function v(name, fb) { return (cs.getPropertyValue(name) || "").trim() || fb; }
    C = {
      red: v("--red", "#d0021b"), ink: v("--paper", "#111"), dim: v("--paper-dim", "#3d3d3d"),
      faint: v("--paper-faint", "#575757"), hair: v("--hairline", "rgba(0,0,0,.14)"),
      hairStrong: v("--hairline-strong", "rgba(0,0,0,.6)"), bg: v("--ink-0", "#fafaf8"),
      mono: v("--font-mono", "monospace"), display: v("--font-display", "sans-serif")
    };
    C.lane = { finance: C.red, tech: C.ink, other: C.dim };
    drawn.key = "";
  }

  /* ---------- measuring ---------- */

  // Returns false when a card cannot fit the stage at full size.
  function measure() {
    var top = nav ? nav.offsetHeight : 58;
    stage.style.setProperty("--x3-top", top + "px");
    // clientHeight, not innerHeight: a horizontal scrollbar would hide the bottom of the stage.
    var W = pin.clientWidth || docEl.clientWidth, H = (docEl.clientHeight || window.innerHeight) - top;
    stage.style.setProperty("--x3-pin-h", H + "px");
    L.W = W; L.H = H; L.top = top;
    L.pitch = Math.round(PITCH * H);
    // One spare pixel: the page above can end on a fraction of a pixel, and the scroll is
    // rounded, so without it the last stop lets the stage go by part of a pixel (soft text).
    stage.style.height = (H + (n - 1) * L.pitch + 1) + "px";
    L.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * L.dpr);
    canvas.height = Math.round(H * L.dpr);
    L.stripTop = strip.offsetTop || H - 70;             // the strip sits a little above the stage's foot
    L.stripW = strip.clientWidth || 1;

    var tallest = 0;
    cards.forEach(function (c) {
      c.headH = c.head.offsetHeight;
      c.moreH = c.more.offsetHeight;
      c.cardW = c.el.offsetWidth;
      tallest = Math.max(tallest, c.headH + c.moreH);
    });
    L.cardW = cards.length ? cards[0].cardW : 448;

    // Vertical: the vanishing point high, the focused card's top a little under it, the road
    // at the focus depth just above the strip. A tall card lifts the top line, never past
    // the HUD; if it still does not fit, the stage does not run.
    L.vpY = Math.round(Math.max(88, H * 0.155));
    L.groundY = L.stripTop - 22;
    L.topY = clamp(L.groundY - 14 - tallest, L.vpY + 40, L.vpY + Math.max(92, Math.round(0.2 * H)));
    L.camH = L.groundY - L.vpY;                 // camera height over the road, world px
    L.cardDrop = L.topY - L.vpY;                // card tops are this far under the camera
    // The camera leans toward the card in focus: PAN of the way to centring card and road,
    // and on a narrow window at least enough for the card to keep EDGE from the side.
    L.pan = Math.max(CARD_X + L.cardW + EDGE - W / 2, PAN * (CARD_X + L.cardW / 2) / 2);
    drawn.key = "";
    return tallest <= L.groundY - 14 - L.topY;
  }

  /* ---------- the projection ---------- */

  var P = { x: 0, y: 0, k: 0 };
  function project(x, h, z, cx) {
    var k = F / z;
    P.k = k;
    P.x = L.W / 2 + (x - cx) * k + par.x * PAR_X * (1 - k);
    P.y = L.vpY - h * k + par.y * PAR_Y * (1 - k);
    return P;
  }

  function camX(s) {
    var a = Math.floor(clamp(s, 0, n - 1)), b = Math.min(n - 1, a + 1), f = smooth(clamp(s, 0, n - 1) - a);
    return L.pan * (cards[a].side + (cards[b].side - cards[a].side) * f);
  }

  /* ---------- drawing ---------- */

  // Cards: gone as they pass the camera, fading into the distance.
  function fogOf(z) {
    if (z < F) return clamp((z - 0.6 * F) / (0.36 * F), 0, 1);
    return Math.pow(clamp(1 - (z - F) / (FOG * GAP), 0, 1), 1.25);
  }

  // The road: whole up close, a longer fade into the distance.
  function fogG(z) {
    return Math.pow(clamp(1 - (z - F) / (8 * GAP), 0, 1), 1.4);
  }

  // The road runs out a little past the oldest entry.
  function endFade(zw) {
    return clamp(((n - 1) * GAP + 1.5 * GAP - zw) / (1.4 * GAP), 0, 1);
  }

  function laneX(lane) {
    var k = lane === "finance" ? 0 : lane === "tech" ? 1 : 2;
    return -HALF + ROAD_PAD + k * LANE_W;
  }

  // One run of dots along the road: columns at xs (world), from depth z0 to z1, every `step`.
  function dots(xs, z0, z1, zc, cx, step, r, shape, color, alpha, ring) {
    var zA = Math.max(z0, zc + Z_NEAR), zB = Math.min(z1, zc + F + 8 * GAP);
    if (zB <= zA) return;
    var first = z0 + Math.ceil((zA - z0) / step) * step;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    var CH = 6;                                     // dots per alpha chunk along the road
    for (var z = first; z <= zB; z += step * CH) {
      var mid = Math.min(zB, z + step * CH / 2) - zc;
      var a = alpha * fogG(mid);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.beginPath();
      for (var zz = z; zz < z + step * CH && zz <= zB; zz += step) {
        var depth = zz - zc;
        for (var j = 0; j < xs.length; j++) {
          var p = project(xs[j], -L.camH, depth, cx), rr = r * p.k;
          if (rr < 0.3) continue;
          if (ring) {
            ctx.rect(p.x - rr, p.y - rr * 0.5, rr * 2, rr);
          } else if (shape === "square" || rr < 1.1) {
            ctx.rect(p.x - rr, p.y - rr * 0.5, rr * 2, rr);
          } else {
            ctx.moveTo(p.x + rr, p.y);
            ctx.ellipse(p.x, p.y, rr, rr * 0.5, 0, 0, Math.PI * 2);
          }
        }
      }
      if (ring) { ctx.lineWidth = 1; ctx.stroke(); } else ctx.fill();
    }
  }

  // A line on the road from (x0, z0) to (x1, z1), clipped at the near plane, faded by depth.
  function groundLine(x0, z0, x1, z1, zc, cx, color, alpha, width, dash) {
    var d0 = z0 - zc, d1 = z1 - zc;
    if (d0 < Z_NEAR && d1 < Z_NEAR) return;
    if (d0 < Z_NEAR) { var t = (Z_NEAR - d0) / (d1 - d0); x0 += (x1 - x0) * t; d0 = Z_NEAR; }
    if (d1 < Z_NEAR) { var u = (Z_NEAR - d1) / (d0 - d1); x1 += (x0 - x1) * u; d1 = Z_NEAR; }
    var segs = Math.abs(d1 - d0) > GAP ? Math.ceil(Math.abs(d1 - d0) / (GAP / 2)) : 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    ctx.setLineDash(dash || []);
    for (var s = 0; s < segs; s++) {
      var ta = s / segs, tb = (s + 1) / segs;
      var za = d0 + (d1 - d0) * ta, zb = d0 + (d1 - d0) * tb;
      var a = alpha * fogG((za + zb) / 2) * endFade((za + zb) / 2 + zc);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.beginPath();
      var p = project(x0 + (x1 - x0) * ta, -L.camH, za, cx);
      ctx.moveTo(p.x, p.y);
      p = project(x0 + (x1 - x0) * tb, -L.camH, zb, cx);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function draw(s, cx) {
    var W = L.W, H = L.H, zc = s * GAP - F, focus = Math.round(s), fc = cards[focus];
    var zEnd = (n - 1) * GAP + 1.5 * GAP, zFar = zc + F + 8 * GAP;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // The ground: a sparse field of dots on both sides of the road, fixed to the world,
    // so the space reads as deep and moves with the camera.
    ctx.fillStyle = C.faint;
    var gz0 = Math.ceil((zc + Z_NEAR) / GRID) * GRID;
    for (var gz = gz0; gz < Math.min(zFar, zEnd + 2 * GAP); gz += GRID) {
      var gd = gz - zc, ga = 0.55 * fogG(gd) * endFade(gz - GAP);
      if (ga < 0.03) continue;
      ctx.globalAlpha = ga;
      ctx.beginPath();
      for (var gx = HALF + GRID * 0.75; gx < 2600; gx += GRID) {
        for (var sd = -1; sd <= 1; sd += 2) {
          var gp = project(sd * gx, -L.camH, gd, cx), gr = 1.6 * gp.k;
          if (gp.x < -10 || gp.x > W + 10 || gr < 0.35) continue;
          ctx.rect(gp.x - gr, gp.y - gr * 0.5, gr * 2, gr);
        }
      }
      ctx.fill();
    }

    // Road edges and lane lines.
    groundLine(-HALF, NOW_Z - 2 * GAP, -HALF, zEnd, zc, cx, C.hairStrong, 1, 1);
    groundLine(HALF, NOW_Z - 2 * GAP, HALF, zEnd, zc, cx, C.hairStrong, 1, 1);
    for (var k = 1; k < 3; k++) {
      var lx = -HALF + ROAD_PAD + k * LANE_W;
      groundLine(lx, NOW_Z - 2 * GAP, lx, zEnd, zc, cx, C.hair, 1, 1, [2, 6]);
    }

    // Months: a ruler tick on each edge of the road, longer at each quarter; dropped where
    // the months crowd (the school years, and the distance).
    var lastTickY = 1e9;
    for (var mm = mNow; mm >= cards[n - 1].m0; mm--) {
      var zt = zOf(mm), dt = zt - zc;
      if (dt < Z_NEAR || dt > F + 8 * GAP) continue;
      var tp = project(-HALF, -L.camH, dt, cx);
      if (lastTickY - tp.y < 4) continue;
      lastTickY = tp.y;
      var len = mm % 3 === 0 ? 16 : 7;
      groundLine(-HALF - len, zt, -HALF, zt, zc, cx, C.faint, 0.8, 1);
      groundLine(HALF, zt, HALF + len, zt, zc, cx, C.faint, 0.8, 1);
    }

    // Years: a line across the road at each January and at "now"; each year is labelled
    // on the left edge just before its January line, so the label ahead names the year the
    // camera is travelling through (2026 at the start).
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    var yNow = Math.floor((mNow - 1) / 12), yFirst = Math.floor(cards[n - 1].m0 / 12), lastLabelY = 1e9;
    groundLine(-HALF - 70, NOW_Z, HALF + 26, NOW_Z, zc, cx, C.hairStrong, 0.9, 1);
    for (var y = yNow; y >= yFirst; y--) {
      var zl = zOf(y * 12), d = zl - zc;
      groundLine(-HALF - 70, zl, HALF + 26, zl, zc, cx, C.hairStrong, 0.9, 1);
      if (d < Z_NEAR + 80) continue;
      var a = fogG(d);
      if (a < 0.04) continue;
      var p = project(-HALF - 14, -L.camH, d, cx);
      var fs = clamp(34 * p.k, 8, 32), by = p.y + fs * 0.82 + 4 * p.k;
      if (fs < 8.5 || lastLabelY - by < Math.max(16, fs * 1.4)) continue;   // too far, or too close to the nearer label
      a *= clamp((L.stripTop - 48 - by) / 36, 0, 1);                       // whole or gone before the strip, never cut by it
      if (a < 0.04) continue;
      lastLabelY = by;
      ctx.globalAlpha = a;
      ctx.fillStyle = C.ink;
      ctx.font = "700 " + fs.toFixed(1) + "px " + C.display;
      ctx.fillText(String(y), p.x, by);
    }

    // The entries, as runs of dots on their lanes; the one in focus at full ink.
    cards.forEach(function (c) {
      var lit = c.i === focus, base = laneX(c.lane);
      var z1 = c.z1, z0 = zOf(c.m1);
      var zSoftA = c.softA ? Math.min(z1, zOf(c.m0 + c.softA)) : z1;
      var zSoftB = c.softB ? Math.max(z0, zOf(c.m1 - c.softB)) : z0;
      var alpha = lit ? 1 : 0.55, color = C.lane[c.lane], xs, step, r, shape;
      if (c.lane === "finance") {
        xs = [base + 21, base + 42, base + 63, base + 84]; step = 22; r = 4.6; shape = "round";
      } else if (c.lane === "tech") {
        var t0 = base + 8 + (c.slot ? 48 : 0);
        xs = [t0 + 10, t0 + 32]; step = 22; r = 4; shape = "square";
      } else {
        xs = [base + 18 + Math.min(3, c.slot) * 24]; step = 18; r = 3; shape = "round";
      }
      c.xs = xs;
      if (zSoftB > z0) dots(xs, z0, zSoftB, zc, cx, step, r, shape, color, alpha * 0.33);
      dots(xs, zSoftB, zSoftA, zc, cx, step, r, shape, color, alpha);
      if (zSoftA < z1) dots(xs, zSoftA, z1, zc, cx, step, r, shape, color, alpha * 0.33);
      if (c.touch) {
        var tb = laneX("tech");
        dots([tb + 29, tb + 79], z0, z1, zc, cx, 22, 3.2, "square", C.ink, lit ? 0.7 : 0.3, true);
      }
      if (c.open) {                                            // runs on past "now": three ticks
        for (var q = 1; q <= 3; q++) {
          groundLine(xs[0] - 5, NOW_Z - q * 30, xs[xs.length - 1] + 5, NOW_Z - q * 30, zc, cx, color, alpha * 0.8, 1);
        }
      }
    });

    // Stakes: from each card's foot down to the road, and a tie across to its lane.
    cards.forEach(function (c) {
      var w = c.w;
      if (!(w.op > 0.03)) return;
      var z = c.i * GAP - zc;
      if (z < Z_NEAR) return;
      var lit = c.i === focus, color = c.lane === "other" ? C.faint : C.lane[c.lane];
      var xg = c.side * CARD_X;
      var g = project(xg, -L.camH, z, cx), gx = g.x, gy = g.y, gk = g.k;   // P is shared: keep its values
      var foot = w.y + (c.headH + c.moreH * w.f) * w.k;
      ctx.globalAlpha = w.op * (lit ? 0.9 : 0.6);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      if (gy > foot + 2) {
        ctx.beginPath();
        ctx.moveTo(Math.round(gx) + (c.side < 0 ? -0.5 : 0.5), foot);
        ctx.lineTo(Math.round(gx) + (c.side < 0 ? -0.5 : 0.5), gy);
        ctx.stroke();
      }
      var xs = c.xs || [laneX(c.lane) + LANE_W / 2];
      var lx = c.side < 0 ? xs[0] : xs[xs.length - 1];
      groundLine(xg, c.i * GAP, lx, c.i * GAP, zc, cx, color, w.op * (lit ? 1 : 0.7), lit ? 1.5 : 1, lit ? null : [1, 3]);
      if (c.z1 < c.i * GAP) {                                // leader along the lane to a run that ends nearer "now"
        groundLine(lx, c.i * GAP, lx, c.z1, zc, cx, color, w.op * (lit ? 0.8 : 0.5), 1, [1, 3]);
      }
      ctx.globalAlpha = w.op;
      ctx.fillStyle = color;
      var fr = Math.max(1.5, 3.5 * gk);
      ctx.fillRect(gx - fr, gy - fr, fr * 2, fr * 2);
    });

    // Above the strip the road fades out.
    var fadeTop = L.stripTop - 40;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-out";
    var g2 = ctx.createLinearGradient(0, fadeTop, 0, L.stripTop);
    g2.addColorStop(0, "rgba(0,0,0,0)");
    g2.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, fadeTop, W, H - fadeTop);
    ctx.globalCompositeOperation = "source-over";
  }

  /* ---------- the cards ---------- */

  function place(s, cx, dt) {
    var zc = s * GAP - F, focus = Math.round(s), atRest = !drive.on && Math.abs(s - focus) < 0.002;
    for (var i = 0; i < n; i++) {
      var c = cards[i], z = c.i * GAP - zc, w = c.w;
      var hv = c.hv || 0, ht = hover === i && i !== focus ? 1 : 0;
      hv += (ht - hv) * (1 - Math.exp(-dt / 0.12));
      if (Math.abs(ht - hv) < 0.004) hv = ht;
      c.hv = hv;
      var zz = Math.max(z, Z_NEAR + 60);
      var p = project(c.side * CARD_X, -L.cardDrop, zz, cx);
      var k = p.k * (1 + 0.07 * hv), x = p.x, y = p.y;
      // Fog: far cards stay solid (they hide what is behind them) under a veil of the
      // page's colour; only the last stretch, and a card passing the camera, fades out.
      var fog = fogOf(z), op = z < F ? fog : clamp(fog * 3, 0, 1);
      var veil = z < F ? 0 : (1 - fog) * 0.82 * (1 - 0.6 * hv);
      var f = clamp(1 - Math.abs(s - i) * 2.4, 0, 1);
      f = smooth(f);
      var ang = c.side * ANG * clamp((z - F) / (2 * GAP), -0.5, 1);
      if (i === focus && atRest && !hv) { k = 1; ang = 0; x = Math.round(x); y = Math.round(y); }
      var tx = c.side < 0 ? x - c.cardW : x;
      var tf = "translate3d(" + tx.toFixed(2) + "px," + y.toFixed(2) + "px,0) scale(" + k.toFixed(4) + ")" +
        (Math.abs(ang) > 0.05 ? " perspective(900px) rotateY(" + ang.toFixed(2) + "deg)" : "");
      if (tf !== w.tf) { c.el.style.transform = tf; w.tf = tf; }
      var o = op.toFixed(3);
      if (o !== w.o) { c.el.style.opacity = o; w.o = o; }
      var vo = veil.toFixed(3);
      if (vo !== w.vo) { c.veil.style.opacity = vo; w.vo = vo; }
      var zi = String(Math.round(100000 - z / 4));
      if (zi !== w.zi) { c.el.style.zIndex = zi; w.zi = zi; }
      var fo = f.toFixed(3);
      if (fo !== w.fo) {
        c.more.style.opacity = fo;
        c.more.style.visibility = f > 0 ? "" : "hidden";
        for (var j = 0; j < c.fades.length; j++) c.fades[j].style.opacity = fo;
        w.fo = fo;
      }
      var gone = op < 0.12 || veil > 0.75;
      if (gone !== w.gone) { c.el.classList.toggle("is-gone", gone); w.gone = gone; }
      var isF = i === focus;
      if (isF !== w.isF) { c.el.classList.toggle("is-focus", isF); w.isF = isF; }
      // At rest the card in focus drops its layer hint, so the browser rasterizes it again at
      // scale 1 (some keep a will-change layer at the scale it was first drawn at).
      var rest = isF && atRest && !hv;
      if (rest !== w.rest) { c.el.classList.toggle("is-rest", rest); w.rest = rest; }
      w.x = x; w.y = y; w.k = k; w.op = op * (1 - veil); w.f = f;
    }
  }

  function hud(s) {
    var focus = Math.round(s);
    if (focus !== focusStop) {
      focusStop = focus;
      countEl.textContent = (focus < 9 ? "0" : "") + (focus + 1);
      var lane = cards[focus].lane;
      keyItems.forEach(function (k) { k.classList.toggle("is-on", k.getAttribute("data-lane") === lane); });
      cards.forEach(function (c) { if (c.bar) c.bar.classList.toggle("is-on", c.i === focus); });
    }
    var yr = String(Math.floor((Math.abs(s - focus) < 0.03 ? cards[focus].m0 : monthAt(s)) / 12));
    if (yearEl.textContent !== yr) yearEl.textContent = yr;
    var nM = mNow - mOrigin;
    var mx = clamp((monthAt(s) + 0.5 - mOrigin) / nM, 0, 1) * L.stripW;
    stripMark.style.transform = "translateX(" + mx.toFixed(1) + "px)";
  }

  // Once the camera rests on a stop, the live line names it (not on load).
  function speak(focus, resting) {
    if (!resting) { window.clearTimeout(liveTimer); liveTimer = 0; return; }
    if (focus === liveStop || liveTimer) return;
    liveTimer = window.setTimeout(function () {
      liveTimer = 0;
      if (mode !== "on" || Math.round(cam.s) !== focus) return;
      if (liveStop === -2) { liveStop = focus; return; }        // the first rest is the page loading
      liveStop = focus;
      liveEl.textContent = cards[focus].name + ". " + (focus + 1) + " / " + n + ".";
    }, LIVE_MS);
  }

  /* ---------- the loop ---------- */

  function scrolled() { return L.top - stage.getBoundingClientRect().top; }

  function frame() {
    rafId = 0;
    if (mode !== "on" || dead) return;
    var t = now(), dt = (t - frameT) / 1000;
    if (!(dt > 0) || dt > 0.1) dt = 1 / 60;
    frameT = t;
    if (drive.on) stepDrive(dt);
    var s = clamp(scrolled() / L.pitch, 0, n - 1);
    cam.s = s;
    par.x += (par.tx - par.x) * (1 - Math.exp(-dt / 0.35));
    par.y += (par.ty - par.y) * (1 - Math.exp(-dt / 0.35));
    if (Math.abs(par.tx - par.x) < 0.002) par.x = par.tx;
    if (Math.abs(par.ty - par.y) < 0.002) par.y = par.ty;
    var hvSum = 0;
    cards.forEach(function (c) { hvSum += c.hv || 0; });
    var busy = drive.on || par.x !== par.tx || par.y !== par.ty || (hover >= 0 && hvSum < 0.999) || (hover < 0 && hvSum > 0);
    var key = s.toFixed(4) + "|" + par.x.toFixed(3) + "|" + par.y.toFixed(3) + "|" + hvSum.toFixed(3) + "|" + L.W + "x" + L.H + "|" + (drive.on ? 1 : 0);
    if (visible && key !== drawn.key) {
      drawn.key = key;
      var cx = camX(s);
      place(s, cx, dt);
      draw(s, cx);
      hud(s);
      busy = true;
    }
    var resting = !drive.on && !moving && Math.abs(s - Math.round(s)) < 0.002;
    speak(Math.round(s), resting);
    if (busy) rafId = window.requestAnimationFrame(frame);
  }

  function kick() {
    if (mode === "on" && !rafId) rafId = window.requestAnimationFrame(frame);
  }

  /* ---------- the glide ---------- */

  function scrollYOf(s) {
    return Math.round(stage.getBoundingClientRect().top + (window.pageYOffset || 0) - L.top + s * L.pitch);
  }

  function writeScroll(y) {
    var yy = Math.round(y);
    if (Math.abs(yy - (window.pageYOffset || 0)) < 0.5) return;
    selfY = yy;
    try { window.scrollTo({ top: yy, behavior: "instant" }); } catch (e) { window.scrollTo(0, yy); }
  }

  function glideTo(s, off) {
    if (mode !== "on") return;
    jumpTo = clamp(s, 0, n - 1);
    if (!drive.on) {
      drive.y = window.pageYOffset || 0;
      drive.v = 0;
      drive.on = true;
    }
    drive.goal = scrollYOf(jumpTo) + (off || 0);
    kick();
  }

  function stepDrive(dt) {
    var e = drive.y - drive.goal, c = drive.v + OMEGA * e, ex = Math.exp(-OMEGA * dt);
    drive.y = drive.goal + (e + c * dt) * ex;
    drive.v = (drive.v - OMEGA * c * dt) * ex;
    if (Math.abs(drive.y - drive.goal) < 0.5 && Math.abs(drive.v) < 20) {
      drive.y = drive.goal;
      drive.v = 0;
      drive.on = false;
      jumpTo = -1;
    }
    writeScroll(drive.y);
  }

  function stopDrive() {
    drive.on = false;
    drive.v = 0;
    jumpTo = -1;
    kick();
  }

  // Be on stop s at once (a #hash, a change of layout).
  function jump(s) {
    if (mode !== "on") return;
    drive.on = false;
    jumpTo = -1;
    var y = scrollYOf(clamp(s, 0, n - 1));
    selfY = y;
    try { window.scrollTo({ top: y, behavior: "instant" }); } catch (e) { window.scrollTo(0, y); }
    lastY = window.pageYOffset || 0;
    drawn.key = "";
    kick();
  }

  function current() { return jumpTo >= 0 ? jumpTo : Math.round(cam.s); }
  function topY() { return scrollYOf(0); }
  function bottomY() { return scrollYOf(n - 1); }

  /* ---------- a scroll the script does not own ---------- */

  function nextStop() {
    return clamp(dir > 0 ? Math.floor(origin + NEAR) + 1 : Math.ceil(origin - NEAR) - 1, 0, n - 1);
  }

  function settle() {
    if (mode !== "on" || !dir) return;
    var t = scrolled();
    if (t < 0) return;
    var raw = t / L.pitch;
    if ((dir > 0 && raw > n - 1 + NEAR) || (dir < 0 && raw < -NEAR)) return;
    var s = dir > 0 ? Math.ceil(raw - NEAR) : Math.floor(raw + NEAR);
    var next = nextStop();
    if (dir > 0 && s > next && raw - next < OVER) s = next;
    if (dir < 0 && s < next && next - raw < OVER) s = next;
    s = clamp(s, 0, n - 1);
    if (Math.abs(s * L.pitch - t) < 2) return;
    glideTo(s);
  }

  function onScroll() {
    if (mode !== "on") return;
    var y = window.pageYOffset || 0, from = lastY;
    if (Math.abs(y - selfY) <= 2) { lastY = y; kick(); return; }
    selfY = NaN;
    if (drive.on) { drive.y = y; lastY = y; kick(); return; }
    if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y; }
    if (!moving) { origin = (scrolled() - (y - from)) / L.pitch; moving = true; }
    kick();
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(function () {
      moving = false;
      settle();
      kick();
    }, IDLE_MS);
  }

  /* ---------- wheel, trackpad, keys ---------- */

  function wheelPx(e, v) { return e.deltaMode === 1 ? v * LINE_PX : e.deltaMode === 2 ? v * L.H : v; }

  function macNotch(a) {
    var k = a * 4096 / 16385;
    return a >= 4 && Math.abs(k - Math.round(k)) < 1e-7;
  }

  function beginGesture(d, t, rearm) {
    var g = { dir: d, own: false, spent: false, locked: false, rearm: rearm, from: 0, sum: 0, n: 0, steps: 0, base: 0,
      t0: t, tLast: t, prev: 0, peak: 0, hist: [] };
    G = g;
    var y = window.pageYOffset || 0;
    g.from = y < topY() - 2 ? -1 : y > bottomY() + 2 ? 1 : 0;
    if (drive.on && jumpTo >= 0) g.from = 0;                  // gliding in after a catch: already ours
    if (g.from) return;
    var cur = current();
    if (!drive.on && ((d < 0 && cur === 0) || (d > 0 && cur === n - 1))) return;
    g.own = true;
    g.base = cur;
  }

  function commit(g, k) {
    g.steps = k;
    lastCommitT = g.tLast;
    lastCommitDir = g.dir;
    var cur = Math.round(cam.s);
    glideTo(clamp(g.base + g.dir * k, cur - MAX_LEAD, cur + MAX_LEAD));
  }

  function speedOf(g, t) {
    var sum = 0, oldest = t;
    for (var i = g.hist.length - 2; i >= 0; i -= 2) {
      if (t - g.hist[i] > 100) break;
      sum += g.hist[i + 1];
      oldest = g.hist[i];
    }
    return sum / Math.max(48, t - oldest + 16);
  }

  function onWheel(e) {
    if (mode !== "on" || e.ctrlKey || e.defaultPrevented) return;
    var dy = wheelPx(e, e.deltaY), dx = wheelPx(e, e.deltaX);
    if (!dy || Math.abs(dx) > Math.abs(dy)) return;
    var t = e.timeStamp || now(), d = dy > 0 ? 1 : -1, a = Math.abs(dy);
    var gap = G ? t - G.tLast : Infinity;
    var fresh = !G || gap > WHEEL_GAP || d !== G.dir;
    var notch = e.deltaMode !== 0 || macNotch(a) ||
      (a >= NOTCH_PX && (fresh || (gap > 40 && Math.abs(a - G.prev) < 0.5)));
    var rearm = !!(G && G.own && G.steps && !notch && d === G.dir && gap <= WHEEL_GAP &&
      a >= 10 && a > G.prev * 1.5 + 4 && G.prev < G.peak * 0.5);
    if (fresh || rearm) beginGesture(d, t, rearm);
    var g = G;
    g.n++;
    g.sum += a;
    g.tLast = t;
    g.peak = Math.max(g.peak, a);
    g.hist.push(t, a);
    window.clearTimeout(gestureTimer);
    gestureTimer = window.setTimeout(endGesture, WHEEL_GAP);

    if (!g.own) {
      var y = window.pageYOffset || 0, top = topY(), bottom = bottomY();
      if ((d > 0 && g.from < 0 && y + a >= top - 1 && y <= bottom) || (d < 0 && g.from > 0 && y - a <= bottom + 1 && y >= top)) {
        e.preventDefault();
        g.own = true;
        g.spent = true;
        glideTo(d > 0 ? 0 : n - 1);
      }
      g.prev = a;
      return;
    }

    e.preventDefault();
    g.prev = a;
    if (g.spent) return;
    if (notch) {
      if (t - lastCommitT >= NOTCH_LOCK || d !== lastCommitDir) {
        g.base = current();
        commit(g, 1);
      } else if (!g.steps) {
        g.locked = true;
      }
    } else if (!g.steps) {
      if (g.sum >= COMMIT_PX) {
        if (!g.rearm || t - lastCommitT >= REARM_MS) commit(g, 1);
      } else if (!g.rearm) {
        glideTo(g.base, d * Math.min(BAND_MAX, g.sum * BAND));
      }
    }
    if (g.steps && t - g.t0 < FLICK_MS) {
      var v = speedOf(g, t);
      var k = v >= FLICK3 && g.sum >= FLICK3_PX ? 3 : v >= FLICK2 && g.sum >= FLICK2_PX ? 2 : 1;
      if (k > g.steps) commit(g, k);
    }
  }

  function endGesture() {
    var g = G;
    G = null;
    if (!g || !g.own || g.spent || g.steps || g.locked || mode !== "on") return;
    if (g.n === 1 && g.sum >= 4 && !g.rearm) commit(g, 1);
    else glideTo(current());
  }

  function cardOf(el) {
    var c = el && el.closest ? el.closest(".x3-card") : null;
    return c ? cards[parseInt(c.getAttribute("data-stop"), 10)] : null;
  }

  function focusCard(c) {
    try { c.target.focus({ preventScroll: true }); } catch (e) { c.target.focus(); }
  }

  function onKey(e) {
    if (mode !== "on" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;

    // Home / End are the page's own; a glide in progress must not pull the page back.
    if (k === "Home" || k === "End") { if (drive.on) stopDrive(); return; }

    // Tab: card to card, moving the camera; past either end, the page's own Tab.
    if (k === "Tab") {
      var c = cardOf(document.activeElement);
      if (!c || document.activeElement !== c.target) return;
      var to = c.i + (e.shiftKey ? -1 : 1);
      if (to < 0 || to >= n) return;
      e.preventDefault();
      focusCard(cards[to]);
      glideTo(to);
      return;
    }

    var d = 0, line = k === "ArrowDown" || k === "ArrowUp" || k === "ArrowLeft" || k === "ArrowRight";
    if (k === "PageDown" || k === "ArrowDown" || k === "ArrowRight" || (k === " " && !e.shiftKey)) d = 1;
    else if (k === "PageUp" || k === "ArrowUp" || k === "ArrowLeft" || (k === " " && e.shiftKey)) d = -1;
    if (!d || (e.shiftKey && k !== " ")) return;
    var tg = e.target && e.target.closest ? e.target : null;
    if (tg && tg.closest(k === " " ? "input, textarea, select, button, summary, [contenteditable], [role='button']" :
      "input, textarea, select, [contenteditable]")) return;
    var y = window.pageYOffset || 0, top = topY(), bottom = bottomY();
    if (y < top - 2 || y > bottom + 2) {
      var reach = line ? 40 : (window.innerHeight || 600) * 0.875;
      if ((d > 0 && y < top && y + reach >= top - 1) || (d < 0 && y > bottom && y - reach <= bottom + 1)) {
        e.preventDefault();
        glideTo(d > 0 ? 0 : n - 1);
      }
      return;
    }
    var cur = current();
    if ((d < 0 && cur === 0) || (d > 0 && cur === n - 1)) return;
    e.preventDefault();
    if (e.repeat && now() - lastCommitT < 220) return;
    lastCommitT = now();
    lastCommitDir = d;
    var to2 = clamp(cur + d, Math.round(cam.s) - MAX_LEAD, Math.round(cam.s) + MAX_LEAD);
    glideTo(to2);
    // Keyboard focus follows the camera when it was on a card.
    var fc = cardOf(document.activeElement);
    if (fc && fc.i !== to2) focusCard(cards[to2]);
  }

  function onTouch() {
    G = null;
    if (drive.on) stopDrive();
  }

  function listenWheel(on) {
    if (on === wheelOn) return;
    wheelOn = on;
    if (on) window.addEventListener("wheel", onWheel, { passive: false });
    else window.removeEventListener("wheel", onWheel, { passive: false });
  }

  /* ---------- pointer: parallax, hover, clicks ---------- */

  function bindStage() {
    pin.addEventListener("pointermove", function (e) {
      if (mode !== "on" || e.pointerType === "touch") return;
      var r = pin.getBoundingClientRect();
      par.tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
      par.ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
      var c = cardOf(e.target);
      var h = c && !c.el.classList.contains("is-gone") ? c.i : -1;
      if (h !== hover) {
        if (hover >= 0) cards[hover].el.classList.remove("is-hover");
        hover = h;
        if (h >= 0) cards[h].el.classList.add("is-hover");
      }
      kick();
    });
    pin.addEventListener("pointerleave", function () {
      par.tx = 0;
      par.ty = 0;
      if (hover >= 0) cards[hover].el.classList.remove("is-hover");
      hover = -1;
      kick();
    });
    world.addEventListener("click", function (e) {
      if (mode !== "on" || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var c = cardOf(e.target);
      if (!c || c.i === Math.round(cam.s)) return;
      e.preventDefault();
      glideTo(c.i);
    });
    world.addEventListener("focusin", function (e) {
      var c = cardOf(e.target);
      if (mode !== "on" || !c) return;
      var y = window.pageYOffset || 0;
      if (c.i !== current() || y < topY() - 2 || y > bottomY() + 2) glideTo(c.i);
    });
    strip.addEventListener("click", function (e) {
      if (mode !== "on") return;
      var r = strip.getBoundingClientRect();
      var m = mOrigin + clamp((e.clientX - r.left) / r.width, 0, 1) * (mNow - mOrigin);
      var best = 0, bd = Infinity;
      cards.forEach(function (c) {
        var d = m >= c.m0 && m < c.m1 ? Math.min(m - c.m0, 6) * 0.1 : Math.min(Math.abs(m - c.m0), Math.abs(m - c.m1)) + 1;
        if (d < bd) { bd = d; best = c.i; }
      });
      glideTo(best);
    });
  }

  /* ---------- turning on and off ---------- */

  function wanted() { return capable && !listChosen(); }

  function hashStop() {
    var h = decodeURIComponent((window.location.hash || "").slice(1));
    if (!h) return -1;
    if (h === "roles") return 0;
    for (var i = 0; i < n; i++) if (cards[i].ref === h) return i;
    if (h === "education") for (var j = 0; j < n; j++) if (cards[j].kind === "education") return j;
    return -1;
  }

  function setOn(on) {
    if (on && !stage) build();
    if (on) {
      docEl.classList.add("x3-on");
      readColors();
      if (!measure()) { setOff(); return false; }
      mode = "on";
      docEl.classList.remove("x3-pre");
      setIndex(true);
      listenWheel(true);
      lastY = window.pageYOffset || 0;
      liveStop = -2;
      drawn.key = "";
      var hs = hashStop();
      if (hs >= 0) jump(hs);
      kick();
      return true;
    }
    setOff();
    return false;
  }

  function setOff() {
    var wasOn = mode === "on", at = Math.round(cam.s);
    var inside = wasOn && stage && scrolled() >= 0 && scrolled() <= (n - 1) * L.pitch + 1;
    mode = "off";
    listenWheel(false);
    drive.on = false;
    docEl.classList.remove("x3-on", "x3-pre");
    setIndex(false);
    if (inside) {
      // Put the reader on the same entry in the list.
      var el = document.getElementById(cards[at].ref) || document.getElementById("roles");
      if (el) {
        try { el.scrollIntoView({ block: "center", behavior: "instant" }); } catch (e) { el.scrollIntoView(); }
      }
    }
  }

  function setIndex(on) {
    var idx = document.querySelectorAll("[data-x3-index]");
    for (var i = 0; i < idx.length; i++) {
      var el = idx[i];
      if (on && !el.hasAttribute("data-x3-was")) { el.setAttribute("data-x3-was", el.textContent); el.textContent = el.getAttribute("data-x3-index"); }
      if (!on && el.hasAttribute("data-x3-was")) { el.textContent = el.getAttribute("data-x3-was"); el.removeAttribute("data-x3-was"); }
    }
  }

  function syncToggle() {
    if (!toggle) return;
    toggle.hidden = !capable;
    toggle.setAttribute("aria-pressed", capable && listChosen() ? "true" : "false");
  }

  function sync() {
    capable = mqDesk.matches && !reduced() && !mqForced.matches;
    syncToggle();
    var want = wanted();
    if (want && mode !== "on") setOn(true);
    else if (!want && mode === "on") setOff();
    else if (!want) docEl.classList.remove("x3-pre");
    else if (mode === "on" && !measure()) setOff();
    if (toggle && capable && mode !== "on" && !listChosen()) toggle.hidden = true;   // a card did not fit
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      var list = !listChosen();
      try { window.sessionStorage.setItem(STORE, list ? "list" : "3d"); } catch (e) { /* private mode: this page only */ }
      sync();
    });
  }

  function watch(mq) {
    if (mq.addEventListener) mq.addEventListener("change", sync);
    else if (mq.addListener) mq.addListener(sync);
  }
  watch(mqDesk); watch(mqReduce); watch(mqForced);
  function recolor() { if (mode === "on") { readColors(); kick(); } }
  if (mqDark.addEventListener) mqDark.addEventListener("change", recolor);
  if ("MutationObserver" in window) {
    new MutationObserver(function () { sync(); recolor(); })
      .observe(docEl, { attributes: true, attributeFilter: ["data-theme", "data-mode", "data-reduce-motion"] });
  }

  var resizeRaf = 0;
  window.addEventListener("resize", function () {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(function () {
      resizeRaf = 0;
      if (mode !== "on") { sync(); return; }
      var at = Math.round(cam.s), inside = scrolled() >= 0 && scrolled() <= (n - 1) * L.pitch;
      sync();
      if (mode === "on" && inside) jump(at);
      kick();
    });
  }, { passive: true });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("keydown", onKey);
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.target === docEl) onTouch(); }, { passive: true });
  window.addEventListener("hashchange", function () {
    var hs = mode === "on" ? hashStop() : -1;
    if (hs >= 0) jump(hs);
  });
  window.addEventListener("beforeprint", function () { if (mode === "on") setOff(); });
  window.addEventListener("afterprint", sync);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) kick(); });
  if (document.fonts && document.fonts.ready) {
    // sync() measures again and gives the page back to the list if a card no longer fits.
    document.fonts.ready.then(function () { if (mode === "on") { sync(); drawn.key = ""; kick(); } });
  }

  sync();

  window.XP3D = {
    on: function () { return mode === "on"; },
    state: function () { return { mode: mode, s: cam.s, stop: Math.round(cam.s), n: n, pitch: L.pitch, gliding: drive.on, top: topY && stage ? topY() : 0 }; },
    jump: jump
  };
})();
