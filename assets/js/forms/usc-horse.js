/* Figure form "usc-horse": Home, Now chapter, USC: a Trojan rider on a white horse galloping in slow motion, sword raised, over a curved FIGHT ON.
   Self-contained: registers itself with Figure.register and carries its own helpers.
   Loads right after assets/js/figure.js (_includes/scripts.html, every page with the "figure" scene). */
(function () {
  "use strict";
  var F = window.Figure; if (!F || !F.register) return;

  // ====================================================================
  // usc-horse: a Trojan rider on a white horse
  // ====================================================================
  (function () {
  var R = F.roles, C = F.colors, U = F.util, TAU = U.TAU, spline = U.spline, smooth = U.smooth, clamp = U.clamp;
  var INK = R.INK, ACCENT = R.ACCENT, HIGH = R.HIGH, FAINT = R.FAINT, X1 = R.X1, X2 = R.X2;
  var GA = 2.399963;
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  // ---- small vector helpers ----
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vmul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vlen(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function vnorm(a) { var l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function vcross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function frac(v) { return v - Math.floor(v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // two unit vectors perpendicular to the unit vector d
  function perp(d) {
    var h = Math.abs(d[1]) < 0.9 ? Y : X, u = vnorm(vcross(d, h));
    return [u, vcross(d, u)];
  }

  // ---- volumes made of surface dots ----
  // A tapered tube from a to b (radius r0 to r1): loose dots on its surface, optional rings.
  function tube(B, a, b, r0, r1, role, k, rings, ringRole, edgeRole) {
    var d = vsub(b, a), len = vlen(d), uv = perp(vnorm(d));
    function at(t, th, g) {
      var r = lerp(r0, r1, t) * (g || 1), c = vadd(a, vmul(d, t));
      return vadd(c, vadd(vmul(uv[0], Math.cos(th) * r), vmul(uv[1], Math.sin(th) * r)));
    }
    B.fill(TAU * (r0 + r1) / 2 * len * (k || 1), role, function (i, n) { return at((i + 0.5) / n, i * GA); });
    var j;
    if (edgeRole !== undefined) {
      [Math.PI / 2, -Math.PI / 2].forEach(function (th) {
        B.path(function (t) { return at(t, th, 1.02); }, len, edgeRole, { dense: 0.7, min: 2 });
      });
    }
    for (j = 1; j <= (rings || 0); j++) {
      (function (t) {
        B.path(function (u) { return at(t, u * TAU, 1.01); }, TAU * lerp(r0, r1, t), ringRole === undefined ? role : ringRole,
          { closed: true, min: 8, dense: 0.8 });
      })(j / ((rings || 0) + 1));
    }
  }

  // An ellipsoid of surface dots (Fibonacci spiral).
  function ellipsoid(B, c, rx, ry, rz, role, k) {
    var p = 1.6075, area = 4 * Math.PI * Math.pow((Math.pow(rx * ry, p) + Math.pow(rx * rz, p) + Math.pow(ry * rz, p)) / 3, 1 / p);
    B.fill(area * (k || 1), role, function (i, n) {
      var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * GA;
      return [c[0] + rx * r * Math.cos(th), c[1] + ry * y, c[2] + rz * r * Math.sin(th)];
    });
  }

  // A loft: an ellipse swept along a curve in the xy plane. stations: [x, y, radius along the
  // curve's normal, radius across z]. at(t, theta, grow) is a point on the skin.
  function loft(st) {
    var s1 = spline(st.map(function (s) { return [s[0], s[1], s[2]]; }));
    var s2 = spline(st.map(function (s) { return [s[3], 0, 0]; }));
    function at(t, th, g) {
      var e = 0.004, a = s1(clamp(t - e, 0, 1)), b = s1(clamp(t + e, 0, 1)), c = s1(clamp(t, 0, 1));
      var tx = b[0] - a[0], ty = b[1] - a[1], l = Math.sqrt(tx * tx + ty * ty) || 1;
      tx /= l; ty /= l;
      var gr = g || 1, co = Math.cos(th) * c[2] * gr, si = Math.sin(th) * s2(clamp(t, 0, 1))[0] * gr;
      return [c[0] - ty * co, c[1] + tx * co, si];
    }
    var M = 140, cdf = [0], total = 0, j;
    for (j = 0; j < M; j++) {
      var t0 = j / M, t1 = (j + 1) / M, p0 = s1(t0), p1 = s1(t1);
      var ds = Math.sqrt((p1[0] - p0[0]) * (p1[0] - p0[0]) + (p1[1] - p0[1]) * (p1[1] - p0[1]));
      var ra = p0[2], rb = s2(t0)[0];
      total += ds * Math.PI * (3 * (ra + rb) - Math.sqrt((3 * ra + rb) * (ra + 3 * rb)));
      cdf.push(total);
    }
    function tOf(u) {
      var target = u * total, lo = 0, hi = M;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid; else hi = mid; }
      return (lo + (target - cdf[lo]) / ((cdf[hi] - cdf[lo]) || 1)) / M;
    }
    function perim(t) { var a = s1(t)[2], b = s2(t)[0]; return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); }
    return {
      at: at, area: total, perim: perim,
      fill: function (B, role, k) {
        B.fill(total * (k || 1), role, function (i, n) { return at(tOf((i + 0.5) / n), i * GA); });
      },
      ring: function (B, t, role, g, dense) {
        B.path(function (u) { return at(t, u * TAU, g || 1.01); }, perim(t), role, { closed: true, min: 10, dense: dense || 0.7 });
      },
      line: function (B, th, role, len, g, opts) {
        B.path(function (t) { return at(t, th, g || 1.03); }, len, role, opts || { dense: 0.8 });
      }
    };
  }

  // ======================================================================
  // The helmet: a Corinthian shell, a mesh with a T-shaped face opening and a fan of
  // horsehair on top. Local space: front is +z, up is +y, about one unit tall.
  // o: { c, s, yaw, lines, fill, mesh, crest: strands, crestFlow: points per strand, crestRole,
  //      gold: bool, speed }
  // ======================================================================
  function helmet(B, o) {
    var s = o.s || 1, c = o.c || [0, 0, 0], yaw = o.yaw || 0, L = o.lines || 1, rand = B.rand;
    var cy = Math.cos(yaw), sy = Math.sin(yaw), meshRole = o.mesh === undefined ? X1 : o.mesh;
    function T(p) {
      var x = p[0] * s, y = p[1] * s, z = p[2] * s;
      return [c[0] + x * cy + z * sy, c[1] + y, c[2] - x * sy + z * cy];
    }
    function rho(y) { return y >= 0 ? 0.5 * Math.sqrt(Math.max(0, 1 - (y / 0.5) * (y / 0.5))) : 0.5 - 0.09 * Math.pow(-y / 0.5, 1.5); }
    function surf(phi, y, g) {
      var r = rho(y) * (g || 1), flare = 1 + 0.45 * smooth(-0.1, -0.5, y) * Math.max(0, -Math.cos(phi));
      var taper = 1 - 0.2 * smooth(-0.1, -0.5, y) * Math.max(0, Math.cos(phi));
      return [r * Math.sin(phi) * 0.9 * taper, y, r * Math.cos(phi) * 1.05 * flare];
    }
    function open(phi, y) {
      var a = Math.abs(phi), ex = (a - 0.5) / 0.27, ey = (y - 0.06) / 0.085;
      if (ex * ex + ey * ey < 1) return true;
      var mx = a / 0.62, my = (y + 0.3) / 0.14;
      return mx * mx + my * my < 1 && !(a < 0.09 && y > -0.36);
    }
    function bar(q) { return Math.abs(q[0]) < 0.09 && q[1] > -0.36; }

    // a line in (phi, y) space drawn on the shell, cut wherever skip(q) is true
    function shellLine(P, N, role, dense, skip, g) {
      var run = false, start = 0, i;
      function add(u0, u1) {
        var len = 0, prev = T(surf(P(u0)[0], P(u0)[1], g || 1)), k;
        for (k = 1; k <= 6; k++) {
          var q = P(lerp(u0, u1, k / 6)), cur = T(surf(q[0], q[1], g || 1));
          len += vlen(vsub(cur, prev)); prev = cur;
        }
        B.path(function (t) { var q = P(lerp(u0, u1, t)); return T(surf(q[0], q[1], g || 1)); }, len, role, { dense: dense * L, min: 2 });
      }
      for (i = 0; i <= N; i++) {
        var q = P(i / N), cut = skip(q);
        if (!cut && !run) { start = i; run = true; }
        if ((cut || i === N) && run) {
          var end = cut ? i - 1 : i;
          if (end > start) add(start / N, end / N);
          run = false;
        }
      }
    }
    function isOpen(q) { return open(q[0], q[1]); }

    // mesh: rings and meridians
    var ys = [-0.46, -0.34, -0.22, -0.1, 0.0, 0.14, 0.28, 0.4], k;
    ys.forEach(function (y) { shellLine(function (u) { return [(u - 0.5) * TAU, y]; }, 72, meshRole, 0.75, isOpen, 1); });
    var mer = Math.max(8, Math.round(16 * Math.sqrt(L)));
    for (k = 0; k < mer; k++) {
      (function (phi) {
        shellLine(function (u) { return [phi, lerp(-0.5, 0.5, u)]; }, 48, meshRole, 0.75, isOpen, 1);
      })(-Math.PI + (k + 0.5) * TAU / mer);
    }

    // the face: eye openings, mouth gap and the nose bar
    [-1, 1].forEach(function (sg) {
      B.path(function (u) { var a = u * TAU, q = surf(sg * (0.5 + 0.27 * Math.cos(a)), 0.06 + 0.085 * Math.sin(a), 1.012); return T(q); },
        0.65 * s, INK, { closed: true, min: 14, dense: 2 * L });
    });
    shellLine(function (u) { var a = -Math.PI / 2 + u * TAU; return [0.62 * Math.cos(a), -0.3 + 0.14 * Math.sin(a)]; }, 80, INK, 2, bar, 1.012);
    [-0.09, 0.09].forEach(function (ph) {
      shellLine(function (u) { return [ph, lerp(0.12, -0.36, u)]; }, 20, INK, 2, function () { return false; }, 1.012);
    });

    [-1, 1].forEach(function (sg) {
      shellLine(function (u) { return [sg * lerp(0.95, 0.62, u), lerp(0.02, -0.5, u)]; }, 30, INK, 1.8, function () { return false; }, 1.012);
    });

    shellLine(function (u) { return [lerp(-1.2, 1.2, u), 0.2]; }, 40, INK, 1.2, function () { return false; }, 1.01);

    // gold: the lower rim and a stud on each cheek
    if (o.gold !== false) {
      shellLine(function (u) { return [(u - 0.5) * TAU, -0.495]; }, 72, HIGH, 0.9, function () { return false; }, 1.0);
      [-1, 1].forEach(function (sg) {
        var p = T(surf(sg * 1.05, -0.05, 1.02));
        B.pt(p[0], p[1], p[2], HIGH); B.pt(p[0], p[1] + 0.012 * s, p[2], HIGH);
      });
    }

    // loose dots on the shell, none in the openings
    B.fill(o.fill === undefined ? 1.4 : o.fill, FAINT, function () {
      for (var tries = 0; tries < 24; tries++) {
        var y = -0.5 + rand() * 1.0;
        if (rand() > rho(y) / 0.5) continue;
        var phi = (rand() * 2 - 1) * Math.PI;
        if (open(phi, y)) continue;
        return T(surf(phi, y, 1.004));
      }
      return T(surf(Math.PI, -0.2, 1));
    });

    // the crest: a gold mount along the ridge and a fan of strands
    function ridge(u) {
      var b = lerp(0.32, 2.9, u);
      return [0.525 * Math.cos(b), 0.5 * Math.sin(b), b];
    }
    function strand(u, t, wave, jx) {
      var rg = ridge(u), b = rg[2], nz = Math.cos(b) / 0.525, ny = Math.sin(b) / 0.5, nl = Math.sqrt(nz * nz + ny * ny);
      nz /= nl; ny /= nl;
      var H = (0.12 + 0.46 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * u)), 0.8)) * (o.crestH || 1);
      var back = 0.24 * t * t * (0.5 + u), drop = 0.16 * t * t;
      return T([jx + wave * 0.05 * Math.sin(t * 6.2 + u * 9) * t, rg[1] * 1.0 + ny * H * t - drop, rg[0] + nz * H * t - back]);
    }
    if (o.gold !== false) {
      [-0.028, 0, 0.028].forEach(function (jx) {
        B.path(function (t) { var rg = ridge(lerp(0.0, 1, t)); return T([jx, rg[1] * 1.012, rg[0] * 1.012]); }, 1.2 * s, HIGH, { dense: 0.8 });
      });
    }
    var M = o.crest || 24, crestRole = o.crestRole === undefined ? ACCENT : o.crestRole, m, j;
    for (j = 0; j < M; j++) {
      (function (u, jx) {
        B.path(function (t) { return strand(u, t, 0, jx); }, (0.2 + 0.5 * Math.sin(Math.PI * (0.06 + 0.88 * u))) * s * 0.9, crestRole, { dense: 0.7, min: 3 });
      })(j / (M - 1), ((j % 3) - 1) * 0.022);
    }
    if (o.crestFlow) {
      m = Math.max(2, Math.round(o.crestFlow * B.d / M));
      B.flow(M * m, crestRole, o.speed || 0.09, function (t, kk) {
        var sIdx = kk % M;
        return strand(sIdx / (M - 1), 0.08 + 0.92 * t, 1.6, ((sIdx % 3) - 1) * 0.022);
      }, function (kk) { return ((kk / M) | 0) / m + (kk % M) * 0.011; });
    }
  }


  // ======================================================================
  // A rig for a form that moves as one body. The shape is drawn once, in a rest pose, against a
  // Recorder that takes the same drawing calls as the Builder (pt, path, seg, poly, circle, fill,
  // flow), and every point is bound to one or two bones by the recorder's current skin(p), which
  // returns { a, b, w }: bone a with weight 1 - w, bone b with weight w. emit() then hands every
  // point to the real Builder as moving points (B.flow), placed by the bones each frame.
  // ======================================================================
  var SPACING = 22;          // as in figure.js: points per unit of line length at full density
  function Recorder(B, d) {
    this.B = B; this.d = d; this.rand = B.rand;
    this.p = []; this.role = []; this.bind = []; this.lines = []; this.fills = []; this.flows = [];
    this.skin = null;
  }
  Recorder.prototype.pt = function (x, y, z, role) {
    this.p.push(x, y, z); this.role.push(role || 0); this.bind.push(this.skin([x, y, z]));
    return this.role.length - 1;
  };
  Recorder.prototype.path = function (fn, len, role, opts) {
    opts = opts || {};
    var n = Math.max(opts.min || 2, Math.round(len * SPACING * this.d * (opts.dense || 1)));
    var count = opts.closed ? n : n + 1, first = -1, prev = -1;
    for (var i = 0; i < count; i++) {
      var q = fn(i / n), idx = this.pt(q[0], q[1], q[2], role);
      if (i === 0) first = idx; else if (!opts.dots) this.lines.push(prev, idx);
      prev = idx;
    }
    if (opts.closed && !opts.dots) this.lines.push(prev, first);
  };
  Recorder.prototype.seg = function (a, b, role, opts) {
    var d = vsub(b, a);
    this.path(function (t) { return vadd(a, vmul(d, t)); }, vlen(d), role, opts);
  };
  Recorder.prototype.poly = function (pts, role, closed, opts) {
    for (var i = 0; i + 1 < pts.length; i++) this.seg(pts[i], pts[i + 1], role, opts);
    if (closed) this.seg(pts[pts.length - 1], pts[0], role, opts);
  };
  Recorder.prototype.circle = function (c, u, v, r, role, opts) {
    opts = opts || {};
    this.path(function (t) {
      var a = t * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      return [c[0] + u[0] * ca + v[0] * sa, c[1] + u[1] * ca + v[1] * sa, c[2] + u[2] * ca + v[2] * sa];
    }, TAU * r, role, { closed: true, dense: opts.dense, min: opts.min || 8, dots: opts.dots });
  };
  Recorder.prototype.fill = function (w, role, fn) { this.fills.push({ w: w, role: role, fn: fn, skin: this.skin }); };
  // moving points of their own (hair, crest, cape): they ride one bone, given by skin.bone
  Recorder.prototype.flow = function (n, role, speed, fn, phase) {
    this.flows.push({ n: Math.max(1, Math.round(n)), role: role, speed: speed, fn: fn, phase: phase, bone: this.skin.bone });
  };
  // Hand everything to the Builder. budget: points for the drawn shape and its fills.
  // rig: { bones: rest origins [x, y], P: posed bones [x, y, cos, sin] * n, pose(t), speed }.
  Recorder.prototype.emit = function (budget, rig) {
    var B = this.B, self = this, i, k, n;
    var moving = 0;
    this.flows.forEach(function (f) { moving += f.n; });
    var left = Math.max(0, budget - this.role.length - moving), W = 0, given = 0;
    this.fills.forEach(function (f) { W += f.w; });
    this.fills.forEach(function (f, fi) {
      n = fi === self.fills.length - 1 ? left - given : Math.min(left - given, Math.round(left * f.w / W));
      self.skin = f.skin;
      for (i = 0; i < n; i++) { var q = f.fn(i, n); self.pt(q[0], q[1], q[2], f.role); }
      given += n;
    });
    // one moving group per role; the first group poses the rig, once per frame
    var R = rig.bones, P = rig.P, groups = [], byRole = {}, at = new Int32Array(this.role.length);
    for (i = 0; i < this.role.length; i++) {
      var r = this.role[i], g = byRole[r];
      if (!g) { g = byRole[r] = { role: r, idx: [] }; groups.push(g); }
      at[i] = g.idx.length; g.idx.push(i);
    }
    var out = [0, 0, 0];
    groups.forEach(function (g, gi) {
      var m = g.idx.length, A = new Uint8Array(m), Bb = new Uint8Array(m), Wt = new Float32Array(m);
      var ax = new Float32Array(m), ay = new Float32Array(m), bx = new Float32Array(m), by = new Float32Array(m), z = new Float32Array(m);
      for (k = 0; k < m; k++) {
        var j = g.idx[k], bd = self.bind[j], px = self.p[j * 3], py = self.p[j * 3 + 1];
        A[k] = bd.a; Bb[k] = bd.b; Wt[k] = bd.w; z[k] = self.p[j * 3 + 2];
        ax[k] = px - R[bd.a][0]; ay[k] = py - R[bd.a][1]; bx[k] = px - R[bd.b][0]; by[k] = py - R[bd.b][1];
      }
      g.start = B.role.length;
      B.flow(m, g.role, rig.speed, function (t, kk) {
        if (gi === 0 && kk === 0) rig.pose(t);
        var a = A[kk] * 4, b = Bb[kk] * 4, w = Wt[kk];
        var x1 = P[a] + P[a + 2] * ax[kk] - P[a + 3] * ay[kk], y1 = P[a + 1] + P[a + 3] * ax[kk] + P[a + 2] * ay[kk];
        if (w === 0) { out[0] = x1; out[1] = y1; }
        else {
          var x2 = P[b] + P[b + 2] * bx[kk] - P[b + 3] * by[kk], y2 = P[b + 1] + P[b + 3] * bx[kk] + P[b + 2] * by[kk];
          out[0] = x1 + (x2 - x1) * w; out[1] = y1 + (y2 - y1) * w;
        }
        out[2] = z[kk];
        return out;
      }, function () { return 0; });
    });
    for (i = 0; i < this.lines.length; i += 2) {
      var p0 = this.lines[i], p1 = this.lines[i + 1], g0 = byRole[this.role[p0]];
      B.lines.push(g0.start + at[p0], g0.start + at[p1], this.role[p0]);
    }
    // the moving points of their own, carried by their bone
    this.flows.forEach(function (f) {
      var b4 = f.bone * 4, o = R[f.bone], q2 = [0, 0, 0];
      B.flow(f.n, f.role, f.speed, function (t, kk, nn) {
        var q = f.fn(t, kk, nn), lx = q[0] - o[0], ly = q[1] - o[1];
        q2[0] = P[b4] + P[b4 + 2] * lx - P[b4 + 3] * ly; q2[1] = P[b4 + 1] + P[b4 + 3] * lx + P[b4 + 2] * ly; q2[2] = q[2];
        return q2;
      }, f.phase);
    });
  };

  // ---- FIGHT ON, in a 5 x 7 dot font, and a victory hand ----
  var FONT = {
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"]
  };
  // two fingers up in a V, the folded fingers and the thumb across the palm, the wrist
  var VICTORY = ["11.....11", "11....11.", ".11...11.", ".11..11..", "..11.11..", "..11111..", ".1111111.",
    "1111.1111", "11111111.", ".1111111.", "..11111..", "..11111.."];

  // ======================================================================
  // B. Horse and rider, in the spirit of Traveler: a white Andalusian at the gallop in slow
  // motion, ridden by a Trojan with the sword up, over the words FIGHT ON. The horse faces +x,
  // the near side is +z, the ground is y = -0.8. Real proportions: withers about 1.2 high, body
  // about 1.3 long, head about 0.5 long; the rider sits about 0.62 tall above the cloth and his
  // helmeted head is about 0.24. The coat is white, so on paper it is dim dots inside crisp ink
  // outlines.
  //
  // THE GALLOP. A four-beat transverse gallop on the right (near) lead, one stride every 3.6 s:
  // far hind, near hind, far fore, near fore, then a moment of suspension with the legs gathered
  // under the body. Each leg follows keyframed segment angles (shoulder, elbow, knee, fetlock in
  // front; hip, stifle, hock, fetlock behind) through reach, support and push-off. The body
  // pitches and rises, the neck and head swing against it, the rider's torso counters the pitch,
  // the stance hooves keep to the ground. The shape is drawn standing and posed by bones (the
  // Recorder above); the springs that carry every dot trail by about 0.15 s, so the pose leads.
  // ======================================================================
  var STRIDE = 3.6;          // seconds per stride
  function buildHorse(RB) {
    var gy = -0.8, k, i, D2R = Math.PI / 180;
    var B = new Recorder(RB, Math.min(RB.d, 1.7)), f = B.d / 1.625;
    var DIM = X1, PALE = X2;                     // roles 5 and 6: the coat and the hair
    function fl(total, strands) { return Math.max(2, Math.round(total * f / strands)); }

    // ---- the skeleton, standing ----
    var bones = [];
    function bone(x, y) { bones.push([x, y]); return bones.length - 1; }
    function fixed(b) { var o = { a: b, b: b, w: 0 }, s = function () { return o; }; s.bone = b; return s; }
    var C0 = [0, 0.1], NECK0 = [0.5, 0.26], POLL = [0.94, 0.68], SEAT = [0, 0.42];
    var BODY = bone(C0[0], C0[1]), NECK = bone(NECK0[0], NECK0[1]), HEAD = bone(POLL[0], POLL[1]), TORSO = bone(SEAT[0], SEAT[1]);
    // segment angles from straight down, degrees, positive when the lower end is ahead; keyframes
    // over one leg cycle from touchdown (u = 0), stance until u = DUTY
    var DUTY = 0.36;
    var FORE = { u: [0, 0.18, 0.36, 0.5, 0.65, 0.82],
      ang: [[-18, -32, -48, -42, -20, -10], [25, 0, -30, -15, 40, 55], [25, 0, -32, -105, -60, 25], [30, 55, -20, -135, -95, 10]] };
    var HIND = { u: [0, 0.18, 0.36, 0.52, 0.7, 0.86],
      ang: [[45, 25, 0, 12, 45, 55], [-15, -40, -52, -45, -10, -5], [20, 0, -30, -75, -30, 18], [40, 55, -15, -105, -60, 25]] };
    var FL = [0.27, 0.3, 0.24, 0.08], HL = [0.32, 0.36, 0.22, 0.08];
    var legs = [
      { root: [-0.47, 0.12], z: -0.11, len: HL, rest: [25, -35, -4, 40], key: HIND, off: 0.0, near: false, r: [0.15, 0.1, 0.052, 0.042, 0.032] },
      { root: [-0.45, 0.12], z: 0.11, len: HL, rest: [25, -35, -4, 40], key: HIND, off: 0.1, near: true, r: [0.15, 0.1, 0.052, 0.042, 0.032] },
      { root: [0.5, 0.08], z: -0.1, len: FL, rest: [-32, 0, 0, 40], key: FORE, off: 0.28, near: false, r: [0.12, 0.078, 0.05, 0.04, 0.032] },
      { root: [0.52, 0.08], z: 0.11, len: FL, rest: [-32, 0, 0, 40], key: FORE, off: 0.4, near: true, r: [0.12, 0.078, 0.05, 0.04, 0.032] }
    ];
    legs.forEach(function (L) {
      var p = L.root, j;
      L.bones = []; L.J = [p];
      for (j = 0; j < 4; j++) {
        L.bones.push(bone(p[0], p[1]));
        var a = L.rest[j] * D2R;
        p = [p[0] + L.len[j] * Math.sin(a), p[1] - L.len[j] * Math.cos(a)];
        L.J.push(p);
      }
    });
    // a leg point rides its nearest segment, blended half and half at the joints
    function legSkin(L) {
      return function (p) {
        var best = 1e9, bj = 0, bs = 0, j;
        for (j = 0; j < 4; j++) {
          var A = L.J[j], E = L.J[j + 1], dx = E[0] - A[0], dy = E[1] - A[1];
          var s = clamp(((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / (dx * dx + dy * dy), 0, 1);
          var ex = A[0] + dx * s - p[0], ey = A[1] + dy * s - p[1], d = ex * ex + ey * ey;
          if (d < best - 1e-9) { best = d; bj = j; bs = s; }
        }
        var a = L.bones[bj];
        if (bs < 0.2) return { a: a, b: bj ? L.bones[bj - 1] : BODY, w: 0.5 * (1 - bs / 0.2) };
        if (bs > 0.8 && bj < 3) return { a: a, b: L.bones[bj + 1], w: 0.5 * (bs - 0.8) / 0.2 };
        return { a: a, b: a, w: 0 };
      };
    }
    // the neck bends away from the body gradually
    var ND = vnorm([POLL[0] - NECK0[0], POLL[1] - NECK0[1], 0]);
    function neckSkin(p) { return { a: BODY, b: NECK, w: smooth(-0.12, 0.2, (p[0] - NECK0[0]) * ND[0] + (p[1] - NECK0[1]) * ND[1]) }; }

    // ---- the pose at stride phase t ----
    var P = new Float64Array(bones.length * 4), S = { ph: 0 };
    function key(K, j, u) {                                  // periodic Catmull-Rom over the keyframes
      var us = K.u, v = K.ang[j], m = us.length, s = 0;
      while (s + 1 < m && us[s + 1] <= u) s++;
      var u0 = us[s], u1 = s + 1 < m ? us[s + 1] : 1, x = (u - u0) / (u1 - u0);
      var a0 = v[(s + m - 1) % m], a1 = v[s], a2 = v[(s + 1) % m], a3 = v[(s + 2) % m];
      return 0.5 * (2 * a1 + (a2 - a0) * x + (2 * a0 - 5 * a1 + 4 * a2 - a3) * x * x + (3 * a1 - a0 - 3 * a2 + a3) * x * x * x);
    }
    function set(b, x, y, d) { P[b * 4] = x; P[b * 4 + 1] = y; P[b * 4 + 2] = Math.cos(d); P[b * 4 + 3] = Math.sin(d); }
    var base = null;
    function pose(t) {
      t = frac(t + 0.15 / STRIDE); S.ph = t;
      var phi = 0.06 * Math.sin(TAU * (t + 0.05)), cp = Math.cos(phi), sp = Math.sin(phi);
      function onBody(q) { var x = q[0] - C0[0], y = q[1] - C0[1]; return [C0[0] + cp * x - sp * y, C0[1] + sp * x + cp * y]; }
      set(BODY, C0[0], C0[1], phi);
      var dn = -0.9 * phi + 0.07 * Math.sin(TAU * (t - 0.12)), dh = 0.45 * phi - 0.05 * Math.sin(TAU * (t - 0.12));
      var no = onBody(NECK0), cn = Math.cos(phi + dn), sn = Math.sin(phi + dn), lx = POLL[0] - NECK0[0], ly = POLL[1] - NECK0[1];
      set(NECK, no[0], no[1], phi + dn);
      set(HEAD, no[0] + cn * lx - sn * ly, no[1] + sn * lx + cn * ly, phi + dn + dh);
      var so = onBody(SEAT);
      set(TORSO, so[0], so[1], 0.3 * phi + 0.025 * Math.sin(TAU * (t - 0.3)));
      // legs, and how far the stance hooves sit from the ground
      var sw = 0, sc = 0;
      legs.forEach(function (L) {
        var u = frac(t - L.off), p = onBody(L.root), th = 0, j;
        for (j = 0; j < 4; j++) {
          th = key(L.key, j, u) * D2R + phi;
          set(L.bones[j], p[0], p[1], th - L.rest[j] * D2R);
          p = [p[0] + L.len[j] * Math.sin(th), p[1] - L.len[j] * Math.cos(th)];
        }
        if (u < DUTY) {
          var w = Math.sin(Math.PI * u / DUTY), bottom = p[1] - 0.085 * Math.cos(th) - 0.045 * Math.abs(Math.sin(th));
          sw += w; sc += w * (gy - bottom);
        }
      });
      var a = clamp(sw, 0, 1), corr = sw > 0 ? sc / sw : 0;
      var dy = base === null ? corr : a * corr + (1 - a) * (base + 0.035);
      for (i = 0; i < bones.length; i++) P[i * 4 + 1] += dy;
    }
    // the height the body keeps while in the air: the mean of its support heights
    (function () {
      var s = 0, n = 0, j;
      for (j = 0; j < 60; j++) {
        pose(j / 60);
        var y = P[BODY * 4 + 1] - C0[1];
        s += y; n++;
      }
      base = s / n;
      pose(0);
    })();
    var rig = { bones: bones, P: P, pose: pose, speed: 1 / STRIDE };

    // arc-length lookup for a curve fn(t): u in 0..1 at even spacing -> t
    function even(fn, steps) {
      var cdf = [0], prev = fn(0);
      steps = steps || 80;
      for (var n = 1; n <= steps; n++) { var q = fn(n / steps); cdf.push(cdf[n - 1] + vlen(vsub(q, prev))); prev = q; }
      var len = cdf[steps];
      function t(u) {
        var target = clamp(u, 0, 1) * len, lo = 0, hi = steps;
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid; else hi = mid; }
        return (lo + (target - cdf[lo]) / ((cdf[hi] - cdf[lo]) || 1)) / steps;
      }
      return { t: t, len: len };
    }
    // a smooth line through points
    function curve(pts, role, dense, closed) {
      var s = spline(pts), e = even(s, 40);
      B.path(function (u) { return s(e.t(u)); }, e.len, role, { dense: dense || 1, min: 3, closed: closed });
    }

    // A limb through joints [x, y, z, r]: short straight runs with tight bends, so knees,
    // hocks and elbows read as joints. Dots on the surface, ink silhouettes front and back.
    function limb(J, o) {
      var pts = [], rs = [], n;
      function push(a, b, u) { pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]); rs.push([lerp(a[3], b[3], u), 0, 0]); }
      for (n = 0; n < J.length; n++) {
        if (n > 0) push(J[n - 1], J[n], 0.84);
        push(J[n], J[n], 0);
        if (n + 1 < J.length) push(J[n], J[n + 1], 0.16);
      }
      var c = spline(pts), rr = spline(rs), e = even(c, 90), rsum = 0;
      for (n = 0; n < J.length; n++) rsum += J[n][3];
      function at(u, th, g) {
        var t = e.t(u), a = c(clamp(t - 0.004, 0, 1)), b = c(clamp(t + 0.004, 0, 1)), m = c(t);
        var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1, r = rr(t)[0] * (g || 1);
        return [m[0] - dy / l * Math.cos(th) * r, m[1] + dx / l * Math.cos(th) * r, m[2] + Math.sin(th) * r * 0.85];
      }
      B.fill(TAU * rsum / J.length * e.len * (o.k || 1), o.role, function (q, of) { return at((q + 0.5) / of, q * GA, 1); });
      if (o.edge !== undefined) {
        var u0 = o.from || 0;
        [0, Math.PI].forEach(function (th) {
          B.path(function (u) { return at(lerp(u0, 1, u), th, 1.0); }, e.len * (1 - u0), o.edge, { dense: o.dense || 1.1, min: 4 });
        });
      }
      return at;
    }

    // A hoof: coronet c, leg axis a (unit, toward the sole), front normal n; a small dark wedge.
    function hoof(c, a, n, z, near) {
      var h = 0.085, p = [vadd(c, vmul(n, -0.038)), vadd(c, vmul(n, 0.04)), vadd(vadd(c, vmul(a, h)), vmul(n, 0.07)),
        vadd(vadd(c, vmul(a, h * 0.92)), vmul(n, -0.045))];
      p = p.map(function (q) { return [q[0], q[1], z]; });
      B.poly(p, INK, true, { dense: near ? 1.6 : 1.0, min: 3 });
      B.fill(near ? 0.08 : 0.05, INK, function (q, of) {
        var u = frac(q * 0.618034), v = (q + 0.5) / of, top = [lerp(p[0][0], p[1][0], u), lerp(p[0][1], p[1][1], u)],
          bot = [lerp(p[3][0], p[2][0], u), lerp(p[3][1], p[2][1], u)];
        return [lerp(top[0], bot[0], v), lerp(top[1], bot[1], v), z + (frac(q * 0.7548) - 0.5) * 0.07];
      });
    }
    function leg(L) {
      B.skin = legSkin(L);
      var pts = L.J.map(function (j, n) { return [j[0], j[1], L.z, L.r[n]]; }), tot = L.len[0] + L.len[1] + L.len[2] + L.len[3];
      // the outline starts below the belly: the top of the leg is inside the body
      limb(pts, { role: DIM, k: L.near ? 3.2 : 2.2, edge: L.near ? INK : DIM, dense: L.near ? 1.2 : 0.9, from: 0.75 * L.len[0] / tot });
      var a = L.J[3], b = L.J[4], ax = vnorm([b[0] - a[0], b[1] - a[1], 0]);
      hoof([b[0], b[1], L.z], ax, [-ax[1], ax[0], 0], L.z, L.near);
    }

    // ---- the horse ----
    // body and neck in one loft, level, the neck reaching forward as at the gallop; then the head
    var body = loft([[-0.7, 0.15, 0.04, 0.04], [-0.64, 0.13, 0.16, 0.13], [-0.5, 0.1, 0.265, 0.2], [-0.26, 0.09, 0.27, 0.21],
      [0.0, 0.1, 0.28, 0.215], [0.24, 0.12, 0.285, 0.21], [0.44, 0.19, 0.265, 0.185], [0.6, 0.32, 0.215, 0.145],
      [0.73, 0.45, 0.175, 0.115], [0.85, 0.56, 0.14, 0.095], [0.95, 0.64, 0.115, 0.085]]);
    // the head drawn about the old poll, then set on the new one and turned forward
    var HR = 0.3, hc = Math.cos(HR), hs = Math.sin(HR);
    function hp(p, sc) {
      var x = (p[0] - 0.76) * (sc || 1), y = (p[1] - 0.99) * (sc || 1);
      return [POLL[0] + hc * x - hs * y, POLL[1] + hs * x + hc * y, p[2] || 0];
    }
    var head = loft([[0.76, 0.99, 0.115, 0.08], [0.83, 0.9, 0.125, 0.088], [0.9, 0.77, 0.092, 0.07], [0.955, 0.64, 0.068, 0.056],
      [0.985, 0.54, 0.058, 0.048], [0.995, 0.495, 0.03, 0.03]].map(function (s) {      // about 0.4 of the body's length
      var q = hp([s[0], s[1]], 0.9);
      return [q[0], q[1], s[2] * 0.93, s[3] * 0.93];
    }));
    // t along the body for a given x (the spine runs forward the whole way)
    var tx = [];
    for (i = 0; i <= 200; i++) tx.push(body.at(i / 200, 0, 1e-6)[0]);
    function tAt(x) { for (i = 1; i < 200 && tx[i] < x; i++); return (i - 1 + (x - tx[i - 1]) / ((tx[i] - tx[i - 1]) || 1)) / 200; }
    // a point on the near (sg = 1) or far (sg = -1) side of the barrel at x, y
    function side(x, y, g, sg) {
      var t = tAt(x), c = body.at(t, 0, 1e-6), top = body.at(t, 0, 1);
      return body.at(t, (sg || 1) * Math.acos(clamp((y - c[1]) / ((top[1] - c[1]) || 1), -1, 1)), g || 1.02);
    }

    B.skin = neckSkin;
    body.fill(B, DIM, 3.6);
    body.line(B, 0, INK, 2.3, 1.0, { dense: 1.15 });                 // topline: croup, back, withers, crest
    body.line(B, Math.PI, INK, 2.1, 1.0, { dense: 1.0 });            // belly, chest, throat
    // near-side anatomy, lightly: shoulder blade, the stifle fold, the quarters
    B.skin = fixed(BODY);
    function onSide(pts, role, dense) { curve(pts.map(function (p) { return side(p[0], p[1], 1.01); }), role, dense); }
    onSide([[0.3, 0.4], [0.38, 0.24], [0.48, 0.08]], DIM, 1.0);
    onSide([[-0.36, 0.3], [-0.31, 0.12], [-0.29, -0.06]], DIM, 1.0);
    onSide([[-0.6, 0.24], [-0.6, 0.06], [-0.54, -0.1]], DIM, 0.9);

    // head: profile (forehead, nasal bone, muzzle), jaw and the muzzle's end in ink
    B.skin = fixed(HEAD);
    head.fill(B, DIM, 4.2);
    head.line(B, 0, INK, 0.62, 1.0, { dense: 1.6 });
    head.line(B, Math.PI, INK, 0.6, 1.0, { dense: 1.4 });
    head.ring(B, 0.97, INK, 1.0, 1.4);
    // the round cheek (jowl) on the near side
    curve([head.at(0.06, 2.6, 1.0), head.at(0.2, 2.2, 1.0), head.at(0.3, 1.5, 1.0), head.at(0.22, 1.0, 1.0)], INK, 1.2);
    // eye, nostril, mouth
    var eye = head.at(0.24, 0.85, 1.03);
    curve([vadd(eye, [-0.018, 0.006, 0]), vadd(eye, [0, 0.013, 0.002]), vadd(eye, [0.018, -0.004, 0]), vadd(eye, [0, -0.01, 0.002])], INK, 2.2, true);
    B.pt(eye[0], eye[1], eye[2] + 0.004, INK); B.pt(eye[0] + 0.004, eye[1], eye[2] + 0.004, INK);
    curve([head.at(0.84, 0.6, 1.02), head.at(0.9, 0.75, 1.03), head.at(0.88, 1.1, 1.02)], INK, 2.0);
    curve([head.at(0.97, 2.0, 1.02), head.at(0.9, 2.3, 1.02), head.at(0.84, 2.5, 1.0)], INK, 1.6);
    // ears, pricked forward
    [-1, 1].forEach(function (sg) {
      var b0 = hp([0.74, 1.04, sg * 0.05]), b1 = hp([0.8, 1.035, sg * 0.05]), tip = hp([0.815, 1.15, sg * 0.045]);
      curve([b0, hp([0.755, 1.11, sg * 0.05]), tip], sg > 0 ? INK : DIM, 1.8);
      curve([tip, hp([0.81, 1.09, sg * 0.05]), b1], sg > 0 ? INK : DIM, 1.8);
      B.fill(0.03, DIM, function (n, of) {
        var u = frac(n * 0.618), v = Math.sqrt((n + 0.5) / of), bx = lerp(b0[0], b1[0], u), by = lerp(b0[1], b1[1], u);
        return [lerp(bx, tip[0], 1 - v), lerp(by, tip[1], 1 - v), sg * 0.048];
      });
    });
    // forelock between the ears
    [-0.02, 0, 0.02].forEach(function (z, n) {
      curve([hp([0.77, 1.04, z]), hp([0.82, 1.0, z + 0.01]), hp([0.84 + n * 0.01, 0.93, z + 0.02])], PALE, 1.2);
    });
    // dark bridle: crownpiece, browband, cheekpiece, noseband, bit
    head.ring(B, 0.06, INK, 1.04, 1.1);
    curve([head.at(0.06, 0.4, 1.05), head.at(0.12, 0.2, 1.06), head.at(0.16, 0.05, 1.06), head.at(0.12, -0.3, 1.05)], INK, 1.2);
    [-1, 1].forEach(function (sg) {
      B.path(function (t) { return head.at(0.06 + 0.66 * t, sg * 1.75, 1.05); }, 0.42, INK, { dense: sg > 0 ? 1.3 : 0.7 });
    });
    head.ring(B, 0.72, INK, 1.06, 1.3);
    var bit = head.at(0.86, 2.0, 1.06), bitF = head.at(0.86, -2.0, 1.06);
    B.circle(bit, X, Y, 0.018, INK, { min: 8 });

    // legs, standing; the rig gallops them
    legs.forEach(leg);

    // cardinal saddle cloth with a thin gold edge, mostly on the near side
    B.skin = fixed(BODY);
    var cx0 = -0.2, cx1 = 0.2, cyb = -0.02;
    [-1, 1].forEach(function (sg) {
      var near = sg > 0;
      B.fill(near ? 0.7 : 0.15, ACCENT, function (n, of) {
        var u = frac(n * 0.7548776662), v = frac(n * 0.5698402910), x = lerp(cx0, cx1, u);
        return side(x, lerp(0.42, cyb + 0.03 * Math.sin(u * Math.PI), v), 1.025, sg);
      });
      if (!near) return;
      B.path(function (t) { var x = lerp(cx0, cx1, t); return side(x, cyb + 0.03 * Math.sin(t * Math.PI), 1.03, sg); }, 0.42, HIGH, { dense: 1.1 });
      [cx0, cx1].forEach(function (x) {
        B.path(function (t) { return side(x, lerp(cyb, 0.4, t), 1.03, sg); }, 0.4, ACCENT, { dense: 1.0 });
      });
    });

    // ---- the rider ----
    // Drawn at a man's size, then scaled about the seat so his seated height is about 0.55 of
    // the horse's height at the withers. Seat, skirt and legs ride the horse; the torso, arms,
    // sword, helmet and cape ride his own bone, which counters the horse's pitch.
    var RS = 1.1, SY = 0.42;
    function rp(p) { return [p[0] * RS, SY + (p[1] - SY) * RS, p[2] * RS]; }
    function rj(J) { return J.map(function (j) { var q = rp(j); return [q[0], q[1], q[2], j[3] * RS]; }); }
    function rst(St) { return St.map(function (s) { var q = rp([s[0], s[1], 0]); return [q[0], q[1], s[2] * RS, s[3] * RS]; }); }
    // skirt: a short flared band of cardinal strips over the cloth, gold on the near hem
    var sk0 = rp([0.0, 0.45, 0]), sk1 = rp([-0.015, 0.34, 0]), r0 = 0.11 * RS, r1 = 0.165 * RS;
    tube(B, sk0, sk1, r0, r1, ACCENT, 5.0);
    for (k = 0; k < 12; k++) {
      (function (a) {
        B.seg(vadd(sk0, [Math.cos(a) * r0, 0, Math.sin(a) * r0]), vadd(sk1, [Math.cos(a) * r1, 0, Math.sin(a) * r1]), ACCENT, { dense: 1.0, min: 3 });
      })(k / 12 * TAU);
    }
    B.path(function (t) { var a = lerp(-0.2, Math.PI + 0.2, t); return vadd(sk1, [Math.cos(a) * r1, 0, Math.sin(a) * r1]); }, Math.PI * r1, HIGH, { dense: 1.2 });
    // legs: thigh along the horse's side, lower leg hanging below the barrel, black boot
    [1, -1].forEach(function (sg) {
      var near = sg > 0, z0 = sg * 0.12, z1 = sg * 0.23, ed = near ? INK : DIM;
      limb(rj([[0.0, 0.42, z0, 0.068], [0.19, 0.25, z1, 0.055]]), { role: DIM, k: near ? 10 : 2, edge: ed, dense: 2 });
      limb(rj([[0.19, 0.25, z1, 0.05], [0.155, 0.08, z1, 0.042]]), { role: DIM, k: near ? 10 : 2, edge: ed, dense: 2 });
      limb(rj([[0.16, 0.1, z1, 0.046], [0.125, -0.09, z1, 0.038], [0.21, -0.15, z1, 0.026]]), { role: INK, k: near ? 9 : 2, edge: ed, dense: 1.8 });
    });
    // torso: a dark breastplate over a cardinal tunic, leaning a little forward
    B.skin = fixed(TORSO);
    var torso = loft(rst([[0.0, 0.43, 0.085, 0.125], [0.02, 0.53, 0.095, 0.13], [0.045, 0.65, 0.105, 0.145], [0.06, 0.73, 0.072, 0.12]]));
    torso.fill(B, INK, 7.0);
    torso.line(B, 0, INK, 0.36, 1.0, { dense: 1.6 });
    torso.line(B, Math.PI, INK, 0.36, 1.0, { dense: 1.6 });
    tube(B, rp([0.065, 0.74, 0]), rp([0.075, 0.8, 0]), 0.035 * RS, 0.032 * RS, DIM, 3.0);
    // arms: short cardinal sleeves; the right (near) arm raised with the sword, the left on the reins
    var hand = rp([0.25, 1.0, 0.2]), handL = rp([0.29, 0.56, -0.1]);
    limb(rj([[0.06, 0.73, 0.15, 0.05], [0.12, 0.8, 0.18, 0.044]]), { role: ACCENT, k: 7, edge: ACCENT, dense: 1.4 });
    limb(rj([[0.12, 0.8, 0.18, 0.04], [0.175, 0.875, 0.2, 0.036], [0.25, 1.0, 0.2, 0.03]]), { role: DIM, k: 6, edge: INK, dense: 1.4 });
    limb(rj([[0.06, 0.73, -0.15, 0.05], [0.08, 0.64, -0.17, 0.044]]), { role: ACCENT, k: 4, edge: ACCENT });
    limb(rj([[0.08, 0.64, -0.17, 0.04], [0.1, 0.55, -0.17, 0.036], [0.29, 0.56, -0.1, 0.03]]), { role: DIM, k: 3, edge: DIM });
    ellipsoid(B, hand, 0.028, 0.028, 0.026, INK, 3);
    // the short sword, up and forward: grip, small gold guard, leaf blade with a running light
    var dir = vnorm([0.42, 0.9, 0.04]), sideV = vnorm(vcross(dir, Z)), bl = 0.36;
    var guard = vadd(hand, vmul(dir, 0.035));
    B.seg(vsub(hand, vmul(dir, 0.05)), guard, INK, { dense: 2, min: 4 });
    B.seg(vsub(guard, vmul(sideV, 0.045)), vadd(guard, vmul(sideV, 0.045)), HIGH, { dense: 2, min: 4 });
    function blade(t, sg) { return vadd(vadd(guard, vmul(dir, bl * t)), vmul(sideV, sg * (0.026 * Math.sin(Math.PI * Math.pow(t, 0.7)) * (1 - 0.25 * t) + 0.009 * (1 - t)))); }
    [-1, 1].forEach(function (sg) { B.path(function (t) { return blade(t, sg); }, bl, HIGH, { dense: 1.7 }); });
    B.path(function (t) { return vadd(guard, vmul(dir, bl * t)); }, bl, HIGH, { dense: 0.8 });
    B.flow(Math.max(3, Math.round(8 * f)), HIGH, 0.22, function (t) { return vadd(guard, vmul(dir, bl * (0.05 + 0.92 * t))); });
    // head: a gray Corinthian helmet the size of a man's head, tall cardinal crest front to back
    helmet(B, { s: 0.24, c: rp([0.085, 0.895, 0]), yaw: Math.PI / 2, lines: 0.6, crest: 22, crestH: 1.7, crestFlow: 110 * f,
      fill: 0.9, mesh: DIM, speed: 0.08, gold: false });
    // cape: a short cardinal sheet from behind the shoulders, streaming back
    var cs = 7, cp = fl(110, cs);
    function cape(s, t, w) {
      var z = (s - 0.5) * 0.28 * (1 + 0.35 * t), fl2 = w * 0.022 * Math.sin(t * 5 + s * 4 + TAU * 2 * S.ph);
      return rp([0.0 - 0.13 * t - 0.12 * t * t + fl2, 0.74 - 0.19 * t + 0.02 * Math.cos((s - 0.5) * 3) * t + fl2 * 0.6, z - 0.04]);
    }
    for (k = 0; k < cs; k++) {
      (function (s) { B.path(function (t) { return cape(s, t, 0); }, 0.3, ACCENT, { dense: 0.8, min: 4 }); })(k / (cs - 1));
    }
    B.path(function (s) { return cape(s, 1, 0); }, 0.36, ACCENT, { dense: 1.0 });
    B.flow(cs * cp, ACCENT, 0.12, function (t, kk) { return cape((kk % cs) / (cs - 1), t, 1); },
      function (kk) { return ((kk / cs) | 0) / cp + (kk % cs) * 0.03; });
    // reins: a fine pair from the left hand to the bit, one each side of the neck
    B.skin = function (p) { return { a: TORSO, b: HEAD, w: smooth(handL[0], bit[0], p[0]) }; };
    [[bit, 0.15], [bitF, -0.15]].forEach(function (r) {
      curve([handL, [0.5, 0.56, r[1] * 0.7], [0.7, 0.53, r[1]], [0.9, 0.46, r[1] * 0.6], r[0]], INK, 0.8);
    });

    // ---- hair: a long white mane streaming off the crest, a full tail flying behind ----
    B.skin = fixed(NECK);
    var nm = 30, mp = fl(300, nm), t0 = tAt(0.36);
    function mane(s, u, wave) {
      var tt = lerp(t0, 0.985, s), r = body.at(tt, -0.3, 1.0);
      var L = (0.13 + 0.17 * frac(s * 5.31 + 0.2) + 0.07 * Math.sin(Math.PI * s)) * (1 - 0.4 * s * s);
      var w = (0.024 + 0.008 * wave) * Math.sin(u * 7 + s * 23 + wave * (0.7 + TAU * S.ph)) * Math.sqrt(u);
      return [r[0] - L * (0.85 * u + 0.1 * u * u), r[1] - L * (0.05 * u + 0.35 * u * u) + w,
        r[2] - 0.03 - 0.07 * u + (frac(s * 7.618) - 0.5) * 0.07];
    }
    for (k = 0; k < nm; k++) {
      (function (s) { B.path(function (u) { return mane(s, u, 0); }, 0.24, PALE, { dense: 0.9, min: 4, dots: k % 3 !== 0 }); })(k / (nm - 1));
    }
    B.flow(nm * mp, PALE, 0.08, function (t, kk) { return mane((kk % nm) / (nm - 1), t, 1); },
      function (kk) { return ((kk / nm) | 0) / mp + (kk % nm) * 0.023; });
    // tail: lifted and streaming, swinging a little behind the stride
    B.skin = fixed(BODY);
    var root = body.at(0.03, 0.4, 1.0), ns = 20, tp = fl(300, ns);
    function tail(s, u, wave) {
      var sp = s - 0.5, a = Math.abs(sp), w = wave * 0.04 * Math.sin(u * 5.5 + s * 9 + wave * TAU * S.ph) * u;
      var sw = 0.16 * Math.sin(TAU * (S.ph - 0.25)) * u, r0x = root[0] - 0.09 * frac(s * 3.618), r0y = root[1] - 0.04 * frac(s * 3.618);
      var x = -0.3 * u - 0.06 * u * u + sp * 0.2 * u, y = 0.05 * u - 0.4 * Math.pow(u, 1.5) + a * 0.06 * u;
      return [r0x + x * Math.cos(sw) - y * Math.sin(sw) + w * 0.4, r0y + x * Math.sin(sw) + y * Math.cos(sw) + w, sp * 0.16 * (0.3 + u)];
    }
    for (k = 0; k < ns; k++) {
      (function (s) { B.path(function (u) { return tail(s, u, 0); }, 0.6, PALE, { dense: 0.55, min: 5 }); })(k / (ns - 1));
    }
    B.flow(ns * tp, PALE, 0.07, function (t, kk) { return tail((kk % ns) / (ns - 1), t, 1.3); },
      function (kk) { return ((kk / ns) | 0) / tp + (kk % ns) * 0.019; });

    // ---- FIGHT ON on a low bank in front of the horse, then a victory hand ----
    // A ring that rises inward at about 35 degrees, so the words stay legible from a camera
    // 15 to 30 degrees above the ground. Letters are cardinal, the band is edged in gold.
    var text = [], tlines = [];
    (function () {
      var cols = [], word = "FIGHT ON", n, r, c;
      for (n = 0; n < word.length; n++) {
        var ch = word[n];
        if (ch === " ") { cols.push(null, null); continue; }
        for (c = 0; c < 5; c++) cols.push(FONT[ch].map(function (row) { return row[c] === "1"; }).reverse());
        cols.push(null);
      }
      cols.push(null);
      for (c = 0; c < 9; c++) cols.push(VICTORY.map(function (row) { return row[c] === "1"; }).reverse());
      var RX = 2.6, RZ = 0.74, CW = 0.034, RW = 0.046, RISE = 0.7, ox = -0.04;
      // the ellipse by arc length, starting at the front
      var M = 400, cum = [0], A = [], j;
      for (j = 0; j <= M; j++) A.push(Math.PI / 2 + Math.PI * (j / M - 0.5));
      for (j = 1; j <= M; j++) cum.push(cum[j - 1] + Math.hypot(RX * (Math.cos(A[j]) - Math.cos(A[j - 1])), RZ * (Math.sin(A[j]) - Math.sin(A[j - 1]))));
      var mid = cum[M / 2];
      function angAt(s) {                                    // s: arc length from the front, + toward +x
        var target = mid - s, lo = 0, hi = M;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (cum[m] < target) lo = m; else hi = m; }
        return lerp(A[lo], A[hi], (target - cum[lo]) / ((cum[hi] - cum[lo]) || 1));
      }
      function place(s, q) {                                 // q: distance inward from the outer edge
        var a = angAt(s), nx = Math.cos(a) / RX, nz = Math.sin(a) / RZ, l = Math.hypot(nx, nz);
        return [ox + RX * Math.cos(a) - nx / l * q, gy + 0.004 + q * RISE, RZ * Math.sin(a) - nz / l * q];
      }
      var span = cols.length * CW, s0 = -span / 2 - 0.2, sub = [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]];
      cols.forEach(function (col, ci) {
        if (!col) return;
        col.forEach(function (on, ri) {
          if (!on) return;
          sub.forEach(function (d) {
            var p = place(s0 + (ci + 0.5 + d[0]) * CW, (ri + 0.6 + d[1]) * RW);
            text.push([p[0], p[1], p[2], ACCENT]);
          });
        });
      });
      // gold edges above and below the band
      [[-0.6, s0 - 0.04, s0 + span - 9 * CW + 0.02], [8.1, s0 - 0.04, s0 + span - 9 * CW + 0.02]].forEach(function (e) {
        var n0 = text.length, steps = Math.max(8, Math.round((e[2] - e[1]) * SPACING * B.d * 0.9));
        for (j = 0; j <= steps; j++) {
          var p = place(lerp(e[1], e[2], j / steps), e[0] * RW);
          text.push([p[0], p[1], p[2], HIGH]);
          if (j) tlines.push(n0 + j - 1, n0 + j);
        }
      });
    })();

    // ---- hand it all to the Builder ----
    var N = Math.round(RB.d * 3200), shadow = Math.round(N * 0.012);
    B.emit(N - text.length - shadow, rig);
    var t0i = RB.role.length;
    text.forEach(function (p) { RB.pt(p[0], p[1], p[2], p[3]); });
    for (i = 0; i < tlines.length; i += 2) RB.lines.push(t0i + tlines[i], t0i + tlines[i + 1], HIGH);
    // ground: a soft shadow under the hooves
    RB.fill(1, FAINT, function (n, of) {
      var r = Math.sqrt((n + 0.5) / of), a = n * GA;
      return [-0.02 + Math.cos(a) * r * 0.8, gy - 0.005, Math.sin(a) * r * 0.26];
    });
  }
    F.register({ slug: "usc-horse", build: buildHorse, seed: 202,
      bake: { yaw: 0.16, scale: 0.9 }, view: { rest: 15, min: 5, max: 30 }, push: 0,
      palette: [C.paper, C.cardinal, C.gold, C.faint, C.dim, C.faint] });
  })();
})();
