/* Figure form "eap-site": Home, Now chapter, Eldridge Acre Partners: the live city block with slewing cranes, trucks, surveyed plots and a net dropping signals onto the build.
   Self-contained: registers itself with Figure.register and carries its own helpers.
   Loads right after assets/js/figure.js (_includes/scripts.html, every page with the "figure" scene). */
(function () {
  "use strict";
  var F = window.Figure; if (!F || !F.register) return;

  // ====================================================================
  // eap-site: Eldridge Acre Partners, the live city block with cranes and a net
  // ====================================================================
  (function () {
  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT;
  var smooth = U.smooth, clamp = U.clamp, lattice = U.lattice, spline = U.spline, along = U.along;
  var PALETTE = [C.dim, C.fin, C.build, C.faint];

  function frac(v) { return v - Math.floor(v); }
  function none() { return 0; }

  // Point on the outline of a rectangle in the plane y, s in 0..1 around it.
  function perim(x0, z0, x1, z1, y, s) {
    var w = x1 - x0, d = z1 - z0, a = frac(s) * 2 * (w + d);
    if (a < w) return [x0 + a, y, z0];
    a -= w; if (a < d) return [x1, y, z0 + a];
    a -= d; if (a < w) return [x1 - a, y, z1];
    a -= w; return [x0, y, z1 - a];
  }

  function rect(B, x0, z0, x1, z1, y, role, opts) {
    B.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], role, true, opts);
  }

  // Rise, hold, fall: 0 -> 1 -> 0 over one loop.
  function cycle(t) {
    if (t < 0.6) return smooth(0, 0.6, t);
    if (t < 0.82) return 1;
    return 1 - smooth(0.82, 1, t);
  }

  // ---- A: model to site ----
  // (dense facades with window grids, no interior points), the construction tower keeps an open
  // steel frame above solid floors; three slewing cranes, trucks on a ring road, surveyed plots
  // with builders, and a floating net that sends signals down to the cranes and plots.
  function buildSite(B) {
    var rand = B.rand, g = -0.9, i, j;
    var dd = B.d; B.d = dd * 0.4;   // lines run lighter; the dots carry the solidity
    // Facade and ground dots thin out evenly on smaller budgets (full density from about 5,200 points up),
    // and the facades are built last (see "jobs" below) so the essentials are never the part that is cut.
    var fd = clamp(dd / 1.6, 0.3, 1), sp = 0.036 / Math.sqrt(fd), jobs = [];

    // ground, the ring road drawn as a band of dots with firm edges and a dashed centre line
    rect(B, -1.26, -0.74, 1.26, 0.7, g, FAINT, { dense: 0.7 });
    rect(B, -1.18, -0.68, 1.18, 0.64, g, INK, { dense: 0.8 });
    rect(B, -1.0, -0.5, 1.0, 0.46, g, INK, { dense: 0.8 });
    B.poly([[-1.09, g, -0.59], [1.09, g, -0.59], [1.09, g, 0.55], [-1.09, g, 0.55]], INK, true, { dots: true, dense: 0.5 });
    function strip(x0, z0, x1, z1) {
      var nx = Math.max(2, Math.round((x1 - x0) / (sp * 2.1))), nz = Math.max(2, Math.round((z1 - z0) / (sp * 2.1))), a, b;
      for (a = 0; a < nx; a++) for (b = 0; b < nz; b++) B.pt(x0 + (a + 0.5) * (x1 - x0) / nx, g, z0 + (b + 0.5) * (z1 - z0) / nz, FAINT, 0);
    }
    strip(-1.18, -0.68, 1.18, -0.5); strip(-1.18, 0.46, 1.18, 0.64);
    strip(-1.18, -0.5, -1.0, 0.46); strip(1.0, -0.5, 1.18, 0.46);

    // solid facades on all four side faces and the roof; windows are darker dots
    function faces(x0, y0, z0, x1, y1, z1, base, win) {
      var nx = Math.max(2, Math.round((x1 - x0) / sp)), nz = Math.max(2, Math.round((z1 - z0) / sp));
      var ny = Math.max(2, Math.round((y1 - y0) / sp)), a, b, y, w, u, v;
      for (b = 0; b < ny; b++) {
        y = y0 + (b + 0.5) * (y1 - y0) / ny;
        for (a = 0; a < nx; a++) {
          w = a % 2 === 1 && b % 2 === 1;
          u = x0 + (a + 0.5) * (x1 - x0) / nx;
          B.pt(u, y, z1 + 0.003, w ? win : base, w && rand() < 0.25 ? 0.05 + rand() * 0.95 : 0);
          B.pt(u, y, z0 - 0.003, w ? win : base, w && rand() < 0.25 ? 0.05 + rand() * 0.95 : 0);
        }
        for (a = 0; a < nz; a++) {
          w = a % 2 === 1 && b % 2 === 1;
          v = z0 + (a + 0.5) * (z1 - z0) / nz;
          B.pt(x1 + 0.003, y, v, w ? win : base, w && rand() < 0.2 ? 0.05 + rand() * 0.95 : 0);
          B.pt(x0 - 0.003, y, v, w ? win : base, w && rand() < 0.2 ? 0.05 + rand() * 0.95 : 0);
        }
      }
    }
    function roof(x0, y, z0, x1, z1, role) {
      var nx = Math.max(2, Math.round((x1 - x0) / (sp * 2.1))), nz = Math.max(2, Math.round((z1 - z0) / (sp * 2.1))), a, b;
      for (a = 0; a < nx; a++) for (b = 0; b < nz; b++) B.pt(x0 + (a + 0.5) * (x1 - x0) / nx, y + 0.003, z0 + (b + 0.5) * (z1 - z0) / nz, role, 0);
    }
    // the outline of a tower: roof, base and four corners
    function edges(x0, y0, z0, x1, y1, z1, role) {
      B.box(x0, y0, z0, x1, y1, z1, role, { dense: 0.9 });
    }
    function tower(x0, z0, x1, z1, h, role) {
      var green = role === ACCENT;
      edges(x0, g, z0, x1, g + h, z1, role);
      jobs.push({ b: [x0, g, z0, x1, g + h, z1], base: green ? ACCENT : FAINT });
    }
    tower(-0.92, -0.45, -0.58, -0.14, 0.8, INK);
    tower(-0.46, -0.46, -0.1, -0.12, 1.3, INK);
    tower(0.02, -0.44, 0.36, -0.14, 1.55, ACCENT);
    tower(-0.92, 0.0, -0.58, 0.28, 0.4, INK);
    tower(-0.38, 0.06, -0.04, 0.3, 0.55, INK);

    // the tower under construction: solid floors, then an open steel frame as the contrast
    var fh = 0.13, tx0 = 0.52, tx1 = 0.88, tz0 = -0.45, tz1 = -0.08, finTop = g + 5 * fh, top = finTop + 4 * fh;
    edges(tx0, g, tz0, tx1, finTop, tz1, INK);
    jobs.push({ b: [tx0, g, tz0, tx1, finTop, tz1], base: FAINT });
    for (i = 1; i < 5; i++) {
      B.seg([tx0, g + i * fh, tz1], [tx1, g + i * fh, tz1], INK, { dense: 0.7 });
      B.seg([tx1, g + i * fh, tz1], [tx1, g + i * fh, tz0], INK, { dense: 0.7 });
    }
    [[tx0, tz0], [tx1, tz0], [tx1, tz1], [tx0, tz1]].forEach(function (p) { B.seg([p[0], finTop, p[1]], [p[0], top, p[1]], INK); });
    for (i = 1; i <= 4; i++) rect(B, tx0, tz0, tx1, tz1, finTop + i * fh, INK, { dense: 0.8 });
    for (i = 0; i < 4; i++) {
      B.seg([tx0, finTop + i * fh, tz1], [tx1, finTop + (i + 1) * fh, tz1], FAINT, { dense: 0.6 });
      B.seg([tx1, finTop + i * fh, tz0], [tx1, finTop + (i + 1) * fh, tz1], FAINT, { dense: 0.6 });
    }

    // empty surveyed plots: dashed outline, corner stakes
    var plots = [[0.1, 0.06, 0.46, 0.34], [0.56, 0.08, 0.9, 0.34]];
    plots.forEach(function (p) {
      B.poly([[p[0], g, p[1]], [p[2], g, p[1]], [p[2], g, p[3]], [p[0], g, p[3]]], INK, true, { dots: true, dense: 0.8 });
      [[p[0], p[1]], [p[2], p[1]], [p[2], p[3]], [p[0], p[3]]].forEach(function (q) {
        B.seg([q[0], g, q[1]], [q[0], g + 0.08, q[1]], ACCENT, { min: 3 });
      });
    });
    // builders: a head (green hard hat) and a body of ten points, walking small loops
    var body = [[-0.008, 0.004], [0.008, 0.004], [-0.008, 0.016], [0.008, 0.016], [0, 0.03], [0, 0.042], [0, 0.054], [-0.017, 0.046], [0.017, 0.046]];
    plots.forEach(function (p) {
      var cx = (p[0] + p[2]) / 2, cz = (p[1] + p[3]) / 2, rx = (p[2] - p[0]) * 0.3, rz = (p[3] - p[1]) * 0.3;
      function at(t, b, dy, dx) {
        var sg = b % 2 ? 1 : -1, a = (t + b / 3) * TAU * sg + b * 2, wob = Math.sin(a * 3 + b) * 0.01;
        return [cx + Math.cos(a) * rx + wob + dx, g + 0.003 + dy, cz + Math.sin(a) * rz];
      }
      B.flow(27, INK, 0.05, function (t, k) { var q = body[k % 9]; return at(t, (k / 9) | 0, q[1] * 1.25, q[0] * 1.25); }, none);
      B.flow(3, ACCENT, 0.05, function (t, k) { return at(t, k, 0.072, 0); }, none);
    });

    // cranes: double-rail mast, slewing double-rail jib and a block load, all moving points
    var cranes = [
      { mx: 0.95, mz: -0.27, my: g + 1.4, pick: [0.72, g + 0.05, 0.2], place: [0.7, top + 0.06, -0.27], off: 0 },
      { mx: -0.97, mz: 0.0, my: g + 1.05, pick: [-0.5, g + 0.05, 0.38], place: [-0.75, g + 0.47, 0.14], off: 0.35 },
      { mx: -0.19, mz: 0.4, my: g + 1.55, pick: [0.28, g + 0.05, 0.2], place: [-0.28, g + 1.37, -0.29], off: 0.68 }
    ];
    cranes.forEach(function (c) {
      B.seg([c.mx - 0.035, g, c.mz], [c.mx - 0.035, c.my, c.mz], INK, { dense: 0.8 });
      B.seg([c.mx + 0.035, g, c.mz], [c.mx + 0.035, c.my, c.mz], INK, { dense: 0.8 });
      var bays = Math.round((c.my - g) / 0.1);
      for (i = 0; i < bays; i++) {
        var ya = g + i * (c.my - g) / bays, yb = ya + (c.my - g) / bays;
        B.seg([c.mx - 0.035, i % 2 ? yb : ya, c.mz], [c.mx + 0.035, i % 2 ? ya : yb, c.mz], FAINT, { min: 2 });
      }
      B.seg([c.mx, c.my, c.mz], [c.mx, c.my + 0.14, c.mz], INK, { min: 4 });
      B.box(c.mx - 0.045, c.my - 0.06, c.mz - 0.045, c.mx + 0.045, c.my, c.mz + 0.045, INK, { min: 2 });
      c.carry = c.my - 0.22;
      c.route = along([c.pick, [c.pick[0], c.carry, c.pick[2]], [c.place[0], c.carry, c.place[2]], c.place]);
      B.box(c.pick[0] - 0.07, g, c.pick[2] - 0.05, c.pick[0] + 0.07, g + 0.05, c.pick[2] + 0.05, INK, { min: 2 });
    });
    function crane(c, t) {
      var s = frac(t + c.off), p, size, hy;
      if (s < 0.8) {
        p = c.route(smooth(0, 1, s / 0.8));
        size = smooth(0, 0.06, s) * (1 - smooth(0.74, 0.8, s));
        hy = p[1];
      } else {
        var u = smooth(0, 1, (s - 0.8) / 0.2);
        p = [c.place[0] + (c.pick[0] - c.place[0]) * u, c.carry, c.place[2] + (c.pick[2] - c.place[2]) * u];
        size = 0;
        hy = c.carry;
        if (u < 0.25) hy = c.place[1] + (c.carry - c.place[1]) * smooth(0, 0.25, u);
        else if (u > 0.75) hy = c.carry + (c.pick[1] - c.carry) * smooth(0.75, 1, u);
      }
      var dx = p[0] - c.mx, dz = p[2] - c.mz;
      return { r: Math.sqrt(dx * dx + dz * dz), a: Math.atan2(dz, dx), p: p, hy: hy, size: size };
    }
    var chordN = 28, topN = 20, latN = 16, Lj = 0.85, loads = [];
    for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) { loads.push([i, 0, j]); loads.push([i, 1, j]); }
    cranes.forEach(function (c) {
      B.flow(chordN + topN + latN + 6 + 2, INK, 0.045, function (t, k) {
        var st = crane(c, t), ca = Math.cos(st.a), sa = Math.sin(st.a), d, y = c.my;
        if (k < chordN) d = k / (chordN - 1) * Lj;
        else if (k < chordN + topN) { d = (k - chordN) / (topN - 1) * Lj * 0.8; y += 0.055 * (1 - (k - chordN) / (topN - 1) * 0.4); }
        else if (k < chordN + topN + latN) { var q = k - chordN - topN; d = (q + 0.5) / latN * Lj * 0.85; y += q % 2 ? 0.0 : 0.05; }
        else if (k < chordN + topN + latN + 6) d = -0.06 - (k - chordN - topN - latN) * 0.04;
        else { d = st.r + (k % 2 ? 0.015 : -0.015); y -= 0.012; }
        return [c.mx + ca * d, y, c.mz + sa * d];
      }, none);
      B.flow(8, FAINT, 0.045, function (t, k) {
        var st = crane(c, t), hook = st.hy + 0.09, off = k < 4 ? -0.012 : 0.012, kk = k % 4;
        return [st.p[0] + off, c.my - (c.my - hook) * kk / 3, st.p[2]];
      }, none);
      B.flow(loads.length, ACCENT, 0.045, function (t, k) {
        var st = crane(c, t), q = 0.05 * st.size, o = loads[k];
        return [st.p[0] + o[0] * q, st.p[1] + o[1] * q * 1.4, st.p[2] + o[2] * q * 0.8];
      }, none);
    });

    // trucks to scale: about a third of a tower footprint long; cab, bed and wheels
    var lanes = [[-1.135, -0.635, 1.135, 0.595, 1], [-1.135, -0.635, 1.135, 0.595, 1], [-1.045, -0.545, 1.045, 0.505, -1]];
    var offs = [0, 0.5, 0.2], bedL = [], cabL = [];
    [-0.16, -0.115, -0.07, -0.025].forEach(function (f) { [-0.03, 0.03].forEach(function (sd) { [0.03, 0.065].forEach(function (h) { bedL.push([f, h, sd]); }); }); });
    [-0.16, -0.115, -0.07, -0.025].forEach(function (f) { bedL.push([f, 0.068, 0]); });
    [0.015, 0.065].forEach(function (f) { [-0.03, 0.03].forEach(function (sd) { [0.03, 0.06, 0.09].forEach(function (h) { cabL.push([f, h, sd]); }); }); });
    [-0.13, -0.05, 0.045].forEach(function (f) { [-0.036, 0.036].forEach(function (sd) { cabL.push([f, 0.008, sd]); }); });
    function truck(ti, q, t) {
      var L = lanes[ti], dir = L[4], s = frac(dir * (t + offs[ti]) + (dir < 0 ? 1 : 0));
      var p = perim(L[0], L[1], L[2], L[3], g, s), p2 = perim(L[0], L[1], L[2], L[3], g, s + 0.003 * dir);
      var fx = (p2[0] - p[0]) * dir, fz = (p2[2] - p[2]) * dir, m = Math.sqrt(fx * fx + fz * fz) || 1;
      fx /= m; fz /= m;
      return [p[0] + fx * q[0] - fz * q[2], g + q[1], p[2] + fz * q[0] + fx * q[2]];
    }
    B.flow(bedL.length * 3, FAINT, 0.04, function (t, k) { return truck((k / bedL.length) | 0, bedL[k % bedL.length], t); }, none);
    B.flow(cabL.length * 3, INK, 0.04, function (t, k) { return truck((k / cabL.length) | 0, cabL[k % cabL.length], t); }, none);

    // the AI mark: a floating four-pointed sparkle (slim concave points) with two small companions.
    // Built from crossed vertical star planes (three at 60 degrees for the main one, two at 90 for
    // the companions), so a star faces the viewer at any turn of the figure. The outlines are crisp
    // and still; the dots inside breathe and circle, the companions pulse, and a little dust twinkles.
    var MC = [0.12, 1.2, -0.18], MR = 0.27, star = [], phi;
    for (i = 0; i <= 240; i++) {
      phi = i / 240 * TAU;
      var cs = Math.cos(phi), sn2 = Math.sin(phi);
      star.push([(cs < 0 ? -1 : 1) * Math.pow(Math.abs(cs), 3.6), 1.12 * (sn2 < 0 ? -1 : 1) * Math.pow(Math.abs(sn2), 3.6), 0]);
    }
    var starAt = along(star);
    // a star point at arc position t, in the vertical plane turned by ang about the up axis
    function spark(cx, cy, cz, Rr, t, ang) {
      var p = starAt(frac(t));
      return [cx + Math.cos(ang) * p[0] * Rr, cy + p[1] * Rr, cz + Math.sin(ang) * p[0] * Rr];
    }
    var mainAng = [0, Math.PI / 3, 2 * Math.PI / 3];
    mainAng.forEach(function (ang, ai) {
      B.path(function (t) { return spark(MC[0], MC[1], MC[2], MR, t, ang); }, 4.9 * MR, HIGH,
        { closed: true, dense: 3.4, min: 30, pulse: function (t) { return 0.05 + t * 0.3 + ai * 0.1; } });
    });
    var ringS = [0.7, 0.42, 0.18], ringAt = [], rk, ringF = clamp(dd / 1.6, 0.5, 1);
    var ringN = [38, 22, 9].map(function (n) { return Math.max(5, Math.round(n * ringF)); });
    mainAng.forEach(function (ang, ai) {
      ringN.forEach(function (n, ri) { for (rk = 0; rk < n; rk++) ringAt.push([ri, rk, n, ang]); });
    });
    B.flow(ringAt.length, HIGH, 0.06, function (t, k) {
      var q = ringAt[k], sc = ringS[q[0]] * (1 + 0.08 * Math.sin(TAU * (t * 2 + q[0] * 0.12)));
      return spark(MC[0], MC[1], MC[2], MR * sc, q[1] / q[2] + (q[0] % 2 ? 1 : -1) * t, q[3]);
    }, none);
    var comps = [[0.36, 0.22, 0.0, 0.11, 0.0], [-0.3, -0.13, 0.12, 0.075, 0.45]];
    comps.forEach(function (cp) {
      var cx = MC[0] + cp[0], cy = MC[1] + cp[1], cz = MC[2] + cp[2];
      B.flow(60, HIGH, 0.06, function (t, k) {
        var sc = 0.7 + 0.35 * (0.5 + 0.5 * Math.sin(TAU * (t * 3 + cp[4]))), pl = k < 30 ? 0 : 1, j = k % 30, inner = j >= 20;
        return spark(cx, cy, cz, cp[3] * sc * (inner ? 0.45 : 1), inner ? (j - 20) / 10 : j / 20, pl * Math.PI / 2 + 0.3);
      }, none);
    });
    B.flow(20, HIGH, 0.06, function (t, k) {
      var a = k * 2.399963, r = MR * (1.25 + 0.4 * Math.abs(Math.sin(Math.PI * (t * 2 + k / 20))));
      return [MC[0] + Math.cos(a) * r, MC[1] + (frac(k * 0.618) - 0.5) * MR * 2.4, MC[2] + Math.sin(a) * r];
    }, none);
    var tip = [MC[0], MC[1] - MR * 1.12, MC[2]];
    var targets = cranes.map(function (c) { return [c.mx, c.my + 0.15, c.mz]; });
    plots.forEach(function (p) { targets.push([(p[0] + p[2]) / 2, g + 0.03, (p[1] + p[3]) / 2]); });
    var sn = Math.max(6, Math.round(10 * Math.min(dd, 1.3)));
    targets.forEach(function (tg, ti) {
      var src = tip;
      B.flow(sn, HIGH, 0.1 + ti * 0.012, function (t) {
        var e = t * t * (3 - 2 * t);
        return [src[0] + (tg[0] - src[0]) * t, src[1] + (tg[1] - src[1]) * e, src[2] + (tg[2] - src[2]) * t];
      });
    });

    // facades last: whatever budget is left goes to the tower faces, spread evenly. The budget is
    // about 3,200 points per unit of density; the spacing grows until the faces fit what remains.
    function faceCount(s) {
      var n = 0;
      jobs.forEach(function (j) {
        var q = j.b, w = q[3] - q[0], d = q[5] - q[2], h = q[4] - q[1];
        n += 2 * Math.max(2, Math.round(h / s)) * (Math.max(2, Math.round(w / s)) + Math.max(2, Math.round(d / s)));
        n += Math.max(2, Math.round(w / (s * 2.1))) * Math.max(2, Math.round(d / (s * 2.1)));
      });
      return n;
    }
    var room = Math.round(3200 * dd * 0.985) - B.role.length;
    sp = 0.03;
    while (sp < 0.2 && faceCount(sp) > room) sp *= 1.03;
    jobs.forEach(function (j) {
      var q = j.b;
      faces(q[0], q[1], q[2], q[3], q[4], q[5], j.base, INK);
      roof(q[0], q[4], q[2], q[3], q[5], j.base);
    });
  }
    // Occluders: the five finished towers and the solid floors of the one under construction
    // (the tower() and faces() calls in buildSite; ground at y = -0.9). The steel frame above stays open.
    var SOLIDS = [[-0.92, -0.45, -0.58, -0.14, 0.8], [-0.46, -0.46, -0.1, -0.12, 1.3], [0.02, -0.44, 0.36, -0.14, 1.55],
      [-0.92, 0.0, -0.58, 0.28, 0.4], [-0.38, 0.06, -0.04, 0.3, 0.55], [0.52, -0.45, 0.88, -0.08, 0.65]];
    F.register({ slug: "eap-site", build: buildSite, seed: 113, bake: { yaw: 0.5, scale: 0.84 },
      view: { rest: 35, min: 25, max: 50 }, push: 0, palette: PALETTE,
      occluders: SOLIDS.map(function (s) { return { x0: s[0], y0: -0.9, z0: s[1], x1: s[2], y1: -0.9 + s[4], z1: s[3] }; }) });
  })();
})();
