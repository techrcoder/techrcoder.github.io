/* Figure forms for the Experience landscape's card (assets/js/xp-landscape.js), one per entry
   whose model was redesigned from Rohan's reference sheet (2026-12-13). Each registers its own
   slug, xp-<entry>, so editing one changes only its card. Loads after assets/js/figure.js on
   experience.html (front matter `scripts`). */

/* Figure form for the Experience landscape's card for Altheros Capital (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder. Loads after
   assets/js/figure.js on experience.html (front matter `scripts`).

     xp-altheros   The portfolio growth map. A geodesic hub (the fund) sits in the middle of a
                   round map, and three branches arc out of it to three different businesses
                   round the rim: a stepped tower behind it, a warehouse with a roll-up door and a
                   stack of discs in front. Blue pulses gather in the hub's core, leave it one
                   route at a time and travel out to each business, where they settle on its blue
                   connection node.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright key dots,
   FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var GA = 2.399963;                                   // the golden angle

  var G = -0.7;                                        // the ground
  var HR = 0.24;                                       // the hub's radius
  var HC = [0, G + HR, 0];                             // the hub's centre: it rests on its bottom vertex
  var RIM = 1.1;                                       // the map's edge
  // The businesses round the hub, [angle on the ground, distance out] (+z faces the camera at
  // rest): the tower behind the hub and a little to one side so its branch clears the hub, the
  // warehouse front left, the discs front right.
  var SITES = [[-Math.PI / 2 - 0.3, 0.88], [Math.PI * 5 / 6 - 0.15, 0.84], [Math.PI / 6 - 0.15, 0.86]];

  // Where each branch lands, in its business's frame (u, y, w): the tower's first ledge, the
  // warehouse's wall and the discs' side, all on the face toward the hub.
  var LAND = [[0, 0.34, -0.14], [0, 0.2, -0.17], [0, 0.22, -0.19]];
  var LIFT = 0.2;                                      // how high a branch arcs over its chord

  function lerp(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
  // A branch from a to b, bowed up by h at its middle.
  function arc(a, b, h) {
    return function (u) { var q = lerp(a, b, u); q[1] += h * 4 * u * (1 - u); return q; };
  }
  function chord(f) {
    var n = 12, s = 0, k, p = f(0), q;
    for (k = 1; k <= n; k++) { q = f(k / n); s += Math.sqrt((q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]) + (q[2] - p[2]) * (q[2] - p[2])); p = q; }
    return s;
  }
  function ease(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }

  // The icosahedron, a vertex at the top: top, an upper ring of five, a lower ring of five
  // (turned half a step), the bottom.
  function hubVerts() {
    var v = [[0, 1, 0]], h = 1 / Math.sqrt(5), r = 2 / Math.sqrt(5), k;
    for (k = 0; k < 5; k++) v.push([Math.cos(k * TAU / 5 + 0.3) * r, h, Math.sin(k * TAU / 5 + 0.3) * r]);
    for (k = 0; k < 5; k++) v.push([Math.cos((k + 0.5) * TAU / 5 + 0.3) * r, -h, Math.sin((k + 0.5) * TAU / 5 + 0.3) * r]);
    v.push([0, -1, 0]);
    return v.map(function (p) { return [HC[0] + p[0] * HR, HC[1] + p[1] * HR, HC[2] + p[2] * HR]; });
  }
  var HUB_EDGES = (function () {
    var e = [], k, n;
    for (k = 0; k < 5; k++) {
      n = (k + 1) % 5;
      e.push([0, 1 + k], [1 + k, 1 + n], [1 + k, 6 + k], [1 + n, 6 + k], [6 + k, 6 + n], [6 + k, 11]);
    }
    return e;
  })();

  // A business's own frame: u along the rim, y up, w outward (w < 0 faces the hub).
  function frame(a, rc) {
    var rx = Math.cos(a), rz = Math.sin(a), tx = -rz, tz = rx;
    return function (u, y, w) { return [rx * (rc + w) + tx * u, G + y, rz * (rc + w) + tz * u]; };
  }
  function box(B, L, u0, u1, y0, y1, w0, w1, role) {
    B.hull([L(u0, y0, w0), L(u1, y0, w0), L(u1, y0, w1), L(u0, y0, w1),
      L(u0, y1, w0), L(u1, y1, w0), L(u1, y1, w1), L(u0, y1, w1)], role);
  }
  // Stipple on a box's sides and top (not its base).
  function boxSkin(B, L, u0, u1, y0, y1, w0, w1, weight) {
    var du = u1 - u0, dy = y1 - y0, dw = w1 - w0;
    var area = [du * dy, du * dy, dw * dy, dw * dy, du * dw], total = area[0] * 2 + area[2] * 2 + area[4];
    B.fill(total * weight, FAINT, function () {
      var r = B.rand() * total, f = 0, a = B.rand(), b = B.rand();
      while (f < 4 && r > area[f]) { r -= area[f]; f++; }
      if (f < 2) return L(u0 + a * du, y0 + b * dy, f === 0 ? w0 : w1);
      if (f < 4) return L(f === 2 ? u0 : u1, y0 + b * dy, w0 + a * dw);
      return L(u0 + a * du, y1, w0 + b * dw);
    });
  }

  /* ---------------- the three businesses ---------------- */

  function tower(B, L) {                               // three stepped tiers and a mast, blue at the tip
    var tiers = [[0.2, 0, 0.34], [0.14, 0.34, 0.62], [0.085, 0.62, 0.84]];
    tiers.forEach(function (t) {
      box(B, L, -t[0], t[0], t[1], t[2], -t[0], t[0], INK);
      boxSkin(B, L, -t[0], t[0], t[1], t[2], -t[0], t[0], 1);
    });
    B.seg(L(0, 0.84, 0), L(0, 1.02, 0), INK);
    var tip = L(0, 1.04, 0);
    B.pt(tip[0], tip[1], tip[2], ACCENT);
  }

  function warehouse(B, L) {                           // a wide box with a roll-up door
    var hu = 0.21, hw = 0.17, h = 0.36, k;
    box(B, L, -hu, hu, 0, h, -hw, hw, INK);
    boxSkin(B, L, -hu, hu, 0, h, -hw, hw, 1);
    // the door, on the side that faces the camera at rest, its slats across
    B.poly([L(-hu, 0, -0.1), L(-hu, 0.25, -0.1), L(-hu, 0.25, 0.1), L(-hu, 0, 0.1)], INK);
    for (k = 1; k < 5; k++) B.seg(L(-hu, k * 0.05, -0.1), L(-hu, k * 0.05, 0.1), FAINT, { dense: 0.9 });
  }

  function discs(B, L) {                               // a stack of three discs
    var r = 0.19, top = 0.45, X = [1, 0, 0], Z = [0, 0, 1], c = L(0, 0, 0), k;
    [0, 0.15, 0.3, top].forEach(function (y) { B.circle([c[0], G + y, c[2]], X, Z, r, INK); });
    for (k = 0; k < 8; k++) {
      var a = k * TAU / 8;
      B.seg([c[0] + Math.cos(a) * r, G, c[2] + Math.sin(a) * r], [c[0] + Math.cos(a) * r, G + top, c[2] + Math.sin(a) * r], FAINT, { dense: 0.4 });
    }
    B.fill(0.5, FAINT, function (i) {
      var a = i * GA;
      return [c[0] + Math.cos(a) * r, G + B.rand() * top, c[2] + Math.sin(a) * r];
    });
    B.fill(0.1, FAINT, function (i, n) {
      var a = i * GA, rr = Math.sqrt((i + 0.5) / n) * r;
      return [c[0] + Math.cos(a) * rr, G + top, c[2] + Math.sin(a) * rr];
    });
  }

  var BUSINESSES = [tower, warehouse, discs];

  /* ---------------- the map ---------------- */

  function buildAltheros(B) {
    var V = hubVerts(), X = [1, 0, 0], Z = [0, 0, 1], NB = SITES.length, k;

    // the hub: a geodesic ball, its vertices as bright nodes, the top one blue
    HUB_EDGES.forEach(function (e) { B.seg(V[e[0]], V[e[1]], INK, { dense: 1.1 }); });
    V.forEach(function (p, i) { B.pt(p[0], p[1], p[2], i === 0 ? ACCENT : HIGH); });

    // the routes: branches that lift off the hub's upper half and arc out to each business,
    // two waypoints on the way and a blue node where they land (arcs, so the one to the tower
    // behind still clears the hub at rest)
    var routes = [];
    for (k = 0; k < NB; k++) {
      var a = SITES[k][0], L = frame(a, SITES[k][1]);
      var from = [HC[0] + Math.cos(a) * HR * 0.9, HC[1] + HR * 0.44, HC[2] + Math.sin(a) * HR * 0.9];
      var route = arc(from, L.apply(null, LAND[k]), LIFT);
      routes.push(route);
      B.path(route, chord(route), INK, { dense: 1.2 });
      B.pt(from[0], from[1], from[2], HIGH);
      [0.36, 0.68].forEach(function (u) { var q = route(u); B.pt(q[0], q[1], q[2], HIGH); });
      var to = route(1);
      B.pt(to[0], to[1], to[2], ACCENT);
      BUSINESSES[k](B, L);
    }

    // the pulses: a short comet per route, gathering in the hub's core, moving up to where its
    // branch leaves the hub, running along it and settling on the business's node; one route
    // after another
    var per = Math.max(3, Math.round(7 * B.d));
    B.flow(per * NB, ACCENT, 0.14, function (t, k) {
      var r = Math.floor(k / per), j = k % per, rt = routes[r];
      if (t < 0.2) {
        var s = j / per * TAU;
        return [HC[0] + Math.cos(s) * 0.035, HC[1] + Math.sin(s) * 0.035, HC[2]];
      }
      if (t < 0.32) return lerp(HC, rt(0), ease((t - 0.2) / 0.12));
      var u = ease((t - 0.32) / 0.5) - j * 0.035;
      return rt(u < 0 ? 0 : u);
    }, function (k) { return Math.floor(k / per) / NB; });

    // the map's rim on the ground
    B.circle([0, G, 0], X, Z, RIM, FAINT, { dense: 0.5 });

    // the hub's skin and a light stipple floor
    B.fill(0.8, FAINT, function (i, n) {
      var y = 1 - 2 * (i + 0.5) / n, rr = Math.sqrt(1 - y * y), a = i * GA, s = HR * 0.96;
      return [HC[0] + Math.cos(a) * rr * s, HC[1] + y * s, HC[2] + Math.sin(a) * rr * s];
    });
    B.fill(0.6, FAINT, function (i, n) {
      var rr = Math.sqrt((i + 0.5) / n) * RIM, a = i * GA;
      return [Math.cos(a) * rr, G - 0.005, Math.sin(a) * rr];
    });
  }

  F.register({ slug: "xp-altheros", build: buildAltheros, seed: 241, bake: { yaw: -0.05, scale: 0.92 }, push: 0,
    view: { rest: 26, min: 10, max: 42 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card: Aritho, a mental math trainer for banking interviews.

     xp-aritho  A countdown dial standing on its edge, a crown on its right side. Inside it four
                flip tiles hold a problem (24 x 7, then 96 / 8, 35 x 4, 72 / 6). The emerald
                timer arc on the bezel winds down while a problem is up; when it runs out the
                tiles flip one after another to the next problem and the arc fills again.

   Roles follow figure.js: INK the structure, ACCENT the timer arc and its marks, HIGH the
   digits and the arc's head, FAINT the fills, the back and the side of the case. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  // The dial, standing on its edge with its face toward +z.
  var CY = 0.02, RO = 0.92, RI = 0.74, RA = 0.83;   // centre height, case, bezel inner edge, timer arc
  var ZF = 0.14, ZB = -0.14, ZD = 0.08;              // case front, case back, recessed face
  // The flip tiles: four in a row across the face, the glyphs standing just in front of them.
  var TW = 0.27, TH = 0.4, TG = 0.035, TZ = 0.17, GZ = 0.185, GW = 0.15, GH = 0.27;
  var TILE_X = [0, 1, 2, 3].map(function (i) { return (i - 1.5) * (TW + TG); });

  var PROBLEMS = ["24x7", "96/8", "35x4", "72/6"];
  var SPEED = 0.05;                                  // the whole set loops in 20 s, 5 s a problem

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }

  // Glyphs as strokes in a unit cell (x and y in -0.5..0.5): seven segments for the digits.
  var SEG = {
    a: [[-0.5, 0.5], [0.5, 0.5]], b: [[0.5, 0.5], [0.5, 0]], c: [[0.5, 0], [0.5, -0.5]],
    d: [[0.5, -0.5], [-0.5, -0.5]], e: [[-0.5, -0.5], [-0.5, 0]], f: [[-0.5, 0], [-0.5, 0.5]],
    g: [[-0.5, 0], [0.5, 0]]
  };
  var DIGIT = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  function dot(x, y) { var s = 0.05; return [[[x - s, y], [x + s, y]], [[x, y - s * 0.6], [x, y + s * 0.6]]]; }
  var OPS = {
    x: [[[-0.36, 0.3], [0.36, -0.3]], [[-0.36, -0.3], [0.36, 0.3]]],
    "/": [[[-0.45, 0], [0.45, 0]]].concat(dot(0, 0.3), dot(0, -0.3))
  };

  // A glyph as fn(s), s in 0..1 by arc length over its strokes: [x, y] at glyph size, and the
  // stroke's normal, so a stroke can be drawn two dots thick.
  function glyph(ch) {
    var strokes;
    if (OPS[ch]) strokes = OPS[ch];
    else if (ch === "1") strokes = [[[0.15, 0.5], [0.15, -0.5]], [[0.15, 0.5], [-0.2, 0.3]]];
    else strokes = DIGIT[+ch].split("").map(function (k) { return SEG[k]; });
    var lens = [], total = 0;
    strokes.forEach(function (s) {
      var l = Math.hypot((s[1][0] - s[0][0]) * GW, (s[1][1] - s[0][1]) * GH);
      lens.push(l); total += l;
    });
    return function (s) {
      var at = clamp(s, 0, 1) * total;
      for (var i = 0; i < strokes.length; i++) {
        if (at <= lens[i] || i === strokes.length - 1) {
          var u = lens[i] ? clamp(at / lens[i], 0, 1) : 0, p = strokes[i][0], q = strokes[i][1];
          var dx = (q[0] - p[0]) * GW, dy = (q[1] - p[1]) * GH, l = lens[i] || 1;
          return [(p[0] + (q[0] - p[0]) * u) * GW, (p[1] + (q[1] - p[1]) * u) * GH, -dy / l, dx / l];
        }
        at -= lens[i];
      }
    };
  }
  var GLYPHS = PROBLEMS.map(function (p) { return p.split("").map(glyph); });

  // Rounded rectangle outline in the plane z, as fn(t).
  function rrect(cx, cy, w, h, r, z) {
    var sw = w - 2 * r, sh = h - 2 * r, arc = Math.PI * r / 2, len = 2 * (sw + sh) + 4 * arc;
    var fn = function (t) {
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
    };
    return { fn: fn, len: len };
  }

  // Where the loop is: which problem is up and how far into it (u, 0..1).
  function moment(t) { var f = t * PROBLEMS.length, p = Math.floor(f); return { p: p % PROBLEMS.length, u: f - p }; }

  // How much of the timer is left: it fills while the tiles flip, then winds down to empty.
  function remaining(u) {
    if (u < 0.12) return ease(u / 0.12);
    if (u < 0.16) return 1;
    return Math.max(0.015, 1 - (u - 0.16) / 0.8);
  }

  function onRing(r, a, z) { return [Math.cos(a) * r, CY + Math.sin(a) * r, z]; }
  function inTile(x, y) {
    for (var i = 0; i < 4; i++) if (Math.abs(x - TILE_X[i]) < TW / 2 + 0.01 && Math.abs(y - CY) < TH / 2 + 0.01) return true;
    return false;
  }

  function buildAritho(B) {
    var O = [0, CY, 0], i, a;

    // ---- the flip tiles: the problem comes first, so it survives the smallest point counts ----
    TILE_X.forEach(function (tx, i) {
      var n = Math.max(30, Math.round(130 * B.d));
      B.flow(n, HIGH, SPEED, function (t, k, n) {
        var m = moment(t), f = clamp((m.u - i * 0.03) / 0.08, 0, 1);
        var half = Math.ceil(n / 2), side = k < half ? -1 : 1, s = ((k % half) + 0.5) / half;
        var g, ang;
        if (f <= 0) { g = GLYPHS[(m.p + PROBLEMS.length - 1) % PROBLEMS.length][i]; ang = 0; }
        else if (f >= 1) { g = GLYPHS[m.p][i]; ang = 0; }
        else {
          var th = Math.PI * ease(f);
          if (th < Math.PI / 2) { g = GLYPHS[(m.p + PROBLEMS.length - 1) % PROBLEMS.length][i]; ang = th; }
          else { g = GLYPHS[m.p][i]; ang = th - Math.PI; }
        }
        var q = g(s), x = tx + q[0] + side * 0.008 * q[2], y = q[1] + side * 0.008 * q[3];
        return [x, CY + y * Math.cos(ang), GZ + y * Math.sin(ang) * 0.7];
      }, function () { return 0; });
    });

    // ---- the timer arc: from twelve o'clock round to the left, as much as is left ----
    var na = Math.max(90, Math.round(330 * B.d));
    B.flow(na, ACCENT, SPEED, function (t, k, n) {
      var left = remaining(moment(t).u), row = k % 3, per = Math.ceil(n / 3);
      var s = Math.min(1, (Math.floor(k / 3) + row / 3) / (per - 1));          // the three rows staggered
      return onRing(RA + (row - 1) * 0.02, Math.PI / 2 + s * left * TAU, ZF + 0.012);
    }, function () { return 0; });
    B.flow(Math.max(3, Math.round(6 * B.d)), HIGH, SPEED, function (t, k) {
      var left = remaining(moment(t).u);
      return onRing(RA + (k % 3 - 1) * 0.03, Math.PI / 2 + left * TAU, ZF + 0.02);
    }, function () { return 0; });

    // ---- the case: front rim, bezel, recessed face, back rim, the side between ----
    B.circle([0, CY, ZF], X, Y, RO, INK, { dense: 1.1 });
    B.circle([0, CY, ZF], X, Y, RI, INK);
    B.circle([0, CY, ZD], X, Y, RI, FAINT, { dense: 0.6 });
    B.circle([0, CY, ZB], X, Y, RO, FAINT, { dense: 0.7 });
    B.circle([0, CY, ZF + 0.005], X, Y, RA, FAINT, { dots: true, dense: 0.45 });   // the arc's track
    for (i = 0; i < 20; i++) {
      a = i / 20 * TAU;
      B.seg(onRing(RO, a, ZF), onRing(RO, a, ZB), FAINT, { dense: 0.8, min: 3 });
    }
    // twelve ticks, the four quarters longer
    for (i = 0; i < 12; i++) {
      a = Math.PI / 2 - i / 12 * TAU;
      var r0 = i % 3 ? 0.66 : 0.6;
      if (i % 3 === 0 && i % 6) r0 = 0.65;           // three and nine sit close to the tiles
      B.seg(onRing(r0, a, ZD + 0.004), onRing(0.71, a, ZD + 0.004), i % 3 ? FAINT : INK, { min: 3 });
    }
    // the start mark at twelve
    for (i = 0; i < 4; i++) B.pt(0, CY + RO + 0.004, ZF - i * 0.012, ACCENT);

    // ---- the tiles: a card each, split across the middle where it flips ----
    TILE_X.forEach(function (tx) {
      var fr = rrect(tx, CY, TW, TH, 0.035, TZ), bk = rrect(tx, CY, TW, TH, 0.035, ZD + 0.01);
      B.path(fr.fn, fr.len, INK, { closed: true, min: 20 });
      B.path(bk.fn, bk.len, FAINT, { closed: true, dense: 0.5, min: 12 });
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sy) {
          B.seg([tx + sx * TW / 2, CY + sy * (TH / 2 - 0.035), ZD + 0.01], [tx + sx * TW / 2, CY + sy * (TH / 2 - 0.035), TZ], FAINT, { min: 2 });
        });
      });
      B.seg([tx - TW / 2 + 0.02, CY, TZ + 0.002], [tx + TW / 2 - 0.02, CY, TZ + 0.002], FAINT, { dots: true, dense: 0.8 });
    });

    // ---- the crown on the right: a stem and a knurled knob ----
    var kc = CY, k0 = RO - 0.01, k1 = 0.96, k2 = 1.08, kr = 0.09;
    B.circle([k0 + 0.02, kc, 0], Y, Z, 0.04, INK, { min: 8 });
    B.circle([k1, kc, 0], Y, Z, kr, INK, { min: 12 });
    B.circle([k2, kc, 0], Y, Z, kr, INK, { min: 12 });
    for (i = 0; i < 12; i++) {
      a = i / 12 * TAU;
      B.seg([k1, kc + Math.cos(a) * kr, Math.sin(a) * kr], [k2, kc + Math.cos(a) * kr, Math.sin(a) * kr], i % 2 ? FAINT : INK, { min: 3 });
    }
    B.seg([k0, kc + 0.04, 0], [k1, kc + 0.04, 0], INK, { min: 2 });
    B.seg([k0, kc - 0.04, 0], [k1, kc - 0.04, 0], INK, { min: 2 });
    for (i = 0; i < 3; i++) B.pt(k2 + 0.004, kc + (i - 1) * 0.012, 0, ACCENT);

    // ---- fills: the face around the tiles, the bezel, the side of the case ----
    B.fill(1.0, FAINT, function () {
      for (var tries = 0; tries < 30; tries++) {
        var rr = Math.sqrt(B.rand()) * (RI - 0.02), aa = B.rand() * TAU, x = Math.cos(aa) * rr, y = Math.sin(aa) * rr;
        if (!inTile(x, y + CY)) return [x, CY + y, ZD];
      }
      return [0, CY + RI * 0.8, ZD];
    });
    B.fill(0.35, FAINT, function () {
      var rr = RI + 0.02 + B.rand() * (RO - RI - 0.04), aa = B.rand() * TAU;
      return onRing(rr, aa, ZF);
    });
    B.fill(0.9, FAINT, function () {
      return onRing(RO, B.rand() * TAU, ZB + B.rand() * (ZF - ZB));
    });
  }

  F.register({ slug: "xp-aritho", build: buildAritho, seed: 241, bake: { yaw: -0.6, scale: 0.95 },
    view: { rest: 12, min: 0, max: 32 }, push: 0, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card for Bank of Ireland, 2023 (Leveraged Acquisitions
   Finance, Paris), registered with Figure.register like the other files in this folder.

     xp-boi-2023   The due-diligence dossier. An open folder stands on its spine, the front
                   cover swung out toward the viewer with a blue index tab, two sheets in the
                   back and a pocket across the bottom. On a calm loop the top page slides up
                   out of the folder, a magnifier glides over it, stops on one blue line and
                   enlarges it, then drifts back to rest while the page sinks home.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var GA = 2.399963;                                   // the golden angle

  var G = -0.85;                                       // the ground
  var LEAN = 14 * Math.PI / 180, CL = Math.cos(LEAN), SL = Math.sin(LEAN);
  var OPEN = 52 * Math.PI / 180;                       // the front cover, swung out from flat
  var W = 1.12, H = 1.22;                               // a cover
  var RISE = 0.2, SPEED = 0.1;                         // the page rises this far; one loop in ten seconds

  // A point on the back cover's plane: x across, h up the cover, d toward the viewer.
  var SHIFT = -0.25;                                   // centre the open folder on the turntable
  function P(x, h, d) { return [x + SHIFT, G + h * CL + d * SL, -h * SL + d * CL]; }
  // A point on the front cover: s out from the hinge, h up, d off its inside face.
  var OX = -Math.cos(OPEN), ON = Math.sin(OPEN);
  function Q(s, h, d) {
    var a = s * OX - d * ON, n = s * ON + d * OX;      // across and toward the viewer, in the back cover's frame
    return P(a, h, n);
  }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(a, b, t) { var u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); }
  function lerp(a, b, u) { return a + (b - a) * u; }

  function rect(B, fn, x0, h0, x1, h1, d, role, opts) {
    B.poly([fn(x0, h0, d), fn(x1, h0, d), fn(x1, h1, d), fn(x0, h1, d)], role, true, opts);
  }

  // The loop: the top page rises (0.04 to 0.16) and sinks (0.86 to 0.98); the magnifier
  // glides out, stops on the blue line (0.44 to 0.66) and comes back to rest.
  function raise(t) { return ease(0.04, 0.16, t) - ease(0.86, 0.98, t); }
  var REST = [0.78, 0.28], SCAN = [0.34, 0.76], DETAIL = [0.63, 0.525];
  function lensAt(t) {
    var a = ease(0.16, 0.3, t), b = ease(0.3, 0.44, t), c = ease(0.66, 0.84, t);
    var x = lerp(lerp(lerp(REST[0], SCAN[0], a), DETAIL[0], b), REST[0], c);
    var y = lerp(lerp(lerp(REST[1], SCAN[1], a), DETAIL[1], b), REST[1], c);
    return [x, y];
  }
  function zoom(t) { return ease(0.44, 0.52, t) - ease(0.6, 0.66, t); }

  // The top page, in page fractions u, v (0..1 across and up), at loop time t.
  var PX0 = 0.1, PX1 = 1.0, PH0 = 0.1, PH1 = 1.16, PD = 0.075;
  function page(u, v, t, lift) {
    var r = raise(t);
    return P(lerp(PX0, PX1, u), lerp(PH0, PH1, v) + RISE * r, PD + 0.05 * r + (lift || 0));
  }
  // The pocket's mouth: below it the page is hidden in the pocket, so nothing of it is drawn.
  var MOUTH = 0.4;
  function pageAbove(u, f, t, lift) {               // f runs 0..1 from the pocket mouth to the page top
    var r = raise(t);
    return P(lerp(PX0, PX1, u), lerp(MOUTH, PH1 + RISE * r, f), PD + 0.05 * r + (lift || 0));
  }

  function buildDossier(B) {
    var i, d = B.d;

    // ---- the back cover, with its thickness ----
    rect(B, P, 0.02, 0, W, H, 0, INK);
    rect(B, P, 0.02, 0, W, H, -0.035, FAINT, { dense: 0.5 });
    [[W, 0], [W, H]].forEach(function (c) { B.seg(P(c[0], c[1], 0), P(c[0], c[1], -0.035), INK, { min: 2 }); });

    // ---- the spine: two hinge lines ----
    B.seg(P(0, 0, -0.01), P(0, H, -0.01), INK);
    B.seg(P(0.02, 0, 0), Q(0.02, 0, 0), INK, { min: 2 });
    B.seg(P(0.02, H, 0), Q(0.02, H, 0), INK, { min: 2 });

    // ---- the front cover, swung out, with an index tab on its top edge ----
    var S = 1.0;
    B.poly([Q(0.02, 0, 0), Q(S, 0, 0), Q(S, H, 0), Q(0.02, H, 0)], INK, true);
    B.poly([Q(0.02, 0, -0.035), Q(S, 0, -0.035), Q(S, H, -0.035), Q(0.02, H, -0.035)], FAINT, true, { dense: 0.5 });
    [[S, 0], [S, H]].forEach(function (c) { B.seg(Q(c[0], c[1], 0), Q(c[0], c[1], -0.035), INK, { min: 2 }); });
    var tab = [Q(0.5, H, -0.018), Q(0.54, H + 0.09, -0.018), Q(0.84, H + 0.09, -0.018), Q(0.88, H, -0.018)];
    B.poly(tab, ACCENT, false, { dense: 1.4 });
    // a faint label window on the cover's inside face
    rect(B, Q, 0.24, 0.74, 0.78, 0.94, 0.004, FAINT, { dense: 0.8 });

    // ---- the sheets behind the top page, a little askew, standing proud of the cover ----
    // their lower ends run down into the pocket, so they stop at its mouth
    var back = function (x, h, dd) { return P(x + (h - 0.6) * 0.05, h, dd); };
    B.poly([back(0.18, MOUTH, 0.025), back(0.18, 1.38, 0.025), back(1.06, 1.38, 0.025), back(1.06, MOUTH, 0.025)], FAINT, false, { dense: 0.9 });
    B.poly([P(0.07, MOUTH, 0.05), P(0.07, 1.3, 0.05), P(1.04, 1.3, 0.05), P(1.04, MOUTH, 0.05)], INK, false, { dense: 0.8 });

    // ---- the pocket across the bottom, its top edge cut with a notch ----
    var PD2 = 0.13, top = [[0.02, 0.4], [0.34, 0.4], [0.4, 0.34], [0.68, 0.34], [0.74, 0.4], [W, 0.4]];
    B.poly(top.map(function (p) { return P(p[0], p[1], PD2); }), INK, false);
    B.seg(P(W, 0.4, PD2), P(W, 0, PD2), INK);
    B.seg(P(W, 0, PD2), P(0.02, 0, PD2), INK);
    B.seg(P(0.02, 0, PD2), P(0.02, 0.4, PD2), INK);
    B.seg(P(W, 0, PD2), P(W, 0, 0), FAINT, { min: 2 });
    B.seg(P(W, 0.4, PD2), P(W, 0.4, 0), FAINT, { min: 2 });

    // ---- the top page: its edge, its lines of text, a faint body ----
    var nEdge = Math.max(64, Math.round(150 * d));
    // its two sides come up out of the pocket and meet across the top
    B.flow(nEdge, HIGH, SPEED, function (t, k, n) {
      var s = k / n * 3, side = Math.floor(s), f = s - side;
      return side === 0 ? pageAbove(0, f, t) : side === 1 ? pageAbove(f, 1, t) : pageAbove(1, 1 - f, t);
    }, function () { return 0; });

    // rows of text: [v, from, to]; the blue line is drawn on its own
    var ROWS = [[0.9, 0.1, 0.62], [0.83, 0.1, 0.86], [0.77, 0.1, 0.8], [0.71, 0.1, 0.9], [0.62, 0.1, 0.46],
      [0.52, 0.1, 0.4], [0.44, 0.1, 0.84], [0.38, 0.1, 0.7], [0.32, 0.1, 0.88]];
    var rowLen = 0;
    ROWS.forEach(function (r) { rowLen += r[2] - r[1]; });
    var nText = Math.max(64, Math.round(170 * d));
    B.flow(nText, INK, SPEED, function (t, k, n) {
      var at = (k + 0.5) / n * rowLen;
      for (var j = 0; j < ROWS.length; j++) {
        var r = ROWS[j], L = r[2] - r[1];
        if (at <= L || j === ROWS.length - 1) return page(r[1] + Math.min(at, L), r[0], t, 0.002);
        at -= L;
      }
    }, function () { return 0; });

    var nBody = Math.max(30, Math.round(130 * d));
    B.flow(nBody, FAINT, SPEED, function (t, k, n) {
      var u = ((k * 0.618034) % 1), v = ((k + 0.5) / n);
      return pageAbove(0.03 + u * 0.94, 0.02 + v * 0.95, t, -0.002);
    }, function () { return 0; });

    // ---- the blue detail: a boxed figure on the page; under the lens it swells toward it ----
    // sized so that, enlarged, it still sits inside the glass
    var DX0 = 0.53, DX1 = 0.73, DV0 = 0.495, DV1 = 0.555;
    var dcx = (DX0 + DX1) / 2, dcv = (DV0 + DV1) / 2;
    var detail = [];
    var nBox = Math.max(16, Math.round(46 * d)), nBar = Math.max(8, Math.round(20 * d));
    for (i = 0; i < nBox; i++) {
      var s = i / nBox * 4, side = Math.floor(s), f = s - side;
      detail.push(side === 0 ? [lerp(DX0, DX1, f), DV0] : side === 1 ? [DX1, lerp(DV0, DV1, f)]
        : side === 2 ? [lerp(DX1, DX0, f), DV1] : [DX0, lerp(DV1, DV0, f)]);
    }
    for (i = 0; i < nBar; i++) detail.push([lerp(DX0 + 0.03, DX1 - 0.03, (i + 0.5) / nBar), dcv]);
    B.flow(detail.length, ACCENT, SPEED, function (t, k) {
      var z = zoom(t), m = 1 + 0.5 * z, q = detail[k];
      return page(dcx + (q[0] - dcx) * m, dcv + (q[1] - dcv) * m * (1 + 0.2 * z), t, 0.004 + 0.12 * z);
    }, function () { return 0; });

    // ---- the magnifier: rim, glass and handle, gliding over the page ----
    var LR = 0.2, LD = 0.24;                           // lens radius, height above the page
    var HA = -0.72, HU = [Math.cos(HA), Math.sin(HA)]; // the handle points down and to the right
    function lensPt(t, a, b, c) {                      // a across, b up from the lens centre, c toward the viewer
      var L = lensAt(t), r = raise(t);
      var x = lerp(PX0, PX1, L[0]), h = lerp(PH0, PH1, L[1]) + RISE * r;
      return P(x + a, h + b, PD + 0.05 * r + LD + c);
    }
    var rimN = Math.max(30, Math.round(44 * d)), rims = [[LR, 0.02], [LR, -0.02], [LR - 0.035, 0.02]];
    var handle = [];
    rims.forEach(function (rr) {
      for (var j = 0; j < rimN; j++) { var a = j / rimN * TAU; handle.push([Math.cos(a) * rr[0], Math.sin(a) * rr[0], rr[1]]); }
    });
    // the handle: a collar, then a tapered grip rising a little toward the viewer
    var hN = Math.max(10, Math.round(16 * d)), ringN = 7;
    for (i = 0; i <= hN; i++) {
      var f2 = i / hN, len = LR + 0.02 + f2 * 0.44, rad = f2 < 0.12 ? 0.032 : 0.026 + 0.012 * Math.sin(f2 * Math.PI);
      for (var j = 0; j < ringN; j++) {
        var a2 = j / ringN * TAU;
        var px = HU[0] * len + (-HU[1]) * Math.cos(a2) * rad, py = HU[1] * len + HU[0] * Math.cos(a2) * rad;
        handle.push([px, py, Math.sin(a2) * rad + f2 * 0.14]);
      }
    }
    B.flow(handle.length, HIGH, SPEED, function (t, k) {
      var q = handle[k];
      return lensPt(t, q[0], q[1], q[2]);
    }, function () { return 0; });
    // the glass: a light blue stipple, and the bright tip of the handle
    var gN = Math.max(10, Math.round(38 * d));
    B.flow(gN, ACCENT, SPEED, function (t, k, n) {
      var r = Math.sqrt((k + 0.5) / n) * (LR - 0.05), a = k * GA;
      r = lerp(r, LR - 0.05, zoom(t));                 // the glass clears while the line is enlarged
      return lensPt(t, Math.cos(a) * r, Math.sin(a) * r, 0);
    }, function () { return 0; });
    B.flow(1, ACCENT, SPEED, function (t) {
      var len = LR + 0.48;
      return lensPt(t, HU[0] * len, HU[1] * len, 0.15);
    }, function () { return 0; });

    // ---- surfaces: faint stipple on the covers, the pocket and the back sheets ----
    B.fill(1.2, FAINT, function () { return Q(0.02 + B.rand() * (S - 0.02), B.rand() * H, -0.005); });
    B.fill(0.5, FAINT, function () { return P(0.02 + B.rand() * (W - 0.02), 0.4 + B.rand() * (H - 0.4), -0.005); });
    B.fill(0.5, FAINT, function () {
      var x = 0.02 + B.rand() * (W - 0.02), h = B.rand() * 0.4;
      if (h > 0.34 && x > 0.36 && x < 0.72) h = B.rand() * 0.34;
      return P(x, h, PD2 + 0.002);
    });
    B.fill(0.3, FAINT, function () { return P(0.18 + B.rand() * 0.88, 1.22 + B.rand() * 0.16, 0.03); });
  }

  F.register({ slug: "xp-boi-2023", build: buildDossier, seed: 241, bake: { yaw: -0.25, scale: 0.95 }, push: 0, rigid: true,
    view: { rest: 16, min: 4, max: 34 },
    palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience landscape's card for Bank of Ireland, 2025 (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder. Loads after
   assets/js/figure.js on experience.html (front matter `scripts`).

     xp-boi-2025   The underwriting stress test: a screw press over a capital stack. A heavy base,
                   two columns and a crossbeam carrying the screw with its T handle. Under the
                   platen sit three capital layers, senior at the bottom, the stressed tier in the
                   middle and equity on top. On a loop the platen screws down onto the stack, the
                   stressed tier squeezes and bulges while blue floods up its faces, then the
                   platen lifts and the stack springs back. A pointer on the platen reads a scale
                   beside the right column.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  var G = -0.9;                                        // the ground
  var BASE_T = -0.76;                                  // top of the base
  var COL_X = 0.78, COL_R = 0.05, COL_TOP = 0.68;      // the two columns
  var BEAM_Y0 = 0.42, BEAM_Y1 = 0.58;                  // the crossbeam
  var HUB_Y0 = 0.72, HUB_Y1 = 0.86, HUB_R = 0.075;     // the hub the handle passes through
  var SCREW_R = 0.05;

  // The capital stack: [half width, half depth, bottom, top].
  var SENIOR = [0.62, 0.44, BASE_T, -0.52];
  var STRESS = [0.52, 0.36, -0.5, -0.32];
  var EQUITY = [0.4, 0.27, -0.3, -0.17];
  var SQ = 0.07;                                       // how far the stressed tier gives

  // The platen: half width, half depth, thickness; its underside at rest and fully pressed.
  var PL_W = 0.64, PL_D = 0.4, PL_T = 0.1;
  var Y_UP = 0.1, Y_PRESS = EQUITY[3] - SQ;
  var SPEED = 0.14;                                    // about seven seconds a press

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { v = clamp01(v); return v * v * (3 - 2 * v); }

  // One press cycle, t in 0..1: hold, screw down, hold under load, lift, spring back, hold.
  // Returns the platen's underside y and the stack's compression c (1 = fully pressed; a
  // little below 0 while it springs back past its rest height).
  function press(t) {
    var P;
    if (t < 0.12) P = 0;
    else if (t < 0.46) P = ease((t - 0.12) / 0.34);
    else if (t < 0.64) P = 1;
    else if (t < 0.78) P = 1 - ease((t - 0.64) / 0.14);
    else P = 0;
    var yB = Y_UP + (Y_PRESS - Y_UP) * P;
    var c = clamp01((EQUITY[3] - yB) / SQ);
    if (t >= 0.64) {
      var u = (t - 0.64) / 0.36;
      c = Math.max(c, Math.cos(u * 3 * Math.PI) * Math.exp(-3.2 * u));
    }
    return { y: yB, c: c };
  }

  // Points along the twelve edges of a box, as offsets, about a step apart.
  function edgePts(x0, y0, z0, x1, y1, z1, step) {
    var c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    var e = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7], out = [];
    for (var i = 0; i < e.length; i += 2) {
      var a = c[e[i]], b = c[e[i + 1]];
      var L = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]) + (b[2] - a[2]) * (b[2] - a[2]));
      var n = Math.max(2, Math.round(L / step));
      for (var k = 0; k < n; k++) {
        var u = k / n;
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
      }
    }
    return out;
  }

  // A rigid group: offsets carried up and down with the platen.
  function platenGroup(B, pts, role) {
    B.flow(pts.length, role, SPEED, function (t, k) {
      var q = pts[k], y = press(t).y;
      return [q[0], q[1] + y, q[2]];
    }, function () { return 0; });
  }

  // A column: four lines, a collar at the foot and a cap on top.
  function column(B, x) {
    var y0 = BASE_T, y1 = COL_TOP, X = [1, 0, 0], Z = [0, 0, 1];
    for (var i = 0; i < 4; i++) {
      var a = i * TAU / 4 + TAU / 8, dx = Math.cos(a) * COL_R, dz = Math.sin(a) * COL_R;
      B.seg([x + dx, y0, dz], [x + dx, y1, dz], INK, { dense: 0.75 });
    }
    B.circle([x, y1, 0], X, Z, COL_R, INK, { min: 10 });
    B.circle([x, y0 + 0.04, 0], X, Z, COL_R + 0.035, INK, { min: 12 });
    B.circle([x, y0, 0], X, Z, COL_R + 0.035, FAINT, { min: 10 });
    B.circle([x, BEAM_Y1 + 0.004, 0], X, Z, COL_R + 0.025, FAINT, { min: 10 });
  }

  function buildPress(B) {
    var X = [1, 0, 0], Z = [0, 0, 1], d = B.d, step = 1 / (22 * d);

    /* ---- the frame (static) ---- */
    B.box(-1.0, G, -0.55, 1.0, BASE_T, 0.55, INK);                        // base
    B.box(-0.93, BEAM_Y0, -0.15, 0.93, BEAM_Y1, 0.15, INK);              // crossbeam
    column(B, -COL_X);
    column(B, COL_X);

    // The screw above the beam: shaft, a thread, the hub and the T handle with ball ends.
    var sx = SCREW_R;
    B.seg([-sx, BEAM_Y1, 0], [-sx, HUB_Y0, 0], INK, { dense: 0.8 });
    B.seg([sx, BEAM_Y1, 0], [sx, HUB_Y0, 0], INK, { dense: 0.8 });
    B.path(function (t) {
      var a = t * 3.5 * TAU, y = BEAM_Y1 + 0.01 + t * (HUB_Y0 - BEAM_Y1 - 0.02);
      return [Math.cos(a) * (SCREW_R + 0.012), y, Math.sin(a) * (SCREW_R + 0.012)];
    }, 3.5 * TAU * SCREW_R + 0.2, FAINT, { dense: 0.8 });
    B.circle([0, HUB_Y0, 0], X, Z, HUB_R, INK, { min: 14 });
    B.circle([0, HUB_Y1, 0], X, Z, HUB_R, INK, { min: 14 });
    for (var i = 0; i < 4; i++) {
      var a = i * TAU / 4 + TAU / 8;
      B.seg([Math.cos(a) * HUB_R, HUB_Y0, Math.sin(a) * HUB_R], [Math.cos(a) * HUB_R, HUB_Y1, Math.sin(a) * HUB_R], INK, { min: 3 });
    }
    var HY = (HUB_Y0 + HUB_Y1) / 2, BALL = 0.065, BX = 0.6;
    B.seg([-BX + BALL, HY + 0.014, 0], [-HUB_R, HY + 0.014, 0], INK);
    B.seg([-BX + BALL, HY - 0.014, 0], [-HUB_R, HY - 0.014, 0], INK);
    B.seg([HUB_R, HY + 0.014, 0], [BX - BALL, HY + 0.014, 0], INK);
    B.seg([HUB_R, HY - 0.014, 0], [BX - BALL, HY - 0.014, 0], INK);
    [-BX, BX].forEach(function (x) {
      B.circle([x, HY, 0], X, [0, 1, 0], BALL, INK, { min: 12 });
      B.circle([x, HY, 0], Z, [0, 1, 0], BALL, INK, { min: 12 });
      B.circle([x, HY, 0], X, Z, BALL, FAINT, { min: 10 });
    });
    B.pt(0, HUB_Y1, 0, ACCENT);                                            // the screw's centre

    // The scale beside the right column, read by the platen's pointer.
    var SX = 0.94, top = Y_UP + PL_T, bot = Y_PRESS;
    B.seg([SX, bot - 0.04, 0], [SX, top + 0.04, 0], INK, { dense: 0.7 });
    for (i = 0; i <= 8; i++) {
      var ty = bot + (top - bot) * i / 8, w = i % 4 === 0 ? 0.09 : 0.05;
      B.seg([SX, ty, 0], [SX + w, ty, 0], i === 0 ? ACCENT : FAINT, { min: 2 });
    }

    /* ---- the senior tier (static: it sits on the base and takes the load) ---- */
    B.box(-SENIOR[0], SENIOR[2], -SENIOR[1], SENIOR[0], SENIOR[3], SENIOR[1], INK);
    B.seg([-SENIOR[0], SENIOR[3] - 0.05, SENIOR[1]], [SENIOR[0], SENIOR[3] - 0.05, SENIOR[1]], FAINT, { dots: true, dense: 0.7 });

    /* ---- the platen and the screw below the beam (moving with the press) ---- */
    platenGroup(B, edgePts(-PL_W, 0, -PL_D, PL_W, PL_T, PL_D, step * 1.1), HIGH);
    var collar = [], bolts = [];
    for (i = 0; i < Math.max(10, Math.round(26 * d)); i++) {
      var ca = i / Math.max(10, Math.round(26 * d)) * TAU;
      collar.push([Math.cos(ca) * 0.12, PL_T + 0.04, Math.sin(ca) * 0.12]);
      collar.push([Math.cos(ca) * 0.12, PL_T, Math.sin(ca) * 0.12]);
    }
    for (i = 0; i < 4; i++) { var ba = i * TAU / 4 + TAU / 8; bolts.push([Math.cos(ba) * 0.09, PL_T + 0.042, Math.sin(ba) * 0.09]); }
    platenGroup(B, collar, INK);
    platenGroup(B, bolts, ACCENT);
    // Guide sleeves: the platen rides the columns on two rings, joined to its ends by short ears.
    var SL = COL_R + 0.025, sleeves = [], sm = Math.max(8, Math.round(14 * d));
    [-COL_X, COL_X].forEach(function (x) {
      for (var j = 0; j < sm; j++) {
        var sa = j / sm * TAU;
        sleeves.push([x + Math.cos(sa) * SL, 0, Math.sin(sa) * SL]);
        sleeves.push([x + Math.cos(sa) * SL, PL_T, Math.sin(sa) * SL]);
      }
      var s = x < 0 ? -1 : 1;
      [-0.04, 0.04].forEach(function (z) {
        [0, PL_T].forEach(function (y) {
          for (var e = 1; e <= 2; e++) sleeves.push([s * (PL_W + (COL_X - SL - PL_W) * e / 3), y, z]);
        });
      });
    });
    platenGroup(B, sleeves, INK);
    platenGroup(B, [[COL_X + SL + 0.01, PL_T / 2, 0], [0.88, PL_T / 2, 0], [0.905, PL_T / 2, 0], [0.928, PL_T / 2, 0]], HIGH);   // the pointer
    var pf = [];
    for (i = 0; i < Math.max(20, Math.round(110 * d)); i++) {
      pf.push([(B.rand() * 2 - 1) * PL_W, B.rand() < 0.6 ? PL_T : B.rand() * PL_T, B.rand() < 0.6 ? (B.rand() * 2 - 1) * PL_D : (B.rand() < 0.5 ? -PL_D : PL_D)]);
    }
    platenGroup(B, pf, FAINT);

    // The screw between the beam and the platen: two shaft lines and a thread that turns as it
    // goes down, stretched to whatever gap is left.
    var sn = Math.max(24, Math.round(90 * d));
    B.flow(sn, INK, SPEED, function (t, k, n) {
      var y0 = press(t).y + PL_T + 0.04, y1 = BEAM_Y0, m = k % 3, u = (k - m) / (n - m || 1);
      var y = y0 + (y1 - y0) * u;
      if (m < 2) return [m ? SCREW_R : -SCREW_R, y, 0];
      var a = u * 6 * TAU + (Y_UP - press(t).y) * 40;
      return [Math.cos(a) * (SCREW_R + 0.012), y, Math.sin(a) * (SCREW_R + 0.012)];
    }, function () { return 0; });

    /* ---- the stressed tier: squeezed, bulging, flooding blue under load ---- */
    function stressAt(t, q) {                          // q: [u -1..1, v 0..1, w -1..1]
      var c = press(t).c, h = STRESS[3] - STRESS[2], hh = h - SQ * c;
      var bulge = 1 + 0.09 * Math.max(0, c) * Math.sin(q[1] * Math.PI);
      return [q[0] * STRESS[0] * bulge, STRESS[2] + q[1] * hh, q[2] * STRESS[1] * bulge];
    }
    var sEdges = [];                                   // its edges, in the tier's unit space
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (cn, j, all) {
      var nx = all[(j + 1) % 4], L = Math.abs(nx[0] - cn[0]) * STRESS[0] + Math.abs(nx[1] - cn[1]) * STRESS[1];
      var n = Math.max(4, Math.round(L / (step * 0.8)));
      for (var k = 0; k < n; k++) {
        var u = k / n, x = cn[0] + (nx[0] - cn[0]) * u, z = cn[1] + (nx[1] - cn[1]) * u;
        sEdges.push([x, 0, z]); sEdges.push([x, 1, z]);
      }
      var nv = Math.max(4, Math.round((STRESS[3] - STRESS[2]) / (step * 0.8)));
      for (k = 1; k < nv; k++) sEdges.push([cn[0], k / nv, cn[1]]);
    });
    B.flow(sEdges.length, ACCENT, SPEED, function (t, k) { return stressAt(t, sEdges[k]); }, function () { return 0; });

    // the flood: points on the four side faces that rise from the bottom edge as the load comes on
    var fl = [], fn = Math.max(40, Math.round(240 * d));
    for (i = 0; i < fn; i++) {
      var s = B.rand() * 2 * (STRESS[0] + STRESS[1]), side;
      if (s < STRESS[0]) side = [s / STRESS[0] * 2 - 1, -1];
      else if (s < STRESS[0] + STRESS[1]) side = [1, (s - STRESS[0]) / STRESS[1] * 2 - 1];
      else if (s < 2 * STRESS[0] + STRESS[1]) side = [(s - STRESS[0] - STRESS[1]) / STRESS[0] * 2 - 1, 1];
      else side = [-1, (s - 2 * STRESS[0] - STRESS[1]) / STRESS[1] * 2 - 1];
      fl.push([side[0], B.rand(), side[1]]);
    }
    B.flow(fl.length, ACCENT, SPEED, function (t, k) {
      var q = fl[k], f = ease((press(t).c - 0.15) / 0.75);
      return stressAt(t, [q[0], q[1] * f, q[2]]);
    }, function () { return 0; });

    /* ---- the equity tier: carried down on top of the stressed tier ---- */
    var eq = edgePts(-EQUITY[0], 0, -EQUITY[1], EQUITY[0], EQUITY[3] - EQUITY[2], EQUITY[1], step * 0.7);
    B.flow(eq.length, INK, SPEED, function (t, k) {
      var q = eq[k], y = EQUITY[2] - SQ * press(t).c;
      return [q[0], q[1] + y, q[2]];
    }, function () { return 0; });
    var ef = [];
    for (i = 0; i < Math.max(20, Math.round(110 * d)); i++) {
      ef.push([(B.rand() * 2 - 1) * EQUITY[0], B.rand() < 0.5 ? EQUITY[3] - EQUITY[2] : B.rand() * (EQUITY[3] - EQUITY[2]), B.rand() < 0.5 ? (B.rand() * 2 - 1) * EQUITY[1] : EQUITY[1]]);
    }
    B.flow(ef.length, FAINT, SPEED, function (t, k) {
      var q = ef[k], y = EQUITY[2] - SQ * press(t).c;
      return [q[0], q[1] + y, q[2]];
    }, function () { return 0; });

    /* ---- stipple on the still surfaces ---- */
    B.fillBox(-1.0, G, -0.55, 1.0, BASE_T, 0.55, FAINT, 0.5);
    B.fillBox(-0.93, BEAM_Y0, -0.15, 0.93, BEAM_Y1, 0.15, FAINT, 0.9);
    B.fillBox(-SENIOR[0], SENIOR[2], -SENIOR[1], SENIOR[0], SENIOR[3], SENIOR[1], FAINT, 0.7);
    B.fill(0.25, FAINT, function () {                                      // the columns
      var x = B.rand() < 0.5 ? -COL_X : COL_X, a = B.rand() * TAU;
      return [x + Math.cos(a) * COL_R, BASE_T + B.rand() * (COL_TOP - BASE_T), Math.sin(a) * COL_R];
    });
  }

  F.register({ slug: "xp-boi-2025", build: buildPress, seed: 251, bake: { yaw: 0.42, scale: 0.92 }, push: 0, rigid: true,
    view: { rest: 16, min: 6, max: 34 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card: Call Agent, a live call copilot on the Mac.

     xp-call-agent  A studio microphone on a stand: a meshed grille capsule over a smooth body
                    with a knob, held in a U yoke between two pivot knobs, on a short stem and a
                    round base. A waveform travels in from the left and runs into the left knob;
                    a cue dot then runs out of the right knob and the first cue card deals out of
                    it, then the second, fanned. They hold, fold back as the next words arrive,
                    and the loop starts again.

   Roles follow figure.js: INK the structure, ACCENT the cue (the knobs' dots, the live light,
   the dotted paths in and out, the travelling cue dots and each card's headline), HIGH the
   waveform and the cards, FAINT the fills and the back faces. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  var G = -0.88;                                   // the ground
  var BR = 0.44, BT = -0.8;                        // base radius and top
  var SR = 0.07, ST = -0.6;                        // stem radius and top (the yoke's low point)
  var MR = 0.34;                                   // body radius
  var Y0 = -0.15, Y1 = 0.25;                       // body: bottom dome's centre, collar
  var GR = 0.36, Y2 = 0.29, Y3 = 0.68;             // grille radius, bottom, top dome's centre
  var KX = 0.52, KR = 0.1, KY = 0.0;               // pivot knobs: outer face x, radius, height
  var SPEED = 0.11;                                // one loop in about 9 s
  var PHASE = 0.06;                                // the resting frame: cards out, a phrase arriving

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function win(t, a, b) { return ease((t - a) / (b - a)); }

  // A point on a sphere of radius r centred on the axis at height cy, latitude lat (up is +).
  function sph(r, cy, lat, lon) {
    return [r * Math.cos(lat) * Math.cos(lon), cy + r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon)];
  }

  /* ---- the cue cards: where they deal from and where they land ---- */
  var ORIGIN = [KX + 0.06, KY, 0];
  var CW = 0.4, CH = 0.27, TURN = 0.55;                       // TURN swings each card toward the viewer
  var CARDS = [
    { c: [1.07, 0.44, 0.06], rot: 0.12, a: 0.42, b: 0.56 },    // first: higher, tilted up
    { c: [1.1, -0.02, 0.12], rot: -0.08, a: 0.56, b: 0.7 }     // second: lower, fanned down
  ];
  var FOLD_A = 0.22, FOLD_B = 0.32;                            // both fold back as new words arrive

  // The dotted path a cue runs along, from the right knob to a card's left edge.
  function cuePath(card) {
    var x = -CW / 2 * Math.cos(card.rot) - 0.03;
    var end = [card.c[0] + x * Math.cos(TURN), card.c[1] - CW / 2 * Math.sin(card.rot), card.c[2] + x * Math.sin(TURN)];
    var dy = end[1] - ORIGIN[1];
    return spline([ORIGIN, [ORIGIN[0] + 0.1, ORIGIN[1] + dy * 0.1, 0.0],
      [(ORIGIN[0] + end[0]) / 2, ORIGIN[1] + dy * 0.5, end[2] / 2], [end[0] - 0.09, end[1] - dy * 0.06, end[2]], end]);
  }

  // How far a card is out at loop time t: 0 folded at the knob, 1 dealt.
  function cardOut(card, t) {
    if (t < FOLD_A) return 1;
    if (t < FOLD_B) return 1 - win(t, FOLD_A, FOLD_B);
    return win(t, card.a + 0.05, card.b);
  }

  // A local point (u across, v up, both in card units) on card i at loop time t. Folded, the
  // card's points wait as a ring round the right knob's face; dealt, they grow out of it.
  function onCard(i, u, v, t) {
    var card = CARDS[i], s = cardOut(card, t), k = 0.25 + 0.75 * s;
    var rot = card.rot * s + (i === 0 ? 0.5 : -0.5) * (1 - s);
    var cx = ORIGIN[0] + (card.c[0] - ORIGIN[0]) * s, cy = ORIGIN[1] + (card.c[1] - ORIGIN[1]) * s, cz = ORIGIN[2] + (card.c[2] - ORIGIN[2]) * s;
    var x = u * CW * k, y = v * CH * k, cr = Math.cos(rot), sr = Math.sin(rot);
    var a = Math.atan2(v, u * 1.4) + i * 0.4, ring = [KX + 0.012, KY + Math.sin(a) * KR * 0.8, Math.cos(a) * KR * 0.8];
    var lx = x * cr - y * sr, ly = x * sr + y * cr;
    var dealt = [cx + lx * Math.cos(TURN * s), cy + ly, cz + lx * Math.sin(TURN * s)];
    return [ring[0] + (dealt[0] - ring[0]) * s, ring[1] + (dealt[1] - ring[1]) * s, ring[2] + (dealt[2] - ring[2]) * s];
  }

  // A point k of n round a card's edge, in card units.
  function edge(k, n) {
    var p = k / n * 2 * (CW + CH), u, v;
    if (p < CW) { u = p / CW - 0.5; v = 0.5; }
    else if (p < CW + CH) { u = 0.5; v = 0.5 - (p - CW) / CH; }
    else if (p < 2 * CW + CH) { u = 0.5 - (p - CW - CH) / CW; v = -0.5; }
    else { u = -0.5; v = -0.5 + (p - 2 * CW - CH) / CH; }
    return [u, v];
  }

  /* ---- the waveform: columns of dots whose height swells as a phrase passes ---- */
  // Columns of dots at a fixed pitch; a column's height is the phrase's envelope where it
  // stands, so each swell reads as a diamond of dots, as on a voice meter.
  var WX0 = -1.18, WX1 = -0.64, WCOLS = 13, WROWS = 13, WPITCH = 0.036, WTURN = 0.5;
  var SWELLS = [[0.06, 0.11, 0.14], [0.27, 0.22, 0.13], [0.47, 0.16, 0.12]];   // offset behind the head, height, half width

  // The waveform runs along a line into the left knob's face, swung a little toward the viewer
  // (WTURN) so it never turns fully edge-on; x is its place along that line.
  function onWave(x, y) {
    var s = -KX - 0.02 - x;
    return [-KX - 0.02 - s * Math.cos(WTURN), y, s * Math.sin(WTURN)];
  }
  function phrase(x, t) {
    var p = ((t - 0.72 + 1) % 1) / 0.72;                     // 0..1 while the phrase travels in
    if (p > 1) return 0;
    var head = WX0 + p * 1.2, a = 0;                         // the phrase's front edge, moving right
    SWELLS.forEach(function (w) {
      var d = Math.abs(x - (head - w[0])) / w[2];
      if (d < 1) a = Math.max(a, w[1] * (1 - d));
    });
    var fade = clamp((WX1 + 0.02 - x) / 0.1, 0, 1);         // it dies into the knob
    return a * fade;
  }

  function buildCallAgent(B) {
    var i, j, a;

    /* ---- base and stem ---- */
    B.circle([0, BT, 0], X, Z, BR, INK, { dense: 0.9 });
    B.circle([0, G, 0], X, Z, BR, INK, { dense: 0.7 });
    for (i = 0; i < 12; i++) {
      a = i / 12 * TAU;
      B.seg([Math.cos(a) * BR, G, Math.sin(a) * BR], [Math.cos(a) * BR, BT, Math.sin(a) * BR], FAINT, { dense: 0.8 });
      B.seg([Math.cos(a) * (SR + 0.04), BT, Math.sin(a) * (SR + 0.04)], [Math.cos(a) * (BR - 0.05), BT, Math.sin(a) * (BR - 0.05)], FAINT, { dense: 0.5 });
    }
    B.circle([0, BT, 0], X, Z, SR + 0.04, INK, { min: 10 });
    B.circle([0, ST, 0], X, Z, SR, INK, { min: 10 });
    for (i = 0; i < 4; i++) {
      a = i / 4 * TAU + 0.4;
      B.seg([Math.cos(a) * SR, BT, Math.sin(a) * SR], [Math.cos(a) * SR, ST, Math.sin(a) * SR], INK, { dense: 0.8 });
    }
    B.fill(0.7, FAINT, function () {                            // the base's top and rim
      var r = Math.sqrt(B.rand()) * BR, q = B.rand() * TAU;
      if (B.rand() < 0.3) return [Math.cos(q) * BR, G + B.rand() * (BT - G), Math.sin(q) * BR];
      return [Math.cos(q) * r, BT, Math.sin(q) * r];
    });

    /* ---- the yoke: a U band from knob to knob, under the body ---- */
    function yoke(r, z) {
      return function (t) {
        var q = Math.PI * t;
        return [Math.cos(q) * r, KY - Math.sin(q) * (KY - ST) * (r / YO), z];
      };
    }
    var YO = KX - 0.08, YI = KX - 0.13;
    [0.05, -0.05].forEach(function (z) {
      var front = z > 0;
      B.path(yoke(YO, z), 1.9, front ? INK : FAINT, { dense: front ? 1.1 : 0.7 });
      B.path(yoke(YI, z), 1.7, front ? INK : FAINT, { dense: front ? 1 : 0.6 });
    });
    for (i = 0; i <= 10; i++) {                                 // ties round the band
      var yo = yoke(YO, 0)(i / 10), yi = yoke(YI, 0)(i / 10);
      B.seg([yo[0], yo[1], 0.05], [yo[0], yo[1], -0.05], FAINT, { dense: 0.8 });
      B.seg([yo[0], yo[1], 0.05], [yi[0], yi[1], 0.05], INK, { dense: 1.2 });
    }
    B.fill(0.25, FAINT, function () {
      var t = B.rand(), r = YI + B.rand() * (YO - YI), p = yoke(r, 0.05)(t);
      return [p[0], p[1], B.rand() < 0.5 ? 0.05 : (B.rand() - 0.5) * 0.1];
    });

    /* ---- pivot knobs, each with a cue dot on its face ---- */
    [-1, 1].forEach(function (s) {
      var x0 = s * (KX - 0.12), x1 = s * KX;
      B.circle([x0, KY, 0], Y, Z, KR, INK, { min: 14 });
      B.circle([x1, KY, 0], Y, Z, KR, INK, { min: 14 });
      for (var k = 0; k < 6; k++) {
        var b = k / 6 * TAU;
        B.seg([x0, KY + Math.cos(b) * KR, Math.sin(b) * KR], [x1, KY + Math.cos(b) * KR, Math.sin(b) * KR], INK, { dense: 1.2 });
      }
      B.pt(x1 + s * 0.01, KY, 0, ACCENT);
      B.pt(x1 + s * 0.01, KY + 0.012, 0, ACCENT);
      B.pt(x1 + s * 0.01, KY - 0.012, 0, ACCENT);
    });

    /* ---- the body: a smooth capsule with a knob and a live light ---- */
    B.circle([0, Y1, 0], X, Z, MR, INK);
    B.circle([0, Y0 + 0.2, 0], X, Z, MR, FAINT, { dense: 0.7 });
    B.circle([0, Y0, 0], X, Z, MR, FAINT, { dense: 0.8 });
    [-0.5, -1.0].forEach(function (lat) {
      B.circle([0, Y0 + MR * Math.sin(lat), 0], X, Z, MR * Math.cos(lat), FAINT, { dense: 0.7 });
    });
    for (i = 0; i < 12; i++) {
      (function (lon) {
        B.seg([Math.cos(lon) * MR, Y0, Math.sin(lon) * MR], [Math.cos(lon) * MR, Y1, Math.sin(lon) * MR], INK, { dense: 0.5 });
        B.path(function (t) { return sph(MR, Y0, -t * 1.3, lon); }, MR * 1.3, INK, { dense: 0.5 });
      })(i / 12 * TAU);
    }
    B.circle([0, 0.04, MR + 0.005], X, Y, 0.085, INK, { min: 16 });            // the knob
    B.circle([0, 0.04, MR + 0.05], X, Y, 0.075, INK, { min: 16 });
    for (i = 0; i < 6; i++) {
      a = i / 6 * TAU;
      B.seg([Math.cos(a) * 0.085, 0.04 + Math.sin(a) * 0.085, MR + 0.005], [Math.cos(a) * 0.075, 0.04 + Math.sin(a) * 0.075, MR + 0.05], INK);
    }
    B.pt(0, -0.14, MR + 0.012, ACCENT);                                         // the live light
    B.pt(0.012, -0.14, MR + 0.01, ACCENT);
    B.pt(-0.012, -0.14, MR + 0.01, ACCENT);
    B.fill(1.1, FAINT, function () {
      var lon = B.rand() * TAU;
      if (B.rand() < 0.55) return [Math.cos(lon) * MR, Y0 + B.rand() * (Y1 - Y0), Math.sin(lon) * MR];
      return sph(MR, Y0, -Math.asin(B.rand()), lon);
    });

    /* ---- the grille: a meshed capsule over a collar ---- */
    B.circle([0, Y2, 0], X, Z, GR + 0.01, INK);
    B.circle([0, Y1 + 0.01, 0], X, Z, GR + 0.01, INK);
    var rings = 6;
    for (i = 1; i <= rings; i++) B.circle([0, Y2 + (Y3 - Y2) * i / rings, 0], X, Z, GR, INK, { dense: 0.75 });
    [0.35, 0.7, 1.05, 1.35].forEach(function (lat) {
      B.circle([0, Y3 + GR * Math.sin(lat), 0], X, Z, GR * Math.cos(lat), INK, { dense: 0.75, min: 8 });
    });
    for (i = 0; i < 16; i++) {
      (function (lon) {
        B.seg([Math.cos(lon) * GR, Y2, Math.sin(lon) * GR], [Math.cos(lon) * GR, Y3, Math.sin(lon) * GR], INK, { dense: 0.75 });
        B.path(function (t) { return sph(GR, Y3, t * 1.35, lon); }, GR * 1.35, INK, { dense: 0.75 });
      })(i / 16 * TAU);
    }
    B.fill(1.2, FAINT, function () {                            // the mesh, stippled
      var lon = B.rand() * TAU;
      if (B.rand() < 0.6) return [Math.cos(lon) * GR, Y2 + B.rand() * (Y3 - Y2), Math.sin(lon) * GR];
      return sph(GR, Y3, Math.asin(B.rand()), lon);
    });

    /* ---- the dotted paths the cues take to the cards ---- */
    CARDS.forEach(function (card) { B.path(cuePath(card), 0.55, ACCENT, { dots: true, dense: 0.9, min: 9 }); });
    B.seg(onWave(WX1 + 0.03, KY), onWave(-KX - 0.02, KY), ACCENT, { dots: true, dense: 0.6, min: 3 });

    /* ---- the waveform, travelling in ---- */
    var nw = WCOLS * WROWS;
    B.flow(nw, HIGH, SPEED, function (t, k) {
      var col = (k / WROWS) | 0, row = k % WROWS;
      var x = WX0 + (WX1 - WX0) * col / (WCOLS - 1);
      var amp = phrase(x, t), r = row - (WROWS - 1) / 2;
      return onWave(x, KY + (r < 0 ? -1 : 1) * Math.min(Math.abs(r) * WPITCH, amp));
    }, function () { return PHASE; });

    /* ---- the cue cards: edges and text in HIGH, the headline in ACCENT ---- */
    var ne = Math.max(30, Math.round(56 * B.d)), nl = Math.max(8, Math.round(11 * B.d));
    B.flow(2 * (ne + 2 * nl), HIGH, SPEED, function (t, k) {
      var per = ne + 2 * nl, ci = (k / per) | 0, r = k % per, uv;
      if (r < ne) uv = edge(r, ne);
      else {
        var line = ((r - ne) / nl) | 0, m = (r - ne) % nl;
        uv = [-0.36 + m / (nl - 1) * (line === 0 ? 0.72 : 0.5), 0.02 - line * 0.22];
      }
      return onCard(ci, uv[0], uv[1], t);
    }, function () { return PHASE; });
    var nh = Math.max(8, Math.round(13 * B.d)), nc = 4;
    B.flow(2 * (nh + nc), ACCENT, SPEED, function (t, k) {
      var per = nh + nc, ci = (k / per) | 0, r = k % per, card = CARDS[ci];
      if (r < nh) return onCard(ci, -0.36 + r / (nh - 1) * 0.5, 0.26, t);
      // the cue dot: runs out along its path just before its card deals, then rests at the card
      var run = win(t, card.a - 0.06, card.a + 0.06), back = t < FOLD_B && t >= FOLD_A ? 1 - win(t, FOLD_A, FOLD_B) : 1;
      if (t < FOLD_A) run = 1;
      var u = clamp(run * back - (r - nh) * 0.05, 0, 1);
      return cuePath(card)(u);
    }, function () { return PHASE; });
  }

  F.register({ slug: "xp-call-agent", build: buildCallAgent, seed: 251, bake: { yaw: 0.3, scale: 0.92 },
    view: { rest: 16, min: 6, max: 34 }, push: 0, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience landscape's card for Ecole Jeannine Manuel (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder. Loads after
   assets/js/figure.js on experience.html (front matter `scripts`).

     xp-ecole  The Paris pop-up book. An open hardcover lies on its covers, two page blocks
               fanning up from the centre crease with their stacked page edges, a light Paris
               sketch on each page (a domed church on the left, a bridge over the river on the
               right). From the crease rises the site's own Eiffel Tower, held to the pages by
               four folded paper tabs at its feet. Amber light runs from the tabs up the four
               corner edges to the tip and gathers there, the decks pulse in turn from the
               bottom up, and the top leaf of each page lifts and settles as if the book had
               just been opened.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  var G = -0.85;                                       // the table under the spine
  var BOARD = 0.025;                                   // cover thickness
  var PX = 1.04, PZ = 0.66;                            // page block width (spine to edge) and half depth
  var CX = 1.1, CZ = 0.71;                             // cover width and half depth
  var TILT = 0.2;                                      // each half rises from the spine at this angle
  var RISE = 1.62;                                     // tower height
  var CA = Math.cos(TILT), SA = Math.sin(TILT);

  // A point on half s (1 right, -1 left): u along the page from the spine, v above the cover's
  // underside, z front to back.
  function W(s, u, v, z) { return [s * (u * CA - v * SA), G + u * SA + v * CA, z]; }
  // The top page above the cover: it rises out of the crease, swells, and eases down to the edge.
  function top(u) { return BOARD + 0.012 + 0.12 * (1 - Math.exp(-u / 0.09)) - 0.03 * Math.pow(u / PX, 3); }
  // The frac-th page line down the block: 1 is the top page, 0 the cover's top.
  function pv(u, frac) { return BOARD + (top(u) - BOARD) * frac; }
  // Where the top page is under world x (|x|), as the u along the page.
  function uAt(x) { var u = Math.abs(x) / CA; for (var i = 0; i < 3; i++) u = (Math.abs(x) + top(u) * SA) / CA; return u; }
  function ease(v) { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // ---- the open book ----
  function book(B) {
    var fr = [1, 0.66, 0.33];
    [1, -1].forEach(function (s) {
      // the cover board
      B.hull([W(s, 0, 0, CZ), W(s, CX, 0, CZ), W(s, CX, 0, -CZ), W(s, 0, 0, -CZ),
        W(s, 0, BOARD, CZ), W(s, CX, BOARD, CZ), W(s, CX, BOARD, -CZ), W(s, 0, BOARD, -CZ)], INK, { dense: 0.8 });
      // page edges, front (INK) and back (FAINT), fanning in toward the crease
      fr.forEach(function (f, n) {
        B.path(function (t) { var u = PX * t; return W(s, u, pv(u, f), PZ); }, 1.1, n ? FAINT : INK, { dense: n ? 0.6 : 1.1 });
        B.path(function (t) { var u = PX * t; return W(s, u, pv(u, f), -PZ); }, 1.1, FAINT, { dense: n ? 0.4 : 0.8 });
        B.seg(W(s, PX, pv(PX, f), -PZ), W(s, PX, pv(PX, f), PZ), n ? FAINT : INK, { dense: n ? 0.5 : 0.9 });
      });
      B.seg(W(s, PX, BOARD, PZ), W(s, PX, top(PX), PZ), INK, { min: 2 });
      B.seg(W(s, PX, BOARD, -PZ), W(s, PX, top(PX), -PZ), FAINT, { min: 2 });
    });
    // the crease
    B.seg(W(1, 0, top(0), -PZ), W(1, 0, top(0), PZ), INK, { dense: 1.2 });
  }

  // ---- the Eiffel Tower: figure.js buildTower, scaled to stand on the crease ----
  function tower(B, base, rise) {
    var rand = B.rand, s = rise / 2.2, k, f;
    var S = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    var low = [0, 0.05, 0.1, 0.15, 0.19, 0.235, 0.28, 0.33, 0.38];
    var high = [0.38, 0.43, 0.48, 0.535, 0.59, 0.65, 0.71, 0.77, 0.83, 0.9];
    function wid(h) { return s * (0.03 + 0.6 * Math.pow(1 - h, 3.2)); }
    function leg(h) { return wid(h) * 0.42; }
    function hy(h) { return base + h * rise; }
    function corner(c, h, kx, kz) {
      var w = wid(h), l = leg(h);
      return [c[0] * (w - kx * l), hy(h), c[1] * (w - kz * l)];
    }
    // the pulse runs bottom to top: phase by height
    function at(h) { return function () { return 0.05 + h * 0.9; }; }
    // On small canvases (few points) the lattice keeps every other level.
    if (B.d < 0.5) {
      low = low.filter(function (v, i) { return i % 2 === 0; });
      high = high.filter(function (v, i) { return i % 2 === 0 || i === high.length - 1; });
    }

    S.forEach(function (c) {
      [[0, 0], [1, 0], [0, 1]].forEach(function (q, n) {
        B.path(function (t) { return corner(c, t * 0.38, q[0], q[1]); }, 0.95 * s, INK, { dense: n === 0 ? 1 : 0.7 });
      });
      for (k = 0; k + 1 < low.length; k++) {
        var h1 = low[k], h2 = low[k + 1];
        B.seg(corner(c, h1, 0, 0), corner(c, h2, 1, 0), INK, { min: 1, dense: 0.8 });
        B.seg(corner(c, h1, 1, 0), corner(c, h2, 0, 0), INK, { min: 1, dense: 0.8 });
        B.seg(corner(c, h1, 0, 0), corner(c, h2, 0, 1), INK, { min: 1, dense: 0.8 });
        B.seg(corner(c, h1, 0, 1), corner(c, h2, 0, 0), INK, { min: 1, dense: 0.8 });
      }
      B.path(function (t) { return corner(c, 0.38 + t * 0.52, 0, 0); }, 1.15 * s, INK);
    });
    for (k = 0; k + 1 < high.length; k++) {
      for (f = 0; f < 4; f++) {
        var a = S[f], b = S[(f + 1) % 4];
        B.seg(corner(a, high[k], 0, 0), corner(b, high[k + 1], 0, 0), INK, { min: 1 });
        B.seg(corner(b, high[k], 0, 0), corner(a, high[k + 1], 0, 0), INK, { min: 1 });
        B.seg(corner(a, high[k + 1], 0, 0), corner(b, high[k + 1], 0, 0), INK, { min: 1 });
      }
    }

    // the three decks
    function deck(h, grow) {
      [0, 0.032 * s].forEach(function (lift) {
        var w = wid(h) * grow + 0.015 * s, y = hy(h) + lift;
        B.poly([[w, y, w], [w, y, -w], [-w, y, -w], [-w, y, w]], ACCENT, true, { dense: 1.2, pulse: at(h) });
      });
    }
    deck(0.19, 1.1);
    deck(0.38, 1.2);
    deck(0.9, 1.6);

    // the arch between each pair of legs
    [1, -1].forEach(function (side) {
      [0, 1].forEach(function (axis) {
        B.path(function (t) {
          var th = t * Math.PI, h = 0.02 + 0.15 * Math.sin(th);
          var along = -Math.cos(th) * (wid(h) - leg(h)), face = side * wid(h);
          return axis === 0 ? [along, hy(h), face] : [face, hy(h), along];
        }, 1.3 * s, INK, { dense: 1.1, pulse: at(0.1) });
      });
    });

    // cupola and antenna
    S.forEach(function (c) { B.seg(corner(c, 0.9, 0, 0), [0, hy(0.955), 0], INK, { min: 2 }); });
    B.seg([0, hy(0.955), 0], [0, hy(1), 0], ACCENT, { min: 3, pulse: function (t) { return 0.91 + t * 0.06; } });

    B.fill(1.5, INK, function () {             // leg faces
      var c = S[(rand() * 4) | 0], h = 0.38 * Math.pow(rand(), 1.25), u = rand();
      var o = corner(c, h, 0, 0), i = rand() < 0.5 ? corner(c, h, 1, 0) : corner(c, h, 0, 1);
      return [o[0] + (i[0] - o[0]) * u, o[1], o[2] + (i[2] - o[2]) * u];
    });
    B.fill(0.7, INK, function () {             // column faces
      var n = (rand() * 4) | 0, h = 0.38 + 0.52 * rand(), u = rand();
      var p = corner(S[n], h, 0, 0), q = corner(S[(n + 1) % 4], h, 0, 0);
      return [p[0] + (q[0] - p[0]) * u, p[1], p[2] + (q[2] - p[2]) * u];
    });

    // The inner corner of each leg and its ties: added last, so the smallest canvases drop them first.
    function detail() {
      S.forEach(function (c) {
        B.path(function (t) { return corner(c, t * 0.38, 1, 1); }, 0.95 * s, FAINT, { dense: 0.7 });
        for (k = 1; k < low.length; k++) {
          B.seg(corner(c, low[k], 1, 0), corner(c, low[k], 1, 1), FAINT, { min: 1 });
          B.seg(corner(c, low[k], 0, 1), corner(c, low[k], 1, 1), FAINT, { min: 1 });
        }
      });
    }

    return { wid: wid, hy: hy, corner: corner, S: S, detail: detail };
  }

  // ---- the folded paper tabs that hold the tower's feet to the pages ----
  function tabs(B, T) {
    var reach = 0.13, up = 0.11, tris = [];
    var pulse = function () { return 0.04; };
    T.S.forEach(function (c) {
      var s = c[0], foot = T.corner(c, 0, 0, 0), peak = T.corner(c, up, 0, 0), u = uAt(foot[0]);
      var A = W(s, u + reach, top(u + reach), foot[2]), Z = W(s, u, top(u), foot[2] + c[1] * reach);
      B.seg(foot, peak, ACCENT, { min: 3, dense: 1.4, pulse: pulse });         // the fold
      B.poly([peak, A, foot], ACCENT, false, { min: 3, dense: 1.3, pulse: pulse });
      B.poly([peak, Z, foot], ACCENT, false, { min: 3, dense: 1.3, pulse: pulse });
      tris.push([foot, peak, A], [foot, peak, Z]);
    });
    B.fill(0.45, ACCENT, function () {
      var t = tris[(B.rand() * tris.length) | 0], u = B.rand(), v = B.rand();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      return [t[0][0] + (t[1][0] - t[0][0]) * u + (t[2][0] - t[0][0]) * v,
        t[0][1] + (t[1][1] - t[0][1]) * u + (t[2][1] - t[0][1]) * v,
        t[0][2] + (t[1][2] - t[0][2]) * u + (t[2][2] - t[0][2]) * v];
    });
  }

  // ---- life: amber light climbing the tower, and the top leaves lifting ----
  function life(B, T) {
    var tip = [0, T.hy(1), 0], m = Math.max(3, Math.round(6 * B.d));
    // Stream c, at u in 0..1: up corner edge c to the top deck, then in to the tip.
    function climb(c, u) {
      if (u < 0.88) return T.corner(T.S[c], u / 0.88 * 0.9, 0, 0);
      return lerp(T.corner(T.S[c], 0.9, 0, 0), tip, (u - 0.88) / 0.12);
    }
    B.flow(4 * m, ACCENT, 0.15, function (t, k) {
      var c = k % 4, j = (k / 4) | 0;
      var e = ease(t / 0.7), u = e * (1 + j * 0.035) - j * 0.035;
      return climb(c, u < 0 ? 0 : u > 1 ? 1 : u);
    }, function () { return 0; });

    // The top leaf of each page lifts from a hinge line and settles again, one side then the other.
    var uh = 0.68, L = PX - uh, per = [L, 2 * PZ, L], tot = per[0] + per[1] + per[2];
    [1, -1].forEach(function (s, side) {
      B.flow(Math.max(10, Math.round(36 * B.d)), HIGH, 0.09, function (t, k, n) {
        var tt = (t + side * 0.5) % 1;
        var th = 0.65 * ease(tt / 0.16) * (1 - ease((tt - 0.2) / 0.22));
        var d = k / (n - 1) * tot, u, z;
        if (d < per[0]) { u = uh + d; z = PZ; }
        else if (d < per[0] + per[1]) { u = PX; z = PZ - (d - per[0]); }
        else { u = PX - (d - per[0] - per[1]); z = -PZ; }
        var du = u - uh, uu = uh + du * Math.cos(th);
        return W(s, uu, top(uu) + du * Math.sin(th) + 0.06 * Math.sin(th) * (du / L) * (du / L), z);
      }, function () { return 0; });
    });
  }

  // ---- a light Paris sketch drawn on the pages ----
  function sketch(B) {
    // a point on the top page of half s, at u from the spine and z
    function on(s, u, z) { return W(s, u, top(u) + 0.004, z); }
    // left page: a domed church above a row of roofs
    var du = 0.8, dz = -0.18;
    B.path(function (t) { var a = Math.PI * t; return on(-1, du + Math.cos(a) * 0.11, dz - 0.07 - Math.sin(a) * 0.11); }, 0.36, FAINT, { dense: 1.3 });
    B.poly([on(-1, du - 0.15, dz - 0.07), on(-1, du + 0.15, dz - 0.07), on(-1, du + 0.15, dz + 0.07), on(-1, du - 0.15, dz + 0.07)], FAINT, true, { dense: 1.2 });
    B.seg(on(-1, du, dz - 0.18), on(-1, du, dz - 0.25), FAINT, { min: 2 });
    B.path(function (t) { var u = 0.62 + 0.36 * t; return on(-1, u, 0.18 - 0.04 * Math.abs(Math.sin(t * 8))); }, 0.42, FAINT, { dense: 1.1 });
    // right page: a bridge of two arches over the river
    var bz = 0.0;
    B.seg(on(1, 0.66, bz - 0.1), on(1, 1.0, bz - 0.1), FAINT, { dense: 1.3 });
    [0.75, 0.91].forEach(function (cu) {
      B.path(function (t) { var a = Math.PI * t; return on(1, cu + Math.cos(a) * 0.07, bz - Math.sin(a) * 0.08); }, 0.24, FAINT, { dense: 1.3 });
    });
    B.path(function (t) { var u = 0.64 + 0.36 * t; return on(1, u, bz + 0.06 + 0.018 * Math.sin(t * TAU * 2)); }, 0.38, FAINT, { dense: 1.1 });
    B.path(function (t) { var u = 0.66 + 0.32 * t; return on(1, u, bz + 0.16 + 0.018 * Math.sin(t * TAU * 2 + 1)); }, 0.33, FAINT, { dense: 0.9 });
  }

  function buildEcole(B) {
    var T;
    book(B);
    T = tower(B, W(1, uAt(RISE / 2.2 * 0.63), top(uAt(RISE / 2.2 * 0.63)), 0)[1], RISE);
    tabs(B, T);
    life(B, T);
    T.detail();
    sketch(B);
    B.fill(1.2, FAINT, function () {                     // the open pages
      var s = B.rand() < 0.5 ? 1 : -1, u = B.rand() * PX;
      return W(s, u, top(u) + 0.002, (B.rand() * 2 - 1) * PZ);
    });
  }

  F.register({ slug: "xp-ecole", build: buildEcole, seed: 241, bake: { yaw: 0.15, scale: 0.95 }, push: 0,
    view: { rest: 24, min: 8, max: 42 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card of Lintera (assets/js/xp-landscape.js), registered with
   Figure.register like the other files in this folder.

     xp-lintera  The prompt-editing jig. On a low base plate stand an upright guide frame and,
                 past it, a prompt card on two posts. Loose strands of input come in from the
                 left as tangled dotted zigzags; inside the frame two rose guide rails pull them
                 into four straight lanes, and each lane ends at a rose port on the card's edge.
                 On a calm loop the card's four rows snap out of their ports into tidy words,
                 hold, and snap back, while bright dots keep running down the strands, through
                 the guide and into the card.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour (the guide rails and the
   card's ports), HIGH the bright moving parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  var G = -0.85, PLATE = 0.05, TOP = G + PLATE;        // the ground and the base plate's top
  var FX = 0.11, FZ = 0.36, FY1 = 0.62, IN = 0.08;     // the frame: half depth, half width, top, rim
  var CX0 = 0.48, CX1 = 1.14, CY0 = -0.44, CY1 = 0.32;  // the card
  var CT = 0.025;                                      // the card's half thickness
  var LANES = [0.17, 0.0, -0.15, -0.3];                // the four lane heights
  var RAIL = [[-0.04, -0.2], [0.04, 0.2]];           // the guide rails: x, z
  var WORDS = [[0.1, 0.22, 0.12], [0.2, 0.09, 0.18], [0.12, 0.16, 0.1, 0.08], [0.24, 0.14]];
  var SPEED = 0.11;                                    // the card's loop, about nine seconds

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function snap(v) {                                   // ease out with a small overshoot
    v = clamp(v, 0, 1);
    var s = 1.7, u = v - 1;
    return 1 + (s + 1) * u * u * u + s * u * u;
  }
  function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }

  // A polyline through 3D points as fn(t) by arc length, and its length.
  function polyFn(pts) {
    var seg = [], len = 0, i;
    for (i = 0; i + 1 < pts.length; i++) { var s = dist(pts[i], pts[i + 1]); seg.push(s); len += s; }
    return { len: len, fn: function (t) {
      var d = t * len;
      for (var i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) {
          var u = seg[i] ? clamp(d / seg[i], 0, 1) : 0, a = pts[i], b = pts[i + 1];
          return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
        }
        d -= seg[i];
      }
      return pts[pts.length - 1].slice();
    } };
  }

  /* ---------------- the base plate and the guide frame ---------------- */

  function base(B) {
    var x0 = -0.28, x1 = 1.2, z = 0.42;
    B.poly([[x0, TOP, -z], [x1, TOP, -z], [x1, TOP, z], [x0, TOP, z]], INK, true, { dense: 0.8 });
    B.poly([[x0, G, -z], [x1, G, -z], [x1, G, z], [x0, G, z]], FAINT, true, { dense: 0.4 });
    [[x0, -z], [x1, -z], [x1, z], [x0, z]].forEach(function (c) { B.seg([c[0], G, c[1]], [c[0], TOP, c[1]], INK, { min: 2 }); });
    B.fill(0.9, FAINT, function () { return [x0 + B.rand() * (x1 - x0), TOP, (B.rand() * 2 - 1) * z]; });
  }

  function frame(B) {
    B.box(-FX, TOP, -FZ, FX, FY1, FZ, INK);
    // the opening, on the front and back faces, joined through the frame's depth
    var y0 = TOP + IN, y1 = FY1 - IN, z0 = -FZ + IN, z1 = FZ - IN;
    [-FX, FX].forEach(function (x) {
      B.poly([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], x < 0 ? INK : FAINT, true, { dense: x < 0 ? 1 : 0.6 });
    });
    [[y0, z0], [y0, z1], [y1, z1], [y1, z0]].forEach(function (c) { B.seg([-FX, c[0], c[1]], [FX, c[0], c[1]], FAINT, { min: 3 }); });
    // the rim's faces, front and back, and its outer sides
    B.fill(1.1, FAINT, function () {
      for (var tries = 0; tries < 30; tries++) {
        var y = TOP + B.rand() * (FY1 - TOP), z = (B.rand() * 2 - 1) * FZ;
        if (y < y0 || y > y1 || z < z0 || z > z1) return [B.rand() < 0.6 ? -FX : FX, y, z];
      }
      return [-FX, TOP, 0];
    });
    B.fill(0.35, FAINT, function () {
      var u = B.rand(), x = (B.rand() * 2 - 1) * FX;
      if (u < 0.7) return [x, TOP + B.rand() * (FY1 - TOP), B.rand() < 0.5 ? -FZ : FZ];
      return [x, FY1, (B.rand() * 2 - 1) * FZ];
    });
  }

  // The two rose guide rails inside the opening, with a glint running along each.
  function rails(B) {
    var y0 = TOP + IN + 0.03, y1 = FY1 - IN - 0.03;
    RAIL.forEach(function (r, i) {
      B.path(function (t) { return [r[0], y0 + (y1 - y0) * t, r[1]]; }, y1 - y0, ACCENT,
        { dense: 1.5, pulse: function (t) { return (i ? 1 - t : t) * 0.9 + 0.05; } });
      [y0, y1].forEach(function (y) {
        B.circle([r[0], y, r[1]], [1, 0, 0], [0, 0, 1], 0.03, ACCENT, { min: 8 });
      });
    });
  }

  /* ---------------- the strands: tangled input, aligned into lanes ---------------- */

  // Each lane takes two strands. A strand starts ragged on the left, zigzags, and is drawn into
  // its lane just before the frame; from there it runs straight to the card's port.
  function strands(B) {
    var paths = [];
    LANES.forEach(function (ly, li) {
      for (var s = 0; s < 2; s++) {
        var pts = [], x = -1.12 + B.rand() * 0.2;
        while (x < -0.42) {
          var env = ease((-0.32 - x) / 0.42);
          pts.push([x, ly + (B.rand() * 2 - 1) * 0.3 * env, (B.rand() * 2 - 1) * 0.12 * env]);
          x += 0.2 + B.rand() * 0.1;
        }
        pts.push([-0.3, ly, 0]);
        var loose = polyFn(pts);
        B.path(loose.fn, loose.len, INK, { dots: true, dense: 0.62, min: 26 });
        paths.push(polyFn(pts.concat([[-FX, ly, 0], [FX, ly, 0], [CX0 - 0.04, ly, 0]])));
      }
      // the aligned lane: through the guide and on to the card
      B.seg([-0.3, ly, 0], [CX0 - 0.04, ly, 0], INK, { dots: true, dense: 0.75, min: 14 });
    });
    // bright dots running down every strand, through the guide, into the port
    paths.forEach(function (p, i) {
      var n = Math.max(3, Math.round(10 * B.d));
      B.flow(n, HIGH, 0.12, function (t) { return p.fn(t); }, function (k, n) { return k / n + i * 0.37; });
    });
  }

  /* ---------------- the prompt card ---------------- */

  function card(B) {
    var pts = [[CX0, CY0], [CX1, CY0], [CX1, CY1], [CX0, CY1]];
    B.poly(pts.map(function (p) { return [p[0], p[1], CT]; }), INK, true);
    B.poly(pts.map(function (p) { return [p[0], p[1], -CT]; }), FAINT, true, { dense: 0.5 });
    pts.forEach(function (p) { B.seg([p[0], p[1], -CT], [p[0], p[1], CT], INK, { min: 1 }); });
    // the posts it stands on
    [CX0 + 0.1, CX1 - 0.1].forEach(function (x) {
      B.seg([x, TOP, 0], [x, CY0, 0], INK, { dense: 0.9 });
      B.poly([[x - 0.05, TOP, -0.06], [x + 0.05, TOP, -0.06], [x + 0.05, TOP, 0.06], [x - 0.05, TOP, 0.06]], INK, true, { min: 2 });
    });
    // the ports on its left edge, one per lane, and a faint rule under each row
    LANES.forEach(function (ly) {
      B.circle([CX0, ly, CT + 0.004], [1, 0, 0], [0, 1, 0], 0.028, ACCENT, { min: 9 });
      B.seg([CX0 + 0.08, ly - 0.045, CT], [CX1 - 0.06, ly - 0.045, CT], FAINT, { dots: true, dense: 0.55 });
    });
    // its face, front and back
    B.fill(0.8, FAINT, function () {
      return [CX0 + B.rand() * (CX1 - CX0), CY0 + B.rand() * (CY1 - CY0), B.rand() < 0.65 ? CT : -CT];
    });
  }

  // The rows: tidy words snap out of each port, hold, and snap back in. A rigid loop.
  function rows(B) {
    var slots = [], step = 0.026, gap = 0.035;
    WORDS.forEach(function (row, r) {
      var total = gap * (row.length - 1), x;
      row.forEach(function (w) { total += w; });
      var k = (CX1 - 0.06 - (CX0 + 0.08)) / total;   // stretch every row to the card's width
      x = CX0 + 0.08;
      row.forEach(function (w) {
        var len = w * k, n = Math.max(2, Math.round(len / step));
        for (var j = 0; j <= n; j++) slots.push({ r: r, x: x + len * j / n });
        x += len + gap * k;
      });
    });
    var span = CX1 - CX0;
    B.flow(slots.length, HIGH, SPEED, function (t, k) {
      var s = slots[k], y = LANES[s.r], f = (s.x - CX0) / span;
      var go = 0.04 + s.r * 0.09 + f * 0.08, back = 0.84 - (1 - f) * 0.06;
      var u = snap((t - go) / 0.09) * (1 - ease((t - back) / 0.07));
      return [CX0 + (s.x - CX0) * u, y, CT + 0.006];
    }, function () { return 0; });
  }

  function buildLintera(B) {
    frame(B);
    rails(B);
    card(B);
    rows(B);
    strands(B);
    base(B);
  }

  F.register({ slug: "xp-lintera", build: buildLintera, seed: 263, bake: { yaw: 0.48, scale: 0.95 }, push: 0, rigid: true,
    view: { rest: 18, min: 6, max: 34 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card of Macy (assets/js/xp-landscape.js), registered with
   Figure.register like the other files in this folder.

     xp-macy   The local context drawer. A card catalogue cabinet, three drawers wide and two
               high, with a small terminal standing on its top. On a calm loop a request leaves
               the terminal and runs down to one drawer, the drawer slides out just far enough to
               show its cards, one selected card lifts, and only that card sends its record back
               up to the terminal as three small packets, which settle on the screen as a line of
               text. Then the card sinks and the drawer closes again. The cabinet is an occluder,
               so it reads as a solid block and the closed drawer's insides stay hidden.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour (the selected card and
   its packets), HIGH the bright parts (the prompt), FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  // The cabinet.
  var X0 = -0.95, X1 = 0.95, Y0 = -0.9, Y1 = 0.05, ZB = -0.6, ZF = 0.4;
  var COLS = 3, ROWS = 2, MARGIN = 0.05, GAP = 0.04;
  var CW = (X1 - X0 - 2 * MARGIN - (COLS - 1) * GAP) / COLS;
  var RH = (Y1 - Y0 - 2 * MARGIN - (ROWS - 1) * GAP) / ROWS;
  var SEL = { col: 0, row: 0 };                        // the drawer that opens: bottom left

  // The drawer that opens, in its closed place.
  var SX0 = X0 + MARGIN + SEL.col * (CW + GAP), SX1 = SX0 + CW;
  var SY0 = Y0 + MARGIN + SEL.row * (RH + GAP), SY1 = SY0 + RH;
  var SXM = (SX0 + SX1) / 2;
  var DZF = ZF + 0.012, DEPTH = 0.85, DZB = DZF - DEPTH;
  var WXL = SX0 + 0.025, WXR = SX1 - 0.025, WBOT = SY0 + 0.02, WTOP = SY1 - 0.07;
  var OPEN = 0.55, LIFT = 0.3;                        // how far it slides out, how far the card rises

  // The cards inside it, front to back; one is selected.
  var NCARD = 8, PICK = 2;
  var KX0 = WXL + 0.035, KX1 = WXR - 0.035, KY0 = WBOT + 0.02, KY1 = WTOP + 0.05;
  function cardZ(k) { return DZF - 0.1 - 0.085 * k; }

  // The terminal on top: a deck, and a screen leaning back from its rear edge.
  var TX0 = 0.08, TX1 = 0.78, TXM = (TX0 + TX1) / 2, TZ0 = -0.52, TZ1 = -0.08, TH = 0.045;
  var SH = 0.5, ST = 0.03, TILT = 14 * Math.PI / 180, BEZ = 0.045;
  var UP = [0, Math.cos(TILT), -Math.sin(TILT)], NRM = [0, Math.sin(TILT), Math.cos(TILT)];
  function scr(u, v, w) {                              // u across, v up the screen, w out of it
    return [TXM + u, Y1 + TH + UP[1] * v + NRM[1] * w, TZ0 + 0.03 + UP[2] * v + NRM[2] * w];
  }
  var SW = (TX1 - TX0) / 2;                            // half the screen's width

  var SPEED = 0.1;                                     // one loop in about ten seconds

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function span(u, a, b) { return clamp((u - a) / (b - a), 0, 1); }

  // The loop: request down (0 to 0.14), drawer out (to 0.30), card up (to 0.40), packets up
  // (0.44 to 0.64), they settle on the screen (to 0.70), card down (0.66 to 0.76), drawer in
  // (0.76 to 0.92), then a rest with the drawer closed.
  function slide(u) { return OPEN * (ease(span(u, 0.14, 0.30)) - ease(span(u, 0.76, 0.92))); }
  function rise(u) { return LIFT * (ease(span(u, 0.30, 0.40)) - ease(span(u, 0.66, 0.76))); }

  // Where the record sits on the selected card's face, near its top.
  function onCard(off, lift) { return [SXM, KY1 + lift - 0.07, cardZ(PICK) + 0.012 + off]; }
  function onFront(off) { return [SXM, SY1 - 0.01, DZF + 0.01 + off]; }

  // The route from the lifted card to the screen.
  var HOME = onCard(OPEN, LIFT), DEST = scr(0, SH * 0.5, 0.03);
  var route = spline([HOME, [SXM + 0.08, HOME[1] + 0.4, HOME[2] - 0.12], [-0.12, 0.66, 0.2],
    [TXM - 0.1, DEST[1] + 0.14, DEST[2] + 0.26], DEST]);

  // Points sampled along shapes, kept as lists so a moving group can be laid out from them.
  // Lines also keep their segments (pairs of indices into pts), so the group draws them.
  function sampler(B) {
    var out = [], segs = [];
    function line(a, b, dense) {
      var n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 22 * B.d * (dense || 1)));
      for (var i = 0; i <= n; i++) {
        var t = i / n;
        if (i) segs.push(out.length - 1, out.length);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    }
    function rect(x0, y0, x1, y1, z, dense) {
      line([x0, y0, z], [x1, y0, z], dense); line([x1, y0, z], [x1, y1, z], dense);
      line([x1, y1, z], [x0, y1, z], dense); line([x0, y1, z], [x0, y0, z], dense);
    }
    return { pts: out, segs: segs, line: line, rect: rect };
  }

  // A rigid group: the listed points, all moved by move(t) on the same clock, joined by their
  // segments. The group keeps its shape, so its lines move with it and never stretch.
  function group(B, list, role, move) {
    var pts = list.pts, start = B.role.length;
    if (!pts.length) return;
    B.flow(pts.length, role, SPEED, function (t, k) {
      var p = pts[k], m = move(t);
      return [p[0] + m[0], p[1] + m[1], p[2] + m[2]];
    }, function () { return 0; });
    for (var i = 0; i < list.segs.length; i += 2) B.lines.push(start + list.segs[i], start + list.segs[i + 1], role);
  }

  // A drawer front's pull (a bar on two posts) and its label holder above it, on the plane z.
  function pull(B, cx, y0, y1, z, role, list, faintList) {
    var hy = y0 + (y1 - y0) * 0.32, ly = y0 + (y1 - y0) * 0.66, hw = 0.08, lw = 0.1, lh = 0.035, out = 0.035;
    var bar = [[cx - hw, hy, z], [cx - hw, hy, z + out], [cx + hw, hy, z + out], [cx + hw, hy, z]];
    var label = [[cx - lw, ly - lh, z], [cx + lw, ly - lh, z], [cx + lw, ly + lh, z], [cx - lw, ly + lh, z]];
    if (list) {
      for (var i = 0; i < 3; i++) list.line(bar[i], bar[i + 1], 1.3);
      faintList.rect(cx - lw, ly - lh, cx + lw, ly + lh, z + 0.004, 0.8);
    } else {
      B.poly(bar, role, false, { dense: 1.3 });
      B.poly(label, FAINT, true, { dense: 0.8 });
    }
  }

  function buildMacy(B) {
    var c, r, k;

    // ---- the cabinet: a solid box with its drawer fronts ----
    B.box(X0, Y0, ZB, X1, Y1, ZF, INK, { dense: 1.15 });
    for (c = 0; c < COLS; c++) for (r = 0; r < ROWS; r++) {
      var x0 = X0 + MARGIN + c * (CW + GAP), y0 = Y0 + MARGIN + r * (RH + GAP);
      B.poly([[x0, y0, ZF], [x0 + CW, y0, ZF], [x0 + CW, y0 + RH, ZF], [x0, y0 + RH, ZF]], INK, true);
      if (c !== SEL.col || r !== SEL.row) pull(B, x0 + CW / 2, y0, y0 + RH, ZF, INK);
    }

    // ---- the terminal ----
    B.box(TX0, Y1, TZ0, TX1, Y1 + TH, TZ1, INK);
    B.poly([[TX0 + 0.07, Y1 + TH, TZ0 + 0.12], [TX1 - 0.07, Y1 + TH, TZ0 + 0.12],
      [TX1 - 0.07, Y1 + TH, TZ1 - 0.06], [TX0 + 0.07, Y1 + TH, TZ1 - 0.06]], FAINT, true, { dense: 0.7 });
    function panel(w, role, dense) {
      B.poly([scr(-SW, 0, w), scr(SW, 0, w), scr(SW, SH, w), scr(-SW, SH, w)], role, true, { dense: dense });
    }
    panel(ST / 2, INK, 1.1);
    panel(-ST / 2, FAINT, 0.6);
    [[-SW, SH], [SW, SH], [-SW, 0], [SW, 0]].forEach(function (q) {
      B.seg(scr(q[0], q[1], -ST / 2), scr(q[0], q[1], ST / 2), INK, { min: 2 });
    });
    B.poly([scr(-SW + BEZ, BEZ, ST / 2 + 0.002), scr(SW - BEZ, BEZ, ST / 2 + 0.002),
      scr(SW - BEZ, SH - BEZ, ST / 2 + 0.002), scr(-SW + BEZ, SH - BEZ, ST / 2 + 0.002)], FAINT, true, { dense: 0.9 });
    // the prompt, top left of the display: a chevron and a cursor
    var px = -SW + BEZ + 0.06, py = SH - BEZ - 0.08, w0 = ST / 2 + 0.004;
    B.poly([scr(px, py + 0.035, w0), scr(px + 0.04, py, w0), scr(px, py - 0.035, w0)], HIGH, false, { dense: 1.6 });
    B.seg(scr(px + 0.07, py - 0.035, w0), scr(px + 0.13, py - 0.035, w0), HIGH, { dense: 1.6,
      pulse: function () { return 0.5; } });
    // two earlier lines of output, faint
    B.seg(scr(px, py - 0.1, w0), scr(px + 0.34, py - 0.1, w0), FAINT, { dots: true, dense: 0.9 });
    B.seg(scr(px, py - 0.16, w0), scr(px + 0.22, py - 0.16, w0), FAINT, { dots: true, dense: 0.9 });

    // ---- the drawer that opens: one rigid group per role ----
    function slid(t) { return [0, 0, slide(t)]; }
    var ink = sampler(B), faint = sampler(B);
    ink.rect(SX0 + 0.006, SY0 + 0.006, SX1 - 0.006, SY1 - 0.006, DZF, 1.2);
    pull(B, SXM, SY0, SY1, DZF, INK, ink, faint);
    ink.line([WXL, WTOP, DZF - 0.03], [WXL, WTOP, DZB], 1.1);
    ink.line([WXR, WTOP, DZF - 0.03], [WXR, WTOP, DZB], 1.1);
    ink.line([WXL, WTOP, DZF - 0.03], [WXR, WTOP, DZF - 0.03], 1);
    faint.line([WXL, WTOP, DZB], [WXR, WTOP, DZB], 0.8);
    faint.line([WXL, WBOT, DZF], [WXL, WBOT, DZB], 0.7);
    faint.line([WXR, WBOT, DZF], [WXR, WBOT, DZB], 0.7);
    faint.line([WXL, WTOP, DZF - 0.03], [WXL, WBOT, DZF - 0.03], 0.6);
    faint.line([WXR, WTOP, DZF - 0.03], [WXR, WBOT, DZF - 0.03], 0.6);
    for (k = 0; k < NCARD; k++) {
      if (k === PICK) continue;
      var z = cardZ(k);
      faint.line([KX0, KY1, z], [KX1, KY1, z], 1.1);
      faint.line([KX0, KY1, z], [KX0, KY1 - 0.08, z], 0.8);
      faint.line([KX1, KY1, z], [KX1, KY1 - 0.08, z], 0.8);
    }
    // the drawer front's surface, stippled
    var nf = Math.round(70 * B.d);
    for (k = 0; k < nf; k++) faint.pts.push([SX0 + 0.02 + B.rand() * (CW - 0.04), SY0 + 0.02 + B.rand() * (RH - 0.04), DZF + 0.003]);
    group(B, ink, INK, slid);
    group(B, faint, FAINT, slid);

    // ---- the selected card: rides the drawer, then rises ----
    var zc = cardZ(PICK), sel = sampler(B);
    sel.rect(KX0, KY0, KX1, KY1, zc, 1.7);
    sel.line([KX0 + 0.04, KY1 - 0.15, zc + 0.004], [KX1 - 0.12, KY1 - 0.15, zc + 0.004], 0.8);
    var nc = Math.round(24 * B.d);
    for (k = 0; k < nc; k++) sel.pts.push([KX0 + 0.02 + B.rand() * (KX1 - KX0 - 0.04), KY0 + 0.02 + B.rand() * (KY1 - KY0 - 0.04), zc]);
    group(B, sel, ACCENT, function (t) { return [0, rise(t), slide(t)]; });

    // ---- the record: request down, packets up, a line on the screen ----
    var np = Math.max(15, Math.round(48 * B.d) - Math.round(48 * B.d) % 3);
    var pw = 0.1, ph = 0.066;
    function box(k, n) {                               // point k's place on a small packet outline
      var s = (k / n) * 4, e = s | 0, f = s - e;
      if (e === 0) return [-pw + 2 * pw * f, -ph];
      if (e === 1) return [pw, -ph + 2 * ph * f];
      if (e === 2) return [pw - 2 * pw * f, ph];
      return [-pw, ph - 2 * ph * f];
    }
    function lineOf(k, n) { return k < Math.round(n * 0.62) ? 0 : 1; }
    function rowOnScreen(k, n) {                       // the record shown on the screen: two lines
      var half = Math.round(n * 0.62), line = lineOf(k, n);
      var i = line ? (k - half) / Math.max(1, n - half - 1) : k / Math.max(1, half - 1);
      var len = line ? 0.22 : 0.36;
      return scr(-SW + BEZ + 0.06 + i * len, SH * 0.5 - 0.05 - line * 0.07, ST / 2 + 0.006);
    }
    function along(s, toFront) {                       // the route, its low end on the card or the drawer front
      var p = route(s);
      if (!toFront) return p;
      var e = onFront(0), d = (1 - s) * (1 - s);
      return [p[0] + (e[0] - HOME[0]) * d, p[1] + (e[1] - HOME[1]) * d, p[2] + (e[2] - HOME[2]) * d];
    }
    function mix(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    var rec = B.role.length;
    B.flow(np, ACCENT, SPEED, function (t, k, n) {
      var q, b, j, s;
      if (t < 0.14) {                                  // the request runs down as a dotted trail
        var u = ease(t / 0.14);
        s = clamp(1 - (u * 1.5 - (k / n) * 0.5), 0, 1);
        q = along(s, true);
        return t < 0.03 ? mix(rowOnScreen(k, n), q, ease(t / 0.03)) : q;
      }
      b = box(k, n);
      if (t < 0.44) {                                  // gathers on the card as the drawer opens
        var off = slide(t), on = onCard(off, rise(t));
        q = [on[0] + b[0], on[1] + b[1], on[2]];
        if (t < 0.3) return mix(onFront(off), q, ease(span(t, 0.14, 0.28)));
        return q;
      }
      j = k % 3;                                       // three packets, one after another
      s = clamp((span(t, 0.44, 0.64) * 1.36 - j * 0.18), 0, 1);
      s = ease(s);
      q = along(s, false);
      q = [q[0] + b[0] * 0.8, q[1] + b[1] * 0.8, q[2]];
      return mix(q, rowOnScreen(k, n), ease(span(t, 0.64, 0.72)));
    }, function () { return 0; });
    // Point k is joined to k + 3, the next point of the same packet: each packet is drawn as a
    // small card, the trail as a line, and the record as two lines of text on the screen.
    for (k = 0; k + 3 < np; k++) if (lineOf(k, np) === lineOf(k + 3, np)) B.lines.push(rec + k, rec + k + 3, ACCENT);

    // ---- fill: stipple on the cabinet's faces, the opening left clear ----
    var W = X1 - X0, H = Y1 - Y0, D = ZF - ZB;
    var faces = [W * H, W * D, H * D, H * D, W * H * 0.5];
    var tot = faces.reduce(function (a, b) { return a + b; }, 0);
    B.fill(tot, FAINT, function () {
      for (var tries = 0; tries < 20; tries++) {
        var f = B.rand() * tot, i = 0;
        while (i < faces.length - 1 && f > faces[i]) { f -= faces[i]; i++; }
        var u = B.rand(), v = B.rand();
        if (i === 0) {
          var x = X0 + u * W, y = Y0 + v * H;
          if (x > SX0 - 0.01 && x < SX1 + 0.01 && y > SY0 - 0.01 && y < SY1 + 0.01) continue;
          return [x, y, ZF];
        }
        if (i === 1) return [X0 + u * W, Y1, ZB + v * D];
        if (i === 2) return [X1, Y0 + u * H, ZB + v * D];
        if (i === 3) return [X0, Y0 + u * H, ZB + v * D];
        return [X0 + u * W, Y0 + v * H, ZB];
      }
      return [X1, Y0 + B.rand() * H, ZB + B.rand() * D];
    });
    B.fill(0.35, FAINT, function () {                  // the screen's glass, lightly
      return scr((B.rand() * 2 - 1) * (SW - BEZ), BEZ + B.rand() * (SH - 2 * BEZ), ST / 2);
    });
    B.fill(0.12, FAINT, function () {                  // the deck
      return [TX0 + B.rand() * (TX1 - TX0), Y1 + TH, TZ0 + B.rand() * (TZ1 - TZ0)];
    });
  }

  F.register({ slug: "xp-macy", build: buildMacy, seed: 263, bake: { yaw: -0.5, scale: 0.92 }, push: 0, rigid: true,
    occluders: [{ x0: X0, y0: Y0, z0: ZB, x1: X1, y1: Y1, z1: ZF }],
    view: { rest: 22, min: 8, max: 40 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card of the Marshall AI Association (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder.

     xp-maia   The scam-audio shield: a curved heater shield with a slot through its middle, and an
               audio waveform threading through the slot. Noisy audio comes in from the left; a
               suspicious spike rides in on it, a scan ring closes round the spike and holds it,
               the spike is flattened out, and only a calm, clean signal leaves on the right.

   Roles follow figure.js: INK the shield's outline, ACCENT the entry's colour (the waveform),
   HIGH the ring's bright sight marks, FAINT the shield's grid and fill, X1
   the red of the flagged spike and its scan ring. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT, X1 = R.X1;

  var W = 0.6, TOP = 0.76, PEAK = 1.0, SHOULDER = 0.2, TIP = -0.88;   // the shield's outline
  var SLOT = { x: 0.46, h: 0.055 };                                     // the slot, half sizes
  var RING = { x: -0.76, open: 0.34, shut: 0.29 };                      // the scan ring
  var FREQ = 3.4, CYCLES = 3;                       // the wave: cycles per unit, cycles per loop
  var SPIKE = { h: 0.25, half: 0.22, start: -1.0 };
  var SPEED = 0.1;                                  // one loop in ten seconds

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function frac(v) { return v - Math.floor(v); }

  // The front face bulges toward the viewer; the back follows it, a constant thickness behind.
  function zFront(x) { var u = x / W; return 0.07 + 0.1 * (1 - u * u); }
  function zBack(x) { return zFront(x) - 0.15; }
  // The waveform's depth: through the middle of the slot inside the shield, flat outside it.
  function zWave(x) { return Math.abs(x) < W ? zFront(x) - 0.075 : -0.005; }

  function inPoly(P, x, y) {
    var c = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      var a = P[i], b = P[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  // The outline as a closed list of 2D points, clockwise from the peak.
  function outline() {
    var P = [], i, n = 24, u;
    function bez(a, c, b, t) { var s = 1 - t; return [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]; }
    for (i = 0; i < n; i++) { u = i / n; P.push([u * W, PEAK - (PEAK - TOP) * Math.pow(u, 1.4)]); }
    for (i = 0; i < n; i++) { u = i / n; P.push([W, TOP + (SHOULDER - TOP) * u]); }
    for (i = 0; i < n * 2; i++) P.push(bez([W, SHOULDER], [W, -0.5], [0, TIP], i / (n * 2)));
    for (i = 0; i < n * 2; i++) P.push(bez([0, TIP], [-W, -0.5], [-W, SHOULDER], i / (n * 2)));
    for (i = 0; i < n; i++) { u = i / n; P.push([-W, SHOULDER + (TOP - SHOULDER) * u]); }
    for (i = 0; i < n; i++) { u = 1 - i / n; P.push([-u * W, PEAK - (PEAK - TOP) * Math.pow(u, 1.4)]); }
    return P;
  }

  // A closed 2D polyline as fn(t) by arc length, lifted onto a face by zf.
  function along(P, zf) {
    var pts = P.concat([P[0]]), seg = [], len = 0, i;
    for (i = 0; i + 1 < pts.length; i++) { var s = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(s); len += s; }
    return { len: len, fn: function (t) {
      var d = t * len;
      for (var i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) {
          var u = seg[i] ? Math.min(1, d / seg[i]) : 0;
          var x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
          return [x, y, zf(x)];
        }
        d -= seg[i];
      }
    } };
  }

  /* ---------------- the shield ---------------- */

  function shield(B, P) {
    var front = along(P, zFront), back = along(P, zBack);
    B.path(front.fn, front.len, INK, { closed: true, dense: 1.3, pulse: function (t) { return 0.05 + t * 0.9; } });
    B.path(back.fn, back.len, FAINT, { closed: true, dense: 0.8 });
    // the edges that join front and back at the corners
    [[0, PEAK], [W, TOP], [-W, TOP], [0, TIP], [W, SHOULDER], [-W, SHOULDER]].forEach(function (c, i) {
      B.seg([c[0], c[1], zFront(c[0])], [c[0], c[1], zBack(c[0])], i < 4 ? INK : FAINT, { dense: 1.4, min: 3 });
    });

    // the slot the waveform runs through, with its depth
    var sx = SLOT.x, sh = SLOT.h;
    [sh, -sh].forEach(function (y) {
      B.path(function (t) { var x = -sx + 2 * sx * t; return [x, y, zFront(x)]; }, 2 * sx, INK, { dense: 0.9 });
      B.path(function (t) { var x = -sx + 2 * sx * t; return [x, y, zBack(x)]; }, 2 * sx, FAINT, { dense: 0.6 });
    });
    [-sx, sx].forEach(function (x) {
      B.seg([x, -sh, zFront(x)], [x, sh, zFront(x)], INK, { min: 3 });
      B.seg([x, sh, zFront(x)], [x, sh, zBack(x)], FAINT, { min: 3 });
    });

    // a light grid on the front face, broken by the slot
    function span(x) {                              // the face's extent along a vertical at x
      var lo = null, hi = null;
      for (var y = TIP; y <= PEAK; y += 0.005) if (inPoly(P, x, y)) { if (lo === null) lo = y; hi = y; }
      return [lo + 0.02, hi - 0.02];
    }
    [-0.3, 0, 0.3].forEach(function (x) {
      var s = span(x), parts = Math.abs(x) <= sx ? [[s[0], -sh - 0.03], [sh + 0.03, s[1]]] : [s];
      parts.forEach(function (p) { B.seg([x, p[0], zFront(x)], [x, p[1], zFront(x)], FAINT, { dense: 0.55 }); });
    });
    [0.5, -0.35].forEach(function (y) {
      var lo = null, hi = null;
      for (var x = -W; x <= W; x += 0.005) if (inPoly(P, x, y)) { if (lo === null) lo = x; hi = x; }
      B.path(function (t) { var x = lo + 0.02 + (hi - lo - 0.04) * t; return [x, y, zFront(x)]; }, hi - lo, FAINT, { dense: 0.55 });
    });

    // the surfaces: a stipple on the front, thinner on the back and round the rim
    function onFace() {
      for (var tries = 0; tries < 60; tries++) {
        var x = (B.rand() * 2 - 1) * W, y = TIP + B.rand() * (PEAK - TIP);
        if (Math.abs(y) < sh + 0.015 && Math.abs(x) < sx + 0.015) continue;
        if (inPoly(P, x, y)) return [x, y];
      }
      return [0, 0.5];
    }
    B.fill(2.4, FAINT, function () { var q = onFace(); return [q[0], q[1], zFront(q[0])]; });
    B.fill(0.7, FAINT, function () { var q = onFace(); return [q[0], q[1], zBack(q[0])]; });
    B.fill(0.8, FAINT, function () {
      var q = front.fn(B.rand()), v = B.rand();
      return [q[0], q[1], zBack(q[0]) + (zFront(q[0]) - zBack(q[0])) * v];
    });
  }

  /* ---------------- the signal ---------------- */

  // Where the suspicious spike is on the loop: its centre, its height and its width (0..1).
  // It rides in on the wave, is caught in the ring and held, is flattened out, and the empty
  // mark slips back to where the next one comes in.
  function spike(t) {
    var stop = RING.x, a, x, w;
    if (t < 0.3) { x = SPIKE.start + (stop - SPIKE.start) * (t / 0.3); a = ease(t / 0.1); w = a; }
    else if (t < 0.62) { x = stop; a = 1 + 0.12 * Math.sin((t - 0.3) / 0.32 * TAU * 4) * Math.sin((t - 0.3) / 0.32 * Math.PI); w = 1; }
    else if (t < 0.76) { x = stop; a = 1 - ease((t - 0.62) / 0.14); w = a; }
    else { x = stop + (SPIKE.start - stop) * ease((t - 0.76) / 0.24); a = 0; w = 0; }
    return { x: x, a: a, w: w };
  }
  // How shut the ring is: closing as the spike arrives, open again once it is gone.
  function shut(t) { return ease((t - 0.26) / 0.08) * (1 - ease((t - 0.66) / 0.1)); }
  // The ring's turn: it sweeps while it scans and stands still while it holds.
  function sweep(t) { var u = frac(t - 0.72); return u < 0.6 ? ease(u / 0.6) * Math.PI : Math.PI; }

  // The clean wave's height at x: noisy bursts coming in, a trickle in the slot, calm going out.
  function wave(x, t) {
    var into = ease((x + 0.7) / 0.2), out = ease((x - 0.5) / 0.18);
    var amp = 0.14 - 0.11 * into + 0.012 * out;
    var burst = 1 - (1 - into) * (0.4 - 0.4 * Math.sin(TAU * (FREQ / CYCLES * x - t)));
    var s = spike(t), notch = 1 - Math.min(1, s.a) * Math.exp(-Math.pow((x - s.x) / 0.16, 2));
    return Math.sin(TAU * (FREQ * x - CYCLES * t)) * amp * burst * notch;
  }

  function signal(B) {
    var n = Math.max(70, Math.round(210 * B.d)), x0 = -1.1, x1 = 1.1;
    B.flow(n, ACCENT, SPEED, function (t, k, n) {
      var x = x0 + (x1 - x0) * k / (n - 1);
      return [x, wave(x, t), zWave(x)];
    }, function () { return 0; });

    // the spike's dots, spaced evenly along its full shape so the tall strokes stay solid
    function shape(u) { var dx = u * SPIKE.half; return Math.exp(-Math.pow(dx / 0.085, 2)) * Math.cos(TAU * dx / 0.15); }
    var m = Math.max(32, Math.round(60 * B.d)), table = [0], last = [-SPIKE.half, SPIKE.h * shape(-1)], i, k;
    for (i = 1; i <= 400; i++) {
      var u = -1 + 2 * i / 400, q = [u * SPIKE.half, SPIKE.h * shape(u)];
      table.push(table[i - 1] + Math.hypot(q[0] - last[0], q[1] - last[1]));
      last = q;
    }
    var at = [];
    for (i = 0, k = 0; i < m; i++) {
      var goal = table[400] * i / (m - 1);
      while (k < 399 && table[k + 1] < goal) k++;
      at.push(-1 + 2 * k / 400);
    }
    B.flow(m, X1, SPEED, function (t, j) {
      var s = spike(t), u = at[j];
      return [s.x + u * SPIKE.half * s.w, SPIKE.h * s.a * shape(u), 0.004];
    }, function () { return 0; });

    // the scan ring: a dotted circle and four sight marks on its diagonals pointing in, sweeping,
    // then closing on the spike
    var r = Math.max(26, Math.round(46 * B.d));
    B.flow(r, X1, SPEED, function (t, j, n) {
      var rad = RING.open - (RING.open - RING.shut) * shut(t), a = j / n * TAU + sweep(t);
      return [RING.x + Math.cos(a) * rad, Math.sin(a) * rad, 0];
    }, function () { return 0; });
    B.flow(12, HIGH, SPEED, function (t, j) {
      var c = shut(t), rad = RING.open - (RING.open - RING.shut) * c;
      var a = (j % 4 + 0.5) * TAU / 4 + sweep(t), d = rad - 0.035 - Math.floor(j / 4) * 0.03 * (0.6 + 0.4 * c);
      return [RING.x + Math.cos(a) * d, Math.sin(a) * d, 0];
    }, function () { return 0; });
  }

  function buildMaia(B) {
    var P = outline();
    signal(B);
    shield(B, P);
  }

  F.register({ slug: "xp-maia", build: buildMaia, seed: 241, bake: { yaw: -0.5, scale: 0.94 },
    view: { rest: 14, min: 4, max: 32 }, push: 0,
    palette: [C.paper, C.accent, C.paper, C.faint, C.paris] });
})();

/* Figure form for the Experience card of Notchy (assets/js/xp-landscape.js), registered with
   Figure.register like the other files in this folder.

     xp-notchy  A Mac laptop, open, with one alert unfolding from the display notch. The lid
                stands on the hinge, tipped back a little, with its glass, bezel and the notch at
                the top of the screen; the deck below has a keyboard and a trackpad. On a calm
                loop the notch grows down and out into a single rounded alert card (an app icon
                and two lines of text), waits, then shrinks back into the notch.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour (the notch and the alert
   card), HIGH the bright moving parts (the alert's content), FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  var G = -0.9;                                        // the ground
  var W = 2.1, DEPTH = 1.4, THICK = 0.06;              // the base
  var TOP = G + THICK;                                 // the deck
  var ZB = -DEPTH / 2, ZF = DEPTH / 2;                 // back (hinge) and front edges
  var LH = 1.36, LT = 0.03, TILT = 14 * Math.PI / 180; // the lid: height, thickness, lean back
  var BEZ = 0.06;                                      // the bezel round the screen
  var SCR_TOP = LH - BEZ;                              // the screen's top edge, up the lid
  var NOTCH = { w: 0.3, h: 0.075, r: 0.03 };           // the notch, hanging from the screen's top
  var CARD = { w: 1.24, h: 0.52, r: 0.13 };             // the alert at full size
  var SPEED = 0.13;                                    // one loop in about eight seconds

  var UP = [0, Math.cos(TILT), -Math.sin(TILT)];       // up the lid
  var NRM = [0, Math.sin(TILT), Math.cos(TILT)];       // out of the screen

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }

  // A point on the lid: u across, v up from the hinge, w out of the screen.
  function lid(u, v, w) {
    return [u, TOP + UP[1] * v + NRM[1] * w, ZB + UP[2] * v + NRM[2] * w];
  }

  // Rounded rectangle outline, centre (cx, cy), as fn(t) giving [x, y], and its length.
  function rrect(cx, cy, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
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
      return [cx + x, cy + y];
    }
    return { fn: fn, len: len };
  }
  function inRrect(x, y, w, h, r) {
    var dx = Math.abs(x) - (w / 2 - r), dy = Math.abs(y) - (h / 2 - r);
    if (dx <= 0 || dy <= 0) return Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2;
    return dx * dx + dy * dy <= r * r;
  }

  /* ---------------- the loop: the notch opens into the alert, waits, closes ---------------- */

  // How open the alert is: 0 is the notch, 1 the full card. Wide first, then down.
  function openW(t) { return ease((t - 0.1) / 0.14) * (1 - ease((t - 0.8) / 0.12)); }
  function openH(t) { return ease((t - 0.15) / 0.14) * (1 - ease((t - 0.74) / 0.12)); }
  // The card at time t, in lid coordinates: hangs from the screen's top edge.
  function card(t) {
    var a = openW(t), b = openH(t);
    var w = NOTCH.w + (CARD.w - NOTCH.w) * a, h = NOTCH.h + (CARD.h - NOTCH.h) * b;
    return { w: w, h: h, r: NOTCH.r + (CARD.r - NOTCH.r) * Math.min(a, b), cy: SCR_TOP - h / 2, show: ease((Math.min(a, b) - 0.55) / 0.4) };
  }

  /* ---------------- the base ---------------- */

  function base(B) {
    var deck = rrect(0, 0, W, DEPTH, 0.08), foot = rrect(0, 0, W - 0.04, DEPTH - 0.04, 0.08);
    B.path(function (t) { var q = deck.fn(t); return [q[0], TOP, q[1]]; }, deck.len, INK, { closed: true });
    B.path(function (t) { var q = foot.fn(t); return [q[0], G, q[1]]; }, foot.len, FAINT, { closed: true, dense: 0.6 });
    [[-W / 2, ZF], [W / 2, ZF], [-W / 2, ZB], [W / 2, ZB]].forEach(function (c) {
      B.seg([c[0] * 0.98, G, c[1] * 0.97], [c[0], TOP, c[1]], INK, { min: 2 });
    });
    // the thumb scoop on the front edge
    B.seg([-0.16, TOP - 0.012, ZF + 0.001], [0.16, TOP - 0.012, ZF + 0.001], INK, { dense: 1.2 });

    // the keyboard: a well, and one short dash per key
    var kz0 = ZB + 0.12, kz1 = -0.02, kw = 1.72, rows = 6, cols = 14, pitch = kw / cols, rz = (kz1 - kz0) / rows;
    var well = rrect(0, (kz0 + kz1) / 2, kw + 0.06, kz1 - kz0 + 0.06, 0.04);
    B.path(function (t) { var q = well.fn(t); return [q[0], TOP + 0.002, q[1]]; }, well.len, FAINT, { closed: true, dense: 0.8 });
    for (var r = 0; r < rows; r++) {
      var z = kz0 + (r + 0.5) * rz;
      for (var c = 0; c < cols; c++) {
        var x0 = -kw / 2 + c * pitch + 0.02, x1 = x0 + pitch - 0.04;
        if (r === rows - 1 && c >= 4 && c <= 8) {          // the space bar
          if (c === 4) B.seg([x0, TOP + 0.004, z], [-kw / 2 + 9 * pitch - 0.02, TOP + 0.004, z], FAINT, { min: 3 });
          continue;
        }
        B.seg([x0, TOP + 0.004, z], [x1, TOP + 0.004, z], FAINT, { min: 1, dense: 0.6 });
      }
    }
    // the trackpad
    var pad = rrect(0, (ZF + kz1) / 2 + 0.03, 0.78, 0.5, 0.05);
    B.path(function (t) { var q = pad.fn(t); return [q[0], TOP + 0.002, q[1]]; }, pad.len, INK, { closed: true, dense: 0.9 });

    // the deck's surface and the base's sides
    B.fill(1.0, FAINT, function () {
      for (var tries = 0; tries < 30; tries++) {
        var x = (B.rand() - 0.5) * W, z = (B.rand() - 0.5) * DEPTH;
        if (inRrect(x, z, W, DEPTH, 0.08)) return [x, TOP, z];
      }
      return [0, TOP, 0];
    });
    B.fill(0.2, FAINT, function () {
      var q = deck.fn(B.rand());
      return [q[0], G + B.rand() * THICK, q[1]];
    });
  }

  /* ---------------- the lid ---------------- */

  function lidBody(B) {
    var body = rrect(0, LH / 2, W, LH, 0.08);
    var scr = rrect(0, (BEZ + SCR_TOP) / 2 - 0.01, W - 2 * BEZ, SCR_TOP - BEZ - 0.02, 0.04);
    B.path(function (t) { var q = body.fn(t); return lid(q[0], q[1], LT / 2); }, body.len, INK, { closed: true });
    B.path(function (t) { var q = body.fn(t); return lid(q[0], q[1], -LT / 2); }, body.len, FAINT, { closed: true, dense: 0.7 });
    B.path(function (t) { var q = scr.fn(t); return lid(q[0], q[1], LT / 2 + 0.002); }, scr.len, FAINT, { closed: true, dense: 0.9 });
    [0, 0.25, 0.5, 0.75].forEach(function (s) {             // the lid's edge, front to back
      var q = body.fn(s + 0.12);
      B.seg(lid(q[0], q[1], LT / 2), lid(q[0], q[1], -LT / 2), INK, { min: 1 });
    });
    // the hinge
    B.seg(lid(-W / 2 + 0.2, 0.0, -LT), lid(W / 2 - 0.2, 0.0, -LT), INK, { dense: 0.8 });

    // the notch: a dark tab at the top of the screen, a camera dot in it
    var nz = LT / 2 + 0.006, notch = rrect(0, SCR_TOP - NOTCH.h / 2, NOTCH.w, NOTCH.h, NOTCH.r);
    B.path(function (t) { var q = notch.fn(t); return lid(q[0], q[1], nz); }, notch.len, ACCENT, { closed: true, dense: 1.6, min: 16 });
    B.seg(lid(-NOTCH.w / 2 + 0.04, SCR_TOP - NOTCH.h / 2, nz), lid(NOTCH.w / 2 - 0.04, SCR_TOP - NOTCH.h / 2, nz), INK, { min: 4 });

    // the glass, a calm lattice, and the back of the lid
    var gw = W - 2 * BEZ - 0.04, gh = SCR_TOP - BEZ - 0.06;
    B.fill(1.3, FAINT, function (i, n) {
      var cols = Math.max(1, Math.ceil(Math.sqrt(n * gw / gh))), rows = Math.max(1, Math.ceil(n / cols));
      var x = ((i % cols) + 0.5) / cols * gw - gw / 2, y = BEZ + 0.02 + (((i / cols) | 0) + 0.5) / rows * gh;
      return lid(x, y, LT / 2);
    });
    B.fill(0.45, FAINT, function () {
      return lid((B.rand() - 0.5) * W, B.rand() * LH, -LT / 2);
    });
  }

  /* ---------------- the alert ---------------- */

  function alert(B) {
    var z0 = LT / 2 + 0.014, n;
    // the card's outline: rides the notch's outline when closed
    n = Math.max(44, Math.round(100 * B.d));
    B.flow(n, ACCENT, SPEED, function (t, k, n) {
      var c = card(t), q = rrect(0, c.cy, c.w, c.h, c.r).fn(k / n);
      return lid(q[0], q[1], z0);
    }, function () { return 0; });
    // its surface
    n = Math.max(10, Math.round(70 * B.d));
    B.flow(n, FAINT, SPEED, function (t, k, n) {
      var c = card(t), cols = Math.ceil(Math.sqrt(n * 2.6)), rows = Math.ceil(n / cols);
      var x = (((k % cols) + 0.5) / cols - 0.5) * (c.w - 0.08), y = c.cy + (((k / cols | 0) + 0.5) / rows - 0.5) * (c.h - 0.06);
      return lid(x, y, z0 - 0.002);
    }, function () { return 0; });
    // its content: an app icon and two lines, drawn in from the camera dot as it opens
    var parts = [];
    for (var i = 0; i < 16; i++) { var a = i / 16 * TAU; parts.push([-0.42 + Math.cos(a) * 0.1, Math.sin(a) * 0.1]); }
    parts.push([-0.42, 0]);
    for (i = 0; i < 13; i++) parts.push([-0.24 + i * 0.053, 0.062]);
    for (i = 0; i < 8; i++) parts.push([-0.24 + i * 0.053, -0.062]);
    n = parts.length;
    B.flow(n, HIGH, SPEED, function (t, k) {
      var c = card(t), s = c.show, p = parts[k];
      var y = SCR_TOP - NOTCH.h / 2 + (c.cy - (SCR_TOP - NOTCH.h / 2)) * s;
      return lid(p[0] * s, y + p[1] * s, z0 + 0.004);
    }, function () { return 0; });
  }

  function buildNotchy(B) {
    lidBody(B);
    alert(B);
    base(B);
  }

  F.register({ slug: "xp-notchy", build: buildNotchy, seed: 251, bake: { yaw: 0.42, scale: 0.92 }, push: 0, rigid: true,
    view: { rest: 18, min: 6, max: 34 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card: Texty+, a dataset studio for Apple's Create ML that labels
   text and splits it for training.

     xp-texty  A label press. Loose text sheets slide off a feed stack on the left, between a
               pair of rollers and under a screw press; the press comes down and leaves a
               coloured label on each sheet; the sheet runs out through the second pair of
               rollers and is sorted: mint labels go onto the upper tray, red labels slide
               down a chute to the stack on the floor. Two sheets are in the press at a time,
               so the trays fill in turn.

   Roles follow figure.js: INK the structure, ACCENT the mint labels and their stack, X1 the
   red labels and theirs (the card's own bar is tech green over AI red), HIGH the moving
   sheets and the handwheel, FAINT the fills, text lines and back faces. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT, X1 = R.X1;
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  var GY = -0.85;                          // the ground
  var SX = 0.16, SZ = 0.15;                // half a sheet: along the feed (x) and across it (z)
  var YS = -0.25;                          // a sheet's top as it runs through the press
  var LAYER = 0.02, LAYERS = 6;            // the stacks
  var XIN = -0.88, XOUT = 0.88;            // centres of the feed stack and of the two trays
  var YTOP = YS - 0.015, YBOT = GY + LAYERS * LAYER + 0.01;   // tops of the upper and lower stacks
  var FX = 0.5, FZ = 0.28, FY = 0.14;      // press frame: half width, half depth, top
  var HX = 0.14, HZ = 0.19, HH = 0.1;      // press head: half width, half depth, height
  var LIFT = 0.17;                         // how far the head rises above the sheet
  var LX0 = 0.03, LX1 = 0.13;              // the label strip, across the sheet near its far end
  var RR = 0.045;                          // roller radius
  var BX = 0.4;                            // half the bed's length
  var SHEET_SPEED = 0.125, HEAD_SPEED = 0.25, HEAD_PHASE = 0.78;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, v) { return a + (b - a) * v; }
  function frac(v) { return v - Math.floor(v); }

  // The head's height above its lowest point over one stroke, s in 0..1: up, down, a short
  // press, back up.
  function headLift(s) {
    if (s < 0.4) return LIFT;
    if (s < 0.5) return LIFT * (1 - ease((s - 0.4) / 0.1));
    if (s < 0.58) return 0;
    if (s < 0.75) return LIFT * ease((s - 0.58) / 0.17);
    return LIFT;
  }
  function headBottom(s) { return YS + 0.01 + headLift(s); }
  // A sheet's own time u gives the head's stroke: two strokes per sheet cycle.
  function strokeOf(u) { return frac(2 * u + HEAD_PHASE); }
  var CONTACT = 0.36;                      // the sheet time when the head meets it (stroke 0.5)

  // The chute to the floor stack.
  var XEXIT = FX + 0.08;                   // a sheet's centre as it clears the out rollers
  var CHUTE = spline([[XEXIT, YS, 0], [XEXIT + 0.03, YS - 0.12, 0], [XEXIT + 0.05, -0.5, 0], [XEXIT + 0.13, -0.67, 0], [XOUT, YBOT, 0]]);

  // Where a sheet is at its time u: centre, tilt about z, scale (0 while it is folded away).
  function place(u, low) {
    var x, y = YS, a = 0, g = 1;
    if (u < 0.05) { x = XIN; g = ease(u / 0.05); }
    else if (u < 0.3) x = lerp(XIN, 0, ease((u - 0.05) / 0.25));
    else if (u < 0.45) x = 0;
    else if (u < 0.6) x = lerp(0, XEXIT, ease((u - 0.45) / 0.15));
    else if (u < 0.88) {
      var v = ease((u - 0.6) / 0.28);
      if (low) {
        var q = CHUTE(v), q2 = CHUTE(Math.min(1, v + 0.01)), q1 = CHUTE(Math.max(0, v - 0.01));
        x = q[0]; y = q[1];
        a = Math.atan2(q2[1] - q1[1], q2[0] - q1[0]) * Math.min(1, v * 5, (1 - v) * 5);
      } else { x = lerp(XEXIT, XOUT, v); y = lerp(YS, YTOP, v); }
    } else {
      x = XOUT; y = low ? YBOT : YTOP;
      if (u > 0.95) g = 1 - ease((u - 0.95) / 0.05);
    }
    return { x: x, y: y, a: a, g: g };
  }
  function onSheet(P, lx, ly, lz) {
    var ca = Math.cos(P.a), sa = Math.sin(P.a);
    lx *= P.g; lz *= P.g;
    return [P.x + lx * ca - ly * sa, P.y + lx * sa + ly * ca, lz];
  }

  // Point lists in a sheet's own frame [x, lift, z]: its outline, its lines of text, its label.
  function outlinePts(d) {
    var out = [], n = Math.max(12, Math.round(30 * d));
    for (var i = 0; i < n; i++) {
      var s = i / n * 2 * (2 * SX + 2 * SZ), x, z;
      if (s < 2 * SX) { x = -SX + s; z = SZ; }
      else if ((s -= 2 * SX) < 2 * SZ) { x = SX; z = SZ - s; }
      else if ((s -= 2 * SZ) < 2 * SX) { x = SX - s; z = -SZ; }
      else { s -= 2 * SX; x = -SX; z = -SZ + s; }
      out.push([x, 0, z]);
    }
    return out;
  }
  function textPts(d) {
    var out = [], cols = Math.max(4, Math.round(7 * Math.sqrt(d)));
    [-0.08, -0.02, 0.04, 0.1].forEach(function (z, r) {
      var len = r === 3 ? 0.6 : 1;
      for (var c = 0; c < cols; c++) out.push([-0.12 + c / (cols - 1) * 0.13 * len, 0.003, z]);
    });
    return out;
  }
  function labelPts(d) {
    var out = [], rows = Math.max(5, Math.round(9 * Math.sqrt(d)));
    for (var r = 0; r < rows; r++) for (var c = 0; c < 4; c++)
      out.push([LX0 + c / 3 * (LX1 - LX0), 0.006, -SZ + 0.02 + r / (rows - 1) * (2 * SZ - 0.04)]);
    return out;
  }

  // One moving sheet: outline, text and label, each a rigid group on the sheet's clock.
  function movingSheet(B, phase, low, labelRole) {
    var ph = function () { return phase; };
    var outline = outlinePts(B.d), text = textPts(B.d), label = labelPts(B.d);
    B.flow(outline.length, HIGH, SHEET_SPEED, function (u, k) {
      var q = outline[k]; return onSheet(place(u, low), q[0], q[1], q[2]);
    }, ph);
    B.flow(text.length, FAINT, SHEET_SPEED, function (u, k) {
      var q = text[k]; return onSheet(place(u, low), q[0], q[1], q[2]);
    }, ph);
    // The label waits under the press head until the head meets the sheet, then rides on it.
    B.flow(label.length, labelRole, SHEET_SPEED, function (u, k) {
      var q = label[k];
      if (u < CONTACT) {
        var g = ease(u / 0.05);
        return [(LX0 + LX1) / 2 + (q[0] - (LX0 + LX1) / 2) * g, headBottom(strokeOf(u)) - 0.004, q[2] * g];
      }
      return onSheet(place(u, low), q[0], q[1], q[2]);
    }, ph);
  }

  // A resting stack of sheets, its top at y, centred on x, with the top sheet's text and label.
  function stack(B, x, y, labelRole) {
    var y0 = y - (LAYERS - 1) * LAYER;
    B.box(x - SX, y0 - LAYER, -SZ, x + SX, y, SZ, INK, { dense: 0.8 });
    for (var i = 0; i < LAYERS - 1; i++) {
      var yy = y0 + i * LAYER;
      B.poly([[x - SX, yy, SZ], [x + SX, yy, SZ], [x + SX, yy, -SZ]], FAINT, false, { dense: 0.7 });
    }
    textPts(B.d).forEach(function (q) { B.pt(x + q[0], y + q[1], q[2], FAINT); });
    if (labelRole !== null) {
      labelPts(B.d).forEach(function (q) { B.pt(x + q[0], y + q[1], q[2], labelRole); });
      // the labels down the stack's front edge
      for (i = 0; i < LAYERS; i++) B.seg([x + LX0, y0 + (i - 0.5) * LAYER, SZ + 0.003], [x + LX1, y0 + (i - 0.5) * LAYER, SZ + 0.003], labelRole, { min: 3 });
    }
    B.fillBox(x - SX, y0 - LAYER, -SZ, x + SX, y, SZ, FAINT, 0.5);
  }

  // A small table: a top at y over x0..x1, four legs to the ground.
  function table(B, x0, x1, y) {
    var z = SZ + 0.05;
    B.poly([[x0, y, -z], [x1, y, -z], [x1, y, z], [x0, y, z]], INK, true);
    [[x0, -z], [x1, -z], [x1, z], [x0, z]].forEach(function (c) { B.seg([c[0], GY, c[1]], [c[0], y, c[1]], INK, { dense: 0.8 }); });
  }

  // A roller along z at (x, y), its ends ringed, a glint running round as it turns.
  function roller(B, x, y, dir) {
    var L = 0.22;
    [-L, L].forEach(function (z) {
      B.circle([x, y, z], X, Y, RR, INK, { min: 10, pulse: function (t) { return frac(dir > 0 ? t : 1 - t) + 0.01; } });
    });
    [0, 0.5, 1, 1.5].forEach(function (k) {
      var a = k * Math.PI;
      B.seg([x + Math.cos(a) * RR, y + Math.sin(a) * RR, -L], [x + Math.cos(a) * RR, y + Math.sin(a) * RR, L], k % 1 ? FAINT : INK, { dense: 0.6 });
    });
  }

  // A gear on the frame's front face: toothed rim, hub, spokes; dir sets the glint's way round.
  function gear(B, gx, gy, r, teeth, spokes, dir) {
    B.path(function (t) {
      var a = t * TAU, w = Math.cos(a * teeth) > 0 ? 1 : 0.82;
      return [gx + Math.cos(a) * r * w, gy + Math.sin(a) * r * w, FZ];
    }, TAU * r * 1.3, INK, { closed: true, dense: 1.3, min: 2 * teeth,
      pulse: function (t) { return frac(dir > 0 ? t : 1 - t) + 0.01; } });
    B.circle([gx, gy, FZ], X, Y, r * 0.2, INK);
    for (var i = 0; i < spokes; i++) {
      var a = i / spokes * TAU;
      B.seg([gx + Math.cos(a) * r * 0.2, gy + Math.sin(a) * r * 0.2, FZ], [gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78, FZ], FAINT, { dense: 0.8 });
    }
  }

  function buildTexty(B) {
    // ---- the press frame ----
    B.box(-FX, GY, -FZ, FX, FY, FZ, INK);
    B.box(-0.06, FY - 0.03, -FZ, 0.06, FY + 0.03, FZ, INK, { dense: 0.8 });          // crossbar
    [-1, 1].forEach(function (s) {                                                     // head guides
      B.seg([0, YS - 0.05, s * (HZ + 0.04)], [0, FY - 0.03, s * (HZ + 0.04)], FAINT, { dense: 0.8 });
    });
    B.box(-BX, YS - 0.06, -0.22, BX, YS - 0.012, 0.22, INK, { dense: 0.8 });           // the bed

    // ---- rollers in and out ----
    roller(B, -FX, YS + RR + 0.004, 1); roller(B, -FX, YS - RR - 0.016, -1);
    roller(B, FX, YS + RR + 0.004, 1); roller(B, FX, YS - RR - 0.016, -1);

    // ---- two meshing gears on the front of the frame, a glint running round their teeth ----
    gear(B, -0.12, -0.6, 0.17, 18, 5, 1);
    gear(B, 0.135, -0.6, 0.085, 9, 0, -1);

    // ---- the screw and its handwheel ----
    var WY = FY + 0.24, WR = 0.17;
    B.seg([0, FY + 0.03, 0], [0, WY, 0], INK);
    B.path(function (t) {
      var a = t * TAU * 5;
      return [Math.cos(a) * 0.04, FY + 0.06 + t * 0.15, Math.sin(a) * 0.04];
    }, 1.4, INK, { dense: 0.7 });
    B.circle([0, WY, 0], X, Z, WR, INK, { dense: 1.2 });
    B.circle([0, WY, 0], X, Z, 0.035, INK);

    // ---- the feed stack, the upper tray and the floor stack ----
    table(B, XIN - SX - 0.04, XIN + SX + 0.04, YS - LAYERS * LAYER);
    stack(B, XIN, YS, null);
    table(B, XOUT - SX - 0.04, XOUT + SX + 0.04, YTOP - LAYERS * LAYER);
    stack(B, XOUT, YTOP, ACCENT);
    stack(B, XOUT, YBOT, X1);
    // the chute's rails, from the out rollers down to the floor stack
    [-1, 1].forEach(function (s) {
      B.path(function (t) { var q = CHUTE(t); return [q[0], q[1] - 0.012, s * (SZ + 0.02)]; }, 0.8, FAINT, { dense: 0.9 });
    });

    // ---- moving: the press head and the screw below the crossbar ----
    var head = [], hn = Math.max(6, Math.round(10 * B.d));
    var edges = [[[-HX, 0, -HZ], [HX, 0, -HZ]], [[HX, 0, -HZ], [HX, 0, HZ]], [[HX, 0, HZ], [-HX, 0, HZ]], [[-HX, 0, HZ], [-HX, 0, -HZ]]];
    edges.forEach(function (e) {
      var len = Math.abs(e[1][0] - e[0][0]) + Math.abs(e[1][2] - e[0][2]), m = Math.max(3, Math.round(len * 22 * B.d));
      for (var j = 0; j < m; j++) {
        var v = j / m, x = lerp(e[0][0], e[1][0], v), z = lerp(e[0][2], e[1][2], v);
        head.push([x, 0, z]); head.push([x, HH, z]);
      }
    });
    [[-HX, -HZ], [HX, -HZ], [HX, HZ], [-HX, HZ]].forEach(function (c) {
      for (var j = 1; j < hn / 2; j++) head.push([c[0], j / (hn / 2) * HH, c[1]]);
    });
    B.flow(head.length, INK, HEAD_SPEED, function (s, k) {
      var q = head[k]; return [q[0], headBottom(s) + q[1], q[2]];
    }, function () { return HEAD_PHASE; });
    var rod = Math.max(5, Math.round(12 * B.d));
    B.flow(rod, INK, HEAD_SPEED, function (s, k, n) {
      var y0 = headBottom(s) + HH;
      return [0, lerp(y0, FY - 0.03, k / (n - 1)), 0];
    }, function () { return HEAD_PHASE; });
    // the handwheel's spokes turn as the head goes down and up
    var spokes = Math.max(9, Math.round(24 * B.d));
    B.flow(spokes, HIGH, HEAD_SPEED, function (s, k, n) {
      var arm = k % 3, r = 0.04 + (Math.floor(k / 3) + 0.5) / Math.ceil(n / 3) * (WR - 0.05);
      var a = arm / 3 * TAU + (LIFT - headLift(s)) / LIFT * 2.4;
      return [Math.cos(a) * r, WY, Math.sin(a) * r];
    }, function () { return HEAD_PHASE; });

    // ---- moving: two sheets, one for each tray ----
    movingSheet(B, 0, false, ACCENT);
    movingSheet(B, 0.5, true, X1);

    // ---- fills: the bed's top, the table tops, a little of the frame's floor ----
    B.fill(0.2, FAINT, function () {
      return [(B.rand() * 2 - 1) * BX, YS - 0.012, (B.rand() * 2 - 1) * 0.22];
    });
    B.fill(0.15, FAINT, function () {
      return [(B.rand() * 2 - 1) * FX, GY, (B.rand() * 2 - 1) * FZ];
    });
  }

  F.register({ slug: "xp-texty", build: buildTexty, seed: 263, bake: { yaw: -0.35, scale: 0.95 },
    view: { rest: 20, min: 6, max: 38 }, push: 0, palette: [C.paper, C.accent, C.paper, C.faint, C.cardinal] });
})();

/* Figure form for the Experience landscape's card for "Trojan Finance Academy"
   (assets/js/xp-landscape.js), registered with Figure.register like the other files in this
   folder. Loads after assets/js/figure.js on experience.html (front matter `scripts`).

     xp-tfa    The banking classroom: three curved rows of desks on stepped tiers, each with
               its chairs, wrapped round a lectern, and behind the lectern a financial-model
               board on an easel. A ripple brightens the desk tops row by row, back row first,
               down toward the lectern, and the board fills in column by column: each
               column's figures drop from its header into their rows, then the sheet clears.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var GA = 2.399963;                                   // the golden angle

  var G = -0.55;                                       // the ground
  var CZ = -0.32;                                      // the rows curve round (0, CZ)
  var SPAN = 1.0;                                      // half the rows' sweep, in radians
  var ROWS = [0.62, 0.88, 1.14];                       // each row's radius
  var STEP = 0.17;                                     // tier rise per row
  var FRONT = [0.47, 0.75, 1.01], BACK = 1.27;         // tier front edges, back edge
  var DESK_H = 0.15;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function at(r, a, y) { return [Math.sin(a) * r, y, CZ + Math.cos(a) * r]; }
  function arc(r, y, a0, a1) { return function (t) { return at(r, a0 + (a1 - a0) * t, y); }; }
  function tierY(i) { return G + 0.07 + i * STEP; }

  /* ---------------- the tiers ---------------- */

  function tiers(B) {
    var i, s;
    function tier(i) {
      var y = tierY(i), lo = i ? tierY(i - 1) : G, back = i < 2 ? FRONT[i + 1] : BACK;
      B.path(arc(FRONT[i], y, -SPAN, SPAN), 2 * SPAN * FRONT[i], INK, { dense: 0.9 });          // the nosing
      if (i === 0) B.path(arc(FRONT[0], G, -SPAN, SPAN), 2 * SPAN * FRONT[0], FAINT, { dense: 0.6 });
      B.fill(2 * SPAN * FRONT[i] * 0.07, FAINT, function () {                                       // the riser
        var a = (B.rand() * 2 - 1) * SPAN;
        return at(FRONT[i], a, lo + B.rand() * (y - lo));
      });
      B.fill(2 * SPAN * (FRONT[i] + back) / 2 * (back - FRONT[i]) * 0.6, FAINT, function () {     // the tread
        var a = (B.rand() * 2 - 1) * SPAN, r = FRONT[i] + B.rand() * (back - FRONT[i]);
        return at(r, a, y);
      });
    }
    for (i = 0; i < 3; i++) tier(i);
    // the back edge, the back wall's foot
    B.path(arc(BACK, tierY(2), -SPAN, SPAN), 2 * SPAN * BACK, INK, { dense: 0.9 });
    B.path(arc(BACK, G, -SPAN, SPAN), 2 * SPAN * BACK, FAINT, { dense: 0.5 });
    // the stepped side walls at both ends
    for (s = -1; s <= 1; s += 2) {
      var a = s * SPAN, prof = [at(FRONT[0], a, G)];
      for (i = 0; i < 3; i++) {
        prof.push(at(FRONT[i], a, tierY(i)));
        prof.push(at(i < 2 ? FRONT[i + 1] : BACK, a, tierY(i)));
      }
      prof.push(at(BACK, a, G));
      B.poly(prof, INK, true, { dense: 0.9 });
      B.fill(0.08, FAINT, (function (a) {
        return function () {
          var r = FRONT[0] + B.rand() * (BACK - FRONT[0]), top = G;
          for (var k = 0; k < 3; k++) if (r >= FRONT[k]) top = tierY(k);
          return at(r, a, G + B.rand() * (top - G));
        };
      })(a));
    }
  }

  /* ---------------- desks and chairs ---------------- */

  function desks(B) {
    for (var i = 0; i < 3; i++) {
      var y = tierY(i), rd = ROWS[i] - 0.07, rb = rd + 0.1, top = y + DESK_H, half = SPAN - 0.07;
      // a ripple: each row's top brightens in turn, back row first, so it runs down toward the
      // lectern (0.065 of phase is about a quarter of the beat), closing in a little from the ends
      var off = (2 - i) * 0.065;
      var glint = (function (off) { return function (t) { return 0.05 + off + (1 - Math.abs(2 * t - 1)) * 0.02; }; })(off);
      B.path(arc(rd, top, -half, half), 2 * half * rd, i === 1 ? ACCENT : INK, { dense: 1.1, pulse: glint });
      B.path(arc(rb, top, -half, half), 2 * half * rb, INK, { dense: 0.6 });
      B.path(arc(rd, y, -half, half), 2 * half * rd, FAINT, { dense: 0.5 });
      [-half, half].forEach(function (a) {
        B.poly([at(rd, a, y), at(rd, a, top), at(rb, a, top), at(rb, a, y)], INK, false);
      });
      // panel joints, as in a run of fixed desks
      for (var j = 1; j < 4; j++) {
        var aj = -half + j * half / 2;
        B.seg(at(rd, aj, y), at(rd, aj, top), FAINT, { dense: 0.6 });
      }
      B.fill(2 * half * rd * DESK_H * 1.1, FAINT, (function (rd, y, half) {   // the modesty panel
        return function () { return at(rd, (B.rand() * 2 - 1) * half, y + B.rand() * DESK_H); };
      })(rd, y, half));
      B.fill(2 * half * rd * 0.1 * 0.8, FAINT, (function (rd, rb, top, half) { // the desk top
        return function () { return at(rd + B.rand() * (rb - rd), (B.rand() * 2 - 1) * half, top); };
      })(rd, rb, top, half));

      // the chairs behind: a seat back per place
      var seats = 4 + i, rc = rb + 0.08;
      for (var k = 0; k < seats; k++) {
        var ac = -half + (k + 0.5) / seats * 2 * half, w = 0.05 / rc;
        B.poly([at(rc, ac - w, y + 0.09), at(rc, ac - w, y + 0.27), at(rc, ac + w, y + 0.27), at(rc, ac + w, y + 0.09)], INK, true, { dense: 1.2 });
        B.seg(at(rc - 0.06, ac, y + 0.11), at(rc, ac, y + 0.11), FAINT, { dense: 0.8 });
      }
    }
  }

  /* ---------------- the lectern ---------------- */

  function lectern(B) {
    var x = 0.06, z = CZ + 0.02, w = 0.1, d = 0.08, h = 0.3;
    // its slanted top faces the rows (+z)
    var c = [[x - w, G, z - d], [x + w, G, z - d], [x + w, G, z + d], [x - w, G, z + d],
      [x - w - 0.02, G + h + 0.04, z - d - 0.02], [x + w + 0.02, G + h + 0.04, z - d - 0.02],
      [x + w + 0.02, G + h - 0.02, z + d + 0.02], [x - w - 0.02, G + h - 0.02, z + d + 0.02]];
    B.hull(c, INK, { dense: 1.2 });
    B.seg([x - w, G + h - 0.06, z + d], [x + w, G + h - 0.06, z + d], FAINT, { dense: 0.8 });
    B.fillBox(x - w, G, z - d, x + w, G + h - 0.04, z + d, FAINT, 0.9);
    B.pt(x + 0.03, G + h + 0.02, z, ACCENT);
  }

  /* ---------------- the model board ---------------- */

  var BX0 = -0.3, BX1 = 0.56, BY0 = G + 0.46, BY1 = G + 1.02, BZ = -0.7, TILT = 0.08;
  var COLS = 5, CELLS = 6;                             // figure columns and rows, after the labels
  var TURN = -0.85, BCX = (BX0 + BX1) / 2, CT = Math.cos(TURN), ST = Math.sin(TURN);
  function turn(q) {                                   // the board and easel turn toward the left wing
    var x = q[0] - BCX, z = q[2] - BZ;
    return [BCX + x * CT + z * ST, q[1], BZ - x * ST + z * CT];
  }
  function board(u, v, dz) {                           // u, v in 0..1 across and up the face
    return turn([BX0 + (BX1 - BX0) * u, BY0 + (BY1 - BY0) * v, BZ + TILT * (0.5 - v) + (dz || 0)]);
  }
  function cellAt(col, row, dot) {                     // col 0 is the labels, row 0 the header
    var u = 0.08 + col * 0.155 + (dot - 1) * 0.022 + (col ? 0.05 : 0);
    var v = 0.86 - row * 0.115;
    return board(u, v, 0.012);
  }

  function modelBoard(B) {
    var i, j;
    // the frame, front and back
    B.poly([board(0, 0), board(1, 0), board(1, 1), board(0, 1)], INK, true, { dense: 1.1 });
    B.poly([board(0, 0, -0.04), board(1, 0, -0.04), board(1, 1, -0.04), board(0, 1, -0.04)], FAINT, true, { dense: 0.5 });
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (q) { B.seg(board(q[0], q[1]), board(q[0], q[1], -0.04), INK); });
    [[0, 1], [1, 1]].forEach(function (q) { B.pt(board(q[0], q[1], 0.01)[0], board(q[0], q[1])[1], board(q[0], q[1], 0.01)[2], ACCENT); });
    // the easel: two front legs, a back strut, a tray
    var footZ = BZ + TILT * 0.5 + 0.1;
    B.seg(board(0.08, 0, -0.01), turn([BX0 + 0.07, G, footZ]), INK);
    B.seg(board(0.92, 0, -0.01), turn([BX1 - 0.07, G, footZ]), INK);
    B.seg(board(0.08, 1, -0.04), board(0.08, 0, -0.04), FAINT, { dense: 0.4 });
    B.seg(board(0.5, 0.8, -0.04), turn([BCX, G, BZ - 0.24]), INK);
    B.seg(board(0.02, 0, 0.05), board(0.98, 0, 0.05), INK, { dense: 0.9 });
    // the sheet: a header rule, the labels column, the empty grid
    B.seg(board(0.04, 0.79, 0.012), board(0.96, 0.79, 0.012), INK, { dense: 0.8 });
    B.seg(board(0.205, 0.95, 0.012), board(0.205, 0.08, 0.012), FAINT, { dense: 0.7 });
    for (j = 0; j <= CELLS; j++) for (i = 0; i < 2; i++) {
      var p = cellAt(0, j, i * 2);
      B.pt(p[0], p[1], p[2], j ? INK : FAINT);
    }
    for (i = 1; i <= COLS; i++) {
      var h = cellAt(i, 0, 1);
      B.pt(h[0], h[1], h[2], INK);
      for (j = 1; j <= CELLS; j++) { var e = cellAt(i, j, 1); B.pt(e[0], e[1], e[2], FAINT); }
    }
    B.fill(0.4, FAINT, function () { return board(B.rand(), B.rand(), -0.02); });

    // the figures: each column waits on its header, then drops into its rows in turn;
    // at the end of the loop the sheet clears back up to the headers
    var per = 3, n = COLS * CELLS * per;
    B.flow(n, ACCENT, 0.11, function (t, k) {
      var dot = k % per, cell = (k / per) | 0, col = 1 + (cell % COLS), row = 1 + ((cell / COLS) | 0);
      var start = 0.06 + (col - 1) * 0.14 + (row - 1) * 0.012;
      var down = ease((t - start) / 0.07) * (1 - ease((t - 0.9) / 0.07));
      var a = cellAt(col, 0.35, dot), b = cellAt(col, row, dot);
      return [a[0] + (b[0] - a[0]) * down, a[1] + (b[1] - a[1]) * down, a[2] + (b[2] - a[2]) * down];
    }, function () { return 0; });
    // a bright cursor that steps along the header to the column being filled
    B.flow(4, HIGH, 0.11, function (t, k) {
      var col = 1 + clamp(Math.floor((t - 0.06) / 0.14), 0, COLS - 1);
      var p = cellAt(col, 0, k * 0.67);
      return [p[0], p[1] + 0.05, p[2]];
    }, function () { return 0; });
  }

  function floor(B) {
    // the pit floor round the lectern and board
    var rf = FRONT[0];
    B.path(arc(rf, G, SPAN, TAU - SPAN), (TAU - 2 * SPAN) * rf, FAINT, { dense: 0.6 });
    B.fill(0.35, FAINT, function (i, n) {
      var r = Math.sqrt((i + 0.5) / n) * rf, a = i * GA;
      return [Math.sin(a) * r, G, CZ + Math.cos(a) * r];
    });
  }

  function buildTfa(B) {
    modelBoard(B);
    desks(B);
    lectern(B);
    tiers(B);
    floor(B);
  }

  F.register({ slug: "xp-tfa", build: buildTfa, seed: 241, bake: { yaw: -1.88, scale: 0.95 }, push: 0,
    view: { rest: 30, min: 14, max: 48 },
    palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience landscape's card for "Trojan Investing Society"
   (assets/js/xp-landscape.js), registered with Figure.register like the other files in this
   folder. Loads after assets/js/figure.js on experience.html (front matter `scripts`).

     xp-tis    The valuation scale: a balance on an octagonal foot and a flared column, the
               pivot hub at the top, a tapered beam and two pans hung on three chains each.
               A small company (a building) settles into the left pan and the beam tips
               toward it; three weights tick one by one into the right pan, each easing the
               beam back, until it comes to balance and holds. Then both lift off and it
               starts again.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  var G = -0.85;                                       // the ground
  var PY = 0.5;                                        // the pivot's height
  var ARM = 0.8;                                       // half the beam
  var HANG = 0.66;                                     // from a beam end down to its pan's rim
  var PAN_R = 0.27, PAN_D = 0.1;                       // pan radius and bowl depth
  var TILT = 0.22;                                     // the beam's tip, in radians, with the company alone
  var SPEED = 0.09;                                    // one weighing every eleven seconds or so
  var PHASE = 0.76;                                    // the loop starts balanced and loaded, so a still frame shows the weighing done
  var LAND = [0.15, 0.36, 0.48, 0.6];                  // the company lands, then each weight
  var LIFT0 = 0.84, LIFT1 = 0.97;                      // both lift off again
  var W_R = [0.17, 0.125, 0.085], W_H = 0.065;         // the weights: radii, bottom up, and height

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function fall(v) { v = clamp(v, 0, 1); return v * v; }               // a drop speeds up to the landing

  // A landing's effect on the beam: it swings past and settles.
  function settle(u) {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    var r = 1 - u;
    return 1 - r * r * Math.cos(2.5 * Math.PI * u);
  }

  // The beam's angle at loop time t (positive: the left end down).
  function angle(t) {
    var a = TILT * settle((t - LAND[0]) / 0.16);
    for (var i = 1; i < 4; i++) a -= TILT / 3 * settle((t - LAND[i]) / 0.11);
    return a;
  }

  // Where a pan's hanging point is at loop time t (side -1 left, 1 right).
  function end(side, t) {
    var a = angle(t);
    return [side * ARM * Math.cos(a), PY + side * ARM * Math.sin(a), 0];
  }

  // How far above its resting place a load floats: dropping in, resting, lifting off.
  function hover(t, land, h) {
    var up = 1 - fall((t - (land - 0.07)) / 0.07);
    if (t >= land) up = ease((t - LIFT0) / (LIFT1 - LIFT0));
    return up * h;
  }

  /* ---------------- moving bodies ---------------- */

  // A rigid group: sample local points with line() and ring(), then flow them all together,
  // each placed by place(point, t). Moving dots have no lines to hold them together, so on
  // small stages they keep at least half their full density.
  function Body(B) { this.B = B; this.d = Math.max(B.d, 0.5); this.pts = []; }
  Body.prototype.line = function (a, b, dense) {
    var len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    var n = Math.max(2, Math.round(len * 22 * this.d * (dense || 1)));
    for (var i = 0; i <= n; i++) {
      var u = i / n;
      this.pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    }
  };
  Body.prototype.ring = function (c, r, dense) {                       // a level circle
    var n = Math.max(8, Math.round(TAU * r * 22 * this.d * (dense || 1)));
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU;
      this.pts.push([c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]);
    }
  };
  Body.prototype.flow = function (role, place) {
    var pts = this.pts;
    if (!pts.length) return;
    this.B.flow(pts.length, role, SPEED, function (t, k) { return place(pts[k], t); }, function () { return PHASE; });
  };

  function onPan(side, lift) {                         // places a load sitting on a pan's floor
    return function (p, t) {
      var e = end(side, t), h = lift ? lift(t) : 0;
      return [e[0] + p[0], e[1] - HANG - PAN_D * 0.5 + p[1] + h, p[2]];
    };
  }

  function beam(B) {
    var line = new Body(B), knobs = new Body(B);
    // a tapered bar, front and back faces, thicker at the hub
    [-1, 1].forEach(function (s) {
      var z = s * 0.028;
      line.line([-ARM, 0.026, z], [0, 0.06, z], 1.1);
      line.line([0, 0.06, z], [ARM, 0.026, z], 1.1);
      line.line([-ARM, -0.026, z], [0, -0.06, z], 0.8);
      line.line([0, -0.06, z], [ARM, -0.026, z], 0.8);
    });
    [-1, 1].forEach(function (s) {
      line.line([s * ARM, -0.026, -0.028], [s * ARM, -0.026, 0.028], 1.2);
      line.line([s * ARM, 0.026, -0.028], [s * ARM, 0.026, 0.028], 1.2);
      for (var i = 0; i < 6; i++) {                                    // the end knobs, round the hanging points
        var a = i / 6 * TAU;
        knobs.pts.push([s * ARM + Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.03]);
        knobs.pts.push([s * ARM + Math.cos(a) * 0.035, Math.sin(a) * 0.035, -0.03]);
      }
    });
    function turn(p, t) {
      var a = angle(t), c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c - p[1] * s, PY + p[0] * s + p[1] * c, p[2]];
    }
    line.flow(INK, turn);
    knobs.flow(ACCENT, turn);
  }

  function pan(B, side) {
    var rim = new Body(B), bowl = new Body(B), y0 = -HANG;
    rim.ring([0, y0, 0], PAN_R, 1.5);
    // three chains from the hanging point to the rim
    for (var i = 0; i < 3; i++) {
      var a = (i / 3 + 0.25) * TAU;
      bowl.line([0, 0, 0], [Math.cos(a) * PAN_R, y0, Math.sin(a) * PAN_R], 0.75);
    }
    // the bowl: two rings under the rim, narrowing to its foot
    bowl.ring([0, y0 - PAN_D * 0.55, 0], PAN_R * 0.8, 0.6);
    bowl.ring([0, y0 - PAN_D, 0], PAN_R * 0.45, 0.7);
    var hang = function (p, t) { var e = end(side, t); return [e[0] + p[0], e[1] + p[1], p[2]]; };
    rim.flow(ACCENT, hang);
    bowl.flow(INK, hang);
  }

  // The company: a small office block with a row of windows and a door, on the left pan.
  function company(B) {
    var w = 0.09, d = 0.075, h = 0.28, body = new Body(B), lit = new Body(B);
    var c = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]];
    var e = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
    for (var i = 0; i < e.length; i += 2) body.line(c[e[i]], c[e[i + 1]], 1.3);
    // lit windows, two floors of two on the front, a floor line, and a door
    for (var f = 0; f < 2; f++) for (var k = 0; k < 2; k++) {
      var x = -0.035 + k * 0.07, y = 0.14 + f * 0.07;
      lit.pts.push([x - 0.01, y, d + 0.004], [x + 0.01, y, d + 0.004]);
    }
    body.line([-w, 0.1, d], [w, 0.1, d], 0.9);
    body.line([-0.025, 0, d], [-0.025, 0.07, d], 1.5);
    body.line([-0.025, 0.07, d], [0.025, 0.07, d], 1.5);
    body.line([0.025, 0.07, d], [0.025, 0, d], 1.5);
    var place = onPan(-1, function (t) { return hover(t, LAND[0], 0.16); });
    body.flow(HIGH, place);
    lit.flow(ACCENT, place);
  }

  // The weights: three stacked discs that tick into the right pan, bottom one first.
  function weights(B) {
    var base = 0;
    W_R.forEach(function (r, i) {
      var edge = new Body(B), top = new Body(B), y0 = base;
      edge.ring([0, y0, 0], r, 0.7);
      for (var k = 0; k < 4; k++) {
        var a = (k + 0.5) / 4 * TAU;
        edge.line([Math.cos(a) * r, y0, Math.sin(a) * r], [Math.cos(a) * r, y0 + W_H, Math.sin(a) * r], 1.2);
      }
      top.ring([0, y0 + W_H, 0], r, 1.3);
      var place = onPan(1, function (t) { return hover(t, LAND[i + 1], 0.16); });
      edge.flow(HIGH, place);
      top.flow(ACCENT, place);
      base += W_H;
    });
  }

  /* ---------------- the stand ---------------- */

  function oct(r, y, turn) {
    var out = [];
    for (var i = 0; i < 8; i++) { var a = (i + 0.5) / 8 * TAU + (turn || 0); out.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    return out;
  }

  var FOOT = [[0.38, G], [0.38, G + 0.05], [0.2, G + 0.17]];           // the foot's octagons: radius, height
  var COL0 = G + 0.17, COL1 = PY - 0.12;                               // the column's foot and neck
  function colR(y) { var u = (y - COL0) / (COL1 - COL0); return 0.042 + 0.1 * Math.pow(1 - u, 2.6); }

  function stand(B) {
    var i, k;
    // the octagonal foot: a skirt and a sloped top
    var rings = FOOT.map(function (f) { return oct(f[0], f[1]); });
    B.poly(rings[0], INK, true, { dense: 0.9 });
    B.poly(rings[1], INK, true, { dense: 0.9 });
    B.poly(rings[2], INK, true, { dense: 1 });
    for (i = 0; i < 8; i++) {
      B.seg(rings[0][i], rings[1][i], INK);
      B.seg(rings[1][i], rings[2][i], INK, { dense: 0.8 });
      B.pt(rings[1][i][0], rings[1][i][1], rings[1][i][2], ACCENT);
    }
    B.fill(0.9, FAINT, function () {                                   // the sloped top and the skirt
      var a = B.rand() * TAU, u = B.rand();
      if (B.rand() < 0.75) { var r = 0.2 + u * 0.18; return [Math.cos(a) * r, G + 0.17 - u * 0.12, Math.sin(a) * r]; }
      return [Math.cos(a) * 0.37, G + u * 0.05, Math.sin(a) * 0.37];
    });

    // the flared column: eight lines down its length and a few rings round it
    for (k = 0; k < 8; k++) {
      var a = (k + 0.5) / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a);
      B.path(function (t) { var y = COL0 + (COL1 - COL0) * t, r = colR(y); return [ca * r, y, sa * r]; },
        COL1 - COL0, k % 2 ? FAINT : INK, { dense: k % 2 ? 0.5 : 0.8 });
    }
    [COL0, COL0 + 0.08, -0.3, COL1].forEach(function (y, j) {
      var r = colR(y) + (j === 2 ? 0.012 : 0);
      B.circle([0, y, 0], X, Z, r, INK, { dense: 1 });
    });
    B.fill(1.4, FAINT, function () {
      var y = COL0 + Math.pow(B.rand(), 1.3) * (COL1 - COL0), a = B.rand() * TAU, r = colR(y);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });

    // the neck up to the hub: a short octagonal block
    var n0 = oct(0.05, COL1, 0), n1 = oct(0.05, PY - 0.07, 0);
    B.poly(n0, INK, true); B.poly(n1, INK, true);
    for (i = 0; i < 8; i += 2) B.seg(n0[i], n1[i], INK);

    // the hub: an octagonal drum round the pivot, its faces filled with the accent
    var hub = [], hubB = [];
    for (i = 0; i < 8; i++) {
      var b = (i + 0.5) / 8 * TAU;
      hub.push([Math.cos(b) * 0.1, PY + Math.sin(b) * 0.1, 0.045]);
      hubB.push([Math.cos(b) * 0.1, PY + Math.sin(b) * 0.1, -0.045]);
    }
    B.poly(hub, INK, true, { dense: 1.2 });
    B.poly(hubB, INK, true, { dense: 1.2 });
    for (i = 0; i < 8; i += 2) B.seg(hub[i], hubB[i], INK);
    [0.048, -0.048].forEach(function (z) {
      B.circle([0, PY, z], X, Y, 0.068, ACCENT, { dense: 1.6 });
      B.fill(0.12, ACCENT, function () {
        var r = Math.sqrt(B.rand()) * 0.062, a = B.rand() * TAU;
        return [Math.cos(a) * r, PY + Math.sin(a) * r, z];
      });
    });

    // the finial above: a neck, a faceted bulb and a point
    var f0 = PY + 0.1, f1 = PY + 0.16, f2 = PY + 0.25, tip = PY + 0.3;
    var b0 = oct(0.025, f0), b1 = oct(0.055, f1), b2 = oct(0.03, f2);
    B.poly(b0, INK, true); B.poly(b1, INK, true); B.poly(b2, INK, true);
    for (i = 0; i < 8; i += 2) { B.seg(b0[i], b1[i], INK); B.seg(b1[i], b2[i], INK); B.seg(b2[i], [0, tip, 0], INK); }
    B.pt(0, tip, 0, ACCENT);
    B.fill(0.08, FAINT, function () {
      var y = f0 + B.rand() * (f2 - f0), a = B.rand() * TAU, u = (y - f0) / (f2 - f0);
      var r = u < 0.4 ? 0.025 + 0.03 * u / 0.4 : 0.055 - 0.025 * (u - 0.4) / 0.6;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  }

  function ground(B) {
    // a faint shadow on the ground under the stand and the two pans
    B.fill(0.35, FAINT, function () {
      var r = 0.4 + Math.sqrt(B.rand()) * 0.25, a = B.rand() * TAU;
      return [Math.cos(a) * r, G, Math.sin(a) * r * 0.8];
    });
  }

  function buildTis(B) {
    stand(B);
    beam(B);
    pan(B, -1);
    pan(B, 1);
    company(B);
    weights(B);
    ground(B);
  }

  F.register({ slug: "xp-tis", build: buildTis, seed: 431, bake: { yaw: 0.3, scale: 0.95 }, push: 0,
    view: { rest: 16, min: 4, max: 34 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();

/* Figure form for the Experience card of Tracky, registered with Figure.register like the other
   files in this folder.

     xp-tracky   The workday dial. A round puck standing on its ground: a raised outer track,
                 a recessed face with hour ticks, and in the middle a short glass column, the
                 daily review. A needle pivots on the column and sweeps the day once round.
                 Where it passes, the day's work sessions drop out of its tip onto the track as
                 coloured segments (rose and green, two kinds of work), a bright glint trailing
                 behind it. When the day is done the needle rests at the top and the segments
                 gather back into the column, latest first, so the review fills from the
                 bottom; through the next day it drains from the top as the sessions are laid
                 down again.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. X1 (the site's green) is the second kind of session: Tracky's sessions
   are coloured by what they were, and one colour alone reads as a single long block. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT, X1 = R.X1;
  var GA = 2.399963;                                   // the golden angle

  var BOT = -0.22, TOP = 0, FACE = -0.06;              // the puck's base, its track, its recessed face
  var R1 = 1.0, R0 = 0.76;                             // the track's outer and inner edge
  var PR = 0.13, PTOP = 0.36;                          // the review column: radius, top
  var TIP_R = 0.88, TIP_Y = 0.66;                      // the needle's tip, above the middle of the track
  var DAY = 0.8;                                       // the share of each loop the needle sweeps
  var DROP = 0.025;                                    // a session dot's fall from the tip to the track
  var SPEED = 0.085;                                   // one day in about 12 seconds
  function START() { return 0.55; }                    // every moving part shares one clock, and the
                                                       // card opens late in the day, most of it laid down
  var ROWS = [0.8, 0.845, 0.89, 0.935];                // the segments' rows across the track
  // The day's sessions as fractions of the dial, and their kind.
  var SESSIONS = [[0.03, 0.17, ACCENT], [0.2, 0.28, X1], [0.32, 0.5, ACCENT], [0.54, 0.6, X1],
    [0.64, 0.78, ACCENT], [0.82, 0.9, X1]];

  function at(a, r, y) { return [Math.sin(a) * r, y, -Math.cos(a) * r]; }   // a = 0 at the top, clockwise
  function ease(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  function frac(v) { return v - Math.floor(v); }
  function needle(t) { return t < DAY ? TAU * t / DAY : 0; }                 // the needle's angle
  function lerp3(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }

  function buildTracky(B) {
    var i, a;

    // the puck: top and bottom rims, ribs round its side
    B.circle([0, TOP, 0], [1, 0, 0], [0, 0, 1], R1, INK, { dense: 1.1 });
    B.circle([0, BOT, 0], [1, 0, 0], [0, 0, 1], R1, INK, { dense: 0.8 });
    for (i = 0; i < 40; i++) {
      a = i / 40 * TAU;
      B.seg(at(a, R1, TOP), at(a, R1, BOT), FAINT, { min: 2 });
    }
    // the track's inner edge, a step down to the face
    B.circle([0, TOP, 0], [1, 0, 0], [0, 0, 1], R0, INK, { dense: 1 });
    B.circle([0, FACE, 0], [1, 0, 0], [0, 0, 1], R0 - 0.02, FAINT, { dense: 0.6 });
    // hour ticks on the face, every third one longer
    for (i = 0; i < 12; i++) {
      a = i / 12 * TAU;
      B.seg(at(a, i % 3 ? 0.62 : 0.52, FACE + 0.003), at(a, 0.7, FACE + 0.003), i % 3 ? FAINT : INK, { min: 3 });
    }
    // the start of the day: a small mark on the track's outer edge
    B.seg(at(0, R1 + 0.0, TOP), at(0, R1 + 0.07, TOP), ACCENT, { min: 3 });

    // the review column
    B.circle([0, PTOP, 0], [1, 0, 0], [0, 0, 1], PR, INK, { min: 14 });
    B.circle([0, FACE, 0], [1, 0, 0], [0, 0, 1], PR, INK, { min: 14 });
    for (i = 0; i < 6; i++) {
      a = i / 6 * TAU + 0.3;
      B.seg(at(a, PR, FACE), at(a, PR, PTOP), INK, { min: 4, dense: 0.7 });
    }

    // The sessions. Every dot gets its angle on the dial and a slot in the column, ranked by
    // angle so the earliest sit at the top and leave first.
    var all = [];
    SESSIONS.forEach(function (s, si) {
      var steps = Math.max(2, Math.round((s[1] - s[0]) * TAU * 0.87 * 22 * B.d * 1.4));
      for (var j = 0; j < steps; j++) for (var r = 0; r < ROWS.length; r++)
        all.push({ s: si, a: (s[0] + (s[1] - s[0]) * (j + 0.5) / steps) * TAU, r: ROWS[r] });
    });
    var order = all.slice().sort(function (p, q) { return p.a - q.a || p.r - q.r; });
    var per = 10, levels = Math.ceil(all.length / per), dy = (PTOP - FACE - 0.04) / levels;
    order.forEach(function (p, rank) {
      var lv = Math.floor(rank / per), ang = (rank % per) / per * TAU + lv * 0.31;
      p.pile = at(ang, PR * 0.72, PTOP - 0.02 - (lv + 0.5) * dy);
    });

    function sessionDot(p) {
      var track = at(p.a, p.r, TOP + 0.012), tp = p.a / TAU * DAY;
      var g0 = DAY + 0.03 + 0.09 * (1 - p.a / TAU), g1 = g0 + 0.07;            // latest gather first
      return function (t) {
        if (t < tp) return p.pile;
        if (t < tp + DROP) return lerp3(at(p.a, TIP_R, TIP_Y), track, ease((t - tp) / DROP));
        if (t < g0) return track;
        if (t < g1) {
          var u = ease((t - g0) / (g1 - g0)), q = lerp3(track, p.pile, u);
          q[1] += Math.sin(u * Math.PI) * 0.28;                                 // a little hop inward
          return q;
        }
        return p.pile;
      };
    }
    SESSIONS.forEach(function (s, si) {
      var dots = all.filter(function (p) { return p.s === si; }).map(sessionDot);
      B.flow(dots.length, s[2], SPEED, function (t, k) { return dots[k](t); }, START);
    });

    // the needle: an arm from the column's top out to the tip, a small ring there, and a
    // dotted drop to the track below it
    var arm = Math.max(10, Math.round(28 * B.d));
    B.flow(arm, HIGH, SPEED, function (t, k, n) {
      var a = needle(t), u = k / (n - 1);
      return lerp3([0, PTOP + 0.02, 0], at(a, TIP_R, TIP_Y), u);
    }, START);
    B.flow(Math.max(8, Math.round(14 * B.d)), HIGH, SPEED, function (t, k, n) {
      var a = needle(t), c = at(a, TIP_R, TIP_Y), w = k / n * TAU;
      return [c[0] + Math.cos(a) * Math.cos(w) * 0.045, c[1] + Math.sin(w) * 0.045, c[2] + Math.sin(a) * Math.cos(w) * 0.045];
    }, START);
    B.flow(Math.max(5, Math.round(10 * B.d)), ACCENT, SPEED, function (t, k, n) {
      var a = needle(t), u = (k + 0.5) / n;
      return at(a, TIP_R, TIP_Y - 0.06 - u * (TIP_Y - 0.08 - TOP));
    }, START);
    // a glint trailing the needle round the track's outer edge, gone while it rests
    B.flow(Math.max(6, Math.round(18 * B.d)), HIGH, SPEED, function (t, k) {
      var len = t < DAY ? Math.min(1, t / 0.04) : Math.max(0, 1 - (t - DAY) / 0.04);
      return at(needle(t) - k * 0.018 * len, 0.975, TOP + 0.015);
    }, START);

    // surfaces: the track, the face, the side
    B.fill(1, FAINT, function (i, n) {
      var r = Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * (i + 0.5) / n);
      return at(i * GA, r, TOP);
    });
    B.fill(1.1, FAINT, function (i, n) {
      var r = PR + 0.03 + Math.sqrt((i + 0.5) / n) * (R0 - 0.06 - PR);
      return at(i * GA, r, FACE);
    });
    B.fill(0.8, FAINT, function (i, n) {
      return at(i * GA, R1, BOT + frac(i * 0.618034) * (TOP - BOT));
    });
  }

  F.register({ slug: "xp-tracky", build: buildTracky, seed: 241, bake: { yaw: 0.5, scale: 0.95 }, push: 0,
    view: { rest: 30, min: 14, max: 58 }, palette: [C.paper, C.accent, C.paper, C.faint, C.fin] });
})();

/* Figure form for the Experience card of Trojan Venture Partners (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder.

     xp-tvp    The investment-committee pitch: a lectern with a gooseneck microphone and a page of
               notes, and behind it a board with five cash-flow columns, one per projected year,
               under a rising trend line. On a calm loop the microphone rises out of its base and
               the five columns step up onto the board one after another, cell by cell, hold,
               then settle back down.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour (the projected cash flows
   and the band on the microphone), HIGH the bright key dots, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;

  var G = -0.9;                                        // the ground
  var TOP = -0.04;                                     // the desk's top surface
  var DESK = { x0: -1.0, x1: 1.0, z0: -0.4, z1: 0.34, h: 0.08 };
  var BOARD = { x0: -0.38, x1: 1.0, y0: TOP + 0.02, y1: 1.02, z: -0.3, d: 0.03 };
  var CELL = 0.11, COLW = 0.17, COLD = 0.12, COLB = 0.08; // a column's cell, width, depth, base
  var CELLS = [3, 4, 5, 6, 7];                         // five years of cash flow
  var COLX = [-0.18, 0.08, 0.34, 0.6, 0.86];
  var MIC = { x: -0.82, z: 0.08 };
  var SPEED = 0.09;                                    // one loop in about eleven seconds

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function frac(v) { return v - Math.floor(v); }

  // The loop, shared by every moving part: rise, hold, settle.
  function micLift(t) { return ease((t - 0.02) / 0.14) * (1 - ease((t - 0.87) / 0.1)); }
  function colLevel(t, i) {                            // cells shown in column i, one step at a time
    var f = clamp((t - 0.18 - i * 0.07) / 0.035, 0, CELLS[i]), whole = Math.floor(f);
    var lvl = Math.min(CELLS[i], whole + ease((f - whole - 0.45) / 0.55));
    return lvl * (1 - ease((t - 0.87) / 0.09));
  }

  /* the lectern */
  function lectern(B) {
    var bx = 0.36, bz = 0.2, tx = 0.6, tz0 = -0.3, tz1 = 0.24, ty = TOP - DESK.h;
    var foot = [[-bx, G, -bz], [bx, G, -bz], [bx, G, bz], [-bx, G, bz]];
    var head = [[-tx, ty, tz0], [tx, ty, tz0], [tx, ty, tz1], [-tx, ty, tz1]];
    B.hull(foot.concat(head), INK, { dense: 1 });
    // the desk slab
    B.box(DESK.x0, ty, DESK.z0, DESK.x1, TOP, DESK.z1, INK, { dense: 1.1 });
    // the pedestal's faces, a stipple thinner toward the floor
    B.fill(1.3, FAINT, function () {
      var v = Math.sqrt(B.rand()), u = B.rand() - 0.5, f = B.rand();
      var y = G + (ty - G) * v, hx = bx + (tx - bx) * v, z0 = -bz + (tz0 + bz) * v, z1 = bz + (tz1 - bz) * v;
      if (f < 0.4) return [u * 2 * hx, y, z1];
      if (f < 0.55) return [u * 2 * hx, y, z0];
      return [f < 0.78 ? -hx : hx, y, (z0 + z1) / 2 + u * (z1 - z0)];
    });
    B.fill(0.9, FAINT, function () {                   // the desk top and its front edge
      var u = B.rand(), w = B.rand();
      if (B.rand() < 0.78) return [DESK.x0 + u * (DESK.x1 - DESK.x0), TOP, DESK.z0 + w * (DESK.z1 - DESK.z0)];
      return [DESK.x0 + u * (DESK.x1 - DESK.x0), TOP - w * DESK.h, DESK.z1];
    });
    // the pitch notes on the desk
    var nx = -0.42, nz = 0.12, a = 0.14, c = Math.cos(a), s = Math.sin(a);
    function note(dx, dy) {
      return [[-0.17, -0.12], [0.17, -0.12], [0.17, 0.12], [-0.17, 0.12]].map(function (p) {
        var x = p[0] * c - p[1] * s, z = p[0] * s + p[1] * c;
        return [nx + x + dx, TOP + dy, nz + z + dx];
      });
    }
    B.poly(note(0, 0.006), INK, true, { dense: 0.9 });
    B.poly(note(0.03, 0.02), FAINT, true, { dense: 0.7 });
  }

  /* the board and its five columns */
  function board(B) {
    var x0 = BOARD.x0, x1 = BOARD.x1, y0 = BOARD.y0, y1 = BOARD.y1, z = BOARD.z, d = BOARD.d;
    B.box(x0, y0, z - d, x1, y1, z, INK, { dense: 1 });
    B.fill(1.1, FAINT, function () {
      return [x0 + B.rand() * (x1 - x0), y0 + B.rand() * (y1 - y0), B.rand() < 0.7 ? z : z - d];
    });
    // two small stands holding it on the desk, each with a bright pin
    [x0 + 0.2, x1 - 0.2].forEach(function (sx) {
      B.poly([[sx - 0.06, TOP, z + 0.09], [sx - 0.06, TOP + 0.08, z], [sx - 0.06, TOP, z]], INK, true, { min: 2 });
      B.poly([[sx + 0.06, TOP, z + 0.09], [sx + 0.06, TOP + 0.08, z], [sx + 0.06, TOP, z]], INK, true, { min: 2 });
      B.seg([sx - 0.06, TOP, z + 0.09], [sx + 0.06, TOP, z + 0.09], INK, { min: 2 });
      B.seg([sx - 0.06, TOP + 0.08, z], [sx + 0.06, TOP + 0.08, z], INK, { min: 2 });
      B.pt(sx, TOP + 0.035, z + 0.05, ACCENT);
    });
    // the columns: full-height outlines with their cells, standing out from the board
    var zf = z + COLD, trend = [];
    for (var i = 0; i < 5; i++) {
      var cx = COLX[i], a = cx - COLW / 2, b = cx + COLW / 2, top = BOARD.y0 + COLB + CELLS[i] * CELL;
      B.box(a, BOARD.y0 + COLB, z, b, top, zf, INK, { dense: 0.9, min: 2 });
      for (var c = 1; c < CELLS[i]; c++) {
        var y = BOARD.y0 + COLB + c * CELL;
        B.poly([[a, y, z], [a, y, zf], [b, y, zf], [b, y, z]], FAINT, false, { dense: 0.8, min: 2 });
      }
      trend.push([cx, top + 0.075, zf]);
    }
    // the trend line over the columns, a glint running up it, a bright dot at each year
    B.path(function (t) {
      var f = t * 4, k = Math.min(3, f | 0), u = f - k;
      return [trend[k][0] + (trend[k + 1][0] - trend[k][0]) * u, trend[k][1] + (trend[k + 1][1] - trend[k][1]) * u, zf];
    }, 1.25, INK, { dense: 1.1, pulse: function (t) { return 0.05 + t * 0.9; } });
    trend.forEach(function (p) { B.pt(p[0], p[1], p[2], HIGH); B.pt(p[0], p[1] + 0.012, p[2], HIGH); });

    // the projected cash flows: each column fills up from its base, a step at a time
    var per = Math.max(14, Math.round(64 * B.d));
    CELLS.forEach(function (cells, i) {
      var cx = COLX[i];
      B.flow(per, ACCENT, SPEED, function (t, k, n) {
        var h = Math.max(0.012, colLevel(t, i) * CELL), base = BOARD.y0 + COLB, a = cx - COLW / 2;
        if (k < 12) {                                                    // the rising top's rim
          var r = k / 12 * 2 * (COLW + COLD), u;
          if (r < COLW) return [a + r, base + h, z + COLD];
          if ((u = r - COLW) < COLD) return [a + COLW, base + h, z + COLD - u];
          if ((u -= COLD) < COLW) return [a + COLW - u, base + h, z];
          return [a, base + h, z + (u - COLW)];
        }
        var m = k - 12, rows = Math.max(1, Math.floor((n - 12) / 6)), row = Math.floor(m / 6), j = m % 6;
        var v = Math.min(1, (row + 0.5) / rows), y = base + v * h;
        if (j < 4) return [a + (j + 0.5) / 4 * COLW, y, z + COLD];          // the front, four across
        return [j === 4 ? a : a + COLW, y, z + COLD * 0.5];                // the two sides
      }, function () { return 0; });
    });
  }

  /* the microphone: a gooseneck that rises out of its base, head turned to the speaker */
  function mic(B) {
    var by = TOP + 0.06;
    B.circle([MIC.x, TOP, MIC.z], [1, 0, 0], [0, 0, 1], 0.1, INK, { dense: 1.2 });
    B.circle([MIC.x, by, MIC.z], [1, 0, 0], [0, 0, 1], 0.1, INK, { dense: 1.2 });
    for (var k = 0; k < 4; k++) {
      var a = k * Math.PI / 2 + 0.4;
      B.seg([MIC.x + Math.cos(a) * 0.1, TOP, MIC.z + Math.sin(a) * 0.1], [MIC.x + Math.cos(a) * 0.1, by, MIC.z + Math.sin(a) * 0.1], INK, { min: 2 });
    }
    B.pt(MIC.x, by, MIC.z, HIGH);

    // the neck at full height; while lowered it is squeezed down toward the base
    var neck = spline([[MIC.x, by, MIC.z], [MIC.x, by + 0.3, MIC.z], [MIC.x + 0.02, by + 0.55, MIC.z + 0.04],
      [MIC.x + 0.1, by + 0.73, MIC.z + 0.1], [MIC.x + 0.21, by + 0.8, MIC.z + 0.2]]);
    var tip = neck(1), dir = [0.72, 0.25, 0.65], dl = Math.sqrt(0.72 * 0.72 + 0.25 * 0.25 + 0.65 * 0.65);
    dir = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
    var side = [dir[2], 0, -dir[0]], sl = Math.sqrt(side[0] * side[0] + side[2] * side[2]);
    side = [side[0] / sl, 0, side[2] / sl];
    var up = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]];
    function lower(p, t) {
      var s = 0.42 + 0.58 * micLift(t);
      return [MIC.x + (p[0] - MIC.x) * s, by + (p[1] - by) * s, MIC.z + (p[2] - MIC.z) * s];
    }
    function capsule(u, a, r) {                        // a point on the head: u along it, a round it
      var c = [tip[0] + dir[0] * u, tip[1] + dir[1] * u, tip[2] + dir[2] * u];
      return [c[0] + (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * r,
        c[1] + (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * r,
        c[2] + (side[2] * Math.cos(a) + up[2] * Math.sin(a)) * r];
    }
    var HL = 0.26, HR = 0.075;                         // the head's length and radius
    function headR(u) {                                // a rounded capsule, narrower at the neck
      if (u < 0.04) return 0.03 + u * 1.0;
      var e = (u - 0.04) / (HL - 0.04);
      return HR * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, e - 0.55) / 0.45, 2)));
    }
    var still = function () { return 0; };
    B.flow(Math.max(16, Math.round(46 * B.d)), INK, SPEED, function (t, k, n) {
      return lower(neck(k / (n - 1)), t);
    }, still);
    // the head: rings of dots along it, so it reads as a solid capsule from any side
    var rings = 9;
    B.flow(Math.max(27, Math.round(110 * B.d)), INK, SPEED, function (t, k, n) {
      var per = Math.ceil(n / rings), ring = Math.floor(k / per), j = k % per;
      var u = 0.02 + ring / (rings - 1) * (HL - 0.03), a = (j / per + ring * 0.5 / per) * Math.PI * 2;
      var p = capsule(u, a, headR(u)), o = lower(tip, t);
      return [p[0] - tip[0] + o[0], p[1] - tip[1] + o[1], p[2] - tip[2] + o[2]];
    }, still);
    B.flow(Math.max(8, Math.round(22 * B.d)), ACCENT, SPEED, function (t, k, n) {
      var p = capsule(0.1 + (k % 2) * 0.016, k / n * Math.PI * 2 * 2, HR + 0.004), o = lower(tip, t);
      return [p[0] - tip[0] + o[0], p[1] - tip[1] + o[1], p[2] - tip[2] + o[2]];
    }, still);
  }

  function buildTvp(B) {
    lectern(B);
    board(B);
    mic(B);
  }

  F.register({ slug: "xp-tvp", build: buildTvp, seed: 241, bake: { yaw: 0.35, scale: 0.94 }, push: 0,
    view: { rest: 20, min: 6, max: 36 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();
