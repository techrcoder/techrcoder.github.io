/* Journal scene: one figure beside the ledger (journal.html, styles/scene-journal.css).
   The figure itself is assets/js/figure.js (window.Figure); this file only tells it where
   to stand and which form to take. See DESIGN.md, "3D scenes".

   The layout is CSS. This script works in one of two ways, by the same condition the
   stylesheet uses:

   PINNED (1080px and wider, motion allowed). The canvas is a tall stage pinned beside the
   list. Scroll drives three things:
     1. arrival: at the top of the page the figure is small, in the corner beside the title.
        As soon as the reader scrolls it glides to the middle of the stage and grows, in one
        eased move of the engine's own (not tied to the scroll position, so it never rests
        half way).
     2. focus: the entry nearest the center of the viewport gets .is-focus (the others step
        back in CSS), the figure takes that entry's data-form, and the lines under the
        figure name it. An entry reached with the keyboard takes the focus instead.
     3. exit: after the last entry the figure comes apart and fades, before the footer.
   The page scrolls freely: nothing snaps.

   COMPACT (narrower, or reduced motion). A small figure in the page head. It takes the
   form of the entry in focus when motion is allowed, and nothing else moves. Under reduced
   motion it is a still frame of the notebook.

   window.JournalScene: { figure, refresh(), destroy() }. */
