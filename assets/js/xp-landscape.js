/* Experience: the landscape (DESIGN.md, "Experience: the landscape").
   Loaded only by experience.html (front matter `scripts`, after assets/js/figure.js).
   Styles: styles/xp-landscape.css. Markup: <template id="xl-template"> in
   _includes/xp-landscape.html, cloned into .xl-slot when the stage goes live; its JSON block
   holds each entry's numbers and its <article class="xl-entry"> list the cards.

   WHEN   A desktop window (1100 x 680 and up, a fine pointer), motion allowed, no forced
          colors, and the reader has not picked "List view" this session (sessionStorage
          "xp-view"). Otherwise the page is the band and the list, and nothing is built.

   THE SCENE  One landscape of the track record. Time runs diagonally across the screen (the
              past to the upper left, Present to the lower right). Every entry is one matte
              block on its lane: Work, Clubs · Leadership, Projects, Education (a hairline).
              Its footprint is its true duration; its height is its kind.
   COLOUR     From `scene.field`: finance cobalt, tech mint, AI rose, school and personal
              saffron; two fields wear the first with an edge of the second. Red is only the
              readhead. Approximate ends taper (lower and fainter); months still ahead of
              the readhead are glass, so the whole shape is there before it happens.
   TEXT       Printed into the fabric: each name on the top of its block (on its front face when
              the camera is low), its dates too on the entry in focus; a block too short for
              its name has it painted on the ground of its own track, just past its end or
              before its start. Dates are only as precise as the page's own date line for the
              entry (`when`): months where it names months, years otherwise. Present is painted
              on the ground and the lane names ride just ahead of the readhead. One floating
              tag only, for the block under the pointer, which also gets a thin outline.
   FOCUS      The entry in focus (the one clicked, else the main entry under the readhead) is
              in full colour and grows taller from the ground, its span lit on its lane with its start and end
              printed on the ground; everything else steps back. Its dot model (`scene.form`:
              a form from figure.js or assets/js/forms/, or the eagle drawn here) is shown in
              the card: it fades in turning into place as the old one fades out, its own
              moving points run, and it can be dragged to turn. A phase inside an entry (the
              Eagle Scout rank) names the block and the card, raises the block from that month
              and morphs the model.
   SCROLL     The stage is pinned for the whole journey from Present back to the oldest entry.
              The page scroll is a track: a long rest at Present, a slope of PXM_MONTH px a
              month, and a rest of PXM_REST px at every month the page states as a start or an
              end (and at a rank), where time holds still. The shown month follows the scroll
              with a light damping (about 70 ms, no speed cap), so it never trails it. The
              readhead stands for the whole month it is in: the slice is drawn at the month's
              end. Past either end the page scrolls on.
   INPUT      Click a block: travel to its last month (Present if ongoing) and bring its lane
              toward the middle, where it stays until the next click or "Reset view". Drag to
              look around; Alt- or ctrl-wheel (and pinch) to dolly; double-click or "Reset
              view" to return. Shift-drag or the year line scrubs time. With the stage focused:
              arrows by month, Page Up and Page Down by stop, Home and End, Enter to step
              through the entries at the readhead. "Show as a list" and "Skip timeline" appear
              on focus. A #hash of an entry opens on it.
   CALM       Nothing moves unless the reader moves it: hover only outlines, the camera never
              leans, cranes or pans by itself, and the card's model holds its angle.

   Performance: one rAF loop that runs only while something moves and the stage is on screen;
   canvases at a pixel ratio of at most 2. window.XPL = { on(), state(), go(month),
   select(ref) } is there for checks. */

