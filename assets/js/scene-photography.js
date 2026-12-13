/* Photography head: the camera beside the page title (photography.html).

   A large camera made of dots (assets/js/figure.js) stands in the empty space to the right
   of the page head. On narrow screens a compact one sits in the flow under the lead. It
   gathers from scattered dots on load, leans toward the pointer, and can be pushed, dragged
   and thrown. As the reader scrolls from the head into the gallery it turns its lens toward
   them, the shutter blinks, and it comes apart and fades. It scrolls away with the head: it
   leaves, it does not follow. Scrolling back up gathers it again.

   The scroll turns it; the coming apart then plays on its own, so wherever the page stops
   there is either a whole camera or none, never a half-faded cloud. It is gone before its
   top gets up to the sticky nav: if the page outruns the figure (one notch of a wheel is
   enough), the whole of it fades on the way there, and it is never seen half under the
   bar. While the photo viewer covers the page the engine is stopped.

   The page works without it. No script: no canvas (styles/figure.css keeps it hidden).
   Under prefers-reduced-motion or html[data-reduce-motion]: the engine draws one still
   frame, and nothing here follows the scroll.

   Layout is CSS (styles/scene-photography.css). This file reads sizes and drives the figure
   from scroll progress: setYaw, setView and burst on the engine, opacity on the stage.

   window.PhotoScene = { figure, layout(), destroy() } for the lab and for checks. */

