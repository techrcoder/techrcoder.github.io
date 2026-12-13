/* Home tour: the scene script of index.html (_includes/home-tour.html, styles/scene-home.css).

   The tour is six chapters of ordinary content. This script picks one of two layouts and
   keeps picking as the window, the fonts or the motion setting change:

   STACKED  (phones, narrow or short windows, reduced motion): the chapters stay ordinary
            sections, every stop shown. Each chapter gets a compact live figure in the band
            above its content (canvas[data-tour-band], one engine each, a still frame under
            reduced motion) and Cities gets the globe with all three city lists under it. The
            chapter marked data-tour-lead (Now) is moved to the front, in the page and in the
            index, and the chapter numbers follow: a reader on a phone gets the current roles first.
   PINNED   (900 x 620 and up, motion allowed, and only if every stop's text fits the stage):
            html.tour-on turns the tour into a tall scroll track with a sticky stage, read
            like pages on a phone.
            - Stops. Every city, every position, every step of a chapter is a resting point,
              a pitch of the track apart (PLATEAU + HAND of the stage's height). The first
              rests where the stage pins and the last where it lets go: no scrolling is spent
              on a stage that does not change.
            - Paging (the wheel, a trackpad, the keys). While the stage is pinned the script
              owns the wheel (preventDefault, from a listener that exists only in this layout)
              and turns pages by intent, not by distance, one stop per gesture, always:
                a nudge (a trackpad gesture under COMMIT_PX, or a slow one under COMMIT_SLOW
                  of a pitch): no turn; the page gives a little (BAND) and eases back when the
                  gesture ends;
                any deliberate gesture (a wheel notch, a swipe however fast, a hard spin of the
                  wheel): exactly one stop the way it goes. Nothing about its speed or length
                  adds a second one: a stop is never passed unseen.
              Wheel or trackpad: a notch is a big delta that starts a gesture (or repeats the
              last one exactly after a pause), a wheel in lines or pages, or a macOS notch;
              a trackpad is a stream of varying deltas. A gesture is everything up to a pause
              of WHEEL_GAP (PAD_GAP for a trackpad stream, whose events can stall on a long
              frame). Once it has turned, the rest of it (a trackpad's inertia, the later
              notches of a spin) is spent; a notch within NOTCH_LOCK of a turn the same way is
              the same notch. A delta that jumps up again out of a decayed tail is a new swipe; a
              stream that resumes the same way within TAIL_MS of one that turned (inertia after a
              stall longer than PAD_GAP) turns only once its deltas climb, as a new swipe's do.
              Faster travel is by repeated gestures only: a new gesture during a move the same
              way queues one more stop (never more than one), which goes once the stop on the
              way has landed: its turn done, its text up for DWELL_MS, the glide LAND of the way
              there (see landed(), request()). So every stop passed is shown and readable.
              A gesture the other way turns back at once, mid-glide, and drops the queue.
              Keys: Page Down / Up, Space (Shift+Space back) and the up / down arrows go one stop
              per press (a held key at most one per 220ms, no queue: fast presses may head up
              to MAX_LEAD stops ahead).
              The scroll position moves with a critically damped spring (OMEGA, about 670ms a
              stop), written frame by frame with behavior "instant".
              Edges: a gesture that would scroll into the tour from above (below) is caught on
              the first (last) stop and its inertia spent there; from the first (last) stop a
              new gesture outward is the page's own scroll. Above and below, nothing changes.
              A scroll the script does not own (a tablet's touch, the scrollbar, find in page)
              is the page's own, then settles on a stop when it stops (see settle()).
            - Jumps (the scrollbar, Home / End, the index, #anchors) may pass stops. One that
              passes whole chapters lights their names in the index strip one after the other
              for FLASH_MS (.is-passed, see flashPassed()), so the jump is legible.
            - The corner hint (.tour-hint, "Scroll or use ↑ ↓", aria-hidden) shows on the
              pinned stage until the reader has moved HINT_STOPS stops or pressed a paging key,
              then is gone for the session (sessionStorage HINT_KEY). Never stacked.
            - Hand-overs are timed, not scrubbed: a turn starts as soon as the page heads for
              another stop and finishes on its own in STEP_MS (inside a chapter) or CHAPTER_MS
              (between two). Content never half-changes under the reader. A turn still young
              (RETARGET_MS) is sent straight on when keys ask for more; with more stops to go
              (keys, jumps) the next turn starts part-way into the running one (CHAIN_*);
              a turn back the other way runs a chapter turn backward from where it is.
            - The figure leans with the scroll: a small yaw and loosening in proportion to
              the glide's speed (REACT_*), on top of the turn of a hand-over, gone again a few
              hundred ms after the glide stops.
            - Inside a chapter: the outgoing text slides up and fades, then the next slides in
              from below (the CSS times it so the two never share the stage), and the figure
              re-forms with a full turn. Cities: the globe travels to the next city.
            - Real globes: Cities and Photography's Trip Rolls stop (a [data-step] with
              data-step-globe) show a real globe (globe.js) where the figure stands. On a turn
              into such a stop the figure takes the globe's dot form and dissolves into it; out
              of it, the globe dissolves into the dots, which then re-form (drawFigure). A globe
              that does not show is parked: no size, loop stopped. Stacked, only Cities has one.
            - Between chapters: the text leaves, the cloud loosens, makes one full turn and
              crosses to the other side, gathers into the next form, then the next text arrives.
            - (CSS scroll-snap proximity was tried: Chrome snaps each wheel notch back to the
              stop it left, which traps a mouse wheel on the first stop. A settle after native
              scrolling was tried next: distance alone could not tell a nudge from a swipe.)
              html.tour-pinned is on while the stage is pinned.
            - A chapter with several stops shows "01 / 03" and a tick per stop under its
              heading (buttons: they also jump there). The index along the bottom fills per stop.
            - Index links and the ticks jump to a stop; during a jump only the destination
              is drawn. Tabbing into a stop that is not showing brings it up. On the globe,
              the arrow keys or a click on a pin go to that city's stop.

   When the layout changes under a reader who is inside the tour (a resized window, the
   reduce-motion switch), the page is put back on the chapter they were in.

   Needs window.Figure and window.Globe (front matter `scenes: ["figure", "globe"]`). Without
   them, or without JavaScript, the page is the stacked sections with no figures.
   window.HomeTour = { mode(), state(), refresh(), jump(stop), goTo(chapterId, step), destroy() } is
   there for checks (jump: be on a stop at once). */

