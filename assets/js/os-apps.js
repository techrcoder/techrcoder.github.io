/* Mini OS apps: Contact, Terminal, Photos and the Aritho demo.
   Runs after os.js (both deferred). Built against the fixed OS API; does nothing if window.OS is missing. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS || typeof OS.register !== "function") return;

  var SVG_NS = "http://www.w3.org/2000/svg";
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function svgIcon(markup) {
    var wrap = el("span", "os-icon-glyph");
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = markup; // constant SVG strings only, never data
    return wrap;
  }

  function slugify(title) {
    return String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  /* ---------- dock icons (constants) ---------- */
  var ICON_CONTACT =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="os-apps-oc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb7ff"/><stop offset="1" stop-color="#2f6fe0"/></linearGradient></defs>' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="url(#os-apps-oc-g)"/><circle cx="24" cy="19" r="7.5" fill="#fff"/>' +
    '<path d="M9.5 41c1.4-8 7.2-12 14.5-12s13.100 4 14.500 12z" fill="#fff"/></svg>';
  var ICON_TERMINAL =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="os-apps-ot-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3f"/><stop offset="1" stop-color="#16161a"/></linearGradient></defs>' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="url(#os-apps-ot-g)"/><rect x="2.500" y="2.500" width="43" height="43" rx="10.500" fill="none" stroke="#fff" stroke-opacity=".18"/>' +
    '<path d="M12 17l9 7-9 7" fill="none" stroke="#6ee787" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M25 33h11" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/></svg>';
  var ICON_PHOTOS =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="44" height="44" rx="11" fill="#fdfdfd"/>' +
    '<g transform="translate(24 24)"><g opacity=".92">' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#ff6b5e"/>' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#ffb02e" transform="rotate(60)"/>' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#7bd45a" transform="rotate(120)"/>' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#2fc4c9" transform="rotate(180)"/>' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#4c8df6" transform="rotate(240)"/>' +
    '<ellipse cx="0" cy="-9" rx="6.500" ry="9.500" fill="#b06cf0" transform="rotate(300)"/>' +
    '</g><circle r="4" fill="#fff"/></g></svg>';

  /* ---------- tile glyphs (generic, not brand logos) ---------- */
  var GLYPHS = {
    email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.500" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M4 7.500l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24"><text x="12" y="17" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="14" font-weight="700" fill="currentColor">in</text><rect x="3.500" y="3.500" width="17" height="17" rx="3.500" fill="none" stroke="currentColor" stroke-width="1.600"/></svg>',
    github: '<svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.500 5l-3 14" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>',
    instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.800"/><circle cx="12" cy="12.500" r="3.600" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M8 6l1.200-2h5.600L16 6" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>'
  };

  /* =====================================================
     Contact
     ===================================================== */
  OS.register("contact", {
    title: "Contact",
    icon: ICON_CONTACT,
    dock: true,
    width: 460,
    height: 380,
    mount: function (body, ctx) {
      var c = (ctx.data && ctx.data.contact) || { links: [] };
      var root = el("div", "os-contact");
      root.appendChild(el("h3", "os-contact-heading", c.heading || "Get in touch."));
      if (c.text) root.appendChild(el("p", "os-contact-text", c.text));

      var list = el("ul", "os-contact-tiles");
      (c.links || []).forEach(function (l) {
        var key = String(l.key || "").toLowerCase();
        var li = el("li", "os-contact-item");
        var a = el("a", "os-contact-tile");
        a.setAttribute("data-key", GLYPHS[key] ? key : "link");
        a.href = l.url;
        if (l.external && key !== "email") {
          a.target = "_blank";
          a.rel = "noopener";
        }
        a.appendChild(svgIcon(GLYPHS[key] || GLYPHS.link));
        var label = el("span", "os-contact-label");
        label.appendChild(el("span", "os-contact-name", l.name));
        if (l.handle) label.appendChild(el("span", "os-contact-handle", l.handle));
        a.appendChild(label);
        li.appendChild(a);
        list.appendChild(li);
      });
      root.appendChild(list);
      body.appendChild(root);
    }
  });

  /* =====================================================
     Terminal
     ===================================================== */
  var PROMPT = "rohan@projects ~ % ";

  function wrapText(text, width) {
    var words = String(text).split(/\s+/), lines = [], line = "";
    words.forEach(function (w) {
      if (line && (line + " " + w).length > width) { lines.push(line); line = w; }
      else line = line ? line + " " + w : w;
    });
    if (line) lines.push(line);
    return lines;
  }

  OS.register("terminal", {
    title: "Terminal",
    icon: ICON_TERMINAL,
    dock: true,
    width: 620,
    height: 400,
    mount: function (body, ctx) {
      var data = ctx.data || {};
      var timers = [];
      var dead = false;

      var root = el("div", "os-term");
      var out = el("div", "os-term-out");
      out.setAttribute("role", "log");
      out.setAttribute("aria-live", "off");
      var form = el("form", "os-term-form");
      form.hidden = true;
      form.appendChild(el("span", "os-term-prompt", PROMPT));
      var input = el("input", "os-term-input");
      input.type = "text";
      input.autocomplete = "off";
      input.autocapitalize = "off";
      input.spellcheck = false;
      input.setAttribute("aria-label", "Terminal command");
      form.appendChild(input);
      root.appendChild(out);
      root.appendChild(form);
      body.appendChild(root);

      function later(fn, ms) {
        var t = setTimeout(function () { if (!dead) fn(); }, ms);
        timers.push(t);
      }
      function scroll() { body.scrollTop = body.scrollHeight; }
      function print(text, cls) {
        var d = el("div", "os-term-line" + (cls ? " " + cls : ""), text);
        out.appendChild(d);
        scroll();
        return d;
      }
      function printCmd(cmd) {
        var d = el("div", "os-term-line");
        d.appendChild(el("span", "os-term-prompt", PROMPT));
        d.appendChild(document.createTextNode(cmd));
        out.appendChild(d);
      }

      /* the lines a command prints: [{text, cls}] */
      function skillLines() {
        var res = [];
        (data.skills || []).forEach(function (s, i) {
          if (i) res.push({ text: "" });
          res.push({ text: s.label, cls: "os-term-label" });
          wrapText(s.text, 64).forEach(function (t) { res.push({ text: "  " + t }); });
        });
        return res;
      }
      function projectLines() {
        var res = [];
        (data.folders || []).forEach(function (f) {
          res.push({ text: f.name + "/", cls: "os-term-label" });
          (f.items || []).forEach(function (it) { res.push({ text: "  " + it.title + "  (" + slugify(it.title) + ")" }); });
        });
        return res;
      }
      function findFolder(slug) {
        var folders = data.folders || [];
        for (var i = 0; i < folders.length; i++) {
          var items = folders[i].items || [];
          for (var j = 0; j < items.length; j++) if (slugify(items[j].title) === slug) return { folder: folders[i], item: items[j] };
        }
        return null;
      }

      function emit(lines, done) {
        if (reduceMotion) {
          lines.forEach(function (l) { print(l.text, l.cls); });
          if (done) done();
          return;
        }
        var i = 0;
        (function step() {
          if (i >= lines.length) { if (done) done(); return; }
          var l = lines[i++];
          print(l.text, l.cls);
          later(step, 60);
        })();
      }

      var history = [], histPos = 0;

      function run(raw) {
        var line = raw.trim();
        printCmd(raw);
        if (!line) return;
        var parts = line.split(/\s+/), cmd = parts[0].toLowerCase(), arg = parts.slice(1).join(" ").toLowerCase();
        switch (cmd) {
          case "help":
            emit([
              { text: "help             show this list" },
              { text: "skills           tech stack and tools" },
              { text: "projects         folders and project names" },
              { text: "open <slug>      open a project window" },
              { text: "contact          open the Contact app" },
              { text: "clear            clear the screen" }
            ]);
            break;
          case "skills": emit(skillLines()); break;
          case "projects": emit(projectLines()); break;
          case "open": {
            var hit = arg ? findFolder(slugify(arg)) : null;
            if (!arg) print("usage: open <slug>  (try: projects)");
            else if (!hit) print("no project named " + arg + "  (try: projects)");
            else { print("opening " + hit.item.title + "..."); ctx.openProject(hit.folder.id, slugify(hit.item.title)); }
            break;
          }
          case "contact": print("opening Contact..."); ctx.open("contact"); break;
          case "clear": out.textContent = ""; break;
          default: print("command not found: " + parts[0]);
        }
        scroll();
      }

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = input.value;
        input.value = "";
        if (v.trim()) { history.push(v); }
        histPos = history.length;
        run(v);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowUp" && history.length) {
          e.preventDefault();
          histPos = Math.max(0, histPos - 1);
          input.value = history[histPos];
        } else if (e.key === "ArrowDown" && history.length) {
          e.preventDefault();
          histPos = Math.min(history.length, histPos + 1);
          input.value = history[histPos] || "";
        }
      });
      root.addEventListener("click", function () {
        if (!form.hidden && !(window.getSelection && String(window.getSelection()))) input.focus();
      });

      function ready() {
        form.hidden = false;
        out.setAttribute("aria-live", "polite"); // announce command output, not the intro
        if (ctx.win.el.contains(document.activeElement)) input.focus({ preventScroll: true });
        scroll();
      }

      /* intro: type "skills", print the stack, then show the live prompt */
      var intro = el("div", "os-term-line");
      intro.appendChild(el("span", "os-term-prompt", PROMPT));
      var typed = document.createTextNode("");
      intro.appendChild(typed);
      out.appendChild(intro);
      var all = skillLines();
      all.push({ text: "" });
      all.push({ text: 'Type "help" for commands.', cls: "os-term-dim" });
      if (reduceMotion) {
        typed.nodeValue = "skills";
        emit(all);
        ready();
      } else {
        var n = 0, word = "skills";
        (function type() {
          if (n < word.length) { typed.nodeValue = word.slice(0, ++n); later(type, 15); }
          else later(function () { emit(all, ready); }, 150);
        })();
      }

      return function () {
        dead = true;
        timers.forEach(clearTimeout);
        timers.length = 0;
      };
    }
  });

  /* =====================================================
     Photos
     ===================================================== */
  OS.register("photos", {
    title: "Photos",
    icon: ICON_PHOTOS,
    dock: true,
    width: 720,
    height: 480,
    mount: function (body, ctx) {
      var ph = (ctx.data && ctx.data.photos) || {};
      var albums = ph.albums || [];
      var albumIdx = 0;
      var items = [];
      var index = -1;
      var tiles = [];

      var root = el("div", "os-photos");
      root.tabIndex = -1;

      /* sidebar */
      var side = el("nav", "os-photos-side");
      side.setAttribute("aria-label", "Albums");
      side.appendChild(el("h2", "os-photos-side-heading", "Albums"));
      var albumBtns = albums.map(function (a, i) {
        var b = el("button", "os-photos-album", a.name || a.id || "Album");
        b.type = "button";
        b.addEventListener("click", function () { openAlbum(i); });
        side.appendChild(b);
        return b;
      });
      side.appendChild(el("span", "os-photos-side-spacer"));
      var more = el("a", "os-photos-more", "See all ↗");
      more.href = ph.href || "/photography.html";
      side.appendChild(more);

      /* main */
      var main = el("div", "os-photos-main");
      var grid = el("div", "os-photos-grid");
      var viewer = el("div", "os-photos-viewer");
      viewer.hidden = true;
      main.appendChild(grid);
      main.appendChild(viewer);
      root.appendChild(side);
      root.appendChild(main);
      body.appendChild(root);

      /* viewer */
      var bar = el("div", "os-photos-bar");
      var back = el("button", "os-photos-btn", "‹ Album");
      back.type = "button";
      var prev = el("button", "os-photos-btn", "Previous");
      prev.type = "button";
      var next = el("button", "os-photos-btn", "Next");
      next.type = "button";
      var count = el("span", "os-photos-count");
      count.setAttribute("aria-live", "polite");
      bar.appendChild(back);
      bar.appendChild(el("span", "os-photos-spacer"));
      bar.appendChild(count);
      bar.appendChild(prev);
      bar.appendChild(next);
      var stage = el("div", "os-photos-stage");
      var big = el("img", "os-photos-big");
      stage.appendChild(big);
      var cap = el("p", "os-photos-caption");
      cap.setAttribute("aria-live", "polite");
      viewer.appendChild(bar);
      viewer.appendChild(stage);
      viewer.appendChild(cap);

      function openAlbum(i) {
        albumIdx = i;
        var album = albums[i];
        items = (album && album.items) || [];
        index = -1;
        albumBtns.forEach(function (b, j) {
          if (j === i) b.setAttribute("aria-current", "true");
          else b.removeAttribute("aria-current");
        });
        viewer.hidden = true;
        grid.hidden = false;
        grid.textContent = "";
        tiles = items.map(function (p, k) {
          var b = el("button", "os-photos-thumb");
          b.type = "button";
          b.setAttribute("aria-label", "Open photo: " + (p.caption || p.alt || k + 1));
          var img = el("img");
          img.src = p.thumb || p.src;
          img.alt = p.alt || "";
          img.loading = "lazy";
          img.decoding = "async";
          b.appendChild(img);
          b.addEventListener("click", function () { show(k); });
          grid.appendChild(b);
          return b;
        });
        if (!items.length) grid.appendChild(el("p", "os-photos-empty", "No photos yet."));
      }

      function show(i) {
        if (!items.length) return;
        index = (i + items.length) % items.length;
        var p = items[index];
        big.src = p.src;
        big.alt = p.alt || "";
        cap.textContent = p.caption || "";
        cap.hidden = !p.caption;
        count.textContent = index + 1 + " / " + items.length;
        grid.hidden = true;
        viewer.hidden = false;
        next.focus();
      }
      function list() {
        var was = index;
        index = -1;
        viewer.hidden = true;
        grid.hidden = false;
        if (was >= 0 && tiles[was]) tiles[was].focus();
      }
      back.addEventListener("click", list);
      prev.addEventListener("click", function () { show(index - 1); });
      next.addEventListener("click", function () { show(index + 1); });

      root.addEventListener("keydown", function (e) {
        if (index < 0) return;
        if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); list(); } // Esc steps back before it closes the window
      });

      if (albums.length) openAlbum(0);
      else grid.appendChild(el("p", "os-photos-empty", "No photos yet."));
    }
  });

  /* =====================================================
     Aritho demo: 5 questions, timed
     ===================================================== */
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  function makeQuestion() {
    var kind = rnd(0, 2), a, b, p;
    if (kind === 0) {
      do { a = rnd(12, 98); b = rnd(12, 98); } while (a % 10 === 0 || b % 10 === 0);
      return { text: a + " × " + b, answer: a * b };
    }
    if (kind === 1) {
      do { a = rnd(12, 99); b = rnd(2, 9); } while (a * b < 100);
      return { text: a * b + " ÷ " + b, answer: a };
    }
    var pcts = [5, 10, 15, 20, 25, 30, 35, 40, 60, 75];
    p = pcts[rnd(0, pcts.length - 1)];
    b = rnd(2, 20) * 20; // multiple of 20, so every answer is a whole number
    return { text: p + "% of " + b, answer: (p * b) / 100 };
  }

  OS.registerDemo("aritho", {
    mount: function (host) {
      var TOTAL = 5;
      var timer = null, startAt = 0, q = null, n = 0, score = 0, locked = false, nextT = null;

      var root = el("div", "os-aritho");
      host.appendChild(root);

      function stopTimers() {
        if (timer) { clearInterval(timer); timer = null; }
        if (nextT) { clearTimeout(nextT); nextT = null; }
      }
      function fmt(ms) { return (ms / 1000).toFixed(1) + "s"; }

      function intro() {
        stopTimers();
        root.textContent = "";
        root.appendChild(el("p", "os-aritho-title", "Try the drill"));
        root.appendChild(el("p", "os-aritho-hint", "Five quick questions: two-digit multiplication, exact division and percentages. Type the answer and press Enter."));
        var go = el("button", "os-aritho-btn", "Start");
        go.type = "button";
        go.addEventListener("click", start);
        root.appendChild(go);
      }

      var qEl, inEl, fbEl, clockEl, progEl, okBtn;

      function start() {
        stopTimers();
        n = 0; score = 0; locked = false;
        root.textContent = "";
        var top = el("div", "os-aritho-top");
        progEl = el("span", "os-aritho-prog");
        clockEl = el("span", "os-aritho-clock", "0.0s");
        top.appendChild(progEl);
        top.appendChild(clockEl);
        qEl = el("p", "os-aritho-q");
        qEl.setAttribute("aria-live", "polite");
        var form = el("form", "os-aritho-form");
        inEl = el("input", "os-aritho-input");
        inEl.type = "text";
        inEl.inputMode = "numeric";
        inEl.autocomplete = "off";
        inEl.setAttribute("aria-label", "Your answer");
        okBtn = el("button", "os-aritho-btn", "Enter");
        okBtn.type = "submit";
        form.appendChild(inEl);
        form.appendChild(okBtn);
        fbEl = el("p", "os-aritho-fb");
        fbEl.setAttribute("aria-live", "polite");
        root.appendChild(top);
        root.appendChild(qEl);
        root.appendChild(form);
        root.appendChild(fbEl);
        form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });

        startAt = Date.now();
        timer = setInterval(function () { clockEl.textContent = fmt(Date.now() - startAt); }, 100);
        ask();
      }

      function ask() {
        q = makeQuestion();
        n++;
        locked = false;
        progEl.textContent = "Question " + n + " of " + TOTAL;
        qEl.textContent = q.text + " = ?";
        fbEl.textContent = "";
        fbEl.removeAttribute("data-state");
        inEl.value = "";
        inEl.readOnly = false;
        okBtn.disabled = false;
        inEl.focus();
      }

      function submit() {
        if (locked) return;
        var raw = inEl.value.trim();
        if (raw === "") return;
        locked = true;
        var good = Number(raw) === q.answer;
        if (good) score++;
        fbEl.setAttribute("data-state", good ? "right" : "wrong");
        fbEl.textContent = good ? "Correct" : "Not quite: " + q.answer;
        inEl.readOnly = true; // keep focus on the input
        okBtn.disabled = true;
        nextT = setTimeout(function () {
          nextT = null;
          if (n >= TOTAL) finish(); else ask();
        }, good ? 450 : 1100);
      }

      function finish() {
        stopTimers();
        var total = Date.now() - startAt;
        root.textContent = "";
        root.appendChild(el("p", "os-aritho-title", "Score " + score + " / " + TOTAL));
        root.appendChild(el("p", "os-aritho-hint", "Total time " + fmt(total) + ", about " + fmt(total / TOTAL) + " per question."));
        var again = el("button", "os-aritho-btn", "Again");
        again.type = "button";
        again.addEventListener("click", start);
        root.appendChild(again);
        again.focus();
      }

      intro();
      return stopTimers;
    }
  });
})();