(function () {
  "use strict";

  var stage = document.querySelector("[data-photo-scene]");
  var canvas = stage && stage.querySelector("canvas");
  if (!stage || !canvas) return;

  var docEl = document.documentElement;
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqWide = window.matchMedia("(min-width: 761px)");        // the band beside the head, as in the CSS

  // ---- the camera at rest ----
  // Its drawn size in the engine's units, idle sway included (measured from real frames):
  // about 2 wide and 1.65 tall, its middle a little left of and below the canvas middle.
  var WIDE = 1.98, TALL = 1.65, OFF_X = 0.11, OFF_Y = 0.11;
  var SIDE_ROOM = 1.16;        // width kept free around it, as a factor of its own width
  var EDGE = 18;               // px kept free above and below it
  var COMPACT_POINTS = 1500;   // the compact camera is about 210px wide: it reads with far fewer points
  var ARRIVE = 0.55;           // it starts this small, so the scattered dots fit the stage, and grows as they gather

  // ---- the way out, as fractions of the scroll that takes it away ----
  var SHUTTER = 0.4;           // by here the lens faces the reader, and the shutter blinks
  var FACE = -0.85;            // radians: the turn that brings the lens round to the reader
  var PAST = -0.45;            // radians: it keeps turning this much more while it leaves
  var PART_FROM = 0.45, PART_TO = 0.95, PART = 0.7;    // it comes apart (burst 0 to PART), and from PART_FROM on
                               // it no longer waits for the scroll: the rest of the way out plays by itself
  var FADE_FROM = 0.55;        // it fades from here to 1
  var SHRINK = 0.28;           // it gets this much smaller, toward its base: its top sinks away from the nav
  var LATE = 0.6;              // of that sinking, how much the scroll may use up: the rest is the room left under the nav
  var ROOM = 32;               // px: closer to the nav than this, the whole figure fades
  var MIN_LEAVE = 120;         // px: the scroll that takes it away is never shorter than this
  var OUT = 0.7, BACK = 0.6;   // seconds: the whole way out, and back, never plays faster than this

  function points() { return mqWide.matches ? "auto" : COMPACT_POINTS; }

  var fig = window.Figure ? window.Figure.mount(canvas, { form: "camera", points: points(), look: true }) : null;
  if (!fig) {                  // no engine or no 2D canvas: no empty box
    stage.classList.add("is-off");
    return;
  }

  var rest = { scale: 1, x: 0, y: 0 };    // setView for the camera at the top of the page
  var sink = 0;                // how far it may sink inside the canvas while it shrinks
  var leave = 240;             // px of scroll from the top of the page until it is gone
  var stageTop = 0, stageTall = 0, navTall = 0;    // px: the stage on the page, and the sticky nav
  var camTop = 0, camTall = 0; // px: the top of the camera at rest, on the page, and its height
  var shown = -1;              // how far gone the figure shows, 0 to 1: it follows the scroll (-1: nothing shown yet)
  var shownAt = 0;             // when it last moved
  var gone = false, covered = false, armed = true, queued = false, dead = false;
  // Until the engine's first running frame. (Without IntersectionObserver it runs from the mount.)
  var arriving = typeof window.CustomEvent === "function" && !fig.isRunning();
  var shownOpacity = 1;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function reduced() {
    return mqReduce.matches || docEl.hasAttribute("data-reduce-motion");
  }

  function setOpacity(v) {
    v = Math.round(v * 100) / 100;
    if (v === shownOpacity) return;
    shownOpacity = v;
    stage.style.opacity = v === 1 ? "" : String(v);
  }

  // The engine runs only while there is a camera to see.
  function run() {
    if (gone || covered) fig.stop();
    else fig.start();
  }

  function setGone(now) {
    if (now === gone) return;
    gone = now;
    stage.classList.toggle("is-gone", gone);      // out of sight: not in the way of the pointer either
    run();
  }

  // Sizes: how large the camera sits in its canvas, and how much scroll takes it away.
  function layout() {
    if (dead) return;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 2 || h < 2) return;
    // setView's scale multiplies the engine's own fit (figure.js, measure()), which is made
    // for a square stage. Here the canvas is a wide band, so the scale is worked out from it.
    var fitUnit = Math.max(8, Math.min((w - Math.min(24, w * 0.08)) * 0.39, (h - 16) * 0.37));
    var unit = Math.max(8, Math.min(w / (WIDE * SIDE_ROOM), (h - 2 * EDGE) / TALL));
    var scale = unit / fitUnit, x = OFF_X * unit / w, y = -OFF_Y * unit / h;
    var moved = Math.abs(scale - rest.scale) + Math.abs(x - rest.x) + Math.abs(y - rest.y) > 0.001;
    rest.scale = scale;
    rest.x = x;
    rest.y = y;
    sink = 0.5 * SHRINK * TALL * unit / h;

    // Gone a little before its top, which sinks as it shrinks, has scrolled up to the sticky nav.
    var box = stage.getBoundingClientRect();
    var nav = document.querySelector(".site-nav");
    stageTop = box.top + (window.pageYOffset || 0);
    stageTall = box.height;
    navTall = nav ? nav.offsetHeight : 0;
    camTall = TALL * unit;
    camTop = stageTop + (stageTall - camTall) / 2;
    leave = Math.max(MIN_LEAVE, camTop - navTall + LATE * SHRINK * camTall);
    apply(moved);
  }

  // The shutter: one short blackout of the whole figure and a small kick through its dots.
  function shutter() {
    if (canvas.animate) {
      canvas.animate([{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 190, easing: "ease-out" });
    }
    fig.puff(0.3);
  }

  // Scroll progress to the figure. jump: the stage changed size, so the view is set at
  // once, not eased, and the shutter does not fire.
  function apply(jump) {
    if (dead) return;
    jump = jump === true;

    if (reduced()) {                              // a still camera at rest, whatever the scroll
      shown = -1;
      setGone(false);
      setOpacity(1);
      fig.burst(0);
      fig.setYaw(0);
      fig.setView(rest, { instant: true });
      armed = false;
      return;
    }

    if (covered) return;                          // the photo viewer is open: onViewer() catches up

    // The scroll says how far gone it should be (all the way, once it starts to part); what
    // shows follows no faster than OUT and BACK. Where nothing can be seen (first frame,
    // stage off screen or under the nav) it is simply there.
    var y = window.pageYOffset || 0, now = window.performance.now();
    var goal = clamp(y / leave, 0, 1), before = shown;
    if (goal >= PART_FROM) goal = 1;              // coming apart is not held half way
    var unseen = stageTop + stageTall - y <= navTall || stageTop - y >= (window.innerHeight || 0);
    var cut = jump || shown < 0 || unseen;
    var dt = clamp((now - shownAt) / 1000, 0, 0.05);
    if (cut) shown = goal;
    else if (goal > shown) shown = Math.min(goal, shown + dt / OUT);
    else if (goal < shown) shown = Math.max(goal, shown - dt / BACK);
    shownAt = now;
    if (shown !== goal) onScroll();               // not there yet: another frame

    var p = shown;
    setGone(p >= 1);
    if (gone) {
      setOpacity(0);
      armed = false;
      return;
    }

    var small = smooth(0.2, 1, p);
    fig.setYaw(FACE * smooth(0, SHUTTER, p) + PAST * smooth(SHUTTER, 1, p));
    fig.burst(PART * smooth(PART_FROM, PART_TO, p));
    fig.setView({
      scale: rest.scale * (1 - SHRINK * small) * (arriving ? ARRIVE : 1),
      x: rest.x,
      y: rest.y + sink * small
    }, { instant: jump });
    // It fades as it parts, and in any case over the last ROOM px between its top and the nav.
    // On the way out it only ever fades: sinking clear of the nav does not bring it back.
    var room = camTop + SHRINK * small * camTall - y - navTall;
    var opacity = Math.min(1 - smooth(FADE_FROM, 1, p), smooth(0, ROOM, room));
    setOpacity(p > before ? Math.min(opacity, shownOpacity) : opacity);

    if (p < SHUTTER - 0.2) armed = true;
    else if (p >= SHUTTER && armed) {
      armed = false;
      if (!cut) shutter();
    }
  }

  function frame() {
    queued = false;
    apply();
  }

  // The engine's first running frame scatters the dots: from then on the camera grows to
  // its size while they gather.
  function onRun(e) {
    if (!arriving || !e.detail || !e.detail.running) return;
    arriving = false;
    apply();
  }

  function onScroll() {
    if (queued || dead) return;
    queued = true;
    window.requestAnimationFrame(frame);
  }

  function onWide() {
    fig.setPoints(points());
    layout();
  }

  // The photo viewer (a modal dialog) covers the whole page: nothing animates behind it.
  var viewer = document.getElementById("photo-viewer");
  function onViewer() {
    var now = !!(viewer && viewer.open);
    if (now === covered) return;
    covered = now;
    run();
    if (!covered) apply(true);
  }

  // ---- listeners, all undone by destroy() ----
  var undo = [];
  function on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    undo.push(function () { target.removeEventListener(type, fn, options); });
  }
  function onMedia(mq, fn) {
    if (mq.addEventListener) on(mq, "change", fn);
    else if (mq.addListener) {
      mq.addListener(fn);
      undo.push(function () { mq.removeListener(fn); });
    }
  }

  on(canvas, "figure:run", onRun);
  on(window, "scroll", onScroll, { passive: true });
  on(window, "resize", layout, { passive: true });
  on(window, "load", layout);                     // web fonts and images have moved the head
  onMedia(mqReduce, layout);
  onMedia(mqWide, onWide);
  if ("ResizeObserver" in window) {
    var sizes = new ResizeObserver(layout);
    sizes.observe(stage);
    undo.push(function () { sizes.disconnect(); });
  }
  if ("MutationObserver" in window) {             // the lab's reduce-motion checkbox
    var attrs = new MutationObserver(layout);
    attrs.observe(docEl, { attributes: true, attributeFilter: ["data-reduce-motion"] });
    undo.push(function () { attrs.disconnect(); });
    if (viewer) {
      var opens = new MutationObserver(onViewer);
      opens.observe(viewer, { attributes: true, attributeFilter: ["open"] });
      undo.push(function () { opens.disconnect(); });
    }
  }

  function destroy() {
    if (dead) return;
    dead = true;
    undo.forEach(function (off) { off(); });
    undo = [];
    fig.destroy();
    stage.classList.remove("is-gone");
    stage.style.opacity = "";
    if (window.PhotoScene === api) window.PhotoScene = null;
  }

  var api = { figure: fig, layout: layout, destroy: destroy };
  window.PhotoScene = api;

  layout();
})();