(function () {
  "use strict";

  var docEl = document.documentElement;
  var tour = document.querySelector("[data-tour]");
  if (!tour) return;

  var Figure = window.Figure, Globe = window.Globe;
  var pin = tour.querySelector(".tour-pin");
  var plate = tour.querySelector(".tour-plate");
  var figStage = tour.querySelector(".tour-figure");
  var figCanvas = tour.querySelector(".tour-canvas");
  var nav = document.querySelector(".site-nav");

  // The real globes of the tour: Cities' and the photo trips'. Each sits where the figure
  // stands in its chapter and takes over from it (see drawFigure). Mounted by setMode.
  var globes = list(tour.querySelectorAll("[data-globe]")).map(function (root) {
    return { root: root, col: root.querySelector(".tc-stage-col"), stage: root.querySelector(".tc-stage"),
      api: null, on: true, chapter: null, gx: -0.26, gy: 0 };
  }).filter(function (g) { return g.col && g.stage; });

  if (!Figure || !Globe || !window.matchMedia || !pin || !plate || !figStage || !figCanvas) {
    docEl.classList.remove("tour-js", "tour-on");      // plain stacked sections, no empty bands
    return;
  }

  var TAU = Math.PI * 2;
  var PLATEAU = 0.5;         // the rest run of a stop, as a share of the stage's height
  var HAND = 0.3;            // the hand-over zone between two stops, same unit
                             // (the first stop rests where the stage pins, the last where it lets go)
  var HYST = 0.08;           // of a pitch: how far past the middle of a zone before the page turns
  var STEP_MS = 740;         // a turn inside a chapter (the CSS hand-over of the text is the same length)
  var CHAPTER_MS = 700;      // a turn between two chapters
  var STEP_TEXT_MS = 540;    // into a turn inside a chapter: the new text is up (CSS: in from 280ms, mostly there by here)
  var CHAPTER_TEXT_MS = 220; // after GAP_TO of a chapter turn: the new chapter's text is up
  var DWELL_MS = 250;        // a stop's text stays readable at least this long before a queued gesture moves on
  var LAND = 0.8;            // and the glide to it is at least this far along
  var RETARGET_MS = 200;     // a turn this young can still be sent further (keys pressed fast)
  var CHAIN_STEP = 0.55, CHAIN_CHAPTER = 0.8;   // with more stops to go (keys, jumps), the next turn starts this
                             // far into the running one (the CSS still keeps the texts apart: a stop leaves in
                             // 250ms and the next arrives 280ms after it is called)

  // Paging: how a wheel, a trackpad or a key becomes a stop (see the header).
  var WHEEL_GAP = 100;       // ms with no wheel event: the gesture is over
  var PAD_GAP = 240;         // the same for a trackpad stream (3+ varying deltas), which can stall a frame or two
  var TAIL_MS = 700;         // a stream that resumes the same way this soon after one that turned may be its
                             // inertia after a longer stall: it turns only once its deltas climb (a new swipe ramps up)
  var COMMIT_PX = 64;        // a quick trackpad gesture turns one page once it has run this far;
  var COMMIT_SLOW = 0.15;    // a slow one only once it has run this share of a pitch (a slight nudge stays)
  var QUICK = 2;             // px/ms over the last 100ms: a gesture this fast is quick
  var NOTCH_PX = 50;         // a lone wheel event this big is a mouse-wheel notch
  var NOTCH_LOCK = 180;      // ms after a turn in which another notch is the same notch
  var REARM_MS = 320;        // a new swipe inside the inertia of the last turns no sooner than this
  var REARM_PX = 12, REARM_V = 1;   // and only once a delta reaches this, and it moves this fast (px/ms)
  var MAX_LEAD = 3;          // keys: the page never heads more than this many stops from the one on the stage
  var BAND = 0.4, BAND_MAX = 36;              // a nudge too small to turn moves the page this much, then eases back
  var LINE_PX = 33;          // a wheel "line" (deltaMode 1), in px
  var OMEGA = 11.5;          // the glide: a critically damped spring, 1/s (one stop in about 670ms)
  var FLASH_MS = 800;        // a jump past whole chapters lights their names in the index this long
  var HINT_KEY = "home-tour-hint", HINT_STOPS = 3;   // the corner hint: gone after this many stops or a key, per session
  var REACT_V = 6;           // stops per second of glide at which the figure leans all the way
  var REACT_YAW = 0.32, REACT_LOOSE = 0.15;  // the figure's lean at full speed: a yaw (radians) and a loosening
  var GAP_FROM = 0.18, GAP_TO = 0.72;   // the part of a chapter turn (0..1) with no chapter text
  var STEP_TURN = TAU;       // the figure's turn when it re-forms inside a chapter (a whole one: it
                             // comes to rest facing front; Figure eases any part turn back slowly)
  var SIDE = 0.26;           // the figure's seat: the middle of its column, either side of the stage's middle
  var LOOSE = 0.85;          // how far the cloud parts mid hand-over (Figure burst, 0..1)
  // A scroll the script does not own (a touch screen, the scrollbar, a find in the page):
  var FAST = 0.08;           // of a pitch per frame: a scroll this fast is passing stops, not arriving
  var IDLE_MS = 160;         // scroll stopped this long: settle on a stop
  var NEAR = 0.04;           // of a pitch: this close to a rest point counts as on it
  var OVER = 1;              // of a pitch: a scroll that passed the next stop by less than this
                             // settles on that next stop; only one well past it turns more than one page
  var PAD_TOP = 16, PAD_BOTTOM = 72;   // stage kept free above and below the figure (the index strip)
  var TOUR_POINTS = 8000;              // figure dots on a large pinned stage (Figure caps at 12000)
  var FIG_H = 0.3, FIG_W = 0.165;      // the figure's unit: this share of the stage's height, capped by its width
  var COPY_PAD = 6;          // padding of .tour-copy in the pinned layout (styles/scene-home.css)

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function list(nodes) { return Array.prototype.slice.call(nodes); }
  function setClass(el, name, on) { if (on) el.classList.add(name); else el.classList.remove(name); }
  function two(n) { return (n < 9 ? "0" : "") + (n + 1); }
  function now() { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }

  /* ---------- the tour, read from the markup ---------- */

  var labels = {};           // form slug -> its name, for the canvas label
  var stops = [];            // every resting point, in order: { ci, si, form, city, globe }

  var chapters = list(tour.querySelectorAll("[data-chapter]")).map(function (el, index) {
    var id = el.getAttribute("data-chapter");
    var gi = -1;
    globes.forEach(function (g, i) { if (el.contains(g.root)) gi = i; });
    // Cities: the stops are the globe's city files, and every one shows the globe
    var isGlobe = gi >= 0 && !!globes[gi].root.querySelector(".tc-file");
    var ch = {
      el: el, id: id, index: index, cities: isGlobe, globe: gi,
      side: el.getAttribute("data-side") === "left" ? -1 : 1,
      title: el.querySelector(".section-title"),
      head: el.querySelector(".tour-head"),
      inner: el.querySelector(".tour-inner"),
      copy: el.querySelector(".tour-copy"),
      link: tour.querySelector('[data-tour-link="' + id + '"]'),
      num: el.querySelector(".section-index"),
      lead: el.hasAttribute("data-tour-lead"),
      steps: [], first: 0, pager: null, ticks: [], count: null
    };
    if (isGlobe) labels.globe = el.getAttribute("data-form-label") || "Globe";
    var lastForm = isGlobe ? "globe" : "chart";
    ch.steps = list(el.querySelectorAll(isGlobe ? ".tc-file" : "[data-step]")).map(function (stepEl) {
      var slug = isGlobe ? "globe" : stepEl.getAttribute("data-form");
      if (!isGlobe && !(slug && Figure.has(slug))) slug = lastForm;
      else if (!isGlobe) labels[slug] = stepEl.getAttribute("data-form-label") || slug;
      lastForm = slug;
      return {
        el: stepEl, form: slug, city: isGlobe ? stepEl.getAttribute("data-city") : null,
        globe: isGlobe || stepEl.hasAttribute("data-step-globe") ? gi : -1,   // the real globe this stop shows, or -1
        label: stepEl.getAttribute("data-step-label") || ""
      };
    });
    if (gi >= 0) globes[gi].chapter = ch;
    return ch;
  }).filter(function (ch) { return ch.steps.length > 0; });

  chapters.forEach(function (ch, i) {
    ch.index = i;
    ch.first = stops.length;
    ch.steps.forEach(function (st, j) {
      st.stop = stops.length;
      stops.push({ ci: i, si: j, form: st.form, city: st.city, globe: st.globe });
    });
  });
  var last = chapters.length - 1;
  if (!stops.length) {
    docEl.classList.remove("tour-on");
    return;
  }
  var bandCanvases = list(tour.querySelectorAll("canvas[data-tour-band]"));

  /* ---------- the stop indicator: "01 / 03" and a tick per stop, built once ---------- */

  // Cities only: a small landmark standing on each tick, in the stops' own order. Filled
  // silhouettes from open icon sets (Apache License 2.0): the Eiffel Tower and the palm tree from
  // Material Design Icons (Pictogrammers), the Statue of Liberty from MingCute. box crops
  // each 24 x 24 icon to its drawing so its base sits on the tick; all three stand equally tall.
  var CITY_ICONS = {
    "paris": { box: "4.6 1.6 14.8 20.4", d: "M8.21 17c.44-.85.85-1.84 1.23-3H9v-2h1c.61-2.6 1-5.87 1-10h2c0 4.13.4 7.4 1 10h1v2h-.44c.38 1.16.79 2.15 1.23 3H17v2l2 3h-2.42c-.77-1.76-2.53-3-4.58-3s-3.81 1.24-4.58 3H5l2-3l-.03-2zm4.38-3h-1.18a22 22 0 0 1-1.13 3h3.44c-.4-.87-.79-1.87-1.13-3" },
    "los-angeles": { box: "3.2 1.6 17.6 20.4", d: "M12 9c1.59 7.61-2 13-2 13h3c1.88-5.8 1-9.91.5-12m2.16-2.84c.17.21.34.43.47.66a7.1 7.1 0 0 1-.63 8.44a7.11 7.11 0 0 0-.55-6.49c-.08-.13-.17-.24-.25-.36a7.1 7.1 0 0 0-2.16-1.98a7.13 7.13 0 0 0-4.96 6.79c0 .74.11 1.45.31 2.11a7.07 7.07 0 0 1-1.33-4.14c0-2.35 1.14-4.43 2.89-5.73C8 6.35 6.46 6.67 5.12 7.5q-.93.615-1.62 1.41C4.05 7.58 5 6.39 6.3 5.57c1.5-.94 3.2-1.25 4.84-1.01C10.73 4 10.23 3.47 9.63 3c-.58-.42-1.21-.76-1.87-1c1.44.04 2.88.5 4.11 1.43c.63.47 1.13 1.04 1.53 1.64c.1 0 .19-.01.29-.01c3.2 0 5.91 2.11 6.81 5.02a7.07 7.07 0 0 0-4.84-2.92" },
    "new-york": { box: "6.3 .3 12.4 22.7", d: "M12.997 4.552c.278.077.506.17.757.311c.04-.124-.001-.067.063-.184c.166-.303.866-.915 1.183-1.049c.042.341-.148 1.415-.403 1.659c-.099.095-.111.074-.233.127c.549.797.79 1.642.537 2.603c-.097.371-.226.608-.527.836C16.309 9.383 16 10.912 16 12.586c.225-.225.426-.469.746-.553c.727-.191 1.412.494 1.221 1.221c-.051.197-.127.301-.26.453L16 15.414V18c.587.068.965.385 1 1v2c1.394.161 1.28 1.927 0 2H8l-.229-.026c-.895-.209-1.035-1.47-.211-1.872c.184-.09.24-.079.44-.102v-2c.035-.615.413-.932 1-1v-3.586l-1.707-1.707A1.08 1.08 0 0 1 7 12V5.866c-.294-.213-.501-.484-.5-.866c.002-.569.455-.969 1-1h1l.229.026c.697.163.918.874.638 1.472l.664 1.328c.121-.566.276-.934.605-1.41c-.122-.053-.134-.032-.233-.127c-.255-.244-.445-1.318-.403-1.659c.317.134 1.017.746 1.183 1.049c.064.117.023.06.063.184c.251-.141.479-.234.757-.311c.022-.449.229-1.197.497-1.552c.268.355.475 1.103.497 1.552M8 .5c.392.33 1.001 1.488 1 2a.998.998 0 1 1-2 0c-.001-.512.608-1.67 1-2" }
  };
  // The current one, icon and tick, takes the dusk of Rohan's LinkedIn banner (lilac sky to a pink
  // horizon): one shared gradient, referenced from styles/scene-home.css as url(#tour-dusk).
  function duskGradient() {
    if (document.getElementById("tour-dusk")) return;
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), g = document.createElementNS(ns, "linearGradient");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";
    g.setAttribute("id", "tour-dusk"); g.setAttribute("x1", "0"); g.setAttribute("y1", "0"); g.setAttribute("x2", "0"); g.setAttribute("y2", "1");
    [["0", "#7f6fae"], ["0.55", "#b47aa6"], ["1", "#e0849a"]].forEach(function (s) {
      var stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", s[0]); stop.setAttribute("stop-color", s[1]);
      g.appendChild(stop);
    });
    svg.appendChild(g);
    document.body.appendChild(svg);
  }
  var ICON_H = 17;   // px, the landmarks' shared height (styles/scene-home.css .tour-pager-icon)
  function cityIcon(slug) {
    var ic = CITY_ICONS[slug];
    if (!ic) return null;
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", ic.box);
    var bx = ic.box.split(" ");
    svg.style.width = (ICON_H * parseFloat(bx[2]) / parseFloat(bx[3])).toFixed(1) + "px";   // natural width at the shared height
    svg.setAttribute("preserveAspectRatio", "xMidYMax meet");
    svg.setAttribute("class", "tour-pager-icon");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", ic.d);
    svg.appendChild(path);
    return svg;
  }

  chapters.forEach(function (ch) {
    if (ch.steps.length < 2 || !ch.copy) return;
    var pager = document.createElement("div");
    pager.className = "tour-pager";
    var count = document.createElement("span");
    count.className = "tour-pager-n";
    count.setAttribute("aria-hidden", "true");
    pager.appendChild(count);
    var row = document.createElement("span");
    row.className = "tour-pager-ticks";
    ch.steps.forEach(function (st, j) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tour-pager-tick";
      b.setAttribute("data-tour-stop", String(st.stop));
      b.setAttribute("aria-label", (st.label || two(j)) + ", " + (j + 1) + " of " + ch.steps.length);
      var icon = st.city ? cityIcon(st.city) : null;
      if (icon) { duskGradient(); b.appendChild(icon); setClass(pager, "has-icons", true); }
      row.appendChild(b);
      ch.ticks.push(b);
    });
    pager.appendChild(row);
    ch.pager = pager;
    ch.count = count;
  });

  function placePagers(on) {
    chapters.forEach(function (ch) {
      if (!ch.pager) return;
      if (on && ch.pager.parentNode !== ch.copy) ch.copy.insertBefore(ch.pager, ch.copy.firstChild);
      else if (!on && ch.pager.parentNode) ch.pager.parentNode.removeChild(ch.pager);
    });
  }

  function markPager(ch, si) {
    if (!ch.pager) return;
    ch.count.textContent = two(si) + " / " + two(ch.steps.length - 1);
    ch.ticks.forEach(function (b, j) {
      setClass(b, "is-on", j === si);
      if (j === si) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
  }

  /* ---------- state ---------- */

  var mqPin = window.matchMedia("(min-width: 1024px) and (min-height: 620px) and (hover: hover) and (pointer: fine)");
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mode = null;                       // "pinned" | "stacked"
  var fig = null, bands = [];
  var figOn = false;
  var L = { top: 58, pinH: 1, pinW: 1, pitch: 1, lead: 0, dist: 1, scale: 1 };
  var tightKey = "";                     // the window size at which the text did not fit the stage
  var rafId = 0, idleTimer = 0, resizeRaf = 0, skipFocus = false, dead = false;
  var shown = 0;                         // the stop on the stage (when no turn is running)
  var want = 0;                          // the stop the scroll position asks for
  var jumpTo = -1;                       // the stop the glide is taking the page to (-1: none)
  var drive = { on: false, y: 0, v: 0, goal: 0 };   // the glide: scroll position, speed (px/s) and goal
  var selfY = NaN;                       // the last scroll position the glide wrote (its scroll events are not the reader's)
  var G = null;                          // the wheel gesture going on (see onWheel)
  var gestureTimer = 0, lastCommitT = -1e9, lastCommitDir = 0, wheelOn = false;
  var padEnd = null;                     // the last trackpad stream that turned or was spent: { dir, t }
  var frameT = 0, frameY = 0;            // the last frame's time and scroll position
  var react = 0;                         // the figure's lean, -1..1, from the scroll's speed
  var figBase = { yaw: 0, loose: 0 };    // the figure's yaw and loosening before the lean
  var lastY = 0, dir = 0;                // the page's last position and which way it last moved
  var origin = 0, moving = false;        // where a scroll started (in stops, from the track) and whether one is going on
  var lastT = 0;                         // the scroll position at the last frame
  var queued = 0;                        // one more stop asked for by a wheel gesture during a move (-1, 0, 1)
  var textAt = -1e9;                     // when the text of the stop being turned to is (or was) up
  var hintEl = tour.querySelector(".tour-hint"), hintMoves = 0;
  var hintGone = hintSeen();             // the corner hint was retired earlier this session
  var turn = null;                       // the running turn: { from, to, t0, dur, chapter, yaw0, yaw1, done }
  var yawRest = 0;                       // the figure's resting yaw; every chapter turn adds a full turn
  var drawn = { chapter: -1, shown: null, past: null, steps: {} };
  var written = { fig: "" };            // and one key per globe ("globe0", ...)

  function reduced() { return mqReduce.matches || docEl.hasAttribute("data-reduce-motion"); }
  function sizeKey() { return window.innerWidth + "x" + window.innerHeight; }

  // A globe's options, from its root: data-first-city, data-view="lat,lon", data-arcs="false",
  // data-clocks="false" and data-spin="<radians per second>" (globe.js documents them).
  function globeOptions(root) {
    var o = { city: root.getAttribute("data-first-city") || undefined };
    var v = (root.getAttribute("data-view") || "").split(",");
    if (v.length === 2) o.view = { lat: parseFloat(v[0]), lon: parseFloat(v[1]) };
    if (root.getAttribute("data-arcs") === "false") o.arcs = false;
    if (root.getAttribute("data-clocks") === "false") o.clocks = false;
    if (root.getAttribute("data-spin")) o.spin = parseFloat(root.getAttribute("data-spin"));
    return o;
  }

  function labelCanvas(slug) {
    figCanvas.setAttribute("aria-label", (labels[slug] || "Figure") + ", a 3D figure of dots");
  }

  // While the stage figure is invisible (a stop that shows a real globe) there is
  // nothing to turn or to read out: no drag, no grab cursor, not in the tab order.
  function showFigure(on) {
    if (fig) fig.setInteractive(on);
    figCanvas.setAttribute("tabindex", on ? "0" : "-1");
    if (on) figCanvas.removeAttribute("aria-hidden");
    else figCanvas.setAttribute("aria-hidden", "true");
  }

  /* ---------- pinned: numbers that depend on the window ---------- */

  function measure() {
    var top = nav ? nav.offsetHeight : 58;
    tour.style.setProperty("--tour-top", top + "px");           // the stage sticks right under the nav
    var pinH = pin.offsetHeight || 1, pinW = pin.offsetWidth || 1;
    tour.style.setProperty("--tour-pin-h", pinH + "px");
    L.top = top; L.pinW = pinW; L.pinH = pinH;

    // The track: a pitch per stop. The first stop rests where the stage pins and the last
    // where it lets go, so no scrolling is spent on a stage that does not change.
    L.pitch = Math.round((PLATEAU + HAND) * pinH);
    L.lead = 0;
    L.dist = L.lead + (stops.length - 1) * L.pitch;
    tour.style.height = (L.dist + pinH) + "px";

    // The figure: about 60% of the window tall. On a narrow stage it is smaller, so that
    // the cloud stays in its own half also when a change of form puffs it out.
    // Figure has no way to ask for a size in pixels, so this mirrors its fit (measure() in figure.js).
    var fit = Math.max(8, Math.min((pinW - Math.min(24, pinW * 0.08)) * 0.39, Math.max(20, pinH - PAD_TOP - PAD_BOTTOM) * 0.37));
    L.scale = clamp(Math.min(pinH * FIG_H, pinW * FIG_W) / fit, 0.3, 1.25);

    // Where each globe sits, so the figure can take over from that spot. A parked globe has
    // no size: it is unparked for the measurement (and parked again before anything paints).
    var pr = pin.getBoundingClientRect();
    globes.forEach(function (g) {
      var chEl = g.chapter.el, parked = chEl.classList.contains("is-parked");
      if (parked) chEl.classList.remove("is-parked");
      var gr = g.stage.getBoundingClientRect();
      if (parked) chEl.classList.add("is-parked");
      if (gr.width > 0 && pr.width > 0 && pr.height > 0) {
        g.gx = (gr.left + gr.width / 2 - pr.left) / pr.width - 0.5;
        g.gy = (gr.top + gr.height / 2 - pr.top) / pr.height - 0.5 + (PAD_BOTTOM - PAD_TOP) / 2 / pr.height;
      }
    });
  }

  // px scrolled since the stage pinned, at which stop i rests
  function restAt(i) { return L.lead + i * L.pitch; }

  function clearTrack() {
    tour.style.height = "";
    docEl.classList.remove("tour-pinned");
  }

  // Every stop's text must fit the stage without scrolling inside it. Measured from the
  // boxes (first child's top to last child's bottom), which the steps' small slide does not move.
  function fits() {
    for (var i = 0; i < chapters.length; i++) {
      var c = chapters[i].copy, kids = c ? c.children : null;
      if (!kids || !kids.length) continue;
      var room = parseFloat(window.getComputedStyle(c).maxHeight);
      if (!(room > 0)) continue;                             // no limit set: nothing to overflow
      // The limit in the stylesheet assumes a heading of one line. One that wraps leaves less.
      var inner = chapters[i].inner, head = chapters[i].head;
      if (inner && head) {
        var ics = window.getComputedStyle(inner);
        var left = L.pinH - (parseFloat(ics.paddingTop) || 0) - (parseFloat(ics.paddingBottom) || 0) -
          head.offsetHeight - (parseFloat(window.getComputedStyle(head).marginBottom) || 0);
        if (left > 0 && left < room) room = left;
      }
      var first = kids[0], end = kids[kids.length - 1];
      var need = end.offsetTop + end.offsetHeight - first.offsetTop + COPY_PAD * 2;
      if (need > room + 1) return false;
    }
    return true;
  }

  /* ---------- pinned: drawing a state ---------- */

  // The steps of stop s's chapter (current, and past for those before it), its stop
  // indicator and the index strip. Set at the start of a turn: a chapter that is not up yet
  // is ready before it arrives.
  function drawSteps(s) {
    var st = stops[s], ci = st.ci, ch = chapters[ci], i;
    if (drawn.steps[ci] !== st.si) {
      for (i = 0; i < ch.steps.length; i++) {
        if (!ch.cities) setClass(ch.steps[i].el, "is-current", i === st.si);   // the globe marks its city's file (.is-active)
        setClass(ch.steps[i].el, "is-past", i < st.si);
      }
      markPager(ch, st.si);
      drawn.steps[ci] = st.si;
    }
    // The index: chapters before are full, the current one fills a share per stop.
    for (i = 0; i < chapters.length; i++) {
      var c = chapters[i];
      if (!c.link) continue;
      var p = i < ci ? 1 : i > ci ? 0 : (st.si + 1) / c.steps.length;
      var v = p.toFixed(3);
      if (c.tick !== v) { c.tick = v; c.link.style.setProperty("--p", v); }
      if (i === ci) c.link.setAttribute("aria-current", "true");
      else c.link.removeAttribute("aria-current");
    }
  }

  // Which chapter's text is up: ci, or none (textOn false, the middle of a chapter turn).
  // Chapters up to `past` have left upward; the rest wait below.
  function drawChapters(ci, textOn, past) {
    if (ci === drawn.chapter && textOn === drawn.shown && past === drawn.past) return;
    for (var i = 0; i < chapters.length; i++) {
      setClass(chapters[i].el, "is-current", textOn && i === ci);
      setClass(chapters[i].el, "is-past", i <= past);
    }
    drawn.chapter = ci;
    drawn.shown = textOn;
    drawn.past = past;
  }

  function drawText(s) {
    drawSteps(s);
    drawChapters(stops[s].ci, true, stops[s].ci - 1);
  }

  function write(key, el, prop, value) {
    if (written[key] === value) return;
    written[key] = value;
    el.style[prop] = value;
  }

  // The figure's seat at stop s: where the stop's real globe stands, else the middle of its column.
  function seatX(s) { var g = globes[stops[s].globe]; return g ? g.gx : chapters[stops[s].ci].side * SIDE; }
  function seatY(s) { var g = globes[stops[s].globe]; return g ? g.gy : 0; }

  // Globes and figure for a stop at rest (u undefined), or along the running turn at u (0..1):
  // a chapter turn, or a turn inside a chapter between a stop with a real globe and one
  // without (turn.fade). A real globe dissolves into the dots early in a turn (the figure holds
  // the globe's own dot form while it does), or the dots into a globe at its end.
  function drawFigure(s, u, instant) {
    var st = stops[s];
    var x = seatX(s), y = seatY(s), scale = L.scale, loose = 0, form = st.form, yaw = yawRest;
    var gIn = st.globe, aIn = 1, gOut = -1, aOut = 0;      // the globe arriving and the one leaving, and how much shows
    if (turn && (turn.chapter || turn.fade) && u !== undefined) {
      var a = stops[turn.from], b = stops[turn.to], across, lift = 0;
      if (turn.chapter) {
        var e = smooth(0, 1, u), arc = Math.sin(Math.PI * u);
        across = smooth(GAP_FROM + 0.04, GAP_TO - 0.04, u);   // it changes sides only while no text is up
        lift = 0.05 * arc;
        scale = L.scale * (1 - 0.14 * arc);
        loose = LOOSE * smooth(0.06, 0.45, u) * (1 - smooth(0.5, 0.9, u));
        yaw = lerp(turn.yaw0, turn.yaw1, e);
        form = u < 0.5 ? a.form : b.form;
      } else {
        across = smooth(0.1, 0.6, u);
        form = a.globe >= 0 && u < GAP_FROM + 0.06 ? a.form : b.form;   // re-forms once the globe has gone
      }
      x = lerp(seatX(turn.from), seatX(turn.to), across);
      y = lerp(seatY(turn.from), seatY(turn.to), across) - lift;
      if (a.globe !== b.globe) {                            // the globe dissolves into the dots, or back
        gOut = a.globe;
        aOut = 1 - smooth(0.04, GAP_FROM + 0.06, u);
        aIn = smooth(GAP_TO - 0.06, 0.96, u);
      }
    }
    var alpha = 1 - Math.max(gIn >= 0 ? aIn : 0, gOut >= 0 ? aOut : 0);   // the figure

    // A real globe: parked (no size, loop stopped) while it does not show.
    globes.forEach(function (g, i) {
      var ga = i === gIn ? aIn : i === gOut ? aOut : 0, show = ga > 0.001;
      if (show !== g.on) {
        g.on = show;
        setClass(g.chapter.el, "is-parked", !show);
        if (g.api) { if (show) g.api.start(); else g.api.stop(); }
      }
      write("globe" + i, g.col, "opacity", ga >= 0.999 ? "" : ga.toFixed(3));
    });

    // The figure: stopped while it is invisible.
    figBase.yaw = yaw;
    figBase.loose = loose;
    if (fig) {
      var view = { scale: scale, x: x, y: y };
      if (alpha > 0.001) {
        if (!figOn || instant) {
          fig.setForm(form, { instant: true });
          fig.setView(view, { instant: true });
          fig.setYaw(yaw, { instant: true });
          fig.burst(loose);
          if (!figOn) { fig.start(); figOn = true; showFigure(true); }
        } else {
          if (fig.getForm() !== form) {
            fig.setForm(form, { turn: turn && (turn.chapter || turn.fade) ? 0 : (turn && turn.to < turn.from ? -STEP_TURN : STEP_TURN) });
          }
          leanFigure();
          fig.setView(view);
        }
      } else if (figOn) {
        fig.stop();
        figOn = false;
        showFigure(false);
      }
    }
    write("fig", figStage, "opacity", alpha.toFixed(3));
  }

  // The figure leans with the scroll: a small turn the way the page moves and a little
  // loosening, both proportional to the glide's speed, and gone again soon after it stops
  // (react eases to 0; Figure eases setYaw through its own spring). On top of the turn of a
  // hand-over, never instead of it.
  function leanFigure() {
    if (!fig || !figOn) return;
    fig.setYaw(figBase.yaw + react * REACT_YAW);
    fig.burst(Math.max(figBase.loose, Math.abs(react) * REACT_LOOSE));
  }

  // The Cities globe goes to the city of the stop (and stays put on a stop of another chapter).
  function aimGlobe(s) {
    var g = globes[stops[s].globe], c = stops[s].city;
    if (g && g.api && c && g.api.getCity() !== c) g.api.selectCity(c);
  }

  /* ---------- pinned: turning pages ---------- */

  function scrolled() { return L.top - tour.getBoundingClientRect().top; }

  // The stop the scroll position asks for. It changes only once the page is past the middle
  // of a hand-over zone by HYST, so a page resting near the line does not flicker.
  function wanted() {
    if (jumpTo >= 0) return jumpTo;
    var raw = (scrolled() - L.lead) / L.pitch;
    var w = clamp(Math.round(raw), 0, stops.length - 1);
    if (w !== want && Math.abs(raw - want) < 0.5 + HYST) w = want;
    // While a scroll is going on it turns one page, to the next stop from where it started
    // (the friction between two pages). One that runs well past that stop (OVER: a flick, a
    // long spin) turns nothing more until it stops, then once, to where it ended (settle()).
    if (moving && dir) {
      var next = nextStop();
      if (dir > 0 && w > next) w = raw - next < OVER ? next : want;
      if (dir < 0 && w < next) w = next - raw < OVER ? next : want;
    }
    return w;
  }

  // The stop after the one the current scroll started from, the way it is going (from above
  // the tour that is the first stop, from below it the last).
  function nextStop() {
    return clamp(dir > 0 ? Math.floor(origin + NEAR) + 1 : Math.ceil(origin - NEAR) - 1, 0, stops.length - 1);
  }

  // The stop the page is heading for: the glide's goal, else the running turn's, else the stage's.
  function current() { return jumpTo >= 0 ? jumpTo : turn ? turn.to : shown; }

  // When the text of turn t's destination is up: inside a chapter the CSS brings it in from
  // the start; between chapters it is drawn at GAP_TO.
  function textTime(t) {
    return t.t0 + (t.chapter ? GAP_TO * t.dur + CHAPTER_TEXT_MS : STEP_TEXT_MS);
  }

  // A jump (the scrollbar, Home / End, an index link) that passes whole chapters lights their
  // names in the index for a moment, one after the other, so the reader sees what went by.
  var flashTimers = [];
  function flashPassed(from, to) {
    var lo = Math.min(stops[from].ci, stops[to].ci), hi = Math.max(stops[from].ci, stops[to].ci);
    var seq = [];
    for (var i = lo + 1; i < hi; i++) if (chapters[i].link) seq.push(chapters[i].link);
    if (to < from) seq.reverse();
    seq.forEach(function (a, k) {
      a.classList.remove("is-passed");
      void a.offsetWidth;                                    // restart the animation
      a.style.setProperty("--pass-delay", (k * 90) + "ms");
      a.classList.add("is-passed");
      flashTimers.push(window.setTimeout(function () { a.classList.remove("is-passed"); }, FLASH_MS + k * 90));
    });
  }
  function clearFlash() {
    flashTimers.forEach(function (id) { window.clearTimeout(id); });
    flashTimers = [];
    chapters.forEach(function (ch) { if (ch.link) ch.link.classList.remove("is-passed"); });
  }

  // The corner hint ("Scroll or use ↑ ↓"): up on the pinned stage until the reader has moved
  // HINT_STOPS stops or pressed a key, then gone for the rest of the session.
  function hintSeen() { try { return window.sessionStorage.getItem(HINT_KEY) === "1"; } catch (e) { return false; } }
  function showHint(on) {
    if (!hintEl) return;
    setClass(hintEl, "is-on", on && !hintGone);
  }
  function retireHint() {
    if (hintGone) return;
    hintGone = true;
    showHint(false);
    try { window.sessionStorage.setItem(HINT_KEY, "1"); } catch (e) { /* private mode: this page only */ }
  }
  function countMove(n) {
    if (hintGone) return;
    hintMoves += n;
    if (hintMoves >= HINT_STOPS) retireHint();
  }

  function startTurn(to) {
    var from = shown;
    var chapterTurn = stops[from].ci !== stops[to].ci;
    var fade = stops[from].globe !== stops[to].globe;      // a real globe dissolves in or out
    turn = {
      from: from, to: to, t0: now(), dur: chapterTurn || fade ? CHAPTER_MS : STEP_MS, chapter: chapterTurn, fade: fade,
      yaw0: yawRest, yaw1: yawRest + (chapterTurn ? (to > from ? TAU : -TAU) : 0)
    };
    yawRest = turn.yaw1;
    textAt = textTime(turn);
    if (Math.abs(to - from) > 1) flashPassed(from, to);
    drawSteps(to);
    aimGlobe(to);
    if (!chapterTurn) {
      // Inside a chapter the CSS runs the text's hand-over; the figure (or the globe) starts now.
      drawText(to);
      drawFigure(to, fade ? 0 : undefined);
    } else {
      // The text leaves now; it is drawn again at GAP_TO, once the cloud has crossed.
      drawChapters(stops[to].ci, false, Math.min(stops[from].ci, stops[to].ci));
    }
  }

  // The page now asks for another stop than the running turn is going to.
  // - Back the way it came: a chapter turn whose new text is not up yet runs backward from
  //   where it is (the cloud goes back the way it came, the old text returns). Any other turn
  //   is taken as done and a new one starts back from there; the CSS keeps the texts apart.
  // - Further the same way: a young turn (RETARGET_MS) starts again, straight to the new stop,
  //   before anything of the stop it was going to has shown. An older one finishes first.
  function steer(to) {
    var u = clamp((now() - turn.t0) / turn.dur, 0, 1);
    var fwd = turn.to > turn.from ? 1 : -1;
    if ((to - turn.to) * fwd < 0) {
      if ((turn.chapter || turn.fade) && u < GAP_TO) {
        var a = turn.from, b = turn.to;
        turn = { from: b, to: a, t0: now() - (1 - u) * turn.dur, dur: turn.dur, chapter: turn.chapter, fade: turn.fade,
          yaw0: turn.yaw1, yaw1: turn.yaw0 };
        yawRest = turn.yaw1;
        textAt = textTime(turn);
        drawSteps(a);
        aimGlobe(a);
        if (turn.chapter) drawChapters(stops[a].ci, false, Math.min(stops[a].ci, stops[b].ci));
        else drawText(a);
      } else {
        shown = turn.to;
        turn = null;
        if (to !== shown) startTurn(to);
      }
    } else if (now() - turn.t0 < RETARGET_MS) {
      if (turn.chapter) yawRest = turn.yaw0;
      shown = turn.from;
      turn = null;
      if (to !== shown) startTurn(to);
    }
  }

  function frame() {
    rafId = 0;
    if (mode !== "pinned" || dead) return;
    var t = now(), dt = (t - frameT) / 1000, fresh = !(dt > 0) || dt > 0.1;
    if (fresh) dt = 1 / 60;
    frameT = t;
    if (drive.on) stepDrive(dt);
    var r = tour.getBoundingClientRect(), pinned = r.top <= L.top + 1 && r.bottom >= L.top + L.pinH - 1;
    setClass(docEl, "tour-pinned", pinned);
    showHint(pinned);

    // The figure's lean follows the scroll's speed, in stops per second, eased (~90ms).
    var y = window.pageYOffset || 0;
    var lean = fresh ? 0 : clamp((y - frameY) / dt / Math.max(1, L.pitch) / REACT_V, -1, 1);
    frameY = y;
    react += (lean - react) * (1 - Math.exp(-dt / 0.09));
    if (!lean && Math.abs(react) < 0.003) react = 0;

    // A fast scroll the script does not own (a scrollbar thrown, End) starts no turn until it
    // slows, so it makes one turn, to where it stops. The glide says where it goes (jumpTo).
    var s = scrolled(), fast = Math.abs(s - lastT) > FAST * L.pitch;
    lastT = s;
    want = wanted();
    if (turn && want !== turn.to) steer(want);
    if (!turn && want !== shown && !(fast && jumpTo < 0)) startTurn(want);
    if (turn) {
      var u = clamp((now() - turn.t0) / turn.dur, 0, 1);
      if (turn.chapter && u >= GAP_TO) drawText(turn.to);
      if (turn.chapter || turn.fade) drawFigure(turn.to, u);
      var more = want !== turn.to && !(fast && jumpTo < 0);
      if (u >= 1 || (more && u >= (turn.chapter || turn.fade ? CHAIN_CHAPTER : CHAIN_STEP))) {
        countMove(Math.abs(turn.to - turn.from));
        shown = turn.to;
        turn = null;
        drawText(shown);
        drawFigure(shown);
        if (want !== shown && !(fast && jumpTo < 0)) startTurn(want);
      }
    }
    // One more stop asked for during the move: it goes once this stop has landed and been read.
    if (queued && landed()) {
      var q = queued;
      queued = 0;
      glideTo(current() + q);
    }
    if (!(turn && turn.chapter)) leanFigure();
    if (!rafId && (drive.on || turn || want !== shown || react || queued)) rafId = window.requestAnimationFrame(frame);
  }

  // The stop the page is heading for is on the stage, its text has been up DWELL_MS, and the
  // glide to it is LAND of the way there: a queued stop may go now.
  function landed() {
    var cur = current();
    if (turn || shown !== cur || now() - textAt < DWELL_MS) return false;
    return !drive.on || Math.abs(drive.y - scrollYOf(cur)) <= (1 - LAND) * L.pitch;
  }

  // A wheel or trackpad gesture asks for one stop the way it goes. Nothing moving: it goes now.
  // During a move the same way it is queued (one at most) until the move has landed; the other
  // way it turns back at once.
  function request(d) {
    var cur = current();
    var heading = jumpTo >= 0 && jumpTo !== shown ? (jumpTo > shown ? 1 : -1) : turn ? (turn.to > turn.from ? 1 : -1) : 0;
    if (heading && d !== heading) { queued = 0; glideTo(cur + d); return; }
    if (landed()) { queued = 0; glideTo(cur + d); return; }
    queued = d;
    kick();
  }

  function kick() {
    if (mode === "pinned" && !rafId) rafId = window.requestAnimationFrame(frame);
  }

  // Be on stop s at once: no turn (a change of layout, a focus, a #hash, a restored position).
  function place(s) {
    if (turn && turn.chapter) yawRest = turn.yaw1;
    turn = null;
    queued = 0;
    textAt = -1e9;
    shown = want = clamp(s, 0, stops.length - 1);
    aimGlobe(shown);
    drawText(shown);
    drawFigure(shown, undefined, true);
  }

  // A scroll the script did not own stopped between two rest points: glide on to the next
  // one the way it was going. Small misses (NEAR) are put right either way; outside the
  // stops nothing happens.
  function settle() {
    if (mode !== "pinned" || !dir) return;
    var t = scrolled();
    if (t < 0) return;                                      // the stage is not pinned yet
    var raw = (t - L.lead) / L.pitch, n = stops.length;
    if ((dir > 0 && raw > n - 1 + NEAR) || (dir < 0 && raw < -NEAR)) return;   // leaving the tour
    var s = dir > 0 ? Math.ceil(raw - NEAR) : Math.floor(raw + NEAR);
    var next = nextStop();
    if (dir > 0 && s > next && raw - next < OVER) s = next;
    if (dir < 0 && s < next && next - raw < OVER) s = next;
    s = clamp(s, 0, n - 1);
    if (Math.abs(restAt(s) - t) < 2) return;
    goStop(s, false);
  }

  function onScroll() {
    if (mode !== "pinned") return;
    var y = window.pageYOffset || 0, from = lastY;
    if (Math.abs(y - selfY) <= 2) { lastY = y; kick(); return; }   // a step of the glide
    selfY = NaN;
    // Another scroll during a glide (the end of the browser's own animated wheel scroll from
    // before the tour caught it): the glide carries on from there. A press or a touch stops it.
    if (drive.on) { drive.y = y; lastY = y; kick(); return; }
    if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y; }
    // where this scroll started: the position before its first step
    if (!moving) { origin = (scrolled() - (y - from) - L.lead) / L.pitch; moving = true; }
    kick();
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(function () {
      moving = false;
      settle();
      kick();
    }, IDLE_MS);
  }

  /* ---------- pinned: the glide ---------- */

  // The page's scroll position is moved by a critically damped spring, frame by frame: it
  // starts gently, never overshoots, and a new goal mid-glide (one more notch, a change of
  // mind) carries on from the speed it has. Written with behavior "instant": the site sets
  // scroll-behavior smooth, which would fight it.
  function writeScroll(y) {
    var yy = Math.round(y);
    if (Math.abs(yy - (window.pageYOffset || 0)) < 0.5) return;
    selfY = yy;
    try {
      window.scrollTo({ top: yy, behavior: "instant" });
    } catch (err) {
      window.scrollTo(0, yy);
    }
  }

  // Glide to stop s, and `off` px past its rest point (the give of a nudge too small to turn).
  function glideTo(s, off) {
    if (mode !== "pinned") return;
    jumpTo = clamp(s, 0, stops.length - 1);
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
      jumpTo = -1;                                          // arrived: the scroll position says the same stop
    }
    writeScroll(drive.y);
  }

  function stopDrive() {
    drive.on = false;
    drive.v = 0;
    jumpTo = -1;
    kick();
  }

  /* ---------- pinned: wheel, trackpad and keys ---------- */

  function wheelPx(e, v) { return e.deltaMode === 1 ? v * LINE_PX : e.deltaMode === 2 ? v * L.pinH : v; }

  // A notch of some mice on macOS arrives as an exact multiple of 4.000244140625 px (16385/4096);
  // no trackpad sends that.
  function macNotch(a) {
    var k = a * 4096 / 16385;
    return a >= 4 && Math.abs(k - Math.round(k)) < 1e-7;
  }

  // A column with its own scroll (an entry opened on a short window) keeps the wheel while it can move.
  function scrollsInside(el, d) {
    for (; el && el !== tour && el.nodeType === 1; el = el.parentNode) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      var oy = window.getComputedStyle(el).overflowY;
      if (oy !== "auto" && oy !== "scroll") continue;
      if (d > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  }

  function topY() { return scrollYOf(0); }
  function bottomY() { return scrollYOf(stops.length - 1); }

  // A new wheel gesture: is it the tour's to turn, or the page's own scroll?
  function beginGesture(target, d, t, rearm) {
    var g = { dir: d, own: false, spent: false, locked: false, inner: false, rearm: rearm, pad: 0, tail: false, rose: false, from: 0, sum: 0, n: 0, steps: 0, base: 0,
      t0: t, tLast: t, prev: 0, peak: 0, low: 0, vmax: 0, hist: [] };
    G = g;
    if (scrollsInside(target, d)) { g.inner = true; return; }
    var y = window.pageYOffset || 0;
    g.from = y < topY() - 2 ? -1 : y > bottomY() + 2 ? 1 : 0;
    if (g.from) return;                                       // above or below the tour
    var cur = current();
    if (!drive.on && ((d < 0 && cur === 0) || (d > 0 && cur === stops.length - 1))) return;   // leaving it
    g.own = true;
    g.base = cur;
  }

  // The gesture turns its one stop (now, or queued behind the move going on); the rest of it is spent.
  function commit(g) {
    g.steps = 1;
    lastCommitT = g.tLast;
    lastCommitDir = g.dir;
    request(g.dir);
  }

  // Where a key may send the page, asked for s: at most MAX_LEAD stops from the stop on the stage.
  function lead(s) {
    return clamp(s, shown - MAX_LEAD, shown + MAX_LEAD);
  }

  // px per ms over the gesture's last 100ms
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
    if (mode !== "pinned" || e.ctrlKey || e.defaultPrevented) return;       // ctrl: a pinch to zoom
    var dy = wheelPx(e, e.deltaY), dx = wheelPx(e, e.deltaX);
    if (!dy || Math.abs(dx) > Math.abs(dy)) return;
    var t = e.timeStamp || now(), d = dy > 0 ? 1 : -1, a = Math.abs(dy);
    var gap = G ? t - G.tLast : Infinity;
    // A trackpad stream may stall for a long frame (a chapter turn, a globe waking): its next
    // delta, however big, is still the same gesture as long as it comes within PAD_GAP.
    var fresh = !G || gap > (G.pad >= 3 ? PAD_GAP : WHEEL_GAP) || d !== G.dir;
    // A notch: a wheel in lines or pages, a macOS notch, or a big pixel delta that starts a
    // gesture or repeats the last one exactly after a pause (a trackpad's deltas vary, also
    // when the browser merges several of them into one late event).
    // A stream resuming the same way soon after a trackpad stream that turned may be its inertia
    // after a long stall (TAIL_MS): its first big delta is no notch, and it turns only once it climbs.
    var tail = fresh && e.deltaMode === 0 && !macNotch(a) && padEnd && padEnd.dir === d && t - padEnd.t < TAIL_MS;
    var notch = e.deltaMode !== 0 || macNotch(a) ||
      (a >= NOTCH_PX && ((fresh && !tail) || (!fresh && gap > 40 && Math.abs(a - G.prev) < 0.5)));
    // A trackpad's inertia decays; a delta that climbs back to twice the lowest since the peak
    // (a new swipe ramping up, which can start small) is a new swipe.
    var rearm = !!(G && G.own && G.steps && !notch && d === G.dir && gap <= WHEEL_GAP &&
      G.low < G.peak * 0.5 && a >= Math.max(REARM_PX, G.low * 2 + 4));
    if (fresh || rearm) {
      beginGesture(e.target, d, t, rearm);
      G.tail = !!tail;
    }
    var g = G;
    if (g.tail && g.n && a > g.prev * 1.25 + 2) g.rose = true;    // climbing: a new swipe, not a stalled tail
    g.n++;
    g.sum += a;
    g.tLast = t;
    if (a >= g.peak) g.peak = g.low = a;
    else g.low = Math.min(g.low, a);
    g.hist.push(t, a);
    g.vmax = Math.max(g.vmax, speedOf(g, t));
    window.clearTimeout(gestureTimer);
    if (!notch) g.pad++;
    gestureTimer = window.setTimeout(endGesture, g.pad >= 3 ? PAD_GAP : WHEEL_GAP);

    if (!g.own) {
      // The page's own scroll. If it would run into the tour, or has (the browser animates a
      // wheel's scroll between events), the tour catches it on its first (or last) stop, and
      // the rest of the gesture (a trackpad's inertia) is spent there.
      var y = window.pageYOffset || 0, top = topY(), bottom = bottomY();
      if (!g.inner && ((d > 0 && g.from < 0 && y + a >= top - 1 && y <= bottom) || (d < 0 && g.from > 0 && y - a <= bottom + 1 && y >= top))) {
        e.preventDefault();
        g.own = true;
        g.spent = true;
        glideTo(d > 0 ? 0 : stops.length - 1);
      }
      g.prev = a;
      return;
    }

    e.preventDefault();
    g.prev = a;
    if (g.spent) return;                                      // the inertia of a turn already made
    if (g.steps) return;                                      // one stop per gesture: the rest of it is spent
    if (notch) {
      // the first notch turns the stop; a notch right after a turn the same way (NOTCH_LOCK,
      // also across a short pause) is the same notch
      if (t - lastCommitT >= NOTCH_LOCK || d !== lastCommitDir) commit(g);
      else g.locked = true;
    } else if (enough(g, t) && (!g.tail || g.rose)) {
      // a new swipe out of the last one's inertia: only once it moves like a swipe (a burst of
      // merged tail events is slow) and not too soon after the last turn
      if (!g.rearm || (g.vmax >= REARM_V && t - lastCommitT >= REARM_MS)) commit(g);
    } else if (!g.rearm && !g.tail && !queued && landed()) {
      glideTo(g.base, d * Math.min(BAND_MAX, g.sum * BAND));   // gives a little, eases back at the end
    }
  }

  // Far enough to turn a page: COMMIT_PX if quick, COMMIT_SLOW of a pitch if slow.
  function enough(g, t) {
    return g.sum >= COMMIT_PX && (g.sum >= COMMIT_SLOW * L.pitch || speedOf(g, t) >= QUICK);
  }

  // The gesture is over. A nudge that turned nothing eases back to its rest point; a lone
  // small event is a wheel notch that reports little, and turns one page; a new swipe that
  // ended before REARM_MS turns its page now.
  function endGesture() {
    var g = G;
    G = null;
    if (g && g.own && g.pad >= 3 && (g.steps || g.spent || g.tail)) padEnd = { dir: g.dir, t: g.tLast };
    else if (g) padEnd = null;
    if (!g || !g.own || g.spent || g.steps || g.locked || mode !== "pinned") return;
    if ((g.n === 1 && g.sum >= 4 && !g.rearm && !g.tail) || (g.rearm && g.vmax >= REARM_V && enough(g, g.tLast))) commit(g);
    else if (!queued && landed()) glideTo(current());
  }

  // Page Down, Space, the arrows: one stop each (a held key at most one per 220ms). Into the
  // tour from just above or below, the first or last stop; out of it, the page's own scroll.
  function onKey(e) {
    if (mode !== "pinned" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key, d = 0, line = k === "ArrowDown" || k === "ArrowUp";
    if (k === "PageDown" || k === "ArrowDown" || (k === " " && !e.shiftKey)) d = 1;
    else if (k === "PageUp" || k === "ArrowUp" || (k === " " && e.shiftKey)) d = -1;
    if (!d || (e.shiftKey && k !== " ")) return;
    var tg = e.target && e.target.closest ? e.target : null;
    if (tg && tg.closest(k === " " ? "input, textarea, select, button, summary, [contenteditable], [role='button']" :
      "input, textarea, select, [contenteditable]")) return;
    var y = window.pageYOffset || 0, top = topY(), bottom = bottomY();
    if (y < top - 2 || y > bottom + 2) {
      var reach = line ? 40 : (window.innerHeight || 600) * 0.875;
      if ((d > 0 && y < top && y + reach >= top - 1) || (d < 0 && y > bottom && y - reach <= bottom + 1)) {
        e.preventDefault();
        glideTo(d > 0 ? 0 : stops.length - 1);
      }
      return;
    }
    var cur = current();
    if ((d < 0 && cur === 0) || (d > 0 && cur === stops.length - 1)) return;
    e.preventDefault();
    retireHint();
    if (e.repeat && now() - lastCommitT < 220) return;
    lastCommitT = now();
    lastCommitDir = d;
    queued = 0;
    glideTo(lead(cur + d));
  }

  // A touch screen in the pinned layout (a tablet) scrolls natively; a touch, or a press on the
  // page or its scrollbar, stops any glide.
  function onTouch() {
    G = null;
    queued = 0;
    if (drive.on) stopDrive();
  }

  function listenWheel(onOff) {
    if (onOff === wheelOn) return;
    wheelOn = onOff;
    // not passive: a gesture the tour turns must not also scroll the page. Only while pinned.
    if (onOff) window.addEventListener("wheel", onWheel, { passive: false });
    else window.removeEventListener("wheel", onWheel, { passive: false });
  }

  /* ---------- jumping: index links, ticks, the globe, #anchors ---------- */

  function chapterOf(el) {
    var chEl = el && el.closest ? el.closest("[data-chapter]") : null;
    for (var i = 0; chEl && i < chapters.length; i++) if (chapters[i].el === chEl) return i;
    return -1;
  }

  function scrollYOf(s) {
    return Math.round(tour.getBoundingClientRect().top + (window.pageYOffset || 0) - L.top + restAt(s));
  }

  // Go to stop s: a glide (only the destination is drawn on the way), or at once.
  function goStop(s, instant) {
    if (mode !== "pinned" || s < 0 || s >= stops.length) return;
    queued = 0;
    if (!instant) { glideTo(s); return; }
    drive.on = false;
    drive.v = 0;
    place(s);
    jumpTo = -1;
    var y = scrollYOf(s);
    selfY = y;
    try {
      window.scrollTo({ top: y, behavior: "instant" });
    } catch (err) {
      window.scrollTo(0, y);
    }
    lastY = frameY = window.pageYOffset || 0;
  }

  function goTo(ci, si, instant) {
    var ch = chapters[ci];
    if (!ch) return;
    goStop(ch.first + (si >= 0 && si < ch.steps.length ? si : 0), instant);
  }

  function onClick(e) {
    if (mode !== "pinned" || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var t = e.target && e.target.closest ? e.target : null;
    var tick = t && t.closest("[data-tour-stop]");
    if (tick) {
      e.preventDefault();
      goStop(parseInt(tick.getAttribute("data-tour-stop"), 10), false);
      return;
    }
    var a = t && t.closest("[data-tour-link]");
    if (!a) return;                                         // stacked: the link is a plain jump to the id
    var id = a.getAttribute("data-tour-link"), ci = -1;
    for (var i = 0; i < chapters.length; i++) if (chapters[i].id === id) ci = i;
    if (ci < 0) return;
    e.preventDefault();
    goTo(ci, -1, false);
    var h = chapters[ci].title;
    if (h && h.focus) {                                     // so the next Tab goes into that chapter
      skipFocus = true;
      try { h.focus({ preventScroll: true }); } catch (err) { /* older browsers: focus stays on the link */ }
      skipFocus = false;
    }
  }

  // Tabbing into something that is not showing brings it up: its stop, or for the parts of a
  // chapter outside its stops (the stop indicator, the globe) the chapter, on its first stop.
  function onFocusIn(e) {
    if (mode !== "pinned" || skipFocus) return;
    var ci = chapterOf(e.target);
    if (ci < 0) return;
    var ch = chapters[ci], si = -1;
    var stepEl = e.target.closest(ch.cities ? ".tc-file" : "[data-step]"), i;
    for (i = 0; stepEl && i < ch.steps.length; i++) if (ch.steps[i].el === stepEl) si = i;
    // the trips globe: the stop that shows it
    if (si < 0 && !ch.cities && ch.globe >= 0 && globes[ch.globe].root.contains(e.target)) {
      for (i = 0; i < ch.steps.length && si < 0; i++) if (ch.steps[i].globe >= 0) si = i;
    }
    var cur = stops[turn ? turn.to : shown];
    if (cur.ci === ci && (si < 0 || si === cur.si)) return;
    goTo(ci, si < 0 ? (cur.ci === ci ? cur.si : 0) : si, true);
  }

  // A city picked on the Cities globe itself (arrow keys, a pin, a throw that settles on one).
  function onGlobeSelect(e) {
    var d = e.detail || {};
    if (mode !== "pinned" || (d.source !== "user" && d.source !== "throw")) return;
    var ch = chapters[chapterOf(e.target)];
    if (!ch || !ch.cities) return;
    for (var j = 0; j < ch.steps.length; j++) {
      if (ch.steps[j].city === d.slug && ch.steps[j].stop !== (turn ? turn.to : shown)) goStop(ch.steps[j].stop, false);
    }
  }

  function fromHash() {
    if (mode !== "pinned") return;
    var id = "";
    try { id = decodeURIComponent((window.location.hash || "").slice(1)); } catch (err) { return; }
    var el = id ? document.getElementById(id) : null;
    if (!el || !tour.contains(el)) return;
    var ci = el === tour ? 0 : chapterOf(el);
    if (ci >= 0) goTo(ci, -1, true);
  }

  /* ---------- the two layouts ---------- */

  function teardown() {
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    window.clearTimeout(idleTimer);
    window.clearTimeout(gestureTimer);
    listenWheel(false);
    turn = null;
    jumpTo = -1;
    drive.on = false;
    G = null;
    queued = 0;
    react = 0;
    selfY = NaN;
    shown = want = 0;
    clearFlash();
    showHint(false);
    if (fig) { fig.destroy(); fig = null; }
    globes.forEach(function (g, i) {
      if (g.api) { g.api.destroy(); g.api = null; }
      g.on = true;
      write("globe" + i, g.col, "opacity", "");
    });
    bands.forEach(function (b) { b.destroy(); });
    bands = [];
    figOn = false;
    figCanvas.removeAttribute("aria-hidden");
    figCanvas.setAttribute("tabindex", "0");
    write("fig", figStage, "opacity", "");
    drawn = { chapter: -1, shown: null, past: null, steps: {} };
    chapters.forEach(function (ch, i) {
      setClass(ch.el, "is-current", i === 0);
      setClass(ch.el, "is-past", false);
      setClass(ch.el, "is-parked", false);
      ch.steps.forEach(function (st, j) {
        if (!ch.cities) setClass(st.el, "is-current", j === 0);
        setClass(st.el, "is-past", false);
      });
      if (ch.link) {
        ch.link.removeAttribute("aria-current");
        ch.link.style.removeProperty("--p");
        ch.tick = null;
      }
    });
    placePagers(false);
    clearTrack();
  }

  // Is there room for the pinned layout in this window? Tried on the real thing: the class
  // goes on <html>, the boxes are measured, and the class comes off again if the text does
  // not fit. No engine is touched, so a window dragged through tight sizes costs nothing.
  function roomToPin() {
    var was = docEl.classList.contains("tour-on");
    docEl.classList.add("tour-on");
    placePagers(true);
    measure();
    var ok = fits();
    if (!ok && !was) {
      docEl.classList.remove("tour-on");
      placePagers(false);
      clearTrack();
    }
    return ok;
  }

  // The chapter the reader is in, so a change of layout does not drop them somewhere else.
  // -1 while the top of the tour is still below the nav (the page above it does not change).
  function chapterInView() {
    var top = nav ? nav.offsetHeight : 58;
    var r = tour.getBoundingClientRect();
    if (r.top > top || r.bottom <= top) return -1;
    if (mode === "pinned") return stops[turn ? turn.to : shown].ci;
    var line = top + ((window.innerHeight || 1) - top) * 0.35;
    var best = -1, bestTop = -Infinity;                     // the lowest chapter that starts above the line
    for (var i = 0; i < chapters.length; i++) {
      var at = chapters[i].el.getBoundingClientRect().top;
      if (at <= line && at > bestTop) { best = i; bestTop = at; }
    }
    return best;
  }

  // The order of the chapters on the page. Pinned: the markup's. Stacked: the chapter marked
  // data-tour-lead first. The sections and the index links are moved (so the tab order is
  // the order seen) and the numbers are rewritten to count in that order.
  function arrange(stackedLayout) {
    var seq = chapters.slice();
    if (stackedLayout) {
      seq.sort(function (p, q) { return (q.lead ? 1 : 0) - (p.lead ? 1 : 0) || p.index - q.index; });
    }
    var moved = false;
    for (var i = 1; i < seq.length; i++) {
      if (!(seq[i - 1].el.compareDocumentPosition(seq[i].el) & 4)) moved = true;   // 4: follows
    }
    seq.forEach(function (ch, i) {
      var n = two(i);
      var li = ch.link ? ch.link.parentNode : null, ln = ch.link ? ch.link.querySelector(".tour-index-n") : null;
      if (moved) {
        ch.el.parentNode.appendChild(ch.el);
        if (li && li.parentNode) li.parentNode.appendChild(li);
      }
      if (ch.num && ch.num.textContent !== n) ch.num.textContent = n;
      if (ln && ln.textContent !== n) ln.textContent = n;
    });
  }

  // next "pinned": only after roomToPin() said yes. keep: the chapter to stay on, or -1.
  function setMode(next, keep) {
    teardown();
    mode = next;
    setClass(docEl, "tour-on", next === "pinned");
    arrange(next !== "pinned");
    if (next === "pinned") {
      placePagers(true);
      measure();
      // A large pinned stage with a fine pointer gets a denser figure (less see-through);
      // phones, coarse pointers and small stages keep the "auto" count.
      var bigStage = window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
        Math.min(figStage.clientWidth || 0, figStage.clientHeight || 0) >= 500;
      fig = Figure.mount(figCanvas, {
        form: "globe", points: bigStage ? TOUR_POINTS : "auto", scroll: false, gather: false, look: true, autoStart: false,
        padTop: PAD_TOP, padBottom: PAD_BOTTOM, stage: figStage, onForm: labelCanvas
      });
      showFigure(false);
      globes.forEach(function (g) { g.api = Globe.mount(g.root, globeOptions(g.root)); });
      measure();                                            // the globes are laid out now: note where they sit
      lastY = frameY = window.pageYOffset || 0;
      listenWheel(true);
      if (keep >= 0) goTo(keep, -1, true);
      else place(wanted());
      frame();
    } else {
      // A band is a small stage. "auto" cannot tell: Figure counts its points before the
      // stage is shown, when the canvas still has no size. So the small-stage counts are given here.
      var light = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 700;
      bandCanvases.forEach(function (c) {
        var b = Figure.mount(c, { form: c.getAttribute("data-figure"), gather: "enter", points: light ? 1100 : 1800 });
        if (b) bands.push(b);
      });
      // Stacked, only Cities keeps its globe; the other chapters have their band (styles/scene-home.css).
      globes.forEach(function (g) { if (g.chapter.cities) g.api = Globe.mount(g.root, globeOptions(g.root)); });
      if (keep >= 0) {
        var navH = nav ? nav.offsetHeight : 58;
        var at = chapters[keep].head || chapters[keep].el;
        var y = Math.max(0, Math.round(at.getBoundingClientRect().top + (window.pageYOffset || 0) - navH - 16));
        try {
          window.scrollTo({ top: y, behavior: "instant" });
        } catch (err) {
          window.scrollTo(0, y);
        }
      }
    }
  }

  // Pick the layout for the window as it is now; in the pinned one, re-measure and stay on
  // the stop on the stage (the track's length follows the window, so the same stop moves).
  function refresh() {
    if (dead) return;
    var key = sizeKey();
    if (tightKey !== key) tightKey = "";
    var keep = mode ? chapterInView() : -1;                 // read before any layout is tried
    var at = mode === "pinned" ? (turn ? turn.to : shown) : -1;
    var inside = keep >= 0;
    var next = "stacked";
    if (!reduced() && mqPin.matches && !tightKey) {
      if (roomToPin()) next = "pinned";
      else tightKey = key;
    }
    if (next !== mode) setMode(next, keep);
    else if (mode === "pinned") {
      measure();
      if (inside && at >= 0) goStop(at, true);
      else place(wanted());
      frame();
    }
  }

  function onResize() {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(function () { resizeRaf = 0; refresh(); });
  }

  /* ---------- listeners ---------- */

  var undo = [];
  function on(target, type, fn, o) {
    target.addEventListener(type, fn, o);
    undo.push(function () { target.removeEventListener(type, fn, o); });
  }
  function onMedia(mq, fn) {
    if (mq.addEventListener) { mq.addEventListener("change", fn); undo.push(function () { mq.removeEventListener("change", fn); }); }
    else if (mq.addListener) { mq.addListener(fn); undo.push(function () { mq.removeListener(fn); }); }
  }

  on(window, "scroll", onScroll, { passive: true });
  on(window, "resize", onResize, { passive: true });
  on(window, "touchstart", onTouch, { passive: true });
  on(window, "pointerdown", onTouch, { passive: true });
  on(window, "keydown", onKey);
  on(window, "load", function () { tightKey = ""; refresh(); fromHash(); });   // images and fonts are in: fit again
  on(window, "hashchange", fromHash);
  on(tour, "click", onClick);
  on(tour, "focusin", onFocusIn);
  on(tour, "globe:select", onGlobeSelect);
  onMedia(mqPin, onResize);
  onMedia(mqReduce, refresh);
  var mo = null;
  if ("MutationObserver" in window) {
    mo = new MutationObserver(refresh);                     // the theme lab's reduce-motion switch
    mo.observe(docEl, { attributes: true, attributeFilter: ["data-reduce-motion"] });
  }
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(function () {                 // text heights move when the fonts arrive
      tightKey = "";
      onResize();
    });
  }

  function destroy() {
    if (dead) return;
    teardown();
    arrange(false);
    dead = true;
    mode = null;
    if (resizeRaf) { window.cancelAnimationFrame(resizeRaf); resizeRaf = 0; }
    undo.forEach(function (off) { off(); });
    undo = [];
    if (mo) mo.disconnect();
    docEl.classList.remove("tour-js", "tour-on", "tour-live", "tour-pinned");
  }

  /* ---------- start ---------- */

  docEl.classList.add("tour-js", "tour-live");
  refresh();
  fromHash();

  window.HomeTour = {
    mode: function () { return mode; },
    state: function () {
      return { shown: shown, want: want, turning: !!turn, turnTo: turn ? turn.to : -1, jump: jumpTo,
        gliding: drive.on, queued: queued, react: react, stops: stops.length, top: topY(), bottom: bottomY(),
        chapter: stops[shown] ? chapters[stops[shown].ci].id : null, step: stops[shown] ? stops[shown].si : -1,
        pitch: L.pitch, pinned: docEl.classList.contains("tour-pinned") };
    },
    refresh: refresh,
    jump: function (s) { goStop(s, true); },
    goTo: function (id, step) {
      for (var i = 0; i < chapters.length; i++) if (chapters[i].id === id) goTo(i, step == null ? -1 : step, false);
    },
    destroy: destroy
  };
})();
