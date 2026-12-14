/* os-brain.js: the Second brain in Finder (RohanOS).
   A curated, privacy-reviewed copy of Rohan's AI second brain ("Jarvis"): the tree comes from
   _data/brain_tree.yml through /assets/os/brain/tree.json (loaded once, on first open), and the
   text of shown and sample files from assets/os/brain/. Nothing here runs, saves or syncs.

   Engine hook: OS.registerLocation("brain", def) gives a Finder location with nested folders
   (sidebar, desktop icon, routes #brain/<path segments>). Files open in the "brainview" app
   window; the résumé opens in Preview. The phone view calls def.phone(api) for its drill-down.

   Modes: show (real text, scrubbed), mock (invented entries, yellow banner), redact (name, size,
   date and black bars drawn from a hash of the path; no text exists), locked (folder name and
   count only). Data goes into the DOM with textContent; innerHTML only for constant SVG below. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS || !OS.registerLocation || !OS.util) return;
  var U = OS.util, h = U.h, clear = U.clear;

  var ID = "brain", VIEWER = "brainview", VER = "20261214a";
  var TREE_URL = "/assets/os/brain/tree.json?v=" + VER;
  var NAME = "Second brain";
  var B = { state: "idle", root: null, note: "", byPath: {}, waiters: [], texts: {} };

  /* ───────────── constant icons (trusted SVG, not data) ───────────── */

  var LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="3" y="7" width="10" height="7.5" rx="1.6" fill="currentColor"/>' +
    '<path d="M5.2 7V5.2a2.8 2.8 0 015.6 0V7" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  var LOCK_BIG = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><rect x="9" y="21" width="30" height="22" rx="4.5" fill="currentColor"/>' +
    '<path d="M15.5 21v-5.5a8.5 8.5 0 0117 0V21" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="24" cy="31" r="3" fill="var(--osb-lock-hole, #fff)"/></svg>';

  /* ───────────── words ───────────── */

  var KINDS = {
    md: ["MD", "Markdown document"], py: ["PY", "Python script"], json: ["JSON", "JSON file"],
    html: ["HTML", "HTML page"], pdf: ["PDF", "PDF document"], docx: ["DOC", "Word document"],
    xlsx: ["XLS", "Excel workbook"], svg: ["SVG", "SVG image"], png: ["PNG", "PNG image"],
    mp3: ["MP3", "Audio file"], gs: ["GS", "Apps Script file"], sh: ["SH", "Shell script"]
  };
  var MODES = {
    show: "Shown as written, with personal details taken out.",
    mock: "A sample: the same shape as the real file, with invented entries.",
    redact: "Redacted: only the name, size and date are public. The bars stand in for its lines.",
    locked: "Locked: this folder stays private in the public copy."
  };
  var CHIPS = { show: "Shown", mock: "Sample", redact: "Redacted", locked: "Locked" };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function isFolder(n) { return n && n.kind === "folder"; }
  function isLocked(n) { return n && (n.mode === "locked" || n.summary) && isFolder(n); }
  function kindLabel(n) { return isFolder(n) ? "Folder" : (KINDS[n.kind] || [String(n.kind || "").toUpperCase(), "File"])[1]; }
  function kindTag(n) { return (KINDS[n.kind] || [String(n.kind || "file").slice(0, 4).toUpperCase()])[0]; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  function niceDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ""));
    return m ? MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[1] : "";
  }

  function itemCount(n) {
    if (n.children) return n.children.length;
    return typeof n.count === "number" ? n.count : null;
  }

  function modeWords(n) {
    var mode = isFolder(n) ? (isLocked(n) ? "locked" : "") : n.mode;
    var out = MODES[mode] || "";
    if (n.excerpt) out += " Trimmed to an excerpt.";
    if (n.gen) out += " Name changed for privacy.";
    return out.trim();
  }

  function metaFor(n) {
    if (isFolder(n)) {
      var c = itemCount(n);
      if (isLocked(n)) return c != null ? "Locked · " + plural(c, "item") : "Locked";
      return c != null ? plural(c, "item") : "Folder";
    }
    return n.size || kindLabel(n);
  }

  /* ───────────── the tree ───────────── */

  function load(cb) {
    if (typeof cb === "function") {
      if (B.state === "ready" || B.state === "failed") { cb(B.state === "ready"); return; }
      B.waiters.push(cb);
    }
    if (B.state !== "idle") return;
    B.state = "loading";
    fetch(TREE_URL, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("tree " + r.status); return r.json(); })
      .then(function (data) { indexTree(data); B.state = "ready"; })
      .catch(function (err) { console.warn("[os-brain] the tree did not load:", err); B.state = "failed"; })
      .then(function () {
        var w = B.waiters; B.waiters = [];
        w.forEach(function (fn) { try { fn(B.state === "ready"); } catch (e) { console.error("[os-brain]", e); } });
      });
  }

  function indexTree(data) {
    B.note = data && data.note ? String(data.note) : "";
    B.root = data && data.root ? data.root : { name: NAME, kind: "folder", children: [] };
    B.root.name = NAME;
    (function walk(node, path, parent) {
      node._path = path;
      node._parent = parent;
      B.byPath[path] = node;
      (node.children || []).forEach(function (c) { walk(c, path ? path + "/" + c.name : String(c.name), node); });
    })(B.root, "", null);
  }

  function nodeAt(path) { return B.byPath[path || ""] || null; }
  function lastName(path) { return path ? path.slice(path.lastIndexOf("/") + 1) : NAME; }
  function parentPath(path) { var i = String(path || "").lastIndexOf("/"); return i < 0 ? "" : path.slice(0, i); }
  function finderLoc(path) { return path ? ID + "/" + path : ID; }

  // The résumé node points at the public PDF: open it in Preview instead of the text viewer.
  function docSlugFor(n) {
    if (!n || n.mode !== "show" || n.kind !== "pdf" || !n.src) return null;
    var want = safeDecode(n.src), docs = OS.docs() || [];
    for (var i = 0; i < docs.length; i++) {
      var it = docs[i].item || {};
      if (it.src && safeDecode(it.src) === want) return docs[i].slug;
    }
    return null;
  }
  function safeDecode(s) { s = String(s).split(/[?#]/)[0]; try { return decodeURI(s); } catch (e) { return s; } }

  /* ───────────── icons ───────────── */

  // A small file or folder icon. size: "grid" (Finder icon view), "list", "row" (phone), "head".
  function nodeIcon(n, size) {
    var box = h("span", "os-item-icon osb-icon osb-icon--" + size);
    if (isFolder(n)) {
      box.appendChild(h("span", "os-icon-folder osb-folder"));
      if (isLocked(n)) {
        var lock = h("span", "osb-lock", null, { "aria-hidden": "true" });
        lock.innerHTML = LOCK;                       // constant markup from this file
        box.appendChild(lock);
      }
      return box;
    }
    var page = h("span", "osb-page", null, { "data-kind": n.kind || "file", "data-mode": n.mode || "" });
    page.appendChild(h("span", "osb-page-lines", null, { "aria-hidden": "true" }));
    page.appendChild(h("span", "osb-page-tag", kindTag(n), { "aria-hidden": "true" }));   // the name already says the kind
    box.appendChild(page);
    return box;
  }

  /* ───────────── Finder view ───────────── */

  function openNode(n, push) {
    var slug = docSlugFor(n);
    if (slug) { OS.openTarget({ kind: "doc", slug: slug }, { push: push !== false }); return; }
    if (isFolder(n)) OS.open("finder", { folder: finderLoc(n._path), push: push !== false });
    else OS.openTarget({ kind: "loc", id: ID, path: n._path }, { push: push !== false });
  }

  function finderRow(n) {
    var detail = isFolder(n) ? (n.note || modeWords(n) || metaFor(n)) :
      [kindLabel(n), n.size, n.date ? "modified " + niceDate(n.date) : ""].filter(Boolean).join(" · ") + ". " +
      (n.note ? n.note + ". " : "") + modeWords(n);
    return {
      key: "brain:" + n._path,
      kind: isFolder(n) ? "folder" : "file",
      name: n.name,
      meta: metaFor(n),
      detail: detail,
      icon: function () { return nodeIcon(n, "grid"); },
      open: function () { openNode(n, true); }
    };
  }

  function legend() {
    var ul = h("ul", "osb-legend", null, { "aria-label": "What the labels mean" });
    [["show", "real text, scrubbed"], ["mock", "invented entries"], ["redact", "name and size only"], ["locked", "private folder"]]
      .forEach(function (m) {
        var li = h("li");
        li.appendChild(h("span", "osb-chip", CHIPS[m[0]], { "data-mode": m[0] }));
        li.appendChild(document.createTextNode(" " + m[1]));
        ul.appendChild(li);
      });
    return ul;
  }

  // The strip at the top of the root: one line saying it is a copy (the tree's note folds out
  // under "About"), then the legend. Kept short so the root's icons fit the default Finder.
  function strip(open) {
    var box = h("div", "osb-strip");
    var line = [h("strong", null, "A read-only copy:"), document.createTextNode(" nothing here runs, syncs or saves.")];
    if (B.note) {
      var more = h("details", "osb-strip-more");
      if (open) more.open = true;
      var sum = h("summary", "osb-strip-title");
      line.forEach(function (n) { sum.appendChild(n); });
      sum.appendChild(h("span", "osb-strip-toggle", "About"));
      more.appendChild(sum);
      more.appendChild(h("p", "osb-strip-text", B.note));
      box.appendChild(more);
    } else {
      var p = h("p", "osb-strip-title");
      line.forEach(function (n) { p.appendChild(n); });
      box.appendChild(p);
    }
    box.appendChild(legend());
    return box;
  }

  function lockedState(n) {
    var box = h("div", "osb-locked", null, { role: "note" });
    var icon = h("span", "osb-locked-icon", null, { "aria-hidden": "true" });
    icon.innerHTML = LOCK_BIG;                          // constant markup from this file
    box.appendChild(icon);
    box.appendChild(h("p", "osb-locked-title", "Private: this folder is locked in the public copy"));
    var c = itemCount(n);
    var sub = [c != null ? plural(c, "item") + " inside, not shown" : "", n.gen ? "Name changed for privacy" : "", n.note || ""].filter(Boolean).join(". ");
    if (sub) box.appendChild(h("p", "osb-locked-text", sub + "."));
    return box;
  }

  function missingState(text) {
    var box = h("div", "osb-locked osb-missing", null, { role: "note" });
    box.appendChild(h("p", "osb-locked-title", text));
    return box;
  }

  function view(path) {
    if (B.state === "idle" || B.state === "loading") return null;
    if (B.state === "failed") return { rows: [], empty: missingState("The Second brain could not be loaded. Try again later.") };
    var n = nodeAt(path);
    if (!n) return { rows: [], empty: missingState("This item is not in the public copy.") };
    if (!isFolder(n)) return { rows: [], empty: missingState("This is a file: open it from its folder.") };
    if (isLocked(n)) return { rows: [], empty: lockedState(n), status: "Locked" };
    var header = null;
    if (!path) header = strip();
    else if (n.note) header = h("p", "os-finder-note", n.note);
    var kids = n.children || [];
    return { rows: kids.map(finderRow), header: header, empty: missingState("This folder is empty."),
      status: plural(kids.length, "item") + (n === B.root ? " · curated copy" : "") };
  }

  /* ───────────── markdown (a small, safe subset) ───────────── */

  var MARK = /\[(removed|private|redacted)\]/i;
  var INLINE = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|\*\*([^*]+?)\*\*|__([^_]+?)__|\*([^*\s][^*]*?)\*|\[(removed|private|redacted)\]|\[([^\]]+)\]\(([^)\s]+)\)/gi;

  function pill(word) { return h("span", "osb-pill", word.toLowerCase(), { title: "Taken out of the public copy" }); }

  // Inline text -> nodes: code, bold, italics, [removed]/[private] pills, links as plain text.
  function inline(text, into) {
    var s = String(text), last = 0, m, re = new RegExp(INLINE.source, "gi");   // own state: inline() recurses
    while ((m = re.exec(s))) {
      if (m.index > last) into.appendChild(document.createTextNode(s.slice(last, m.index)));
      if (m[1]) into.appendChild(h("code", "osb-code", m[2].replace(/^ (.*) $/, "$1")));
      else if (m[3] != null || m[4] != null) inline(m[3] != null ? m[3] : m[4], into.appendChild(h("strong")));
      else if (m[5] != null) inline(m[5], into.appendChild(h("em")));
      else if (m[6]) into.appendChild(pill(m[6]));
      else if (m[7]) inline(m[7], into.appendChild(h("span", "osb-link", null, { title: m[8] })));
      last = re.lastIndex;
    }
    if (last < s.length) into.appendChild(document.createTextNode(s.slice(last)));
    return into;
  }

  // Plain text with the markers as pills (code views).
  function markedText(text, into) {
    var parts = String(text).split(/(\[(?:removed|private|redacted)\])/i);
    parts.forEach(function (p) {
      if (!p) return;
      if (MARK.test(p) && /^\[[a-z]+\]$/i.test(p)) into.appendChild(pill(p.slice(1, -1)));
      else into.appendChild(document.createTextNode(p));
    });
    return into;
  }

  var RX = {
    fence: /^\s*(```|~~~)/,
    head: /^(#{1,6})\s+(.*?)\s*#*\s*$/,
    hr: /^\s*([-*_])(\s*\1){2,}\s*$/,
    item: /^(\s*)([-*+]|\d+[.)])\s+(.*)$/,
    quote: /^\s*>\s?/,
    tableSep: /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
  };

  function isBlockStart(line, next) {
    return RX.fence.test(line) || RX.head.test(line) || RX.hr.test(line) || RX.item.test(line) || RX.quote.test(line) ||
      (line.indexOf("|") >= 0 && next != null && RX.tableSep.test(next));
  }

  function cells(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
  }

  function markdown(text) {
    var out = document.createDocumentFragment();
    var lines = String(text).replace(/\r\n?/g, "\n").split("\n"), i = 0;
    if (lines[0] === "---") {                         // front matter: shown as a small code block
      for (var j = 1; j < Math.min(lines.length, 80); j++) {
        if (lines[j] === "---") {
          var fm = h("pre", "osb-front");
          markedText(lines.slice(1, j).join("\n"), fm);
          out.appendChild(fm);
          i = j + 1;
          break;
        }
      }
    }
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      var m;
      if (RX.fence.test(line)) {
        var fence = line.trim().slice(0, 3), code = [];
        i++;
        while (i < lines.length && lines[i].trim().indexOf(fence) !== 0) code.push(lines[i++]);
        i++;
        var pre = h("pre", "osb-pre");
        markedText(code.join("\n"), pre.appendChild(h("code")));
        out.appendChild(pre);
      } else if ((m = RX.head.exec(line))) {
        var lvl = m[1].length;
        out.appendChild(inline(m[2], h("h" + Math.min(6, lvl + 2), "osb-h osb-h" + lvl)));
        i++;
      } else if (RX.hr.test(line)) {
        out.appendChild(h("hr", "osb-hr"));
        i++;
      } else if (line.indexOf("|") >= 0 && i + 1 < lines.length && RX.tableSep.test(lines[i + 1])) {
        var wrap = h("div", "osb-table-wrap"), table = h("table", "osb-table");
        var tr = h("tr");
        cells(line).forEach(function (c) { tr.appendChild(inline(c, h("th"))); });
        table.appendChild(h("thead")).appendChild(tr);
        var tb = table.appendChild(h("tbody"));
        i += 2;
        while (i < lines.length && lines[i].indexOf("|") >= 0 && lines[i].trim()) {
          var row = h("tr");
          cells(lines[i]).forEach(function (c) { row.appendChild(inline(c, h("td"))); });
          tb.appendChild(row);
          i++;
        }
        wrap.appendChild(table);
        out.appendChild(wrap);
      } else if (RX.quote.test(line)) {
        var q = [];
        while (i < lines.length && RX.quote.test(lines[i])) q.push(lines[i++].replace(RX.quote, ""));
        var bq = h("blockquote", "osb-quote");
        bq.appendChild(markdown(q.join("\n")));
        out.appendChild(bq);
      } else if (RX.item.test(line)) {
        i = list(lines, i, out);
      } else {
        var para = [line.trim()];
        i++;
        while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) para.push(lines[i++].trim());
        out.appendChild(inline(para.join(" "), h("p", "osb-p")));
      }
    }
    return out;
  }

  // A list block, nested by indentation. Returns the index after it.
  function list(lines, i, out) {
    var stack = [], lastLi = null;
    function indentOf(s) { return s.replace(/\t/g, "    ").match(/^ */)[0].length; }
    while (i < lines.length) {
      var line = lines[i], m = RX.item.exec(line);
      if (!line.trim()) {                              // a blank line ends the list unless an item follows
        var k = i + 1;
        while (k < lines.length && !lines[k].trim()) k++;
        if (k < lines.length && RX.item.test(lines[k]) && (indentOf(lines[k]) > 0 || stack.length)) { i = k; continue; }
        break;
      }
      if (m) {
        var ind = indentOf(m[1]), ordered = /\d/.test(m[2]);
        while (stack.length && stack[stack.length - 1].indent > ind) stack.pop();
        var top = stack[stack.length - 1];
        if (!top || ind > top.indent) {
          var el = h(ordered ? "ol" : "ul", "osb-list");
          if (ordered && parseInt(m[2], 10) > 1) el.setAttribute("start", parseInt(m[2], 10));
          (top && lastLi ? lastLi : out).appendChild(el);
          stack.push({ indent: ind, el: el });
          top = stack[stack.length - 1];
        }
        lastLi = h("li");
        var body = m[3], task = /^\[( |x|X)\]\s+/.exec(body);
        if (task) {
          lastLi.classList.add("osb-task");
          var done = task[1] !== " ";
          lastLi.appendChild(h("span", "osb-check" + (done ? " is-done" : ""), null, { "aria-hidden": "true" }));
          lastLi.appendChild(h("span", "osb-sr", done ? "Done: " : "Not done: "));
          body = body.slice(task[0].length);
        }
        inline(body, lastLi);
        top.el.appendChild(lastLi);
        i++;
      } else if (lastLi && (indentOf(line) > 0 || !isBlockStart(line, lines[i + 1]))) {
        if (RX.fence.test(line) || RX.head.test(line)) break;
        lastLi.appendChild(document.createTextNode(" "));
        inline(line.trim(), lastLi);
        i++;
      } else break;
    }
    return i;
  }

  /* ───────────── redaction bars ───────────── */

  function hash(s) {
    var x = 2166136261;
    for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function bytes(size) {
    var m = /([\d.]+)\s*(B|KB|MB|GB)?/i.exec(String(size || ""));
    if (!m) return 2000;
    var mult = { B: 1, KB: 1024, MB: 1048576, GB: 1073741824 }[(m[2] || "B").toUpperCase()] || 1;
    return parseFloat(m[1]) * mult;
  }

  // Black bars, the same for the same path every time; about one bar per 80 bytes, 4 to 40.
  function bars(n) {
    var box = h("div", "osb-bars", null, { role: "img", "aria-label": "Redacted text: " + (n.size || "size unknown") });
    var r = rng(hash(n._path)), count = Math.max(4, Math.min(40, Math.round(bytes(n.size) / 80)));
    box.appendChild(h("span", "osb-bar osb-bar--title", null, { style: "width:" + Math.round(32 + r() * 30) + "%" }));
    for (var k = 1; k < count; k++) {
      if (r() < 0.16) box.appendChild(h("span", "osb-bar-gap"));
      var end = r() < 0.22;
      box.appendChild(h("span", "osb-bar", null, { style: "width:" + Math.round(end ? 18 + r() * 40 : 62 + r() * 36) + "%" }));
    }
    return box;
  }

  /* ───────────── one file: shared by the desktop viewer and the phone sheet ───────────── */

  function textOf(n, cb) {
    if (B.texts[n.src] != null) { cb(B.texts[n.src]); return; }
    fetch(n.src + (n.src.indexOf("?") < 0 ? "?v=" : "&v=") + VER, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("text " + r.status); return r.text(); })
      .then(function (t) { B.texts[n.src] = t; cb(t); })
      .catch(function (err) { console.warn("[os-brain] file did not load:", n.src, err); cb(null); });
  }

  function isCode(n) { return /^(py|json|sh|gs)$/.test(n.kind) || !/\.md(\.txt)?$/i.test(String(n.src || "")); }

  // Get Info: kind, size, modified, what you see.
  function info(n) {
    var dl = h("dl", "osb-info");
    [["Kind", kindLabel(n)], ["Size", n.size || "Unknown"], ["Modified", niceDate(n.date) || "Unknown"],
     ["Shown as", CHIPS[n.mode] || "File"]].forEach(function (p) {
      var d = h("div", "osb-info-cell");
      d.appendChild(h("dt", null, p[0]));
      d.appendChild(h("dd", null, p[1]));
      dl.appendChild(d);
    });
    var foot = h("footer", "osb-foot", null, { "aria-label": "Get Info" });
    foot.appendChild(dl);
    var words = modeWords(n);
    if (n.note && !(n.mode === "mock" && /^sample/i.test(n.note))) words = n.note.replace(/\.$/, "") + ". " + words;
    if (words) foot.appendChild(h("p", "osb-foot-text", words));
    return foot;
  }

  // The file's whole view. host "desktop" or "phone"; crumbs(path) builds the path line (desktop).
  function renderFile(into, n, host, crumbs) {
    clear(into);
    var root = h("div", "osb-file osb-file--" + host, null, { "data-mode": n.mode || "" });
    var head = h("header", "osb-file-head");
    head.appendChild(nodeIcon(n, "head"));
    var ht = h("div", "osb-file-titles");
    ht.appendChild(h("p", "osb-file-name", n.name));
    var sub = h("p", "osb-file-sub");
    sub.appendChild(h("span", "osb-chip", CHIPS[n.mode] || "File", { "data-mode": n.mode || "" }));
    if (n.excerpt) sub.appendChild(h("span", "osb-chip", "Excerpt", { "data-mode": "excerpt" }));
    sub.appendChild(document.createTextNode(" " + [kindLabel(n), n.size].filter(Boolean).join(" · ")));
    ht.appendChild(sub);
    if (crumbs) ht.appendChild(crumbs(parentPath(n._path)));
    head.appendChild(ht);
    root.appendChild(head);

    if (n.mode === "mock") {
      var ban = h("div", "osb-banner", null, { role: "note" });
      ban.appendChild(h("strong", null, "Sample: invented entries"));
      ban.appendChild(document.createTextNode(" The real file has this shape; every entry here is made up."));
      root.appendChild(ban);
    }

    var scroll = h("div", "osb-file-scroll", null, { tabindex: "0", "aria-label": n.name + ", contents" });
    var page = h("div", "osb-sheet");
    scroll.appendChild(page);
    root.appendChild(scroll);
    root.appendChild(info(n));
    into.appendChild(root);

    var slug = docSlugFor(n);
    if (slug) {
      page.appendChild(h("p", "osb-p", "This is the public résumé. It opens in Preview."));
      var b = h("button", "osb-btn", "Open in Preview", { type: "button" });
      b.addEventListener("click", function () { OS.openTarget({ kind: "doc", slug: slug }); });
      page.appendChild(b);
      return root;
    }
    if (n.mode === "redact" || !n.src || (n.mode !== "show" && n.mode !== "mock")) {
      page.classList.add("osb-sheet--redact");
      page.appendChild(bars(n));
      return root;
    }
    page.appendChild(h("p", "osb-loading", "Opening…", { role: "status" }));
    textOf(n, function (text) {
      if (!root.isConnected && host === "desktop") return;
      clear(page);
      if (text == null) { page.appendChild(h("p", "osb-p", "This file could not be loaded.")); return; }
      if (n.mode === "mock") text = text.replace(/^\s*Sample: invented entries\s*\n/i, "");
      if (isCode(n)) {
        var pre = h("pre", "osb-pre osb-pre--file");
        markedText(text, pre.appendChild(h("code")));
        page.appendChild(pre);
      } else page.appendChild(markdown(text));
    });
    return root;
  }

  /* ───────────── the viewer window (desktop) ───────────── */

  function crumbsFor(path) {
    var nav = h("nav", "osb-crumbs", null, { "aria-label": "Folder" });
    var segs = path ? path.split("/") : [];
    [""].concat(segs.map(function (s, i) { return segs.slice(0, i + 1).join("/"); })).forEach(function (p, i, all) {
      var b = h("button", "osb-crumb", lastName(p), { type: "button", title: "Show in Finder" });
      b.addEventListener("click", function () { OS.open("finder", { folder: finderLoc(p), push: true }); });
      nav.appendChild(b);
      if (i < all.length - 1) nav.appendChild(h("span", "osb-crumb-sep", "›", { "aria-hidden": "true" }));
    });
    return nav;
  }

  OS.register(VIEWER, {
    title: NAME,
    location: ID,                 // routes are #brain/<path>; closing puts the URL on its folder
    dock: false,
    search: false,
    width: 780,
    height: 640,
    flush: true,
    mount: function (body, ctx, opts) {
      var alive = true;
      body.classList.add("osb-host");
      function show(path) {
        if (!alive) return;
        var using = usingDesktop();               // before the old file's view (maybe holding focus) goes
        load(function (ok) {
          if (!alive) return;
          var n = ok ? nodeAt(path) : null;
          if (!n || isFolder(n)) {
            clear(body);
            ctx.win.setTitle(NAME);
            body.appendChild(missingState(ok ? "This file is not in the public copy." : "The Second brain could not be loaded."));
            return;
          }
          ctx.win.setTitle(n.name);
          renderFile(body, n, "desktop", crumbsFor);
          focusText(using);
        });
      }
      // Whenever a file opens (Spotlight, a route, Back or Forward), start on its text, not on a
      // folder crumb or the Finder behind. Only while the visitor is using the desktop: a page that
      // boots on a file link keeps focus where it is. Waits a tick for the engine's own focus.
      function usingDesktop() {
        var a = document.activeElement, screen = document.querySelector("[data-os-screen]");
        return !!(screen && a && screen.contains(a));
      }
      function focusText(using) {
        setTimeout(function () {
          var sc = body.querySelector(".osb-file-scroll"), a = document.activeElement;
          var onCrumb = a && a.classList && a.classList.contains("osb-crumb") && body.contains(a);   // the engine's pick
          if (alive && sc && ctx.win.isFront() && (using || onCrumb)) sc.focus({ preventScroll: true });
        }, 0);
      }
      ctx.onRoute(show);
      show(opts.path || "");
      return function () { alive = false; };
    }
  });

  /* ───────────── Spotlight ───────────── */

  // Shown and sample files by name, once the tree is loaded (never loads it by itself).
  function index() {
    if (B.state !== "ready") return [];
    var out = [], seen = {};
    Object.keys(B.byPath).forEach(function (p) { var n = B.byPath[p]; if (!isFolder(n)) seen[n.name] = (seen[n.name] || 0) + 1; });
    Object.keys(B.byPath).forEach(function (p) {
      var n = B.byPath[p];
      if (!p || isFolder(n) || (n.mode !== "show" && n.mode !== "mock") || docSlugFor(n)) return;
      var where = parentPath(p);
      out.push({
        // Many files share a name (SKILL.md, README.md): prefix the folder so results read clearly.
        id: "brain:" + p, kind: "file", title: seen[n.name] > 1 && where ? lastName(where) + "/" + n.name : n.name,
        subtitle: NAME + (where ? " · " + where.split("/").join(" › ") : "") + (n.mode === "mock" ? " · sample" : ""),
        keywords: [p.replace(/[\/_.-]+/g, " "), n.note || "", n.mode === "mock" ? "sample" : "", "second brain jarvis"].join(" "),
        target: { kind: "loc", id: ID, path: p }
      });
    });
    return out;
  }

  /* ───────────── phone drill-down ───────────── */

  // api: {body, path, setTitle(text), open(target, opener), rows(items, label), note(text)}
  function phone(api) {
    var path = api.path || "";
    api.setTitle(lastName(path));
    if (B.state !== "ready") {
      api.body.appendChild(api.note(B.state === "failed" ? "The Second brain could not be loaded." : "Loading…"));
      if (B.state !== "failed") load(function () { clear(api.body); phone(api); });
      return;
    }
    var n = nodeAt(path), box = h("div", "osb-phone");
    api.body.appendChild(box);
    if (!n) { box.appendChild(missingState("This item is not in the public copy.")); return; }
    if (!isFolder(n)) { renderFile(box, n, "phone", null); return; }
    if (isLocked(n)) { box.appendChild(lockedState(n)); return; }
    if (!path) box.appendChild(strip(true));
    else if (n.note) box.appendChild(api.note(n.note));
    box.appendChild(api.rows((n.children || []).map(function (c) {
      var icon = nodeIcon(c, "row");
      icon.classList.add("osp-row-icon");
      return {
        icon: icon, title: c.name, meta: metaFor(c),
        onClick: function (row) {
          var slug = docSlugFor(c);
          api.open(slug ? { kind: "doc", slug: slug } : { kind: "loc", id: ID, path: c._path }, row);
        }
      };
    }), lastName(path)));
  }

  OS.registerLocation(ID, {
    name: NAME,
    short: "Brain files",         // the phone's Archive icon (the project is also called Second brain)
    subtitle: "Folder · curated copy of the AI second brain",
    keywords: "jarvis second brain ai assistant skills prompts notes archive",
    viewer: VIEWER,
    ready: function () { return B.state === "ready" || B.state === "failed"; },
    load: load,
    isFile: function (path) { var n = nodeAt(path); return !!n && !isFolder(n); },
    view: view,
    index: index,
    phone: phone
  });
})();
