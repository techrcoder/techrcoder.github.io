/* os-music.js: Music, Rohan's Spotify library as a small RohanOS app.

   Laid out like the Spotify desktop app: the library with its folders on the left, pages in the
   middle, the picked song in a bar at the bottom. It browses and never plays: every playlist,
   album, artist and song links out to Spotify.

   Data: /assets/os/music/library.json, a snapshot written by scripts/refresh-music.mjs and loaded
   once, on first open. Bump VER with the ?v= in projects.html after a refresh. No Spotify code,
   player or login runs on the page; album art comes from Spotify's image server, without a referrer.

   Routes: #music (home), #music/search, #music/library[/albums|/artists], #music/liked,
   #music/<playlist slug>, and #music/folder/<slug>, #music/album/<slug>, #music/artist/<slug>.
   Data goes into the DOM with textContent; innerHTML only for the constant SVG strings below. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS || typeof OS.register !== "function" || !OS.util) return;
  var U = OS.util, h = U.h, clear = U.clear;

  var VER = "20261221g";
  var DATA_URL = "/assets/os/music/library.json?v=" + VER;
  var SPOTIFY = "https://open.spotify.com/";
  var ART = "https://i.scdn.co/image/ab67616d0000";   // + "4851" (64px) or "1e02" (300px) + the album's hash
  var CHUNK = 60;                            // rows or cards added at a time while scrolling
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ───────────── constant icons (trusted SVG, not data) ───────────── */

  // A green disc on a black tile, with a music note where Spotify has its three lines.
  var ICON =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<linearGradient id="osm-ic-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2c2e"/><stop offset="1" stop-color="#050505"/></linearGradient></defs>' +
    '<rect width="48" height="48" fill="url(#osm-ic-bg)"/>' +
    '<circle cx="24" cy="24" r="17" fill="#1ed760"/>' +
    '<path transform="translate(23.400 24) scale(.7) translate(-23 -23.700)" d="M33.600 10.200L19.700 13.100c-.9.2-1.500.9-1.500 1.800v14.300c-.8-.3-1.700-.4-2.700-.2-2.700.5-4.700 2.600-4.500 4.900.2 2.200 2.600 3.600 5.300 3.100 2.700-.5 4.600-2.500 4.600-4.800V20.700l11.800-2.500v8.300c-.8-.3-1.700-.4-2.700-.2-2.700.5-4.700 2.600-4.500 4.900.2 2.200 2.600 3.600 5.300 3.100 2.700-.5 4.600-2.500 4.600-4.800V11.700c0-1-.9-1.700-1.800-1.500z" fill="#000"/></svg>';

  var G = {
    home: '<path d="M3 7.600L8 3.200l5 4.400v5.400a.8.8 0 01-.8.8H9.700V10H6.300v3.800H3.800a.8.8 0 01-.8-.8z" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round"/>',
    search: '<circle cx="7" cy="7" r="4.400" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M10.300 10.300l3.600 3.600" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/>',
    library: '<path d="M3 3v10M6.200 3v10M9.300 3.400l3.600 9.400" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/>',
    back: '<path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>',
    fwd: '<path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>',
    prev: '<path d="M12.500 3.500v9L6 8zM4 3.500v9" fill="currentColor" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round" stroke-linecap="round"/>',
    next: '<path d="M3.500 3.500v9L10 8zM12 3.500v9" fill="currentColor" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round" stroke-linecap="round"/>',
    chev: '<path d="M6 3.500L10.500 8 6 12.500" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>',
    heart: '<path d="M8 13.300S2.300 9.900 2.300 6.200A2.900 2.900 0 018 5.100a2.900 2.900 0 015.700 1.100C13.700 9.900 8 13.300 8 13.300z" fill="currentColor"/>',
    folder: '<path d="M1.900 4.600a1.400 1.400 0 011.400-1.400h3l1.400 1.500h5a1.400 1.400 0 011.400 1.400v5.800a1.400 1.400 0 01-1.400 1.400H3.300a1.400 1.400 0 01-1.400-1.400z" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linejoin="round"/>',
    grid: '<path d="M2.500 2.500h4.200v4.200H2.500zM9.300 2.500h4.200v4.200H9.300zM2.500 9.300h4.200v4.200H2.500zM9.300 9.300h4.200v4.200H9.300z" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linejoin="round"/>',
    list: '<path d="M2.500 4h11M2.500 8h11M2.500 12h11" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/>',
    out: '<path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function glyph(key) {
    var s = h("span", "osm-g", null, { "aria-hidden": "true" });
    s.innerHTML = '<svg viewBox="0 0 16 16" focusable="false">' + G[key] + "</svg>";   // constant SVG only
    return s;
  }

  /* ───────────── words ───────────── */

  function fold(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019\u02bc]/g, "'").toLowerCase(); }
  function slugify(s) { return fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ","); }
  function plural(n, w) { return num(n) + " " + w + (n === 1 ? "" : "s"); }
  function clock(ms) {
    var s = Math.round(ms / 1000), sec = s % 60;
    return Math.floor(s / 60) + ":" + (sec < 10 ? "0" : "") + sec;
  }
  function hours(ms) {
    var m = Math.round(ms / 60000), hr = Math.floor(m / 60);
    return hr ? hr + " hr" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min";
  }
  function niceDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ""));
    return m ? MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[1] : "";
  }
  function greeting() {
    var hr = new Date().getHours();
    return hr < 5 ? "Good evening" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  }

  /* ───────────── the library ───────────── */

  var L = { state: "idle", lib: null, waiters: [] };

  function load(cb) {
    if (L.state === "ready") { cb(L.lib); return; }
    L.waiters.push(cb);
    if (L.state === "loading") return;
    L.state = "loading";                     // a failed load is tried again on the next open
    fetch(DATA_URL, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("library " + r.status); return r.json(); })
      .then(function (data) { L.lib = indexLibrary(data); L.state = "ready"; })
      .catch(function (err) { console.warn("[os-music] the library did not load:", err); L.state = "failed"; })
      .then(function () {
        var w = L.waiters; L.waiters = [];
        w.forEach(function (fn) { try { fn(L.lib); } catch (e) { console.error("[os-music]", e); } });
      });
  }

  // The file keeps songs, artists and albums once each and points at them by position.
  function indexLibrary(data) {
    var lib = { updated: data.updated, profile: data.profile, bySlug: Object.create(null), albumBySlug: Object.create(null), artistBySlug: Object.create(null), folders: [], folderBySlug: Object.create(null) };
    function slugIn(map, name, fallback) {
      var base = slugify(name) || fallback, slug = base, n = 2;
      while (map[slug]) slug = base + "-" + n++;
      return slug;
    }
    // Albums and artists that share a name carry part of their Spotify id, so a link keeps its target.
    function slugger(rows, map, fallback) {
      var uses = Object.create(null);
      rows.forEach(function (r) { var b = slugify(r[0]) || fallback; uses[b] = (uses[b] || 0) + 1; });
      return function (r) {
        var b = slugify(r[0]) || fallback;
        return slugIn(map, uses[b] > 1 ? b + "-" + r[1].slice(0, 5) : b, fallback);
      };
    }
    var artistSlug = slugger(data.artists, lib.artistBySlug, "artist"), albumSlug = slugger(data.albums, lib.albumBySlug, "album");
    lib.artists = data.artists.map(function (a) {
      var o = { type: "artist", name: a[0], id: a[1], image: a[2], key: fold(a[0]), songs: [] };
      o.slug = artistSlug(a);
      return lib.artistBySlug[o.slug] = o;
    });
    lib.albums = data.albums.map(function (a) {
      var o = { type: "album", name: a[0], id: a[1], art: a[2], key: fold(a[0]), songs: [] };
      o.slug = albumSlug(a);
      return lib.albumBySlug[o.slug] = o;
    });
    lib.songs = data.songs.map(function (t) {
      var o = { id: t[0], title: t[1], artists: t[2].map(function (i) { return lib.artists[i]; }), ms: t[3], album: lib.albums[t[4]] || null, lists: [] };
      o.key = fold(o.title + " " + o.artists.map(function (a) { return a.name; }).join(" "));
      o.artists.forEach(function (a) { a.songs.push(o); });
      if (o.album) o.album.songs.push(o);
      return o;
    });
    lib.albums.forEach(function (a) {        // the artist on most of its songs
      var top = topOf(a.songs, 1)[0];
      a.artist = top ? top.artist : null;
      if (a.artist) a.key += " " + a.artist.key;
    });
    function list(p) {
      p.type = "playlist";
      p.key = fold(p.name);
      p.songs = p.tracks.map(function (i) { return lib.songs[i]; });
      p.songs.forEach(function (s) { if (s.lists.indexOf(p) < 0) s.lists.push(p); });
      return lib.bySlug[p.slug] = p;
    }
    lib.playlists = data.playlists.map(list);
    lib.liked = data.liked ? list({ slug: "liked", id: "", name: "Liked Songs", liked: true, desc: "", count: data.liked.count, color: "#4b2fb8", tracks: data.liked.tracks }) : null;

    // Folders as they are in Spotify: a node is a playlist or {type: "folder", items: [node]}.
    lib.tree = (function walk(nodes) {
      return nodes.map(function (n) {
        if (typeof n === "string") return lib.bySlug[n];
        var f = { type: "folder", name: n.folder, key: fold(n.folder) };
        f.slug = slugIn(lib.folderBySlug, n.folder, "folder");
        lib.folderBySlug[f.slug] = f;
        lib.folders.push(f);
        f.items = walk(n.items);
        return f;
      }).filter(Boolean);
    })(data.tree);
    lib.top = lib.artists.slice().sort(bySongs);
    return lib;
  }

  function byName(a, b) { return a.name.localeCompare(b.name); }
  function bySongs(a, b) { return b.songs.length - a.songs.length || byName(a, b); }
  function flat(nodes) {
    return nodes.reduce(function (out, n) { return out.concat(n.type === "folder" ? flat(n.items) : [n]); }, []);
  }

  // The artists on most of these songs: [{artist, n}].
  function topOf(songs, limit) {
    var tally = {}, out = [];
    songs.forEach(function (s) {
      s.artists.forEach(function (a) {
        if (!tally[a.slug]) out.push(tally[a.slug] = { artist: a, n: 0 });
        tally[a.slug].n++;
      });
    });
    out.sort(function (a, b) { return b.n - a.n || a.artist.name.localeCompare(b.artist.name); });
    return out.slice(0, limit);
  }

  function songUrl(s) { return SPOTIFY + "track/" + s.id; }
  function listUrl(p) { return SPOTIFY + (p.liked ? "user/" + L.lib.profile.id : "playlist/" + p.id); }
  function albumUrl(a) { return SPOTIFY + "album/" + a.id; }
  function artistUrl(a) { return a.id ? SPOTIFY + "artist/" + a.id : SPOTIFY + "search/" + encodeURIComponent(a.name) + "/artists"; }

  /* ───────────── the window ───────────── */

  function mount(body, ctx, opts) {
    var alive = true;
    var root = h("div", "osm");
    body.appendChild(root);
    root.appendChild(h("p", "osm-wait", "Loading the library…", { role: "status" }));
    var ui = null, startPath = (opts && opts.path) || "";
    ctx.onRoute(function (path) { if (ui) ui.route(path); else startPath = path || ""; });
    load(function (lib) {
      if (!alive) return;
      clear(root);
      if (lib) { ui = build(root, ctx, lib, startPath, opts && opts.tools); return; }
      var p = h("p", "osm-wait", "The library did not load. ");
      p.appendChild(outLink("osm-textlink", "See my profile on Spotify", SPOTIFY + "user/ybzvztkof25gx3q6z83ee5l19"));
      root.appendChild(p);
    });
    return function () { alive = false; };
  }

  function btn(cls, text, label) {
    var b = h("button", cls, text, { type: "button" });
    if (label) b.setAttribute("aria-label", label);
    return b;
  }

  function outLink(cls, text, href, label) {
    var a = h("a", cls, text, { href: href, target: "_blank", rel: "noopener" });
    a.setAttribute("aria-label", (label || text) + " (opens Spotify)");
    a.appendChild(glyph("out"));
    return a;
  }

  function cover(src, cls) {
    return h("img", "osm-cover" + (cls ? " " + cls : ""), null, { src: src, alt: "", width: 300, height: 300, loading: "lazy", decoding: "async", draggable: "false", referrerpolicy: "no-referrer" });
  }

  // The square for anything with one: a playlist, Liked Songs, an album or a folder (its first four covers, or its first).
  function art(o, big) {
    if (o.liked || (o.type === "album" && !o.art) || (o.type === "playlist" && !o.cover)) {
      var box = h("span", "osm-cover osm-cover--glyph" + (o.liked ? " osm-cover--liked" : ""), null, { "aria-hidden": "true" });
      box.appendChild(glyph(o.liked ? "heart" : "library"));
      return box;
    }
    if (o.type === "album") return cover(o.art.charAt(0) === "/" ? "https://i.scdn.co/image" + o.art : ART + (big ? "1e02" : "4851") + o.art);
    if (o.type !== "folder") return cover(o.cover);
    var four = flat(o.items).filter(function (p) { return p.cover; }).slice(0, 4);
    var m = h("span", "osm-cover osm-cover--glyph" + (big && four.length === 4 ? " osm-cover--four" : ""), null, { "aria-hidden": "true" });
    if (big && four.length === 4) four.forEach(function (p) { m.appendChild(cover(p.cover)); });
    else if (big && four.length) return cover(four[0].cover);
    else m.appendChild(glyph("folder"));
    return m;
  }
  function songArt(s) { return s.album && s.album.art ? art(s.album) : s.lists[0] ? art(s.lists[0]) : art({ type: "album" }); }

  function artistPic(a, cls) {
    if (a.image) {
      return h("img", "osm-pic" + (cls ? " " + cls : ""), null, { src: a.image, alt: "", width: 320, height: 320, decoding: "async", draggable: "false" });
    }
    return h("span", "osm-pic osm-pic--letter" + (cls ? " " + cls : ""), a.name.charAt(0).toUpperCase(), { "aria-hidden": "true" });
  }

  function build(root, ctx, lib, startPath, tools) {
    var hist = [], at = -1;                  // in-window Back and Forward
    var picked = null;                       // {song, queue: [song], i, from: words, cover}
    var navs = [];                           // buttons that show the current place: {el, path}
    var view = null;                         // the rendered page: {path, rows, search, stop: [fn], growTo}
    var osn = 0, query = "";                 // the history entry shown; the last search
    var look = { grid: true, sort: {} };     // Library: cards or rows, and each tab's order

    /* ── frame ── */
    var bar = h("div", "osm-top");
    var backB = btn("osm-round", null, "Back"), fwdB = btn("osm-round", null, "Forward");
    backB.appendChild(glyph("back"));
    fwdB.appendChild(glyph("fwd"));
    var field = h("label", "osm-field");
    var input = h("input", null, null, { type: "search", placeholder: "Search songs, albums, artists", "aria-label": "Search the library", autocomplete: "off", spellcheck: "false" });
    field.appendChild(glyph("search"));
    field.appendChild(input);
    var profile = outLink("osm-profile", lib.profile.name, SPOTIFY + "user/" + lib.profile.id, "Profile: " + lib.profile.name);
    [backB, fwdB, field, profile].forEach(function (n) { bar.appendChild(n); });

    var side = h("nav", "osm-side", null, { "aria-label": "Music library" });
    side.appendChild(navBtn("osm-nav", "home", "Home", ""));
    side.appendChild(navBtn("osm-nav", "library", "Your Library", "library"));
    var sideList = h("ul", "osm-side-list");
    if (lib.liked) sideList.appendChild(sideItem(lib.liked));
    lib.tree.forEach(function (n) { sideList.appendChild(sideItem(n)); });
    side.appendChild(sideList);

    // One library row; a folder opens in place.
    function sideItem(o) {
      var li = h("li"), folder = o.type === "folder";
      var note = folder ? plural(flat(o.items).length, "playlist") : plural(o.count, "song");
      var b = btn("osm-side-item", null, o.name + ", " + note);
      b.title = o.name;
      b.appendChild(art(o));
      var t = h("span", "osm-side-text");
      t.appendChild(h("span", "osm-side-name", o.name));
      t.appendChild(h("span", "osm-dim", note));
      b.appendChild(t);
      li.appendChild(b);
      if (!folder) {
        goes(b, o.slug);
        navs.push({ el: b, path: o.slug });
        return li;
      }
      b.appendChild(glyph("chev"));
      var kids = h("ul", "osm-side-kids");
      o.items.forEach(function (n) { kids.appendChild(sideItem(n)); });
      li.appendChild(kids);
      o.toggle = function (open) {
        kids.hidden = !open;
        b.setAttribute("aria-expanded", String(open));
      };
      o.toggle(false);
      b.addEventListener("click", function () { o.toggle(kids.hidden); });
      return li;
    }

    var main = h("div", "osm-main", null, { tabindex: "-1", role: "region", "aria-label": "Music" });

    var tabs = h("nav", "osm-tabs", null, { "aria-label": "Music" });   // narrow windows and phones
    tabs.appendChild(navBtn("osm-tab", "home", "Home", ""));
    tabs.appendChild(navBtn("osm-tab", "search", "Search", "search"));
    tabs.appendChild(navBtn("osm-tab", "library", "Library", "library"));

    var now = h("div", "osm-now", null, { role: "region", "aria-label": "Picked song" });

    // .osm is the size container, so the grid that answers to it is one level in.
    var app = h("div", "osm-app" + (tools ? "" : " osm-app--top"));
    [side, main, now, tabs].forEach(function (n) { app.appendChild(n); });
    if (tools) {                             // desktop: Back, search and the profile sit in the title bar
      var host = h("div", "osm osm--bar");
      host.appendChild(bar);
      tools.appendChild(host);
      // Selecting text in the field must not drag or zoom the window.
      ["pointerdown", "dblclick"].forEach(function (t) { field.addEventListener(t, function (e) { e.stopPropagation(); }); });
    } else app.insertBefore(bar, side);
    root.appendChild(app);

    function goes(el, path) { el.addEventListener("click", function () { go(path); }); return el; }
    function navBtn(cls, icon, label, path) {
      var b = btn(cls);
      b.title = label;
      b.appendChild(glyph(icon));
      b.appendChild(h("span", null, label));
      goes(b, path);
      navs.push({ el: b, path: path });
      return b;
    }

    /* ── moving around ── */

    // A path the app knows, or "" (home).
    var FIXED = ["search", "library", "library/albums", "library/artists"];
    function clean(path) {
      path = String(path || "").replace(/\/+$/, "");
      if (FIXED.indexOf(path) >= 0 || lib.bySlug[path]) return path;
      return pageOf(path) ? path : "";
    }
    // "album/x", "artist/x" and "folder/x" -> the thing itself, or null.
    function pageOf(path) {
      var m = /^(album|artist|folder)\/(.+)$/.exec(path);
      return (m && lib[m[1] + "BySlug"][m[2]]) || null;
    }
    // The engine numbers its history entries; that tells the browser's Back from its Forward.
    function entry() { return (history.state && history.state.osn) || 0; }
    function go(path) {
      if (view && view.path === path) { main.scrollTop = 0; return; }
      hist = hist.slice(0, at + 1);
      hist.push(path);
      at++;
      show(path);
      ctx.setRoute(path);
      osn = entry();
    }
    function step(d) {
      if (hist[at + d] == null) return;
      at += d;
      show(hist[at]);
      ctx.setRoute(hist[at]);                // its own entry, so the browser's Back undoes it
      osn = entry();
    }
    // The URL moved into this window (the browser's back and forward, a link).
    function route(path) {
      path = clean(path);
      var d = entry() < osn ? -1 : 1;
      osn = entry();
      if (view && view.path === path) return;
      if (hist[at + d] === path) at += d;
      else if (hist[at - d] === path) at -= d;
      else { hist = hist.slice(0, at + 1); hist.push(path); at++; }
      show(path);
    }

    function show(path) {
      var hadFocus = main.contains(document.activeElement);
      if (view) view.stop.forEach(function (fn) { fn(); });
      view = { path: path, rows: [], stop: [] };
      clear(main);
      main.style.removeProperty("--osm-tint");
      input.value = path === "search" ? query : "";
      var o = lib.bySlug[path] || pageOf(path);
      if (path === "search") pageSearch();
      else if (/^library/.test(path)) pageLibrary(path.split("/")[1] || "playlists");
      else if (!o) pageHome();
      else if (o.type === "playlist") pagePlaylist(o);
      else if (o.type === "folder") pageFolder(o);
      else if (o.type === "album") pageAlbum(o);
      else pageArtist(o);
      main.setAttribute("aria-label", main.querySelector("h2").textContent);
      main.scrollTop = 0;
      navs.forEach(function (n) {
        if (n.path === path || (n.path === "library" && /^library/.test(path))) n.el.setAttribute("aria-current", "page"); else n.el.removeAttribute("aria-current");
      });
      // Keep the current playlist visible without scrolling the page behind the window.
      lib.folders.forEach(function (f) { if (o && flat(f.items).indexOf(o) >= 0) f.toggle(true); });
      var cur = sideList.querySelector("[aria-current]");
      if (cur) {
        var c = cur.getBoundingClientRect(), s = side.getBoundingClientRect();
        if (c.top < s.top) side.scrollTop -= s.top - c.top; else if (c.bottom > s.bottom) side.scrollTop += c.bottom - s.bottom;
      }
      backB.disabled = at <= 0;
      fwdB.disabled = at >= hist.length - 1;
      if (hadFocus) main.focus({ preventScroll: true });     // what had focus is gone
    }
    backB.addEventListener("click", function () { step(-1); if (backB.disabled) main.focus({ preventScroll: true }); });
    fwdB.addEventListener("click", function () { step(1); if (fwdB.disabled) main.focus({ preventScroll: true }); });

    /* ── pieces ── */

    function section(title, note) {
      var s = h("section", "osm-sec"), head = h("div", "osm-sec-head");
      head.appendChild(h("h3", null, title));
      if (note) head.appendChild(h("span", "osm-dim", note));
      s.appendChild(head);
      main.appendChild(s);
      return s;
    }

    // Fill a list a screenful at a time as the page scrolls.
    function grow(ul, items, make) {
      var n = 0, end = h("div", "osm-end", null, { "aria-hidden": "true" });
      function more() {
        items.slice(n, n + CHUNK).forEach(function (o, i) { ul.appendChild(make(o, n + i)); });
        n = Math.min(items.length, n + CHUNK);
        if (n >= items.length) { io.disconnect(); end.remove(); }
      }
      var io = new IntersectionObserver(function (es) {
        if (!es.some(function (e) { return e.isIntersecting; })) return;
        more();
        if (n < items.length) { io.unobserve(end); io.observe(end); }   // still in view: ask again
      }, { root: main, rootMargin: "600px" });
      view.stop.push(function () { io.disconnect(); });
      more();
      if (n < items.length) setTimeout(function () { if (ul.isConnected && n < items.length) { ul.after(end); io.observe(end); } }, 0);
      return function (i) { while (n <= i && n < items.length) more(); };
    }

    function pathOf(o) { return o.type === "playlist" ? o.slug : o.type + "/" + o.slug; }
    function noteOf(o) {
      if (o.type === "folder") return "Folder · " + plural(flat(o.items).length, "playlist");
      if (o.type === "album") return o.artist ? o.artist.name : "";
      return plural(o.type === "artist" ? o.songs.length : o.count, "song");
    }

    // Playlists, folders, albums or artists, as cards or as rows.
    function cards(items, rows) {
      var ul = h("ul", rows ? "osm-lines-list" : "osm-cards");
      grow(ul, items, function (o) {
        var li = h("li"), b = goes(btn(rows ? "osm-line" : "osm-card"), pathOf(o));
        b.appendChild(o.type === "artist" ? artistPic(o) : art(o, !rows));
        b.appendChild(h("span", "osm-card-name", o.name));
        b.appendChild(h("span", "osm-dim", noteOf(o)));
        if (rows && o.type === "album") b.appendChild(h("span", "osm-dim osm-line-n", plural(o.songs.length, "song")));
        li.appendChild(b);
        return li;
      });
      return ul;
    }

    // A list of songs. Clicking a row picks the song; the arrow opens it in Spotify.
    function songList(songs, from) {
      var ol = h("ol", "osm-songs", null, { "aria-label": from });
      view.rows = [];
      view.growTo = grow(ol, songs, function (s, i) {
        var li = h("li", "osm-song");
        li.appendChild(h("span", "osm-song-n", String(i + 1), { "aria-hidden": "true" }));
        li.appendChild(songArt(s));
        var t = h("div", "osm-song-text");
        var b = btn("osm-song-pick", s.title);
        b.addEventListener("click", function () { pick(songs, i, from); });
        t.appendChild(b);
        var by = h("div", "osm-song-by");
        s.artists.forEach(function (a, k) {
          if (k) by.appendChild(document.createTextNode(", "));
          by.appendChild(goes(btn("osm-link", a.name), "artist/" + a.slug));
        });
        t.appendChild(by);
        li.appendChild(t);
        var on = h("div", "osm-song-on");
        if (s.album) on.appendChild(goes(btn("osm-link", s.album.name), "album/" + s.album.slug));
        li.appendChild(on);
        li.appendChild(h("span", "osm-song-ms", clock(s.ms)));
        li.appendChild(outLink("osm-song-out", "", songUrl(s), s.title));
        var row = { el: li, song: s, btn: b };
        view.rows.push(row);
        mark(row);
        return li;
      });
      return ol;
    }

    function select(options, value, label, fn) {
      var el = h("select", "osm-sort", null, { "aria-label": label });
      options.forEach(function (o) { el.appendChild(h("option", null, o[1], { value: o[0] })); });
      el.value = value;
      el.addEventListener("change", function () { fn(el.value); });
      return el;
    }

    // The Songs section of a playlist, Liked Songs, an album or an artist, with its sort menu.
    function songSection(songs, from, first) {
      var s = section("Songs"), holder = h("div");
      function fill(k) {
        var list = songs.slice();
        if (k === "title") list.sort(function (a, b) { return a.title.localeCompare(b.title); });
        else if (k === "artist") list.sort(function (a, b) { return (a.artists[0] ? a.artists[0].name : "").localeCompare(b.artists[0] ? b.artists[0].name : "") || a.title.localeCompare(b.title); });
        else if (k === "album") list.sort(function (a, b) { return (a.album ? a.album.name : "").localeCompare(b.album ? b.album.name : ""); });
        else if (k) list.sort(function (a, b) { return k === "long" ? b.ms - a.ms : a.ms - b.ms; });
        view.stop.forEach(function (fn) { fn(); });
        view.stop = [];
        clear(holder);
        holder.appendChild(songList(list, from));
      }
      s.querySelector(".osm-sec-head").appendChild(select([["", first], ["title", "Title"], ["artist", "Artist"], ["album", "Album"], ["long", "Longest first"], ["short", "Shortest first"]], "", "Sort songs", fill));
      s.appendChild(holder);
      fill("");
    }

    // A description of three sentences or more reads better one sentence to a line.
    function lines(text, cls) {
      var parts = text.replace(/([.!?])\s+/g, "$1\n").split("\n"), box = h("span", "osm-lines" + (cls ? " " + cls : ""));
      (parts.length > 2 ? parts : [text]).forEach(function (l) { box.appendChild(h("span", null, l)); });
      return box;
    }

    function hero(o) {
      var head = h("header", "osm-hero");
      if (o.color) main.style.setProperty("--osm-tint", o.color);
      head.appendChild(o.art);
      var t = h("div", "osm-hero-text");
      if (o.kicker) t.appendChild(h("span", "osm-kicker", o.kicker));
      t.appendChild(h("h2", null, o.title));
      if (o.desc) t.appendChild(lines(o.desc, "osm-hero-desc"));
      t.appendChild(h("p", "osm-hero-meta", o.meta));
      if (o.href) t.appendChild(outLink("osm-cta", o.cta || "Open in Spotify", o.href, o.cta || "Open " + o.title));
      head.appendChild(t);
      main.appendChild(head);
    }

    /* ── pages ── */

    function pageHome() {
      main.appendChild(h("h2", "osm-h", greeting()));
      var quick = h("ul", "osm-quick");
      (lib.liked ? [lib.liked] : []).concat(lib.playlists).slice(0, 6).forEach(function (p) {
        var li = h("li"), b = goes(btn("osm-tile"), p.slug);
        b.appendChild(art(p));
        b.appendChild(h("span", null, p.name));
        li.appendChild(b);
        quick.appendChild(li);
      });
      main.appendChild(quick);

      var set = lib.bySlug["the-american-mamaz"];
      if (set && set.desc) {
        var s = section("Set list"), b = goes(btn("osm-feature"), set.slug);
        b.style.setProperty("--osm-tint", set.color);
        b.appendChild(cover(set.cover));
        var t = h("span", "osm-feature-text");
        t.appendChild(h("span", "osm-feature-name", set.name));
        t.appendChild(lines(set.desc));
        b.appendChild(t);
        s.appendChild(b);
      }
      shelf("Playlists", "library", lib.playlists);
      shelf("Albums", "library/albums", lib.albums.slice().sort(bySongs));
      shelf("Artists", "library/artists", lib.top);
      main.appendChild(h("p", "osm-foot", "My Spotify library as of " + niceDate(lib.updated) + ". Songs open in Spotify."));
    }

    // One row of cards and a way to the rest.
    function shelf(title, path, items) {
      if (!items.length) return;
      var s = section(title);
      s.querySelector(".osm-sec-head").appendChild(goes(btn("osm-link osm-dim", "Show all", "Show all " + title.toLowerCase()), path));
      var ul = cards(items.slice(0, 10));
      ul.classList.add("osm-cards--shelf");
      s.appendChild(ul);
    }

    var TABS = { playlists: "Playlists", albums: "Albums", artists: "Artists" };

    function pageLibrary(tab) {
      main.appendChild(h("h2", "osm-h", "Your Library"));
      var bar = h("div", "osm-lib-bar"), group = h("div", "osm-lib-tabs", null, { role: "group", "aria-label": "Show" });
      Object.keys(TABS).forEach(function (k) {
        if (k === "albums" && !lib.albums.length) return;
        var b = goes(btn("osm-pill", TABS[k]), k === "playlists" ? "library" : "library/" + k);
        b.setAttribute("aria-pressed", String(k === tab));
        group.appendChild(b);
      });
      if (lib.liked) group.appendChild(goes(btn("osm-pill", "Liked Songs"), "liked"));
      bar.appendChild(group);

      var holder = h("div");
      var orders = tab === "playlists" ? [["", "My order"], ["name", "A to Z"], ["songs", "Most songs"]] : [["", "Most songs"], ["name", "A to Z"]];
      bar.appendChild(select(orders, look.sort[tab] || "", "Sort " + tab, function (v) { look.sort[tab] = v; fill(); }));
      var flip = btn("osm-round");
      flip.addEventListener("click", function () { look.grid = !look.grid; fill(); });
      bar.appendChild(flip);
      main.appendChild(bar);
      main.appendChild(holder);

      function fill() {
        var how = look.sort[tab] || "", items;
        if (tab === "playlists") {
          // Sorted, the folders dissolve and every playlist is ranked together.
          items = how ? (lib.liked ? [lib.liked] : []).concat(lib.playlists) : (lib.liked ? [lib.liked] : []).concat(lib.tree);
          if (how) items.sort(how === "name" ? byName : function (a, b) { return b.count - a.count || byName(a, b); });
        } else items = lib[tab].slice().sort(how ? byName : bySongs);
        view.stop.forEach(function (fn) { fn(); });
        view.stop = [];
        clear(holder);
        holder.appendChild(h("p", "osm-dim osm-count", tab === "playlists" ? plural(lib.playlists.length, "playlist") + (lib.folders.length ? ", " + plural(lib.folders.length, "folder") : "") : plural(items.length, tab.slice(0, -1))));
        holder.appendChild(cards(items, !look.grid));
        clear(flip);
        flip.appendChild(glyph(look.grid ? "list" : "grid"));
        flip.setAttribute("aria-label", look.grid ? "Show as a list" : "Show as cards");
        flip.title = look.grid ? "Show as a list" : "Show as cards";
      }
      fill();
    }

    function pageFolder(f) {
      var lists = flat(f.items);
      hero({ art: art(f, true), kicker: "Folder", title: f.name,
        meta: plural(lists.length, "playlist") + ", " + plural(lists.reduce(function (n, p) { return n + p.count; }, 0), "song") });
      section("Playlists").appendChild(cards(f.items));
    }

    function pagePlaylist(p) {
      hero({ art: art(p, true), color: p.color, kicker: p.liked ? "" : "Playlist", title: p.name, desc: p.desc, href: listUrl(p), cta: p.liked ? "Open my profile" : "",
        meta: (p.by ? "Made for me by " + p.by : lib.profile.name) + " · " + plural(p.count, "song") + (p.ms ? ", " + hours(p.ms) : "") + (p.taken ? " · as of " + niceDate(p.taken) : "") });
      var tops = topOf(p.songs, 5).filter(function (t) { return t.n > 1; });
      if (tops.length > 1) {
        var chips = h("ul", "osm-chips", null, { "aria-label": "Most featured artists" });
        tops.forEach(function (t) {
          var li = h("li"), b = goes(btn("osm-chip", null, t.artist.name + ", " + plural(t.n, "song")), "artist/" + t.artist.slug);
          b.appendChild(artistPic(t.artist));
          b.appendChild(h("span", null, t.artist.name));
          b.appendChild(h("span", "osm-dim", String(t.n)));
          li.appendChild(b);
          chips.appendChild(li);
        });
        main.appendChild(chips);
      }
      songSection(p.songs, p.name, p.liked ? "Recently added" : "Playlist order");
      if (p.songs.length < p.count) {
        var more = h("p", "osm-foot", "Showing " + num(p.songs.length) + " of " + plural(p.count, "song") + ". ");
        if (!p.liked) more.appendChild(outLink("osm-textlink", "See the full playlist", listUrl(p)));
        main.appendChild(more);
      }
    }

    function pageAlbum(a) {
      hero({ art: art(a, true), kicker: "Album", title: a.name, href: albumUrl(a),
        meta: (a.artist ? a.artist.name + " · " : "") + plural(a.songs.length, "song") + " in these playlists" });
      songSection(a.songs, a.name, "Library order");
    }

    function pageArtist(a) {
      var albums = lib.albums.filter(function (b) { return b.artist === a; }).sort(bySongs);
      var lists = lib.playlists.filter(function (p) { return a.songs.some(function (s) { return s.lists.indexOf(p) >= 0; }); });
      hero({ art: artistPic(a), kicker: "Artist", title: a.name, href: artistUrl(a), meta: plural(a.songs.length, "song") + " in these playlists" });
      if (albums.length) section("Albums").appendChild(cards(albums));
      if (lists.length) section("On these playlists").appendChild(cards(lists));
      songSection(a.songs, a.name, "Library order");
    }

    function pageSearch() {
      main.appendChild(h("h2", "osm-h", "Search"));
      var out = h("div");
      main.appendChild(out);
      view.search = function () {
        var words = fold(query).split(/\s+/).filter(Boolean);
        view.stop.forEach(function (fn) { fn(); });
        view.stop = [];
        view.rows = [];
        clear(out);
        // section() appends to main; results live in their own box so the heading stays put.
        function put(title, note, node) { var s = section(title, note); s.appendChild(node); out.appendChild(s); }
        if (!words.length) { put("Browse", "", cards(lib.playlists)); return; }
        function hits(list) { return list.filter(function (o) { return words.every(function (w) { return o.key.indexOf(w) >= 0; }); }); }
        var lists = hits(lib.folders.concat(lib.playlists)), artists = hits(lib.top), albums = hits(lib.albums).sort(bySongs), songs = hits(lib.songs);
        var said = lists.length + artists.length + albums.length + songs.length;
        out.appendChild(h("p", "osm-sr", said ? plural(songs.length, "song") + ", " + plural(artists.length, "artist") + ", " + plural(albums.length, "album") + ", " + plural(lists.length, "playlist") : "Nothing found", { role: "status" }));
        if (!said) { out.appendChild(h("p", "osm-empty", "Nothing here matches “" + query.trim() + "”.")); return; }
        function some(title, list) { if (list.length) put(title, list.length > 6 ? "6 of " + num(list.length) : "", cards(list.slice(0, 6))); }
        some("Playlists", lists);
        some("Artists", artists);
        some("Albums", albums);
        if (songs.length) put("Songs", plural(songs.length, "song"), songList(songs, "Search results"));
      };
      view.search();
    }

    /* ── the picked song ── */

    function pick(queue, i, from) {
      picked = { queue: queue, i: i, song: queue[i], from: from };
      drawNow();
      view.rows.forEach(mark);
    }
    function mark(r) {
      var on = !!picked && r.song === picked.song;
      r.el.classList.toggle("is-picked", on);
      if (on) r.btn.setAttribute("aria-current", "true"); else r.btn.removeAttribute("aria-current");
    }

    var nowText = h("div", "osm-now-text", null, { "aria-live": "polite" });
    var nowArt = h("span", "osm-now-art", null, { "aria-hidden": "true" });
    var nowCtl = h("div", "osm-now-ctl"), nowPos = h("span", "osm-dim osm-now-pos");
    var prevB = btn("osm-round", null, "Previous song"), nextB = btn("osm-round", null, "Next song");
    prevB.appendChild(glyph("prev"));
    nextB.appendChild(glyph("next"));
    [prevB, nowPos, nextB].forEach(function (n) { nowCtl.appendChild(n); });
    var nowOut = outLink("osm-cta osm-cta--small", "Play in Spotify", SPOTIFY);
    [nowArt, nowText, nowCtl, nowOut].forEach(function (n) { now.appendChild(n); });

    function turn(d) {
      var i = picked ? picked.i + d : -1;
      if (i < 0 || i >= picked.queue.length) return;
      if (view.rows.length && view.growTo && i < view.rows.length + CHUNK && view.rows[0].song === picked.queue[0]) view.growTo(i);
      pick(picked.queue, i, picked.from);
      view.rows.forEach(function (r) {
        if (r.song !== picked.song) return;
        var a = r.el.getBoundingClientRect(), m = main.getBoundingClientRect();
        if (a.top < m.top) main.scrollTop -= m.top - a.top + 8; else if (a.bottom > m.bottom) main.scrollTop += a.bottom - m.bottom + 8;
      });
    }
    prevB.addEventListener("click", function () { turn(-1); });
    nextB.addEventListener("click", function () { turn(1); });

    function drawNow() {
      clear(nowText);
      clear(nowArt);
      now.hidden = !picked;                  // no song yet: the room goes to the page
      if (!picked) return;
      var s = picked.song;
      nowArt.appendChild(songArt(s));
      nowText.appendChild(h("span", "osm-now-title", s.title));
      nowText.appendChild(h("span", "osm-dim", s.artists.map(function (a) { return a.name; }).join(", ")));
      nowPos.textContent = (picked.i + 1) + " of " + picked.queue.length + " · " + picked.from;
      var held = document.activeElement;
      prevB.disabled = picked.i === 0;
      nextB.disabled = picked.i === picked.queue.length - 1;
      if (held === prevB && prevB.disabled) nextB.focus(); else if (held === nextB && nextB.disabled) prevB.focus();
      nowOut.href = songUrl(s);
      nowOut.setAttribute("aria-label", "Play " + s.title + " in Spotify (opens Spotify)");
    }

    /* ── typing and keys ── */

    input.addEventListener("input", function () {
      query = input.value;
      if (view.path !== "search") go("search"); else view.search();
      main.scrollTop = 0;
    });

    // Esc clears a search before the engine closes the window.
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !input.value) return;
      e.preventDefault();
      e.stopPropagation();
      input.value = query = "";
      if (view.search) view.search();
    });

    // Arrow keys walk the songs and the sidebar.
    root.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var cls = e.target.classList, d = e.key === "ArrowDown" ? 1 : -1;
      var sel = cls.contains("osm-song-pick") ? ".osm-song-pick" : cls.contains("osm-side-item") || cls.contains("osm-nav") ? ".osm-nav, .osm-side-item" : "";
      if (!sel) return;
      var all = Array.prototype.slice.call(root.querySelectorAll(sel)), next = all[all.indexOf(e.target) + d];
      e.preventDefault();
      if (next) next.focus();
    });

    drawNow();
    var first = clean(startPath);
    hist.push(first);
    at = 0;
    osn = entry();
    show(first);
    return { route: route };
  }

  OS.register("music", {
    title: "Music",
    icon: ICON,
    dock: true,
    order: 35,                               // after Photos
    width: 820,
    height: 500,
    flush: true,
    tools: true,
    subtitle: "My Spotify library",
    keywords: ["music", "spotify", "playlists", "songs", "artists", "library", "listening", "guitar"],
    mount: mount
  });

  // For the phone view: the same app in a sheet. Its own gradient id, so a hidden dock icon cannot blank it.
  window.OSMusic = { title: "Music", icon: ICON.replace(/osm-ic-bg/g, "osm-ic-phone"), mount: mount };
})();
