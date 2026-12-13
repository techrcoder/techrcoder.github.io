/* Figure form "pct-west": Home, Outdoors, stop 2, the PCT: California in raised relief with the Pacific Crest Trail on it. Reads window.PCT_ELEV (assets/data/pct-elev.js, NOAA ETOPO1; loaded by the pages that show it) and falls back to its hand model without it.
   Self-contained: registers itself with Figure.register and carries its own helpers.
   Loads right after assets/js/figure.js (_includes/scripts.html, every page with the "figure" scene). */
(function () {
  "use strict";
  var F = window.Figure; if (!F || !F.register) return;

  // ====================================================================
  // pct-west: California in raised relief, the Pacific Crest Trail on it
  // ====================================================================
  (function () {
  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, clamp = U.clamp, smooth = U.smooth;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var SAND = R.X1, SAGE = R.X2, FOREST = R.X3, ROCK = R.X4, SNOW = R.X5, WATER = R.X6;
  var DEG = Math.PI / 180;
  var PALETTE = [C.dim, C.accent, C.paper, C.faint, C.sand, C.sage, C.forest, C.rock, C.snow, C.water, C.blue];
  // pct-west's own roles: the raised-relief ramp (X1..X7 are recoloured by its palette)
  var ORANGE = R.X4, BROWN = R.X7;
  var WEST_PALETTE = [C.paper, C.accent, C.paper, C.faint, C.sand, C.sage, C.forest, C.amber, C.snow, C.water, C.rock];

  /* ---------- shared helpers ---------- */

  function frac(v) { return v - Math.floor(v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Small fixed scatter for the k-th point of a cluster (golden angle), as in figure.js.
  function disk(k, r) {
    var a = k * 2.399963, d = r * Math.sqrt(frac(k * 0.618034));
    return [Math.cos(a) * d, Math.sin(a) * d];
  }

  // Value noise and a few octaves of it, in -1..1.
  function hash(i, j) { return frac(Math.sin(i * 127.1 + j * 311.7) * 43758.5453); }
  function vnoise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    var a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, y) {
    return vnoise(x, y) * 0.55 + vnoise(x * 2.13 + 5.2, y * 2.13 + 1.3) * 0.3 + vnoise(x * 4.37 + 9.1, y * 4.37 + 3.7) * 0.15;
  }
  // Sharp crests: 1 at a crease of the noise, falling off either side.
  function ridged(x, y) {
    var a = 1 - Math.abs(vnoise(x, y)), b = 1 - Math.abs(vnoise(x * 2.3 + 3.1, y * 2.3 + 7.7));
    return a * a * 0.65 + b * b * 0.35;
  }

  // Piecewise-linear y(x) through [x, y] rows sorted by x.
  function table(rows) {
    return function (x) {
      if (x <= rows[0][0]) return rows[0][1];
      for (var i = 1; i < rows.length; i++) {
        if (x <= rows[i][0]) return lerp(rows[i - 1][1], rows[i][1], (x - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]));
      }
      return rows[rows.length - 1][1];
    };
  }

  // A ridge along a polyline in a flat plane. pts: [x, y, height, widthLeft?, widthRight?]
  // (left / right of the direction of travel: travelling north, right is east). kinds pick the
  // cross profile per side: "g" a bell, "r" a long ramp (a tilted block, like the Sierra's
  // west slope), "x" a cliff that eases into a fan (an escarpment). Returns f(x, y) -> height.
  function ridge(pts, wl, wr, kl, kr) {
    return function (x, y) {
      var best = 1e9, bi = 0, bt = 0, side = 0, i;
      for (i = 0; i + 1 < pts.length; i++) {
        var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
        var t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
        var qx = a[0] + dx * t - x, qy = a[1] + dy * t - y, d2 = qx * qx + qy * qy;
        if (d2 < best) { best = d2; bi = i; bt = t; side = (x - a[0]) * dy - (y - a[1]) * dx; }
      }
      var p = pts[bi], q = pts[bi + 1], h = lerp(p[2], q[2], bt), right = side > 0;
      var w = right ? lerp(p[4] || wr, q[4] || wr, bt) : lerp(p[3] || wl, q[3] || wl, bt);
      var u = Math.sqrt(best) / w, kind = right ? kr : kl;
      return h * (kind === "r" ? 1 - smooth(0, 1, u) : kind === "x" ? Math.exp(-u) : Math.exp(-u * u));
    };
  }

  // Distance from (x, y) to the segment a-b.
  function segDist(x, y, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
    var t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), qx = ax + dx * t - x, qy = ay + dy * t - y;
    return Math.sqrt(qx * qx + qy * qy);
  }

  // Length of fn(0..1).
  function span(fn, steps) {
    var len = 0, a = fn(0);
    for (var n = 1; n <= steps; n++) {
      var b = fn(n / steps);
      len += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]) + (b[2] - a[2]) * (b[2] - a[2]));
      a = b;
    }
    return len;
  }

  // Terrain points: candidates on a low-discrepancy sequence over the unit square, kept with
  // probability sample(u, v) -> { p: [x, y, z], role, keep }. Each role's list stays in sequence
  // order, so taking the first n of every list is an even thinning of the whole: finish() hands
  // each list its share of whatever points the line work leaves.
  function terrain(B, want, sample) {
    var lists = {}, order = [], got = 0, k;
    for (k = 0; k < want * 12 && got < want; k++) {
      var s = sample(frac(0.5 + k * 0.7548776662), frac(0.5 + k * 0.5698402910));
      if (!s || B.rand() > s.keep) continue;
      if (!lists[s.role]) { lists[s.role] = []; order.push(s.role); }
      lists[s.role].push(s.p);
      got++;
    }
    order.forEach(function (role) {
      var list = lists[role];
      B.fill(list.length, role, function (n) { return list[Math.min(list.length - 1, n)]; });
    });
  }

  // Terrain as scan lines: rows across the model, each a chain of points joined in the colour
  // of the ground under it, so the relief reads as stacked profiles. inside(u, v, k) is a cheap
  // test (k: column index, to thin the sea); sample(u, v, k) -> { p, role, sea } or { skip } (no
  // point here, the row's line runs on to the next). The number of
  // rows grows until the points would pass budget; columns per row = rows * ratio.
  function scan(B, budget, ratio, inside, sample) {
    function count(nr) {
      var nc = Math.round(nr * ratio), c = 0, r, k;
      for (r = 0; r < nr; r++) for (k = 0; k <= nc; k++) if (inside(k / nc, (r + 0.5) / nr, k)) c++;
      return c;
    }
    var nr = 10;
    while (nr < 300 && count(nr + 2) <= budget) nr += 2;
    var nc = Math.round(nr * ratio), r, k;
    for (r = 0; r < nr; r++) {
      var prev = -1, prevS = null;
      for (k = 0; k <= nc; k++) {
        var u = k / nc, v = (r + 0.5) / nr;
        if (!inside(u, v, k)) { if (!(prevS && prevS.sea)) prev = -1; continue; }
        var s = sample(u, v, k);
        if (s.skip) continue;
        var idx = B.pt(s.p[0], s.p[1], s.p[2], s.role);
        if (prev >= 0 && !!s.sea === !!prevS.sea) B.lines.push(prev, idx, s.sea ? s.role : prevS.sea ? s.role : s.p[1] >= prevS.p[1] ? s.role : prevS.role);
        prev = idx; prevS = s;
      }
    }
  }

  // The trail's waypoints (after figure.js buildPct): trail mile, latitude, longitude, feet.
  var PCT = [
    [0, 32.59, -116.47, 2900], [42, 32.87, -116.42, 5900], [110, 33.28, -116.64, 3000],
    [179, 33.76, -116.68, 8100], [209, 33.93, -116.69, 1400], [266, 34.30, -116.83, 7000],
    [342, 34.31, -117.47, 3000], [369, 34.38, -117.73, 7400], [454, 34.49, -118.32, 2500],
    [566, 35.10, -118.29, 3800], [652, 35.66, -118.03, 5200], [702, 36.02, -118.13, 6100],
    [766, 36.56, -118.35, 10700], [779, 36.69, -118.37, 13100], [838, 37.11, -118.67, 11900],
    [906, 37.62, -119.07, 7600], [942, 37.88, -119.36, 8600], [1017, 38.33, -119.64, 10500],
    [1090, 38.83, -120.04, 7400], [1197, 39.57, -120.64, 4200], [1287, 40.01, -121.25, 2300],
    [1352, 40.44, -121.40, 5600], [1418, 41.01, -121.65, 3000], [1501, 41.17, -122.31, 2200],
    [1600, 41.39, -122.95, 5900], [1656, 41.84, -123.20, 1400], [1690, 42.00, -122.95, 6000],
    [1718, 42.10, -122.62, 4300], [1828, 42.90, -122.14, 6200], [1985, 44.26, -121.81, 5300],
    [2001, 44.42, -121.85, 4800], [2107, 45.33, -121.71, 6000], [2147, 45.66, -121.90, 200],
    [2295, 46.64, -121.38, 4400], [2390, 47.42, -121.41, 3000], [2462, 47.75, -121.09, 4100],
    [2589, 48.52, -120.74, 4900], [2650, 49.00, -120.80, 4300]
  ];
  var MILES = 2650, LIT = 1000, ORE = 1690;
  var PCT_CURVE = U.spline(PCT.map(function (w) { return [w[2], w[1], w[3]]; }));
  // [lon, lat, feet] at a trail mile (feet from the waypoints, for the part beyond California)
  function pctAt(m) {
    m = clamp(m, 0, MILES);
    var k = 1, last = PCT.length - 1;
    while (k < last && PCT[k][0] < m) k++;
    return PCT_CURVE((k - 1 + (m - PCT[k - 1][0]) / (PCT[k][0] - PCT[k - 1][0])) / last);
  }
  // Places to name when the pointer comes near (miles rounded as the trail's guides give them).
  var PLACES = [[0, "CAMPO"], [179, "IDYLLWILD"], [342, "CAJON PASS"], [454, "AGUA DULCE"],
    [702, "KENNEDY MEADOWS"], [779, "FORESTER PASS"], [942, "TUOLUMNE MEADOWS"], [1017, "SONORA PASS"],
    [1092, "TAHOE"], [1352, "LASSEN"], [1501, "CASTLE CRAGS"], [1690, "OREGON BORDER"],
    [2147, "CASCADE LOCKS"], [2650, "CANADA"]];

  /* ============================================================
     A. pct-west: California in raised relief, the trail on it
     ============================================================ */

  var CSQ = Math.cos(37.3 * DEG);             // degrees of longitude to degrees of latitude
  function cp(rows) {                          // [lat, lon, ...] -> plane [lon * CSQ, lat, ...]
    return rows.map(function (r) { return [r[1] * CSQ, r[0], r[2], r[3], r[4]]; });
  }

  // The state outline, clockwise from the Oregon line at the coast: down the Pacific shore,
  // along the Mexican line, up the Colorado River, the Nevada diagonal to Lake Tahoe, north on
  // 120 W and back west on 42 N.
  var SHORE = [
    [42.00, -124.21], [41.75, -124.20], [41.45, -124.07], [41.06, -124.14], [40.80, -124.19],
    [40.60, -124.37], [40.44, -124.41], [40.25, -124.35], [40.02, -124.07], [39.72, -123.83],
    [39.43, -123.81], [39.10, -123.70], [38.95, -123.73], [38.70, -123.44], [38.45, -123.12],
    [38.30, -123.04], [38.15, -122.95], [38.00, -123.02], [38.03, -122.90], [37.90, -122.68],
    [37.82, -122.53], [37.78, -122.51], [37.60, -122.50], [37.47, -122.45], [37.25, -122.41],
    [37.10, -122.30], [36.97, -122.03], [36.95, -121.90], [36.85, -121.80], [36.70, -121.81],
    [36.61, -121.89], [36.63, -121.93], [36.55, -121.95], [36.40, -121.90], [36.25, -121.80],
    [36.00, -121.50], [35.80, -121.33], [35.66, -121.28], [35.45, -120.98], [35.37, -120.87],
    [35.17, -120.75], [34.90, -120.65], [34.58, -120.65], [34.45, -120.47], [34.47, -120.20],
    [34.41, -119.70], [34.28, -119.30], [34.10, -119.10], [34.04, -118.80], [34.01, -118.50],
    [33.90, -118.42], [33.80, -118.39], [33.74, -118.41], [33.71, -118.30], [33.75, -118.20],
    [33.65, -118.00], [33.60, -117.88], [33.46, -117.70], [33.20, -117.39], [32.95, -117.27],
    [32.85, -117.27], [32.75, -117.25], [32.68, -117.24], [32.53, -117.12]
  ];
  var LANDLINE = [
    [32.72, -114.72], [33.05, -114.48], [33.40, -114.62], [33.61, -114.52], [34.00, -114.43],
    [34.15, -114.29], [34.48, -114.36], [34.84, -114.61], [35.00, -114.63], [39.00, -120.00],
    [42.00, -120.00]
  ];
  var OUTLINE = SHORE.concat(LANDLINE).map(function (q) { return [q[1] * CSQ, q[0]]; });
  // The same outline pushed out to sea, for the real grid: there the grid's own water decides
  // the shore, and the polygon only supplies the political lines.
  var OUTLINE_SEA = [[42.0, -124.7]].concat(SHORE.slice(1, -1).map(function (q) { return [q[0] - 0.2, q[1] - 0.3]; }),
    [[32.53, -117.5]], [SHORE[SHORE.length - 1]], LANDLINE).map(function (q) { return [q[1] * CSQ, q[0]]; });
  // Bays and lakes, as polygons [lat, lon].
  var BAY = [[37.81, -122.48], [37.80, -122.39], [37.70, -122.37], [37.60, -122.35], [37.50, -122.22],
    [37.45, -122.10], [37.50, -122.07], [37.62, -122.15], [37.75, -122.22], [37.85, -122.30],
    [37.93, -122.36], [38.03, -122.39], [38.10, -122.30], [38.06, -122.17], [38.08, -121.95],
    [38.04, -121.88], [38.02, -122.12], [38.00, -122.33], [37.95, -122.46], [37.86, -122.47]];
  function ellipse(lat, lon, rlat, rlon, tilt) {
    var out = [], a, ca = Math.cos(tilt || 0), sa = Math.sin(tilt || 0);
    for (a = 0; a < 12; a++) {
      var u = Math.cos(a / 12 * TAU) * rlon * CSQ, v = Math.sin(a / 12 * TAU) * rlat;
      out.push([lat + (u * sa + v * ca), lon + (u * ca - v * sa) / CSQ]);
    }
    return out;
  }
  var WATERS_CA = [BAY,
    ellipse(39.09, -120.04, 0.11, 0.07),                            // Lake Tahoe
    ellipse(38.01, -119.03, 0.06, 0.08),                            // Mono Lake
    ellipse(33.31, -115.84, 0.23, 0.06, -0.72),                     // Salton Sea
    ellipse(39.05, -122.79, 0.10, 0.03, -0.75),                     // Clear Lake
    ellipse(40.77, -122.33, 0.06, 0.06)                             // Shasta Lake
  ].map(function (poly) { return poly.map(function (q) { return [q[1] * CSQ, q[0]]; }); });

  function inPoly(poly, x, y) {
    var c = false, i, j;
    for (i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  // The divide between the wet west and the dry east: Peninsular, San Bernardino and San
  // Gabriel Mountains, Tehachapi, the Sierra crest, the Cascades.
  var spineCA = table([
    [32.5, -116.4], [33.8, -116.72], [34.1, -116.85], [34.3, -117.6], [34.45, -118.3], [34.85, -118.85],
    [35.2, -118.5], [35.6, -118.15], [35.95, -118.05], [36.3, -118.18], [36.58, -118.29], [37.2, -118.75],
    [37.75, -119.25], [38.33, -119.64], [39.1, -120.2], [39.9, -120.8], [40.49, -121.45], [41.41, -121.9],
    [42.1, -122.0]
  ]);
  // feet of the dry country east of it: Colorado Desert, Mojave, Owens and Basin, Modoc
  var plateauCA = table([[32.5, 400], [33.9, 600], [34.3, 2800], [35.6, 3000], [36.2, 3600], [37.0, 4300],
    [40.0, 4400], [42.1, 4300]]);

  // Ranges along their real axes: [lat, lon, crest kft], widths in degrees of latitude.
  var RANGES_CA = [
    ridge(cp([[35.3, -118.4, 5.5], [35.6, -118.15, 7.5], [35.95, -118.05, 9.0], [36.3, -118.18, 12.5],
      [36.58, -118.29, 14.5], [36.9, -118.45, 13.6], [37.2, -118.75, 13.2], [37.5, -119.0, 12.6],
      [37.75, -119.25, 12.6], [38.0, -119.45, 11.6], [38.33, -119.64, 11.2], [38.7, -119.95, 10.0],
      [39.1, -120.2, 9.0], [39.5, -120.45, 8.2], [39.9, -120.8, 7.2], [40.3, -121.2, 6.0]]), 0.95, 0.11, "r", "g"),
    ridge(cp([[36.3, -117.85, 6.5], [36.7, -118.0, 10.0], [37.2, -118.15, 11.0], [37.63, -118.26, 14.2],
      [37.9, -118.3, 10.0], [38.15, -118.4, 6.0]]), 0.07, 0.07, "g", "g"),                          // White-Inyo
    ridge(cp([[35.7, -117.2, 5.5], [36.17, -117.09, 11.0], [36.6, -117.25, 7.0]]), 0.06, 0.06, "g", "g"),  // Panamint
    ridge(cp([[32.55, -116.3, 4.5], [32.9, -116.5, 6.0], [33.36, -116.8, 5.5], [33.55, -116.55, 7.0],
      [33.81, -116.68, 8.5], [33.95, -116.72, 3.0]]), 0.4, 0.11, "r", "g"),                          // Peninsular
    ridge(cp([[33.45, -117.35, 3.0], [33.71, -117.53, 5.6], [33.9, -117.66, 2.0]]), 0.07, 0.07, "g", "g"), // Santa Ana Mts
    ridge(cp([[34.05, -116.5, 5.0], [34.1, -116.83, 9.5], [34.2, -117.15, 7.0], [34.22, -117.35, 6.0],
      [34.29, -117.65, 8.5], [34.33, -118.0, 7.0], [34.4, -118.35, 5.0]]), 0.1, 0.12, "g", "g"),       // San Bernardino, San Gabriel
    ridge(cp([[34.5, -118.5, 4.5], [34.85, -118.85, 7.0], [35.05, -118.7, 6.5], [35.3, -118.45, 6.5]]), 0.11, 0.11, "g", "g"), // Tehachapi
    ridge(cp([[34.85, -119.0, 7.5], [34.75, -119.4, 7.0], [34.85, -119.85, 6.0], [34.95, -120.25, 3.5]]), 0.12, 0.12, "g", "g"), // San Emigdio, San Rafael
    ridge(cp([[34.5, -120.3, 3.5], [34.5, -119.8, 4.0], [34.45, -119.3, 5.0], [34.38, -119.05, 3.0]]), 0.06, 0.06, "g", "g"), // Santa Ynez, Topatopa
    ridge(cp([[34.05, -119.0, 2.6], [34.1, -118.6, 2.6], [34.12, -118.33, 1.4]]), 0.045, 0.045, "g", "g"), // Santa Monica Mts
    ridge(cp([[35.4, -120.75, 3.0], [35.9, -121.25, 5.0], [36.3, -121.75, 4.6], [36.5, -121.85, 3.0]]), 0.11, 0.11, "g", "g"), // Santa Lucia
    ridge(cp([[35.3, -120.1, 3.0], [35.9, -120.5, 4.0], [36.5, -121.0, 4.6], [37.0, -121.4, 3.6],
      [37.34, -121.64, 4.3], [37.6, -121.8, 3.4], [37.88, -121.91, 3.8], [38.05, -122.0, 1.2]]), 0.14, 0.14, "g", "g"), // Diablo, Gabilan
    ridge(cp([[35.1, -119.45, 3.5], [35.6, -120.0, 3.5]]), 0.08, 0.08, "g", "g"),                  // Temblor
    ridge(cp([[36.95, -121.85, 2.8], [37.3, -122.15, 3.2], [37.6, -122.42, 1.4]]), 0.07, 0.07, "g", "g"),  // Santa Cruz Mts
    ridge(cp([[38.2, -122.6, 1.5], [38.5, -122.72, 3.6], [38.8, -122.75, 4.5], [39.2, -122.85, 5.6],
      [39.6, -122.95, 6.6], [40.0, -123.0, 7.0], [40.4, -123.2, 6.2]]), 0.18, 0.16, "g", "g"),       // northern Coast Ranges
    ridge(cp([[38.6, -123.2, 2.0], [39.4, -123.5, 3.0], [40.0, -123.85, 4.0], [40.3, -124.1, 3.8]]), 0.1, 0.1, "g", "g"),  // coastal belt, King Range
    ridge(cp([[40.5, -123.2, 6.0], [40.9, -123.0, 8.6], [41.2, -122.8, 7.5], [41.5, -123.1, 7.0],
      [41.8, -123.4, 6.5], [42.05, -123.6, 5.5]]), 0.26, 0.26, "g", "g"),                            // Klamath, Trinity Alps
    ridge(cp([[41.95, -123.5, 5.0], [42.02, -122.8, 6.0]]), 0.09, 0.09, "g", "g"),                 // Siskiyous
    ridge(cp([[40.2, -121.3, 5.5], [40.8, -121.6, 5.0], [41.3, -121.95, 5.5], [42.05, -122.1, 5.5]]), 0.28, 0.22, "g", "g"), // Cascades
    ridge(cp([[41.1, -120.2, 7.5], [41.6, -120.25, 8.6], [42.05, -120.25, 7.5]]), 0.07, 0.07, "g", "g")   // Warner Mts
  ];
  var CONES_CA = [[41.41, -122.19, 14.18, 0.27], [40.49, -121.51, 10.46, 0.15], [33.81, -116.68, 10.83, 0.1],
    [34.10, -116.83, 11.5, 0.1], [34.29, -117.65, 10.06, 0.08], [37.88, -121.91, 3.85, 0.07],
    [36.58, -118.29, 14.5, 0.08], [37.63, -118.26, 14.25, 0.06], [41.61, -121.55, 7.9, 0.22]]
    .map(function (c) { return [c[1] * CSQ, c[0], c[2], c[3]]; });

  function gaussAlong(x, y, ax, ay, bx, by, w) { var d = segDist(x, y, ax, ay, bx, by) / w; return Math.exp(-d * d); }

  // Elevation in feet, or null over the sea and SF Bay. From the real grid (NOAA ETOPO1 at
  // 0.05 degrees, pct-elev.js) when it is loaded; else from the hand model below.
  function elev(lat, lon) {
    var G = window.PCT_ELEV;
    if (!G || !G.at) return elevModel(lat, lon);
    var m = G.at(lat, lon);
    return m === null ? null : m * 3.281;
  }

  // The hand model, kept as the fallback: a base (wet lowlands west of the divide, dry plateau
  // east of it), basins cut below it, ranges along their axes, volcano cones, a little roughness.
  function elevModel(lat, lon) {
    var x = lon * CSQ, y = lat, i;
    var east = smooth(-0.05, 0.25, (lon - spineCA(lat)) * CSQ);
    var base = 120 + plateauCA(lat) * east;
    // Colorado River lowland, Salton Trough, Death Valley, Owens Valley floor
    base -= 1800 * east * smooth(-115.7, -114.6, lon) * (1 - smooth(34.6, 35.2, lat));
    base -= 1100 * gaussAlong(x, y, -116.45 * CSQ, 33.95, -115.35 * CSQ, 32.6, 0.22);
    base -= 3500 * gaussAlong(x, y, -116.85 * CSQ, 36.0, -117.15 * CSQ, 36.8, 0.07);
    // Mojave and Basin ranges: scattered, northwest-trending bumps on the dry plateau
    var dry = east * smooth(34.4, 35.0, lat) * (1 - smooth(38.2, 39.0, lat)) * smooth(0.2, 0.5, (lon - spineCA(lat)) * CSQ);
    if (dry > 0) base += 2600 * dry * Math.pow(Math.max(0, vnoise(x * 4.2 + y * 1.6, y * 2.2 - x * 0.8)), 1.5);
    var top = 0, n = 1 + 0.12 * fbm(x * 3.1, y * 3.1);
    for (i = 0; i < RANGES_CA.length; i++) top = Math.max(top, RANGES_CA[i](x, y) * n * 1000);
    for (i = 0; i < CONES_CA.length; i++) {
      var c = CONES_CA[i], r = Math.sqrt((x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1])) / c[3];
      if (r < 1) top = Math.max(top, c[2] * 1000 * Math.pow(1 - r, 1.5));
    }
    var e = Math.max(base, top);
    e += (40 + 0.04 * e) * fbm(x * 6, y * 6);
    return Math.max(e, -280);
  }
  function waterAt(lat, lon) {
    var x = lon * CSQ;
    for (var i = 0; i < WATERS_CA.length; i++) if (inPoly(WATERS_CA[i], x, lat)) return true;
    return false;
  }

  // Raised-relief colours: green lowlands, pale yellow, orange, red-brown, snow; the deserts
  // in sand and orange, the irrigated Imperial and Coachella valleys green.
  function caRole(lat, lon, ft) {
    var jit = 250 * vnoise(lon * 11, lat * 11), x = lon * CSQ;
    var desert = lon > spineCA(lat) - 0.05 && lat < 37.4;
    var farm = gaussAlong(x, lat, -116.35 * CSQ, 33.8, -115.4 * CSQ, 32.65, 0.16) > 0.5;
    if (ft > 10000 - (lat > 40 ? 1000 : 0) + jit) return SNOW;
    if (ft > 7000 + jit) return BROWN;
    if (ft > 4000 + jit) return ORANGE;
    if (desert && !(farm && ft < 600)) return SAND;
    if (ft > 2000 + jit) return SAND;
    if (ft > 500 + jit * 0.5) return SAGE;
    return FOREST;
  }

  function buildWest(B) {
    var K = 0.225, HS = 0.03, LAT0 = 38.3, LON0 = -119.4, real = !!(window.PCT_ELEV && window.PCT_ELEV.at);
    var STEEP = 3500;                         // feet between row neighbours past which no line is drawn
    function xyz(lat, lon, ft, lift) {
      return [(lon - LON0) * CSQ * K, Math.max(0, ft || 0) * HS / 1000 + (lift || 0), -(lat - LAT0) * K];
    }
    // land in California: inside the state's lines, not sea (grid), not a lake
    function onCA(lat, lon) {
      if (!inPoly(real ? OUTLINE_SEA : OUTLINE, lon * CSQ, lat)) return false;
      return !(real && elev(lat, lon) === null) && !waterAt(lat, lon);
    }
    function trail(m, lift) {
      var q = pctAt(m), ft = real || m <= ORE ? elev(q[1], q[0]) : q[2] * 0.75;
      return xyz(q[1], q[0], ft === null ? 0 : ft, lift);
    }

    // the first 1,000 miles: a band of three lines, so it reads as a road on the map
    [[0, 0.016], [0.006, 0.012], [-0.006, 0.012]].forEach(function (o, k) {
      var f = function (t) { var p = trail(t * LIT, o[1]); return [p[0] + o[0], p[1], p[2] + (k ? o[0] : 0)]; };
      B.path(f, span(f, 300), ACCENT, { dense: k ? 1.6 : 2.6 });
    });
    // the rest, to Oregon on the relief, and on to Canada as a thinner line
    var mid = function (t) { return trail(LIT + t * (ORE - LIT), 0.014); };
    B.path(mid, span(mid, 200), INK, { dense: 1.7 });
    var north = function (t) { return trail(ORE + t * (MILES - ORE), 0.014); };
    B.path(north, span(north, 200), INK, { dense: 1.1 });

    // a pin at mile 1,000
    var pin = trail(LIT, 0.016), top = [pin[0], pin[1] + 0.13, pin[2]];
    B.seg(pin, top, HIGH, { min: 5 });
    B.circle(top, [1, 0, 0], [0, 1, 0], 0.024, HIGH, { min: 10 });
    B.marks.push({ i: B.pt(top[0], top[1], top[2], HIGH), text: "MILE 1,000 · ABOUT 38%", hover: true });
    // hover labels along the trail
    PLACES.forEach(function (pl) {
      var p = trail(pl[0], 0.016), label = "MILE " + (pl[0] >= 1000 ? Math.floor(pl[0] / 1000) + "," + ("00" + pl[0] % 1000).slice(-3) : pl[0]) + " · " + pl[1];
      B.marks.push({ i: B.pt(p[0], p[1], p[2], pl[0] <= LIT ? ACCENT : INK), text: label, hover: true });
    });

    // the traveller: along the lit miles and back, slowly
    B.flow(Math.max(6, Math.round(10 * B.d)), HIGH, 0.016, function (t, n) {
      var u = t < 0.5 ? smooth(0, 0.5, t) : 1 - smooth(0.5, 1, t);
      var q = trail(u * LIT, 0.034), j = disk(n, 0.012);
      return [q[0] + j[0], q[1], q[2] + j[1]];
    }, function () { return 0; });

    // the state's land borders as dots
    var land = [SHORE[SHORE.length - 1]].concat(LANDLINE, [SHORE[0]]).map(function (q) { return xyz(q[0], q[1], elev(q[0], q[1]), 0.004); });
    B.path(U.along(land), span(U.along(land), 400), FAINT, { dots: true, dense: 0.8 });

    // the shore: from the grid, every fine-lattice land point next to the sea; else the outline
    var ws = 0.035 * Math.sqrt(Math.max(1, 1.625 / B.d)), wy, wx;
    if (real) {
      var d = ws * 0.5;
      for (wy = 32.5; wy < 42.0; wy += ws) {
        for (wx = -124.6; wx < -117.0; wx += ws / CSQ) {
          if (!inPoly(OUTLINE_SEA, wx * CSQ, wy) || elev(wy, wx) === null) continue;
          if (elev(wy + d, wx) === null || elev(wy - d, wx) === null || elev(wy, wx + d / CSQ) === null || elev(wy, wx - d / CSQ) === null) {
            var sp3 = xyz(wy, wx, 0, 0.003);
            B.pt(sp3[0], sp3[1], sp3[2], WATER);
          }
        }
      }
    } else {
      var shore = SHORE.map(function (q) { return xyz(q[0], q[1], 0, 0.002); });
      B.path(U.along(shore), span(U.along(shore), 400), WATER, { dense: 1.0 });
    }

    // bays and lakes: water points on a fine lattice (SF Bay from the grid's water)
    var LAKE_FT = [0, 6225, 6380, -230, 1330, 1070];          // bay, Tahoe, Mono, Salton, Clear, Shasta Lake
    for (wy = 32.9; wy < 41; wy += ws) {
      for (wx = -123.0; wx < -115.4; wx += ws / CSQ) {
        var k, lake = -1;
        if (real && wy > 37.42 && wy < 38.3 && wx > -122.49 && wx < -121.3 && elev(wy, wx) === null) lake = 0;
        for (k = real ? 1 : 0; k < WATERS_CA.length && lake < 0; k++) if (inPoly(WATERS_CA[k], wx * CSQ, wy)) lake = k;
        if (lake < 0) continue;
        var wp3 = xyz(wy, wx, LAKE_FT[lake], 0.003);
        B.pt(wp3[0], wp3[1], wp3[2], WATER);
      }
    }

    // beyond California: the trail's corridor as faint relief (it takes what the grid leaves)
    B.fill(1, FAINT, function (n, of) {
      var m = ORE + 20 + (MILES - ORE - 20) * (n + 0.5) / of, q = pctAt(m), j = disk(n, 0.5);
      var la = q[1] + j[1] * 0.7, lo = q[0] + j[0] / CSQ * 0.7, ft = real ? elev(la, lo) : 0;
      return xyz(la, lo, ft === null ? 0 : ft, 0);
    });

    // the relief: a regular triangular grid of points over the state, spaced to fill what is
    // left, each point joined to its neighbours (in the row and the row below) in the colour of
    // the ground, so the surface reads as solid; no joins across steep steps, so the steep faces
    // read as relief rather than hatching
    var room = Math.max(0, Math.round(B.d * 3200) - B.role.length - Math.round(380 * B.d / 1.6));
    function grid(s, fn) {
      var c = 0, r = 0, la, lo, k, dl = s / CSQ, below = null;
      for (la = 32.53 + s * 0.4; la < 42.0; la += s * 0.866, r++) {
        var row = [];
        for (k = 0, lo = -124.45 + (r % 2) * dl / 2; lo < -114.1; lo += dl, k++) {
          if (!onCA(la, lo)) { row.push(null); continue; }
          c++;
          row.push(fn ? fn(la, lo, row[k - 1] || null, below ? below[k - 1 + r % 2] || null : null, below ? below[k + r % 2] || null : null) : 1);
        }
        below = row;
      }
      return c;
    }
    var s0 = 0.03, s1 = 1.2, it;
    for (it = 0; it < 18; it++) { var sm = (s0 + s1) / 2; if (grid(sm) > room) s0 = sm; else s1 = sm; }
    grid(s1, function (la, lo) {
      var ft = elev(la, lo), p = xyz(la, lo, ft, 0), role = caRole(la, lo, ft), me = { i: B.pt(p[0], p[1], p[2], role), ft: ft, role: role };
      for (var a = 2; a < arguments.length; a++) {
        var o = arguments[a];
        if (o && Math.abs(o.ft - ft) < STEEP) B.lines.push(o.i, me.i, o.ft < ft ? o.role : role);
      }
      return me;
    });
  }

    F.register({ slug: "pct-west", build: buildWest, seed: 301, bake: { yaw: -0.2, center: false },
      view: { rest: 45, min: 35, max: 65 }, push: 0, palette: WEST_PALETTE });
  })();
})();