(function () {
  "use strict";

  var WIDE_QUERY = "(min-width: 1080px)";                 // with motion allowed: the pinned layout (scene-journal.css)
  var REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
  var IDLE_FORM = "notes";      // at the top of the page, and for an entry with no form of its own
  var SMALL = 140;              // px: the figure in the corner of the page head
  var FULL = 0.84;              // the pinned figure, as a share of the engine's fit: room for a
                                // wide form (the notebook's pen) and for the puff at a change of form
  var CAPTION_ROOM = 92;        // px kept free under the pinned figure for the lines that name the entry
  var CAPTION_GAP = 14;         // px between the lowest dot of any form and those lines
  var REACH = 1.5;              // how far below its middle the tallest form draws (the Eiffel Tower's
                                // ground), in units of the engine's fit: the caption starts under it
  var TOP = 24;                 // px of scroll that still count as the top of the page
  var FIRST_HOLD = 0.18;        // share of the window's height the first entry keeps the focus for,
                                // on a window so tall that the second is near the center from the start
  var COMPACT_POINTS = 1800;    // the compact figure: enough dots for thin lines (the pen) on a phone too
  var HOLD_MS = 180;            // an entry holds the focus this long before the figure rearranges
  var TURN = 0.9;               // radians the figure swings at a change of entry (it eases back)
  var LABEL_TAIL = ", a 3D figure of dots";   // same words as the aria-label in journal.html

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function ease(v) {
    var t = clamp(v, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function onMedia(mq, fn) {
    if (mq.addEventListener) { mq.addEventListener("change", fn); return function () { mq.removeEventListener("change", fn); }; }
    if (mq.addListener) { mq.addListener(fn); return function () { mq.removeListener(fn); }; }
    return function () {};
  }

  function mountScene(root) {
    var docEl = document.documentElement;
    var Figure = window.Figure;
    var canvas = root.querySelector(".jscene-canvas");
    var stage = root.querySelector(".jscene-stage");
    var pin = root.querySelector(".jscene-pin");
    var line = root.querySelector(".jscene-now");
    var title = root.querySelector("h1");
    var list = root.querySelector(".feed-articles");
    var nav = document.querySelector(".site-nav");
    var entries = Array.prototype.slice.call(root.querySelectorAll(".feed-article"));
    if (!Figure || !canvas || !canvas.getContext || !stage || !pin || !entries.length) return null;

    var mqWide = window.matchMedia(WIDE_QUERY);
    var mqReduce = window.matchMedia(REDUCE_QUERY);

    var wide = false;            // the pinned layout is on
    var reduced = false;
    var stops = [];              // for each entry, the scroll position at which it is in the center
    var edges = [];              // the scroll positions at which the focus passes to the next entry
    var exitFrom = 0, exitTo = 1, hasExit = false;
    var corner = { scale: 0.3, x: 0.3, y: -0.3 };   // the figure's view at the top of the page
    var focus = -1;              // entry in focus, -1 for none
    var gone = false;            // fully apart after the last entry: the engine rests
    var fresh = true;            // the next update places the figure at once, without easing
    var navH = -1, lastY = 0, holdTimer = 0, frame = 0, dead = false;

    // Each form's name, for the canvas label (rendered from _data/forms.yml by journal.html).
    var names = {};
    names[IDLE_FORM] = canvas.getAttribute("data-form-label") || "";
    entries.forEach(function (el) {
      names[el.getAttribute("data-form")] = el.getAttribute("data-form-label") || "";
    });

    var fig = Figure.mount(canvas, {
      form: IDLE_FORM,
      look: true,                 // leans toward the pointer while the reader is in the list
      padTop: 8,
      padBottom: function () { return wide ? CAPTION_ROOM : 8; },
      onForm: function (slug) {
        if (names[slug]) canvas.setAttribute("aria-label", names[slug] + LABEL_TAIL);
      }
    });
    if (!fig) return null;

    /* ---------- measuring ---------- */

    // Everything that depends on the layout: which mode, where each entry stops, where the
    // exit runs, where the figure's corner is. Runs on load, resize and when the list changes height.
    function measure() {
      var y = window.pageYOffset || 0;
      var vh = window.innerHeight || docEl.clientHeight || 1;
      var n;

      reduced = mqReduce.matches || docEl.hasAttribute("data-reduce-motion");
      wide = mqWide.matches && !reduced;

      // The stylesheet pins the stage under the nav and pads scroll snapping by its height.
      var h = nav ? nav.offsetHeight : 0;
      if (h !== navH) {
        navH = h;
        docEl.style.setProperty("--jscene-nav", navH + "px");
      }

      // An entry is in focus when its middle is at the middle of the space under the nav.
      var center = navH + (vh - navH) / 2;
      var max = Math.max(0, docEl.scrollHeight - vh);
      stops = entries.map(function (el) {
        var box = el.getBoundingClientRect();
        return clamp(box.top + y + box.height / 2 - center, 0, max);
      });
      // The first and last entries may never reach the center (the page ends first). Keep
      // the stops apart so each entry still has a stretch of scroll of its own.
      var apart = Math.min(80, max / (stops.length + 1));
      for (n = 1; n < stops.length; n++) stops[n] = Math.max(stops[n], stops[n - 1] + apart);
      stops[stops.length - 1] = Math.min(stops[stops.length - 1], max);
      for (n = stops.length - 2; n >= 0; n--) stops[n] = Math.min(stops[n], stops[n + 1] - apart);

      // The focus passes on half way between two stops. On a tall window the second entry is
      // near the center before any scroll: the first still gets a fair stretch, at most as
      // long as the second's.
      edges = [];
      for (n = 0; n < stops.length - 1; n++) edges[n] = (stops[n] + stops[n + 1]) / 2;
      if (edges.length > 1) edges[0] = Math.max(edges[0], Math.min(TOP + vh * FIRST_HOLD, (TOP + edges[1]) / 2));

      // The exit starts just after the last entry has had the center and is over well
      // before the page ends, so the bottom of the page is always clean. A page with hardly
      // any scroll left after the last entry has no exit: the pinned stage simply leaves
      // with the list.
      var last = stops[stops.length - 1], room = max - last;
      hasExit = room >= vh * 0.12;
      exitFrom = last + Math.min(vh * 0.06, room * 0.2);
      exitTo = exitFrom + Math.min(vh * 0.2, (max - exitFrom) * 0.7);

      if (wide) placeCorner();
      else if (line) { line.style.top = ""; line.style.bottom = ""; }
    }

    // Where the small figure stands inside the tall canvas: beside the title, at the right
    // edge. The fit below is the engine's own (figure.js, measure), which it does not expose.
    function placeCorner() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      var availW = Math.max(20, w - Math.min(24, w * 0.08));
      var availH = Math.max(20, h - 8 - CAPTION_ROOM);
      var unit = Math.max(8, Math.min(availW * 0.39, availH * 0.37));
      var middle = 8 + availH / 2;                       // the figure's center at rest, in canvas px
      var half = SMALL / 2 + 14;                         // to the figure's edge, with a margin
      var titleY = half;
      if (title) {
        var t = title.getBoundingClientRect(), s = stage.getBoundingClientRect();
        titleY = clamp(t.top + t.height / 2 - s.top, half, Math.max(half, middle));
      }
      corner.scale = clamp(SMALL / (unit * 2.6), 0.15, 1);
      corner.x = (w - half - w / 2) / w;
      corner.y = (titleY - middle) / h;
      if (line) {
        // One place for every entry, clear of the tallest form: the caption never moves.
        line.style.top = Math.round(middle + unit * FULL * REACH + CAPTION_GAP) + "px";
        line.style.bottom = "auto";
      }
    }

    /* ---------- focus ---------- */

    function setFocus(index, direction) {
      if (index === focus) return;
      if (entries[focus]) entries[focus].classList.remove("is-focus");
      focus = index;
      if (wide && entries[focus]) entries[focus].classList.add("is-focus");
      root.classList.toggle("is-focusing", wide && focus >= 0);
      if (line) line.classList.remove("is-on");          // fades out, comes back with the new entry
      // Scrolling fast past several entries should not send the figure through every form.
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(function () { show(index, direction); }, HOLD_MS);
    }

    // The figure and the line under it follow the entry that held the focus.
    function show(index, direction) {
      if (dead || index !== focus) return;
      var el = entries[index];
      var slug = el ? el.getAttribute("data-form") : IDLE_FORM;
      if (!Figure.has(slug)) slug = IDLE_FORM;
      // Past the last entry the figure is coming apart: it keeps the form it had.
      if (el || reduced || atTop()) fig.setForm(slug, { turn: direction * TURN });
      if (!line) return;
      line.textContent = "";
      if (!el || !wide) return;
      // A reader who has just tabbed to this entry has heard its date and title already:
      // the line still shows, but is not announced a second time.
      var active = document.activeElement;
      line.setAttribute("aria-live", active && (active === el || el.contains(active)) ? "off" : "polite");
      var date = el.querySelector(".feed-date"), head = el.querySelector("h3");
      if (date) line.appendChild(part("jscene-now-date", date.textContent));
      line.appendChild(document.createTextNode(" "));    // read as two phrases, not one word
      if (head) line.appendChild(part("jscene-now-title", head.textContent));
      line.classList.add("is-on");
    }

    function atTop() { return (window.pageYOffset || 0) <= TOP; }

    function part(className, text) {
      var span = document.createElement("span");
      span.className = className;
      span.textContent = text;
      return span;
    }

    /* ---------- scroll ---------- */

    function update() {
      frame = 0;
      if (dead) return;
      var y = window.pageYOffset || 0;
      var top = atTop();
      var q = wide && hasExit ? clamp((y - exitFrom) / (exitTo - exitFrom), 0, 1) : 0;   // 0 whole, 1 fully apart
      var near = 0;
      while (near < edges.length && y >= edges[near]) near++;
      // An entry the reader has reached with the keyboard is the one in focus.
      var tabbed = keyboardEntry();
      if (tabbed >= 0) near = tabbed;
      // No entry is in focus at the top of the page, after the exit, or under reduced motion.
      var home = top && tabbed < 0;                                      // the figure is in its corner
      setFocus(!home && q < 1 && !reduced ? near : -1, y >= lastY ? 1 : -1);
      lastY = y;

      if (wide) {
        // The cloud loosens first and fades after, so it is never a faint ghost for long.
        var fade = ease((q - 0.3) / 0.7);
        fig.setView({
          scale: (home ? corner.scale : FULL) * (1 - 0.18 * ease(q)),
          x: home ? corner.x : 0,
          y: home ? corner.y : 0
        }, { instant: fresh });                                          // the engine eases between the two
        fig.burst(q);
        pin.style.opacity = fade > 0 ? String(Math.round((1 - fade) * 1000) / 1000) : "";
        root.classList.toggle("is-leaving", q > 0.1);                    // the caption goes first
        rest(q >= 1);
      }
      fresh = false;
    }

    // Index of the entry that holds the keyboard focus, or -1.
    function keyboardEntry() {
      var active = document.activeElement;
      if (!active || active === document.body || !list || !list.contains(active)) return -1;
      try { if (!active.matches(":focus-visible")) return -1; } catch (err) { return -1; }
      for (var n = 0; n < entries.length; n++) {
        if (entries[n] === active || entries[n].contains(active)) return n;
      }
      return -1;
    }

    // Fully apart and invisible: stop drawing, and let the pointer through.
    function rest(now) {
      if (now === gone) return;
      gone = now;
      fig.setInteractive(!gone);
      if (gone) fig.stop();
      else fig.start();
    }

    function schedule() {
      if (!frame && !dead) frame = window.requestAnimationFrame(update);
    }

    // Layout changed (resize, rotation, reduced motion switched, fonts or images arrived).
    function refresh() {
      if (dead) return;
      var was = wide;
      measure();
      if (was !== wide) {
        // Between the pinned stage and the compact figure the canvas changes size and job.
        if (entries[focus]) entries[focus].classList.remove("is-focus");
        root.classList.remove("is-focusing", "is-leaving");
        if (line) { line.classList.remove("is-on"); line.textContent = ""; }
        window.clearTimeout(holdTimer);
        focus = -1;
        pin.style.opacity = "";
        rest(false);
        fig.burst(0);
        fig.setView({ scale: 1, x: 0, y: 0 }, { instant: true });
        fig.setPoints(wide ? "auto" : COMPACT_POINTS);
        fig.measure();
        if (!wide) fig.setForm(IDLE_FORM, { instant: true });
        fresh = true;
      }
      update();
    }

    /* ---------- wiring ---------- */

    var undo = [];
    function on(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      undo.push(function () { target.removeEventListener(type, fn, options); });
    }

    var refreshFrame = 0;
    function refreshSoon() {
      if (!refreshFrame && !dead) {
        refreshFrame = window.requestAnimationFrame(function () { refreshFrame = 0; refresh(); });
      }
    }

    on(window, "scroll", schedule, { passive: true });
    if (list) {
      on(list, "focusin", schedule);                    // the keyboard moved to another entry
      on(list, "focusout", schedule);
    }
    on(window, "resize", refreshSoon, { passive: true });
    on(window, "load", refreshSoon);
    undo.push(onMedia(mqWide, refreshSoon));
    undo.push(onMedia(mqReduce, refreshSoon));
    var observers = [];
    if ("ResizeObserver" in window && list) {
      var ro = new ResizeObserver(refreshSoon);         // an image or a font changed the list's height
      ro.observe(list);
      observers.push(ro);
    }
    if ("MutationObserver" in window) {
      var mo = new MutationObserver(refreshSoon);       // the theme lab's reduce-motion switch
      mo.observe(docEl, { attributes: true, attributeFilter: ["data-reduce-motion"] });
      observers.push(mo);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshSoon);

    measure();
    // The engine counted its points while the canvas was still hidden (no size yet). Count
    // again now that the stage is live; the compact figure has a count of its own.
    fig.setPoints(wide ? "auto" : COMPACT_POINTS);
    if (wide) fig.measure();                             // the caption room below the figure
    update();

    return {
      figure: fig,
      refresh: refresh,
      destroy: function () {
        if (dead) return;
        dead = true;
        window.clearTimeout(holdTimer);
        if (frame) window.cancelAnimationFrame(frame);
        if (refreshFrame) window.cancelAnimationFrame(refreshFrame);
        undo.forEach(function (off) { off(); });
        observers.forEach(function (o) { o.disconnect(); });
        undo = []; observers = [];
        entries.forEach(function (el) { el.classList.remove("is-focus"); });
        root.classList.remove("is-focusing", "is-leaving");
        if (line) {
          line.classList.remove("is-on");
          line.textContent = "";
          line.style.top = ""; line.style.bottom = "";
          line.setAttribute("aria-live", "polite");
        }
        pin.style.opacity = "";
        fig.destroy();
        docEl.style.removeProperty("--jscene-nav");
        docEl.classList.remove("jscene-on");             // back to the plain page
      }
    };
  }

  function start() {
    var root = document.querySelector("[data-journal-scene]");
    var small = !window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches;
    var scene = root && !small ? mountScene(root) : null;       // small screens and touch: the plain list, no figure
    if (scene) window.JournalScene = scene;
    else document.documentElement.classList.remove("jscene-on");   // no figure: the plain page
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
