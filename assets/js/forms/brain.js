/* Figure form for the Experience landscape's card for "Second brain" (assets/js/xp-landscape.js),
   registered with Figure.register like the other files in this folder. Loads after
   assets/js/figure.js on experience.html (front matter `scripts`).

     brain     A pink brain with AI sparkles round it. Each hemisphere's outline, its folds, the
               groove between the halves and the cerebellum's ridges, over a network of
               twinkling nodes joined by thin edges; a stem below. On the ground: three
               plain-file cards and a laptop. Signals rise from the files up dotted cables into
               the brain, pulses hop node to node, commands run down to the laptop, where a
               cursor types, and three four-point sparkles twinkle with a glint running round.

   Roles follow figure.js: INK the structure, ACCENT the entry's colour, HIGH the bright moving
   parts, FAINT the fill. */
(function () {
  "use strict";
  var F = window.Figure;
  if (!F || !F.register) return;

  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, spline = U.spline;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var GA = 2.399963;                                   // the golden angle

  var G = -0.85;                                       // the ground
  var CY = 0.36;                                       // the brain's middle height

  function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }
  function norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

  // A polyline through 3D points as fn(t) by arc length, and its length.
  function polyFn(pts) {
    var seg = [], len = 0, i;
    for (i = 0; i + 1 < pts.length; i++) { var s = dist(pts[i], pts[i + 1]); seg.push(s); len += s; }
    return { len: len, fn: function (t) {
      var d = t * len;
      for (var i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) {
          var u = seg[i] ? Math.max(0, Math.min(1, d / seg[i])) : 0, a = pts[i], b = pts[i + 1];
          return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
        }
        d -= seg[i];
      }
      return pts[pts.length - 1].slice();
    } };
  }

  // The brain's outer surface along a unit direction: front fuller than back, flat underneath,
  // and a dip along the top midline between the two hemispheres. +x is the front.
  function shell(u) {
    var ax = u[0] > 0 ? 0.74 : 0.68, ay = u[1] > 0 ? 0.46 : 0.3, az = 0.54;
    var y = u[1] * ay;
    y -= 0.1 * Math.exp(-u[2] * u[2] / 0.03) * Math.max(0, u[1]);          // the fissure
    if (u[1] < 0 && u[0] > -0.15) y -= 0.07 * Math.sin(Math.min(1, (u[0] + 0.15) / 0.85) * Math.PI) * -u[1];   // temporal lobes
    return [u[0] * ax, CY + y, u[2] * az];
  }
  var CB = [-0.48, CY - 0.27, 0.17], CBR = [0.21, 0.13, 0.17];         // the cerebellum's two halves

  // Folds on each hemisphere: [from yaw, from pitch, to yaw, to pitch, wiggle, waves] on the
  // shell (yaw 0 is the front, PI/2 the side; pitch PI/2 the top).
  var FOLDS = [
    [1.45, 1.25, 1.62, 0.05, 0.05, 5],          // the central fold, from the top down the side
    [0.85, 1.1, 1.05, 0.1, 0.045, 4],           // a frontal fold
    [0.45, 0.9, 0.7, -0.05, 0.04, 3],           // near the front
    [2.15, 1.15, 2.05, 0.1, 0.045, 4],          // a parietal fold
    [2.6, 0.85, 2.45, 0.05, 0.04, 3],           // toward the back
    [0.55, -0.25, 2.2, 0.05, 0.035, 6]          // the long fold along the side, low
  ];
  // AI sparkles round the brain: [centre, radius].
  var SPARKLES = [[[0.62, 0.98, 0.32], 0.13], [[-0.78, 0.9, -0.18], 0.08], [[0.9, 0.5, -0.42], 0.06]];

  function buildBrainB(B) {
    var i, j, k;
    var nodes = [];                                    // { p, side: -1 / 1, cb: cerebellum }

    // ---- the nodes: a jittered golden spiral over each shell ----
    var NN = 92;
    for (i = 0; i < NN; i++) {
      var uy = 1 - 2 * (i + 0.5) / NN, r = Math.sqrt(1 - uy * uy), a = i * GA;
      var u = norm([Math.cos(a) * r + (B.rand() - 0.5) * 0.1, uy + (B.rand() - 0.5) * 0.06, Math.sin(a) * r + (B.rand() - 0.5) * 0.1]);
      if (u[1] < -0.82) continue;                        // the flat underside stays open
      var sz = u[2] < 0 ? -1 : 1;
      if (Math.abs(u[2]) < 0.13) u = norm([u[0], u[1], sz * 0.13]);   // keep off the midline
      nodes.push({ p: shell(u), side: sz, cb: false });
    }
    [-1, 1].forEach(function (s) {
      var n = 9;
      for (var q = 0; q < n; q++) {
        var cy = 1 - 2 * (q + 0.5) / n, cr = Math.sqrt(1 - cy * cy), ca = q * GA + (s > 0 ? 0.6 : 0);
        if (cy > 0.55) continue;                         // its top is tucked under the brain
        nodes.push({ p: [CB[0] + Math.cos(ca) * cr * CBR[0], CB[1] + cy * CBR[1], s * CB[2] + Math.sin(ca) * cr * CBR[2]], side: s, cb: true });
      }
    });
    var M = nodes.length;

    // ---- the edges: each node to its three nearest on the same side ----
    var adj = [], seen = {}, edges = [];
    for (i = 0; i < M; i++) adj.push([]);
    function link(a, b) {
      var key = a < b ? a + "_" + b : b + "_" + a;
      if (seen[key] || a === b) return;
      seen[key] = true;
      edges.push([a, b]);
      adj[a].push(b); adj[b].push(a);
    }
    for (i = 0; i < M; i++) {
      var near = [];
      for (j = 0; j < M; j++) {
        if (j === i || nodes[j].side !== nodes[i].side) continue;
        if (nodes[i].cb !== nodes[j].cb && dist(nodes[i].p, nodes[j].p) > 0.3) continue;
        near.push([dist(nodes[i].p, nodes[j].p), j]);
      }
      near.sort(function (x, y) { return x[0] - y[0]; });
      for (k = 0; k < Math.min(3, near.length); k++) link(i, near[k][1]);
    }
    // a few bridges across the middle, low down where the hemispheres join
    var cross = [];
    for (i = 0; i < M; i++) for (j = i + 1; j < M; j++) {
      if (nodes[i].side === nodes[j].side || nodes[i].cb || nodes[j].cb) continue;
      if (nodes[i].p[1] > CY + 0.25 || nodes[j].p[1] > CY + 0.25) continue;
      cross.push([dist(nodes[i].p, nodes[j].p), i, j]);
    }
    cross.sort(function (x, y) { return x[0] - y[0]; });
    for (k = 0; k < Math.min(4, cross.length); k++) link(cross[k][1], cross[k][2]);

    // ---- the brain's own shape, in its colour: each hemisphere's outline, the folds, the
    // groove between the halves and the cerebellum's ridges. Drawn first, so they survive a
    // small point budget. ----
    function onShell(u, lift) { var s = shell(norm(u)), k = lift || 1.015; return [s[0] * k, CY + (s[1] - CY) * k, s[2] * k]; }
    [-1, 1].forEach(function (s) {
      // the outline: the hemisphere's edge, seen from the side, over the top and round the front
      B.path(function (t) {
        var a = -0.55 + t * (TAU - 1.1);                  // leaves the flat underside open
        return onShell([Math.cos(a), Math.sin(a), s * 0.16], 1.0);
      }, 3.4, ACCENT, { dense: 1.3 });
      // folds: wavy curves across the surface, from the top toward the side
      FOLDS.forEach(function (f, n) {
        B.path(function (t) {
          var a = f[0] + (f[2] - f[0]) * t, b = f[1] + (f[3] - f[1]) * t;
          var w = f[4] * Math.sin(t * Math.PI * f[5]);
          var u = [Math.cos(a) * Math.cos(b) + w, Math.sin(b), s * Math.abs(Math.sin(a)) * Math.cos(b) + w * 0.5];
          return onShell(u);
        }, 1.2, ACCENT, { dense: 1.1 });
      });
      // the cerebellum's ridges
      for (var q = 0; q < 3; q++) {
        var cy = CB[1] + (q - 1) * CBR[1] * 0.55;
        B.path(function (t) {
          var a = Math.PI * 0.15 + t * Math.PI * 1.3, rr = Math.sqrt(Math.max(0, 1 - Math.pow((cy - CB[1]) / CBR[1], 2)));
          return [CB[0] + Math.cos(a) * CBR[0] * rr * 1.02, cy, s * CB[2] + Math.sin(a) * CBR[2] * rr * 1.02 * s];
        }, 0.5, ACCENT, { dense: 1 });
      }
    });
    // the groove between the hemispheres, front to back over the top
    B.path(function (t) { var a = 0.15 + t * (Math.PI - 0.3); return onShell([Math.cos(a), Math.sin(a), 0.0001], 0.985); }, 1.8, ACCENT, { dense: 0.9 });

    // ---- the network inside it: pink nodes that twinkle, joined by thin edges ----
    for (i = 0; i < M; i++) {
      var p = nodes[i].p;
      B.pt(p[0], p[1], p[2], ACCENT, 0.05 + B.rand() * 0.9);
    }
    for (k = 0; k < edges.length; k++) {
      var na = nodes[edges[k][0]], nb = nodes[edges[k][1]];
      var lit = (na.p[1] > CY - 0.05 && nb.p[1] > CY - 0.05) || (na.cb && nb.cb);
      B.seg(na.p, nb.p, lit ? ACCENT : FAINT, { dense: 0.3, min: 2 });
    }

    // ---- AI sparkles: four-point stars, crossed so they read from any side, twinkling ----
    SPARKLES.forEach(function (sp, n) {
      var c = sp[0], r = sp[1];
      [[[1, 0, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 0]]].forEach(function (pl, m) {
        var u = pl[0], v = pl[1];
        function at(t) {
          var a = t * TAU, ca = Math.cos(a), sa = Math.sin(a);
          var x = (ca < 0 ? -1 : 1) * Math.pow(Math.abs(ca), 3) * r, y = (sa < 0 ? -1 : 1) * Math.pow(Math.abs(sa), 3) * r;
          return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y];
        }
        B.path(at, r * 4.6, m === 0 ? ACCENT : FAINT, { closed: true, dense: 1.4, min: 24, pulse: function (t) { return (t + n * 0.31) % 1; } });
        if (m === 0) B.flow(Math.max(2, Math.round(4 * B.d)), HIGH, 0.18 + n * 0.05, at, function (k, nn) { return k / nn * 0.08 + n * 0.37; });
      });
      B.pt(c[0], c[1], c[2], HIGH, 0.5);
      B.fill(r * 1.2, ACCENT, function () {                          // its glow, packed toward the middle
        var a = B.rand() * TAU, q = Math.pow(B.rand(), 1.8) * r * 0.45;
        return [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2] + (B.rand() - 0.5) * q];
      });
    });

    // the stem, out of the underside toward the laptop
    var stemTop = [-0.16, CY - 0.2, 0], stemBot = [-0.1, CY - 0.62, 0.02];
    B.seg(stemTop, stemBot, INK, { dense: 0.9 });
    B.seg([stemTop[0] + 0.06, stemTop[1], 0], [stemBot[0] + 0.05, stemBot[1] + 0.04, 0.02], FAINT, { dense: 0.6 });

    function nearestNode(q, lowOnly) {
      var best = 0, bd = Infinity;
      for (var n = 0; n < M; n++) {
        if (lowOnly && (nodes[n].cb || nodes[n].p[1] > CY)) continue;
        var dd = dist(nodes[n].p, q);
        if (dd < bd) { bd = dd; best = n; }
      }
      return best;
    }

    // ---- the files: plain-text cards standing on the ground ----
    var CW = 0.28, CH = 0.36, EAR = 0.07;
    function card(cx, cz, yaw, titleRole) {
      var ux = [Math.cos(yaw), 0, -Math.sin(yaw)], nz = [Math.sin(yaw), 0, Math.cos(yaw)], lean = 0.12;
      var up = [-nz[0] * Math.sin(lean), Math.cos(lean), -nz[2] * Math.sin(lean)];
      function P(x, y, off) {
        return [cx + ux[0] * x + up[0] * y + nz[0] * off, G + up[1] * y, cz + ux[2] * x + up[2] * y + nz[2] * off];
      }
      var h = CH, w2 = CW / 2;
      var front = [P(-w2, 0, 0), P(w2, 0, 0), P(w2, h - EAR, 0), P(w2 - EAR, h, 0), P(-w2, h, 0)];
      B.poly(front, INK, true, { dense: 1.1 });
      B.poly([P(w2 - EAR, h, 0.004), P(w2 - EAR, h - EAR, 0.004), P(w2, h - EAR, 0.004)], INK, false);
      var back = [P(-w2, 0, -0.03), P(w2, 0, -0.03), P(w2, h - EAR, -0.03), P(w2 - EAR, h, -0.03), P(-w2, h, -0.03)];
      B.poly(back, FAINT, true, { dense: 0.5 });
      [0.07, 0.13, 0.19, 0.25].forEach(function (y, n) {             // lines of text
        var x1 = n === 0 ? 0.02 : [0, 0, 0.09, 0.04][n];
        B.seg(P(-w2 + 0.045, h - 0.04 - y, 0.004), P(w2 - 0.045 - x1, h - 0.04 - y, 0.004), n === 0 ? titleRole : FAINT, { dense: 0.9 });
      });
      B.fill(0.35, FAINT, function () { return P((B.rand() - 0.5) * (CW - 0.03), 0.015 + B.rand() * (h - EAR - 0.02), -0.002); });
      return P(0, h + 0.02, 0);                                        // where its cable leaves
    }

    // ---- the laptop, open, facing the front of the stage ----
    var LX = 0.08, LZ = 0.42, LW = 0.62, LD = 0.4, LT = 0.035, SH = 0.4, tilt = 0.24;
    var hz = LZ - LD / 2;                                                // the hinge line
    B.box(LX - LW / 2, G, LZ - LD / 2, LX + LW / 2, G + LT, LZ + LD / 2, INK, { dense: 0.9 });
    for (i = 0; i < 4; i++) for (j = 0; j < 11; j++) {                   // the keys
      B.pt(LX - LW / 2 + 0.07 + j * (LW - 0.14) / 10, G + LT + 0.002, hz + 0.05 + i * 0.045, FAINT);
    }
    B.poly([[LX - 0.08, G + LT + 0.002, LZ + 0.1], [LX + 0.08, G + LT + 0.002, LZ + 0.1], [LX + 0.08, G + LT + 0.002, LZ + 0.17], [LX - 0.08, G + LT + 0.002, LZ + 0.17]], FAINT, true, { dense: 0.8 });
    function S(x, v, off) {                                              // a point on the screen: x across, v up it
      return [LX + x, G + LT + v * SH * Math.cos(tilt), hz - v * SH * Math.sin(tilt) + (off || 0) * Math.cos(tilt)];
    }
    var sw = LW / 2 - 0.01;
    B.poly([S(-sw, 0), S(sw, 0), S(sw, 1), S(-sw, 1)], INK, true, { dense: 1.0 });
    B.poly([S(-sw + 0.04, 0.1), S(sw - 0.04, 0.1), S(sw - 0.04, 0.9), S(-sw + 0.04, 0.9)], FAINT, true, { dense: 0.6 });
    B.poly([S(-sw, 0, -0.025), S(sw, 0, -0.025), S(sw, 1, -0.025), S(-sw, 1, -0.025)], FAINT, true, { dense: 0.45 });
    // a prompt and two lines of output on the screen
    B.poly([S(-sw + 0.08, 0.76, 0.004), S(-sw + 0.11, 0.72, 0.004), S(-sw + 0.08, 0.68, 0.004)], ACCENT, false, { dense: 1.6 });
    B.seg(S(-sw + 0.15, 0.72, 0.004), S(sw - 0.16, 0.72, 0.004), INK, { dense: 0.9 });
    B.seg(S(-sw + 0.08, 0.55, 0.004), S(sw - 0.24, 0.55, 0.004), FAINT, { dense: 0.8 });
    B.seg(S(-sw + 0.08, 0.42, 0.004), S(sw - 0.1, 0.42, 0.004), FAINT, { dense: 0.8 });
    // a cursor typing out the last line
    B.flow(Math.max(2, Math.round(3 * B.d)), HIGH, 0.22, function (t, k) {
      var w = Math.min(1, t / 0.8), x = -sw + 0.08 + w * (sw * 2 - 0.3);
      return S(x, 0.29 - k * 0.025, 0.006);
    }, function () { return 0; });
    B.fill(0.5, FAINT, function () { return S((B.rand() * 2 - 1) * (sw - 0.05), 0.12 + B.rand() * 0.76, -0.003); });

    // ---- the cables: files up into the brain, the stem down into the laptop ----
    var cards = [
      { at: card(-0.84, 0.12, 0.45, ACCENT) },
      { at: card(0.9, -0.02, -0.5, INK) },
      { at: card(-0.34, -0.78, 0.15, INK) }
    ];
    var entries = [];
    cards.forEach(function (c, n) {
      var a = c.at, dir = norm([-a[0], 0, -a[2]]);
      var goal = nearestNode([a[0] * 0.45, CY - 0.25, a[2] * 0.45], true);
      var e = nodes[goal].p;
      entries.push(goal);
      var curve = spline([a, [a[0] + dir[0] * 0.05, a[1] + 0.3, a[2] + dir[2] * 0.05],
        [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + 0.22, (a[2] + e[2]) / 2], e]);
      var len = dist(a, e) * 1.25;
      B.path(curve, len, INK, { dots: true, dense: 0.7 });
      var per = Math.max(4, Math.round(10 * B.d));                      // signals rising, in two short trains
      B.flow(per, ACCENT, 0.2 + n * 0.03, function (t) { return curve(t); },
        function (k, nn) { return (k % 2) * 0.5 + Math.floor(k / 2) * 0.025 + n * 0.21; });
    });
    var lapTop = S(0, 1.03, -0.01);
    var down = spline([stemBot, [stemBot[0] + 0.02, stemBot[1] - 0.12, stemBot[2] + 0.06],
      [lapTop[0] - 0.04, lapTop[1] + 0.12, lapTop[2] - 0.04], lapTop]);
    B.path(down, dist(stemBot, lapTop) * 1.2, INK, { dots: true, dense: 0.7 });
    B.flow(Math.max(3, Math.round(6 * B.d)), HIGH, 0.32, function (t) { return down(t); },
      function (k, nn) { return k / nn; });
    entries.push(nearestNode(stemTop, true));

    // ---- pulses hopping node to node: closed walks, out at random and home by the shortest way ----
    function pathBack(from, to) {
      var prev = {}, queue = [from], q;
      prev[from] = -1;
      while (queue.length) {
        q = queue.shift();
        if (q === to) break;
        for (var m = 0; m < adj[q].length; m++) {
          var nx = adj[q][m];
          if (prev[nx] === undefined) { prev[nx] = q; queue.push(nx); }
        }
      }
      if (prev[to] === undefined) return null;
      var out = [];
      for (q = to; q !== -1; q = prev[q]) out.push(q);
      return out.reverse();
    }
    var walks = Math.max(4, Math.round(9 * Math.min(1, B.d + 0.2)));
    for (var wk = 0; wk < walks; wk++) {
      var start = wk < entries.length ? entries[wk] : (B.rand() * M) | 0, cur = start, last = -1, route = [start];
      for (var hop = 0; hop < 7; hop++) {
        var opts = adj[cur].filter(function (x) { return x !== last; });
        if (!opts.length) opts = adj[cur];
        if (!opts.length) break;
        last = cur;
        cur = opts[(B.rand() * opts.length) | 0];
        route.push(cur);
      }
      var home = pathBack(cur, start);
      route = home ? route.concat(home.slice(1)) : route.concat(route.slice(0, -1).reverse());
      if (route.length < 2) continue;
      var walk = polyFn(route.map(function (n) { return nodes[n].p; }));
      var trail = B.d >= 0.6 ? 3 : 1, off = B.rand();
      (function (walk, off, trail) {
        B.flow(trail, HIGH, 0.75 / Math.max(0.5, walk.len), function (t, k) {
          return walk.fn(((t - k * 0.012) % 1 + 1) % 1);
        }, function () { return off; });
      })(walk, off, trail);
    }

    // ---- fills: the brain's stipple, then a little ground ----
    B.fill(1.1, ACCENT, function () {                                 // a pink stipple on the surface
      var u = norm([B.rand() * 2 - 1, B.rand() * 1.8 - 0.75, B.rand() * 2 - 1]), s = shell(u), k = 0.99 + B.rand() * 0.02;
      return [s[0] * k, CY + (s[1] - CY) * k, s[2] * k];
    });
    B.fill(2.2, FAINT, function () {
      for (var tries = 0; tries < 20; tries++) {
        var u = norm([B.rand() * 2 - 1, B.rand() * 2 - 1, B.rand() * 2 - 1]);
        if (u[1] < -0.85) continue;
        var s = shell(u), k = 0.94 + B.rand() * 0.06;
        return [s[0] * k, CY + (s[1] - CY) * k, s[2] * k];
      }
      return [0, CY, 0.3];
    });
    B.fill(0.35, FAINT, function () {                                  // the cerebellum's skin
      var u = norm([B.rand() * 2 - 1, B.rand() * 2 - 1, B.rand() * 2 - 1]), s = B.rand() < 0.5 ? -1 : 1;
      return [CB[0] + u[0] * CBR[0], CB[1] + u[1] * CBR[1], s * CB[2] + u[2] * CBR[2]];
    });
    B.fill(0.5, FAINT, function (i, n) {                               // a soft floor
      var r = Math.sqrt((i + 0.5) / n) * 1.0, a = i * GA;
      return [Math.cos(a) * r, G - 0.005, Math.sin(a) * r * 0.95];
    });
  }

  F.register({ slug: "brain", build: buildBrainB, seed: 239, bake: { yaw: 0.4, scale: 0.92 }, push: 0,
    view: { rest: 18, min: 6, max: 38 }, palette: [C.paper, C.accent, C.paper, C.faint] });
})();
