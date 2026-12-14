/* Figure forms for the Experience landscape's card (assets/js/xp-landscape.js), registered with
   Figure.register like the other files in this folder. Loads right after assets/js/figure.js on
   experience.html (front matter `scripts`).

     sparkle   Marshall AI Association: an AI sparkle, two crossed four-point stars with two small
               ones, a slow glint running round the big one and specks drifting out of its heart.
     fleur     Boy Scout years: a fleur-de-lis, front and back outlines with a shimmer travelling
               up its middle petal.
     eagle     Eagle Scout rank: the Eagle Scout medal, a BE PREPARED scroll, the red, white and
               blue ribbon with its knot, and the silver eagle with raised wings below.
     cern      CERN Beamline for Schools: the accelerator ring on the ground with particle bunches
               running round it, and above it a barrel detector (end caps, toroid coils, an inner
               tracker) with collision tracks bursting out of its centre.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var GA = 2.399963;                                   // the golden angle

  function inPoly(P, x, y) {
    var c = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      var a = P[i], b = P[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function sample(fn, n) { var out = []; for (var i = 0; i < n; i++) out.push(fn(i / n)); return out; }

  /* ---------------- sparkle ---------------- */

  // A four-point star with concave sides (an astroid), radius r, in the plane of u and v.
  function star(c, u, v, r) {
    return function (t) {
      var a = t * TAU, ca = Math.cos(a), sa = Math.sin(a);
      var x = (ca < 0 ? -1 : 1) * Math.pow(Math.abs(ca), 3) * r, y = (sa < 0 ? -1 : 1) * Math.pow(Math.abs(sa), 3) * r;
      return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y];
    };
  }

  function buildSparkle(B) {
    var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], O = [0, 0, 0];
    var big = star(O, X, Y, 1), side = star(O, Z, Y, 0.62);
    B.path(big, 5.2, ACCENT, { closed: true, dense: 1.4 });
    B.path(side, 3.2, INK, { closed: true, dense: 1.1 });
    var s1 = [0.72, 0.68, 0.1], s2 = [-0.7, -0.62, -0.1];
    B.path(star(s1, X, Y, 0.26), 1.4, ACCENT, { closed: true, dense: 1.3 });
    B.path(star(s2, X, Y, 0.17), 0.9, INK, { closed: true, dense: 1.3 });
    // the glint: a short bright run round the big star's edge
    B.flow(Math.max(6, Math.round(26 * B.d)), HIGH, 0.06, function (t, k, n) { return big((t + k / n * 0.06) % 1); },
      function (k, n) { return k / n * 0.06; });
    // specks drifting out of the heart along the four points and between them
    B.flow(Math.max(8, Math.round(60 * B.d)), HIGH, 0.12, function (t, k) {
      var a = k * GA, r = 0.08 + t * 0.95, lift = Math.sin(t * Math.PI) * 0.12;
      return [Math.cos(a) * r * (0.35 + 0.65 * Math.abs(Math.cos(2 * a))), Math.sin(a) * r * (0.35 + 0.65 * Math.abs(Math.cos(2 * a))), lift * ((k % 2) ? 1 : -1)];
    });
    // the body: dots filling the big star, thicker toward the heart
    var poly = sample(big, 120);
    B.fill(3, FAINT, function (i, n) {
      for (var tries = 0; tries < 40; tries++) {
        var rr = Math.pow(B.rand(), 1.6), a = B.rand() * TAU, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        if (inPoly(poly, x, y)) return [x, y, (B.rand() - 0.5) * 0.16 * (1 - rr)];
      }
      return [0, 0, 0];
    });
    B.fill(1, INK, function (i, n) {                                 // a halo of loose sparks
      var a = i * GA, r = 0.95 + B.rand() * 0.3;
      return [Math.cos(a) * r, Math.sin(a) * r, (B.rand() - 0.5) * 0.4];
    });
  }

  /* ---------------- fleur-de-lis ---------------- */

  function mirror(pts) { return pts.map(function (p) { return [-p[0], p[1]]; }); }
  var PETAL_MID = [[0, -0.12], [0.16, 0.06], [0.22, 0.32], [0.16, 0.6], [0.07, 0.82], [0, 1], [-0.07, 0.82], [-0.16, 0.6], [-0.22, 0.32], [-0.16, 0.06], [0, -0.12]];
  var PETAL_R = [[0.14, -0.1], [0.3, 0.1], [0.46, 0.34], [0.64, 0.46], [0.8, 0.4], [0.86, 0.22], [0.78, 0.06], [0.66, 0.02], [0.62, 0.12], [0.68, 0.2], [0.6, 0.27], [0.46, 0.2], [0.3, 0.02], [0.2, -0.1]];
  var BAND = [[-0.36, -0.12], [0.36, -0.12], [0.36, -0.26], [-0.36, -0.26], [-0.36, -0.12]];
  var FOOT_MID = [[-0.09, -0.26], [0.09, -0.26], [0.07, -0.44], [0, -0.66], [-0.07, -0.44], [-0.09, -0.26]];
  var FOOT_R = [[0.12, -0.26], [0.3, -0.34], [0.44, -0.5], [0.42, -0.64], [0.32, -0.6], [0.3, -0.48], [0.2, -0.38], [0.1, -0.3]];

  function buildFleur(B) {
    var shapes = [PETAL_MID, PETAL_R, mirror(PETAL_R), BAND, FOOT_MID, FOOT_R, mirror(FOOT_R)];
    var polys = [];
    shapes.forEach(function (s, i) {
      var curve = i === 3 ? null : spline(s.map(function (p) { return [p[0], p[1], 0]; }));
      var fn = curve || function (t) {
        var f = t * (s.length - 1), k = Math.min(s.length - 2, f | 0), u = f - k;
        return [s[k][0] + (s[k + 1][0] - s[k][0]) * u, s[k][1] + (s[k + 1][1] - s[k][1]) * u, 0];
      };
      var len = 0, pts = sample(fn, 60);
      for (var j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      polys.push(pts);
      B.path(function (t) { var q = fn(t); return [q[0], q[1], 0.07]; }, len, i === 0 ? ACCENT : INK, { dense: 1.2 });
      B.path(function (t) { var q = fn(t); return [q[0], q[1], -0.07]; }, len, FAINT, { dense: 0.6 });
    });
    // a shimmer travelling up the middle petal's edge
    var mid = spline(PETAL_MID.map(function (p) { return [p[0], p[1], 0.075]; }));
    B.flow(Math.max(6, Math.round(22 * B.d)), HIGH, 0.08, function (t) { return mid(t); });
    // the body
    B.fill(1, FAINT, function () {
      for (var tries = 0; tries < 60; tries++) {
        var x = (B.rand() - 0.5) * 1.8, y = -0.7 + B.rand() * 1.75;
        for (var k = 0; k < polys.length; k++) if (inPoly(polys[k], x, y)) return [x, y, (B.rand() - 0.5) * 0.13];
      }
      return [0, 0.3, 0];
    });
  }

  /* ---------------- eagle: the Eagle Scout medal ---------------- */

  // The medal as it is worn: a curled scroll reading BE PREPARED, a red, white and blue ribbon
  // ending in a point with a square knot hanging on it, and the silver eagle below, wings
  // raised, head turned, talons on a bar. A flat medal, so it has a front and a back.
  var GLYPH = {
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"]
  };
  var SCROLL_X = 0.62, SCROLL_H = 0.085, RIB_X = 0.5;
  function arch(x) { var u = x / SCROLL_X; return 0.93 + 0.16 * u * u; }   // the scroll's middle line, ends up
  var WING_L = [[-0.12, -0.42], [-0.18, -0.29], [-0.28, -0.21], [-0.4, -0.17], [-0.49, -0.14], [-0.48, -0.28], [-0.45, -0.42],
    [-0.4, -0.55], [-0.33, -0.66], [-0.23, -0.74], [-0.14, -0.7]];
  var BEAK = [[-0.1, -0.3], [-0.2, -0.34], [-0.11, -0.38]];

  function polyFn(P, closed, z) {                       // a polyline as fn(t) by arc length, and its length
    var pts = closed ? P.concat([P[0]]) : P, seg = [], len = 0;
    for (var i = 0; i + 1 < pts.length; i++) { var s = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(s); len += s; }
    return { len: len, fn: function (t) {
      var d = t * len;
      for (var i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) {
          var u = seg[i] ? Math.min(1, d / seg[i]) : 0;
          return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, z];
        }
        d -= seg[i];
      }
    } };
  }
  function twoSided(B, P, closed, role, dz, dense) {    // an outline on the front, a faint one on the back
    var f = polyFn(P, closed, dz), k = polyFn(P, closed, -dz);
    B.path(f.fn, f.len, role, { dense: dense || 1 });
    B.path(k.fn, k.len, FAINT, { dense: 0.5 });
  }

  function buildEagle(B) {
    var X1 = R.X1, X2 = R.X2, wingR = mirror(WING_L);

    // ---- the scroll: an arched band with its ends curling up ----
    var top = [], bot = [];
    for (var i = 0; i <= 24; i++) { var x = -SCROLL_X + i / 24 * 2 * SCROLL_X; top.push([x, arch(x) + SCROLL_H]); bot.push([x, arch(x) - SCROLL_H]); }
    twoSided(B, top, false, INK, 0.04, 1.1);
    twoSided(B, bot, false, INK, 0.04, 1.1);
    [-1, 1].forEach(function (s) {
      var y0 = arch(SCROLL_X);
      var curl = spline([[s * SCROLL_X, y0 - SCROLL_H, 0.04], [s * 0.7, y0 + 0.08, 0.04], [s * 0.72, y0 + 0.26, 0.04],
        [s * 0.62, y0 + 0.32, 0.04], [s * 0.54, y0 + 0.24, 0.04], [s * 0.58, y0 + 0.16, 0.04]]);
      B.path(curl, 0.9, INK, { dense: 1.1 });
      B.path(function (t) { var q = curl(t); return [q[0], q[1], -0.04]; }, 0.9, FAINT, { dense: 0.5 });
      B.seg([s * SCROLL_X, y0 + SCROLL_H, 0.04], [s * 0.66, y0 + 0.2, 0.04], INK);
    });
    // BE PREPARED, in a 5 x 7 dot font along the arch
    var word = "BE PREPARED", cols = word.length * 6 - 1, pitch = 1.0 / cols;
    for (var c = 0; c < word.length; c++) {
      var g = GLYPH[word[c]];
      if (!g) continue;
      for (var gx = 0; gx < 5; gx++) for (var gy = 0; gy < 7; gy++) {
        if (g[gy][gx] !== "1") continue;
        var x = -0.5 + (c * 6 + gx) * pitch;
        B.pt(x, arch(x) + (3 - gy) * pitch * 1.1, 0.045, INK);
      }
    }
    B.fill(0.35, FAINT, function () {
      var x = (B.rand() * 2 - 1) * SCROLL_X;
      return [x, arch(x) + (B.rand() * 2 - 1) * SCROLL_H, (B.rand() - 0.5) * 0.06];
    });

    // ---- the ribbon: three stripes, ending in a point ----
    var ribTop = function (x) { return arch(x) - SCROLL_H; }, RB = 0.05, TIP = -0.14;
    function ribBottom(x) { return RB + (TIP - RB) * (1 - Math.abs(x) / RIB_X); }
    function ripple(x, y) { return 0.012 * Math.sin(y * 70); }            // the grosgrain
    twoSided(B, [[-RIB_X, ribTop(-RIB_X)], [-RIB_X, RB], [0, TIP], [RIB_X, RB], [RIB_X, ribTop(RIB_X)]], false, INK, 0.02);
    [-RIB_X / 3, RIB_X / 3].forEach(function (x) { B.seg([x, ribTop(x), 0.021], [x, ribBottom(x), 0.021], FAINT, { dense: 0.8 }); });
    function stripe(x0, x1, role, w) {
      B.fill(w, role, function () {
        var x = x0 + B.rand() * (x1 - x0), y = ribBottom(x) + B.rand() * (ribTop(x) - ribBottom(x));
        return [x, y, ripple(x, y)];
      });
    }
    stripe(-RIB_X, -RIB_X / 3, X1, 0.7);
    stripe(-RIB_X / 3, RIB_X / 3, FAINT, 0.45);
    stripe(RIB_X / 3, RIB_X, X2, 0.7);

    // ---- the square knot hanging on the ribbon ----
    var kz = 0.06;
    B.circle([0, 0.66, kz], [1, 0, 0], [0, 1, 0], 0.025, INK, { min: 10 });
    B.seg([0, 0.635, kz], [0, 0.56, kz], INK);
    B.path(spline([[0, 0.56, kz], [-0.05, 0.5, kz], [0.04, 0.44, kz], [0.05, 0.38, kz], [-0.02, 0.33, kz]]), 0.3, INK, { dense: 1.6 });
    B.path(spline([[0, 0.56, kz], [0.05, 0.5, kz], [-0.04, 0.44, kz], [-0.05, 0.38, kz], [0.02, 0.33, kz]]), 0.3, INK, { dense: 1.6 });
    B.circle([0, 0.31, kz], [1, 0, 0], [0, 1, 0], 0.035, INK, { min: 12 });

    // ---- the eagle ----
    var ez = 0.05;
    B.circle([0, -0.17, 0.02], [1, 0, 0], [0, 0, 1], 0.03, INK, { min: 10 });     // the ring it hangs from
    twoSided(B, WING_L, true, INK, ez, 1.1);
    twoSided(B, wingR, true, INK, ez, 1.1);
    for (var k = 0; k < 5; k++) {                                                  // the flight feathers
      [-1, 1].forEach(function (s) {
        B.seg([s * 0.16, -0.43 - k * 0.065, ez], [s * (0.43 - k * 0.025), -0.22 - k * 0.1, ez], FAINT, { dense: 0.8 });
      });
    }
    B.path(function (t) { var a = t * TAU; return [0.16 * Math.cos(a), -0.62 + 0.24 * Math.sin(a), ez + 0.02]; }, 1.3, INK, { dense: 1.1 });
    B.circle([-0.04, -0.33, ez + 0.03], [1, 0, 0], [0, 1, 0], 0.075, INK);         // the head, turned to the left
    twoSided(B, BEAK, true, INK, ez + 0.03, 1.4);
    B.pt(-0.06, -0.31, ez + 0.05, ACCENT);
    [-0.14, -0.06, 0.06, 0.14].forEach(function (x) { B.seg([x, -0.82, ez + 0.02], [x, -0.92, ez + 0.02], INK); });   // talons
    [-0.9, -0.935, -0.97].forEach(function (y) { B.seg([-0.27, y, ez], [0.27, y, ez], INK, { dense: 1.1 }); });       // the bar they grip
    B.path(function (t) { var x = -0.3 + t * 0.6; return [x, -1.0 - 0.06 * (1 - (x / 0.3) * (x / 0.3)), ez]; }, 0.62, INK);
    // a glint along the raised wings' top edges
    var edge = WING_L.slice(0, 5);
    [edge, mirror(edge)].forEach(function (P) {
      var f = polyFn(P.concat(P.slice(0, -1).reverse()), false, ez + 0.01);
      B.flow(Math.max(5, Math.round(16 * B.d)), HIGH, 0.1, function (t) { return f.fn(t); });
    });
    // the silver: wings, body and head filled
    function inEagle(x, y) {
      if (inPoly(WING_L, x, y) || inPoly(wingR, x, y)) return true;
      var bx = x / 0.16, by = (y + 0.62) / 0.24;
      if (bx * bx + by * by <= 1) return true;
      return (x + 0.04) * (x + 0.04) + (y + 0.33) * (y + 0.33) <= 0.0056;
    }
    B.fill(1.1, FAINT, function () {
      for (var tries = 0; tries < 80; tries++) {
        var x = (B.rand() * 2 - 1) * 0.5, y = -0.13 - B.rand() * 0.7;
        if (inEagle(x, y)) return [x, y, (B.rand() * 2 - 1) * ez];
      }
      return [0, -0.6, 0];
    });
  }

  /* ---------------- CERN ---------------- */

  function buildCern(B) {
    var gy = -0.72, RING = 1.05;
    // the accelerator ring and a smaller injector ring, on the ground
    B.circle([0, gy, 0], [1, 0, 0], [0, 0, 1], RING, INK, { dense: 0.8 });
    B.circle([0, gy, 0], [1, 0, 0], [0, 0, 1], RING - 0.05, FAINT, { dense: 0.4 });
    B.circle([0.62, gy, -0.55], [1, 0, 0], [0, 0, 1], 0.3, FAINT, { dense: 0.7 });
    // particle bunches running round it
    B.flow(Math.max(10, Math.round(70 * B.d)), ACCENT, 0.05, function (t, k) {
      var a = t * TAU, r = RING - 0.025;
      return [Math.cos(a) * r, gy + 0.01, Math.sin(a) * r];
    }, function (k, n) { return Math.floor(k / 5) / Math.ceil(n / 5) + (k % 5) * 0.004; });

    // the detector: a barrel along x, standing above the ring's centre
    var cy = 0.08, Rb = 0.5, L = 0.56;
    var Yv = [0, 1, 0], Zv = [0, 0, 1];
    [-L, -L * 0.5, 0, L * 0.5, L].forEach(function (x, i) {
      B.circle([x, cy, 0], Yv, Zv, Rb, i === 0 || i === 4 ? ACCENT : INK, { dense: 0.9 });
    });
    B.circle([-L, cy, 0], Yv, Zv, Rb * 0.55, ACCENT, { dense: 0.8 });
    B.circle([L, cy, 0], Yv, Zv, Rb * 0.55, ACCENT, { dense: 0.8 });
    for (var k = 0; k < 8; k++) {                                     // the eight toroid coils
      var a = k / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a), r0 = Rb * 0.42, r1 = Rb * 0.96;
      B.poly([[-L * 0.9, cy + ca * r0, sa * r0], [L * 0.9, cy + ca * r0, sa * r0], [L * 0.9, cy + ca * r1, sa * r1], [-L * 0.9, cy + ca * r1, sa * r1]], INK, true, { dense: 0.6 });
    }
    // the inner tracker: three thin layers
    [0.1, 0.16, 0.22].forEach(function (r) {
      B.circle([-L * 0.6, cy, 0], Yv, Zv, r, FAINT, { dense: 0.6 });
      B.circle([L * 0.6, cy, 0], Yv, Zv, r, FAINT, { dense: 0.6 });
      B.seg([-L * 0.6, cy + r, 0], [L * 0.6, cy + r, 0], FAINT, { dense: 0.5 });
      B.seg([-L * 0.6, cy - r, 0], [L * 0.6, cy - r, 0], FAINT, { dense: 0.5 });
    });
    // the beam pipe, from the ring up through the detector
    B.seg([-1.05, cy, 0], [1.05, cy, 0], HIGH, { dense: 1.1 });
    B.path(spline([[1.05, cy, 0], [1.08, cy - 0.3, 0.2], [RING * 0.8, gy, 0.62]]), 1, FAINT, { dense: 0.8 });
    B.path(spline([[-1.05, cy, 0], [-1.08, cy - 0.3, -0.2], [-RING * 0.8, gy, -0.62]]), 1, FAINT, { dense: 0.8 });
    // collision tracks bursting out of the centre, curling in the field
    B.flow(Math.max(14, Math.round(120 * B.d)), HIGH, 0.32, function (t, k) {
      var a = k * GA, bend = ((k % 3) - 1) * 0.9, r = t * Rb * 0.95, th = a + bend * t;
      return [((k % 7) - 3) * 0.05 * t * 3, cy + Math.cos(th) * r, Math.sin(th) * r];
    }, function (k, n) { return (k % 12) / 12 * 0.15 + Math.floor(k / 12) / Math.ceil(n / 12); });
    // the barrel's skin
    B.fill(2, FAINT, function (i, n) {
      var x = -L + (i + 0.5) / n * 2 * L, a = i * GA;
      return [x, cy + Math.cos(a) * Rb, Math.sin(a) * Rb];
    });
    B.fill(1, FAINT, function (i, n) {                               // the cavern floor under the ring
      var r = Math.sqrt((i + 0.5) / n) * RING, a = i * GA;
      return [Math.cos(a) * r, gy - 0.01, Math.sin(a) * r];
    });
  }

  F.register({ slug: "sparkle", build: buildSparkle, seed: 211, bake: { yaw: 0.35, scale: 0.92 }, push: 0,
    palette: [C.paper, C.accent, C.paper, C.faint] });
  F.register({ slug: "fleur", build: buildFleur, seed: 223, bake: { yaw: 0.3, scale: 0.92 }, push: 0,
    palette: [C.paper, C.accent, C.paper, C.faint] });
  F.register({ slug: "eagle", build: buildEagle, seed: 229, bake: { yaw: 0.3, scale: 0.95 }, push: 0, rigid: true,
    palette: [C.paper, C.accent, C.paper, C.faint, C.cardinal, C.blue] });
  F.register({ slug: "cern", build: buildCern, seed: 227, bake: { yaw: 0.55, pitch: 0.12, scale: 0.9 }, push: 0,
    palette: [C.paper, C.accent, C.paper, C.faint] });
})();
