/* Figure: one object, many forms. A reusable 3D stage.

   A cloud of a few thousand points that holds one shape at a time, built from Rohan's own
   work and life: a candlestick chart, a capital structure, a risk distribution, buildings,
   a phone, an assistant chat, a bookshelf, the CERN beamline, a bike dynamo, a type grid,
   a camera, the Eiffel Tower, a globe of three cities, a notebook, a mountain with a camp,
   the Pacific Crest Trail, a globe of the photo trips; and, from assets/js/forms/*.js
   (loaded right after this file), the Eldridge Acre building site, a Trojan rider on a horse
   and California in raised relief.
   Every point has its own spring toward a slot in the current shape, so a change of shape
   is a swarm reorganizing. No libraries. Canvas 2D, hand-written math.

   WHERE IT IS ALLOWED (DESIGN.md, "3D scenes"): large, beside content, inside the Home tour,
   the Photography head and the Journal, plus the Playground. Never on Experience, never as
   a floating panel or chip, never on every page.

   LOADING. A page opts in with front matter; _includes/head.html then adds styles/figure.css
   and _includes/scripts.html adds this file with defer, before the page's own `scripts`:

       scenes: ["figure"]             # or ["figure", "globe"] to add assets/js/globe.js too
       scripts: ["/assets/js/my-scene.js?v=20261211a"]

   MARKUP. A canvas sized by CSS; anything it shows must also be real text on the page.

       <div class="figure-stage">
         <canvas class="figure-canvas" data-figure="camera" aria-label="Camera, a 3D figure of dots"></canvas>
       </div>

   A canvas[data-figure] is mounted on its own when the page is parsed. Attributes:
   data-figure="<slug>" (first form), data-figure-points="auto|<n>", data-figure-static
   (no drag, no pointer push), data-figure-look (leans toward the pointer anywhere on the
   page), data-figure-gather="enter|none", data-figure-manual (a scene script mounts it).

   API.

       var fig = Figure.mount(canvas, options)   // the same controller if already mounted
       Figure.get(canvas)                        // controller or null
       Figure.forms                              // every slug, in _data/forms.yml order
       Figure.has(slug)
       Figure.mountAll(root)                     // mount canvas[data-figure] under root

   options (all optional):
       form         first form, a slug from _data/forms.yml (default: data-figure, else "chart")
       points       "auto" (default: 3600 on a large stage with a fine pointer, 2200 on phones
                    and coarse pointers, 1800 / 1100 on stages under 320px) or a number
       interactive  true (default): drag to turn, throw to spin, the pointer pushes the dots (as
                    much as the form's push allows), left and right arrows turn it when the
                    canvas has focus (give it tabindex="0")
       look         false: lean toward the pointer anywhere on the page
       scroll       true (default): page scroll sends a little wind through the points and a
                    small turn. Set false when a scene drives the turn itself with setYaw.
       gather       true (default): the first time it shows, the points gather from a scatter.
                    "enter": every time it scrolls into view. false: it is simply there.
       labels       true (default): city names on the globe form, and hover labels (a mark with
                    hover: true is drawn only while the pointer is within about 28px of it)
       autoStart    true (default). false: nothing animates until start().
       padTop, padBottom   px (number or function) kept free of the figure, for captions
       stage        element that gets .is-live once mounted (default: closest .figure-stage)
       keyTarget    element that takes the arrow keys (default: the canvas)
       label        aria-label, set only if the canvas has none
       onForm(slug, previousSlug), onKey(event) -> true when handled

   controller:
       setForm(slug, { instant, turn })   morph to a form (one full turn unless turn: <radians>);
                                          instant, or any time the loop is not running, it is
                                          simply in the new form. Returns false for an unknown slug.
       getForm()                          current slug
       setYaw(radians, { instant })       turn offset from the resting view, for scroll-driven
       setPitch(radians)                  rotation; the points feel it (lag, fling). setPitch
                                          raises the camera from the form's resting elevation,
                                          held inside the form's range (see TURNING)
       turnBy(radians)                    a nudge that eases back; 2 * Math.PI is one full turn
       spin(radiansPerSecond)             a throw
       burst(amount)                      0..1: loosen the cloud and hold it there (1 = fully
                                          apart, no wireframe, and wider than the fit: give the
                                          canvas room or shrink with setView); burst(0) gathers it
       puff(strength)                     one short breath, as at a change of form
       scatter()                          start from scattered dots and gather
       setView({ scale, x, y }, { instant })   size and place inside the canvas: scale 1 is the
                                          fit, x / y are fractions of the canvas from its middle
       setInteractive(bool), isInteractive()
       setPoints(n | "auto"), getPoints()
       start(), stop(), isRunning(), isReduced(), measure(), retheme(), destroy()
       canvas

   events on the canvas (they bubble):
       "figure:form"  detail { slug, previous }
       "figure:run"   detail { running }

   TURNING (per form, in LIB or a Figure.register def). Every form is a turntable: it stands on
   its own ground, its builder's +y up (bake: { yaw, roll, scale, center } orients it; a pitch
   only to stand a form up that was built lying down, as the pct map is), and the camera orbits.
       view: { rest, min, max }   the camera's elevation above the ground plane, in degrees.
                                  A vertical drag moves it inside min..max (min is never below
                                  0); it eases back to rest when idle. The yaw (drag, throw,
                                  arrows, setYaw) turns about the up axis and is unbounded.
       turntable: false           the globes: a free tilt, as before (no range, no ground)
       push: 0..1                 how much the pointer moves the dots: 0 for true-to-life models,
                                  about 0.25 for the abstract data forms, 0.5 for the globes
       rigid: bool                (default: push is 0) turns as one solid piece: no lag or fling
                                  when spun, no scroll wind, and a burst() under 0.25 (a scene's
                                  scroll lean) leaves it gathered; a hand-over still parts it
       occluders: [{ x0, y0, z0, x1, y1, z1 }, ...]   boxes in the builder's coordinates that
                                  are solid: dots and lines behind them (as seen from the
                                  camera) are hidden and their faces drawn in a shade of the
                                  background. Opt-in, for buildings; a few boxes cost well under
                                  a millisecond at 8000 points.

   IT LOOKS AFTER ITSELF. Resize and device pixel ratio (capped at 2); colors re-read from the
   site tokens when the theme or mode changes; the first form is built only when the stage
   comes within half a screen of the viewport; the loop runs only while the canvas is on
   screen in a visible tab; under prefers-reduced-motion or html[data-reduce-motion] it draws
   one still frame of the settled form and every change is instant (setYaw, burst, setView
   easing and scroll are ignored). Any number of figures can be mounted on one page.

   This file: 1. Shapes (primitives sampled into points, each form with a little life of its
   own). 2. Engine (springs, pointer push, drag with inertia, drawing). 3. The public API.
   Labels and links for each form are in _data/forms.yml. */

