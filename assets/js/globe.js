/* ============================================================
   GLOBE: the spinnable "Three cities" globe (first built as the
   lab prototype in styles/themes/playground/globe/).

   A dotted globe on a 2D canvas, no libraries.
   - View: yaw and pitch with angular velocity. While a target is set
     (a city, a trip, or the scroll position) a damped spring pulls the
     view toward it. With no target the globe coasts on friction and
     then drifts slowly.
   - Drag turns the globe 1:1. On release it keeps the pointer's
     velocity; as it slows, a city near where it will stop pulls it in.
   - Scroll: route stops (elements with class tc-stop and data-city,
     inside the root or passed as options.stops), if any, set a position
     along the great-circle path between their cities, and the view
     springs to it. With none, the globe holds a city.
   - Pointer: a small, tight swell. Dots right under the cursor lift off
     the sphere on their own springs and blend toward the red accent, and
     a tiny map pin marks the spot. None of it under reduced motion.
   - Land: the continents as dots, from coarse coastline polygons (the
     same as the globe form in assets/js/figure.js), over a quiet grid.
     Dots on a coastline are drawn a touch larger and darker.
   Cities and stops are read from the page markup, colors from the site
   tokens. City labels are plain text with a hairline leader to the pin.
   One engine serves two globes: the Three cities globe (the defaults) and
   the Home tour's photo trips globe (no arcs, no clocks, a fixed view).

   WHERE IT IS ALLOWED (DESIGN.md, "3D scenes"): the Home tour and the
   Playground. LOADING: front matter `scenes: ["figure", "globe"]` adds
   styles/globe.css and this file (defer). MARKUP: the include
   _includes/globe-stage.html renders the stage and one button per city
   from _data/cities.yml (or another list, such as _data/trips.yml); wrap
   it in a root element with data-globe.

   API.

       var globe = Globe.mount(root, options)   // the same controller if already mounted
       Globe.get(root)                          // controller or null
       Globe.mountAll(scope)                    // mount every [data-globe] (done once at load;
                                                // data-globe-manual opts a root out)

   root: an element holding the globe-stage markup (.tc-stage > .tc-globe >
   canvas.tc-canvas, .tc-cities > button.tc-city[data-city][data-lat][data-lon]),
   optionally one .tc-file[data-city] panel per city (it gets .is-active).
   Or a bare <canvas>, with options.cities.
   A button may also carry data-label, data-label-side and data-label-lift (see label,
   side and lift below).

   options (all optional):
       cities       [{ slug, name, lat, lon, tz, label, side, lift }] instead of reading the buttons
                      label  text drawn beside the pin (default: the name in capitals; "" for none)
                      side   "left" or "right": which side of the pin the label sits
                             (default: left on the right of the globe, right elsewhere)
                      lift   px the label sits above the pin head (default 14; negative: below)
       city         slug shown first (default: the first city)
       stops        elements with data-city that drive the globe by scroll
       stage        element that sizes the canvas (default: .tc-stage, or the canvas's parent)
       interactive  true (default): drag, throw, tap a pin, arrow keys
       autoStart    true (default). false: nothing animates until start().
       arcs         true (default): routes between every pair of cities, and a traveller on the
                    route being flown. false: pins only.
       clocks       true (default): local time beside each label and in the [data-tc-time]
                    elements of the root. false: no clocks.
       view         { lat, lon }: the view rests there whatever city is selected (picking one
                    marks it, the globe stays put); a drag or a throw turns it and it springs back.
                    Default: none, the view travels to the selected city.
       spin         radians per second (with view): instead of resting, the globe turns slowly
                    eastward at the view's latitude, so pins all round the world come by; a drag
                    or a throw turns it and it eases back into the slow turn. Default: 0.
       onSelect(slug, { slug, name, lat, lon, source })
                    called whenever the selected city changes, the first one included.
                    source: "init", "user" (pin, button, key), "api", "scroll" or "throw".

   controller:
       selectCity(slug)        travel to a city; false for an unknown slug
       getCity()               selected slug
       cities                  every slug
       spin(radiansPerSecond)  a throw
       setInteractive(bool), start(), stop(), isRunning(), isReduced(), resize(), destroy()
       root, canvas

   event on the root (it bubbles): "globe:select", detail as onSelect's second argument.

   It looks after itself: resize and device pixel ratio (capped at 2), token colors re-read
   on a theme or mode change, paused offscreen and in a hidden tab, and under reduced
   motion one still frame per change with no travel. Several globes can share a page.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- constants ---------- */
  var TAU = Math.PI * 2;
  var DEG = Math.PI / 180;
  var CAM = 3.6;                              // camera distance, in globe radii
  var HORIZON = 1 / CAM;                      // surface points with z above this face the camera
  var LIMB = Math.sqrt(CAM * CAM - 1) / CAM;  // scales the unit sphere so its outline is R px
  var PITCH_FACTOR = 0.72;                    // tilt less than a city's latitude: it sits above centre
  var PITCH_MAX = 1.15;
  var SPRING_K = 42;                          // view spring stiffness
  var DAMP_SELECT = 7.5;                      // under-damped: a few degrees of overshoot, then settles
  var DAMP_SCROLL = 10.5;                     // tighter while following the page
  var ERR_MAX = 0.55;                         // caps the pull, so a far target is approached at a cruise
  var FRICTION = 1.9;                         // free spin decay, per second
  var DRIFT = -0.035;                         // idle rotation, radians per second
  var V_MAX = 14;
  var V_CAPTURE = 1.5;                        // below this speed a nearby city can pull the globe in
  var CAPTURE = 0.5;                          // how near (radians) the stopping point must be
  var LIFT_K = 150, LIFT_C = 9, LIFT_PUSH = 0.12;
  var COAST_SIZE = 1.2, COAST_ALPHA = 1.22;   // coastline land dots against interior ones
  var COAST_STEP = 1.7;                       // degrees: a land dot with ocean this near is coast
  var PUFF_K = 55, PUFF_C = 7.5;
  var NIGHT = 0.58;                           // brightness of dots on the night side
  var PIN = 1.075;                            // pin head radius
  var DASH_PER = 3, DASH_LEN = 1.45;          // arc dashes, in arc samples
  var BUCKETS = 12;
  var LABEL_DX = 14, LABEL_DY = 14;           // where a city label sits from its pin head

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrapPi(a) {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  }
  function smooth(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeInOut(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function llToVec(latDeg, lonDeg) {
    var cl = Math.cos(latDeg * DEG);
    return [cl * Math.sin(lonDeg * DEG), Math.sin(latDeg * DEG), cl * Math.cos(lonDeg * DEG)];
  }
  function angleBetween(a, b) {
    return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  }
  /* point at fraction t along the great circle from a to b */
  function slerp(a, b, t, out) {
    var om = angleBetween(a, b);
    var so = Math.sin(om);
    if (so < 1e-4) {
      var s = t < 0.5 ? a : b;
      out[0] = s[0]; out[1] = s[1]; out[2] = s[2];
      return;
    }
    var ka = Math.sin((1 - t) * om) / so;
    var kb = Math.sin(t * om) / so;
    out[0] = a[0] * ka + b[0] * kb;
    out[1] = a[1] * ka + b[1] * kb;
    out[2] = a[2] * ka + b[2] * kb;
  }

  /* ---------- land: coarse coastlines as longitude, latitude pairs ----------
     The same polygons as the globe form in assets/js/figure.js (first drawn for the
     playground/morph prototype). Enough to read as the continents in dots. */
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
  var LAND_SPIRAL = 20000;   // spiral points over the whole sphere; about 5,600 fall on land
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

  /* a land dot is coast when any of eight neighbours one step away is ocean */
  function onCoast(lon, lat) {
    var dl = COAST_STEP / Math.max(0.2, Math.cos(lat * DEG));
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      var la = lat + COAST_STEP * Math.sin(a);
      if (la > 90 || la < -90) continue;
      var lo = lon + dl * Math.cos(a);
      if (lo > 180) lo -= 360;
      else if (lo < -180) lo += 360;
      if (!onLand(lo, la)) return true;
    }
    return false;
  }

  /* land dots as lat, lon pairs: an even spiral over the sphere, kept where it falls on a
     continent, with a coast flag per dot. Worked out once, the first time a globe mounts,
     and shared by every globe. */
  var landSeed = null, landCoast = null;
  function landDots() {
    if (landSeed) return landSeed;
    landSeed = [];
    var coast = [];
    for (var n = 0; n < LAND_SPIRAL; n++) {
      var lat = Math.asin(1 - 2 * (n + 0.5) / LAND_SPIRAL) / DEG;
      var lon = (((n * 2.399963 / DEG) % 360) + 360) % 360 - 180;
      if (onLand(lon, lat)) {
        landSeed.push(lat, lon);
        coast.push(onCoast(lon, lat) ? 1 : 0);
      }
    }
    landCoast = new Uint8Array(coast);
    return landSeed;
  }

  function mount(root, opts) {
    if (!root) return null;
    if (root._globe) return root._globe;
    opts = opts || {};
    var docEl = document.documentElement;
    var bare = String(root.tagName).toLowerCase() === 'canvas';       // a canvas alone: no buttons, no panel
    var canvas = bare ? root : root.querySelector('.tc-canvas');
    var stageCol = bare ? null : root.querySelector('.tc-stage-col');
    var stage = opts.stage || (bare ? root.parentNode : root.querySelector('.tc-stage'));
    var globeEl = bare ? root : root.querySelector('.tc-globe');
    var citiesEl = bare ? null : root.querySelector('.tc-cities');
    var readoutEl = bare ? null : root.querySelector('.tc-readout');
    var statusEl = bare ? null : root.querySelector('.tc-status');
    if (!stage || !globeEl || !canvas || !canvas.getContext) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // everything attached to the page is undone by destroy()
    var undo = [];
    function on(target, type, fn, o) {
      target.addEventListener(type, fn, o);
      undo.push(function () { target.removeEventListener(type, fn, o); });
    }

    var clocksOn = opts.clocks !== false;
    var view = opts.view && isFinite(opts.view.lat) && isFinite(opts.view.lon) ? llToVec(+opts.view.lat, +opts.view.lon) : null;
    var spinRate = view && +opts.spin > 0 ? +opts.spin : 0;   // a slow turn instead of a rest
    var REST_MODE = spinRate ? 'spin' : 'hold';

    /* ---------- cities: from options.cities, or from the buttons ---------- */
    var cities = [];
    var i, k;
    function addCity(c, btn) {
      var lat = parseFloat(c.lat), lon = parseFloat(c.lon);
      if (!isFinite(lat) || !isFinite(lon)) return;
      var slug = c.slug || '';
      var name = c.name || slug;
      var file = bare || !slug ? null : root.querySelector('.tc-file[data-city="' + slug + '"]');
      var lift = parseFloat(c.lift);
      cities.push({
        slug: slug, name: name, label: c.label == null ? name.toUpperCase() : String(c.label),
        side: c.side === 'left' || c.side === 'right' ? c.side : '',
        lift: isFinite(lift) ? lift : LABEL_DY,
        lat: lat, lon: lon,
        tz: clocksOn ? c.tz || '' : '',
        v: llToVec(lat, lon), btn: btn || null, file: file,
        clock: '', nameW: 0, nameSelW: 0, clockW: 0,
        hx: 0, hy: 0, front: false, burst: 0,
        h0: 0, h1: 0, h2: 0, h3: 0, labelOn: false
      });
    }
    if (opts.cities) {
      for (i = 0; i < opts.cities.length; i++) addCity(opts.cities[i], null);
    } else {
      var cityBtns = citiesEl ? citiesEl.querySelectorAll('.tc-city') : [];
      for (i = 0; i < cityBtns.length; i++) {
        var timeEl = cityBtns[i].querySelector('[data-tc-time]');
        addCity({
          slug: cityBtns[i].getAttribute('data-city'), name: cityBtns[i].getAttribute('data-name'),
          lat: cityBtns[i].getAttribute('data-lat'), lon: cityBtns[i].getAttribute('data-lon'),
          tz: timeEl ? timeEl.getAttribute('data-tc-time') : '',
          label: cityBtns[i].getAttribute('data-label'),
          side: cityBtns[i].getAttribute('data-label-side'),
          lift: cityBtns[i].getAttribute('data-label-lift')
        }, cityBtns[i]);
      }
    }
    if (!cities.length) return null;

    function cityIndex(slug) {
      for (var n = 0; n < cities.length; n++) if (cities[n].slug === slug) return n;
      return -1;
    }

    /* ---------- route stops, from the page ---------- */
    var stops = [];
    var stopEls = opts.stops || root.querySelectorAll('.tc-stop');
    for (i = 0; i < stopEls.length; i++) {
      k = cityIndex(stopEls[i].getAttribute('data-city'));
      if (k >= 0) stops.push({ el: stopEls[i], city: k });
    }

    /* ---------- surface dots: the ocean grid (meridians every 15 degrees, parallels
       every 15), then the land dots, a step denser and darker ---------- */
    var seed = [];
    (function () {
      var lat, lon, n, j;
      for (lon = 0; lon < 360; lon += 15) {
        for (lat = -84; lat <= 84; lat += 4) seed.push(lat, lon);
      }
      for (lat = -75; lat <= 75; lat += 15) {
        n = Math.max(24, Math.round(120 * Math.cos(lat * DEG)));
        for (j = 0; j < n; j++) {
          lon = j * 360 / n;
          // a meridian dot already sits here
          if (lat % 4 === 0 && Math.abs(lon / 15 - Math.round(lon / 15)) < 1e-6) continue;
          seed.push(lat, lon);
        }
      }
    })();
    var NG = seed.length / 2;           // dots below NG are the grid, the rest are land
    seed = seed.concat(landDots());
    var N = seed.length / 2;
    var px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
    var rnd = new Float32Array(N);      // per-dot spread, for the breath on scroll and travel
    var slX = new Float32Array(N), slY = new Float32Array(N), slZ = new Float32Array(N);   // per-dot slide direction along the surface
    var lit = new Float32Array(N);      // day / night brightness
    var lift = new Float32Array(N), liftV = new Float32Array(N);
    var SX = new Float32Array(N), SY = new Float32Array(N), SS = new Float32Array(N);
    var SB = new Uint8Array(N);
    var coast = new Uint8Array(N);      // 1 for a land dot on a coastline
    coast.set(landCoast, NG);
    (function () {
      var v, r = 12345;
      for (var n = 0; n < N; n++) {
        v = llToVec(seed[n * 2], seed[n * 2 + 1]);
        px[n] = v[0]; py[n] = v[1]; pz[n] = v[2];
        r = (r * 1103515245 + 12345) & 0x7fffffff;   // small fixed generator: same globe every load
        rnd[n] = r / 0x7fffffff;
        lit[n] = 1;
        // The breath slides each dot along the surface, never off it: mostly east (a swirl
        // that reads as the globe rippling), plus a little of its own random tangent.
        var ex = v[2], ez = -v[0], el = Math.sqrt(ex * ex + ez * ez) || 1;   // east = up x p
        ex /= el; ez /= el;
        var nx = v[1] * ez, ny = v[2] * ex - v[0] * ez, nz = -v[1] * ex;     // north = p x east
        r = (r * 1103515245 + 12345) & 0x7fffffff;
        var ang = (r / 0x7fffffff) * TAU, mixN = 0.45 * Math.sin(ang), mixE = 1 + 0.45 * Math.cos(ang);
        slX[n] = ex * mixE + nx * mixN; slY[n] = ny * mixN; slZ[n] = ez * mixE + nz * mixN;
      }
    })();
    seed = null;

    /* ---------- arcs between every pair of cities (none with options.arcs false) ---------- */
    var arcs = [];
    var arcOf = {};
    var tmpV = [0, 0, 1];
    if (opts.arcs !== false) (function () {
      var a, b, va, vb, om, n, h, j, t, r, A;
      for (a = 0; a < cities.length; a++) {
        for (b = a + 1; b < cities.length; b++) {
          va = cities[a].v; vb = cities[b].v;
          om = angleBetween(va, vb);
          if (om < 0.02) continue;
          n = clamp(Math.round(om / 0.03), 8, 96);
          h = 0.07 + 0.2 * om / Math.PI;               // longer hops fly higher
          A = {
            a: a, b: b, n: n, dir: 1, used: false, phase: 0,
            X: new Float32Array(n + 1), Y: new Float32Array(n + 1), Z: new Float32Array(n + 1),
            SX: new Float32Array(n + 1), SY: new Float32Array(n + 1), F: new Uint8Array(n + 1)
          };
          for (j = 0; j <= n; j++) {
            t = j / n;
            slerp(va, vb, t, tmpV);
            r = 1 + h * Math.sin(Math.PI * t);
            A.X[j] = tmpV[0] * r; A.Y[j] = tmpV[1] * r; A.Z[j] = tmpV[2] * r;
          }
          arcOf[a * 16 + b] = arcs.length;
          arcs.push(A);
        }
      }
    })();
    function arcIndex(a, b) {
      var key = a < b ? a * 16 + b : b * 16 + a;
      return arcOf.hasOwnProperty(key) ? arcOf[key] : -1;
    }
    // dashes run the way the route was travelled
    for (i = 0; i < stops.length - 1; i++) {
      if (stops[i].city === stops[i + 1].city) continue;
      k = arcIndex(stops[i].city, stops[i + 1].city);
      if (k >= 0) {
        arcs[k].dir = stops[i].city < stops[i + 1].city ? 1 : -1;
        arcs[k].used = true;
      }
    }

    /* ---------- state ---------- */
    var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, Rs = 0, liftR = 80, dotScale = 1;
    var yaw = 0, pitch = 0, vy = 0, vp = 0, tYaw = 0, tPitch = 0;
    var mode = 'hold';                 // scroll | trip | hold | free | drag | spin
    var selected = -1;
    var trip = { from: [0, 0, 1], to: cities[0].v, t: 1, dur: 1 };
    var leg = { arc: -1, rev: false, t: 0, from: 0, to: 0 };   // the arc being travelled
    var p = 0, pAnchor = 0, scrollDirty = true, lastScrollY = window.pageYOffset || 0;
    var reanchor = false;             // after a resize the same scroll offset reads as a new position
    var activeStop = -1;
    var puff = 0, puffV = 0;
    var calm = 1;                      // 0 while dragging, so the idle sway does not fight the hand
    var captureDone = true;
    var time = 0;
    var pointer = { x: 0, y: 0, on: false };
    var marker = 0;                    // the hover pin's fade, 0 to 1
    var overPin = false;
    var liftBusy = false;
    var labelsDirty = true;
    var readoutKey = -1;
    var running = false, rafId = 0, stillId = 0, lastT = 0, visible = true, reduced = false;
    var wanted = opts.autoStart !== false, interactive = opts.interactive !== false, dead = false;
    var navH = 0;

    var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
    var mqDesk = window.matchMedia('(min-width: 900px)');
    var mqDark = window.matchMedia('(prefers-color-scheme: dark)');
    function onMq(mq, fn) {
      if (mq.addEventListener) {
        mq.addEventListener('change', fn);
        undo.push(function () { mq.removeEventListener('change', fn); });
      } else if (mq.addListener) {
        mq.addListener(fn);
        undo.push(function () { mq.removeListener(fn); });
      }
    }

    /* ---------- theme: every color comes from the site tokens ---------- */
    var col = { ink: '#080b0c', paper: '#ede6d8', dim: '#b1ac9f', faint: '#969184', green: '#34d399', gold: '#d9a441', red: '#ff5a52', hair: 'rgba(237,230,216,0.24)', halo: '#080b0c' };
    var fontName = '500 10.5px monospace', fontNameSel = '600 10.5px monospace', fontClock = '400 10.5px monospace';
    /* the color actually behind the canvas: the label halo is drawn in it */
    function backdrop(fallback) {
      for (var el = stage; el && el.nodeType === 1; el = el.parentNode) {
        var bg = window.getComputedStyle(el).backgroundColor;
        if (bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) return bg;
      }
      return fallback;
    }
    function readTheme() {
      var cs = window.getComputedStyle(stage);
      function get(name, fallback) {
        var s = cs.getPropertyValue(name);
        s = s ? s.trim() : '';
        return s || fallback;
      }
      col.ink = get('--ink-0', col.ink);
      col.paper = get('--paper', col.paper);
      col.dim = get('--paper-dim', col.dim);
      col.faint = get('--paper-faint', col.faint);
      col.green = get('--green', col.green);
      col.gold = get('--gold', col.gold);
      col.red = get('--red', col.gold);
      col.hair = get('--hairline-strong', col.hair);
      col.halo = backdrop(col.ink);
      var mono = get('--font-mono', 'monospace');
      fontName = '500 10.5px ' + mono;
      fontNameSel = '600 10.5px ' + mono;
      fontClock = '400 10.5px ' + mono;
      labelsDirty = true;
    }
    function measureLabels() {
      labelsDirty = false;
      for (var n = 0; n < cities.length; n++) {
        ctx.font = fontName;
        cities[n].nameW = ctx.measureText(cities[n].label).width;
        ctx.font = fontNameSel;
        cities[n].nameSelW = ctx.measureText(cities[n].label).width;
        ctx.font = fontClock;
        cities[n].clockW = cities[n].clock ? ctx.measureText(cities[n].clock).width : 0;
      }
    }

    /* ---------- clocks and the day / night side ---------- */
    var clocks = [];
    var clockEls = clocksOn ? root.querySelectorAll('[data-tc-time]') : [];
    for (i = 0; i < clockEls.length; i++) {
      clocks.push({ el: clockEls[i], tz: clockEls[i].getAttribute('data-tc-time'), day: clockEls[i].hasAttribute('data-tc-day'), last: '' });
    }
    var fmts = {};
    function fmt(tz, day) {
      var key = tz + (day ? '|d' : '');
      if (!fmts.hasOwnProperty(key)) {
        try {
          var o = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz };
          if (day) o.weekday = 'short';
          fmts[key] = new Intl.DateTimeFormat('en-GB', o);
        } catch (err) {
          fmts[key] = null;
        }
      }
      return fmts[key];
    }
    var sunAt = 0;
    function updateSun(now) {
      sunAt = now.getTime();
      var doy = (sunAt - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
      var B = TAU * (doy - 81) / 364;
      var eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);   // minutes
      var decl = -23.44 * Math.cos(TAU * (doy + 10) / 365);
      var hours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
      var s = llToVec(decl, -15 * (hours - 12 + eot / 60));   // the point the sun is over
      for (var n = 0; n < N; n++) {
        lit[n] = NIGHT + (1 - NIGHT) * smooth(-0.12, 0.12, px[n] * s[0] + py[n] * s[1] + pz[n] * s[2]);
      }
    }
    function tick() {
      if (document.hidden) return;
      var now = new Date(), changed = false, n, f, s;
      for (n = 0; n < clocks.length; n++) {
        f = fmt(clocks[n].tz, clocks[n].day);
        s = f ? f.format(now) : '';
        if (s !== clocks[n].last) { clocks[n].last = s; clocks[n].el.textContent = s; }
      }
      for (n = 0; n < cities.length; n++) {
        f = cities[n].tz ? fmt(cities[n].tz, false) : null;
        s = f ? f.format(now) : '';
        if (s !== cities[n].clock) { cities[n].clock = s; labelsDirty = true; changed = true; }
      }
      if (now.getTime() - sunAt > 60000) { updateSun(now); changed = true; }
      if (changed) invalidate();
    }

    /* ---------- selection ---------- */
    /* source: 'user' (pin, button, key), 'api', 'scroll', 'throw' or 'init' */
    function setSelected(idx, burst, source) {
      if (idx === selected) return;
      selected = idx;
      for (var n = 0; n < cities.length; n++) {
        if (cities[n].btn) cities[n].btn.setAttribute('aria-pressed', n === idx ? 'true' : 'false');
        if (cities[n].file) {
          if (n === idx) cities[n].file.classList.add('is-active');
          else cities[n].file.classList.remove('is-active');
        }
      }
      if (burst && !reduced) cities[idx].burst = 1;
      var c = cities[idx], detail = { slug: c.slug, name: c.name, lat: c.lat, lon: c.lon, source: source || 'user' };
      if (opts.onSelect) opts.onSelect(c.slug, detail);
      if (typeof window.CustomEvent === 'function' && root.dispatchEvent) {
        root.dispatchEvent(new window.CustomEvent('globe:select', { bubbles: true, detail: detail }));
      }
    }
    function announce(idx) {
      if (!statusEl) return;
      statusEl.textContent = cities[idx].name + (cities[idx].clock ? ', local time ' + cities[idx].clock : '');
    }
    function coord(v, pos, neg) {
      return Math.abs(v).toFixed(2) + '°' + (v >= 0 ? pos : neg);
    }
    function updateReadout() {
      if (!readoutEl || selected < 0) return;
      var key = leg.arc >= 0 ? 100 + leg.from * 10 + leg.to : selected;
      if (key === readoutKey) return;
      readoutKey = key;
      var c = cities[selected];
      readoutEl.textContent = leg.arc >= 0
        ? cities[leg.from].name + ' → ' + cities[leg.to].name
        : c.name + ' · ' + coord(c.lat, 'N', 'S') + ' ' + coord(c.lon, 'E', 'W');
    }
    function setLeg(from, to, t) {
      var a = arcIndex(from, to);
      leg.arc = a;
      if (a < 0) return;
      leg.rev = from > to;
      leg.from = from; leg.to = to; leg.t = t;
    }

    /* ---------- view targets ---------- */
    function setTargetDir(d) {
      tYaw += wrapPi(Math.atan2(d[0], d[2]) - tYaw);      // nearest turn, never the long way round
      tPitch = Math.asin(clamp(d[1], -1, 1)) * PITCH_FACTOR;
    }
    /* the point of the sphere the view is centred on */
    function viewDir(out) {
      var lat = clamp(pitch / PITCH_FACTOR, -1.45, 1.45);
      var cl = Math.cos(lat);
      out[0] = cl * Math.sin(yaw); out[1] = Math.sin(lat); out[2] = cl * Math.cos(yaw);
    }
    /* the point the view rests on with city idx selected: the city, or options.view */
    function restDir(idx) { return view || cities[idx].v; }
    function face(idx) {
      tYaw = yaw;
      setTargetDir(restDir(idx));
      yaw = tYaw; pitch = tPitch; vy = 0; vp = 0;
    }

    /* a person picked a city (pin, button or arrow key), or the page asked for one */
    function selectCity(idx, source) {
      var prev = selected;
      setSelected(idx, false, source);
      announce(idx);
      pAnchor = p;
      if (reduced) {
        mode = 'hold';
        leg.arc = -1;
        invalidate();
        return;
      }
      if (view) {                       // a fixed view: the pin is marked, the globe stays put (or keeps its slow turn)
        mode = REST_MODE;
        leg.arc = -1;
        tYaw = yaw;
        setTargetDir(view);
        cities[idx].burst = 1;
        return;
      }
      viewDir(trip.from);
      trip.to = cities[idx].v;
      trip.t = 0;
      trip.dur = 0.75 + 0.5 * angleBetween(trip.from, trip.to) / Math.PI;
      tYaw = yaw;
      mode = 'trip';
      if (prev >= 0 && prev !== idx) setLeg(prev, idx, 0);
      else { leg.arc = -1; cities[idx].burst = 1; }
    }

    /* the hand let go (a drag, a throw, a spin key): the globe coasts, and as it slows a city
       near its stopping point pulls it in. With a fixed view it springs back to the view. */
    function letGo() {
      pAnchor = p;
      leg.arc = -1;
      if (view) {
        mode = REST_MODE;
        captureDone = true;
        tYaw = yaw;
        setTargetDir(view);
      } else {
        mode = 'free';
        captureDone = reduced;
      }
    }

    /* the globe is slowing after a throw: let a city near its stopping point pull it in */
    function tryCapture() {
      captureDone = true;
      var ly = yaw + (vy - DRIFT) / FRICTION;
      var lp = clamp(pitch + vp / FRICTION, -PITCH_MAX, PITCH_MAX);
      var best = -1, bd = CAPTURE, n, c, dy, dp, d;
      for (n = 0; n < cities.length; n++) {
        c = cities[n].v;
        dy = wrapPi(Math.atan2(c[0], c[2]) - ly) * Math.cos(lp);
        dp = Math.asin(clamp(c[1], -1, 1)) * PITCH_FACTOR - lp;
        d = Math.sqrt(dy * dy + dp * dp);
        if (d < bd) { bd = d; best = n; }
      }
      if (best < 0) return;
      setSelected(best, true, 'throw');
      announce(best);
      mode = 'hold';
      leg.arc = -1;
      tYaw = yaw;
      setTargetDir(cities[best].v);
      pAnchor = p;
    }

    /* ---------- scroll: where the reading line is among the route stops ---------- */
    function measure() {
      scrollDirty = false;
      var sy = window.pageYOffset || 0;
      var moved = sy - lastScrollY;
      lastScrollY = sy;
      if (!reduced && moved) puffV = Math.min(1.2, puffV + Math.min(0.5, Math.abs(moved) * 0.004));
      var n = stops.length;
      if (!n) { reanchor = false; return; }
      var vh = window.innerHeight || docEl.clientHeight || 1;
      var ref;
      if (mqDesk.matches) {
        ref = navH + (vh - navH) * 0.45;
      } else {
        var bottom = clamp((stageCol || stage).getBoundingClientRect().bottom, 0, vh * 0.8);
        ref = bottom + (vh - bottom) * 0.4;
      }
      var np = n - 1, prev = 0, r, c, j;
      for (j = 0; j < n; j++) {
        r = stops[j].el.getBoundingClientRect();
        c = r.top + r.height * 0.5;
        if (ref <= c) {
          np = j === 0 ? 0 : (j - 1) + (ref - prev) / Math.max(1, c - prev);
          break;
        }
        prev = c;
      }
      p = np;
      if (reanchor) { reanchor = false; pAnchor = p; }
      var act = clamp(Math.round(p), 0, n - 1);
      if (act !== activeStop) {
        if (activeStop >= 0) stops[activeStop].el.classList.remove('is-active');
        stops[act].el.classList.add('is-active');
        activeStop = act;
      }
      // a picked city or a free spin holds until the page has clearly moved on
      if (mode !== 'scroll' && mode !== 'drag' && Math.abs(p - pAnchor) > 0.12) {
        mode = 'scroll';
        tYaw = yaw;
      }
    }
    function scrollTarget() {
      var n = stops.length;
      var j = Math.min(n - 1, Math.floor(p));
      var f = j >= n - 1 ? 0 : p - j;
      var a = stops[j].city;
      var b = stops[Math.min(n - 1, j + 1)].city;
      var e = smooth(0.18, 0.82, f);          // rest at each city, travel in between
      slerp(cities[a].v, cities[b].v, e, tmpV);
      setTargetDir(tmpV);
      if (a !== b && e > 0.002 && e < 0.998) setLeg(a, b, e);
      else leg.arc = -1;
      setSelected(e < 0.5 ? a : b, true, 'scroll');
    }

    /* ---------- simulation ---------- */
    function update(dt) {
      time += dt;
      if (scrollDirty) measure();
      var n, e;
      if (mode === 'scroll') {
        scrollTarget();
      } else if (mode === 'trip') {
        trip.t = Math.min(1, trip.t + dt / trip.dur);
        e = easeInOut(trip.t);
        slerp(trip.from, trip.to, e, tmpV);
        setTargetDir(tmpV);
        if (leg.arc >= 0) leg.t = e;
        if (trip.t >= 1) {
          mode = 'hold';
          if (leg.arc >= 0) { leg.arc = -1; cities[selected].burst = 1; }
        }
      } else if (mode === 'free' && !captureDone) {
        if (Math.abs(vy - DRIFT) + Math.abs(vp) < V_CAPTURE) tryCapture();
      }

      var target = mode === 'scroll' || mode === 'trip' || mode === 'hold';
      var damp = mode === 'scroll' ? DAMP_SCROLL : DAMP_SELECT;
      var puffTarget = leg.arc >= 0 ? 0.05 * Math.sin(Math.PI * leg.t) : 0;
      var steps = Math.max(1, Math.ceil(dt * 120));
      var h = dt / steps, f, s;
      for (s = 0; s < steps; s++) {
        if (mode !== 'drag') {
          if (target) {
            vy += (SPRING_K * clamp(tYaw - yaw, -ERR_MAX, ERR_MAX) - damp * vy) * h;
            vp += (SPRING_K * clamp(tPitch - pitch, -ERR_MAX, ERR_MAX) - damp * vp) * h;
          } else if (mode === 'spin') {
            // the slow turn: yaw eases to the spin rate, pitch springs to the view's latitude
            f = Math.exp(-FRICTION * h);
            vy = spinRate + (vy - spinRate) * f;
            vp += (SPRING_K * clamp(tPitch - pitch, -ERR_MAX, ERR_MAX) - DAMP_SELECT * vp) * h;
          } else {
            f = Math.exp(-FRICTION * h);
            vy = DRIFT + (vy - DRIFT) * f;
            vp *= f;
            if (pitch > PITCH_MAX) vp += (PITCH_MAX - pitch) * SPRING_K * h;
            else if (pitch < -PITCH_MAX) vp += (-PITCH_MAX - pitch) * SPRING_K * h;
          }
          yaw += vy * h;
          pitch += vp * h;
        }
        puffV += (PUFF_K * (puffTarget - puff) - PUFF_C * puffV) * h;
        puff += puffV * h;
      }
      puff = clamp(puff, -0.04, 0.24);
      calm += ((mode === 'drag' ? 0 : 1) - calm) * Math.min(1, dt * 4);
      for (n = 0; n < cities.length; n++) {
        if (cities[n].burst > 0) cities[n].burst = Math.max(0, cities[n].burst - dt * 1.1);
      }
      updateReadout();
    }

    /* reduced motion: no springs, the view is simply at its state */
    function settleStill() {
      if (scrollDirty) measure();
      vy = 0; vp = 0; puff = 0; puffV = 0;
      leg.arc = -1;
      if (mode === 'scroll') {
        if (stops.length) setSelected(stops[clamp(Math.round(p), 0, stops.length - 1)].city, false, 'scroll');
        face(selected);
      } else if (mode === 'trip' || mode === 'hold' || mode === 'spin') {
        mode = 'hold';
        face(selected);
      }
      updateReadout();
    }

    /* ---------- drawing ---------- */
    var cyw = 1, syw = 0, cpt = 1, spt = 0;   // cos / sin of the yaw and pitch being drawn
    var qx = 0, qy = 0, qz = 0;               // result of project() and arcPt()
    function project(x, y, z) {
      var x1 = x * cyw - z * syw;
      var z1 = x * syw + z * cyw;
      var y2 = y * cpt - z1 * spt;
      var z2 = y * spt + z1 * cpt;
      var s = Rs * CAM / (CAM - z2);
      qx = cx + x1 * s;
      qy = cy - y2 * s;
      qz = z2;
    }
    function arcPt(A, s) {
      var j = Math.floor(s);
      if (j >= A.n) j = A.n - 1;
      if (j < 0) j = 0;
      var f = s - j;
      qx = A.SX[j] + (A.SX[j + 1] - A.SX[j]) * f;
      qy = A.SY[j] + (A.SY[j + 1] - A.SY[j]) * f;
    }

    function draw(dt, still) {
      if (!W || !H) return;
      var n, b, j, k, s;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (labelsDirty) measureLabels();

      // idle sway, so the globe is never quite still
      var sway = still ? 0 : calm;
      var ry = yaw + sway * 0.016 * Math.sin(time * 0.52);
      var rp = pitch + sway * 0.011 * Math.sin(time * 0.37 + 1.3);
      cyw = Math.cos(ry); syw = Math.sin(ry);
      cpt = Math.cos(rp); spt = Math.sin(rp);

      /* -- dots -- */
      var hover = pointer.on && !still;
      var doLift = !still && (hover || liftBusy);
      var mx = pointer.x, my = pointer.y, rad2 = liftR * liftR;
      var busy = false;
      var x, y, z, x1, z1, y2, z2, e, sc, X, Y, front, l, lv, tg, dx, dy, d2, q, depth, a, g;
      for (n = 0; n < N; n++) {
        x = px[n]; y = py[n]; z = pz[n];
        if (puff > 0.001 || puff < -0.001) {
          // slide along the surface and renormalize: the dots ripple across the planet
          e = puff * (0.4 + 1.3 * rnd[n]);
          x += slX[n] * e; y += slY[n] * e; z += slZ[n] * e;
          e = 1 / Math.sqrt(x * x + y * y + z * z);
          x *= e; y *= e; z *= e;
        }
        x1 = x * cyw - z * syw;
        z1 = x * syw + z * cyw;
        y2 = y * cpt - z1 * spt;
        z2 = y * spt + z1 * cpt;
        sc = Rs * CAM / (CAM - z2);
        X = cx + x1 * sc;
        Y = cy - y2 * sc;
        front = z2 > HORIZON;
        l = lift[n];
        if (doLift) {
          tg = 0;
          if (hover && front) {
            dx = X - mx; dy = Y - my;
            d2 = dx * dx + dy * dy;
            if (d2 < rad2) { q = 1 - d2 / rad2; tg = q * q * q; }   // steep: only the dots right under it
          }
          lv = liftV[n];
          lv += (LIFT_K * (tg - l) - LIFT_C * lv) * dt;
          l += lv * dt;
          liftV[n] = lv; lift[n] = l;
          if (l > 0.004 || l < -0.004 || lv > 0.03 || lv < -0.03) busy = true;
        }
        if (l > 0.002 || l < -0.002) {
          g = 1 + LIFT_PUSH * l;
          X = cx + (X - cx) * g;
          Y = cy + (Y - cy) * g;
        }
        SX[n] = X; SY[n] = Y;
        if (front) {
          depth = (z2 - HORIZON) / (1 - HORIZON);
          if (n < NG) {
            a = (0.24 + 0.46 * depth) * lit[n];
            SS[n] = (1.1 + 0.7 * depth) * dotScale;
          } else {
            a = (0.22 + 0.72 * depth) * lit[n];   // eases off toward the rim, where the dots crowd
            SS[n] = (1.1 + 0.55 * depth) * dotScale;
            if (coast[n]) { a *= COAST_ALPHA; SS[n] *= COAST_SIZE; }
          }
          if (l > 0) SS[n] += l * 1.1;
        } else if (n < NG) {
          a = 0.12 * lit[n];
          SS[n] = dotScale;
        } else {
          SB[n] = 255;                  // land on the far side is not drawn: the grid shows the shape
          continue;
        }
        b = (a * BUCKETS) | 0;
        SB[n] = b >= BUCKETS ? BUCKETS - 1 : b;
      }
      if (doLift) {
        liftBusy = busy;
        if (!busy && !hover) { lift.fill(0); liftV.fill(0); }
      }

      // one path per brightness step, so some 5,000 dots cost a dozen fills
      ctx.fillStyle = col.paper;
      var count;
      for (b = 0; b < BUCKETS; b++) {
        count = 0;
        ctx.beginPath();
        for (n = 0; n < N; n++) {
          if (SB[n] !== b) continue;
          s = SS[n];
          ctx.rect(SX[n] - s * 0.5, SY[n] - s * 0.5, s, s);
          count++;
        }
        if (count) {
          ctx.globalAlpha = (b + 0.6) / BUCKETS;
          ctx.fill();
        }
      }
      // dots lifted by the pointer blend toward the red accent, the nearest ones fully
      if (doLift) {
        ctx.fillStyle = col.red;
        for (n = 0; n < N; n++) {
          l = lift[n];
          if (l < 0.04 || SB[n] === 255) continue;
          ctx.globalAlpha = l > 1 ? 1 : l;
          s = SS[n];
          ctx.fillRect(SX[n] - s * 0.5, SY[n] - s * 0.5, s, s);
        }
      }

      /* -- outline -- */
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col.hair;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.stroke();

      /* -- arcs: travelling dashes, dim where they pass behind the globe -- */
      var A, pass, s0, s1, active, a0, a1, u0, u1;
      ctx.lineCap = 'round';
      for (k = 0; k < arcs.length; k++) {
        A = arcs[k];
        active = leg.arc === k;
        for (j = 0; j <= A.n; j++) {
          project(A.X[j], A.Y[j], A.Z[j]);
          A.SX[j] = qx; A.SY[j] = qy;
          dx = qx - cx; dy = qy - cy;
          A.F[j] = (qz > HORIZON || dx * dx + dy * dy > R * R) ? 1 : 0;
        }
        if (!still) {
          A.phase = (A.phase + dt * (active ? 5 : 1.5) * A.dir) % DASH_PER;
          if (A.phase < 0) A.phase += DASH_PER;
        }
        ctx.strokeStyle = col.gold;
        ctx.lineWidth = 1.25;
        for (pass = 0; pass < 2; pass++) {
          ctx.globalAlpha = pass ? (A.used ? 0.9 : 0.5) : 0.2;
          ctx.beginPath();
          for (s = A.phase - DASH_PER; s < A.n; s += DASH_PER) {
            s0 = s < 0 ? 0 : s;
            s1 = Math.min(A.n, s + DASH_LEN);
            if (s1 - s0 < 0.1) continue;
            if (A.F[Math.round((s0 + s1) * 0.5)] !== pass) continue;
            arcPt(A, s0);
            ctx.moveTo(qx, qy);
            for (j = Math.floor(s0) + 1; j < s1; j++) ctx.lineTo(A.SX[j], A.SY[j]);
            arcPt(A, s1);
            ctx.lineTo(qx, qy);
          }
          ctx.stroke();
        }
        if (active) {
          // the stretch already travelled, and the traveller at its head
          a0 = leg.rev ? A.n * (1 - leg.t) : 0;
          a1 = leg.rev ? A.n : A.n * leg.t;
          ctx.strokeStyle = col.green;
          ctx.lineWidth = 2;
          for (pass = 0; pass < 2; pass++) {
            ctx.globalAlpha = pass ? 0.95 : 0.3;
            ctx.beginPath();
            for (j = Math.floor(a0); j < a1 && j < A.n; j++) {
              if (A.F[j] !== pass) continue;
              u0 = Math.max(a0, j);
              u1 = Math.min(a1, j + 1);
              if (u1 <= u0) continue;
              arcPt(A, u0);
              ctx.moveTo(qx, qy);
              arcPt(A, u1);
              ctx.lineTo(qx, qy);
            }
            ctx.stroke();
          }
          arcPt(A, leg.rev ? a0 : a1);
          ctx.fillStyle = col.green;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(qx, qy, 8, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(qx, qy, 3.4, 0, TAU);
          ctx.fill();
        }
      }

      /* -- pins and labels -- */
      var c, v, bx, by, bz, hx, hy, sel, fade, left, tw, nw, lx, ty, ex, gap, ph;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (n = 0; n < cities.length; n++) {
        c = cities[n]; v = c.v;
        project(v[0], v[1], v[2]);
        bx = qx; by = qy; bz = qz;
        project(v[0] * PIN, v[1] * PIN, v[2] * PIN);
        hx = qx; hy = qy;
        front = bz > HORIZON;
        sel = n === selected;
        a = front ? 1 : 0.3;
        c.hx = hx; c.hy = hy; c.front = front;

        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = sel ? col.green : col.paper;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = sel ? col.green : col.paper;
        ctx.beginPath();
        ctx.arc(bx, by, 1.6, 0, TAU);
        ctx.fill();

        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(hx, hy, sel ? 4.4 : 3.2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = col.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (sel) {
          ctx.strokeStyle = col.green;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          if (still) {
            ctx.globalAlpha = a * 0.5;
            ctx.arc(hx, hy, 9, 0, TAU);
          } else {
            ph = (time * 0.55) % 1;
            ctx.globalAlpha = a * 0.6 * (1 - ph);
            ctx.arc(hx, hy, 5 + 14 * ph, 0, TAU);
          }
          ctx.stroke();
        }
        if (c.burst > 0 && !still) {
          q = 1 - c.burst;
          ctx.strokeStyle = col.green;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = a * c.burst * 0.8;
          ctx.beginPath();
          ctx.arc(hx, hy, 6 + 30 * q * (2 - q), 0, TAU);
          ctx.stroke();
        }

        c.labelOn = false;
        if (!front || !c.label) continue;
        // label: name and local time as plain text, up and away from the pin, joined to it by
        // a hairline. A thin halo in the backdrop color keeps it legible over the dots.
        fade = clamp((bz - HORIZON) / 0.22, 0, 1);
        if (fade <= 0.02) continue;
        nw = sel ? c.nameSelW : c.nameW;
        gap = c.clockW ? 7 : 0;
        tw = nw + gap + c.clockW;
        left = c.side ? c.side === 'left' : hx > cx + R * 0.5;
        lx = left ? hx - LABEL_DX - tw : hx + LABEL_DX;
        lx = clamp(lx, 8, Math.max(8, W - tw - 8));
        ty = clamp(hy - c.lift, 12, Math.max(12, H - 12));
        ex = left ? lx + tw + 4 : lx - 4;          // the leader ends just short of the text
        ctx.globalAlpha = 0.55 * fade;
        ctx.strokeStyle = col.paper;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx + (ex > hx ? 4 : -4), hy - 3);
        ctx.lineTo(ex, ty);
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = col.halo;
        ctx.font = sel ? fontNameSel : fontName;
        ctx.strokeText(c.label, lx, ty);
        ctx.fillStyle = col.paper;
        ctx.fillText(c.label, lx, ty);
        if (c.clockW) {
          ctx.font = fontClock;
          ctx.strokeText(c.clock, lx + nw + gap, ty);
          ctx.fillStyle = col.faint;
          ctx.fillText(c.clock, lx + nw + gap, ty);
        }
        c.labelOn = true;
        c.h0 = lx - 4; c.h1 = ty - 10; c.h2 = lx + tw + 4; c.h3 = ty + 10;
      }

      /* -- the hover pin: a tiny map pin whose tip sits on the sphere under the pointer -- */
      if (!still) {
        dx = mx - cx; dy = my - cy;
        tg = hover && !overPin && dx * dx + dy * dy < R * R * 0.96 ? 1 : 0;
        marker += (tg - marker) * Math.min(1, dt * 16);
        if (marker > 0.02) drawMarker(mx, my, marker);
      } else {
        marker = 0;
      }
      ctx.globalAlpha = 1;
    }

    function drawMarker(x, y, a) {
      var r = 3.6, d = 10;                       // head radius, tip to head centre
      var hy = y - d, t = Math.acos(r / d);
      ctx.globalAlpha = a * 0.35;                // the spot it marks
      ctx.fillStyle = col.red;
      ctx.beginPath();
      ctx.ellipse(x, y, 3.2, 1.3, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, hy, r, Math.PI / 2 + t, Math.PI / 2 - t + TAU);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2;
      ctx.strokeStyle = col.halo;
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = col.halo;
      ctx.beginPath();
      ctx.arc(x, hy, 1.35, 0, TAU);
      ctx.fill();
    }

    /* which pin (head or label) is under a point of the stage */
    function pinAt(x, y) {
      var n, c, dx, dy, pass;
      // front pins and their labels first, so a pin behind the globe never steals a tap
      for (pass = 0; pass < 2; pass++) {
        for (n = 0; n < cities.length; n++) {
          c = cities[n];
          if (c.front !== (pass === 0)) continue;
          dx = x - c.hx; dy = y - c.hy;
          if (dx * dx + dy * dy < (c.front ? 400 : 196)) return n;
          if (c.labelOn && x >= c.h0 && x <= c.h2 && y >= c.h1 && y <= c.h3) return n;
        }
      }
      return -1;
    }

    /* ---------- loop: only while on screen, visible and motion is allowed ---------- */
    function frame(now) {
      if (!running) return;
      var dt = lastT ? clamp((now - lastT) / 1000, 0, 0.05) : 1 / 60;
      lastT = now;
      if (Math.min(2, window.devicePixelRatio || 1) !== dpr) resize();
      update(dt);
      draw(dt, false);
      rafId = window.requestAnimationFrame(frame);
    }
    function sync() {
      var should = wanted && visible && !dead && !document.hidden && !reduced && W > 0 && H > 0;
      if (should && !running) {
        running = true;
        lastT = 0;
        rafId = window.requestAnimationFrame(frame);
      } else if (!should && running) {
        running = false;
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }
    /* one still frame, for reduced motion */
    function invalidate() {
      if (running || stillId || dead || !(reduced || !wanted)) return;
      stillId = window.requestAnimationFrame(function () {
        stillId = 0;
        if (running || dead || !(reduced || !wanted)) return;
        settleStill();
        draw(0, true);
      });
    }

    /* ---------- size ---------- */
    function resize() {
      if (dead) return;
      var w = stage.clientWidth, h = stage.clientHeight;
      var d = Math.min(2, window.devicePixelRatio || 1);
      var nav = document.querySelector('.site-nav');
      var nh = nav ? nav.offsetHeight : 58;
      if (nh !== navH) {
        navH = nh;
        root.style.setProperty('--tc-top', nh + 'px');
      }
      W = w; H = h; dpr = d;
      col.halo = backdrop(col.ink);
      scrollDirty = true;
      if (W > 0 && H > 0) {
        var bw = Math.max(1, Math.round(W * dpr)), bh = Math.max(1, Math.round(H * dpr));
        if (canvas.width !== bw) canvas.width = bw;
        if (canvas.height !== bh) canvas.height = bh;
        var tabs = citiesEl ? citiesEl.offsetHeight + 20 : 0;
        var top = mqDesk.matches ? 34 : 22;
        var avail = Math.max(80, H - tabs - top);
        R = Math.max(30, Math.min(W * 0.5 - 22, avail * 0.5 - 4) / 1.08);
        Rs = R * LIMB;
        cx = W * 0.5;
        cy = top + avail * 0.5;
        liftR = Math.max(24, R * 0.14);     // a third of the old swell: local, not a wash
        dotScale = clamp(R / 220, 0.85, 1.5);
        reanchor = true;
      }
      sync();
      if (running) {
        // the canvas was cleared by the size change: paint now, not a frame late
        measure();
        draw(0, false);
      } else {
        invalidate();
      }
    }

    /* ---------- pointer: drag to turn, release to throw, tap a pin ---------- */
    var HN = 8;
    var ht = new Float64Array(HN), hyaw = new Float64Array(HN), hpitch = new Float64Array(HN);
    var hi = 0, hCount = 0;
    var drag = { id: null, active: false, x0: 0, y0: 0, lx: 0, ly: 0 };

    function setOverPin(on) {
      overPin = on;
      if (on) globeEl.classList.add('is-over-pin');
      else globeEl.classList.remove('is-over-pin');
    }
    function pushSample() {
      ht[hi] = window.performance.now();
      hyaw[hi] = yaw;
      hpitch[hi] = pitch;
      hi = (hi + 1) % HN;
      if (hCount < HN) hCount++;
    }
    function beginDrag() {
      drag.active = true;
      mode = 'drag';
      vy = 0; vp = 0;
      leg.arc = -1;
      pAnchor = p;
      hi = 0; hCount = 0;
      pushSample();
      globeEl.classList.add('is-dragging');
      setOverPin(false);
    }
    function endDrag(thrown) {
      globeEl.classList.remove('is-dragging');
      drag.active = false;
      if (mode !== 'drag') return;
      var now = window.performance.now();
      var newest = (hi - 1 + HN) % HN, best = -1, n, idx, span;
      vy = 0; vp = 0;
      if (thrown && !reduced && hCount > 1 && now - ht[newest] < 70) {
        for (n = 1; n < hCount; n++) {
          idx = (hi - 1 - n + HN * 2) % HN;
          if (now - ht[idx] > 110) break;
          best = idx;
        }
        if (best >= 0) {
          span = Math.max(1 / 120, (ht[newest] - ht[best]) / 1000);
          vy = clamp((hyaw[newest] - hyaw[best]) / span, -V_MAX, V_MAX);
          vp = clamp((hpitch[newest] - hpitch[best]) / span, -V_MAX * 0.5, V_MAX * 0.5);
        }
      }
      letGo();
      if (reduced) pitch = clamp(pitch, -PITCH_MAX, PITCH_MAX);
      invalidate();
    }

    /* a key or a city button took over: end the gesture so the next move does not restart it */
    function cancelDrag() {
      if (drag.id !== null) {
        var id = drag.id;
        drag.id = null;
        try { globeEl.releasePointerCapture(id); } catch (err) { /* already released */ }
      }
      if (drag.active) endDrag(false);
    }

    on(globeEl, 'pointerdown', function (e) {
      if (!interactive) return;
      if (drag.id === e.pointerId) drag.id = null;   // a stale gesture whose pointerup never came
      if (drag.id !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag.id = e.pointerId;
      drag.active = false;
      drag.x0 = drag.lx = e.clientX;
      drag.y0 = drag.ly = e.clientY;
      try { globeEl.setPointerCapture(e.pointerId); } catch (err) { /* not capturable: drag still works inside the stage */ }
    });

    on(globeEl, 'pointermove', function (e) {
      var mine = drag.id === e.pointerId;
      var rect;
      if (e.pointerType !== 'touch' && mqFine.matches) {
        rect = canvas.getBoundingClientRect();
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.on = !reduced;
        if (!drag.active) setOverPin(pinAt(pointer.x, pointer.y) >= 0);
      }
      if (!mine) return;
      if (!drag.active) {
        var tx = e.clientX - drag.x0, ty = e.clientY - drag.y0;
        if (e.pointerType === 'touch') {
          // a mostly vertical swipe belongs to the page scroll
          if (Math.abs(tx) < 6 || Math.abs(tx) < Math.abs(ty)) return;
        } else if (tx * tx + ty * ty < 16) {
          return;
        }
        beginDrag();
      }
      if (mode !== 'drag') { endDrag(false); return; }   // a key or button took over mid-drag
      var dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      var per = 1 / Math.max(60, Rs);
      var dp = dy * per;
      if ((pitch > PITCH_MAX && dp > 0) || (pitch < -PITCH_MAX && dp < 0)) dp *= 0.3;   // rubber band at the poles
      yaw -= dx * per;
      pitch += dp;
      pushSample();
      invalidate();
    });

    function release(e, thrown) {
      if (e.pointerId !== drag.id) return;
      drag.id = null;   // first, so the lostpointercapture this triggers is ignored
      try { globeEl.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      if (drag.active) {
        endDrag(thrown);
      } else if (thrown) {
        var rect = canvas.getBoundingClientRect();
        var hit = pinAt(e.clientX - rect.left, e.clientY - rect.top);
        if (hit >= 0) selectCity(hit);
      }
    }
    on(globeEl, 'pointerup', function (e) { release(e, true); });
    on(globeEl, 'pointercancel', function (e) { release(e, false); });
    on(globeEl, 'lostpointercapture', function (e) { release(e, false); });
    on(globeEl, 'pointerleave', function () {
      pointer.on = false;
      setOverPin(false);
    });

    /* ---------- keyboard ---------- */
    on(globeEl, 'keydown', function (e) {
      if (!interactive || e.altKey || e.ctrlKey || e.metaKey) return;
      var dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;                 // up and down stay with the page
      e.preventDefault();
      if (e.shiftKey) {
        cancelDrag();
        if (reduced) yaw += dir * 0.35;
        else vy = clamp(vy + dir * 3.2, -V_MAX, V_MAX);
        letGo();
        invalidate();
        return;
      }
      cancelDrag();
      selectCity(((selected < 0 ? 0 : selected) + dir + cities.length) % cities.length);
    });

    /* ---------- city buttons ---------- */
    for (i = 0; i < cities.length; i++) {
      (function (idx) {
        if (!cities[idx].btn) return;
        on(cities[idx].btn, 'click', function () {
          cancelDrag();
          selectCity(idx);
        });
      })(i);
    }

    /* ---------- page signals ---------- */
    on(window, 'scroll', function () {
      scrollDirty = true;
      invalidate();
    }, { passive: true });
    on(window, 'resize', resize, { passive: true });
    on(window, 'load', function () {
      scrollDirty = true;
      invalidate();
    });
    on(document, 'visibilitychange', function () {
      sync();
      if (!document.hidden) tick();
    });

    var observers = [];
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(resize);
      ro.observe(stage);
      var navEl = document.querySelector('.site-nav');
      if (navEl) ro.observe(navEl);   // a theme or font can change its height: the sticky offset follows
      observers.push(ro);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) col.halo = backdrop(col.ink);   // the section behind may have changed since mount
        sync();
        if (visible) invalidate();
      });
      io.observe(stage);
      observers.push(io);
    }

    function applyMotion() {
      var r = mqReduce.matches || docEl.hasAttribute('data-reduce-motion');
      if (r === reduced) return;
      reduced = r;
      if (reduced) {
        lift.fill(0);
        liftV.fill(0);
        liftBusy = false;
        pointer.on = false;
        for (var n = 0; n < cities.length; n++) cities[n].burst = 0;
      }
      scrollDirty = true;
      sync();
      invalidate();
    }
    function onTheme() {
      if (dead) return;
      readTheme();
      applyMotion();
      invalidate();
    }
    if ('MutationObserver' in window) {
      // the lab sets data-theme / data-mode / data-reduce-motion on <html>
      var mo = new MutationObserver(function () {
        window.requestAnimationFrame(onTheme);
      });
      mo.observe(docEl, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-reduce-motion'] });
      observers.push(mo);
    }
    onMq(mqDark, function () { window.requestAnimationFrame(onTheme); });
    onMq(mqReduce, applyMotion);
    onMq(mqDesk, resize);
    // label widths and stop positions move when a font arrives (a lab theme can bring its own)
    function onFonts() {
      if (dead) return;
      labelsDirty = true;
      scrollDirty = true;
      invalidate();
    }
    if (document.fonts) {
      if (document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(onFonts);
      if (document.fonts.addEventListener) on(document.fonts, 'loadingdone', onFonts);
    }

    /* ---------- start ---------- */
    root.classList.add('tc--js');
    reduced = mqReduce.matches || docEl.hasAttribute('data-reduce-motion');
    readTheme();
    updateSun(new Date());
    tick();
    var clockTimer = window.setInterval(tick, 5000);
    resize();
    if (stops.length) {
      mode = 'scroll';
      measure();
      scrollTarget();
    } else {
      setSelected(Math.max(0, cityIndex(opts.city)), false, 'init');
      setTargetDir(restDir(selected));
      if (spinRate && !reduced) mode = 'spin';
    }
    cities[selected].burst = 0;
    yaw = tYaw;
    pitch = tPitch;
    if (!reduced) {
      // arrive with a turn and let the dots gather
      yaw -= 1.1;
      pitch -= 0.2;
      puff = 0.22;
    }
    updateReadout();
    sync();
    invalidate();

    var api = {
      root: root,
      canvas: canvas,
      /* travel to a city by slug; false when there is no such city */
      selectCity: function (slug) {
        var idx = cityIndex(slug);
        if (idx < 0 || dead) return false;
        cancelDrag();
        selectCity(idx, 'api');
        return true;
      },
      getCity: function () { return selected < 0 ? null : cities[selected].slug; },
      cities: cities.map(function (c) { return c.slug; }),
      /* a throw, in radians per second; the globe coasts and a nearby city pulls it in */
      spin: function (v) {
        cancelDrag();
        vy = clamp(vy + (+v || 0), -V_MAX, V_MAX);
        letGo();
      },
      setInteractive: function (v) {
        interactive = !!v;
        if (!interactive) { cancelDrag(); pointer.on = false; setOverPin(false); }
      },
      start: function () { wanted = true; sync(); invalidate(); },
      stop: function () { wanted = false; sync(); },
      isRunning: function () { return running; },
      isReduced: function () { return reduced; },
      resize: resize,
      destroy: function () {
        if (dead) return;
        dead = true;
        sync();
        if (stillId) window.cancelAnimationFrame(stillId);
        window.clearInterval(clockTimer);
        undo.forEach(function (off) { off(); });
        observers.forEach(function (o) { o.disconnect(); });
        undo = []; observers = [];
        root.classList.remove('tc--js');
        globeEl.classList.remove('is-dragging', 'is-over-pin');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (root._globe === api) root._globe = null;
      }
    };
    root._globe = api;
    return api;
  }

  /* Declarative: every [data-globe] root is mounted when the page is parsed. */
  function mountAll(scope) {
    var list = (scope || document).querySelectorAll('[data-globe]'), out = [];
    for (var n = 0; n < list.length; n++) {
      if (!list[n].hasAttribute('data-globe-manual')) out.push(mount(list[n]));
    }
    return out;
  }

  window.Globe = {
    mount: mount,
    mountAll: mountAll,
    get: function (root) { return (root && root._globe) || null; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mountAll(); });
  else mountAll();
})();
