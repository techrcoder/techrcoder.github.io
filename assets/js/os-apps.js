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
     Terminal: a small shell over the site's data. Script demos run inside it through `io`
     (contract: .claude/plans/rohanos-build.md, section 3.2).
     ===================================================== */
  var PROMPT = "rohan@projects ~ % ";
  var TONES = { dim: "os-term-dim", ok: "os-term-ok", warn: "os-term-warn", err: "os-term-err", accent: "os-term-accent", label: "os-term-label" };
  var COMMANDS = ["help", "ls", "open", "cat", "whoami", "run", "skills", "projects", "contact", "clear"];
  var KIND_ORDER = ["project", "doc", "album", "app", "demo", "page", "folder"];

  function wrapText(text, width) {
    var words = String(text).split(/\s+/), lines = [], line = "";
    words.forEach(function (w) {
      if (line && (line + " " + w).length > width) { lines.push(line); line = w; }
      else line = line ? line + " " + w : w;
    });
    if (line) lines.push(line);
    return lines;
  }

  function pad(text, n) {
    text = String(text);
    while (text.length < n) text += " ";
    return text;
  }
  function widest(list) {
    return list.reduce(function (m, s) { return Math.max(m, String(s).length); }, 0);
  }
  function commonPrefix(list) {
    var p = list[0];
    list.forEach(function (s) { while (s.indexOf(p) !== 0) p = p.slice(0, -1); });
    return p;
  }

  // The part of an index entry's target that a person would type.
  function keyOf(entry) {
    var t = entry.target || {};
    if (t.kind === "app" || t.kind === "demo") return t.name;
    if (t.kind === "folder" || t.kind === "album" || t.kind === "page") return t.id;
    return t.slug;
  }

  OS.register("terminal", {
    title: "Terminal",
    icon: ICON_TERMINAL,
    dock: true,
    width: 620,
    height: 400,
    mount: function (body, ctx, opts) {
      var data = ctx.data || {};
      var plain = OS.util.plain;
      var noMotion = reduceMotion || !!ctx.reduced;
      var timers = [];          // the typed intro and shell output
      var dead = false;
      var cur = null;           // the running script: {ended, timers, stop, ask}

      var root = el("div", "os-term");
      var out = el("div", "os-term-out");
      out.setAttribute("role", "log");
      out.setAttribute("aria-live", "off");
      var form = el("form", "os-term-form");
      form.hidden = true;
      var promptEl = el("span", "os-term-prompt", PROMPT);
      form.appendChild(promptEl);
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
      function print(text, tone) {
        var cls = tone ? TONES[tone] || "" : "";
        var d = el("div", "os-term-line" + (cls ? " " + cls : ""), text);
        out.appendChild(d);
        scroll();
        return d;
      }
      function printCmd(cmd, prefix) {
        var d = el("div", "os-term-line");
        d.appendChild(el("span", "os-term-prompt", prefix || PROMPT));
        d.appendChild(document.createTextNode(cmd));
        out.appendChild(d);
        scroll();
      }
      function norm(l) { return typeof l === "string" ? { text: l } : { text: l.text, tone: l.tone }; }

      // Print lines one after another (about 35 ms apart; at once for reduced motion).
      // `sched(fn, ms)` is the timer that can be cancelled: the shell's or the script's.
      function feed(list, done, sched) {
        var lines = list.map(norm);
        if (noMotion) {
          lines.forEach(function (l) { print(l.text, l.tone); });
          if (done) done();
          return;
        }
        var i = 0;
        (function step() {
          if (i >= lines.length) { if (done) done(); return; }
          var l = lines[i++];
          print(l.text, l.tone);
          sched(step, 35);
        })();
      }
      function emit(list, done) { feed(list, done, later); }

      /* ---------- what the commands know ---------- */
      function skillLines() {
        var res = [];
        (data.skills || []).forEach(function (s, i) {
          if (i) res.push({ text: "" });
          res.push({ text: s.label, tone: "label" });
          wrapText(s.text, 64).forEach(function (t) { res.push({ text: "  " + t }); });
        });
        return res;
      }
      function projectFolders() {
        return OS.folders().filter(function (f) { return f.id !== "documents"; });
      }
      function findFolder(arg) {
        var a = slugify(arg), folders = OS.folders();
        for (var i = 0; i < folders.length; i++) {
          var f = folders[i];
          if (f.id === a || slugify(f.name) === a || (f.aliases || []).indexOf(a) >= 0) return f;
        }
        return null;
      }
      function demoInfo(name) {
        var a = slugify(name), list = OS.demoList();
        for (var i = 0; i < list.length; i++) if (list[i].name === a) return list[i];
        return null;
      }
      function slugList() {
        var seen = {}, res = [];
        OS.index().forEach(function (e) {
          var k = String(keyOf(e) || "").toLowerCase();
          if (k && !seen[k]) { seen[k] = 1; res.push(k); }
        });
        return res;
      }
      function resolve(arg) {
        var a = String(arg).toLowerCase(), s = slugify(arg), hits = OS.index().filter(function (e) {
          var k = String(keyOf(e) || "").toLowerCase();
          return k === a || k === s;
        });
        hits.sort(function (x, y) { return KIND_ORDER.indexOf(x.kind) - KIND_ORDER.indexOf(y.kind); });
        return hits[0] || OS.search(arg, 1)[0] || null;
      }

      function resumeLines() {
        var r = data.resume || {}, res = [];
        res.push({ text: plain(r.name || ""), tone: "label" });
        res.push({ text: "" });
        res.push({ text: "Experience", tone: "label" });
        var wr = widest((r.roles || []).map(function (x) { return plain(x.range); })) + 2;
        (r.roles || []).forEach(function (x) {
          res.push({ text: plain(x.year) + "  " + pad(plain(x.range), wr) + plain(x.title) + ", " + plain(x.org) });
        });
        res.push({ text: "" });
        res.push({ text: "Education", tone: "label" });
        (r.education || []).forEach(function (x) {
          res.push({ text: plain(x.date) + "  " + plain(x.title) + (x.degree ? ": " + plain(x.degree) : "") });
        });
        if (r.languages) {
          res.push({ text: "" });
          res.push({ text: "Languages", tone: "label" });
          res.push({ text: plain(r.languages) });
        }
        res.push({ text: "" });
        res.push({ text: "open resume  opens the PDF in Preview", tone: "dim" });
        return res;
      }
      function whoamiLines() {
        var r = data.resume || {}, edu = (r.education || [])[0], mail = "";
        ((data.contact && data.contact.links) || []).forEach(function (l) { if (l.key === "email") mail = l.handle || ""; });
        var res = [{ text: "rohan" }, { text: plain(r.name || "") }];
        if (edu) res.push({ text: plain(edu.title) + (edu.degree ? ", " + plain(edu.degree) : "") });
        if (mail) res.push({ text: mail });
        return res;
      }

      function lsLines(arg) {
        var res = [], rows;
        if (!arg) {
          OS.folders().forEach(function (f) { res.push({ text: plain(f.name) + "/", tone: "label" }); });
          res.push({ text: "demos/", tone: "label" });
          res.push({ text: "photos/", tone: "label" });
          return res;
        }
        var a = slugify(arg);
        if (a === "demos") {
          var demos = OS.demoList(), w = widest(demos.map(function (d) { return d.name; })) + 2;
          demos.forEach(function (d) { res.push({ text: pad(d.name, w) + pad(d.kind, 8) + (d.summary || "") }); });
          return res;
        }
        if (a === "photos") {
          var albums = (data.photos && data.photos.albums) || [], wa = widest(albums.map(function (x) { return x.id; })) + 2;
          albums.forEach(function (x) {
            var n = (x.items || []).length;
            res.push({ text: pad(x.id, wa) + plain(x.name || x.id) + "  (" + n + " photo" + (n === 1 ? "" : "s") + ")" });
          });
          return res;
        }
        var folder = findFolder(arg);
        if (!folder) return [{ text: "ls: " + arg + ": no such folder  (try: ls)", tone: "err" }];
        rows = folder.items || [];
        var wi = widest(rows.map(function (r) { return r.slug; })) + 2;
        rows.forEach(function (r) { res.push({ text: pad(r.slug, wi) + plain(r.item.title) }); });
        if (!rows.length) res.push({ text: "(empty)", tone: "dim" });
        return res;
      }

      /* ---------- scripts ---------- */
      function measureCols() {
        var probe = el("span", "os-term-line", "0000000000");
        probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
        out.appendChild(probe);
        var cw = probe.getBoundingClientRect().width / 10;
        out.removeChild(probe);
        var cs = getComputedStyle(root), avail = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return cw > 0 && avail > 0 ? Math.max(20, Math.floor(avail / cw)) : 72;
      }

      function setPrompt(text) { promptEl.textContent = text; }

      function finishRun(run) {
        if (run.ended) return;
        run.ended = true;
        run.timers.forEach(clearTimeout);
        run.timers.length = 0;
        run.ask = null;
        if (cur === run) cur = null;
        setPrompt(PROMPT);
        if (!form.hidden && !dead && ctx.win.el.contains(document.activeElement)) input.focus({ preventScroll: true });
      }

      // Ctrl+C, a new run or closing the window: let the script clean up, then end the run.
      function stopScript(showBreak) {
        var run = cur;
        if (!run || run.ended) return;
        if (run.stop) { try { run.stop(); } catch (err) { console.error("[os] script stop", err); } }
        if (showBreak) print("^C");
        finishRun(run);
      }

      function makeIo(run) {
        function sched(fn, ms) {
          if (run.ended) return;
          var t = setTimeout(function () { if (!run.ended && !dead) fn(); }, ms);
          run.timers.push(t);
        }
        return {
          cols: measureCols(),
          reduced: noMotion,
          host: "desktop",
          print: function (text, tone) { if (!run.ended) print(text, tone); },
          lines: function (list, done) {
            if (run.ended) return;
            feed(list, function () { if (!run.ended && done) done(); }, sched);
          },
          after: function (ms, fn) { sched(fn, ms); },
          ask: function (question, cb) {
            if (run.ended) return;
            run.ask = cb;
            setPrompt(String(question) + " ");
            scroll();
          },
          end: function () { finishRun(run); }
        };
      }

      // Run a script demo. `viaRoute` is true when the URL already says so (no history entry to add).
      function runScript(name, args, viaRoute) {
        stopScript(false);
        var run = { ended: false, timers: [], stop: null, ask: null };
        cur = run;
        if (!viaRoute) ctx.setRoute("run/" + name);
        OS.loadDemo(name, function (def) {
          if (run.ended || dead) return;
          if (!def || typeof def.run !== "function") {
            print("run: " + name + ": could not start", "err");
            finishRun(run);
            return;
          }
          try {
            var stop = def.run(makeIo(run), args || []);
            if (typeof stop === "function") run.stop = stop;
          } catch (err) {
            console.error("[os] script", err);
            print("run: " + name + ": stopped with an error", "err");
            finishRun(run);
          }
        });
      }

      function cmdRun(rest) {
        if (!rest.length) {
          var scripts = OS.demoList().filter(function (d) { return d.kind === "script"; });
          var w = widest(scripts.map(function (d) { return d.name; })) + 2, res = [];
          scripts.forEach(function (d) { res.push({ text: pad(d.name, w) + (d.summary || "") }); });
          res.push({ text: "App demos open with `open <name>`.", tone: "dim" });
          emit(res);
          return;
        }
        var info = demoInfo(rest[0]);
        if (!info) { print("run: " + rest[0] + ": no such demo  (try: run)", "err"); return; }
        if (info.kind !== "script") {
          print("opening " + info.title + " demo...");
          ctx.openTarget({ kind: "demo", name: info.name });
          return;
        }
        runScript(info.name, rest.slice(1), false);
      }

      /* ---------- the shell ---------- */
      var history = [], histPos = 0;

      function shell(raw) {
        var line = raw.trim();
        printCmd(raw);
        if (!line) return;
        var parts = line.split(/\s+/), cmd = parts[0].toLowerCase(), rest = parts.slice(1), arg = rest.join(" ");
        switch (cmd) {
          case "help":
            emit([
              { text: "help             show this list" },
              { text: "ls [folder]      list folders, or what is inside one" },
              { text: "open <name>      open a project, document, demo, app or album" },
              { text: "cat resume       print the résumé here" },
              { text: "whoami           who is at this keyboard" },
              { text: "run [name]       list script demos, or run one" },
              { text: "skills           tech stack and tools" },
              { text: "projects         folders and project names" },
              { text: "contact          open the Contact app" },
              { text: "clear            clear the screen" },
              { text: "Tab completes names. Ctrl+C stops a running script.", tone: "dim" }
            ]);
            break;
          case "skills": emit(skillLines()); break;
          case "projects": {
            var res = [];
            projectFolders().forEach(function (f) {
              res.push({ text: plain(f.name) + "/", tone: "label" });
              (f.items || []).forEach(function (r) { res.push({ text: "  " + plain(r.item.title) + "  (" + r.slug + ")" }); });
            });
            emit(res);
            break;
          }
          case "ls": emit(lsLines(arg)); break;
          case "open": {
            if (!arg) { print("usage: open <name>  (try: ls)"); break; }
            var hit = resolve(arg);
            if (!hit) print("no match for " + arg + "  (try: ls)", "err");
            else { print("opening " + hit.title + "..."); ctx.openTarget(hit.target); }
            break;
          }
          case "cat": {
            var f = arg.toLowerCase();
            if (!arg) print("usage: cat resume");
            else if (f === "resume" || f === "resume.pdf") emit(resumeLines());
            else print("cat: " + arg + ": not a text file  (try: open " + arg + ")", "err");
            break;
          }
          case "whoami": emit(whoamiLines()); break;
          case "run": cmdRun(rest); break;
          case "contact": print("opening Contact..."); ctx.open("contact"); break;
          case "clear": out.textContent = ""; break;
          default: print("command not found: " + parts[0], "err");
        }
        scroll();
      }

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = input.value;
        input.value = "";
        if (cur && !cur.ended) {
          if (cur.ask) {
            var cb = cur.ask;
            printCmd(v, promptEl.textContent);
            cur.ask = null;
            setPrompt(PROMPT);
            try { cb(v.trim()); } catch (err) { console.error("[os] script answer", err); print("(script error)", "err"); }
          } else {
            print("(running: Ctrl+C stops it)", "dim");
          }
          return;
        }
        if (v.trim()) history.push(v);
        histPos = history.length;
        shell(v);
      });

      function complete() {
        var v = input.value, m = /^(\s*)(\S*)$/.exec(v), parts, pool, word, head;
        if (m) { head = m[1]; word = m[2].toLowerCase(); pool = COMMANDS; }
        else {
          parts = v.split(/\s+/);
          if (parts.length !== 2) return false;
          var c = parts[0].toLowerCase();
          if (c === "open") pool = slugList();
          else if (c === "ls") pool = slugList().concat(["demos", "photos"]);
          else if (c === "run") pool = OS.demoList().map(function (d) { return d.name; });
          else if (c === "cat") pool = ["resume"];
          else return false;
          head = parts[0] + " ";
          word = parts[1].toLowerCase();
        }
        if (!word) return false;
        var matches = pool.filter(function (s) { return s.indexOf(word) === 0; });
        if (!matches.length) return false;
        input.value = head + (matches.length === 1 ? matches[0] + (head.trim() ? "" : " ") : commonPrefix(matches));
        return true;
      }

      input.addEventListener("keydown", function (e) {
        if (e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "c" || e.key === "C")) {
          if (cur && !cur.ended) { e.preventDefault(); stopScript(true); }
          else if (!(input.selectionEnd > input.selectionStart)) {
            e.preventDefault();
            printCmd(input.value + "^C");
            input.value = "";
          }
          return;
        }
        if (e.key === "Tab" && !e.shiftKey && !(cur && !cur.ended) && complete()) { e.preventDefault(); return; }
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

      function routeScript(path) {
        var m = /^run\/(.+)$/.exec(path || "");
        return m ? slugify(m[1]) : null;
      }

      ctx.onRoute(function (path) {
        var name = routeScript(path);
        if (!name) return;                          // "" does nothing
        if (form.hidden) { timers.forEach(clearTimeout); timers.length = 0; ready(); }   // cut the intro short
        print("run " + name, "dim");
        runScript(name, [], true);
      });

      /* start: a script route runs at once; otherwise the intro types "skills" */
      var startName = routeScript(opts && opts.path);
      if (startName) {
        print("run " + startName + '  (replay; type "help" for commands)', "dim");
        ready();
        runScript(startName, [], true);
      } else {
        var intro = el("div", "os-term-line");
        intro.appendChild(el("span", "os-term-prompt", PROMPT));
        var typed = document.createTextNode("");
        intro.appendChild(typed);
        out.appendChild(intro);
        var all = skillLines();
        all.push({ text: "" });
        all.push({ text: 'Type "help" for commands.', tone: "dim" });
        if (noMotion) {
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
      }

      return function () {
        dead = true;
        stopScript(false);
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
    mount: function (body, ctx, opts) {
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
        b.addEventListener("click", function () {
          if (i !== albumIdx && albums[i].id) ctx.setRoute(albums[i].id);   // push; the first open never does
          openAlbum(i);
        });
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

      function albumIndex(id) {
        for (var i = 0; i < albums.length; i++) if (albums[i].id === id) return i;
        return 0;                                  // unknown or empty path: the first album
      }
      ctx.onRoute(function (id) {
        var i = albumIndex(id);
        if (albums.length && (i !== albumIdx || index >= 0)) openAlbum(i);
      });

      if (albums.length) openAlbum(albumIndex(opts && opts.path));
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