(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var DEG = Math.PI / 180;
  var SPACING = 22;          // points per unit of line length at full density
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  // Point roles. Each form maps them to theme colors (see PALETTES). COAST is the globe's
  // coastline dots: the INK color a step stronger and a touch larger, the same in every form.
  var INK = 0, ACCENT = 1, HIGH = 2, FAINT = 3, COAST = 4;
  // Roles 5..ROLES-1 are free: a form's palette entries past the first four color them
  // (palette[4] colors role 5, and so on). Drawn like INK.
  var ROLES = 12;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Small seeded generator, so every load builds the same shapes.
  function mulberry(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ============================================================
     1. SHAPES
     ============================================================ */

  // Collects structural points (joined by line segments) and fill samplers
  // (loose points on surfaces). finish() returns exactly N points.
  function Builder(density, seed) {
    this.d = density;
    this.rand = mulberry(seed);
    this.p = [];        // x, y, z
    this.role = [];
    this.pulse = [];    // 0 = steady; otherwise a phase for a travelling highlight
    this.lines = [];    // a, b, role
    this.fills = [];
    this.marks = [];    // labelled points: { i, text, side ("left" / "right", optional: else by screen half),
                        //   hover (optional: true draws it only near the pointer, nearest one wins) }
    this.flows = [];    // moving points: { start, n, speed, fn, phase }
  }

  Builder.prototype.pt = function (x, y, z, role, pulse) {
    this.p.push(x, y, z);
    this.role.push(role || 0);
    this.pulse.push(pulse || 0);
    return this.role.length - 1;
  };

  // A chain of points along fn(t), t in 0..1, joined by line segments.
  // opts: closed, dots (no segments), dense (multiplier), min (segments), pulse (fn(t))
  Builder.prototype.path = function (fn, len, role, opts) {
    opts = opts || {};
    var n = Math.max(opts.min || 2, Math.round(len * SPACING * this.d * (opts.dense || 1)));
    var count = opts.closed ? n : n + 1;
    var first = -1, prev = -1;
    for (var i = 0; i < count; i++) {
      var t = i / n, q = fn(t);
      var idx = this.pt(q[0], q[1], q[2], role, opts.pulse ? opts.pulse(t) : 0);
      if (i === 0) first = idx;
      else if (!opts.dots) this.lines.push(prev, idx, role);
      prev = idx;
    }
    if (opts.closed && !opts.dots) this.lines.push(prev, first, role);
  };

  Builder.prototype.seg = function (a, b, role, opts) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    this.path(function (t) { return [a[0] + dx * t, a[1] + dy * t, a[2] + dz * t]; },
      Math.sqrt(dx * dx + dy * dy + dz * dz), role, opts);
  };

  Builder.prototype.poly = function (pts, role, closed, opts) {
    for (var i = 0; i + 1 < pts.length; i++) this.seg(pts[i], pts[i + 1], role, opts);
    if (closed) this.seg(pts[pts.length - 1], pts[0], role, opts);
  };

  // Circle of radius r around c, in the plane of unit vectors u and v.
  Builder.prototype.circle = function (c, u, v, r, role, opts) {
    opts = opts || {};
    this.path(function (t) {
      var a = t * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      return [c[0] + u[0] * ca + v[0] * sa, c[1] + u[1] * ca + v[1] * sa, c[2] + u[2] * ca + v[2] * sa];
    }, TAU * r, role, { closed: true, dense: opts.dense, min: opts.min || 8, pulse: opts.pulse, dots: opts.dots });
  };

  // Wireframe of eight corners: bottom four in order, then the top four above them.
  Builder.prototype.hull = function (c, role, opts) {
    var e = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
    for (var i = 0; i < e.length; i += 2) this.seg(c[e[i]], c[e[i + 1]], role, opts);
  };

  Builder.prototype.box = function (x0, y0, z0, x1, y1, z1, role, opts) {
    this.hull([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
      [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], role, opts);
  };

  // Loose points. fn(i, n) returns the i-th of n points; weight sets this sampler's share.
  Builder.prototype.fill = function (weight, role, fn) {
    this.fills.push({ w: weight, role: role, fn: fn });
  };

  Builder.prototype.fillBox = function (x0, y0, z0, x1, y1, z1, role, scale) {
    var w = x1 - x0, h = y1 - y0, d = z1 - z0, rand = this.rand;
    var area = [w * h, w * h, w * d, w * d, h * d, h * d];
    var total = 2 * (w * h + w * d + h * d);
    this.fill(total * (scale || 1), role, function () {
      var r = rand() * total, f = 0;
      while (f < 5 && r > area[f]) { r -= area[f]; f++; }
      var u = rand(), v = rand();
      if (f < 2) return [x0 + u * w, y0 + v * h, f === 0 ? z0 : z1];
      if (f < 4) return [x0 + u * w, f === 2 ? y0 : y1, z0 + v * d];
      return [f === 4 ? x0 : x1, y0 + u * h, z0 + v * d];
    });
  };

  // Points that move while the form holds: n points, point k at fn(t, k, n) with
  // t = (phase(k, n) + time * speed) mod 1. This is each form's "life": particle bunches,
  // a turning page, a writing pen. The caller scales n by this.d; phase defaults to k / n.
  Builder.prototype.flow = function (n, role, speed, fn, phase) {
    n = Math.max(1, Math.round(n));
    var start = this.role.length, ph = [];
    for (var k = 0; k < n; k++) {
      var t0 = phase ? phase(k, n) : k / n;
      t0 -= Math.floor(t0);
      var q = fn(t0, k, n);
      this.pt(q[0], q[1], q[2], role, 0);
      ph.push(t0);
    }
    this.flows.push({ start: start, n: n, speed: speed, fn: fn, phase: ph });
  };

  // bake: { yaw, pitch, roll, scale, center } turns the shape to its best resting view.
  Builder.prototype.finish = function (N, bake) {
    var self = this, i, k;
    bake = bake || {};

    // Small screens ask for fewer points: drop the tail (lines that need it go too).
    if (this.role.length > N) {
      this.p.length = N * 3;
      this.role.length = N;
      this.pulse.length = N;
    }

    var left = N - this.role.length;
    if (left > 0) {
      if (!this.fills.length) {
        var have = this.role.length;
        this.fill(1, FAINT, function () {
          var s = ((self.rand() * have) | 0) * 3;
          return [self.p[s], self.p[s + 1], self.p[s + 2]];
        });
      }
      var total = 0, given = 0;
      for (k = 0; k < this.fills.length; k++) total += this.fills[k].w;
      for (k = 0; k < this.fills.length; k++) {
        var f = this.fills[k];
        var n = k === this.fills.length - 1 ? left - given
          : Math.min(left - given, Math.round(left * f.w / total));
        for (i = 0; i < n; i++) {
          var q = f.fn(i, n);
          this.pt(q[0], q[1], q[2], f.role, 0);
        }
        given += n;
      }
    }

    // Center on the bounding box so the shape turns around its middle.
    var P = this.p, cx = 0, cy = 0, cz = 0;
    if (bake.center !== false) {
      var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (i = 0; i < N * 3; i++) {
        if (P[i] < lo[i % 3]) lo[i % 3] = P[i];
        if (P[i] > hi[i % 3]) hi[i % 3] = P[i];
      }
      cx = (lo[0] + hi[0]) / 2; cy = (lo[1] + hi[1]) / 2; cz = (lo[2] + hi[2]) / 2;
    }
    var sc = bake.scale || 1;
    var cr = Math.cos(bake.roll || 0), sr = Math.sin(bake.roll || 0);
    var cw = Math.cos(bake.yaw || 0), sw = Math.sin(bake.yaw || 0);
    var cp = Math.cos(bake.pitch || 0), sp = Math.sin(bake.pitch || 0);

    // Sort bottom to top (with a little jitter), so slot i sits at a similar height in
    // every shape and a change of shape flows instead of crossing over itself.
    var baked = new Float32Array(N * 3), keys = new Float32Array(N), order = [];
    for (i = 0; i < N; i++) {
      var x = P[i * 3] - cx, y = P[i * 3 + 1] - cy, z = P[i * 3 + 2] - cz;
      var x1 = x * cr - y * sr, y1 = x * sr + y * cr;           // roll, about z
      var x2 = x1 * cw + z * sw, z2 = -x1 * sw + z * cw;        // yaw, about y
      var y3 = y1 * cp - z2 * sp, z3 = y1 * sp + z2 * cp;       // pitch, about x
      baked[i * 3] = x2 * sc; baked[i * 3 + 1] = y3 * sc; baked[i * 3 + 2] = z3 * sc;
      keys[i] = baked[i * 3 + 1] + (this.rand() - 0.5) * 0.14;
      order.push(i);
    }
    order.sort(function (a, b) { return keys[a] - keys[b]; });

    var pos = new Float32Array(N * 3), role = new Uint8Array(N), pulse = new Float32Array(N);
    var where = new Uint16Array(N);
    for (i = 0; i < N; i++) {
      var o = order[i];
      where[o] = i;
      pos[i * 3] = baked[o * 3]; pos[i * 3 + 1] = baked[o * 3 + 1]; pos[i * 3 + 2] = baked[o * 3 + 2];
      role[i] = this.role[o];
      pulse[i] = this.pulse[o];
    }

    // Line segments, grouped by role, with the squared length past which a segment tears.
    var groups = [];
    for (k = 0; k < ROLES; k++) groups.push([]);
    for (i = 0; i < this.lines.length; i += 3) {
      var a = this.lines[i], b = this.lines[i + 1];
      if (a < N && b < N) groups[this.lines[i + 2]].push(where[a], where[b]);
    }
    var lines = [];
    for (k = 0; k < groups.length; k++) {
      if (!groups[k].length) continue;
      var idx = new Uint16Array(groups[k]), tear = new Float32Array(idx.length / 2);
      for (i = 0; i < idx.length; i += 2) {
        var ia = idx[i] * 3, ib = idx[i + 1] * 3;
        var dx = pos[ia] - pos[ib], dy = pos[ia + 1] - pos[ib + 1], dz = pos[ia + 2] - pos[ib + 2];
        tear[i / 2] = Math.max(dx * dx + dy * dy + dz * dz, 0.0006) * 6;
      }
      lines.push({ role: k, idx: idx, tear: tear });
    }

    var marks = [];
    for (i = 0; i < this.marks.length; i++) {
      if (this.marks[i].i < N) marks.push({ i: where[this.marks[i].i], text: this.marks[i].text, side: this.marks[i].side, hover: !!this.marks[i].hover });
    }

    // Moving points: their slots, and the same turn and scale as the rest of the shape.
    function xf(q, at) {
      var x = q[0] - cx, y = q[1] - cy, z = q[2] - cz;
      var x1 = x * cr - y * sr, y1 = x * sr + y * cr;
      var x2 = x1 * cw + z * sw, z2 = -x1 * sw + z * cw;
      pos[at] = x2 * sc; pos[at + 1] = (y1 * cp - z2 * sp) * sc; pos[at + 2] = (y1 * sp + z2 * cp) * sc;
    }
    var flows = [];
    for (k = 0; k < this.flows.length; k++) {
      var fl = this.flows[k], keep = Math.max(0, Math.min(fl.n, N - fl.start));
      if (!keep) continue;
      var slots = new Uint16Array(keep), phase = new Float32Array(keep);
      for (i = 0; i < keep; i++) { slots[i] = where[fl.start + i]; phase[i] = fl.phase[i]; }
      flows.push({ slots: slots, phase: phase, n: fl.n, speed: fl.speed, fn: fl.fn });
    }

    // The bake as a matrix, baked = M * (p - center), row-major: the occluders use it.
    var M = [];
    [X, Y, Z].forEach(function (e) {
      var x1 = e[0] * cr - e[1] * sr, y1 = e[0] * sr + e[1] * cr;
      var x2 = x1 * cw + e[2] * sw, z2 = -x1 * sw + e[2] * cw;
      M.push([x2 * sc, (y1 * cp - z2 * sp) * sc, (y1 * sp + z2 * cp) * sc]);   // the image of e: a column
    });
    var bakeM = [M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]];

    return { pos: pos, role: role, pulse: pulse, lines: lines, marks: marks, flows: flows, xf: xf,
      bake: { m: bakeM, c: [cx, cy, cz], s: sc } };
  };

  // i-th of n points on a regular lattice over the unit square.
  function lattice(i, n, aspect) {
    var cols = Math.max(1, Math.ceil(Math.sqrt(n * aspect)));
    var rows = Math.max(1, Math.ceil(n / cols));
    return [((i % cols) + 0.5) / cols, (((i / cols) | 0) + 0.5) / rows];
  }

  // Rounded rectangle outline in the plane z, as { fn(t), len }.
  function rrect(cx, cy, w, h, r, z) {
    var sw = w - 2 * r, sh = h - 2 * r, arc = Math.PI * r / 2, len = 2 * (sw + sh) + 4 * arc;
    function fn(t) {
      var s = (((t % 1) + 1) % 1) * len, x, y, a;
      if (s < sw) { x = -sw / 2 + s; y = h / 2; }
      else if ((s -= sw) < arc) { a = s / r; x = sw / 2 + r * Math.sin(a); y = sh / 2 + r * Math.cos(a); }
      else if ((s -= arc) < sh) { x = w / 2; y = sh / 2 - s; }
      else if ((s -= sh) < arc) { a = s / r; x = sw / 2 + r * Math.cos(a); y = -sh / 2 - r * Math.sin(a); }
      else if ((s -= arc) < sw) { x = sw / 2 - s; y = -h / 2; }
      else if ((s -= sw) < arc) { a = s / r; x = -sw / 2 - r * Math.sin(a); y = -sh / 2 - r * Math.cos(a); }
      else if ((s -= arc) < sh) { x = -w / 2; y = -sh / 2 + s; }
      else { a = (s - sh) / r; x = -sw / 2 - r * Math.cos(a); y = sh / 2 + r * Math.sin(a); }
      return [cx + x, cy + y, z];
    }
    return { fn: fn, len: len };
  }

  function insideRrect(x, y, w, h, r) {
    var dx = Math.abs(x) - (w / 2 - r), dy = Math.abs(y) - (h / 2 - r);
    if (dx <= 0 || dy <= 0) return Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2;
    return dx * dx + dy * dy <= r * r;
  }

  // Smooth curve through pts (Catmull-Rom), as fn(t).
  function spline(pts) {
    var last = pts.length - 1;
    return function (t) {
      var f = clamp(t, 0, 1) * last, i = Math.min(last - 1, f | 0), u = f - i;
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(last, i + 2)];
      var out = [0, 0, 0];
      for (var k = 0; k < 3; k++) {
        out[k] = 0.5 * ((2 * p1[k]) + (p2[k] - p0[k]) * u +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u);
      }
      return out;
    };
  }

  // ---- chart: candlestick chart (Home, Experience, finance roles) ----
  function buildChart(B) {
    var floor = -0.88, x0 = -1.08, x1 = 1.08, i;
    // open, close, low, high on a 0..1 scale
    var candles = [[0.10, 0.22, 0.05, 0.27], [0.22, 0.17, 0.12, 0.26], [0.17, 0.33, 0.15, 0.37],
      [0.33, 0.29, 0.22, 0.40], [0.29, 0.47, 0.27, 0.52], [0.47, 0.41, 0.35, 0.55],
      [0.41, 0.60, 0.38, 0.64], [0.60, 0.55, 0.48, 0.69], [0.55, 0.76, 0.52, 0.82],
      [0.76, 0.71, 0.63, 0.86], [0.71, 0.92, 0.68, 0.98]];
    function py(v) { return floor + 0.12 + v * 1.72; }

    B.seg([x0, floor, 0], [x1, floor, 0], FAINT);
    B.seg([x0, floor, 0], [x0, py(1.03), 0], FAINT);
    for (i = 1; i <= 4; i++) {
      B.seg([x0, py(i * 0.25), 0], [x1, py(i * 0.25), 0], FAINT, { dots: true, dense: 0.7 });
    }

    var hw = 0.055, trend = [];
    for (i = 0; i < candles.length; i++) {
      var c = candles[i], x = -0.925 + i * 0.185, up = c[1] >= c[0];
      var lo = py(Math.min(c[0], c[1])), hi = py(Math.max(c[0], c[1])), role = up ? ACCENT : INK;
      B.box(x - hw, lo, -hw, x + hw, hi, hw, role);
      B.seg([x, py(c[2]), 0], [x, lo, 0], role, { min: 1 });
      B.seg([x, hi, 0], [x, py(c[3]), 0], role, { min: 1 });
      B.fillBox(x - hw, lo, -hw, x + hw, hi, hw, role, up ? 3 : 1.2);

      // volume bar on a row behind the candles
      var vol = 0.1 + Math.abs(c[1] - c[0]) * 2.2 + (i % 3) * 0.05;
      B.box(x - hw, floor, -0.62 - hw, x + hw, floor + vol, -0.62 + hw, FAINT);
      B.fillBox(x - hw, floor, -0.62 - hw, x + hw, floor + vol, -0.62 + hw, FAINT, 0.6);

      // three-candle average of the close, drawn in front
      var sum = 0, cnt = 0;
      for (var k = Math.max(0, i - 2); k <= i; k++) { sum += candles[k][1]; cnt++; }
      trend.push([x, py(sum / cnt) - 0.06, 0.2]);
    }
    B.path(spline(trend), 2.3, HIGH, { dense: 1.7, pulse: function (t) { return 0.05 + t * 0.9; } });

    B.fill(1.25, FAINT, function (n, of) {
      var uv = lattice(n, of, 1.85);
      return [x0 + uv[0] * (x1 - x0), floor, -0.84 + uv[1] * 1.16];
    });
  }

  // ---- phone: a phone running one app (Projects) ----
  function buildPhone(B) {
    var W = 1.02, H = 2.08, D = 0.12, zf = D / 2, zb = -D / 2, rand = B.rand, i;
    var body = rrect(0, 0, W, H, 0.18, zf), back = rrect(0, 0, W, H, 0.18, zb);
    B.path(body.fn, body.len, INK, { closed: true });
    B.path(back.fn, back.len, INK, { closed: true });
    for (i = 0; i < 20; i++) B.seg(body.fn(i / 20), back.fn(i / 20), INK, { min: 1 });

    var scr = rrect(0, 0, W - 0.1, H - 0.1, 0.14, zf + 0.004);
    B.path(scr.fn, scr.len, FAINT, { closed: true });
    var island = rrect(0, H / 2 - 0.14, 0.26, 0.07, 0.034, zf + 0.008);
    B.path(island.fn, island.len, INK, { closed: true, min: 10 });

    // the app: a title, a card with a small chart, four rows, a tab bar
    var zu = zf + 0.012;
    B.seg([-0.36, 0.74, zu], [0.0, 0.74, zu], ACCENT, { dense: 1.5 });
    B.seg([-0.36, 0.66, zu], [-0.14, 0.66, zu], FAINT);
    var card = rrect(0, 0.37, 0.76, 0.38, 0.06, zu);
    B.path(card.fn, card.len, ACCENT, { closed: true });
    B.path(spline([[-0.29, 0.27, zu], [-0.17, 0.33, zu], [-0.07, 0.29, zu], [0.05, 0.40, zu],
      [0.16, 0.37, zu], [0.29, 0.47, zu]]), 0.7, HIGH, { dense: 1.6, pulse: function (t) { return 0.05 + t * 0.9; } });

    var widths = [0.46, 0.34, 0.5, 0.28];
    for (i = 0; i < 4; i++) {
      var y = 0.04 - i * 0.2;
      B.circle([-0.31, y, zu], X, Y, 0.042, i < 2 ? ACCENT : INK);
      if (i < 2) B.pt(-0.31, y, zu, HIGH);
      B.seg([-0.2, y + 0.022, zu], [-0.2 + widths[i], y + 0.022, zu], INK);
      B.seg([-0.2, y - 0.034, zu], [-0.2 + widths[i] * 0.55, y - 0.034, zu], FAINT);
    }
    B.seg([-0.42, -0.76, zu], [0.42, -0.76, zu], FAINT, { dots: true });
    for (i = 0; i < 4; i++) B.circle([-0.3 + i * 0.2, -0.85, zu], X, Y, 0.032, i === 0 ? ACCENT : INK, { min: 7 });
    B.seg([-0.15, -0.97, zu], [0.15, -0.97, zu], INK);

    // camera bump on the back
    var bump = rrect(0.22, 0.7, 0.38, 0.38, 0.09, zb - 0.008);
    B.path(bump.fn, bump.len, FAINT, { closed: true });
    B.circle([0.14, 0.78, zb - 0.012], X, Y, 0.075, FAINT);
    B.circle([0.3, 0.62, zb - 0.012], X, Y, 0.075, FAINT);

    B.fill(1.7, FAINT, function () {           // back plate
      for (var tries = 0; tries < 20; tries++) {
        var x = (rand() - 0.5) * W, y = (rand() - 0.5) * H;
        if (insideRrect(x, y, W, H, 0.18)) return [x, y, zb];
      }
      return [0, 0, zb];
    });
    B.fill(0.8, INK, function () {             // side band
      var q = body.fn(rand());
      return [q[0], q[1], zb + rand() * D];
    });
    B.fill(1.0, FAINT, function (n, of) {      // glass
      var uv = lattice(n, of, W / H), x = (uv[0] - 0.5) * (W - 0.12), y = (uv[1] - 0.5) * (H - 0.12);
      if (!insideRrect(x, y, W - 0.1, H - 0.1, 0.14)) { x *= 0.93; y *= 0.97; }
      return [x, y, zf];
    });
  }

  // ---- camera: photography ----
  function buildCamera(B) {
    var rand = B.rand, i;
    var x0 = -0.8, x1 = 0.8, y0 = -0.5, y1 = 0.42, z0 = -0.26, z1 = 0.26;
    B.box(x0, y0, z0, x1, y1, z1, INK);
    B.box(x0, y0, z1, -0.5, y1 - 0.06, 0.44, INK);                       // grip
    B.hull([[-0.22, y1, -0.2], [0.46, y1, -0.2], [0.46, y1, 0.22], [-0.22, y1, 0.22],
      [-0.08, 0.7, -0.12], [0.32, 0.7, -0.12], [0.32, 0.7, 0.14], [-0.08, 0.7, 0.14]], INK); // prism
    B.poly([[0.02, 0.705, -0.08], [0.22, 0.705, -0.08], [0.22, 0.705, 0.07], [0.02, 0.705, 0.07]], FAINT, true, { min: 1 });

    // lens: rings along z, struts between them, glass at the front
    var lx = 0.12, ly = -0.04, zs = [0.26, 0.42, 0.58, 0.74];
    B.circle([lx, ly, z1 + 0.004], X, Y, 0.45, INK);
    for (i = 0; i < zs.length; i++) B.circle([lx, ly, zs[i]], X, Y, 0.4, INK);
    B.circle([lx, ly, 0.86], X, Y, 0.4, INK);
    B.circle([lx, ly, 0.9], X, Y, 0.42, ACCENT, { dense: 1.5 });
    for (i = 0; i < 12; i++) {
      var a = i / 12 * TAU;
      B.seg([lx + Math.cos(a) * 0.4, ly + Math.sin(a) * 0.4, 0.26], [lx + Math.cos(a) * 0.4, ly + Math.sin(a) * 0.4, 0.9], INK, { dense: 0.7 });
    }
    for (i = 0; i < 28; i++) {
      var g = i / 28 * TAU;
      B.seg([lx + Math.cos(g) * 0.415, ly + Math.sin(g) * 0.415, 0.46], [lx + Math.cos(g) * 0.415, ly + Math.sin(g) * 0.415, 0.56], FAINT, { min: 1 });
    }
    B.circle([lx, ly, 0.88], X, Y, 0.31, ACCENT, { pulse: function (t) { return 0.05 + t * 0.9; } });
    B.circle([lx, ly, 0.87], X, Y, 0.19, ACCENT);
    B.circle([lx, ly, 0.86], X, Y, 0.08, HIGH);

    B.circle([-0.65, y1 - 0.03, 0.36], X, Z, 0.06, HIGH);                // shutter button
    B.pt(-0.65, y1 - 0.03, 0.36, HIGH);
    B.circle([0.64, y1, 0], X, Z, 0.11, INK);                            // mode dial
    B.circle([0.64, y1 + 0.08, 0], X, Z, 0.11, INK);
    for (i = 0; i < 8; i++) {
      var d = i / 8 * TAU;
      B.seg([0.64 + Math.cos(d) * 0.11, y1, Math.sin(d) * 0.11], [0.64 + Math.cos(d) * 0.11, y1 + 0.08, Math.sin(d) * 0.11], INK, { min: 1 });
    }
    var lcd = rrect(-0.12, -0.06, 0.84, 0.56, 0.04, z0 - 0.006);         // back screen
    B.path(lcd.fn, lcd.len, FAINT, { closed: true });
    var eye = rrect(0.12, 0.55, 0.26, 0.13, 0.03, -0.205);               // eyepiece
    B.path(eye.fn, eye.len, INK, { closed: true, min: 10 });
    B.circle([-0.3, 0.24, z1 + 0.004], X, Y, 0.04, HIGH, { min: 7 });    // lamp

    B.fillBox(x0, y0, z0, x1, y1, z1, FAINT, 1);
    B.fillBox(x0, y0, z1, -0.5, y1 - 0.06, 0.44, FAINT, 1);
    B.fillBox(-0.15, y1, -0.16, 0.39, 0.7, 0.18, FAINT, 0.6);
    B.fill(TAU * 0.4 * 0.64 * 1.5, INK, function () {                    // barrel
      var t = rand() * TAU;
      return [lx + Math.cos(t) * 0.4, ly + Math.sin(t) * 0.4, 0.26 + rand() * 0.64];
    });
    B.fill(0.5, ACCENT, function (n, of) {                               // glass
      var r = 0.3 * Math.sqrt((n + 0.5) / of), t = n * 2.399963;
      return [lx + Math.cos(t) * r, ly + Math.sin(t) * r, 0.875];
    });
  }

  // ---- eiffel: the Eiffel Tower (Paris) ----
  function buildTower(B) {
    var rand = B.rand, base = -1.12, rise = 2.2, k, f;
    var S = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    var low = [0, 0.05, 0.1, 0.15, 0.19, 0.235, 0.28, 0.33, 0.38];
    var high = [0.38, 0.43, 0.48, 0.535, 0.59, 0.65, 0.71, 0.77, 0.83, 0.9];
    function wid(h) { return 0.03 + 0.6 * Math.pow(1 - h, 3.2); }   // half width at height h (0..1)
    function leg(h) { return wid(h) * 0.42; }                        // width of one leg
    function hy(h) { return base + h * rise; }
    // Corner of leg s at height h; kx / kz = 1 moves it inward by the leg width.
    function corner(s, h, kx, kz) {
      var w = wid(h), l = leg(h);
      return [s[0] * (w - kx * l), hy(h), s[1] * (w - kz * l)];
    }

    // Below the second deck: four separate lattice legs.
    S.forEach(function (s) {
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (c, n) {
        B.path(function (t) { return corner(s, t * 0.38, c[0], c[1]); }, 0.95, n === 3 ? FAINT : INK,
          { dense: n === 0 ? 1 : 0.7 });
      });
      for (k = 0; k + 1 < low.length; k++) {
        var h1 = low[k], h2 = low[k + 1];
        B.seg(corner(s, h1, 0, 0), corner(s, h2, 1, 0), INK, { min: 1, dense: 0.8 });
        B.seg(corner(s, h1, 1, 0), corner(s, h2, 0, 0), INK, { min: 1, dense: 0.8 });
        B.seg(corner(s, h1, 0, 0), corner(s, h2, 0, 1), INK, { min: 1, dense: 0.8 });
        B.seg(corner(s, h1, 0, 1), corner(s, h2, 0, 0), INK, { min: 1, dense: 0.8 });
        B.seg(corner(s, h2, 1, 0), corner(s, h2, 1, 1), FAINT, { min: 1 });
        B.seg(corner(s, h2, 0, 1), corner(s, h2, 1, 1), FAINT, { min: 1 });
      }
      // Above it: one column.
      B.path(function (t) { return corner(s, 0.38 + t * 0.52, 0, 0); }, 1.15, INK);
    });
    for (k = 0; k + 1 < high.length; k++) {
      for (f = 0; f < 4; f++) {
        var a = S[f], b = S[(f + 1) % 4];
        B.seg(corner(a, high[k], 0, 0), corner(b, high[k + 1], 0, 0), INK, { min: 1 });
        B.seg(corner(b, high[k], 0, 0), corner(a, high[k + 1], 0, 0), INK, { min: 1 });
        B.seg(corner(a, high[k + 1], 0, 0), corner(b, high[k + 1], 0, 0), INK, { min: 1 });
      }
    }

    // The three decks.
    function deck(h, grow) {
      [0, 0.032].forEach(function (lift) {
        var w = wid(h) * grow + 0.015, y = hy(h) + lift;
        B.poly([[w, y, w], [w, y, -w], [-w, y, -w], [-w, y, w]], ACCENT, true, { dense: 1.2 });
      });
    }
    deck(0.19, 1.1);
    deck(0.38, 1.2);
    deck(0.9, 1.6);

    // The arch between each pair of legs.
    [1, -1].forEach(function (side) {
      [0, 1].forEach(function (axis) {
        B.path(function (t) {
          var th = t * Math.PI, h = 0.02 + 0.15 * Math.sin(th);
          var along = -Math.cos(th) * (wid(h) - leg(h)), face = side * wid(h);
          return axis === 0 ? [along, hy(h), face] : [face, hy(h), along];
        }, 1.3, ACCENT, { dense: 1.2 });
      });
    });

    // Top: cupola and antenna.
    S.forEach(function (s) { B.seg(corner(s, 0.9, 0, 0), [0, hy(0.955), 0], INK, { min: 2 }); });
    B.seg([0, hy(0.955), 0], [0, hy(1), 0], ACCENT, { min: 3 });

    B.fill(2.2, INK, function () {             // leg faces
      var s = S[(rand() * 4) | 0], h = 0.38 * Math.pow(rand(), 1.25), u = rand();
      var o = corner(s, h, 0, 0), i = rand() < 0.5 ? corner(s, h, 1, 0) : corner(s, h, 0, 1);
      return [o[0] + (i[0] - o[0]) * u, o[1], o[2] + (i[2] - o[2]) * u];
    });
    B.fill(1.0, INK, function () {             // column faces
      var n = (rand() * 4) | 0, h = 0.38 + 0.52 * rand(), u = rand();
      var p = corner(S[n], h, 0, 0), q = corner(S[(n + 1) % 4], h, 0, 0);
      return [p[0] + (q[0] - p[0]) * u, p[1], p[2] + (q[2] - p[2]) * u];
    });
    B.fill(1.1, FAINT, function (n, of) {      // ground
      var r = 1.05 * Math.sqrt((n + 0.5) / of), t = n * 2.399963;
      return [Math.cos(t) * r, base, Math.sin(t) * r];
    });
  }

  // ---- globe: Los Angeles, Paris and New York ----
  // Coarse coastlines as longitude, latitude pairs. Enough to read as the continents in dots.
  var LAND = [
    // North and Central America
    [-168, 66, -156, 71, -141, 70, -128, 70, -110, 68, -95, 69, -82, 70, -78, 62, -64, 60, -56, 52,
      -60, 46, -70, 43, -74, 40, -76, 35, -81, 31, -80, 25, -82, 29, -84, 30, -90, 29, -97, 27,
      -97, 22, -94, 18, -90, 21, -87, 21, -88, 16, -83, 11, -78, 8, -80, 7, -85, 10, -92, 14,
      -96, 16, -105, 20, -110, 23, -112, 29, -117, 32.5, -120, 34.5, -124, 40, -124, 48, -130, 54,
      -140, 59.5, -150, 60, -158, 57, -165, 60],
    // Greenland
    [-52, 64, -45, 60, -40, 64, -22, 70, -20, 80, -35, 83.5, -60, 82, -70, 77.5, -55, 70],
    // South America
    [-77, 8, -72, 12, -62, 10.5, -52, 5, -50, 0, -35, -6, -39, -15, -41, -22, -48, -27, -57, -37,
      -65, -42, -66, -48, -69, -54, -74, -52, -73, -40, -71, -30, -70, -18, -76, -14, -81, -5, -80, 1],
    // Africa
    [-17, 15, -17, 21, -13, 27.5, -6, 35.5, 10, 37, 11, 33, 20, 32, 32, 31, 34, 27, 37, 19, 43, 12,
      51, 11.5, 48, 5, 40, -3, 39, -10, 40, -16, 35, -24, 32, -29, 26, -34, 19, -34.5, 15, -27,
      12, -17, 13.5, -9, 9, -1, 9, 4, 4, 6, -4, 5, -8, 4.5, -13, 8.5],
    // Madagascar
    [44, -25, 47, -25, 50, -16, 49, -12, 44, -16, 43.5, -21],
    // Europe and Asia
    [-9, 37, -9, 43, -1.5, 43.5, -4.5, 48.5, 2, 51, 8, 54, 8, 57, 5, 58, 5, 62, 14, 68, 25, 71,
      31, 70, 41, 67, 44, 66, 60, 69, 68, 69, 73, 73, 80, 73, 105, 77.5, 113, 74, 130, 71.5,
      150, 71, 170, 70, 180, 68.5, 180, 65, 177, 62.5, 163, 60, 164, 56, 162, 53, 156.5, 51,
      156, 57, 155, 59.5, 143, 59, 135, 55, 141, 52, 140, 47, 133, 43, 129, 41, 129.5, 35.5,
      126, 34.5, 126, 38, 122, 40, 118, 39, 122, 37, 119, 35, 122, 31, 120, 26, 114, 22.5,
      108.5, 21.5, 106, 19.5, 109, 13, 105, 9, 101, 13, 99.5, 9.5, 103.5, 1.5, 101, 3, 98, 8.5,
      98, 16, 94, 16.5, 92, 21.5, 88.5, 22, 80, 15.5, 80, 13, 77.5, 8, 73, 16, 72.5, 21, 67, 24.5,
      61, 25, 57, 25.5, 59.5, 22.5, 55, 17, 45, 13, 43, 13, 39, 21, 35, 28, 34.5, 31, 36, 36.5,
      30, 36.5, 27, 37, 26, 40, 24, 40.5, 23, 38, 21.5, 37, 19.5, 40.5, 19, 42, 13.5, 45.5,
      12.5, 44, 18, 40, 16, 38, 12.5, 41.7, 10, 44, 7, 43.7, 3.5, 43.3, 3, 41.5, 0, 39,
      -0.5, 37.8, -2, 36.7, -5.5, 36],
    // Great Britain, Ireland, Iceland
    [-5.5, 50, 1.5, 51.2, 0, 53.5, -2, 56, -3, 58.6, -6, 57.5, -5, 54.5, -3, 53.3, -5, 51.7],
    [-10, 52, -6, 52.2, -6, 55, -8, 55.3, -10, 54],
    [-24, 65.5, -22, 64, -14, 64.5, -14, 66, -18, 66.5, -22, 66.3],
    // Japan
    [130, 31.5, 131, 34, 136, 35, 140, 35.5, 142, 39.5, 141.5, 45.3, 145, 43.5, 141, 42,
      139.5, 38, 136, 36.5, 132.5, 35.3, 129.8, 33.3],
    // Australia, New Zealand
    [114, -22, 114, -34, 118, -35, 124, -33, 131, -31.5, 136, -35, 140, -38, 147, -39, 150, -37,
      153.5, -28, 146, -19, 142.5, -11, 141, -17, 136, -12, 131, -12, 126, -14, 122, -18],
    [173, -41, 175, -37, 178, -38, 175, -41.5, 171, -46, 167, -46, 171, -42],
    // Sumatra, Borneo, Java, New Guinea, Philippines
    [95.5, 5.5, 104, -2, 106, -6, 102, -4.5, 97, 1.5],
    [109, 1.5, 117, 7, 118.5, 1, 116, -4, 110, -3],
    [105.5, -6.5, 114.5, -7.5, 114, -8.5, 106, -7.5],
    [131, -1, 141, -2.5, 147, -6, 150, -10.5, 141, -9, 138, -7, 132, -4],
    [120, 14, 122, 18.5, 124, 13, 126, 7, 122, 7],
    // Cuba
    [-85, 22, -80, 23, -74, 20, -78, 20]
  ];
  var LAND_BOX = LAND.map(function (poly) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    for (var i = 0; i < poly.length; i += 2) {
      b[0] = Math.min(b[0], poly[i]); b[1] = Math.min(b[1], poly[i + 1]);
      b[2] = Math.max(b[2], poly[i]); b[3] = Math.max(b[3], poly[i + 1]);
    }
    return b;
  });

  function onLand(lon, lat) {
    if (lat < -77 - 3 * Math.sin(lon * DEG * 3)) return true;    // Antarctica
    for (var p = 0; p < LAND.length; p++) {
      var b = LAND_BOX[p];
      if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
      var poly = LAND[p], inside = false, n = poly.length;
      for (var i = 0, j = n - 2; i < n; j = i, i += 2) {
        var xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
        if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }

  var CITIES = [["Los Angeles", -118.24, 34.05], ["Paris", 2.35, 48.86], ["New York", -74.0, 40.71]];

  function buildGlobe(B) {
    var R = 1.04, LON0 = -60;
    // Longitude LON0 faces the viewer, east to the right.
    function ll(lon, lat, r) {
      var la = lat * DEG, lo = (lon - LON0) * DEG, c = Math.cos(la) * r;
      return [c * Math.sin(lo), Math.sin(la) * r, c * Math.cos(lo)];
    }

    [-60, -30, 0, 30, 60].forEach(function (lat) {
      B.path(function (t) { return ll(t * 360 - 180, lat, R); }, TAU * R * Math.cos(lat * DEG), FAINT,
        { closed: true, dense: 0.3, min: 28 });
    });
    for (var lon = -180; lon < 180; lon += 30) {
      (function (meridian) {
        B.path(function (t) { return ll(meridian, -84 + t * 168, R); }, Math.PI * R * 0.93, FAINT, { dense: 0.3, min: 20 });
      })(lon);
    }

    var unit = CITIES.map(function (c) { return ll(c[1], c[2], 1); });
    CITIES.forEach(function (c, n) {
      var u = unit[n], len = Math.sqrt(u[0] * u[0] + u[2] * u[2]) || 1;
      var e1 = [u[2] / len, 0, -u[0] / len];                                   // east
      var e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
      var at = [u[0] * R * 1.012, u[1] * R * 1.012, u[2] * R * 1.012];
      B.marks.push({ i: B.pt(at[0], at[1], at[2], HIGH), text: c[0].toUpperCase() });
      B.circle(at, e1, e2, 0.05, HIGH, { min: 12 });
      B.circle(at, e1, e2, 0.024, HIGH, { min: 6, dots: true });
    });

    // Great-circle arcs between the cities, lifted off the surface.
    [[0, 2, 0.1], [2, 1, 0.2], [0, 1, 0.32]].forEach(function (arc, n) {
      var a = unit[arc[0]], b = unit[arc[1]];
      var om = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), so = Math.sin(om) || 1;
      B.path(function (t) {
        var ka = Math.sin((1 - t) * om) / so, kb = Math.sin(t * om) / so;
        var r = R * (1.012 + arc[2] * Math.sin(t * Math.PI));
        return [(a[0] * ka + b[0] * kb) * r, (a[1] * ka + b[1] * kb) * r, (a[2] * ka + b[2] * kb) * r];
      }, om * R * (1 + arc[2]), ACCENT, { dense: 2, pulse: function (t) { return 0.05 + t * 0.6 + n * 0.3; } });
    });

    landDots(B, ll, R);
  }

  // Land: the continents as dots on a sphere of radius R, placed by ll(lon, lat, r).
  function landDots(B, ll, R) {
    var i;
    // An even spiral of points over the sphere, kept where it falls on a continent.
    // Dots on a coastline (ocean one spiral step away) are COAST: a touch larger and darker
    // than the interior, so the continents' edges read.
    var land = [], coast = [], K = Math.round(14000 * B.d) + 2000;
    var step = Math.max(1.7, 1.15 * Math.sqrt(4 * Math.PI / K) / DEG);
    for (i = 0; i < K; i++) {
      var y = 1 - 2 * (i + 0.5) / K;
      var lat = Math.asin(y) / DEG, lng = (((i * 2.399963 / DEG) % 360) + 360) % 360 - 180;
      if (onLand(lng, lat)) (onCoast(lng, lat, step) ? coast : land).push(lng, lat);
    }
    function landFill(list) {
      return function (n, of) {
        if (!list.length) {
          var t = B.rand() * TAU, v = B.rand() * 2 - 1, s = Math.sqrt(1 - v * v);
          return [Math.cos(t) * s * R, v * R, Math.sin(t) * s * R];
        }
        var k = Math.min(list.length / 2 - 1, Math.floor((n + 0.5) * (list.length / 2) / of)) * 2;
        return ll(list[k], list[k + 1], R);
      };
    }
    B.fill(coast.length + 1, COAST, landFill(coast));
    B.fill(land.length + 1, INK, landFill(land));
  }

  // ---- trips: the places the photo trips were shot, no arcs ----
  // Name, longitude, latitude, label (null: a dot without its own label).
  var TRIPS = [["Paris", 2.35, 48.86, "PARIS"], ["Provence", 5.04, 43.83, "PROVENCE"],
    ["Vienna", 16.37, 48.21, "VIENNA", "right"], ["Bratislava", 17.11, 48.15, null], ["Budapest", 19.04, 47.5, null],
    ["Amalfi", 14.6, 40.63, "AMALFI"], ["Vietnam", 107.05, 20.95, "VIETNAM"]];

  function buildTrips(B) {
    var R = 1.04, LON0 = 62, TILT = 30 * DEG;
    // Longitude LON0 faces the viewer (tuned on the page with the tour's resting turn: halfway
    // between Paris and Vietnam), east to the right; tilted so about 30N sits mid-face and
    // Europe and Vietnam both read large.
    var ct = Math.cos(TILT), st = Math.sin(TILT);
    function ll(lon, lat, r) {
      var la = lat * DEG, lo = (lon - LON0) * DEG, c = Math.cos(la) * r;
      var x = c * Math.sin(lo), y = Math.sin(la) * r, z = c * Math.cos(lo);
      return [x, y * ct - z * st, y * st + z * ct];
    }

    [-60, -30, 0, 30, 60].forEach(function (lat) {
      B.path(function (t) { return ll(t * 360 - 180, lat, R); }, TAU * R * Math.cos(lat * DEG), FAINT,
        { closed: true, dense: 0.3, min: 28 });
    });
    for (var lon = -180; lon < 180; lon += 30) {
      (function (meridian) {
        B.path(function (t) { return ll(meridian, -84 + t * 168, R); }, Math.PI * R * 0.93, FAINT, { dense: 0.3, min: 20 });
      })(lon);
    }

    TRIPS.forEach(function (c) {
      var u = ll(c[1], c[2], 1);
      var e1 = [ct * u[2] - st * u[1], st * u[0], -ct * u[0]];                // east = tilted up x u
      var len = Math.sqrt(e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2]) || 1;
      e1 = [e1[0] / len, e1[1] / len, e1[2] / len];
      var e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
      var at = [u[0] * R * 1.012, u[1] * R * 1.012, u[2] * R * 1.012];
      var pin = B.pt(at[0], at[1], at[2], HIGH);
      if (c[3]) B.marks.push({ i: pin, text: c[3], side: c[4] });
      B.circle(at, e1, e2, 0.03, HIGH, { min: 10 });        // smaller than the cities': Central Europe is crowded
      B.circle(at, e1, e2, 0.013, HIGH, { min: 5, dots: true });
    });

    landDots(B, ll, R);
  }

  // A land point is on the coast when any of eight neighbours `step` degrees away is ocean.
  function onCoast(lon, lat, step) {
    var dl = step / Math.max(0.2, Math.cos(lat * DEG));
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4, la = lat + step * Math.sin(a), lo = lon + dl * Math.cos(a);
      if (la > 90 || la < -90) continue;
      if (lo > 180) lo -= 360; else if (lo < -180) lo += 360;
      if (!onLand(lo, la)) return true;
    }
    return false;
  }

  // Eight corners of a bar that runs along x from xa to xb, at angle ang around the x axis,
  // from radius r0 to r1, half as wide as hw. Corner order as hull() expects.
  function radialBar(xa, xb, ang, r0, r1, hw) {
    var c = Math.cos(ang), s = Math.sin(ang), out = [];
    [xa, xb].forEach(function (x) {
      [[r0, -hw], [r1, -hw], [r1, hw], [r0, hw]].forEach(function (q) {
        out.push([x, c * q[0] - s * q[1], s * q[0] + c * q[1]]);
      });
    });
    return out;
  }

  // Point on a polyline (list of [x, y, z]) at t in 0..1, by length.
  function along(pts) {
    var lens = [0], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], dz = pts[i][2] - pts[i - 1][2];
      total += Math.sqrt(dx * dx + dy * dy + dz * dz);
      lens.push(total);
    }
    return function (t) {
      var at = clamp(t, 0, 1) * total, k = 1;
      while (k < lens.length - 1 && lens[k] < at) k++;
      var span = lens[k] - lens[k - 1] || 1, u = (at - lens[k - 1]) / span, a = pts[k - 1], b = pts[k];
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    };
  }

  // Small fixed scatter for the k-th point of a cluster: a disk of radius r (golden angle).
  function disk(k, r) {
    var a = k * 2.399963, d = r * Math.sqrt(((k * 0.618034) % 1));
    return [Math.cos(a) * d, Math.sin(a) * d];
  }

  function frac(v) { return v - Math.floor(v); }

  // ---- beamline: CERN Beamline for Schools ----
  // Beam pipe through a dipole and a pair of quadrupoles, onto a target, into a detector.
  // Life: bunches of particles run down the pipe and shower into the detector.
  function buildBeamline(B) {
    var x0 = -1.3, xt = 0.5, xd = 0.78, xe = 1.24, R = 0.06, floor = -0.56, i, k;
    var travel = function (t) { return 0.05 + t * 0.9; };

    for (i = 0; i <= 14; i++) B.circle([x0 + (xd - x0) * i / 14, 0, 0], Y, Z, R, FAINT, { min: 8, dense: 0.7 });
    for (k = 0; k < 4; k++) {
      var a = k * TAU / 4 + TAU / 8;
      B.seg([x0, Math.cos(a) * R, Math.sin(a) * R], [xd, Math.cos(a) * R, Math.sin(a) * R], INK,
        { pulse: k === 0 ? travel : null });
    }

    // dipole: a C-shaped yoke around the pipe
    B.box(-1.02, -0.26, -0.22, -0.72, -0.1, 0.22, ACCENT);
    B.box(-1.02, 0.1, -0.22, -0.72, 0.26, 0.22, ACCENT);
    B.box(-1.02, -0.26, -0.22, -0.72, 0.26, -0.12, ACCENT);
    B.fillBox(-1.02, -0.26, -0.22, -0.72, 0.26, 0.22, ACCENT, 0.35);

    // two quadrupoles: four poles each, between two rings
    [-0.5, -0.2].forEach(function (xq) {
      B.circle([xq - 0.06, 0, 0], Y, Z, 0.2, INK, { min: 16 });
      B.circle([xq + 0.06, 0, 0], Y, Z, 0.2, INK, { min: 16 });
      for (var q = 0; q < 4; q++) B.hull(radialBar(xq - 0.05, xq + 0.05, q * TAU / 4 + TAU / 8, 0.09, 0.19, 0.035), ACCENT, { min: 1 });
    });

    // target plate
    B.box(xt - 0.015, -0.17, -0.17, xt + 0.015, 0.17, 0.17, HIGH, { min: 2 });
    B.fillBox(xt - 0.015, -0.17, -0.17, xt + 0.015, 0.17, 0.17, HIGH, 0.5);

    // detector: an inner and an outer barrel, and an end cap
    for (i = 0; i <= 4; i++) B.circle([xd + (xe - xd) * i / 4, 0, 0], Y, Z, 0.3, INK, { min: 18 });
    for (i = 0; i <= 2; i++) B.circle([xd + (xe - xd) * i / 2, 0, 0], Y, Z, 0.44, FAINT, { min: 22 });
    for (k = 0; k < 10; k++) {
      var b = k * TAU / 10;
      B.seg([xd, Math.cos(b) * 0.3, Math.sin(b) * 0.3], [xe, Math.cos(b) * 0.3, Math.sin(b) * 0.3], FAINT, { dots: true, dense: 0.6 });
    }
    B.fill(0.9, FAINT, function (n, of) {
      var r = 0.44 * Math.sqrt((n + 0.5) / of), t = n * 2.399963;
      return [xe, Math.cos(t) * r, Math.sin(t) * r];
    });

    // stands and floor
    [-0.87, -0.35, (xd + xe) / 2].forEach(function (xs) {
      var top = xs > 0.5 ? -0.44 : -0.26;
      B.seg([xs - 0.08, top, 0], [xs - 0.08, floor, 0], FAINT, { min: 2 });
      B.seg([xs + 0.08, top, 0], [xs + 0.08, floor, 0], FAINT, { min: 2 });
    });
    B.fill(1.1, FAINT, function (n, of) {
      var uv = lattice(n, of, 4.6);
      return [x0 + uv[0] * (xe - x0), floor, -0.28 + uv[1] * 0.56];
    });

    // bunches: six groups run down the pipe, hit the target, and shower forward
    var per = Math.max(4, Math.round(9 * B.d)), bunches = 6;
    B.flow(per * bunches, HIGH, 0.2, function (t, k) {
      var j = disk(k, 0.022);
      if (t < 0.8) return [x0 + (xt - x0) * (t / 0.8), j[0], j[1]];
      var u = (t - 0.8) / 0.2, th = k * 2.399963, open = 0.12 + 0.3 * frac(k * 0.618034);
      return [xt + u * (xe - xt), Math.cos(th) * open * u, Math.sin(th) * open * u];
    }, function (k) { return (k % bunches) / bunches + ((k / bunches) | 0) * 0.004; });
  }

  // ---- books: Read-Rack ----
  // A shelf of books, a short stack, and an open book on top whose page keeps turning.
  function buildBooks(B) {
    var rand = B.rand, shelf = -0.62, i;
    B.box(-1.12, shelf - 0.08, -0.3, 1.12, shelf, 0.3, INK);
    B.fillBox(-1.12, shelf - 0.08, -0.3, 1.12, shelf, 0.3, FAINT, 0.7);

    var widths = [0.13, 0.1, 0.16, 0.12, 0.09, 0.15, 0.11], heights = [0.95, 0.8, 1.06, 0.9, 0.76, 1.0, 0.84];
    var x = -1.04, d = 0.21;
    for (i = 0; i < widths.length; i++) {
      var w = widths[i], h = heights[i], role = i === 2 || i === 5 ? ACCENT : INK;
      B.box(x, shelf, -d, x + w, shelf + h, d, role);
      B.fillBox(x, shelf, -d, x + w, shelf + h, d, FAINT, 0.5);
      // two bands across each spine
      B.seg([x, shelf + h * 0.18, d], [x + w, shelf + h * 0.18, d], role, { min: 2 });
      B.seg([x, shelf + h * 0.82, d], [x + w, shelf + h * 0.82, d], role, { min: 2 });
      x += w + 0.012;
    }
    // the last one leans on the others
    var lean = 0.32, lx = x + 0.02, lw = 0.12, lh = 0.9, cl = Math.cos(lean), sl = Math.sin(lean);
    function tip(px, py, pz) { return [lx + px * cl + py * sl, shelf + py * cl - px * sl + lw * sl, pz]; }
    B.hull([tip(0, 0, -d), tip(lw, 0, -d), tip(lw, 0, d), tip(0, 0, d),
      tip(0, lh, -d), tip(lw, lh, -d), tip(lw, lh, d), tip(0, lh, d)], INK);

    // bookmark ribbon on the tallest spine
    var bx = -1.04 + 0.13 + 0.1 + 0.024 + 0.08;
    B.path(spline([[bx, shelf + 1.06, d], [bx + 0.01, shelf + 1.0, d + 0.03], [bx - 0.02, shelf + 0.86, d + 0.05], [bx + 0.01, shelf + 0.74, d + 0.04]]),
      0.36, HIGH, { dense: 1.6, pulse: function (t) { return 0.1 + t * 0.6; } });

    // a stack of three, lying flat
    var sx0 = 0.36, sx1 = 1.06, y = shelf;
    [[0, 0.11], [0.04, 0.09], [-0.03, 0.1]].forEach(function (b, n) {
      B.box(sx0 + b[0], y, -0.26, sx1 + b[0], y + b[1], 0.26, n === 1 ? ACCENT : INK);
      B.fillBox(sx0 + b[0], y, -0.26, sx1 + b[0], y + b[1], 0.26, FAINT, 0.4);
      y += b[1];
    });

    // the open book: two pages rising from the spine
    var sp = (sx0 + sx1) / 2, top = y + 0.02, pw = 0.33, ph = 0.24;
    function page(side) {
      return [[sp, top, -ph], [sp + side * pw, top + 0.06, -ph], [sp + side * pw, top + 0.06, ph], [sp, top, ph]];
    }
    B.poly(page(-1), INK, true);
    B.poly(page(1), INK, true);
    for (i = 1; i <= 4; i++) {
      var zl = -ph + i * 2 * ph / 5;
      B.seg([sp - 0.05, top + 0.01, zl], [sp - pw + 0.04, top + 0.055, zl], FAINT, { dots: true, dense: 0.8 });
      B.seg([sp + 0.05, top + 0.01, zl], [sp + pw - 0.04, top + 0.055, zl], FAINT, { dots: true, dense: 0.8 });
    }
    B.fill(0.5, FAINT, function () {
      var side = rand() < 0.5 ? -1 : 1, u = rand();
      return [sp + side * u * pw, top + u * 0.06, (rand() * 2 - 1) * ph];
    });

    // the turning page: a grid of points that sweeps over the spine, then slides back under
    var cols = Math.max(3, Math.round(6 * Math.sqrt(B.d))), rows = 3;
    B.flow(cols * rows, ACCENT, 0.16, function (t, k) {
      var z = -ph + 2 * ph * ((k % cols) + 0.5) / cols, r = pw * (((k / cols) | 0) + 1) / rows, a;
      if (t < 0.5) {
        a = smooth(0, 1, t / 0.5) * Math.PI;
        return [sp + Math.cos(a) * r, top + 0.02 + Math.sin(a) * r * 0.9 + 0.06 * Math.abs(Math.cos(a)) * r / pw, z];
      }
      if (t < 0.62) return [sp - r, top + 0.08 * r / pw, z];
      var u = smooth(0.62, 1, t);
      return [sp - r + 2 * r * u, top - 0.012, z];
    }, function () { return 0; });
  }

  // ---- chat: Assisty, an assistant ----
  // Three bubbles at different depths. Life: the typing dots bounce.
  function buildChat(B) {
    var i;
    function bubble(cx, cy, w, h, r, z, role, tail) {
      var front = rrect(cx, cy, w, h, r, z), back = rrect(cx, cy, w, h, r, z - 0.05);
      B.path(front.fn, front.len, role, { closed: true });
      B.path(back.fn, back.len, FAINT, { closed: true, dense: 0.6 });
      for (var k = 0; k < 8; k++) B.seg(front.fn(k / 8), back.fn(k / 8), FAINT, { min: 1 });
      var tx = cx + tail * (w / 2 - r * 0.6), ty = cy - h / 2;
      B.poly([[tx - tail * 0.07, ty, z], [tx + tail * 0.08, ty - 0.12, z], [tx + tail * 0.02, ty + 0.002, z]], role, false, { min: 2 });
      B.fill(w * h * 2.2, FAINT, function (n, of) {
        var uv = lattice(n, of, w / h), x = (uv[0] - 0.5) * (w - 0.04), y = (uv[1] - 0.5) * (h - 0.04);
        if (!insideRrect(x, y, w - 0.02, h - 0.02, r)) { x *= 0.9; y *= 0.85; }
        return [cx + x, cy + y, z - 0.002];
      });
    }

    // the question
    bubble(0.3, 0.66, 0.92, 0.34, 0.12, 0.16, INK, 1);
    B.seg([-0.06, 0.7, 0.165], [0.62, 0.7, 0.165], INK);
    B.seg([-0.06, 0.6, 0.165], [0.34, 0.6, 0.165], FAINT);

    // the answer, with a spark in its corner
    bubble(-0.18, 0.06, 1.24, 0.6, 0.14, 0, ACCENT, -1);
    var lines = [0.86, 0.72, 0.95, 0.5];
    for (i = 0; i < lines.length; i++) {
      var ly = 0.24 - i * 0.12;
      B.seg([-0.68, ly, 0.005], [-0.68 + lines[i], ly, 0.005], i === 0 ? INK : FAINT, { pulse: i === 0 ? function (t) { return 0.1 + t * 0.8; } : null });
    }
    var sx = -0.93, sy = 0.43, star = [];
    for (i = 0; i < 8; i++) {
      var a = i / 8 * TAU + Math.PI / 2, r = i % 2 ? 0.035 : 0.11;
      star.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r, 0.03]);
    }
    B.poly(star, HIGH, true, { min: 2 });
    B.pt(sx, sy, 0.03, HIGH, 0.5);

    // typing
    bubble(-0.56, -0.56, 0.5, 0.26, 0.13, -0.16, ACCENT, -1);
    var per = Math.max(5, Math.round(10 * B.d));
    B.flow(per * 3, HIGH, 0.85, function (t, k) {
      var dot = k % 3, j = disk((k / 3) | 0, 0.024);
      var hop = Math.max(0, Math.sin((t - dot * 0.16) * TAU));
      return [-0.68 + dot * 0.12 + j[0], -0.56 + hop * hop * 0.07 + j[1], -0.15];
    }, function () { return 0; });

  }

  // ---- dynamo: RotoPower, a bike-mounted power generator ----
  // A wheel, a dynamo on its tire, a wire to a battery pack and a small board.
  // Life: the wheel turns and energy runs down the wire.
  function buildDynamo(B) {
    var cx = -0.3, cy = 0.02, R = 0.78, i;
    [-0.035, 0.035].forEach(function (z) { B.circle([cx, cy, z], X, Y, R, INK, { min: 40 }); });
    B.circle([cx, cy, 0], X, Y, R + 0.05, FAINT, { min: 44, dense: 0.8 });
    B.circle([cx, cy, -0.06], X, Y, 0.07, INK, { min: 10 });
    B.circle([cx, cy, 0.06], X, Y, 0.07, INK, { min: 10 });
    B.seg([cx, cy, -0.14], [cx, cy, 0.14], INK, { min: 3 });
    // fork blades up to the frame
    B.seg([cx, cy, -0.07], [cx + 0.34, cy + 0.98, -0.09], FAINT);
    B.seg([cx, cy, 0.07], [cx + 0.34, cy + 0.98, 0.09], FAINT);

    // spokes and a valve, turning
    var spokes = 16, m = Math.max(4, Math.round(9 * Math.sqrt(B.d)));
    B.flow(spokes * m, INK, 0.3, function (t, k) {
      var s = k % spokes, j = ((k / spokes) | 0) + 0.5, r = 0.08 + (R - 0.1) * j / m;
      var a = s / spokes * TAU + t * TAU, side = s % 2 ? 0.055 : -0.055;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, side * (1 - r / R)];
    }, function () { return 0; });
    B.flow(4, HIGH, 0.3, function (t, k) {
      var a = 0.4 + t * TAU, r = R - 0.03 + (k % 2) * 0.03;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, (k < 2 ? -0.02 : 0.02)];
    }, function () { return 0; });

    // the dynamo, riding on the tire
    var ang = 0.72, dx = cx + Math.cos(ang) * (R + 0.15), dy = cy + Math.sin(ang) * (R + 0.15);
    B.circle([dx, dy, -0.12], X, Y, 0.1, ACCENT, { min: 12 });
    B.circle([dx, dy, 0.12], X, Y, 0.1, ACCENT, { min: 12 });
    for (i = 0; i < 6; i++) {
      var a = i / 6 * TAU;
      B.seg([dx + Math.cos(a) * 0.1, dy + Math.sin(a) * 0.1, -0.12], [dx + Math.cos(a) * 0.1, dy + Math.sin(a) * 0.1, 0.12], ACCENT, { min: 2 });
    }
    B.fill(0.35, ACCENT, function () {
      var a = B.rand() * TAU;
      return [dx + Math.cos(a) * 0.1, dy + Math.sin(a) * 0.1, (B.rand() * 2 - 1) * 0.12];
    });

    // battery pack with four cells, on a small board
    var bx0 = 0.72, bx1 = 1.16, by0 = -0.8, by1 = -0.42;
    B.box(bx0, by0, -0.16, bx1, by1, 0.16, INK);
    for (i = 0; i < 4; i++) {
      var c0 = bx0 + 0.03 + i * 0.1;
      B.box(c0, by0 + 0.04, -0.12, c0 + 0.08, by1 - 0.06, 0.12, FAINT, { min: 2 });
      B.seg([c0 + 0.01, by0 + 0.06, 0.125], [c0 + 0.07, by0 + 0.06, 0.125], ACCENT, { min: 2 });
      B.seg([c0 + 0.04, by0 + 0.06, 0.125], [c0 + 0.04, by0 + 0.06 + (by1 - by0 - 0.14) * (0.45 + 0.15 * i), 0.125], ACCENT,
        { pulse: function (t) { return 0.2 + t * 0.5; } });
    }
    B.box(0.66, -0.9, -0.22, 1.2, -0.86, 0.22, INK, { min: 2 });
    B.seg([0.72, -0.86, 0.19], [1.14, -0.86, 0.19], FAINT, { dots: true, dense: 1.5 });
    B.fillBox(bx0, by0, -0.16, bx1, by1, 0.16, FAINT, 0.5);

    // the wire, carrying the charge
    B.path(spline([[dx + 0.06, dy - 0.06, 0.12], [dx + 0.35, dy - 0.2, 0.16], [1.02, -0.05, 0.14], [0.98, by1, 0.1]]),
      1.6, HIGH, { dense: 1.4, pulse: function (t) { return 0.05 + t * 0.9; } });
  }

  // ---- buildings: Eldridge Acre Partners, real estate ----
  // A city block with lit windows and a crane on one roof. Life: windows light up, the
  // crane's trolley runs along the jib.
  // [x0, z0, width, depth, height, role] on the ground at y = BUILDINGS_GROUND. Also the
  // form's occluders, so the towers hide what stands behind them.
  var BUILDINGS_GROUND = -0.92;
  var BUILDINGS_TOWERS = [
    [-1.0, -0.42, 0.36, 0.38, 0.74, INK], [-0.56, -0.62, 0.4, 0.5, 1.22, INK],
    [-0.06, -0.26, 0.42, 0.42, 1.86, ACCENT], [0.5, -0.58, 0.38, 0.42, 1.0, INK],
    [0.46, 0.14, 0.5, 0.36, 0.56, INK], [-0.74, 0.18, 0.46, 0.34, 0.46, INK]
  ];
  var BUILDINGS_OCCLUDERS = BUILDINGS_TOWERS.map(function (tw) {
    return { x0: tw[0], y0: BUILDINGS_GROUND, z0: tw[1], x1: tw[0] + tw[2], y1: BUILDINGS_GROUND + tw[4], z1: tw[1] + tw[3] };
  });

  function buildBuildings(B) {
    var rand = B.rand, ground = BUILDINGS_GROUND, towers = BUILDINGS_TOWERS, i;
    var step = 0.115 / Math.sqrt(clamp(B.d, 0.3, 1.4));
    towers.forEach(function (tw) {
      var x0 = tw[0], z0 = tw[1], x1 = x0 + tw[2], z1 = z0 + tw[3], y1 = ground + tw[4];
      B.box(x0, ground, z0, x1, y1, z1, tw[5]);
      B.fillBox(x0, ground, z0, x1, y1, z1, FAINT, 0.35);
    });
    // windows on the faces toward the viewer, each with its own moment to light
    towers.forEach(function (tw) {
      var x0 = tw[0], z0 = tw[1], x1 = x0 + tw[2], z1 = z0 + tw[3], y1 = ground + tw[4], y, u;
      for (y = ground + 0.1; y < y1 - 0.06; y += step) {
        for (u = x0 + 0.06; u < x1 - 0.03; u += step * 0.85) B.pt(u, y, z1 + 0.004, tw[5] === ACCENT ? ACCENT : FAINT, rand() < 0.3 ? 0.05 + rand() * 0.95 : 0);
        for (u = z0 + 0.06; u < z1 - 0.03; u += step * 0.85) B.pt(x1 + 0.004, y, u, FAINT, rand() < 0.2 ? 0.05 + rand() * 0.95 : 0);
      }
    });
    // ground
    B.poly([[-1.12, ground, -0.74], [1.12, ground, -0.74], [1.12, ground, 0.66], [-1.12, ground, 0.66]], FAINT, true, { dense: 0.6 });
    B.fill(1.0, FAINT, function (n, of) {
      var uv = lattice(n, of, 1.6);
      return [-1.12 + uv[0] * 2.24, ground, -0.74 + uv[1] * 1.4];
    });

    // crane on the roof of the fourth tower
    var mx = 0.66, mz = -0.36, my0 = ground + 1.0, my1 = my0 + 0.74, jib0 = mx - 0.86, jib1 = mx + 0.28;
    B.seg([mx - 0.03, my0, mz], [mx - 0.03, my1, mz], INK, { min: 4 });
    B.seg([mx + 0.03, my0, mz], [mx + 0.03, my1, mz], INK, { min: 4 });
    for (i = 0; i < 6; i++) {
      var ya = my0 + i * (my1 - my0) / 6, yb = ya + (my1 - my0) / 6;
      B.seg([mx - 0.03, ya, mz], [mx + 0.03, yb, mz], FAINT, { min: 1 });
    }
    B.seg([jib0, my1, mz], [jib1, my1, mz], INK);
    B.seg([jib0 + 0.1, my1 + 0.05, mz], [jib1, my1 + 0.05, mz], FAINT, { dense: 0.8 });
    B.seg([mx, my1 + 0.16, mz], [jib0 + 0.1, my1 + 0.02, mz], FAINT, { dense: 0.7 });
    B.box(jib1 - 0.1, my1 - 0.08, mz - 0.04, jib1, my1, mz + 0.04, INK, { min: 1 });
    var cable = Math.max(6, Math.round(12 * B.d));
    B.flow(cable + 8, HIGH, 0.1, function (t, k) {
      var x = mx - 0.18 - 0.56 * (0.5 - 0.5 * Math.cos(t * TAU));
      if (k < cable) return [x, my1 - 0.03 - 0.4 * k / cable, mz];
      var q = k - cable;
      return [x - 0.05 + (q % 4) * 0.033, my1 - 0.47 - ((q / 4) | 0) * 0.05, mz];
    }, function () { return 0; });
  }

  // ---- gauge: Capstone, risk ----
  // A distribution of outcomes with its left tail marked. Life: simulated draws fall into
  // the bins.
  function buildGauge(B) {
    var floor = -0.78, bins = 15, bw = 0.12, x0 = -1.0, cut = -0.58, i;
    var heights = [], centers = [], total = 0;
    for (i = 0; i < bins; i++) {
      var x = x0 + (i + 0.5) * (2 / bins), sk = x < 0 ? 0.44 : 0.36;
      var h = 1.62 * Math.exp(-(x - 0.06) * (x - 0.06) / (2 * sk * sk)) + 0.035;
      heights.push(h); centers.push(x); total += h;
    }
    var curve = [];
    for (i = 0; i < bins; i++) {
      var c = centers[i], top = floor + heights[i], role = c < cut ? ACCENT : INK;
      B.box(c - bw / 2, floor, -0.15, c + bw / 2, top, 0.15, role, { min: 1 });
      B.fillBox(c - bw / 2, floor, -0.15, c + bw / 2, top, 0.15, role === ACCENT ? ACCENT : FAINT, role === ACCENT ? 0.9 : 0.4);
      curve.push([c, top + 0.05, 0.2]);
    }
    curve.unshift([x0 - 0.06, floor + 0.04, 0.2]);
    curve.push([-x0 + 0.06, floor + 0.04, 0.2]);
    B.path(spline(curve), 3.2, HIGH, { dense: 1.3, pulse: function (t) { return 0.05 + t * 0.9; } });

    // the cut-off: a dotted line up through the tail
    B.seg([cut, floor, 0.22], [cut, floor + 1.55, 0.22], ACCENT, { dots: true, dense: 1.1 });
    B.seg([cut - 0.08, floor + 1.55, 0.22], [cut + 0.08, floor + 1.55, 0.22], ACCENT, { min: 3 });

    // axis and floor
    B.seg([x0 - 0.12, floor, 0.22], [-x0 + 0.12, floor, 0.22], FAINT);
    for (i = 0; i <= 4; i++) B.seg([x0 + i * 0.5, floor, 0.22], [x0 + i * 0.5, floor - 0.06, 0.22], FAINT, { min: 2 });
    B.fill(0.9, FAINT, function (n, of) {
      var uv = lattice(n, of, 3.6);
      return [x0 - 0.12 + uv[0] * 2.24, floor, -0.5 + uv[1] * 0.62];
    });

    // draws: each picks a bin by its height and drops onto it
    var drops = Math.max(12, Math.round(34 * B.d));
    B.flow(drops, HIGH, 0.32, function (t, k) {
      var q = frac(k * 0.618034 + 0.11) * total, b = 0;
      while (b < bins - 1 && q > heights[b]) { q -= heights[b]; b++; }
      var top = floor + heights[b] + 0.02, fall = Math.min(1, t / 0.7);
      var y = 1.15 - (1.15 - top) * fall * fall;
      return [centers[b] + (frac(k * 0.37) - 0.5) * bw * 0.7, y, (frac(k * 0.73) - 0.5) * 0.24];
    }, function (k) { return frac(k * 0.37); });
  }

  // ---- capstack: Bank of Ireland, leveraged finance ----
  // A capital structure as a stepped stack: senior debt at the base, equity on top.
  // Life: cash cascades down the steps.
  function buildCapstack(B) {
    var floor = -0.9, gap = 0.035, i;
    var tiers = [[1.0, 0.56, 0.6, INK], [0.8, 0.46, 0.32, INK], [0.6, 0.36, 0.3, INK], [0.4, 0.26, 0.42, ACCENT]];
    var y = floor, tops = [];
    tiers.forEach(function (t) {
      var w = t[0], d = t[1], h = t[2];
      B.box(-w, y, -d, w, y + h, d, t[3]);
      B.fillBox(-w, y, -d, w, y + h, d, t[3] === ACCENT ? ACCENT : FAINT, t[3] === ACCENT ? 0.8 : 0.32);
      // a band near the top of each tier's front face
      B.seg([-w, y + h - 0.06, d], [w, y + h - 0.06, d], FAINT, { dots: true, dense: 0.8 });
      tops.push({ y: y + h, d: d, w: w });
      y += h + gap;
    });

    // dimension line on the right: one tick per tier boundary
    var mx = 1.18, my = floor;
    B.seg([mx, floor, 0], [mx, y - gap, 0], FAINT);
    for (i = 0; i < tiers.length; i++) {
      B.seg([mx - 0.05, my, 0], [mx + 0.05, my, 0], i === tiers.length - 1 ? ACCENT : FAINT, { min: 2 });
      my += tiers[i][2] + gap;
    }
    B.seg([mx - 0.05, y - gap, 0], [mx + 0.05, y - gap, 0], FAINT, { min: 2 });

    // the cascade: in from above, across each top toward the front, down to the next
    var path = [[0, y + 0.42, 0], [0, tops[3].y + 0.01, 0]];
    for (i = 3; i >= 0; i--) {
      path.push([0, tops[i].y + 0.01, tops[i].d]);
      path.push([0, (i ? tops[i - 1].y : floor) + 0.01, tops[i].d + 0.04]);
    }
    var run = along(path), drops = Math.max(14, Math.round(40 * B.d));
    B.flow(drops, HIGH, 0.16, function (t, k) {
      var p = run(t), spread = 0.34 - 0.06 * t;
      return [p[0] + (frac(k * 0.618034) - 0.5) * 2 * spread, p[1] + 0.012, p[2]];
    }, function (k) { return frac(k * 0.381966); });
  }

  // ---- grid: This Website, designed and built by hand ----
  // A page on a column grid with a set letter R and a red square. Life: the caret blinks.
  function buildGrid(B) {
    var W = 0.78, H = 0.98, zf = 0.09, zb = -0.09, i;
    B.poly([[-W, -H, -0.2], [W, -H, -0.2], [W, H, -0.2], [-W, H, -0.2]], FAINT, true, { dense: 0.7 });
    for (i = 1; i < 6; i++) {
      var gx = -W + i * 2 * W / 6;
      B.seg([gx, -H, -0.2], [gx, H, -0.2], FAINT, { dots: true, dense: 0.45 });
    }
    for (i = 1; i < 8; i++) {
      var gy = -H + i * 2 * H / 8;
      B.seg([-W, gy, -0.2], [W, gy, -0.2], FAINT, { dots: true, dense: 0.3 });
    }

    // the letter: stem, bowl and leg, as outlines on two faces
    var bowlC = 0.33, ro = 0.39, ri = 0.25;
    function outlines(z, role) {
      B.poly([[-0.52, -0.72, z], [-0.38, -0.72, z], [-0.38, 0.72, z], [-0.52, 0.72, z]], role, true);
      B.seg([-0.38, 0.72, z], [0.1, 0.72, z], role);
      B.path(function (t) { var a = Math.PI / 2 - t * Math.PI; return [0.1 + Math.cos(a) * ro, bowlC + Math.sin(a) * ro, z]; }, Math.PI * ro, role);
      B.seg([0.1, bowlC - ro, z], [-0.38, bowlC - ro, z], role);
      B.seg([-0.38, 0.58, z], [0.1, 0.58, z], role);
      B.path(function (t) { var a = Math.PI / 2 - t * Math.PI; return [0.1 + Math.cos(a) * ri, bowlC + Math.sin(a) * ri, z]; }, Math.PI * ri, role);
      B.seg([0.1, bowlC - ri, z], [-0.38, bowlC - ri, z], role);
      B.poly([[-0.05, bowlC - ro, z], [0.11, bowlC - ro, z], [0.42, -0.72, z], [0.26, -0.72, z]], role, true);
    }
    outlines(zf, INK);
    outlines(zb, FAINT);
    [[-0.52, -0.72], [-0.52, 0.72], [-0.38, -0.72], [0.1, 0.72], [0.49, bowlC], [0.42, -0.72], [0.26, -0.72]].forEach(function (c) {
      B.seg([c[0], c[1], zb], [c[0], c[1], zf], FAINT, { min: 2 });
    });
    function inLetter(x, y) {
      if (x >= -0.52 && x <= -0.38 && y >= -0.72 && y <= 0.72) return true;
      var dx = x - 0.1, dy = y - bowlC, r = Math.sqrt(dx * dx + dy * dy);
      if (x > 0.1 && r <= ro && r >= ri) return true;
      if (x >= -0.38 && x <= 0.1 && ((y <= 0.72 && y >= 0.58) || (y <= bowlC - ri && y >= bowlC - ro))) return true;
      if (y <= bowlC - ro && y >= -0.72) {
        var u = (bowlC - ro - y) / (bowlC - ro + 0.72), lx = -0.05 + u * 0.31;
        return x >= lx && x <= lx + 0.16;
      }
      return false;
    }
    B.fill(2.4, INK, function () {
      for (var tries = 0; tries < 40; tries++) {
        var x = -0.52 + B.rand() * 0.96, y = -0.72 + B.rand() * 1.44;
        if (inLetter(x, y)) return [x, y, zf];
      }
      return [-0.45, 0, zf];
    });

    // the red square, and a blinking caret beside it
    B.box(0.5, -0.72, -0.07, 0.64, -0.58, 0.07, ACCENT, { min: 3 });
    B.fillBox(0.5, -0.72, -0.07, 0.64, -0.58, 0.07, ACCENT, 1.6);
    B.seg([0.7, -0.76, 0.02], [0.7, -0.5, 0.02], HIGH, { dense: 1.6, pulse: function () { return 0.5; } });
  }

  // ---- notes: the Journal ----
  // An open notebook leaning back, ruled pages, a spiral, and a pen. Life: the pen writes
  // across the right-hand page.
  function buildNotes(B) {
    var lean = -0.42, top = 0.72, bot = -0.72, i;
    function P(x, y, lift) { return [x, y, lean * y + (lift || 0)]; }
    [[-1.04, -0.05], [0.05, 1.04]].forEach(function (pg) {
      B.poly([P(pg[0], bot), P(pg[1], bot), P(pg[1], top), P(pg[0], top)], INK, true);
      for (i = 1; i <= 8; i++) {
        var y = top - 0.08 - i * 0.15;
        B.seg(P(pg[0] + 0.08, y, 0.003), P(pg[1] - 0.06, y, 0.003), FAINT, { dots: true, dense: 0.55 });
      }
      B.fill(0.8, FAINT, function (n, of) {
        var uv = lattice(n, of, 0.75);
        return P(pg[0] + uv[0] * (pg[1] - pg[0]), bot + uv[1] * (top - bot), -0.004);
      });
    });
    for (i = 0; i < 11; i++) {
      var sy = bot + 0.08 + i * (top - bot - 0.16) / 10, c = P(0, sy, 0.03);
      B.circle(c, X, [0, -lean * 0.3, 1], 0.055, INK, { min: 8 });
    }

    // handwriting already on the pages
    function scrawl(x0, x1, y, seed) {
      var pts = [];
      for (var k = 0; k <= 10; k++) {
        var x = x0 + (x1 - x0) * k / 10;
        pts.push(P(x, y + 0.025 * Math.sin(k * 2.1 + seed) + 0.012 * Math.sin(k * 5.3 + seed), 0.006));
      }
      return spline(pts);
    }
    [[-0.94, -0.2, 0.49], [-0.94, -0.32, 0.34], [-0.94, -0.12, 0.19], [-0.94, -0.46, 0.04], [0.14, 0.9, 0.49], [0.14, 0.62, 0.34]].forEach(function (l, n) {
      B.path(scrawl(l[0], l[1], l[2], n * 1.7), l[1] - l[0], n === 5 ? ACCENT : INK, { dense: 0.9 });
    });
    var lineY = 0.19, wx0 = 0.14, wx1 = 0.86;
    B.path(scrawl(wx0, wx1, lineY, 9.1), wx1 - wx0, ACCENT, { dense: 0.9, pulse: function (t) { return 0.05 + t * 0.9; } });

    // the pen: a barrel and a nib, set out from its tip
    var body = [], dirP = [0.5, 0.62, 0.44], len = Math.sqrt(0.5 * 0.5 + 0.62 * 0.62 + 0.44 * 0.44);
    var ax = [dirP[0] / len, dirP[1] / len, dirP[2] / len];
    var u = [ax[1], -ax[0], 0], ul = Math.sqrt(u[0] * u[0] + u[1] * u[1]);
    u = [u[0] / ul, u[1] / ul, 0];
    var v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
    var rings = Math.max(6, Math.round(11 * Math.sqrt(B.d))), around = Math.max(6, Math.round(10 * Math.sqrt(B.d)));
    for (i = 0; i <= rings; i++) {
      var s = 0.12 + 0.8 * i / rings, rr = 0.045;
      for (var j = 0; j < around; j++) {
        var a = j / around * TAU, cu = Math.cos(a) * rr, sv = Math.sin(a) * rr;
        body.push([ax[0] * s + u[0] * cu + v[0] * sv, ax[1] * s + u[1] * cu + v[1] * sv, ax[2] * s + u[2] * cu + v[2] * sv]);
      }
    }
    for (i = 0; i < 10; i++) {
      var sn = 0.12 * i / 10, rn = 0.045 * i / 10, an = i * 2.399963;
      body.push([ax[0] * sn + (u[0] * Math.cos(an) + v[0] * Math.sin(an)) * rn,
        ax[1] * sn + (u[1] * Math.cos(an) + v[1] * Math.sin(an)) * rn,
        ax[2] * sn + (u[2] * Math.cos(an) + v[2] * Math.sin(an)) * rn]);
    }
    B.flow(body.length, HIGH, 0.12, function (t, k) {
      var w = t < 0.82 ? t / 0.82 : 1 - (t - 0.82) / 0.18, up = t < 0.82 ? 0 : 0.06 * Math.sin((t - 0.82) / 0.18 * Math.PI);
      var x = wx0 + (wx1 - wx0) * w, y = lineY + 0.025 * Math.sin(w * 10 * 2.1 + 9.1) + up;
      var tp = P(x, y, 0.01), o = body[k];
      return [tp[0] + o[0], tp[1] + o[1], tp[2] + o[2]];
    }, function () { return 0; });
  }

  // ---- mountain: hiking, backpacking, camping ----
  // A ridge with a summit and two lower tops, contour lines, a switchback trail up the near
  // face, and a camp at its foot: a tent, a fire ring, three pines. Life: a hiker climbs the
  // trail and comes back down, and the campfire flickers.
  function buildMountain(B) {
    var rand = B.rand, floor = -0.72, i, k;
    // ridge profile: x, height above the floor
    var prof = [[-1.16, 0.05], [-0.92, 0.4], [-0.64, 0.8], [-0.42, 0.6], [-0.14, 1.16], [0.08, 1.68],
      [0.3, 1.14], [0.52, 0.8], [0.72, 0.92], [0.94, 0.4], [1.16, 0.05]];
    var X0 = prof[0][0], X1 = prof[prof.length - 1][0], PEAK = 1.68, SUMMIT = 0.08, STEEP = 1.6;
    function height(x) {
      var n = 1;
      while (n < prof.length - 1 && prof[n][0] < x) n++;
      var a = prof[n - 1], b = prof[n], u = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
      return a[1] + (b[1] - a[1]) * u + 0.02 * Math.sin(x * 23 + 1);
    }
    function crest(x) { return 0.07 * Math.sin(x * 2.4 + 0.6); }          // the ridge wanders in depth
    function reach(x, side) { return (0.2 + 0.4 * height(x) / PEAK) * (side > 0 ? 1.12 : 0.88); }
    // Point on a face. x: along the ridge; s: 0 on the ridge to 1 at the foot; side: 1 near, -1 far.
    // Steep under the ridge, flattening toward the foot, and fanning out from the summit.
    function face(x, s, side, lift) {
      return [x + ((x - SUMMIT) * 0.2 + 0.03 * Math.sin(s * 5 + x * 9)) * s, floor + height(x) * Math.pow(1 - s, STEEP) + (lift || 0),
        crest(x) + side * (reach(x, side) * s + (lift || 0))];
    }
    function span(fn, steps) {                                             // length of fn(0..1)
      var len = 0, a = fn(0);
      for (var n = 1; n <= steps; n++) {
        var b = fn(n / steps);
        len += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]) + (b[2] - a[2]) * (b[2] - a[2]));
        a = b;
      }
      return len;
    }

    // the ridge line, and a rib down both faces at every top, saddle and halfway between
    var ridge = function (t) { return face(X0 + t * (X1 - X0), 0, 1); };
    B.path(ridge, span(ridge, 120), INK, { dense: 1.3 });
    for (i = 0; i < prof.length * 2 - 1; i++) {
      var rx = i % 2 ? (prof[(i - 1) / 2][0] + prof[(i + 1) / 2][0]) / 2 : prof[i / 2][0];
      [1, -1].forEach(function (side) {
        var rib = function (t) { return face(rx, t, side); };
        B.path(rib, span(rib, 12), i % 2 || side < 0 ? FAINT : INK, { dense: side < 0 ? 0.6 : 0.85, min: 2 });
      });
    }

    // contour lines: one loop per level around each top that reaches it
    [0.3, 0.6, 0.9, 1.2, 1.45].forEach(function (level) {
      var STEPS = 96, from = -1;
      for (k = 0; k <= STEPS + 1; k++) {
        var above = k <= STEPS && height(X0 + (X1 - X0) * k / STEPS) > level;
        if (above && from < 0) from = k;
        if (!above && from >= 0) {
          (function (xa, xb) {
            if (xb - xa < 0.03) return;
            [1, -1].forEach(function (side) {
              B.path(function (t) {
                var x = xa + t * (xb - xa);
                return face(x, 1 - Math.pow(Math.min(1, level / height(x)), 1 / STEEP), side);
              }, (xb - xa) * 1.5 + 0.08, FAINT, { dense: side < 0 ? 0.6 : 0.9, min: 3 });
            });
          })(X0 + (X1 - X0) * from / STEPS, X0 + (X1 - X0) * (k - 1) / STEPS);
          from = -1;
        }
      }
    });

    // the trail: six switchbacks up the near face, from the camp to the summit
    var LEGS = 6;
    function trail(t) {
      var z = frac(t * LEGS / 2), zig = z < 0.5 ? 4 * z - 1 : 3 - 4 * z;
      return face(-0.2 + (SUMMIT + 0.2) * t + zig * (0.27 * Math.pow(1 - t, 0.7) + 0.012), 1 - 0.985 * t, 1, 0.014);
    }
    B.path(trail, span(trail, 240), ACCENT, { dense: 1.25 });

    // the camp, in front of the mountain
    var tx = -0.7, tz = 0.9, ta = 0.5, tc = Math.cos(ta), ts = Math.sin(ta);
    function tent(u, y, v) { return [tx + u * tc + v * ts, floor + y, tz - u * ts + v * tc]; }
    [0.2, -0.2].forEach(function (v) {
      B.poly([tent(-0.17, 0, v), tent(0.17, 0, v), tent(0, 0.26, v)], ACCENT, true, { min: 3 });
    });
    B.seg(tent(0, 0.26, -0.2), tent(0, 0.26, 0.2), ACCENT, { min: 4 });
    B.seg(tent(-0.17, 0, -0.2), tent(-0.17, 0, 0.2), ACCENT, { min: 4 });
    B.seg(tent(0.17, 0, -0.2), tent(0.17, 0, 0.2), ACCENT, { min: 4 });
    B.seg(tent(0, 0.26, 0.2), tent(0.03, 0, 0.2), INK, { min: 3 });                 // the door flap
    B.seg(tent(0, 0.26, 0.2), tent(0, 0, 0.4), FAINT, { min: 2 });                  // guy lines
    B.seg(tent(0, 0.26, -0.2), tent(0, 0, -0.4), FAINT, { min: 2 });
    B.fill(0.22, ACCENT, function () {
      var q = rand(), side = rand() < 0.5 ? -1 : 1;
      return tent(side * 0.17 * (1 - q), 0.26 * q, (rand() * 2 - 1) * 0.2);
    });
    B.seg(tent(0.03, 0, 0.24), trail(0), ACCENT, { dots: true, dense: 1.1 });       // path from the tent

    var fx = -0.26, fz = 1.0;
    B.circle([fx, floor + 0.012, fz], X, Z, 0.09, INK, { min: 9 });                 // fire ring
    [0.3, 1.35, 2.4].forEach(function (a) {                                          // three logs
      B.seg([fx - Math.cos(a) * 0.07, floor + 0.015, fz - Math.sin(a) * 0.07],
        [fx + Math.cos(a) * 0.07, floor + 0.05, fz + Math.sin(a) * 0.07], INK, { min: 2 });
    });
    for (i = 0; i < 3; i++) B.pt(fx + (i - 1) * 0.025, floor + 0.03, fz + (i % 2) * 0.02, HIGH, 0.3 + i * 0.25);

    [[0.62, 0.82, 0.36], [0.88, 0.62, 0.28], [0.44, 1.02, 0.24]].forEach(function (p) {   // three pines
      var px = p[0], pz = p[1], ph = p[2];
      B.seg([px, floor, pz], [px, floor + ph * 0.24, pz], INK, { min: 2 });
      for (var tier = 0; tier < 2; tier++) {
        var y0 = floor + ph * (0.2 + tier * 0.3), y1 = y0 + ph * 0.5, r = ph * 0.3 * (1 - tier * 0.35);
        B.circle([px, y0, pz], X, Z, r, FAINT, { min: 7 });
        for (var q = 0; q < 4; q++) {
          var a = q * TAU / 4 + tier * 0.6;
          B.seg([px + Math.cos(a) * r, y0, pz + Math.sin(a) * r], [px, y1, pz], INK, { min: 2 });
        }
      }
    });

    // snow above a ragged line, the two faces, the ground
    B.fill(0.5, INK, function () {
      for (var tries = 0; tries < 30; tries++) {
        var x = SUMMIT - 0.28 + rand() * 0.6, q = face(x, rand() * 0.3, rand() < 0.62 ? 1 : -1);
        if (q[1] > floor + 1.2 + 0.07 * Math.sin(x * 38)) return q;
      }
      return face(SUMMIT, 0.02, 1);
    });
    B.fill(2.0, FAINT, function () {
      return face(X0 + rand() * (X1 - X0), Math.pow(rand(), 0.8), rand() < 0.62 ? 1 : -1);
    });
    B.fill(1.2, FAINT, function (n, of) {
      var r = Math.sqrt((n + 0.5) / of), t = n * 2.399963;
      return [Math.cos(t) * r * 1.3, floor, 0.22 + Math.sin(t) * r * 0.98];
    });

    // the hiker: up the trail and back down
    B.flow(Math.max(5, Math.round(8 * B.d)), HIGH, 0.045, function (t, n) {
      var q = trail(t < 0.5 ? smooth(0, 0.5, t) : 1 - smooth(0.5, 1, t)), j = disk(n, 0.02);
      return [q[0] + j[0], q[1] + 0.035 + j[1], q[2] + 0.01];
    }, function () { return 0; });
    // the fire: each point rises, narrows and starts again
    B.flow(Math.max(10, Math.round(20 * B.d)), HIGH, 0.8, function (t, n) {
      var rise = 0.2 + 0.14 * frac(n * 0.618034), r = 0.05 * (1 - t) * (0.4 + 0.6 * frac(n * 0.37));
      var a = n * 2.399963 + t * 2.2, lick = 0.018 * Math.sin(t * TAU * 1.5 + n);
      return [fx + Math.cos(a) * r + lick * t, floor + 0.03 + t * rise, fz + Math.sin(a) * r];
    }, function (n) { return frac(n * 0.381966); });
    // and three sparks that drift higher
    B.flow(3, ACCENT, 0.22, function (t, n) {
      return [fx + 0.05 * Math.sin(t * 5 + n * 2.1) * t, floor + 0.1 + t * (0.5 + 0.1 * n), fz + 0.04 * Math.cos(t * 4 + n) * t];
    }, function (n) { return n / 3; });
  }

  // ---- pct: the Pacific Crest Trail, Campo (Mexican border) to Manning Park (Canada) ----
  // The route as a dotted line over a faint relief strip, north up, tilted back like a relief
  // map. The first 1,000 of its 2,650 miles (to near Sonora Pass) are drawn in the accent and
  // denser, the rest in faint ink, with a pin at mile 1,000. Life: a walker on the lit part.
  // Waypoints: trail mile, latitude, longitude, elevation in feet. Approximate, for the shape.
  var PCT = [
    [0, 32.59, -116.47, 2900],       // Campo
    [42, 32.87, -116.42, 5900],      // Mount Laguna
    [110, 33.28, -116.64, 3000],     // Warner Springs
    [179, 33.76, -116.68, 8100],     // Idyllwild, Saddle Junction
    [209, 33.93, -116.69, 1400],     // San Gorgonio Pass
    [266, 34.30, -116.83, 7000],     // Big Bear
    [342, 34.31, -117.47, 3000],     // Cajon Pass
    [369, 34.38, -117.73, 7400],     // Wrightwood
    [454, 34.49, -118.32, 2500],     // Agua Dulce
    [566, 35.10, -118.29, 3800],     // Tehachapi
    [652, 35.66, -118.03, 5200],     // Walker Pass
    [702, 36.02, -118.13, 6100],     // Kennedy Meadows
    [766, 36.56, -118.35, 10700],    // Mt Whitney, Crabtree Meadow
    [779, 36.69, -118.37, 13100],    // Forester Pass
    [838, 37.11, -118.67, 11900],    // Muir Pass
    [906, 37.62, -119.07, 7600],     // Red's Meadow
    [942, 37.88, -119.36, 8600],     // Tuolumne Meadows
    [1017, 38.33, -119.64, 10500],   // Sonora Pass
    [1090, 38.83, -120.04, 7400],    // Echo Lake, Tahoe
    [1197, 39.57, -120.64, 4200],    // Sierra City
    [1287, 40.01, -121.25, 2300],    // Belden
    [1352, 40.44, -121.40, 5600],    // Drakesbad, Lassen
    [1418, 41.01, -121.65, 3000],    // Burney Falls
    [1501, 41.17, -122.31, 2200],    // Castle Crags
    [1600, 41.39, -122.95, 5900],    // Etna Summit
    [1656, 41.84, -123.20, 1400],    // Seiad Valley
    [1718, 42.10, -122.62, 4300],    // Ashland
    [1828, 42.90, -122.14, 6200],    // Crater Lake
    [1985, 44.26, -121.81, 5300],    // McKenzie Pass, Sisters
    [2001, 44.42, -121.85, 4800],    // Santiam Pass
    [2107, 45.33, -121.71, 6000],    // Mt Hood, Timberline
    [2147, 45.66, -121.90, 200],     // Cascade Locks
    [2295, 46.64, -121.38, 4400],    // White Pass
    [2390, 47.42, -121.41, 3000],    // Snoqualmie Pass
    [2462, 47.75, -121.09, 4100],    // Stevens Pass
    [2589, 48.52, -120.74, 4900],    // Rainy Pass
    [2650, 49.00, -120.80, 4300],    // the Canadian border
    [2659, 49.07, -120.78, 3900]     // Manning Park
  ];
  var PCT_MILES = 2659, PCT_LIT = 1000;

  function buildPct(B) {
    var rand = B.rand, K = 0.14, LAT0 = 40.8, LON0 = -120, SQ = Math.cos(41 * DEG) * K;
    var HALF = 0.22, last = PCT.length - 1, i;
    function mapXY(lat, lon) { return [(lon - LON0) * SQ, (lat - LAT0) * K]; }
    var curve = spline(PCT.map(function (w) { var q = mapXY(w[1], w[2]); return [q[0], q[1], w[3]]; }));
    // the route at mile fraction u: map x, y, and the elevation (feet)
    function at(u) {
      var m = clamp(u, 0, 1) * PCT_MILES, k = 1;
      while (k < last && PCT[k][0] < m) k++;
      var f = (k - 1 + (m - PCT[k - 1][0]) / (PCT[k][0] - PCT[k - 1][0])) / last;
      return curve(f);
    }
    // relief height at mile fraction u, across offset v in -1..1. On the trail (v = 0) it is
    // the trail's own elevation, smooth; peaks and valleys rise away from it to either side.
    function height(u, v, e) {
      var base = 0.03 + 0.22 * clamp(e / 13000, 0, 1), side = Math.abs(v);
      var peaks = Math.sin(u * 64 + v * 2.6) * Math.cos(u * 37 - v * 1.9 + 1.2) + 0.3 * Math.sin(u * 150 + v * 4);
      return base * (1 - 0.6 * v * v) + (0.02 + base * 0.4) * Math.pow(side, 0.7) * peaks;
    }
    // point at mile fraction u, offset v across the strip, lifted by `lift`
    function surf(u, v, lift) {
      var q = at(u), a = at(u - 0.02), b = at(u + 0.02);     // a wide window: the strip bends smoothly
      var tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
      var x = q[0] + (-ty / tl) * v * HALF, y = q[1] + (tx / tl) * v * HALF;
      return [x, y, height(u, v, q[2]) + (lift || 0)];
    }
    function trail(u) { return surf(u, 0, 0.014); }
    function span(u0, u1) {
      var len = 0, a = trail(u0), s = 160;
      for (var n = 1; n <= s; n++) {
        var b = trail(u0 + (u1 - u0) * n / s);
        len += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]) + (b[2] - a[2]) * (b[2] - a[2]));
        a = b;
      }
      return len;
    }
    var LIT = PCT_LIT / PCT_MILES;

    // the first 1,000 miles, lit and dense
    B.path(function (t) { return trail(t * LIT); }, span(0, LIT), ACCENT, { dense: 4.2 });

    // a pin at mile 1,000: a short stem out of the relief and a ring
    var pin = trail(LIT), top = [pin[0], pin[1], pin[2] + 0.16];
    B.seg(pin, top, HIGH, { min: 4 });
    B.pt(top[0], top[1], top[2], HIGH);
    B.circle(top, X, Y, 0.032, HIGH, { min: 10 });

    // the walker: north along the lit stretch, and back
    B.flow(Math.max(5, Math.round(7 * B.d)), HIGH, 0.035, function (t, n) {
      var q = trail(LIT * (t < 0.5 ? smooth(0, 0.5, t) : 1 - smooth(0.5, 1, t))), j = disk(n, 0.016);
      return [q[0] + j[0], q[1] + j[1], q[2] + 0.022];
    }, function () { return 0; });

    // the rest of the trail, in faint ink dots
    B.path(function (t) { return surf(LIT + t * (1 - LIT), 0, 0.02); }, span(LIT, 1), INK, { dense: 1.6 });

    // the two borders the trail runs between: dotted lines across its ends
    [[32.55, PCT[0][2]], [49.0, PCT[last - 1][2]]].forEach(function (b) {
      var c = mapXY(b[0], b[1]);
      B.seg([c[0] - 0.32, c[1], 0], [c[0] + 0.32, c[1], 0], FAINT, { dots: true, dense: 0.9, min: 8 });
    });

    // the relief: a fine grid of cross-sections along the strip, the high ground a step darker
    var hi = [], lo = [], ROWS = 130, COLS = 25;
    for (i = 0; i < ROWS * COLS; i++) {
      var u = (Math.floor(i / COLS) + 0.5) / ROWS, v = ((i % COLS) + 0.5) / COLS * 2 - 1;
      if (Math.abs(v) < 0.6 / COLS) continue;                     // the trail's own line stays clear
      var q = surf(u, v, 0);
      (q[2] > 0.2 ? hi : lo).push(q);
    }
    function pick(list) {
      return function (n, of) { return list[Math.min(list.length - 1, Math.floor((n + 0.5) * list.length / of))]; };
    }
    if (hi.length) B.fill(hi.length, INK, pick(hi));
    B.fill(lo.length, FAINT, pick(lo));
  }

  // Theme colors, in the order the engine reads them.
  // The last slot is not a token of its own: it is mixed from --paper-dim and --paper (COAST).
  var COLOR_VARS = ["--paper-dim", "--paper-faint", "--paper", "--gold", "--green", "--desk-fin",
    "--desk-build", "--desk-paris", "--desk-notes", "--hairline-strong", "--ink-0", "--paper-dim",
    // Fixed colors for forms that need more than the tokens (terrain, school colors). The
    // --fig-* names are not defined anywhere, so the fallbacks below are what they draw.
    "--fig-cardinal", "--fig-gold", "--fig-forest", "--fig-sage", "--fig-sand", "--fig-rock",
    "--fig-snow", "--fig-water", "--fig-blue", "--fig-amber"];
  var COLOR_FALLBACK = ["#c2c2bf", "#a3a3a0", "#f5f5f2", "#ff5a52", "#f5f5f2", "#3ccf8e",
    "#7aa2ff", "#ff5a52", "#e0b040", "rgba(245,245,242,0.5)", "#121212", "#d6d6d3",
    "#9d2235", "#d9a21b", "#3f6b45", "#8ea37a", "#c8a46e", "#7d7266",
    "#e3e9ee", "#4a7fb5", "#2f6fdb", "#e07a2e"];
  var C_DIM = 0, C_PAPER = 2, C_GOLD = 3, C_HAIR = 9, C_INK0 = 10, C_COAST = 11;
  var COLOR_INDEX = { dim: 0, faint: 1, paper: 2, accent: 3, green: 4, fin: 5, build: 6, paris: 7, notes: 8,
    cardinal: 12, gold: 13, forest: 14, sage: 15, sand: 16, rock: 17, snow: 18, water: 19, blue: 20, amber: 21 };
  var COAST_MIX = 0.4;       // how far the coast color sits from --paper-dim toward --paper

  // The library. Per form: builder, seed, bake (orientation only: after it the form's up is +y),
  // view (the camera's elevation above the ground plane, in degrees: rest, min, max), push (how
  // much the pointer moves the dots, 0..1), optional occluders (solids that hide what is behind
  // them, see formOccluders), and the color index (into COLOR_VARS) for [INK, ACCENT, HIGH,
  // FAINT]. turntable: false (the globes) keeps a free tilt. Labels live in _data/forms.yml.
  var LIB = [
    { slug: "chart", build: buildChart, seed: 11, bake: { yaw: -0.38 }, view: { rest: 22, min: 10, max: 40 }, push: 0.3, palette: [0, 5, 3, 1] },
    { slug: "capstack", build: buildCapstack, seed: 13, bake: { yaw: -0.62, scale: 0.86 }, view: { rest: 25, min: 15, max: 40 }, push: 0.3, palette: [0, 5, 3, 1] },
    { slug: "gauge", build: buildGauge, seed: 17, bake: { yaw: -0.42 }, view: { rest: 22, min: 10, max: 40 }, push: 0.3, palette: [0, 3, 5, 1] },
    { slug: "buildings", build: buildBuildings, seed: 19, bake: { yaw: 0.6, scale: 0.86 }, view: { rest: 32, min: 22, max: 50 }, push: 0,
      occluders: BUILDINGS_OCCLUDERS, palette: [0, 5, 3, 1] },
    { slug: "phone", build: buildPhone, seed: 23, bake: { yaw: 0.36, scale: 1.05 }, view: { rest: 16, min: 5, max: 35 }, push: 0, palette: [0, 6, 3, 1] },
    { slug: "chat", build: buildChat, seed: 29, bake: { yaw: -0.32 }, view: { rest: 18, min: 6, max: 35 }, push: 0.25, palette: [0, 6, 3, 1] },
    { slug: "books", build: buildBooks, seed: 31, bake: { yaw: 0.42 }, view: { rest: 22, min: 10, max: 38 }, push: 0, palette: [0, 8, 3, 1] },
    { slug: "beamline", build: buildBeamline, seed: 43, bake: { yaw: 0.34, scale: 0.88 }, view: { rest: 25, min: 12, max: 42 }, push: 0.25, palette: [0, 6, 3, 1] },
    { slug: "dynamo", build: buildDynamo, seed: 47, bake: { yaw: 0.42, scale: 0.95 }, view: { rest: 22, min: 10, max: 40 }, push: 0.25, palette: [0, 6, 3, 1] },
    { slug: "grid", build: buildGrid, seed: 59, bake: { yaw: 0.42, scale: 1.05 }, view: { rest: 20, min: 8, max: 38 }, push: 0.25, palette: [0, 3, 2, 1] },
    { slug: "camera", build: buildCamera, seed: 37, bake: { yaw: 0.6, scale: 1.08 }, view: { rest: 18, min: 5, max: 35 }, push: 0, palette: [0, 7, 3, 1] },
    { slug: "eiffel", build: buildTower, seed: 41, bake: { yaw: 0.5 }, view: { rest: 12, min: 5, max: 30 }, push: 0, palette: [0, 3, 7, 1] },
    { slug: "globe", build: buildGlobe, seed: 53, bake: { pitch: 0.3, center: false }, turntable: false, push: 0.5, palette: [0, 4, 3, 1] },
    { slug: "notes", build: buildNotes, seed: 61, bake: { yaw: -0.24 }, view: { rest: 22, min: 10, max: 40 }, push: 0, palette: [0, 8, 3, 1] },
    { slug: "mountain", build: buildMountain, seed: 67, bake: { yaw: -0.3, scale: 0.86 }, view: { rest: 18, min: 8, max: 35 }, push: 0, palette: [0, 8, 3, 1] },
    // built as a map in x / y with the relief on z: the pitch stands z up
    { slug: "pct", build: buildPct, seed: 71, bake: { pitch: -Math.PI / 2, scale: 1.2 }, view: { rest: 48, min: 35, max: 65 }, push: 0, palette: [0, 3, 2, 1] },
    { slug: "trips", build: buildTrips, seed: 73, bake: { pitch: 0.1, center: false, scale: 1.1 }, turntable: false, push: 0.5, palette: [0, 4, 3, 1] }
  ];
  var BY_SLUG = {};
  LIB.forEach(function (def, id) { BY_SLUG[def.slug] = id; });

  function formId(slug) {
    return Object.prototype.hasOwnProperty.call(BY_SLUG, slug) ? BY_SLUG[slug] : -1;
  }

  // The camera's elevation for a form, in radians. A turntable form is seen from above its
  // ground, never from below it; the globes tilt freely, as they always have.
  var FREE_TILT = 0.95;      // radians a drag may tilt a free form either way
  function formView(def) {
    if (def.turntable === false) return { rest: PITCH0, min: -2.5, max: 2.5, free: true };
    var v = def.view || {}, rest = v.rest === undefined ? 20 : v.rest;
    var min = Math.max(0, v.min === undefined ? rest - 12 : v.min), max = Math.min(85, v.max === undefined ? rest + 18 : v.max);
    return { rest: clamp(rest, min, max) * DEG, min: min * DEG, max: max * DEG, free: false };
  }

  // Occluders: axis-aligned boxes { x0, y0, z0, x1, y1, z1 } in the builder's coordinates.
  // Kept in those coordinates (where they stay axis-aligned) with the inverse of the bake, so
  // the engine can carry the camera and each point back into them. Each box is shrunk by a hair
  // (SKIN, in baked units), so the dots on its own faces are never behind it.
  var SKIN = 0.03;
  function formOccluders(list, bake) {
    if (!list || !list.length) return null;
    var m = bake.m, k = 1 / (bake.s * bake.s), e = SKIN / bake.s;
    var outer = new Float32Array(list.length * 6), boxes = new Float32Array(list.length * 6);
    list.forEach(function (o, n) {
      var lo = [Math.min(o.x0, o.x1), Math.min(o.y0, o.y1), Math.min(o.z0, o.z1)];
      var hi = [Math.max(o.x0, o.x1), Math.max(o.y0, o.y1), Math.max(o.z0, o.z1)];
      outer.set(lo.concat(hi), n * 6);
      boxes.set([lo[0] + e, lo[1] + e, lo[2] + e, hi[0] - e, hi[1] - e, hi[2] - e], n * 6);
    });
    // boxes (shrunk) decide what hides; outer (as given) is what is drawn.
    // M is a rotation times the scale, so its inverse is its transpose over the scale squared.
    return { boxes: boxes, outer: outer, n: list.length, c: bake.c, m: m,
      inv: [m[0] * k, m[3] * k, m[6] * k, m[1] * k, m[4] * k, m[7] * k, m[2] * k, m[5] * k, m[8] * k] };
  }

  // One form at N points. Density scales the line work with N; fills take what is left.
  function buildForm(id, N) {
    var def = LIB[id], B = new Builder(N / 3200, def.seed);
    def.build(B);
    var form = B.finish(N, def.bake);
    form.palette = def.palette.slice(0, 4).concat([C_COAST], def.palette.slice(4));
    form.slug = def.slug;
    form.view = formView(def);
    form.push = clamp(def.push === undefined ? 0.3 : +def.push || 0, 0, 1);
    form.rigid = def.rigid === undefined ? form.push === 0 : !!def.rigid;
    form.occ = formOccluders(def.occluders, form.bake);
    return form;
  }

  function buildForms(N) {
    return LIB.map(function (def, id) { return buildForm(id, N); });
  }

  /* ============================================================
     2. ENGINE
     One canvas, one cloud of N points. Each point has its own spring toward its slot in
     the current form, so a change of form is a swarm reorganizing, not a fade.
     ============================================================ */

  var CAM = 5;               // camera distance, in shape units
  var PITCH0 = 0.12;         // resting tilt of a free form (the globes): look slightly down on it
  var REST = 0.2;            // resting turn: every form is baked to be read from here
  var RIGID_SLACK = 0.25;    // burst amounts up to this leave a rigid form gathered
  var PUSH = 8;              // pointer push at a form's push: 1, before the pointer's speed adds to it
  var DRAG = 0.0085;         // radians per pixel dragged
  var DEPTHS = 5;            // depth bands for dot opacity
  var LOOSE = 1.25;          // how far burst(1) lets the cloud part, in units of a form-change puff
  var TURN_RATE = 6.5;       // radians per second: the pace of the turn at a change of form
  var MIN_POINTS = 300, MAX_POINTS = 12000;

  function onMedia(mq, fn) {
    if (mq.addEventListener) { mq.addEventListener("change", fn); return function () { mq.removeEventListener("change", fn); }; }
    if (mq.addListener) { mq.addListener(fn); return function () { mq.removeListener(fn); }; }
    return function () {};
  }

  function num(v, fallback) {
    return typeof v === "function" ? v() : typeof v === "number" ? v : fallback;
  }

  // "auto": fewer points on phones, coarse pointers and small stages.
  function autoPoints(canvas) {
    var light = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 700;
    var side = Math.min(canvas.clientWidth || 0, canvas.clientHeight || 0);
    if (side && side < 320) return light ? 1100 : 1800;
    return light ? 2200 : 3600;
  }

  // The options and the controller this returns are documented at the top of the file.
  function createEngine(canvas, opts) {
    var ctx = canvas.getContext ? canvas.getContext("2d") : null;
    if (!ctx) return null;
    var docEl = document.documentElement;
    var stageEl = opts.stage || (canvas.closest ? canvas.closest(".figure-stage") : null);

    var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var mqFine = window.matchMedia("(hover: hover) and (pointer: fine)");
    var mqLight = window.matchMedia("(prefers-color-scheme: light)");

    // Everything attached to the page is undone by destroy().
    var undo = [];
    function on(target, type, fn, o) {
      target.addEventListener(type, fn, o);
      undo.push(function () { target.removeEventListener(type, fn, o); });
    }

    // ---- per-point state (sized by alloc) ----
    var N = 0, forms = [];
    var pos, vel, dir, stiff, damp, spread, late, phase, pform, sx, sy, sp, rad, key, order, hid;
    var NC = COLOR_VARS.length, NB = NC * DEPTHS;
    var offs = new Uint16Array(NB + 1), fillAt = new Uint16Array(NB);
    function form(id) { return forms[id] || (forms[id] = buildForm(id, N)); }

    function alloc(n) {
      N = clamp(Math.round(n) || 0, MIN_POINTS, MAX_POINTS);
      forms = [];
      var rand = mulberry(7);
      pos = new Float32Array(N * 3); vel = new Float32Array(N * 3); dir = new Float32Array(N * 3);
      stiff = new Float32Array(N); damp = new Float32Array(N); spread = new Float32Array(N);
      late = new Float32Array(N); phase = new Float32Array(N);
      pform = new Uint8Array(N);                   // the form each point currently belongs to
      sx = new Float32Array(N); sy = new Float32Array(N); sp = new Float32Array(N); rad = new Float32Array(N);
      key = new Uint8Array(N); order = new Uint16Array(N);
      hid = new Uint8Array(N);                     // 1: behind an occluder this frame
      for (var i = 0; i < N; i++) {
        var around = rand() * TAU, up = rand() * 2 - 1, ring = Math.sqrt(1 - up * up);
        dir[i * 3] = Math.cos(around) * ring; dir[i * 3 + 1] = up; dir[i * 3 + 2] = Math.sin(around) * ring;
        stiff[i] = 34 + 38 * rand();
        damp[i] = 2 * Math.sqrt(stiff[i]) * (0.48 + 0.26 * rand());
        spread[i] = 0.14 + 0.42 * rand();
        late[i] = rand();
        phase[i] = rand() * TAU;
      }
    }

    // ---- view and motion state ----
    var w = 0, h = 0, dpr = 1, vh = 1, unit = 100, cx = 0, cy = 0, dot = 1;
    var unit0 = 100, cx0 = 0, cy0 = 0;                       // the fit, before setView
    var view = { s: 1, x: 0, y: 0 }, viewGoal = { s: 1, x: 0, y: 0 };
    var colors = COLOR_FALLBACK.slice(), fontMono = "monospace", lightBg = false;
    var wanted = opts.autoStart !== false, seen = false, near = false, dead = false;
    var reduced = false, rafId = 0, stillQueued = false, lastNow = 0, wasRunning = false;
    var interactive = opts.interactive !== false, scrollTurn = opts.scroll !== false;
    var gatherMode = opts.gather === false ? "none" : opts.gather === "enter" ? "enter" : "once";
    var needGather = false, snapPending = false, placed = false;
    var time = 0, cur = -1, formAge = 10, sweep = 1, burst = 0, kick = 0, hold = 0, lastY = 0, wind = 0;
    var lineA = new Float32Array(LIB.length);
    var yawB = 0, yawBVel = 0, yawGoal = REST, turnLeft = 0, yawU = 0, yawUVel = 0, pitU = 0, pitUVel = 0, idleT = 10;
    var sceneYaw = 0, scenePitch = 0, pitS = 0;
    var hx = 0, hy = 0, sway = 1;
    var yaw = 0, pitch = PITCH0, prevYaw = 0, yawRate = 0, yawAcc = 0, firstFrame = true;
    // The camera's elevation range, eased from form to form (radians; see formView).
    var elev = { rest: PITCH0, min: -2.5, max: 2.5 }, grown = 1;
    var occFill = [];                                        // occluder face tints: roof, two sides
    var ptr = { x: 0, y: 0, on: false, down: false, id: -1, type: "mouse", lastX: 0, lastY: 0, lastT: 0, moveT: 0, speed: 0, poke: false, x0: 0, y0: 0, moved: false };
    var look = { x: 0, y: 0, on: false };

    function emit(name, detail) {
      if (typeof window.CustomEvent !== "function" || !canvas.dispatchEvent) return;
      canvas.dispatchEvent(new window.CustomEvent(name, { bubbles: true, detail: detail }));
    }

    /* ---------- theme ---------- */

    // A color as [r, g, b, a], read through the canvas so any CSS color works.
    function rgba(color) {
      ctx.fillStyle = "#000000";
      ctx.fillStyle = color;
      var v = String(ctx.fillStyle), m;
      if (v.charAt(0) === "#" && v.length === 7) {
        return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16), 1];
      }
      m = v.match(/[\d.]+/g);
      return m && m.length >= 3 ? [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1] : null;
    }
    // a, b mixed: t = 0 is a, 1 is b. Falls back to a for a color it cannot read.
    function mix(a, b, t) {
      var p = rgba(a), q = rgba(b);
      if (!p || !q) return a;
      return "rgba(" + Math.round(p[0] + (q[0] - p[0]) * t) + "," + Math.round(p[1] + (q[1] - p[1]) * t) + "," +
        Math.round(p[2] + (q[2] - p[2]) * t) + "," + (p[3] + (q[3] - p[3]) * t).toFixed(3) + ")";
    }

    function luminance(color) {
      var c = rgba(color);
      return c ? (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 : 0;
    }

    // The color behind the canvas: the first ancestor with a solid background, else --ink-0.
    function backdrop() {
      for (var el = canvas.parentElement; el && el.nodeType === 1; el = el.parentElement) {
        var bg = rgba(window.getComputedStyle(el).backgroundColor);
        if (bg && bg[3] > 0.98) return "rgb(" + bg[0] + "," + bg[1] + "," + bg[2] + ")";
      }
      return colors[C_INK0];
    }

    // Colors come from the site tokens, so every lab theme and both modes apply.
    function readTheme() {
      if (dead) return;
      var cs = window.getComputedStyle(canvas);
      for (var c = 0; c < COLOR_VARS.length; c++) {
        colors[c] = cs.getPropertyValue(COLOR_VARS[c]).trim() || COLOR_FALLBACK[c];
      }
      colors[C_COAST] = mix(colors[C_DIM], colors[C_PAPER], COAST_MIX);
      // Occluder faces: what shows behind the canvas, a shade toward the ink, opaque, the roof lightest.
      var back = backdrop();
      occFill = [0.05, 0.1, 0.15].map(function (t) { return mix(back, colors[C_PAPER], t); });
      fontMono = cs.getPropertyValue("--font-mono").trim() || "monospace";
      lightBg = luminance(colors[C_INK0]) > 0.5;
      wake();
    }

    /* ---------- layout ---------- */

    // setView: the figure's size and place inside its canvas.
    function applyView() {
      unit = unit0 * view.s;
      cx = cx0 + view.x * w;
      cy = cy0 + view.y * h;
      // Tiny figures get fine dust instead of dots.
      dot = clamp(unit / 215, w < 90 ? 0.28 : 0.62, 1.3);
    }

    function measure() {
      if (dead) return;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      vh = window.innerHeight || docEl.clientHeight || 1;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      // The object sits in the space that captions and help lines leave free.
      var padTop = num(opts.padTop, 8), padBottom = num(opts.padBottom, 8);
      var availW = Math.max(20, w - Math.min(24, w * 0.08)), availH = Math.max(20, h - padTop - padBottom);
      unit0 = Math.max(8, Math.min(availW * 0.39, availH * 0.37));
      cx0 = w / 2;
      cy0 = padTop + availH / 2;
      applyView();
      if (running()) render();         // the size change cleared the canvas: paint now, not a frame late
      else wake();
    }

    /* ---------- form state ---------- */

    // While the loop runs a change of form is a morph; otherwise (not on screen, stopped,
    // reduced motion, o.instant) the points are simply in the new form at the next frame.
    function setForm(slug, o) {
      var id = typeof slug === "number" ? slug : formId(slug);
      if (dead || id < 0 || id >= LIB.length) return false;
      if (id === cur) return true;
      o = o || {};
      var prev = cur, n;
      cur = id;
      formAge = 0;
      sweep = prev < 0 || id > prev ? 1 : -1;
      if (prev >= 0 && running() && forms[prev] && placed && !o.instant) {
        form(id);
        kick = 1;
        // One full turn, carried on a spring, so the new form comes to rest facing the reader.
        turnLeft += o.turn === undefined ? sweep * TAU : o.turn;
      } else {
        for (n = 0; n < N; n++) pform[n] = cur;
        if (prev < 0 && gatherMode !== "none" && !o.instant) needGather = true;
        else if (!needGather) snapPending = true;
      }
      idleT = 10;                         // let the object come back to its resting view
      if (opts.onForm) opts.onForm(LIB[id].slug, prev < 0 ? null : LIB[prev].slug);
      emit("figure:form", { slug: LIB[id].slug, previous: prev < 0 ? null : LIB[prev].slug });
      wake();
      return true;
    }

    // Start scattered, so the next thing the object does is gather into its form.
    function scatter() {
      if (cur < 0) return;
      for (var n = 0; n < N; n++) {
        pform[n] = cur;
        var far = 1.15 + 0.8 * late[n];
        pos[n * 3] = dir[n * 3] * far; pos[n * 3 + 1] = dir[n * 3 + 1] * far; pos[n * 3 + 2] = dir[n * 3 + 2] * far;
        vel[n * 3] = vel[n * 3 + 1] = vel[n * 3 + 2] = 0;
      }
      for (n = 0; n < lineA.length; n++) lineA[n] = 0;
      formAge = 0;
      kick = 0;
      burst = hold * LOOSE;
      needGather = false; snapPending = false; placed = true;
    }

    // Every point exactly on its slot.
    function snap() {
      var target = form(cur).pos;
      for (var n = 0; n < N; n++) pform[n] = cur;
      pos.set(target);
      for (n = 0; n < vel.length; n++) vel[n] = 0;
      for (n = 0; n < lineA.length; n++) lineA[n] = n === cur ? 1 : 0;
      var v = form(cur).view;
      elev.rest = v.rest; elev.min = v.min; elev.max = v.max;
      snapPending = false; placed = true;
    }

    // The tilt a drag may add, for the current form: inside its elevation range.
    function tiltRange() {
      var v = form(cur).view;
      return v.free ? [-FREE_TILT, FREE_TILT] : [v.min - v.rest, v.max - v.rest];
    }

    // The camera's elevation: the resting view plus every tilt, never past the form's range.
    function elevation(extra) {
      return clamp(elev.rest + extra, elev.min, elev.max);
    }

    // Each form's moving points: write their slots for this moment.
    function moveFlows(f) {
      var flows = f.flows;
      for (var k = 0; k < flows.length; k++) {
        var fl = flows[k];
        for (var n = 0; n < fl.slots.length; n++) {
          var t = fl.phase[n] + time * fl.speed;
          f.xf(fl.fn(t - Math.floor(t), n, fl.n), fl.slots[n] * 3);
        }
      }
    }

    /* ---------- physics ---------- */

    function update(dt) {
      var y = window.pageYOffset || 0;
      time += dt;
      formAge += dt;
      idleT += dt;
      if (needGather) scatter();
      else if (snapPending || !placed) snap();

      // Page scroll: a little wind through the points, and a small turn.
      var dy = scrollTurn ? y - lastY : 0;
      wind += (clamp(dy / (dt * vh), -3, 3) - wind) * (1 - Math.exp(-dt * 12));
      yawGoal += clamp(dy / vh, -0.5, 0.5) * 0.7;
      lastY = y;

      // A change of form feeds its turn in at a steady pace; between changes the object
      // eases back to the nearest resting view, so a still reader always sees its best side.
      if (Math.abs(turnLeft) > 0.001) {
        var step = clamp(turnLeft * (1 - Math.exp(-dt * 6)), -TURN_RATE * dt, TURN_RATE * dt);
        yawGoal += step;
        turnLeft -= step;
      } else {
        var rest = REST + Math.round((yawGoal - REST) / TAU) * TAU;
        yawGoal += (rest - yawGoal) * (1 - Math.exp(-dt * 1.1));
      }

      // A change of form puffs the cloud out, then lets it gather. burst() holds it loose; a
      // rigid form ignores the small loosening a scene adds as it scrolls (RIGID_SLACK) and
      // parts only for a real hand-over.
      var rigid = form(cur).rigid;
      var loose = rigid ? clamp((hold - RIGID_SLACK) / (1 - RIGID_SLACK), 0, 1) : hold;
      kick *= Math.exp(-dt * 3.4);
      burst += (kick * 0.75 + loose * LOOSE - burst) * (1 - Math.exp(-dt * (loose * LOOSE > burst ? 5 : 11)));

      var yawT = yawGoal + sceneYaw;
      if (firstFrame) yawB = yawT;
      yawBVel += ((yawT - yawB) * 46 - yawBVel * 10) * dt;
      yawB += yawBVel * dt;

      // User turn: free spin with friction after a throw, then a soft pull to the front.
      if (!ptr.down) {
        var home = Math.round(yawU / TAU) * TAU;
        var pull = smooth(2.2, 4.5, idleT);
        var speed = Math.abs(yawUVel);
        var friction = 1.1 + 1.5 / (1 + speed * speed / 9);
        yawUVel += (-(yawU - home) * 7 * pull / (1 + speed * speed / 6) - yawUVel * friction) * dt;
        yawU += yawUVel * dt;
        pitUVel += (-pitU * 18 * pull - pitUVel * 6) * dt;
        pitU += pitUVel * dt;
      }

      // Lean toward the pointer: inside the canvas, or (opts.look) anywhere on the page.
      var leanX = 0, leanY = 0;
      if (ptr.on && !ptr.down && mqFine.matches && w > 0 && h > 0) {
        leanX = ptr.x / w - 0.5; leanY = ptr.y / h - 0.5;
      } else if (opts.look && look.on && mqFine.matches) {
        var box = canvas.getBoundingClientRect(), vw = window.innerWidth || 1;
        leanX = clamp((look.x - box.left - box.width / 2) / vw, -0.5, 0.5);
        leanY = clamp((look.y - box.top - box.height / 2) / vh, -0.5, 0.5);
      }
      var ease = 1 - Math.exp(-dt * 5);
      hx += (leanX - hx) * ease;
      hy += (leanY - hy) * ease;
      sway += ((ptr.down ? 0 : 1) - sway) * (1 - Math.exp(-dt * 3));
      pitS += (scenePitch - pitS) * ease;

      // Turntable: the yaw turns the form about its own up axis; the pitch is the camera's
      // elevation above its ground, eased to the current form's range and held inside it.
      var fv = form(cur).view, fe = 1 - Math.exp(-dt * 3);
      elev.rest += (fv.rest - elev.rest) * fe; elev.min += (fv.min - elev.min) * fe; elev.max += (fv.max - elev.max) * fe;
      var tilt = tiltRange();
      pitU = clamp(pitU, tilt[0], tilt[1]);
      yaw = yawB + yawU + Math.sin(time * 0.42) * 0.2 * sway + hx * 0.45;
      pitch = elevation(pitU + pitS + Math.sin(time * 0.31 + 1) * 0.04 * sway + hy * 0.25);

      // setView: size and place ease to their goals.
      if (view.s !== viewGoal.s || view.x !== viewGoal.x || view.y !== viewGoal.y) {
        var ve = 1 - Math.exp(-dt * 5.5);
        view.s += (viewGoal.s - view.s) * ve; view.x += (viewGoal.x - view.x) * ve; view.y += (viewGoal.y - view.y) * ve;
        if (Math.abs(viewGoal.s - view.s) + Math.abs(viewGoal.x - view.x) + Math.abs(viewGoal.y - view.y) < 0.0008) {
          view.s = viewGoal.s; view.x = viewGoal.x; view.y = viewGoal.y;
        }
        applyView();
      }

      // Turning is felt by the points: they lag when the turn speeds up and fling
      // outward when it is fast (the forces of a rotating frame, scaled down).
      if (firstFrame) { prevYaw = yaw; firstFrame = false; }
      var rate = clamp((yaw - prevYaw) / dt, -14, 14);
      yawAcc += (clamp((rate - yawRate) / dt, -90, 90) - yawAcc) * 0.35;
      yawRate = rate;
      prevYaw = yaw;
      // A rigid form turns as one solid piece: no lag, no fling.
      var euler = rigid ? 0 : yawAcc * 0.16, fling = rigid ? 0 : yawRate * yawRate * 0.07;

      // Pointer push, in screen space, using where each point was drawn last frame. Scaled by
      // the form's push: none for the true-to-life models, a little give for the abstract ones.
      var give = form(cur).push;
      var pushOn = interactive && give > 0 && ptr.on && (ptr.down || mqFine.matches);
      var R = Math.max(unit * 0.36, ptr.type === "touch" ? (opts.pushMin || 40) * 1.4 : (opts.pushMin || 40)), R2 = R * R;
      var push = pushOn ? (PUSH + Math.min(ptr.speed, 1600) * 0.006) * give : 0;
      var poke = ptr.poke ? 1.8 * give : 0, P2 = R2 * 2.6;
      ptr.poke = false;
      ptr.speed *= Math.exp(-dt * 6);
      var cY = Math.cos(yaw), sY = Math.sin(yaw), cP = Math.cos(pitch), sP = Math.sin(pitch);

      var grow = 1 + 0.2 * Math.min(burst, 0.75) * (1 - loose) + 0.012 * Math.sin(time * 0.8);
      grown = grow;
      var drift = 0.007 * (1 + loose * 9);           // a loose cloud wanders more
      var lift = rigid ? 0 : wind * 1.5;               // scroll wind: not through a rigid form
      var curForm = form(cur);
      moveFlows(curForm);
      var target = curForm.pos;

      for (var i = 0; i < N; i++) {
        var j = i * 3;
        var x = pos[j], yy = pos[j + 1], z = pos[j + 2];
        var vx = vel[j], vy = vel[j + 1], vz = vel[j + 2];

        // Join the new form in a wave: bottom first when moving on, top first going back.
        if (pform[i] !== cur) {
          var wait = (sweep > 0 ? i / N : 1 - i / N) * 0.34 + late[i] * 0.22;
          if (formAge >= wait || !forms[pform[i]]) {
            pform[i] = cur;
            vx += -z * 1.5 * sweep + dir[j] * 0.7;
            vy += dir[j + 1] * 0.7;
            vz += x * 1.5 * sweep + dir[j + 2] * 0.7;
          }
        }
        var T = pform[i] === cur ? target : forms[pform[i]].pos;
        var out = burst * spread[i] + Math.sin(time * 1.3 + phase[i]) * drift;
        var k = stiff[i], c = damp[i];
        var ax = (T[j] * grow + dir[j] * out - x) * k - vx * c - z * euler + x * fling;
        var ay = (T[j + 1] * grow + dir[j + 1] * out - yy) * k - vy * c + lift * (0.4 + late[i]);
        var az = (T[j + 2] * grow + dir[j + 2] * out - z) * k - vz * c + x * euler + z * fling;

        if (push || poke) {
          var dx = sx[i] - ptr.x, dyp = sy[i] - ptr.y, d2 = dx * dx + dyp * dyp;
          if (d2 < P2) {
            var d = Math.sqrt(d2) + 0.001, a = dx / d, b = -dyp / d;
            // screen direction (a, b) turned into the object's own frame
            var lx = a * cY + b * sP * sY, ly = b * cP, lz = a * sY - b * sP * cY;
            if (d2 < R2 && push) {
              var fall = 1 - d2 / R2, f = push * fall * fall;
              ax += lx * f; ay += ly * f; az += lz * f;
            }
            if (poke) {
              var g = poke * (1 - d2 / P2);
              vx += lx * g; vy += ly * g; vz += lz * g;
            }
          }
        }

        vx += ax * dt; vy += ay * dt; vz += az * dt;
        pos[j] = x + vx * dt; pos[j + 1] = yy + vy * dt; pos[j + 2] = z + vz * dt;
        vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
      }

      // Wireframe: drawn once the form has gathered, gone as soon as it starts to part.
      for (var n = 0; n < lineA.length; n++) {
        var goal = n === cur && formAge > 0.55 ? clamp(1 - burst * 1.7, 0, 1) : 0;
        lineA[n] += (goal - lineA[n]) * (1 - Math.exp(-dt * (goal > lineA[n] ? 3.2 : 12)));
      }
    }

    // A still frame: every point exactly on its slot, no wind, no gathering, the resting
    // view (plus any turn the reader made with the keys).
    function settle() {
      snap();
      ptr.poke = false;
      burst = 0; kick = 0; wind = 0; turnLeft = 0; yawUVel = 0; pitUVel = 0; yawRate = 0; yawAcc = 0;
      yawGoal = REST;
      yaw = yawU + REST;
      var tilt = tiltRange();
      pitU = clamp(pitU, tilt[0], tilt[1]);
      pitch = elevation(pitU);
      grown = 1;
      view.s = viewGoal.s; view.x = viewGoal.x; view.y = viewGoal.y;
      applyView();
      firstFrame = true;
    }

    /* ---------- occlusion ---------- */

    // A form with occluders (solid towers) hides every dot and segment behind them, as seen
    // from the camera, and fills their faces so they read as solid. Work happens in the form's
    // own coordinates, where each occluder is an axis-aligned box: the camera is carried there
    // once a frame, a point only when it falls inside a box's rectangle on screen.
    var occOn = false, occCam = new Float32Array(3), occD = new Float32Array(3);
    var occRect = new Float32Array(0), occCorner = new Float32Array(0), occOrder = [];
    var FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];

    // For this frame: the camera in form coordinates, each box's corners and rectangle on screen,
    // the boxes far to near. Returns how strongly the faces show (0: nothing hides this frame).
    function occSetup(o, cY, sY, cP, sP) {
      var show = o ? smooth(0.5, 0.9, lineA[cur]) * (1 - smooth(0.12, 0.4, burst)) : 0;
      occOn = show > 0;
      if (!occOn) return 0;
      if (occRect.length < o.n * 4) { occRect = new Float32Array(o.n * 4); occCorner = new Float32Array(o.n * 16); }
      var g = grown, inv = o.inv, m = o.m, c = o.c, k, q;
      // the camera in the baked frame (the view turn undone), then in form coordinates
      var bx = -CAM * cP * sY / g, by = CAM * sP / g, bz = CAM * cP * cY / g;
      occCam[0] = inv[0] * bx + inv[1] * by + inv[2] * bz + c[0];
      occCam[1] = inv[3] * bx + inv[4] * by + inv[5] * bz + c[1];
      occCam[2] = inv[6] * bx + inv[7] * by + inv[8] * bz + c[2];
      occOrder.length = 0;
      for (k = 0; k < o.n; k++) {
        var at = k * 6, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (q = 0; q < 8; q++) {
          var fx = o.outer[at + (q & 1 ? 3 : 0)] - c[0], fy = o.outer[at + (q & 2 ? 4 : 1)] - c[1], fz = o.outer[at + (q & 4 ? 5 : 2)] - c[2];
          var px = (m[0] * fx + m[1] * fy + m[2] * fz) * g, py = (m[3] * fx + m[4] * fy + m[5] * fz) * g, pz = (m[6] * fx + m[7] * fy + m[8] * fz) * g;
          var vx = px * cY + pz * sY, vz0 = -px * sY + pz * cY;
          var vy = py * cP - vz0 * sP, persp = CAM / Math.max(0.5, CAM - (py * sP + vz0 * cP));
          var ex = cx + vx * unit * persp, ey = cy - vy * unit * persp;
          occCorner[k * 16 + q * 2] = ex; occCorner[k * 16 + q * 2 + 1] = ey;
          if (ex < x0) x0 = ex; if (ex > x1) x1 = ex; if (ey < y0) y0 = ey; if (ey > y1) y1 = ey;
        }
        occRect[k * 4] = x0 - 1; occRect[k * 4 + 1] = y0 - 1; occRect[k * 4 + 2] = x1 + 1; occRect[k * 4 + 3] = y1 + 1;
        var dx = (o.boxes[at] + o.boxes[at + 3]) / 2 - occCam[0], dy = (o.boxes[at + 1] + o.boxes[at + 4]) / 2 - occCam[1];
        var dz = (o.boxes[at + 2] + o.boxes[at + 5]) / 2 - occCam[2];
        occOrder.push({ k: k, d: dx * dx + dy * dy + dz * dz });
      }
      occOrder.sort(function (a, b) { return b.d - a.d; });
      return show;
    }

    // The faces that look at the camera, far boxes first, each an opaque shade of the
    // background (so a near box covers a far one), the sides a little darker than the roof.
    function drawOccluders(o, show, cY, sY) {
      var m = o.m, s = o.outer;
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      for (var n = 0; n < occOrder.length; n++) {
        var k = occOrder[n].k, at = k * 6;
        for (var f = 0; f < 6; f++) {
          var a = f >> 1, plus = f & 1;
          if (plus ? occCam[a] <= s[at + 3 + a] : occCam[a] >= s[at + a]) continue;
          var face = FACES[f], cc = k * 16;
          ctx.beginPath();
          ctx.moveTo(occCorner[cc + face[0] * 2], occCorner[cc + face[0] * 2 + 1]);
          for (var e = 1; e < 4; e++) ctx.lineTo(occCorner[cc + face[e] * 2], occCorner[cc + face[e] * 2 + 1]);
          ctx.closePath();
          ctx.globalAlpha = show;
          ctx.fillStyle = occFill[0];
          ctx.fill();
          if (a !== 1) {
            // the side's normal on screen: faces turned right take a little more shade
            var sg = plus ? 1 : -1, nx = (m[a] * cY + m[6 + a] * sY) * sg / o.s;
            ctx.fillStyle = occFill[nx > 0 ? 2 : 1];
            ctx.globalAlpha = show * Math.min(1, Math.abs(nx) * 1.6);
            ctx.fill();
          }
          ctx.strokeStyle = colors[C_HAIR];         // a hairline edge, so a face reads from any side
          ctx.globalAlpha = show * 0.8;
          ctx.stroke();
        }
      }
    }

    // Is point i (at x, y, z, drawn at sx[i], sy[i]) behind an occluder of the current form?
    function behind(o, i, x, y, z) {
      var px = sx[i], py = sy[i], ready = false;
      for (var k = 0; k < o.n; k++) {
        var r = k * 4;
        if (px < occRect[r] || px > occRect[r + 2] || py < occRect[r + 1] || py > occRect[r + 3]) continue;
        if (!ready) {
          var g = 1 / grown, inv = o.inv, c = o.c;
          x *= g; y *= g; z *= g;
          occD[0] = inv[0] * x + inv[1] * y + inv[2] * z + c[0] - occCam[0];
          occD[1] = inv[3] * x + inv[4] * y + inv[5] * z + c[1] - occCam[1];
          occD[2] = inv[6] * x + inv[7] * y + inv[8] * z + c[2] - occCam[2];
          ready = true;
        }
        if (crosses(o.boxes, k * 6)) return true;
      }
      return false;
    }

    // Does the segment from the camera to the point (occCam + t * occD, t in 0..1) cross the box?
    function crosses(b, at) {
      var t0 = 0, t1 = 1;
      for (var a = 0; a < 3; a++) {
        var o0 = occCam[a], d = occD[a], lo = b[at + a], hi = b[at + 3 + a];
        if (d > -1e-9 && d < 1e-9) {
          if (o0 < lo || o0 > hi) return false;
          continue;
        }
        var ta = (lo - o0) / d, tb = (hi - o0) / d;
        if (ta > tb) { var sw = ta; ta = tb; tb = sw; }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
        if (t0 > t1) return false;
      }
      return true;
    }

    /* ---------- drawing ---------- */

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (w < 2 || h < 2 || cur < 0 || !placed) return;
      var curF = form(cur), occ = curF.occ;

      var cY = Math.cos(yaw), sY = Math.sin(yaw), cP = Math.cos(pitch), sP = Math.sin(pitch);
      var i, j, b, n;

      var occShow = occSetup(occ, cY, sY, cP, sP);
      if (occShow > 0) drawOccluders(occ, occShow, cY, sY);

      // Project, and sort the points into color and depth buckets (far ones drawn first).
      for (b = 0; b <= NB; b++) offs[b] = 0;
      for (i = 0; i < N; i++) {
        j = i * 3;
        var x = pos[j], y = pos[j + 1], z = pos[j + 2];
        var vx = x * cY + z * sY, vz0 = -x * sY + z * cY;
        var vy = y * cP - vz0 * sP, vz = y * sP + vz0 * cP;
        var persp = CAM / Math.max(0.5, CAM - vz);
        sx[i] = cx + vx * unit * persp;
        sy[i] = cy - vy * unit * persp;
        sp[i] = persp;
        hid[i] = occOn && pform[i] === cur && behind(occ, i, x, y, z) ? 1 : 0;
        if (hid[i]) continue;

        var f = forms[pform[i]] || forms[cur], role = f.role[i];
        var r = dot * persp * (role === ACCENT ? 1.18 : role === HIGH ? 1.4 : role === FAINT ? 0.8 : role === COAST ? 1.2 : 1);
        var ph = f.pulse[i];
        if (ph > 0) {
          var beat = Math.sin(time * 2.4 - ph * 24);
          if (beat > 0) { beat *= beat; beat *= beat; r *= 1 + 0.9 * beat * beat * beat; }
        }
        rad[i] = r;
        var depth = clamp(((vz + 1.35) / 2.7 * DEPTHS) | 0, 0, DEPTHS - 1);
        key[i] = depth * NC + f.palette[role];
        offs[key[i] + 1]++;
      }
      for (b = 0; b < NB; b++) { offs[b + 1] += offs[b]; fillAt[b] = offs[b]; }
      for (i = 0; i < N; i++) if (!hid[i]) order[fillAt[key[i]]++] = i;

      // Line segments. A segment is skipped while its ends belong to different forms, and
      // while it is stretched well past its length (so a hard push tears the wireframe).
      // Very small canvases are too small for them.
      if (w >= 90) {
        ctx.lineWidth = 1;
        for (n = 0; n < forms.length; n++) {
          if (!forms[n] || lineA[n] < 0.02) continue;
          var groups = forms[n].lines;
          for (var g = 0; g < groups.length; g++) {
            var idx = groups[g].idx, tear = groups[g].tear, faint = groups[g].role === FAINT;
            ctx.beginPath();
            for (j = 0; j < idx.length; j += 2) {
              var p = idx[j], q = idx[j + 1];
              if (pform[p] !== n || pform[q] !== n || hid[p] || hid[q]) continue;
              var ddx = pos[p * 3] - pos[q * 3], ddy = pos[p * 3 + 1] - pos[q * 3 + 1], ddz = pos[p * 3 + 2] - pos[q * 3 + 2];
              if (ddx * ddx + ddy * ddy + ddz * ddz > tear[j >> 1]) continue;
              ctx.moveTo(sx[p], sy[p]);
              ctx.lineTo(sx[q], sy[q]);
            }
            ctx.strokeStyle = faint ? colors[C_HAIR] : colors[forms[n].palette[groups[g].role]];
            ctx.globalAlpha = lineA[n] * (faint ? 1 : lightBg ? 0.62 : 0.5);
            ctx.stroke();
          }
        }
      }

      // Dots: one path per bucket. The smallest are squares, which read the same and cost less.
      var far = lightBg ? 0.4 : 0.28, square = 1.6 / dpr;
      for (b = 0; b < NB; b++) {
        var from = offs[b], to = offs[b + 1];
        if (from === to) continue;
        ctx.fillStyle = colors[b % NC];
        ctx.globalAlpha = far + (1 - far) * ((b / NC) | 0) / (DEPTHS - 1);
        ctx.beginPath();
        for (j = from; j < to; j++) {
          i = order[j];
          var rr = rad[i];
          if (rr < square) ctx.rect(sx[i] - rr, sy[i] - rr, rr * 2, rr * 2);
          else { ctx.moveTo(sx[i] + rr, sy[i]); ctx.arc(sx[i], sy[i], rr, 0, TAU); }
        }
        ctx.fill();
      }

      // Labels (the cities on the globe forms), only while they face the viewer.
      var marks = curF.marks;
      if (opts.labels !== false && w >= 200 && marks.length && lineA[cur] > 0.05) {
        var small = unit < 150;
        ctx.font = "500 " + (small ? 9 : 11) + "px " + fontMono;
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        var hoverN = -1, hoverD = 40, hx = 0, hy = 0;
        for (n = 0; n < marks.length; n++) {
          i = marks[n].i;
          if (marks[n].hover) {
            // Hover marks: tested at the point's resting place (the pointer pushes the dot
            // itself away), on either side of the globe, only the one nearest the pointer.
            if (!ptr.on) continue;
            var fp = forms[cur].pos, mx3 = fp[i * 3], my3 = fp[i * 3 + 1], mz3 = fp[i * 3 + 2];
            var mvz0 = -mx3 * sY + mz3 * cY, mvz = my3 * sP + mvz0 * cP;
            var mpr = CAM / Math.max(0.5, CAM - mvz);
            var mhx = cx + (mx3 * cY + mz3 * sY) * unit * mpr, mhy = cy - (my3 * cP - mvz0 * sP) * unit * mpr;
            var md = Math.sqrt((mhx - ptr.x) * (mhx - ptr.x) + (mhy - ptr.y) * (mhy - ptr.y));
            if (md < hoverD) { hoverD = md; hoverN = n; hx = mhx; hy = mhy; }
            continue;
          }
          if (pform[i] !== cur || hid[i]) continue;
          var show = clamp((sp[i] - 1) * 16, 0, 1) * lineA[cur];
          if (show < 0.03) continue;
          var left = marks[n].side ? marks[n].side === "left" : sx[i] < cx, text = marks[n].text, gapX = small ? 9 : 12;
          ctx.globalAlpha = show;
          ctx.strokeStyle = colors[C_GOLD];
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx[i], sy[i], small ? 4.5 : 6.5, 0, TAU);
          ctx.stroke();
          ctx.textAlign = left ? "right" : "left";
          ctx.strokeStyle = colors[C_INK0];
          ctx.lineWidth = 3.5;
          ctx.strokeText(text, sx[i] + (left ? -gapX : gapX), sy[i]);
          ctx.fillStyle = colors[C_PAPER];
          ctx.fillText(text, sx[i] + (left ? -gapX : gapX), sy[i]);
        }
        if (hoverN >= 0) {
          var hm = marks[hoverN], hleft = hm.side ? hm.side === "left" : hx > cx, hgap = small ? 9 : 12;
          ctx.globalAlpha = clamp((40 - hoverD) / 12, 0, 1) * lineA[cur];   // full within 28px
          ctx.strokeStyle = colors[C_GOLD];
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(hx, hy, small ? 4.5 : 6.5, 0, TAU);
          ctx.stroke();
          ctx.textAlign = hleft ? "right" : "left";
          ctx.strokeStyle = colors[C_INK0];
          ctx.lineWidth = 3.5;
          ctx.strokeText(hm.text, hx + (hleft ? -hgap : hgap), hy);
          ctx.fillStyle = colors[C_PAPER];
          ctx.fillText(hm.text, hx + (hleft ? -hgap : hgap), hy);
        }
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- loop ---------- */

    // Animate only while started, on screen, in a visible tab, with motion allowed.
    function running() {
      return wanted && seen && !reduced && !dead && !document.hidden && cur >= 0;
    }

    function frame(now) {
      rafId = 0;
      if (!running()) return;
      var dt = clamp((now - lastNow) / 1000, 0.001, 0.034);
      lastNow = now;
      update(dt);
      render();
      rafId = window.requestAnimationFrame(frame);
    }

    // Start or stop the loop to match the state above.
    function sync() {
      if (dead) return;
      reduced = mqReduce.matches || docEl.hasAttribute("data-reduce-motion");
      var run = running();
      if (run) {
        if (!rafId) {
          lastNow = window.performance.now() - 16;
          lastY = window.pageYOffset || 0;      // scroll while paused is not wind
          firstFrame = true;
          yawBVel = 0;
          rafId = window.requestAnimationFrame(frame);
        }
      } else {
        if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
        wake();
      }
      if (run !== wasRunning) {
        wasRunning = run;
        emit("figure:run", { running: run });
      }
    }

    // Outside the loop, draw only when something changed: one still frame per request.
    // Under reduced motion that frame is the settled form; a stopped figure stays as it was.
    // A figure that is only waiting to scroll into view draws nothing: its loop will.
    function wake() {
      if (dead || stillQueued || cur < 0 || !near || running()) return;
      if (wanted && !reduced && !document.hidden) return;
      stillQueued = true;
      window.requestAnimationFrame(function () {
        stillQueued = false;
        if (dead || running() || cur < 0) return;
        if (reduced || snapPending || !placed) settle();
        render();
      });
    }

    /* ---------- input ---------- */

    // Pointer position in canvas pixels, also when CSS scales the canvas.
    function place(e) {
      var box = canvas.getBoundingClientRect();
      var kx = box.width > 0 && w > 0 ? w / box.width : 1, ky = box.height > 0 && h > 0 ? h / box.height : 1;
      var nx = (e.clientX - box.left) * kx, ny = (e.clientY - box.top) * ky;
      var dtp = Math.max(4, e.timeStamp - ptr.moveT);
      if (ptr.on) ptr.speed = ptr.speed * 0.6 + Math.sqrt((nx - ptr.x) * (nx - ptr.x) + (ny - ptr.y) * (ny - ptr.y)) / dtp * 400;
      ptr.x = nx; ptr.y = ny; ptr.moveT = e.timeStamp;
    }

    on(canvas, "pointerdown", function (e) {
      if (!interactive || (e.pointerType === "mouse" && e.button !== 0)) return;
      ptr.on = false;                         // a fresh contact has no speed yet
      place(e);
      ptr.on = true; ptr.down = true; ptr.poke = true; ptr.moved = false;
      ptr.id = e.pointerId; ptr.type = e.pointerType || "mouse";
      ptr.lastX = ptr.x0 = e.clientX; ptr.lastY = ptr.y0 = e.clientY; ptr.lastT = e.timeStamp;
      yawUVel = 0; pitUVel = 0; idleT = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not capturable: drag still works inside the canvas */ }
      canvas.classList.add("is-dragging");
      wake();
    });

    on(canvas, "pointermove", function (e) {
      if (!interactive) return;
      if (ptr.down) {
        if (e.pointerId !== ptr.id) return;
        place(e);
        var dx = e.clientX - ptr.lastX, dy = e.clientY - ptr.lastY;
        var dt = Math.max(4, e.timeStamp - ptr.lastT) / 1000;
        if (Math.abs(e.clientX - ptr.x0) + Math.abs(e.clientY - ptr.y0) > 6) ptr.moved = true;
        yawU += dx * DRAG;
        yawUVel = yawUVel * 0.55 + (dx * DRAG / dt) * 0.45;
        // Touch turns on the horizontal only: vertical swipes belong to the page. A vertical
        // drag raises or lowers the camera, inside the form's range.
        if (ptr.type !== "touch") {
          var tilt = tiltRange();
          pitU = clamp(pitU + dy * DRAG * 0.8, tilt[0], tilt[1]);
        }
        ptr.lastX = e.clientX; ptr.lastY = e.clientY; ptr.lastT = e.timeStamp;
        idleT = 0;
        wake();
      } else if (e.pointerType !== "touch" && mqFine.matches) {
        place(e);
        ptr.on = true;
        ptr.type = e.pointerType || "mouse";
      }
    });

    function release(e) {
      if (!ptr.down || (e && e.pointerId !== ptr.id)) return;
      ptr.down = false;
      if (!e || e.timeStamp - ptr.lastT > 90 || reduced) yawUVel = 0;   // held still before letting go: no throw
      yawUVel = clamp(yawUVel, -16, 16);
      if (!e || ptr.type === "touch" || e.type !== "pointerup") ptr.on = false;
      idleT = 0;
      canvas.classList.remove("is-dragging");
      wake();
    }
    on(canvas, "pointerup", release);
    on(canvas, "pointercancel", release);
    on(canvas, "lostpointercapture", release);
    on(canvas, "pointerleave", function () { if (!ptr.down) ptr.on = false; });

    if (opts.look) {
      on(window, "pointermove", function (e) {
        if (e.pointerType === "touch") return;
        look.x = e.clientX; look.y = e.clientY; look.on = true;
      }, { passive: true });
      on(document, "mouseleave", function () { look.on = false; });
    }

    on(opts.keyTarget || canvas, "keydown", function (e) {
      var k = e.key;
      if (interactive && (k === "ArrowLeft" || k === "ArrowRight")) {
        var turn = k === "ArrowRight" ? 1 : -1;
        if (reduced || !running()) yawU += turn * 0.4;
        else yawUVel = clamp(yawUVel + turn * 3.4, -16, 16);
        idleT = 0;
        wake();
      } else if (!(opts.onKey && opts.onKey(e))) {
        return;
      }
      e.preventDefault();
    });

    function setInteractive(v) {
      interactive = !!v;
      canvas.classList.toggle("is-interactive", interactive);
      if (!interactive) { release(null); ptr.on = false; }
    }

    /* ---------- observers ---------- */

    on(window, "resize", measure, { passive: true });
    on(document, "visibilitychange", sync);
    var observers = [];
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(measure);
      ro.observe(canvas);
      observers.push(ro);
    }
    // Theme, mode and the lab's reduce-motion checkbox are all attributes on <html>.
    if ("MutationObserver" in window) {
      var mo = new MutationObserver(function () {
        readTheme();
        sync();
      });
      mo.observe(docEl, { attributes: true, attributeFilter: ["data-theme", "data-mode", "data-reduce-motion"] });
      observers.push(mo);
    }
    undo.push(onMedia(mqLight, readTheme));
    undo.push(onMedia(mqReduce, sync));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(readTheme);
    // Moving the window to a screen with another pixel ratio does not always fire resize.
    var dprOff = null;
    (function watchDpr() {
      if (dead) return;
      var mq = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");
      dprOff = onMedia(mq, function () {
        dprOff();
        measure();
        watchDpr();
      });
    })();
    undo.push(function () { if (dprOff) dprOff(); });

    // Nothing is built and nothing animates until the stage is near the viewport: the first
    // form is built when it comes within half a screen, the loop runs only while it shows.
    function prewarm() {
      if (dead || !near || cur < 0) return;
      form(cur);
      wake();
    }
    function enter(nowSeen) {
      if (nowSeen === seen) return;
      seen = nowSeen;
      if (seen && gatherMode === "enter" && !reduced && cur >= 0) needGather = true;
      sync();
    }
    if ("IntersectionObserver" in window) {
      var ioNear = new IntersectionObserver(function (entries) {
        var was = near;
        near = entries[entries.length - 1].isIntersecting;
        if (near && !was) {
          if (window.requestIdleCallback) window.requestIdleCallback(prewarm, { timeout: 600 });
          else window.setTimeout(prewarm, 60);
        }
      }, { rootMargin: num(opts.margin, 50) + "% 0px", threshold: 0 });
      ioNear.observe(canvas);
      var ioSeen = new IntersectionObserver(function (entries) {
        enter(entries[entries.length - 1].isIntersecting);
      }, { threshold: 0 });
      ioSeen.observe(canvas);
      observers.push(ioNear, ioSeen);
    } else {
      near = true;
      seen = true;
    }

    /* ---------- start ---------- */

    alloc(opts.points === undefined || opts.points === "auto" ? autoPoints(canvas) : opts.points);
    reduced = mqReduce.matches || docEl.hasAttribute("data-reduce-motion");
    canvas.classList.toggle("is-interactive", interactive);
    if (stageEl) stageEl.classList.add("is-live");
    if (!canvas.hasAttribute("aria-hidden")) {
      if (!canvas.hasAttribute("role")) canvas.setAttribute("role", "img");
      if (!canvas.hasAttribute("aria-label") && !canvas.hasAttribute("aria-labelledby")) {
        canvas.setAttribute("aria-label", opts.label || "3D figure of dots");
      }
    }
    measure();
    readTheme();
    lastY = window.pageYOffset || 0;
    var first = opts.form || canvas.getAttribute("data-figure");
    if (formId(first) < 0) first = LIB[0].slug;
    setForm(first);
    sync();

    var api = {
      canvas: canvas,
      setForm: setForm,
      getForm: function () { return cur < 0 ? null : LIB[cur].slug; },
      // Turn. setYaw / setPitch are absolute offsets from the resting view (for scroll-driven
      // rotation); turnBy is relative and eases back; spin is a throw, in radians per second.
      setYaw: function (r, o) {
        sceneYaw = +r || 0;
        if (o && o.instant) { firstFrame = true; yawBVel = 0; }
        wake();
      },
      setPitch: function (r) { scenePitch = clamp(+r || 0, -1.2, 1.2); wake(); },
      turnBy: function (r) { turnLeft += +r || 0; idleT = 10; },
      spin: function (v) { yawUVel = clamp(yawUVel + (+v || 0), -16, 16); idleT = 0; },
      // Loosen the cloud: 0 is the gathered form, 1 a loose cloud with no wireframe. It holds
      // until set again. puff is one short breath, like the one at a change of form.
      burst: function (amount) { hold = clamp(+amount || 0, 0, 1); },
      puff: function (strength) { kick = clamp(strength === undefined ? 1 : +strength || 0, 0, 2); },
      scatter: function () { if (running()) scatter(); else if (!reduced) needGather = true; },
      // Size and place of the figure inside its canvas: scale 1 is the fit, x and y are
      // fractions of the canvas (0, 0 is the middle). Eased, or at once with { instant: true }.
      setView: function (v, o) {
        v = v || {};
        if (typeof v.scale === "number") viewGoal.s = clamp(v.scale, 0.05, 4);
        if (typeof v.x === "number") viewGoal.x = v.x;
        if (typeof v.y === "number") viewGoal.y = v.y;
        if ((o && o.instant) || !running()) {
          view.s = viewGoal.s; view.x = viewGoal.x; view.y = viewGoal.y;
          applyView();
          wake();
        }
      },
      setInteractive: setInteractive,
      isInteractive: function () { return interactive; },
      setPoints: function (n) {
        var want = n === "auto" ? autoPoints(canvas) : n;
        if (dead || clamp(Math.round(want) || 0, MIN_POINTS, MAX_POINTS) === N) return;
        alloc(want);
        placed = false;
        snapPending = true;
        wake();
      },
      getPoints: function () { return N; },
      start: function () { wanted = true; sync(); },
      stop: function () { wanted = false; sync(); },
      isRunning: running,
      isReduced: function () { return reduced; },
      measure: measure,
      // Re-read the colors, after the canvas's own color tokens changed (e.g. --gold set on it).
      retheme: function () { readTheme(); },
      // true once, after a pointer press that turned into a drag (so a click is not a click)
      tookDrag: function () { var m = ptr.moved; ptr.moved = false; return m; },
      destroy: function () {
        if (dead) return;
        dead = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
        undo.forEach(function (off) { off(); });
        observers.forEach(function (o) { o.disconnect(); });
        undo = []; observers = []; forms = [];
        canvas.classList.remove("is-interactive", "is-dragging");
        if (stageEl) stageEl.classList.remove("is-live");
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (canvas._figure === api) canvas._figure = null;
      }
    };
    return api;
  }

  /* ============================================================
     3. PUBLIC API: window.Figure (documented at the top of this file)
     ============================================================ */

  function mount(canvas, options) {
    if (!canvas) return null;
    if (canvas._figure) return canvas._figure;
    var api = createEngine(canvas, options || {});
    if (api) canvas._figure = api;
    return api;
  }

  // Declarative stages: <canvas data-figure="camera">, mounted when the page is parsed.
  function mountAll(root) {
    var list = (root || document).querySelectorAll("canvas[data-figure]"), out = [];
    for (var n = 0; n < list.length; n++) {
      var c = list[n];
      if (c.hasAttribute("data-figure-manual")) continue;
      var points = c.getAttribute("data-figure-points");
      out.push(mount(c, {
        points: points && points !== "auto" ? parseInt(points, 10) : "auto",
        interactive: !c.hasAttribute("data-figure-static"),
        look: c.hasAttribute("data-figure-look"),
        gather: c.getAttribute("data-figure-gather") === "enter" ? "enter" : c.getAttribute("data-figure-gather") === "none" ? false : true
      }));
    }
    return out;
  }

  var Figure = {
    mount: mount,
    mountAll: mountAll,
    get: function (canvas) { return (canvas && canvas._figure) || null; },
    has: function (slug) { return formId(slug) >= 0; },
    forms: LIB.map(function (def) { return def.slug; }),
    // Lab hook: add a form from another file, before anything mounts that uses it.
    // def: { slug, build(B), seed, bake: { yaw, pitch, roll, scale, center }, view: { rest, min,
    // max } (degrees), turntable, push, occluders, palette: [color indexes, see Figure.colors;
    // entries past the fourth color roles 5, 6, ...] }; the fields are those of LIB.
    register: function (def) {
      if (!def || !def.slug || typeof def.build !== "function" || formId(def.slug) >= 0) return false;
      LIB.push({ slug: def.slug, build: def.build, seed: def.seed || 97, bake: def.bake || {}, view: def.view,
        turntable: def.turntable, push: def.push, rigid: def.rigid, occluders: def.occluders, palette: def.palette || [0, 3, 2, 1] });
      BY_SLUG[def.slug] = LIB.length - 1;
      Figure.forms.push(def.slug);
      return true;
    },
    roles: { INK: INK, ACCENT: ACCENT, HIGH: HIGH, FAINT: FAINT, COAST: COAST, X1: 5, X2: 6, X3: 7, X4: 8, X5: 9, X6: 10, X7: 11 },
    colors: COLOR_INDEX,
    util: { clamp: clamp, smooth: smooth, spline: spline, rrect: rrect, along: along, lattice: lattice, onLand: onLand, TAU: TAU }
  };

  if (typeof module !== "undefined" && module.exports) {
    // headless shape checks in Node
    module.exports = { buildForm: buildForm, buildForms: buildForms, LIB: LIB, formId: formId, onLand: onLand };
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    window.Figure = Figure;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mountAll(); });
    else mountAll();
  }
})();
