/* os-spotlight.js — owner: lane L3 spotlight (RohanOS one-pass build).
   Spotlight overlay: OS.registerSpotlight({open, close, toggle, isOpen}) over OS.search / OS.index.
   Contract: .claude/plans/rohanos-build.md. Engine API: assets/js/os.js (read its header).

   One overlay mounted in OS.screen(): a scrim, then a frosted dialog with a combobox input and a
   listbox. The top hit is shown large, the rest grouped by kind. Enter opens the highlighted entry
   with OS.openTarget. All text goes in with textContent; the only innerHTML is the constant glyphs below. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS || !OS.registerSpotlight) return;

  var LIMIT = 12;
  var GROUPS = { app: "Applications", project: "Projects", doc: "Documents", demo: "Demos", page: "Web pages", album: "Photos", folder: "Folders", file: "Second brain" };

  // One constant glyph per kind (used when an entry has no icon image of its own).
  var G = function (paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  };
  var GLYPH = {
    app: G('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 15l3-6 3 6M10 13.5h4"/>'),
    project: G('<path d="M4 7.5a1.5 1.5 0 0 1 1.5-1.5H10l2 2.2h6.5A1.5 1.5 0 0 1 20 9.7v7.8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/>'),
    doc: G('<path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5A1.5 1.5 0 0 1 7.5 3.5z"/><path d="M14 3.5V8h4M9 12h6M9 15.5h6"/>'),
    demo: G('<rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M10 9l4 2-4 2zM9 20h6"/>'),
    page: G('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.5 5.2 3.5 8.5s-1 6.2-3.5 8.5c-2.5-2.3-3.5-5.2-3.5-8.5s1-6.2 3.5-8.5z"/>'),
    album: G('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>'),
    folder: G('<path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17z"/>'),
    file: G('<path d="M7.5 3.5h6l4.5 4.5v11.5a1 1 0 0 1-1 1h-9.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M13.5 3.5V8H18M9 12.5h6M9 15.5h4"/>')
  };
  var ICON_SEARCH = G('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>');

  var root, scrim, dialog, input, list, empty;
  var open = false, returnTo = null;
  var rows = [];            // option elements, in display order
  var entries = [];         // matching entries, same order as rows
  var sel = -1;
  var uid = 0;

  function h(tag, cls, text, attrs) { return OS.util.h(tag, cls, text, attrs); }
  function reduced() { return OS.util.reduced(); }

  function build() {
    var screen = OS.screen();
    if (!screen) return false;
    root = h("div", "os-spot", null, { hidden: "" });
    scrim = h("div", "os-spot-scrim");
    dialog = h("div", "os-spot-dialog", null, { role: "dialog", "aria-modal": "true", "aria-label": "Spotlight" });

    var field = h("div", "os-spot-field");
    var mag = h("span", "os-spot-mag", null, { "aria-hidden": "true" });
    mag.innerHTML = ICON_SEARCH;                        // constant markup from this file
    input = h("input", "os-spot-input", null, {
      type: "text", role: "combobox", "aria-label": "Spotlight search", "aria-expanded": "false", "aria-controls": "os-spot-list",
      "aria-autocomplete": "list", autocomplete: "off", autocapitalize: "off", spellcheck: "false",
      placeholder: "Search projects, documents, photos, apps"
    });
    field.appendChild(mag); field.appendChild(input);

    list = h("div", "os-spot-list", null, { id: "os-spot-list", role: "listbox", "aria-label": "Results" });
    empty = h("div", "os-spot-empty", null, { role: "status" });

    dialog.appendChild(field); dialog.appendChild(list); dialog.appendChild(empty);
    root.appendChild(scrim); root.appendChild(dialog);
    screen.appendChild(root);

    scrim.addEventListener("mousedown", function (e) { e.preventDefault(); close(); });
    dialog.addEventListener("keydown", onKey);
    input.addEventListener("input", function () { render(input.value); });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });          // keep focus in the input
    list.addEventListener("mousemove", function (e) {
      var i = rows.indexOf(e.target.closest && e.target.closest(".os-spot-row"));
      if (i >= 0 && i !== sel) highlight(i, false);
    });
    list.addEventListener("click", function (e) {
      var i = rows.indexOf(e.target.closest && e.target.closest(".os-spot-row"));
      if (i >= 0) choose(i);
    });
    return true;
  }

  function iconFor(entry) {
    var box = h("span", "os-spot-icon", null, { "aria-hidden": "true" });
    if (entry.icon && entry.icon.src) {
      var img = h("img", null, null, { src: entry.icon.src, alt: "", draggable: "false", loading: "lazy" });
      box.appendChild(img);
    } else {
      box.classList.add("is-glyph");
      box.innerHTML = GLYPH[entry.kind] || GLYPH.app;   // constant markup from this file
    }
    return box;
  }

  function row(entry, top) {
    var el = h("div", "os-spot-row" + (top ? " is-top" : ""), null, { role: "option", id: "os-spot-opt-" + (++uid), "aria-selected": "false" });
    el.appendChild(iconFor(entry));
    var text = h("span", "os-spot-text");
    text.appendChild(h("span", "os-spot-title", entry.title));
    if (entry.subtitle) text.appendChild(h("span", "os-spot-sub", entry.subtitle));
    el.appendChild(text);
    return el;
  }

  function section(title) {
    var sec = h("div", "os-spot-group", null, { role: "group", "aria-label": title });
    sec.appendChild(h("div", "os-spot-head", title, { "aria-hidden": "true" }));
    return sec;
  }

  // Short list for an empty query: the résumé, three demos, Photos, Terminal.
  function suggestions() {
    var all = OS.index(), out = [];
    function first(fn) { for (var i = 0; i < all.length; i++) if (fn(all[i])) return all[i]; return null; }
    var docs = all.filter(function (e) { return e.kind === "doc"; });
    var resume = first(function (e) { return e.kind === "doc" && /r[ée]sum[ée]/i.test(e.title + " " + e.keywords); }) || docs[0];
    if (resume) out.push(resume);
    all.filter(function (e) { return e.kind === "demo"; }).slice(0, 3).forEach(function (e) { out.push(e); });
    ["app:photos", "app:terminal"].forEach(function (id) {
      var e = first(function (x) { return x.id === id; });
      if (e) out.push(e);
    });
    return out;
  }

  function render(query) {
    var q = String(query || "").trim();
    while (list.firstChild) list.removeChild(list.firstChild);
    rows = []; entries = []; sel = -1; uid = 0;
    empty.textContent = "";
    empty.hidden = true;

    var found = q ? OS.search(q, LIMIT) : suggestions();
    if (!found.length) {
      empty.hidden = false;
      empty.textContent = "No results for “" + q + "”";
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      dialog.classList.add("is-empty");
      return;
    }
    list.hidden = false;
    dialog.classList.remove("is-empty");

    function add(sec, entry, top) {
      var el = row(entry, top);
      sec.appendChild(el); rows.push(el); entries.push(entry);
    }

    if (q) {
      var topSec = section("Top Hit");
      add(topSec, found[0], true);
      list.appendChild(topSec);
      var order = [], by = {};
      found.slice(1).forEach(function (e) {
        if (!by[e.kind]) { by[e.kind] = []; order.push(e.kind); }
        by[e.kind].push(e);
      });
      order.forEach(function (kind) {
        var sec = section(GROUPS[kind] || kind);
        by[kind].forEach(function (e) { add(sec, e, false); });
        list.appendChild(sec);
      });
    } else {
      var sug = section("Suggestions");
      found.forEach(function (e) { add(sug, e, false); });
      list.appendChild(sug);
    }
    input.setAttribute("aria-expanded", "true");
    highlight(0, true);
  }

  function highlight(i, scroll) {
    if (!rows.length) return;
    if (sel >= 0 && rows[sel]) { rows[sel].classList.remove("is-selected"); rows[sel].setAttribute("aria-selected", "false"); }
    sel = (i + rows.length) % rows.length;
    var el = rows[sel];
    el.classList.add("is-selected");
    el.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", el.id);
    if (scroll !== false) el.scrollIntoView({ block: "nearest" });
  }

  function choose(i) {
    var entry = entries[i];
    if (!entry) return;
    close();
    OS.openTarget(entry.target);
  }

  function onKey(e) {
    var k = e.key;
    if (k === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      if (rows.length) highlight(sel + (k === "ArrowDown" ? 1 : -1), true);
      return;
    }
    if (k === "Enter") { e.preventDefault(); if (sel >= 0) choose(sel); return; }
    if (k === "Tab") { e.preventDefault(); input.focus(); }       // the dialog's only tab stop is the input
  }

  // While open, Esc is ours even if focus slipped out of the dialog.
  function onDocEsc(e) {
    if (e.key !== "Escape" || !open || dialog.contains(e.target)) return;
    e.preventDefault(); e.stopPropagation(); close();
  }

  function openSpot() {
    if (open) { input.focus(); return; }
    if (!root && !build()) return;
    returnTo = document.activeElement;
    open = true;
    root.hidden = false;
    root.classList.toggle("is-still", reduced());
    input.value = "";
    render("");
    document.addEventListener("keydown", onDocEsc, true);
    input.focus();
  }

  function close() {
    if (!open) return;
    open = false;
    root.hidden = true;
    document.removeEventListener("keydown", onDocEsc, true);
    input.setAttribute("aria-expanded", "false");
    var back = returnTo;
    returnTo = null;
    if (back && back !== document.body && document.contains(back) && back.focus) back.focus({ preventScroll: true });
    else {
      var win = document.querySelector(".os-window.is-active");
      if (win) win.focus({ preventScroll: true });
    }
  }

  OS.registerSpotlight({
    open: openSpot,
    close: close,
    toggle: function () { if (open) close(); else openSpot(); },
    isOpen: function () { return open; }
  });
})();