(function () {
  "use strict";

  var docEl = document.documentElement;
  var tpl = document.getElementById("xl-template");
  var slot = document.querySelector(".xl-slot");
  var toggle = document.querySelector(".xl-toggle");
  var nav = document.querySelector(".site-nav");

  if (!tpl || !slot || !("content" in tpl) || !window.matchMedia || !window.requestAnimationFrame || !window.IntersectionObserver) {
    docEl.classList.remove("xl-pre");
    return;
  }

  var mqDesk = window.matchMedia("(min-width: 1100px) and (min-height: 680px) and (pointer: fine)");
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqForced = window.matchMedia("(forced-colors: active)");
  var mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  var STORE = "xp-view";

  function reduced() { return mqReduce.matches || docEl.hasAttribute("data-reduce-motion"); }
  function listChosen() { try { return window.sessionStorage.getItem(STORE) === "list"; } catch (e) { return false; } }

  /* ================= the engine: built once, the first time the stage goes live ================= */

  function engine(sec, DATA, cards) {
    /* ================= data ================= */

    var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var Y0 = parseInt(String(sec.getAttribute("data-origin") || "2022").split("-")[0], 10) || 2022;   // month 0 = January of the origin year
    function monthOf(s) { var p = String(s).split("-"); return (parseInt(p[0], 10) - Y0) * 12 + (parseInt(p[1], 10) || 1) - 1; }
    var NOW = monthOf(sec.getAttribute("data-now") || "2026-12") + 1;   // the Present edge: the end of the build month
    // The readhead travels from the first month of the oldest entry (at most a year before the
    // origin) to the build month; the ground starts a little before that.
    var FIRST = DATA.reduce(function (m, d) { return Math.min(m, monthOf(d.start)); }, NOW - 1);
    var T_MIN = Math.max(FIRST, -12) + 0.5, T_MAX = NOW - 0.5, FLOOR0 = Math.floor(T_MIN) - 2;

    // The card's models: forms of the site's figure (assets/js/figure.js and assets/js/forms/).
    function formExists(slug) { return !!(slug && window.Figure && Figure.has && Figure.has(slug)); }
    function mName(m) { var a = Y0 * 12 + Math.floor(m); return MON[((a % 12) + 12) % 12] + " " + Math.floor(a / 12); }
    function yearOf(m) { return Math.floor((Y0 * 12 + Math.floor(m)) / 12); }

    // World: x = time (Present at 0, older negative), z = across the lanes, y = up.
    var MONTH = 20;
    var LANES = [
      { id: "work", name: "Work", tw: 84, h: 28, gap: 14 },
      { id: "clubs", name: "Clubs · Leadership", tw: 42, h: 15, gap: 14 },
      { id: "projects", name: "Projects", tw: 30, h: 9, gap: 8 },
      { id: "education", name: "Education", tw: 18, h: 3, gap: 0 }
    ];
    var LANE_GAP = 70, SLICE_H = 64;
    var GLASS_AHEAD = 18;                  // months of glass drawn ahead of the readhead
    var PRI = { work: 0, clubs: 2, projects: 3, education: 4 };

    function initials(s) {
      var w = String(s).split(/\s+/);
      if (/^[A-Z0-9.]{2,}$/.test(w[0])) return w[0];
      return w.filter(function (x) { return /^[A-ZÀ-Ý]/.test(x); }).map(function (x) { return x[0]; }).join("");
    }

    var LANE_OF = { roles: "work", leadership: "clubs", project: "projects", education: "education" };
    var entries = DATA.map(function (d) {
      var e = Object.create(d);
      e.lane = LANE_OF[d.kind] || "projects";
      e.m0 = monthOf(d.start);
      e.ongoing = d.end === "present";
      e.m1 = e.ongoing ? NOW : monthOf(d.end) + 1;
      e.a = Math.max(e.m0, FLOOR0);
      e.clipped = e.m0 < FLOOR0;
      e.short = initials(d.plate);

      var span = e.m1 - e.a;
      e.taper0 = e.clipped ? 0 : Math.min(d.softStart || 0, 4, span / 3);
      e.taper1 = e.ongoing ? 0 : Math.min(d.softEnd || 0, 4, span / 3);
      e.monthly = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(d.when || "");
      e.phs = (d.phases || []).map(function (p) { return { m0: monthOf(p.start), plate: p.label, sub: p.label, form: p.form, rank: !!p.rank }; });
      e.phs.forEach(function (p, i, a) { p.m1 = i + 1 < a.length ? a[i + 1].m0 : e.m1; p.i = i; });
      if (!d.form && e.phs.length) e.form = e.phs[0].form;
      e.hasForm = formExists(e.form);
      return e;
    });
    function phaseAt(e, m) { var p = null; e.phs.forEach(function (q) { if (!p || m >= q.m0) p = q; }); return p; }
    function segOf(e, m) { if (e.members) return e.open; var p = phaseAt(e, m); return p ? p.i : 0; }
    function formOf(e, m) {
      if (e.members) return e.members[e.open].form;
      var p = phaseAt(e, m == null ? r : m); return p && p.form && formExists(p.form) ? p.form : e.form;
    }
    function hOf(e, m) { var p = phaseAt(e, m); return e.h * (p && p.rank ? 1.3 : 1); }

    // A stack: the entries that share `scene.stack` stand in one track as one block, a slice each
    // (newest at the bottom), whose slices add up to the height of a Work block. Its card lists
    // them; the open one's model is shown.
    var STACK_H = 28, STACK_LABEL = {};
    try { STACK_LABEL = JSON.parse(sec.getAttribute("data-stacks") || "{}") || {}; } catch (err) { STACK_LABEL = {}; }
    var stackOf = {};
    entries = entries.filter(function (e) {
      if (!e.stack) return true;
      (stackOf[e.stack] = stackOf[e.stack] || []).push(e);
      return false;
    });
    Object.keys(stackOf).forEach(function (k) {
      var ms = stackOf[k].sort(function (a, b) { return b.m0 - a.m0 || String(a.name).localeCompare(String(b.name)); });
      var g = { ref: "stack-" + k, kind: "project", lane: "projects", stackKey: k, members: ms, open: 0,
        plate: STACK_LABEL[k] || k, name: STACK_LABEL[k] || k, field: "tech ai", softStart: 0, softEnd: 0,
        lead: false, current: false, phs: [], taper0: 0, taper1: 0, hasForm: true };
      g.m0 = Math.min.apply(null, ms.map(function (m) { return m.m0; }));
      g.m1 = Math.max.apply(null, ms.map(function (m) { return m.m1; }));
      g.a = Math.max(g.m0, FLOOR0); g.clipped = g.m0 < FLOOR0;
      g.ongoing = ms.some(function (m) { return m.ongoing; }) && g.m1 === NOW;
      g.monthly = ms.every(function (m) { return m.monthly; });
      g.short = initials(g.plate);
      ms.forEach(function (m, i) { m.parent = g; m.slot = ms.length - 1 - i; });   // the newest at the bottom
      entries.push(g);
    });

    var byRef = {};
    entries.forEach(function (e) { byRef[e.ref] = e; (e.members || []).forEach(function (m) { byRef[m.ref] = m; }); });

    var zCursor = 0;
    LANES.forEach(function (lane) {
      var list = entries.filter(function (e) { return e.lane === lane.id; }).sort(function (a, b) { return a.m0 - b.m0; });
      var ends = [];
      list.forEach(function (e) {
        var t = 0;
        while (ends[t] > e.m0) t++;
        ends[t] = e.m1 + (e.taper1 ? 2 : 0);              // a fading end keeps its track clear a little longer
        e.track = t;
      });
      lane.n = Math.max(1, ends.length);
      lane.z0 = zCursor;
      lane.z1 = zCursor + lane.n * lane.tw + (lane.n - 1) * lane.gap;
      lane.zc = (lane.z0 + lane.z1) / 2;
      list.forEach(function (e) {
        e.L = lane;
        e.z0 = lane.z0 + e.track * (lane.tw + lane.gap);
        e.z1 = e.z0 + lane.tw;
        e.zc = (e.z0 + e.z1) / 2;
        e.h = e.members ? STACK_H : lane.h;
        (e.members || []).forEach(function (m) {
          var hs = STACK_H / e.members.length;
          m.L = lane; m.track = e.track; m.z0 = e.z0; m.z1 = e.z1; m.zc = e.zc;
          m.yBase = m.slot * hs; m.h = hs - 0.9;                // a hairline gap between slices
        });
      });
      zCursor = lane.z1 + LANE_GAP;
    });
    var Z_BACK = LANES[0].z0, Z_FRONT = LANES[LANES.length - 1].z1, Z_MID = (Z_BACK + Z_FRONT) / 2;

    // Snap points: the middle of every month in which something starts or ends, and Present.
    var detents = {};
    entries.forEach(function (e) {
      // Only dates the page states to the month are stops; a rank inside an entry is one too.
      e.phs.forEach(function (p) { if (p.rank && p.m0 + 0.5 >= T_MIN) (detents[p.m0] = detents[p.m0] || { starts: [], ends: [] }).starts.push({ plate: p.plate }); });
      if (!e.monthly) return;
      if (e.m0 + 0.5 >= T_MIN - 1e-6) (detents[e.m0] = detents[e.m0] || { starts: [], ends: [] }).starts.push(e);
      if (!e.ongoing && e.m1 - 1 <= T_MAX) (detents[e.m1 - 1] = detents[e.m1 - 1] || { starts: [], ends: [] }).ends.push(e);
    });
    var snaps = Object.keys(detents).map(function (k) { return parseInt(k, 10) + 0.5; });
    snaps.push(T_MAX);

    var FIELD_KEY = { finance: "fin", tech: "tech", ai: "ai", school: "school", personal: "school" };
    function fieldsOf(e) {
      if (!e._f) {
        e._f = String(e.field || "").split(/\s+/).map(function (w) { return FIELD_KEY[w]; }).filter(Boolean);
        if (!e._f.length) e._f = ["school"];
      }
      return e._f;
    }
    var FIELD_NAME = { fin: "Finance", tech: "Tech", ai: "AI", school: "School · Personal" };
    function fieldName(e) {
      var fs = fieldsOf(e);
      if (fs[0] === "school") return /personal/.test(e.field) ? "Personal" : "School";
      return fs.map(function (k) { return FIELD_NAME[k]; }).join(" / ");
    }
    function fmtM(m, soft, e) { return e && !e.monthly ? String(yearOf(m)) : (soft ? "~" : "") + mName(m); }
    // A range as precise as the page's own date for the entry: months where it names months
    // (or for a phase that starts in a named month), years otherwise. Never "~".
    function rangeSeg(e, m0, m1, monthly) {
      var first = m0 === e.m0, last = m1 === e.m1, mo = monthly === undefined ? e.monthly : monthly;
      function f(m) { return mo ? mName(m) : String(yearOf(m)); }
      var a = first && e.clipped ? String(yearOf(m0)) : f(m0);
      var b = last && e.ongoing ? "Present" : f(m1 - 1);
      if (a === b) return a + (last && m1 > NOW ? " · Expected" : "");
      if (mo && !(first && e.clipped) && !(last && e.ongoing) && yearOf(m0) === yearOf(m1 - 1)) a = MON[((m0 % 12) + 12) % 12];
      return a + "–" + b + (last && m1 > NOW ? " · Expected" : "");
    }
    function rangeOf(e) { return rangeSeg(e, e.m0, e.m1); }
    function varOf(e) { return "var(--xl-" + fieldsOf(e)[0] + ")"; }
    function var2Of(e) { var k = fieldsOf(e)[1]; return k ? "var(--xl-" + k + ")" : ""; }

    /* ================= DOM ================= */

    var stage = sec, pin = stage.querySelector(".xl-pin");
    var canvas = pin.querySelector(".xl-canvas"), ctx = canvas.getContext("2d");
    var heroCanvas = pin.querySelector(".xl-hero-canvas");
    var monthEl = pin.querySelector(".xl-month"), eventsEl = pin.querySelector(".xl-events");
    var cardEl = pin.querySelector(".xl-card"), bodyEl = cardEl.querySelector(".xl-card-body"), slotEl = cardEl.querySelector(".xl-model");
    var yearsEl = pin.querySelector(".xl-years"), ticksEl = yearsEl.querySelector(".xl-ticks");
    var markEl = yearsEl.querySelector(".xl-mark"), selbarEl = yearsEl.querySelector(".xl-selbar");
    var projEl = yearsEl.querySelector(".xl-axis-proj"), resetEl = pin.querySelector(".xl-reset");
    var liveEl = pin.querySelector(".xl-live"), hintEl = pin.querySelector(".xl-hint");
    var live = false, hintQuiet = false;

    /* ================= colours ================= */

    var C = {}, probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    function rgb(str) {
      probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = str; probe.fillRect(0, 0, 1, 1);
      var d = probe.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    function css(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a == null ? 1 : a) + ")"; }
    // WCAG relative luminance and contrast ratio.
    function relLum(c) {
      function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
    }
    function contrast(a, b) { var la = relLum(a), lb = relLum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
    function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
    function readColors() {
      var cs = getComputedStyle(docEl);
      function v(n, fb) { return (cs.getPropertyValue(n) || "").trim() || fb; }
      var bg = rgb(v("--ink-0", "#121212"));
      function solid(n, fb) { var c = rgb(v(n, fb)); return mix(bg, c, c[3]); }
      C = {
        bg: bg, paper: solid("--paper", "#f5f5f2"), dim: solid("--paper-dim", "#c2c2bf"),
        faint: solid("--paper-faint", "#a3a3a0"), red: solid("--red", "#ff5a52"),
        fin: solid("--xl-fin", "#4dabf7"), tech: solid("--xl-tech", "#63e6be"), ai: solid("--xl-ai", "#f783ac"), school: solid("--xl-school", "#ffd43b"),
        finInk: solid("--xl-fin-ink", "#4dabf7"), techInk: solid("--xl-tech-ink", "#63e6be"), aiInk: solid("--xl-ai-ink", "#f783ac"), schoolInk: solid("--xl-school-ink", "#ffd43b"),
        hair: solid("--hairline", "rgba(245,245,242,.12)"), hairStrong: solid("--hairline-strong", "rgba(245,245,242,.5)"),
        mono: v("--font-mono", "monospace"), display: v("--font-display", "sans-serif"),
        dark: (bg[0] + bg[1] + bg[2]) < 384
      };
      C.mute = mix(C.bg, C.faint, 0.55);
    }
    function colOf(e) { return C[fieldsOf(e)[0]]; }
    function inkOf(e) { return C[fieldsOf(e)[0] + "Ink"] || colOf(e); }
    function stripeOf(e) { var k = fieldsOf(e)[1]; return k ? C[k] : null; }

    /* ================= camera ================= */

    var VIEW0 = { yaw: 1.02, pitch: 0.52, dist: 900 }, LOOK_BACK = 8;
    var LIM = { yaw: [-2.4, 2.4], pitch: [0.08, 1.38], dist: [300, 2400] };
    var view = { yaw: VIEW0.yaw, pitch: VIEW0.pitch, dist: VIEW0.dist };
    var cam = { m: T_MAX, v: 0, yaw: view.yaw, pitch: view.pitch, dist: view.dist, z: Z_MID, zGoal: Z_MID };
    var W = 1, H = 1, DPR = 1, FL = 1, OX = 0, OY = 0, K = 1;
    var E = [0, 0, 0], R = [1, 0, 0], U = [0, 1, 0], F = [0, 0, -1], NEAR = 24;

    function X(m) { return (m - NOW) * MONTH * K; }

    function setCamera() {
      var yaw = cam.yaw, pitch = clamp(cam.pitch + (1 - burst()) * 0.15, 0.05, 1.45);
      var dist = cam.dist * introDist();
      var tx = X(Math.max(cam.m - LOOK_BACK, T_MIN + 4)), tz = cam.z;
      var cp = Math.cos(pitch), sp = Math.sin(pitch);
      E = [tx + dist * cp * Math.sin(yaw), dist * sp, tz + dist * cp * Math.cos(yaw)];
      var f = [tx - E[0], -E[1], tz - E[2]], fl = Math.hypot(f[0], f[1], f[2]);
      F = [f[0] / fl, f[1] / fl, f[2] / fl];
      var rl = Math.hypot(F[2], F[0]);
      R = [-F[2] / rl, 0, F[0] / rl];
      U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    }
    var V = [0, 0, 0];
    function toView(x, y, z) {
      var dx = x - E[0], dy = y - E[1], dz = z - E[2];
      V[0] = dx * R[0] + dy * R[1] + dz * R[2];
      V[1] = dx * U[0] + dy * U[1] + dz * U[2];
      V[2] = dx * F[0] + dy * F[1] + dz * F[2];
      return V;
    }
    function P(x, y, z) {
      var v = toView(x, y, z);
      if (v[2] < NEAR) return null;
      return { x: OX + FL * v[0] / v[2], y: OY - FL * v[1] / v[2], d: v[2] };
    }
    function poly(pts) {
      var vs = pts.map(function (p) { var v = toView(p[0], p[1], p[2]); return [v[0], v[1], v[2]]; });
      var out = [];
      for (var i = 0; i < vs.length; i++) {
        var a = vs[i], b = vs[(i + 1) % vs.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
        if (ain) out.push(a);
        if (ain !== bin) { var t = (NEAR - a[2]) / (b[2] - a[2]); out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), NEAR]); }
      }
      if (out.length < 2) return null;
      return out.map(function (v) { return { x: OX + FL * v[0] / v[2], y: OY - FL * v[1] / v[2] }; });
    }
    function trace(pts, close) {
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      if (close) ctx.closePath();
    }
    function line3(a, b, color, w, dash) {
      var p = poly([a, b]);
      if (!p || p.length < 2) return;
      ctx.strokeStyle = color; ctx.lineWidth = w || 1; ctx.setLineDash(dash || []);
      ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.stroke();
      ctx.setLineDash([]);
    }
    function quad(x0, x1, z0, z1, y, color) {
      var p = poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]);
      if (!p || p.length < 3) return null;
      trace(p, true); ctx.fillStyle = color; ctx.fill();
      return p;
    }

    // Text printed flat on a plane, as part of its surface. o: the centre of the text block, u:
    // the world direction the text runs, v: the world direction of "down" for the glyphs.
    // lines: [{ t, size (world units), font, color }]. Returns false when it would be too small.
    function printOn(o, u, v, lines, alpha, minPx) {
      var p0 = P(o[0], o[1], o[2]), pu = P(o[0] + u[0], o[1] + u[1], o[2] + u[2]), pv = P(o[0] + v[0], o[1] + v[1], o[2] + v[2]);
      if (!p0 || !pu || !pv) return false;
      var a = pu.x - p0.x, b = pu.y - p0.y, c = pv.x - p0.x, d = pv.y - p0.y;
      if (a < 0) { a = -a; b = -b; c = -c; d = -d; }               // always read left to right
      if (a * d - b * c <= 0.0001) return false;                     // seen edge-on or from behind
      var px = Math.hypot(c, d), gpx = lines[0].size * px;
      if (gpx < (minPx || 6.5)) return false;
      alpha *= clamp((34 - gpx) / 12, 0, 1);                        // too near the camera: fade out
      if (alpha < 0.02) return false;
      var total = 0;
      lines.forEach(function (l) { total += l.size * 1.22; });
      ctx.save();
      ctx.setTransform(DPR * a, DPR * b, DPR * c, DPR * d, DPR * p0.x, DPR * p0.y);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = alpha;
      var y = -total / 2;
      lines.forEach(function (l) {
        y += l.size;
        if (l.size * px >= 5.2) {
          ctx.font = l.font.replace("{s}", l.size.toFixed(2));
          ctx.fillStyle = l.color;
          ctx.fillText(l.t, 0, y);
        }
        y += l.size * 0.22;
      });
      ctx.restore();
      return true;
    }
    var widths = {};
    function widthOf(t, font, size) {
      var key = font + "|" + size.toFixed(2) + "|" + t;
      if (widths[key] === undefined) { ctx.font = font.replace("{s}", size.toFixed(2)); widths[key] = ctx.measureText(t).width; }
      return widths[key];
    }

    /* ================= time: the page scroll, pinned for the whole journey ================= */

    // The track: [{ y, m }] knots, y ascending and m descending; a pair with the same m is a rest.
    var PXM_MONTH = 66, PXM_REST = 130, REST_NOW = 620, REST_END = 360;
    var target = T_MAX, r = T_MAX, glide = null, idleT = 0, selfY = NaN, knots = [];
    function buildTrack() {
      var stops = snaps.filter(function (s) { return s < T_MAX - 0.01 && s > T_MIN + 0.01; }).sort(function (a, b) { return b - a; });
      var y = REST_NOW, m = T_MAX;
      knots = [{ y: 0, m: T_MAX }, { y: y, m: T_MAX }];
      stops.forEach(function (s) {
        y += (m - s) * PXM_MONTH; knots.push({ y: y, m: s });
        y += PXM_REST; knots.push({ y: y, m: s });
        m = s;
      });
      y += (m - T_MIN) * PXM_MONTH; knots.push({ y: y, m: T_MIN });
      y += REST_END; knots.push({ y: y, m: T_MIN });
    }
    function trackLen() { return knots[knots.length - 1].y; }
    function monthAtY(y) {
      if (y <= 0) return T_MAX;
      for (var i = 0; i < knots.length - 1; i++) {
        var a = knots[i], b = knots[i + 1];
        if (y <= b.y) return b.y === a.y ? b.m : lerp(a.m, b.m, (y - a.y) / (b.y - a.y));
      }
      return T_MIN;
    }
    function yAtM(m) {                   // the middle of a rest when m sits on one
      for (var i = 0; i < knots.length - 1; i++) {
        var a = knots[i], b = knots[i + 1];
        if (a.m === b.m && Math.abs(m - a.m) < 0.02) return i === 0 ? 0 : (a.y + b.y) / 2;
        if (a.m !== b.m && m < a.m && m > b.m) return lerp(a.y, b.y, (a.m - m) / (a.m - b.m));
      }
      return trackLen();
    }
    function onRest(m) { return snaps.some(function (s) { return Math.abs(s - m) < 0.01; }); }

    function navH() { return nav ? nav.offsetHeight : 64; }
    function trackTop() { return stage.getBoundingClientRect().top + window.pageYOffset - navH(); }
    function monthFromScroll() { return monthAtY(window.pageYOffset - trackTop()); }
    function scrollFor(m) { return trackTop() + yAtM(clamp(m, T_MIN, T_MAX)); }
    function writeScroll(y) {
      selfY = Math.round(y);
      try { window.scrollTo({ top: selfY, behavior: "instant" }); } catch (err) { window.scrollTo(0, selfY); }
    }
    function go(m) {                     // travel: clicks, keys, year line, soft landing
      m = clamp(m, T_MIN, T_MAX);
      target = m;
      var to = scrollFor(m), from = window.pageYOffset;
      glide = { from: from, to: to, t0: now(), dur: clamp(280 + Math.abs(to - from) / 90 * 22, 320, 1100) };
      act();
    }
    function set(m) {                    // be there now: scrubbing
      m = clamp(m, T_MIN, T_MAX);
      target = m; r = m; glide = null;
      writeScroll(scrollFor(m));
      act();
    }
    function nearestSnap(m) {
      var best = m, bd = 0.75;
      snaps.forEach(function (s) { var d = Math.abs(s - m); if (d < bd) { bd = d; best = s; } });
      return best;
    }
    function land() {
      if (!live || glide || drag) return;
      if (selExplicit && inside(selExplicit, target)) return;   // a clicked entry's month holds
      var y = window.pageYOffset;
      if (y < trackTop() - 2 || y > scrollFor(T_MIN) + 2) return;       // outside the journey
      if (onRest(target)) return;
      var s = nearestSnap(target);
      if (Math.abs(s - target) > 0.01) go(s);
    }
    window.addEventListener("scroll", function () {
      if (!live) return;
      var y = window.pageYOffset;
      if (Math.abs(y - selfY) <= 1) { act(); return; }
      selfY = NaN;
      glide = null;
      target = monthFromScroll();
      clearTimeout(idleT);
      idleT = setTimeout(land, 260);
      act();
    }, { passive: true });

    /* ================= state ================= */

    var hover = null, selExplicit = null, selShown = null;
    var lifts = {};
    var intro = { t: 1, on: false, start: 0, done: false };
    var hits = [];
    var raf = 0, lastT = 0, visible = true, built = false;

    function inside(e, m) { return e && m >= e.m0 && m < e.m1; }
    // The readhead rests in the middle of a month (r = k + 0.5) but stands for the whole of it:
    // the slice is drawn, and blocks are cut, at the end of that month. Otherwise the second
    // half of the month the reader is on would show as still to come.
    function edge() { return Math.min(r + 0.5, NOW); }
    function lit(e) { return inside(e, r); }
    function focusOf() { return selShown; }

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function burst() { return intro.t >= 1 ? 1 : easeInOut(clamp(intro.t / 0.85, 0, 1)); }
    function introDist() { return lerp(0.82, 1, burst()); }
    function riseOf(e) {
      if (intro.t >= 1) return 1;
      var d = clamp((NOW - e.m1) / (NOW - FLOOR0), 0, 1);
      return easeOut(clamp((intro.t - 0.08 - d * 0.6) / 0.24, 0, 1));
    }

    /* ================= layout ================= */

    var slot = { x: 0, y: 0, w: 1, h: 1 };
    function measure() {
      var top = navH(), h = (docEl.clientHeight || innerHeight) - top;
      stage.style.setProperty("--xl-top", top + "px");
      stage.style.setProperty("--xl-h", h + "px");
      stage.style.height = (h + trackLen()) + "px";
      W = pin.clientWidth; H = h;
      DPR = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      FL = Math.min(W, H * 1.6) * 1.05;
      OX = Math.round(W * 0.31); OY = Math.round(H * 0.56);
      buildYears();
      fitCard();
      measureSlot();
    }
    // The card must end above the year line: drop the tags and the link when it would not.
    function fitCard() {
      cardEl.classList.remove("is-tight");
      var limit = yearsEl.getBoundingClientRect().top - 28;
      var apps = bodyEl.querySelector(".xl-apps");               // a stack's list scrolls inside what is left
      if (apps) { apps.style.maxHeight = Math.max(120, limit - apps.getBoundingClientRect().top) + "px"; return; }
      if (cardEl.getBoundingClientRect().bottom > limit) cardEl.classList.add("is-tight");
    }
    function measureSlot() {
      var pr = pin.getBoundingClientRect(), b = slotEl.getBoundingClientRect();
      slot = { x: b.left - pr.left, y: b.top - pr.top, w: b.width, h: b.height };
      if (fig) fig.measure();
    }

    /* ---------- the year line ---------- */

    // The year line runs from January of the readhead's first year to the last month any entry
    // reaches (an expected end runs past Present).
    var YL0 = Math.floor(T_MIN / 12) * 12, YL1 = entries.reduce(function (m, e) { return Math.max(m, e.m1); }, NOW);
    var YEAR0 = Y0 + YL0 / 12, YEAR1 = yearOf(YL1 - 1) + (YL1 % 12 ? 1 : 0);
    function yx(m) { return (m - YL0) / (YL1 - YL0) * 100; }
    function buildYears() {
      var html = "";
      for (var y = YEAR0; y <= YEAR1 && (y - Y0) * 12 <= YL1; y++) html += '<span class="xl-yr" style="left:' + yx((y - Y0) * 12).toFixed(3) + '%">' + y + "</span>";
      Object.keys(detents).forEach(function (k) {
        html += '<i class="xl-tick" data-m="' + k + '" style="left:' + yx(parseInt(k, 10) + 0.5).toFixed(3) + '%"></i>';
      });
      ticksEl.innerHTML = html;
      projEl.style.left = yx(NOW) + "%"; projEl.style.right = "0";
      yearsEl.querySelector(".xl-axis").style.right = (100 - yx(NOW)) + "%";
    }
    var yearsKey = "";
    function updateYears() {
      markEl.style.transform = "translateX(" + Math.round(yx(edge()) / 100 * yearsEl.clientWidth) + "px)";
      var s = focusOf(), mon = Math.floor(r), key = (s && s.ref) + "|" + mon;
      if (key === yearsKey) return;
      yearsKey = key;
      if (s) {
        selbarEl.style.left = yx(Math.max(s.m0, YL0)) + "%";
        selbarEl.style.width = (yx(s.m1) - yx(Math.max(s.m0, YL0))) + "%";
        selbarEl.style.setProperty("--k", varOf(s));
        selbarEl.style.setProperty("--k2", var2Of(s));
        selbarEl.classList.toggle("two", !!var2Of(s));
      }
      ticksEl.querySelectorAll(".xl-tick").forEach(function (t) { t.classList.toggle("is-on", parseInt(t.getAttribute("data-m"), 10) === mon); });
    }

    /* ================= HUD and card ================= */

    var hudKey = "";
    function updateHud() {
      var mon = Math.floor(r), key = mon + "|" + (selShown && selShown.ref);
      if (key === hudKey) return;
      hudKey = key;
      var a = Y0 * 12 + mon;
      monthEl.textContent = MON[a % 12] + " " + Math.floor(a / 12);
      var d = detents[mon], items = [];
      if (mon === NOW - 1) items.push("<li><b>Present</b></li>");
      if (d) {
        d.ends.forEach(function (e) { items.push("<li>Ends · <b>" + esc(e.plate) + "</b></li>"); });
        d.starts.forEach(function (e) { items.push("<li>Starts · <b>" + esc(e.plate) + "</b></li>"); });
      }
      eventsEl.innerHTML = items.join("");
      updateCard();
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

    var cardRef = null, swapTimer = 0;
    function updateCard() {
      var e = selShown;
      if (!e || e.ref + ":" + segOf(e, r) === cardRef) return;
      cardRef = e.ref + ":" + segOf(e, r);
      if (built && !mqReduce.matches) {
        bodyEl.classList.add("is-swapping");
        clearTimeout(swapTimer);
        swapTimer = setTimeout(function () { fillCard(e); bodyEl.classList.remove("is-swapping"); }, 150);
      } else fillCard(e);
    }
    // The card: the entry's own article from the template, with its field, its span on the
    // year line's scale and, for an entry with phases, the phase the readhead is in.
    function fillCard(e) {
      if (e.members) { fillStack(e); return; }
      cardEl.classList.remove("is-stack");
      var src = cards[e.ref];
      if (!src) return;
      var k = varOf(e), k2 = var2Of(e), two = k2 ? " two" : "", ph = phaseAt(e, r);
      var node = src.cloneNode(true);
      node.style.setProperty("--k", k);
      node.style.setProperty("--k-ink", "var(--xl-" + fieldsOf(e)[0] + "-ink)");
      if (k2) node.style.setProperty("--k2", k2);
      var fieldEl = node.querySelector(".xl-field");
      if (fieldEl) fieldEl.innerHTML = '<i class="' + two + '" aria-hidden="true"></i>' + esc(fieldName(e));
      if (ph) {                                              // a phase names the card, as it names the block
        var title = node.querySelector(".xl-title");
        if (title) title.innerHTML = (ph.rank ? '<i class="xl-rank" aria-hidden="true"></i>' : "") + esc(ph.plate);
      }
      var spanEl = node.querySelector(".xl-span");
      if (spanEl) {
        var a = Math.max(e.m0, YL0), b = Math.min(e.m1, NOW), h = '<div class="xl-span-line">';
        h += '<span class="xl-span-bar' + two + (e.ongoing ? " open" : "") + '" style="left:' + yx(a).toFixed(2) + "%;width:" + Math.max(0.8, yx(b) - yx(a)).toFixed(2) + '%"></span>';
        if (e.m1 > NOW) h += '<span class="xl-span-bar proj" style="left:' + yx(NOW).toFixed(2) + "%;width:" + (yx(e.m1) - yx(NOW)).toFixed(2) + '%"></span>';
        e.phs.forEach(function (p) { if (p.rank) h += '<span class="xl-span-rank" style="left:' + yx(p.m0).toFixed(2) + '%"></span>'; });
        h += '</div><p class="xl-span-ends mono-label"><span>' + esc(e.when || rangeOf(e)) + "</span>" +
          (e.phs.filter(function (p) { return p.rank; }).map(function (p) { return "<span>" + esc(p.plate) + " · " + esc(mName(p.m0)) + "</span>"; }).join("")) + "</p>";
        spanEl.innerHTML = h;
      }
      var hadFocus = bodyEl.contains(document.activeElement);
      bodyEl.innerHTML = "";
      bodyEl.appendChild(node);
      if (hadFocus) { var lk = node.querySelector(".xl-link"); try { (lk || pin).focus({ preventScroll: true }); } catch (err) { /* old browsers */ } }
      slotEl.classList.toggle("is-empty", !e.hasForm);
      fitCard();
      measureSlot();
    }

    function fillStack(g) {
      var h = '<article class="xl-entry xl-stack" style="--k:' + varOf(g) + '">';
      h += '<p class="xl-meta mono-label"><span class="xl-field">' + g.members.length + ' apps</span><span>Projects</span></p>';
      h += '<h3 class="xl-title">' + esc(g.plate) + "</h3>";
      h += '<ul class="xl-apps">';
      g.members.forEach(function (m, i) {
        var open = i === g.open;
        h += '<li class="xl-app' + (open ? " is-open" : "") + '" style="--k:' + varOf(m) + '">';
        h += '<button type="button" class="xl-app-head" data-i="' + i + '" aria-expanded="' + open + '">';
        h += m.icon ? '<img class="xl-app-icon" src="' + esc(m.icon) + '" alt="" width="34" height="34" loading="lazy" decoding="async">'
          : '<span class="xl-app-icon xl-app-icon--mark" aria-hidden="true">' + esc(m.short || initials(m.plate)) + "</span>";
        h += '<span class="xl-app-name">' + esc(m.name) + '</span><span class="xl-app-when mono-label">' + esc(m.when || rangeOf(m)) + "</span>";
        h += '<i class="xl-app-chev" aria-hidden="true"></i></button>';
        h += '<div class="xl-app-body"' + (open ? "" : " hidden") + "></div></li>";
      });
      h += "</ul></article>";
      var hadFocus = bodyEl.contains(document.activeElement);
      cardEl.classList.add("is-stack");                       // a small model beside the header, the list moved up
      bodyEl.innerHTML = h;
      g.members.forEach(function (m, i) { if (i === g.open) fillApp(g, i); });
      slotEl.classList.remove("is-empty");
      fitCard();
      measureSlot();
      if (hadFocus) { var b = bodyEl.querySelector(".xl-app.is-open .xl-app-head"); if (b) b.focus({ preventScroll: true }); }
    }
    // An app's details: its own card from the template, without what the list row already says.
    function fillApp(g, i) {
      var li = bodyEl.querySelectorAll(".xl-app")[i], m = g.members[i], src = cards[m.ref];
      if (!li || !src) return;
      var node = src.cloneNode(true);
      [".xl-meta", ".xl-title", ".xl-span", ".xl-org"].forEach(function (s) { var x = node.querySelector(s); if (x) x.remove(); });
      var body = li.querySelector(".xl-app-body");
      body.innerHTML = "";
      while (node.firstChild) body.appendChild(node.firstChild);
    }
    function openApp(g, i) {
      if (i === g.open) return;
      g.open = i;
      bodyEl.querySelectorAll(".xl-app").forEach(function (li, k) {
        var on = k === i;
        li.classList.toggle("is-open", on);
        li.querySelector(".xl-app-head").setAttribute("aria-expanded", on ? "true" : "false");
        li.querySelector(".xl-app-body").hidden = !on;
      });
      fillApp(g, i);
      cardRef = g.ref + ":" + segOf(g, r);                  // the card stays; only its open row and the model change
      var row = bodyEl.querySelectorAll(".xl-app")[i];
      if (row && row.scrollIntoView) row.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
      liveEl.textContent = g.members[i].name;
      act();
    }
    bodyEl.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest(".xl-app-head");
      if (!b || !selShown || !selShown.members) return;
      selExplicit = selShown;
      openApp(selShown, parseInt(b.getAttribute("data-i"), 10));
    });

    // The card shows a clicked entry while the readhead is in it (or travelling to it), otherwise
    // the main entry the readhead crosses.
    function pickShown() {
      if (selExplicit && !inside(selExplicit, r) && !inside(selExplicit, target)) selExplicit = null;
      if (selExplicit) return selExplicit;
      var cut = entries.filter(lit).sort(function (a, b) {
        var pa = PRI[a.lane] - (a.lead ? 1 : 0), pb = PRI[b.lane] - (b.lead ? 1 : 0);
        return pa - pb || b.m0 - a.m0;
      });
      if (cut.length) return cut[0];
      var best = null, bd = 1e9;
      entries.forEach(function (e) { var d = Math.min(Math.abs(e.m0 - r), Math.abs(e.m1 - r)); if (d < bd) { bd = d; best = e; } });
      return best;
    }

    /* ================= drawing ================= */

    function fogOf(m0, m1) {
      var d = r < m0 ? m0 - r : r > m1 ? r - m1 : 0;
      return d <= 14 ? 1 : lerp(1, 0.3, clamp((d - 14) / 34, 0, 1));
    }

    function draw() {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      K = lerp(0.45, 1, burst());
      setCamera();
      hits = [];
      entries.forEach(function (e) { e._prints = printPlans(e); });
      ground();
      groundNames();
      var f = focusOf();
      if (f) groundSpan(f);
      solids();
      slice();
      hoverTag();
    }

    /* ---------- the ground, with its printed marks ---------- */

    function ground() {
      var fade = clamp(intro.t * 2, 0, 1);
      ctx.globalAlpha = fade;
      for (var m = FLOOR0; m <= YL1 + 3; m += 3) {
        var fd = fogOf(m, m);
        ctx.fillStyle = css(C.faint, 0.38 * fd);
        for (var z = Z_BACK - 150; z <= Z_FRONT + 260; z += 30) {
          var p = P(X(m), 0, z);
          if (!p || p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) continue;
          var s = clamp(FL * 1.4 / p.d, 0.7, 1.8);
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
      }
      // Lane beds: a faint floor under each lane, so a lane reads as a place.
      LANES.forEach(function (lane) {
        quad(X(FLOOR0), X(NOW), lane.z0 - 4, lane.z1 + 4, 0, css(C.hair, C.dark ? 0.35 : 0.45));
      });
      // Years: a line across every lane and the year painted on the ground in front.
      for (var y = YEAR0; y <= YEAR1; y++) {
        var mm = (y - Y0) * 12, fy = fogOf(mm, mm), proj = mm > NOW;
        line3([X(mm), 0, Z_BACK - 24], [X(mm), 0, Z_FRONT + 70], css(C.hairStrong, (proj ? 0.3 : 0.6) * fy), 1, proj ? [3, 4] : null);

      }
      for (var k = FLOOR0; k <= YL1; k++) {
        if (k % 12 === 0 || Math.abs(k - r) > 7) continue;
        line3([X(k), 0, Z_FRONT + 22], [X(k), 0, Z_FRONT + (k % 3 === 0 ? 30 : 26)], css(C.faint, 0.5 * fogOf(k, k)), 1);
      }
      // Present, and the lane names painted just past it.
      line3([X(NOW), 0, Z_BACK - 30], [X(NOW), 0, Z_FRONT + 70], css(C.paper, 0.85), 1.5);
      var mf = "500 {s}px " + C.mono;
      printOn([X(NOW) + 6 + widthOf("PRESENT", mf, 6.5) / 2, 0, Z_FRONT + 14], [1, 0, 0], [0, 0, 1],
        [{ t: "PRESENT", size: 6.5, font: mf, color: css(C.paper) }], fade, 5);
      ctx.globalAlpha = 1;
    }

    // The entry in focus: its span lit across every lane, its start and end printed on the ground.
    function groundSpan(e) {
      var x0 = X(e.a), x1 = X(e.m1), col = colOf(e), ink = inkOf(e);
      quad(x0, x1, e.L.z0 - 8, e.L.z1 + 8, 0.05, css(col, C.dark ? 0.1 : 0.07));
      if (!e.clipped) line3([x0, 0.1, Z_BACK - 24], [x0, 0.1, Z_FRONT + 36], css(col, 0.9), 1.5);
      if (!e.ongoing) line3([x1, 0.1, Z_BACK - 24], [x1, 0.1, Z_FRONT + 36], css(col, 0.9), 1.5, e.m1 > NOW ? [4, 4] : null);
      var mf = "500 {s}px " + C.mono, s = 6.5;
      var a = (e.clipped ? "SINCE " + yearOf(e.m0) : "STARTS " + fmtM(e.m0, false, e).toUpperCase());
      var b = e.ongoing ? "PRESENT" : ((e.m1 > NOW ? "EXPECTED " : "ENDS ") + fmtM(e.m1 - 1, false, e).toUpperCase());
      var wa = widthOf(a, mf, s), wb = widthOf(b, mf, s);
      if (x1 - x0 > wa + wb + 20) {
        printOn([x0 + 4 + wa / 2, 0.1, Z_FRONT + 14], [1, 0, 0], [0, 0, 1], [{ t: a, size: s, font: mf, color: css(ink) }], 1, 5);
        printOn([x1 - 4 - wb / 2, 0.1, Z_FRONT + 14], [1, 0, 0], [0, 0, 1], [{ t: b, size: s, font: mf, color: css(ink) }], 1, 5);
      } else {
        printOn([x0 - 4 - wa / 2, 0.1, Z_FRONT + 14], [1, 0, 0], [0, 0, 1], [{ t: a, size: s, font: mf, color: css(ink) }], 1, 5);
        printOn([x1 + 4 + wb / 2, 0.1, Z_FRONT + 14], [1, 0, 0], [0, 0, 1], [{ t: b, size: s, font: mf, color: css(ink) }], 1, 5);
      }
    }

    /* ---------- the blocks ---------- */

    // An axis-aligned box: faces the camera cannot see are skipped, the rest filled flat (matte).
    // st.after(kind, pts) runs right after a face is filled, so printing on it is hidden by
    // whatever is drawn later in front of it.
    // st.yA / st.yB: a wedge's top at x0 and at x1 (a tapered end), with st.sA / st.sB its tone there.
    function box(x0, x1, y0, y1, z0, z1, st) {
      var faces = [], yA = st.yA === undefined ? y1 : st.yA, yB = st.yB === undefined ? y1 : st.yB;
      if (E[1] > Math.max(yA, yB)) faces.push({ k: "top", p: [[x0, yA, z0], [x1, yB, z0], [x1, yB, z1], [x0, yA, z1]] });
      if (E[2] > z1) faces.push({ k: "front", p: [[x0, y0, z1], [x1, y0, z1], [x1, yB, z1], [x0, yA, z1]] });
      if (E[2] < z0) faces.push({ k: "back", p: [[x0, y0, z0], [x1, y0, z0], [x1, yB, z0], [x0, yA, z0]] });
      if (E[0] > x1 && !st.openEnd && yB > yA - 0.01) faces.push({ k: "end", p: [[x1, y0, z0], [x1, y0, z1], [x1, yB, z1], [x1, yB, z0]] });
      if (E[0] < x0 && yA > yB - 0.01) faces.push({ k: "start", p: [[x0, y0, z0], [x0, y0, z1], [x0, yA, z1], [x0, yA, z0]] });
      var grad = st.sA !== undefined ? [P(x0, (y0 + yA) / 2, (z0 + z1) / 2), P(x1, (y0 + yB) / 2, (z0 + z1) / 2)] : null;
      faces.forEach(function (f) {
        var pts = poly(f.p);
        if (!pts || pts.length < 3) return;
        trace(pts, true);
        var k = f.k === "top" ? 1 : f.k === "front" || f.k === "back" ? 0.72 : 0.55;
        if (st.ghost) {                                      // glass: a tint and its edges
          ctx.fillStyle = css(st.col, (C.dark ? 0.08 : 0.07) * k * st.s); ctx.fill();
          ctx.strokeStyle = css(st.col, (C.dark ? 0.34 : 0.42) * st.s); ctx.lineWidth = 0.8; ctx.stroke();
          if (st.e) hits.push({ pts: pts, e: st.e });
          if (st.after) st.after(f.k, pts);
          return;
        }
        if (grad && grad[0] && grad[1] && (f.k === "top" || f.k === "front" || f.k === "back")) {
          var g = ctx.createLinearGradient(grad[0].x, grad[0].y, grad[1].x, grad[1].y);
          g.addColorStop(0, css(mix(C.bg, st.col, clamp(st.sA * k, 0, 1))));
          g.addColorStop(1, css(mix(C.bg, st.col, clamp(st.sB * k, 0, 1))));
          ctx.fillStyle = g;
        } else ctx.fillStyle = css(mix(C.bg, st.col, clamp((f.k === "end" && st.sB !== undefined ? st.sB : f.k === "start" && st.sA !== undefined ? st.sA : st.s) * k, 0, 1)));
        ctx.fill();
        if (st.e) hits.push({ pts: pts, e: st.e });
        if (f.k === "top" && st.stripe) {                    // two fields: an edge of the second colour along the top
          var sp = poly([[x0, yA, z1 - 7], [x1, yB, z1 - 7], [x1, yB, z1], [x0, yA, z1]]);
          if (sp && sp.length > 2) { trace(sp, true); ctx.fillStyle = css(mix(C.bg, st.stripe, clamp(st.s, 0, 1))); ctx.fill(); }
        }
        if (f.k === "top" && st.outline) { trace(pts, true); ctx.strokeStyle = css(C.paper, st.outline > 0.9 ? 0.9 : 0.55); ctx.lineWidth = st.outline > 0.9 ? 1.5 : 1; ctx.stroke(); }
        if (st.after) st.after(f.k, pts);
      });
    }

    // Pieces of one entry: tapered months at approximate ends (half-month steps), a cut at a rank,
    // months after the readhead as glass, the projected months past Present as a dashed outline.
    function fadeAt(e, m) {
      var f = 1;
      if (e.taper0 && m < e.a + e.taper0) f = Math.min(f, (m - e.a) / e.taper0);
      if (e.taper1 && m > e.m1 - e.taper1) f = Math.min(f, (e.m1 - m) / e.taper1);
      return clamp(f, 0, 1);
    }
    function pieces(e) {
      var cuts = [e.a, e.m1];
      if (e.taper0) cuts.push(e.a + e.taper0);
      if (e.taper1) cuts.push(e.m1 - e.taper1);
      e.phs.forEach(function (p) { if (p.m0 > e.a && p.m0 < e.m1) cuts.push(p.m0); });
      var ed = edge();
      if (ed > e.a && ed < e.m1) cuts.push(ed);
      if (e.m1 > NOW) cuts.push(NOW);
      cuts = cuts.filter(function (c, i, a) { return a.indexOf(c) === i; }).sort(function (a, b) { return a - b; });
      var out = [];
      for (var i = 0; i < cuts.length - 1; i++) {
        var a = cuts[i], b = cuts[i + 1];
        if (b - a < 1e-4) continue;
        var mid = (a + b) / 2, fade = 1;
        if (e.taper0 && mid < e.a + e.taper0) fade = Math.min(fade, (mid - e.a) / e.taper0);
        if (e.taper1 && mid > e.m1 - e.taper1) fade = Math.min(fade, (e.m1 - mid) / e.taper1);
        var pc = { a: a, b: b, fade: fade, fadeA: fadeAt(e, a), fadeB: fadeAt(e, b), future: mid > ed, proj: mid > NOW, ph: phaseAt(e, mid) };
        var last = out[out.length - 1];
        if (pc.future && !pc.proj && last && last.future && !last.proj && last.ph === pc.ph && last.fade === 1 && fade === 1) { last.b = b; continue; }   // glass is one box
        out.push(pc);
      }
      return out;
    }

    function solids() {
      // Painter's order: tracks by distance from the camera across z, then pieces by distance
      // along time. Tracks are disjoint in z and pieces in a track disjoint in time.
      var groups = {};
      entries.forEach(function (e) {
        var k = e.L.id + ":" + e.track;
        (groups[k] = groups[k] || { zc: e.zc, list: [] }).list.push(e);
      });
      Object.keys(groups).map(function (k) { return groups[k]; })
        .sort(function (a, b) { return Math.abs(E[2] - b.zc) - Math.abs(E[2] - a.zc); })
        .forEach(function (g) {
          var boxes = [];
          g.list.forEach(function (e) {
            (e.members ? e.members.slice().sort(function (a, b) { return a.slot - b.slot; }) : [e]).forEach(function (m) {
              pieces(m).forEach(function (pc) { boxes.push({ e: m, pc: pc, x0: X(pc.a), x1: X(pc.b) }); });
            });
          });
          boxes.sort(function (a, b) {
            var da = E[0] < a.x0 ? a.x0 - E[0] : E[0] > a.x1 ? E[0] - a.x1 : 0;
            var db = E[0] < b.x0 ? b.x0 - E[0] : E[0] > b.x1 ? E[0] - b.x1 : 0;
            return db - da;
          });
          boxes.forEach(function (b) { piece(b.e, b.pc, b.x0, b.x1); });
        });
    }

    function liftOf(e) { var l = lifts[(e.parent || e).ref]; return l ? l.v : 0; }
    // The entry in focus grows taller from the ground (it never floats off it).
    function growOf(e) { return 1 + 0.45 * liftOf(e); }

    // How the entry looks now: the one in focus in full colour, those the readhead crosses a step
    // down, everything else muted toward grey.
    function toneOf(e) {
      var f = focusOf(), fog = fogOf(e.a, e.m1), own = e.parent || e;
      if (own === f) return { col: colOf(e), s: e.parent && e.parent.members[e.parent.open] !== e ? 0.8 : 1, focus: true };
      if (lit(own)) return { col: mix(C.mute, colOf(e), 0.75), s: 0.85 * fog };
      return { col: mix(C.mute, colOf(e), f ? 0.3 : 0.5), s: 0.62 * fog };
    }

    function piece(e, pc, x0, x1) {
      var rise = riseOf(e);
      if (rise <= 0.001) return;
      var tone = toneOf(e), grow = growOf(e), y0 = (e.yBase || 0) * grow;
      var h0 = e.h * (pc.ph && pc.ph.rank ? 1.3 : 1) * rise * grow;
      var h = Math.max(h0 * lerp(0.35, 1, pc.fade), 0.6), hA = Math.max(h0 * lerp(0.35, 1, pc.fadeA), 0.6), hB = Math.max(h0 * lerp(0.35, 1, pc.fadeB), 0.6);
      if (pc.proj) {                                          // the expected years: an outline on the ground
        if (pc.a - edge() >= GLASS_AHEAD) return;
        x1 = Math.min(x1, X(edge() + GLASS_AHEAD));
        var pp = poly([[x0, 0.2, e.z0], [x1, 0.2, e.z0], [x1, 0.2, e.z1], [x0, 0.2, e.z1]]);
        if (pp && pp.length > 2) { trace(pp, true); ctx.strokeStyle = css(tone.col, 0.6 * tone.s); ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
        return;
      }
      var own = e.parent ? (e.slot === e.parent.members.length - 1 ? e.parent._prints : null) : e._prints;   // a stack's name on its top slice
      var plans = (own || []).filter(function (pl) { return !pl.ground && x0 <= pl.x - 0.01 && pl.x <= x1 + 0.01; });
      var after = plans.length ? function (kind) { plans.forEach(function (pl) { printFace(e, pl, kind, y0 + h, tone); }); } : null;
      if (pc.future) {                                        // not yet happened at the readhead: glass
        // Only the coming year and a half, fading with distance, so nothing ahead crowds the camera.
        var ahead = pc.a - edge();
        if (ahead >= GLASS_AHEAD) return;
        var clipped = x1 > X(edge() + GLASS_AHEAD) + 0.01;
        x1 = Math.min(x1, X(edge() + GLASS_AHEAD));
        var near = clamp((GLASS_AHEAD - ahead) / 8, 0, 1);
        box(x0, x1, y0, y0 + h, e.z0, e.z1, { ghost: true, openEnd: clipped, col: tone.focus ? colOf(e) : mix(C.mute, colOf(e), 0.75), s: (tone.focus ? 1.5 : 0.85) * near, e: e, after: tone.focus ? after : null });
        return;
      }
      var s = tone.s * lerp(0.25, 1, pc.fade);
      var sc = stripeOf(e), wedge = Math.abs(pc.fadeA - pc.fadeB) > 0.01;
      var st = { col: tone.col, s: s, e: e, outline: tone.focus && pc.fade > 0.99 && (!e.parent || e.parent.members[e.parent.open] === e) ? 1 : e === hover && pc.fade > 0.99 ? 0.5 : 0,
        stripe: sc ? mix(C.mute, sc, tone.focus ? 1 : 0.6) : null,
        openEnd: e.ongoing && pc.b === NOW, after: wedge ? null : after };
      if (wedge) { st.yA = y0 + hA; st.yB = y0 + hB; st.sA = tone.s * lerp(0.25, 1, pc.fadeA); st.sB = tone.s * lerp(0.25, 1, pc.fadeB); }
      box(x0, x1, y0, y0 + h, e.z0, e.z1, st);
    }

    // Where names are printed: one plan per phase of an entry (most have one), on its solid part up
    // to the readhead, near its newer end and clear of its tapers. A part still ahead of the
    // readhead is printed faintly on its glass.
    function printPlans(e) {
      if (burst() < 0.98) return [];                         // no printing while the timeline opens out
      var segs = e.phs.length ? e.phs.map(function (p) { return { a: Math.max(p.m0, e.a), b: p.m1, name: p.plate, rng: rangeSeg(e, Math.max(p.m0, e.m0), p.m1, p.rank ? true : e.monthly) }; })
        : [{ a: e.a, b: e.m1, name: e.plate, rng: rangeOf(e) }];
      var out = [];
      segs.forEach(function (sg) {
        var a = Math.max(sg.a, e.a + e.taper0), b = Math.min(sg.b, e.m1 - e.taper1, NOW), ghost = false;
        var ed = edge();
        if (ed < b) { if (ed > a) b = ed; else ghost = true; }
        if (b <= a) return;
        var pl = plan(e, a, b, sg.name, sg.rng.toUpperCase());
        if (pl) { pl.ghost = ghost; out.push(pl); }
      });
      return out;
    }
    function plan(e, a, b, name0, rng) {
      var xa = X(a), xb = X(b), len = xb - xa - 10, wid = e.L.tw - 8;
      var nf = "700 {s}px " + C.display, rf = "500 {s}px " + C.mono;
      var s1 = Math.min(wid * 0.34, e.lane === "work" ? 15 : 10), s2 = Math.max(4.2, s1 * 0.5);
      var name = name0, w = widthOf(name, nf, s1);
      if (len > 0 && w > len && w * 0.7 <= len) { s1 *= len / w; s2 = Math.max(4.2, s1 * 0.5); w = len; }   // shrink before abbreviating
      if (w > len) {
        // Too short for its name: paint it on the ground of its own track, just past the block's
        // end (or just before its start), so it reads as part of that block's line.
        var gs = Math.min(9, wid * 0.3), gw = Math.max(widthOf(name0, nf, gs), widthOf(rng, rf, gs * 0.55)) + 12;
        var cut = b < e.m1 - 0.01;                            // cut by the readhead: its glass is after it
        if (!cut && trackFreeAfter(e) >= gw) return { ground: true, x: X(e.m1) + 6 + gw / 2, z: e.zc, name: name0, rng: rng, s1: gs, s2: gs * 0.55, nf: nf, rf: rf };
        if (trackFreeBefore(e) >= gw) return { ground: true, x: X(e.a) - 6 - gw / 2, z: e.zc, name: name0, rng: rng, s1: gs, s2: gs * 0.55, nf: nf, rf: rf };
        name = e.short; w = widthOf(name, nf, s1);
        if (w > len) return null;
      }
      var w2 = widthOf(rng, rf, s2);
      var two = w2 <= len && wid >= (s1 + s2) * 1.3 + 4;
      var need = Math.max(w, two ? w2 : 0);
      var cx = len > need * 1.7 ? xb - 6 - need / 2 : (xa + xb) / 2;
      return { x: cx, name: name, rng: two ? rng : "", s1: s1, s2: s2, nf: nf, rf: rf, sideS: Math.min(e.h * 0.46, 13) };
    }

    // World units free on the ground before an entry's start, in its own track.
    function trackFreeAfter(e) {
      var gap = 1e9;
      entries.forEach(function (o) { if (o !== e && o.L === e.L && o.track === e.track && o.m0 >= e.m1) gap = Math.min(gap, (o.m0 - e.m1) * MONTH * K); });
      return gap;
    }
    function trackFreeBefore(e) {
      var gap = 1e9;
      entries.forEach(function (o) { if (o !== e && o.L === e.L && o.track === e.track && o.m1 <= e.m0) gap = Math.min(gap, (e.m0 - o.m1) * MONTH * K); });
      return Math.min(gap, (e.m0 - FLOOR0) * MONTH * K);
    }
    function groundNames() {
      var rows = {};                                          // per lane: rows of taken x intervals
      var gp = [];
      entries.forEach(function (e) { (e._prints || []).forEach(function (pl) { if (pl.ground) gp.push({ e: e, pl: pl }); }); });
      gp.sort(function (a, b) { return b.pl.x - a.pl.x; })   // newest first: nearest the readhead wins the first row
        .forEach(function (g) {
          var e = g.e, pl = g.pl, w = Math.max(widthOf(pl.name, pl.nf, pl.s1), widthOf(pl.rng, pl.rf, pl.s2)) + 10;
          var tk = e.L.id + ":" + e.track, lr = rows[tk] || (rows[tk] = []), x0 = pl.x - w / 2, x1 = pl.x + w / 2, k = 0;
          while (lr[k] && lr[k].some(function (iv) { return x0 < iv[1] && x1 > iv[0]; })) k++;
          (lr[k] = lr[k] || []).push([x0, x1]);
          pl.hide = k > 0;                                   // two names on one stretch of track: the nearer one wins
        });
      gp.forEach(function (g) {
        var e = g.e, pl = g.pl;
        if (riseOf(e) < 0.9 || pl.hide) return;
        var tone = toneOf(e);
        if (pl.ghost && !tone.focus) return;
        var lines = [{ t: pl.name, size: pl.s1, font: pl.nf, color: css(tone.focus ? inkOf(e) : mix(C.mute, inkOf(e), 0.75)) }];
        if (tone.focus) lines.push({ t: pl.rng, size: pl.s2, font: pl.rf, color: css(C.dim) });
        printOn([pl.x, 0.15, pl.z], [1, 0, 0], [0, 0, 1], lines, (tone.focus ? 1 : 0.85 * fogOf(e.a, e.m1)) * (pl.ghost ? 0.55 : 1), 6);
      });
    }

    function printFace(e, pl, kind, top, tone) {
      if (pl.ground) return;
      if (pl.ghost) {                                        // on glass: the name in the entry's colour, faint
        if (kind !== "top") return;
        printOn([pl.x, top + 0.05, e.zc], [1, 0, 0], [0, 0, 1], [{ t: pl.name, size: pl.s1, font: pl.nf, color: css(inkOf(e)) }], 0.9, 8);
        return;
      }
      var base = mix(C.bg, tone.col, clamp(tone.s * (kind === "top" ? 1 : 0.72), 0, 1));
      var ink = contrast(base, C.paper) >= contrast(base, C.bg) ? C.paper : C.bg;   // whichever reads better
      var alpha = tone.focus ? 1 : 0.92;
      if (kind === "top") {
        var lines = [{ t: pl.name, size: pl.s1, font: pl.nf, color: css(ink) }];
        if (pl.rng && tone.focus) lines.push({ t: pl.rng, size: pl.s2, font: pl.rf, color: css(ink, 0.9) });
        pl._onTop = printOn([pl.x, top + 0.05, e.zc + (stripeOf(e) ? -3 : 0)], [1, 0, 0], [0, 0, 1], lines, alpha, 8);
      } else if (kind === "front" && !pl._onTop && pl.sideS >= 4) {
        printOn([pl.x, top / 2, e.z1 + 0.05], [1, 0, 0], [0, -1, 0],
          [{ t: pl.name, size: pl.sideS, font: pl.nf, color: css(ink) }], alpha, 8);
      }
    }

    /* ---------- the readhead: a red slice through time ---------- */

    function slice() {
      if (intro.t < 0.75) return;
      var a = clamp((intro.t - 0.75) / 0.25, 0, 1), ed = edge(), xr = X(ed), z0 = Z_BACK - 22, z1 = Z_FRONT + 22;
      var plane = poly([[xr, 0, z0], [xr, 0, z1], [xr, SLICE_H, z1], [xr, SLICE_H, z0]]);
      if (plane && plane.length > 2) { trace(plane, true); ctx.fillStyle = css(C.red, (C.dark ? 0.045 : 0.03) * a); ctx.fill(); }
      line3([xr, SLICE_H, z0], [xr, SLICE_H, z1], css(C.red, 0.55 * a), 1);
      line3([xr, 0, z0 - 16], [xr, 0, z1 + 52], css(C.red, a), 2);
      // The lane names travel with the readhead: painted on the ground just ahead of it, along
      // each lane's near edge, in the gap between lanes.
      var mf = "500 {s}px " + C.mono;
      LANES.forEach(function (lane) {
        var t = lane.name.toUpperCase(), sz = 6, w = widthOf(t, mf, sz);
        printOn([xr + 6 + w / 2, 0.1, lane.z1 + 9], [1, 0, 0], [0, 0, 1], [{ t: t, size: sz, font: mf, color: css(C.faint) }], 0.9 * a, 4.5);
      });
      entries.forEach(function (e) {
        if (!lit(e) || e.a > ed) return;
        var fd = 1;
        if (e.taper0 && ed < e.a + e.taper0) fd = (ed - e.a) / e.taper0;
        if (e.taper1 && ed > e.m1 - e.taper1) fd = Math.min(fd, (e.m1 - ed) / e.taper1);
        var y0 = 0, y1 = hOf(e, r) * riseOf(e) * growOf(e) * lerp(0.35, 1, clamp(fd, 0, 1));
        var sec = poly([[xr, y0, e.z0], [xr, y0, e.z1], [xr, y1, e.z1], [xr, y1, e.z0]]);
        if (sec && sec.length > 2) { trace(sec, true); ctx.strokeStyle = css(C.red, 0.9 * a); ctx.lineWidth = 1.25; ctx.stroke(); }
      });
    }

    /* ---------- one floating tag, for the entry under the pointer ---------- */

    var pointer = { x: -1, y: -1 };
    function hoverTag() {
      if (!hover || pointer.x < 0) return;
      var e = hover, name = e.plate, rng = rangeOf(e).toUpperCase();
      var nf = "700 14px " + C.display, rf = "500 10.5px " + C.mono;
      ctx.font = nf; var w = ctx.measureText(name).width; ctx.font = rf; w = Math.max(w + 16, ctx.measureText(rng).width) + 6;
      var x = pointer.x + 16, y = pointer.y + 18;
      if (x + w > W - 12) x = pointer.x - w - 12;
      ctx.fillStyle = css(C.bg, 0.94); ctx.fillRect(x - 6, y - 4, w + 12, 40);
      ctx.fillStyle = css(colOf(e)); ctx.fillRect(x - 6, y - 4, 3, 40);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.font = nf; ctx.fillStyle = css(C.paper); ctx.fillText(name, x + 2, y + 13);
      ctx.font = rf; ctx.fillStyle = css(C.faint); ctx.fillText(rng, x + 2, y + 29);
    }

    /* ---------- the model in the card: the site's own figure ---------- */

    // The home page's renderer (assets/js/figure.js) mounted on the card's canvas: the same
    // points, drag and throw to turn, the pointer moves the dots, a form's own moving points run,
    // and a change of entry (or of phase, as at the Eagle Scout rank) morphs the model with one
    // turn, as the home page's figure changes form. Its accent takes the entry's field colour.
    var fig = null, figForm = null, figTint = null;
    function syncModel() {
      var e = selShown && selShown.hasForm ? selShown : null;
      if (!e || !window.Figure || !Figure.mount) return;
      var form = formOf(e), tint = fieldsOf(e.members ? e.members[e.open] : e)[0];
      if (tint !== figTint) {
        figTint = tint;
        heroCanvas.style.setProperty("--gold", "var(--xl-" + tint + ")");
        if (fig && fig.retheme) fig.retheme();
      }
      if (!fig) {
        fig = Figure.mount(heroCanvas, { form: form, points: 3200, look: false, scroll: false, labels: false, stage: slotEl, padTop: 20, padBottom: 34 });
        figForm = form;
      } else if (form !== figForm) { fig.setForm(form); figForm = form; }
    }

    /* ================= the loop ================= */

    function now() { return performance.now(); }
    function kick() { if (!raf && visible && live) { lastT = now(); raf = requestAnimationFrame(frame); } }
    var lastAct = now();
    function act() { lastAct = now(); kick(); }

    function frame() {
      raf = 0;
      var t = now(), dt = Math.min(0.05, (t - lastT) / 1000 || 1 / 60);
      lastT = t;
      var moving = false;

      if (intro.on) {
        intro.t = clamp((t - intro.start) / 2000, 0, 1);
        if (intro.t >= 1) intro.on = false; else moving = true;
      }
      // A glide (a click, a key, the soft landing) moves the page scroll on an eased curve.
      if (glide) {
        var gt = clamp((t - glide.t0) / glide.dur, 0, 1);
        writeScroll(glide.from + (glide.to - glide.from) * easeInOut(gt));
        if (gt >= 1) glide = null;
        moving = true;
      }
      // The shown month follows the scroll with a light damping: it smooths the steps of a
      // mouse wheel (about 70 ms) but never runs behind the page.
      r += (target - r) * (1 - Math.exp(-dt * (drag && drag.scrub ? 40 : 14)));
      if (Math.abs(r - target) < 0.002) r = target; else moving = true;
      // The camera follows the readhead along time, and nothing else.
      var wc = 9, ac = -wc * wc * (cam.m - r) - 2 * wc * cam.v;
      cam.v += ac * dt; cam.m += cam.v * dt;
      if (Math.abs(cam.m - r) < 0.002 && Math.abs(cam.v) < 0.01) { cam.m = r; cam.v = 0; } else moving = true;
      var dz = cam.zGoal - cam.z;
      if (Math.abs(dz) > 0.05) { cam.z += dz * (1 - Math.exp(-dt * 3.5)); moving = true; } else cam.z = cam.zGoal;
      var kv = 1 - Math.exp(-dt * (drag && !drag.scrub ? 22 : 7));
      ["yaw", "pitch", "dist"].forEach(function (k) {
        var d = view[k] - cam[k];
        if (Math.abs(d) > (k === "dist" ? 0.05 : 0.0004)) { cam[k] += d * kv; moving = true; } else cam[k] = view[k];
      });

      selShown = pickShown();
      var f = focusOf();
      entries.forEach(function (e) {
        var target2 = e === f ? 1 : 0, l = lifts[e.ref] || (lifts[e.ref] = { v: 0, vel: 0 });
        var a2 = -170 * (l.v - target2) - 2 * 13 * l.vel;
        l.vel += a2 * dt; l.v += l.vel * dt;
        if (Math.abs(l.v - target2) < 0.002 && Math.abs(l.vel) < 0.01) { l.v = target2; l.vel = 0; } else moving = true;
      });

      draw();
      syncModel();
      updateHud();
      updateYears();
      if (!hintQuiet && r < T_MAX - 2) { hintQuiet = true; hintEl.classList.add("is-quiet"); }
      announce();
      resetEl.hidden = Math.abs(view.yaw - VIEW0.yaw) + Math.abs(view.pitch - VIEW0.pitch) + Math.abs(view.dist - VIEW0.dist) / 400 + Math.abs(cam.zGoal - Z_MID) / 200 < 0.01;
      if (moving) kick();
    }

    /* ================= input ================= */

    // Alt or ctrl + wheel (and pinch): dolly, without scrolling the page.
    pin.addEventListener("wheel", function (e) {
      if (!(e.altKey || e.ctrlKey)) return;
      e.preventDefault();
      view.dist = clamp(view.dist * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), LIM.dist[0], LIM.dist[1]);
      act();
    }, { passive: false });

    // Drag: look around. Shift-drag: scrub time. A click selects.
    var drag = null;
    pin.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest(".xl-card, .xl-reset, .xl-years, .xl-key, .xl-pal")) return;
      drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, r: r, scrub: e.shiftKey, moved: false, id: e.pointerId };
      try { pin.setPointerCapture(e.pointerId); } catch (err) { /* not a live pointer */ }
      pin.focus({ preventScroll: true });
    });
    pin.addEventListener("pointermove", function (e) {
      var b = pin.getBoundingClientRect();
      pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top;
      if (drag && drag.id === e.pointerId) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; pin.classList.add("is-dragging"); setHover(null); }
        if (drag.moved) {
          if (drag.scrub) set(drag.r + dx / (W * 0.45) * 24);
          else {
            view.yaw = clamp(drag.yaw - dx / W * 3.2, LIM.yaw[0], LIM.yaw[1]);
            view.pitch = clamp(drag.pitch + dy / H * 1.8, LIM.pitch[0], LIM.pitch[1]);
          }
        }
        act();
        return;
      }
      if (e.target.closest(".xl-card, .xl-years, .xl-hint, .xl-key, .xl-pal")) { setHover(null); kick(); return; }
      var was = hover;
      setHover(hitTest(pointer.x, pointer.y));
      if (hover !== was || hover) kick();
    });
    function endDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      var wasClick = !drag.moved, scrub = drag.scrub;
      drag = null; pin.classList.remove("is-dragging");
      if (wasClick) {
        var b = pin.getBoundingClientRect(), hit = hitTest(e.clientX - b.left, e.clientY - b.top);
        if (hit) choose(hit);
      } else if (scrub) go(nearestSnap(r));
      act();
    }
    pin.addEventListener("pointerup", endDrag);
    pin.addEventListener("pointercancel", endDrag);
    pin.addEventListener("pointerleave", function () { pointer.x = -1; setHover(null); kick(); });
    pin.addEventListener("dblclick", function (e) { if (!e.target.closest(".xl-card, .xl-years")) resetView(); });
    resetEl.addEventListener("click", resetView);
    pin.addEventListener("keydown", function (e) {
      if (e.target !== pin) return;
      var k = e.key, m = null;
      if (k === "ArrowLeft" || k === "ArrowDown") m = Math.floor(target) - 0.5;
      else if (k === "ArrowRight" || k === "ArrowUp") m = Math.floor(target) + 1.5;
      else if (k === "PageDown" || k === "PageUp") {
        var dir = k === "PageDown" ? -1 : 1;
        snaps.forEach(function (s) { if (dir < 0 ? s < target - 0.05 && (m === null || s > m) : s > target + 0.05 && (m === null || s < m)) m = s; });
      } else if (k === "Enter" || k === " ") {
        var here = entries.filter(lit).sort(function (a, b) { return PRI[a.lane] - PRI[b.lane] || a.m0 - b.m0; });
        if (here.length) {
          var i = here.indexOf(selShown), nx = here[(i + 1) % here.length];
          selExplicit = nx; e.preventDefault(); act();
          liveEl.textContent = nx.plate + ", " + (here.indexOf(nx) + 1) + " of " + here.length;
        }
        return;
      } else if (k === "Home") m = T_MAX;
      else if (k === "End") m = T_MIN;
      if (m !== null) { e.preventDefault(); go(m); }
    });

    function resetView() { view.yaw = VIEW0.yaw; view.pitch = VIEW0.pitch; view.dist = VIEW0.dist; cam.zGoal = Z_MID; act(); }
    function setHover(e) { if (hover !== e) { hover = e; pin.classList.toggle("is-hover", !!e); } }
    function choose(e) {
      if (e.parent) { e.parent.open = e.parent.members.indexOf(e); e = e.parent; }
      selExplicit = e;
      cam.zGoal = lerp(Z_MID, e.zc, 0.6);                    // its lane comes toward the middle, and stays
      go(e.ongoing ? T_MAX : clamp(Math.min(e.m1, NOW) - 0.5, T_MIN, T_MAX));   // travel to its last month (Present if ongoing)
      act();
    }
    function pointIn(pts, x, y) {
      var c = false;
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        if ((pts[i].y > y) !== (pts[j].y > y) && x < (pts[j].x - pts[i].x) * (y - pts[i].y) / (pts[j].y - pts[i].y) + pts[i].x) c = !c;
      }
      return c;
    }
    function hitTest(x, y) {
      for (var i = hits.length - 1; i >= 0; i--) if (pointIn(hits[i].pts, x, y)) return hits[i].e;
      return null;
    }

    // The year line: drag to scrub, click to travel to the nearest start or end.
    var yDrag = null;
    function yearAt(clientX) { var b = yearsEl.getBoundingClientRect(); return YL0 + (clientX - b.left) / b.width * (YL1 - YL0); }
    yearsEl.addEventListener("pointerdown", function (e) {
      yDrag = { id: e.pointerId, x: e.clientX, moved: false };
      try { yearsEl.setPointerCapture(e.pointerId); } catch (err) { /* not a live pointer */ }
    });
    yearsEl.addEventListener("pointermove", function (e) {
      if (!yDrag || yDrag.id !== e.pointerId) return;
      if (Math.abs(e.clientX - yDrag.x) > 3) yDrag.moved = true;
      if (yDrag.moved) set(yearAt(e.clientX));
    });
    yearsEl.addEventListener("pointerup", function (e) {
      if (!yDrag) return;
      var m = clamp(yearAt(e.clientX), T_MIN, T_MAX);
      if (!yDrag.moved) {
        var best = m, bd = 1e9;
        snaps.forEach(function (s) { var d = Math.abs(s - m); if (d < bd) { bd = d; best = s; } });
        go(best);
      } else go(nearestSnap(m));
      yDrag = null;
    });


    /* ================= on and off ================= */

    // Said once the readhead rests: the month and the entry in focus.
    var liveKey = "", liveT = 0;
    function announce() {
      var key = Math.floor(r) + "|" + (selShown && selShown.ref);
      if (key === liveKey) return;
      liveKey = key;
      clearTimeout(liveT);
      liveT = setTimeout(function () {
        var e = selShown, ph = e && phaseAt(e, r);
        liveEl.textContent = mName(r) + (e ? ". " + (ph ? ph.plate : e.plate) + ", " + rangeOf(e) : "");
      }, 600);
    }

    function startIntro() {
      if (intro.on || intro.done) return;
      intro.done = true;
      if (mqReduce.matches) { intro.t = 1; kick(); return; }
      intro.on = true; intro.t = 0; intro.start = now();
      kick();
    }

    var watchers = null;
    function on() {
      live = true;
      if (fig) fig.start();
      glide = null;
      if (!knots.length) buildTrack();
      readColors();
      measure();
      target = r = cam.m = monthFromScroll();
      selShown = pickShown();
      if (selShown) { fillCard(selShown); cardRef = selShown.ref + ":" + segOf(selShown, r); }
      hudKey = ""; yearsKey = "";
      if (!built) {
        built = true;
        intro.t = 0;
        watchers = [
          new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) startIntro(); }); }, { threshold: 0.35 }),
          new IntersectionObserver(function (es) { es.forEach(function (en) { visible = en.isIntersecting; if (visible) kick(); }); })
        ];
        watchers.forEach(function (w) { w.observe(pin); });
      }
      kick();
    }
    function off() {
      live = false;
      glide = null; drag = null;
      if (fig) fig.stop();
      clearTimeout(idleT); clearTimeout(swapTimer); clearTimeout(liveT);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function resize() {
      if (!live) return;
      var off = window.pageYOffset - trackTop(), inside = off >= -1 && off <= trackLen() + 1;
      measure();
      if (inside) { writeScroll(trackTop() + clamp(off, 0, trackLen())); target = r = monthFromScroll(); }
      kick();
    }

    return {
      on: on,
      off: off,
      resize: resize,
      recolor: function () { if (live) { readColors(); widths = {}; hudKey = ""; cardRef = null; kick(); } },
      refit: function () { if (live) { widths = {}; fitCard(); measureSlot(); kick(); } },
      kick: function () { kick(); },
      skipIntro: function () { intro.done = true; intro.on = false; intro.t = 1; kick(); },
      newest: function (kind) { var best = null; entries.forEach(function (e) { if (e.kind === kind && (!best || e.m0 > best.m0)) best = e; }); return best && best.ref; },
      inStage: function () { var y = window.pageYOffset; return y >= trackTop() - 1 && y <= trackTop() + trackLen() + 1; },
      shown: function () { return selShown; },
      select: function (ref) { if (byRef[ref]) { choose(byRef[ref]); act(); } },
      go: function (m) { go(m); },
      state: function () { return { r: r, target: target, month: mName(r), sel: selShown && selShown.ref, view: { yaw: view.yaw, pitch: view.pitch, dist: view.dist } }; }
    };
  }

  /* ================= turning on and off ================= */

  var eng = null, section = null, mode = "off", capable = false;

  function build() {
    var frag = tpl.content.cloneNode(true), data = [];
    try { data = JSON.parse(frag.querySelector(".xl-data").textContent); } catch (e) { data = []; }
    var cards = {};
    Array.prototype.forEach.call(frag.querySelectorAll(".xl-entry"), function (a) { cards[a.getAttribute("data-ref")] = a; });
    section = frag.querySelector(".xl");
    if (!section || !data.length) return false;
    slot.appendChild(section);
    eng = engine(section, data, cards);
    return true;
  }

  function hashRef() {
    var h = "";
    try { h = decodeURIComponent((window.location.hash || "").slice(1)); } catch (e) { return null; }
    if (!h || !eng) return null;
    if (h === "roles") return eng.newest("roles");
    if (h === "education") return eng.newest("education");
    return h;
  }

  function setOn() {
    if (!eng && !build()) { docEl.classList.remove("xl-pre"); return; }
    docEl.classList.add("xl-on");
    docEl.classList.remove("xl-pre");
    mode = "on";
    setIndex(true);
    eng.on();
    var ref = hashRef();
    if (ref) { eng.skipIntro(); eng.select(ref); }
  }

  function setOff() {
    var wasIn = mode === "on" && eng && eng.inStage(), shown = eng && eng.shown();
    mode = "off";
    if (eng) eng.off();
    docEl.classList.remove("xl-on", "xl-pre");
    setIndex(false);
    if (wasIn && shown) {
      var el = document.getElementById(shown.ref) || document.getElementById("roles");
      if (el) { try { el.scrollIntoView({ block: "center", behavior: "instant" }); } catch (e) { el.scrollIntoView(); } }
    }
  }

  // Skills is section 02 while the stage stands in for the roles, Leadership and Education.
  function setIndex(on) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-xl-index]"), function (el) {
      if (on && !el.hasAttribute("data-xl-was")) { el.setAttribute("data-xl-was", el.textContent); el.textContent = el.getAttribute("data-xl-index"); }
      if (!on && el.hasAttribute("data-xl-was")) { el.textContent = el.getAttribute("data-xl-was"); el.removeAttribute("data-xl-was"); }
    });
  }

  function sync() {
    capable = mqDesk.matches && !reduced() && !mqForced.matches;
    if (toggle) {
      toggle.hidden = !capable;
      toggle.setAttribute("aria-pressed", capable && listChosen() ? "true" : "false");
    }
    var want = capable && !listChosen();
    if (want && mode !== "on") setOn();
    else if (!want && mode === "on") setOff();
    else if (!want) docEl.classList.remove("xl-pre");
  }

  function chooseList(list) {
    try { window.sessionStorage.setItem(STORE, list ? "list" : "3d"); } catch (e) { /* private mode: this page only */ }
    sync();
  }
  if (toggle) toggle.addEventListener("click", function () { chooseList(!listChosen()); });
  // The stage's own "Show as a list" (for keyboard and screen reader users, shown on focus).
  slot.addEventListener("click", function (ev) {
    if (ev.target.closest && ev.target.closest(".xl-as-list")) {
      chooseList(true);
      var roles = document.getElementById("roles");
      if (roles) { roles.setAttribute("tabindex", "-1"); roles.focus(); }
    }
  });

  function watch(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }
  watch(mqDesk, sync); watch(mqReduce, sync); watch(mqForced, sync);
  if ("MutationObserver" in window) new MutationObserver(sync).observe(docEl, { attributes: true, attributeFilter: ["data-reduce-motion"] });
  watch(mqDark, function () { if (eng) eng.recolor(); });
  if ("MutationObserver" in window) {
    new MutationObserver(sync).observe(docEl, { attributes: true, attributeFilter: ["data-reduce-motion"] });
  }

  var resizeRaf = 0;
  window.addEventListener("resize", function () {
    if (resizeRaf) return;
    resizeRaf = window.requestAnimationFrame(function () {
      resizeRaf = 0;
      sync();
      if (mode === "on") eng.resize();
    });
  }, { passive: true });
  window.addEventListener("hashchange", function () { var ref = mode === "on" && hashRef(); if (ref) eng.select(ref); });
  // Print shows the list (CSS); only the section number goes back for it.
  window.addEventListener("beforeprint", function () { if (mode === "on") setIndex(false); });
  window.addEventListener("afterprint", function () { if (mode === "on") setIndex(true); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && eng && mode === "on") eng.kick(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (eng) eng.refit(); });

  sync();

  window.XPL = {
    on: function () { return mode === "on"; },
    state: function () { return eng ? eng.state() : null; },
    go: function (m) { if (eng) eng.go(m); },
    select: function (ref) { if (eng) eng.select(ref); }
  };
})();
