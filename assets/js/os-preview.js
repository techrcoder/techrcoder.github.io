/* os-preview.js — owner: lane L2 preview (RohanOS one-pass build).
   Preview app: opens the documents in the Documents folder (_data/documents.yml, OS.docs()).
   kind "pdf"    the browser's PDF viewer in an iframe, or a card with Open/Download when it has none
   kind "images" pages stacked on a grey canvas (fit to width, zoom, keyboard paging, thumbnails)
   kind "image"  one image, same zoom
   Route: opts.path / ctx.onRoute(path) is a document slug; ctx.setRoute(slug) when the user switches.
   Contract: .claude/plans/rohanos-build.md (3.5, 3.7). Nothing is stored and nothing is fetched. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;

  var ICON =
    '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">' +
    '<rect x="2" y="2" width="44" height="44" rx="11" fill="#2f7ff0"/>' +
    '<path d="M13 9h16l8 8v22a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z" fill="#fff"/>' +
    '<path d="M29 9l8 8h-6a2 2 0 0 1-2-2z" fill="#bcd6fa"/>' +
    '<path d="M14 36l7-9 5 6 3-3 6 6z" fill="#7fb1f5"/><circle cx="22" cy="21" r="2.500" fill="#ffb02e"/></svg>';
  var DOC_GLYPH =
    '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">' +
    '<path d="M6 2.500h8l5 5v13a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 20.500v-16A2 2 0 0 1 6 2.500z" fill="#fff" stroke="#9aa1ab"/>' +
    '<path d="M14 2.500l5 5h-4a1 1 0 0 1-1-1z" fill="#d6dae0"/><path d="M8 12h8M8 15h8M8 18h5" stroke="#b4bac3" stroke-width="1.200" stroke-linecap="round"/></svg>';
  var DOC_GLYPH_BIG = DOC_GLYPH.replace(/width="28" height="28"/, 'width="64" height="64"');
  var SIDEBAR_GLYPH =
    '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><rect x="1.500" y="2.500" width="13" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.300"/><path d="M6 3v10" stroke="currentColor" stroke-width="1.300"/></svg>';

  var ZOOM_MIN = 0.5, ZOOM_MAX = 4, ZOOM_STEP = 1.25;

  function icon(node, svg) { node.innerHTML = svg; return node; }   // constant SVG strings above only

  // A button or link for the title bar tools.
  function tool(tag, text, label, extra) {
    var n = h(tag, "os-preview-btn", text, { "aria-label": label, title: label });
    if (tag === "button") n.type = "button";
    if (extra) for (var k in extra) n.setAttribute(k, extra[k]);
    return n;
  }

  // Normalise one OS.docs() entry into what Preview needs.
  function norm(entry) {
    var it = entry.item || {};
    var pages = Array.isArray(it.pages) ? it.pages.filter(function (p) { return p && p.src; }) : [];
    var kind = it.kind || (pages.length ? "images" : "pdf");
    if (kind === "image" && !pages.length && it.src) pages = [{ src: it.src, alt: it.alt || it.title || "" }];
    var src = it.src || (pages[0] && pages[0].src) || "";
    return {
      slug: entry.slug, title: it.title || entry.slug, kind: kind, src: src, pages: pages,
      thumb: it.thumb && it.thumb.src, description: it.description || "", label: it.kind_label || "",
      date: it.date || ""
    };
  }

  function fileName(doc) {
    var tail = doc.src.split("#")[0].split("?")[0].split("/").pop() || doc.slug;
    try { tail = decodeURIComponent(tail); } catch (e) { /* keep as is */ }
    return tail;
  }

  OS.register("preview", {
    title: "Preview",
    icon: ICON,
    dock: true,
    order: 50,
    width: 760,
    height: 600,
    flush: true,
    tools: true,
    keywords: "pdf documents resume résumé cv",
    mount: function (body, ctx, opts) {
      var tools = (opts && opts.tools) || h("div");
      var reduced = ctx.reduced || OS.util.reduced();
      var cur = null;            // the open document (normalised) or null for the chooser
      var zoom = 1;
      var sideOpen = true;
      var scroller = null;       // the images scroll area
      var pageEls = [];
      var thumbEls = [];
      var pageNow = 0;
      var cancelRaf = 0;

      var root = h("div", "os-preview");
      body.appendChild(root);

      /* ----- title bar tools (built once; shown or hidden per document) ----- */
      var sideBtn = tool("button", "", "Hide sidebar", { "aria-pressed": "true" });
      icon(sideBtn, SIDEBAR_GLYPH);
      var spacer = h("span", "os-preview-spacer");
      var pageInd = h("span", "os-preview-pageind");
      var zoomOut = tool("button", "−", "Zoom out");
      var zoomFit = tool("button", "Fit", "Fit to width");
      var zoomIn = tool("button", "+", "Zoom in");
      var zoomBox = h("div", "os-preview-zoom", null, { role: "group", "aria-label": "Zoom" });
      zoomBox.appendChild(zoomOut); zoomBox.appendChild(zoomFit); zoomBox.appendChild(zoomIn);
      var openLink = tool("a", "Open in new tab ↗", "Open in new tab", { target: "_blank", rel: "noopener" });
      var dlLink = tool("a", "Download", "Download");
      [sideBtn, spacer, pageInd, zoomBox, openLink, dlLink].forEach(function (n) { tools.appendChild(n); });
      tools.classList.add("os-preview-tools");

      sideBtn.addEventListener("click", function () { sideOpen = !sideOpen; applySide(); });
      zoomOut.addEventListener("click", function () { setZoom(zoom / ZOOM_STEP); });
      zoomIn.addEventListener("click", function () { setZoom(zoom * ZOOM_STEP); });
      zoomFit.addEventListener("click", function () { setZoom(1); });

      /* ----- layout ----- */
      var side = h("nav", "os-preview-side", null, { "aria-label": "Documents and pages" });
      var main = h("div", "os-preview-main");
      root.appendChild(side);
      root.appendChild(main);

      function hasSidebar() {
        if (!cur) return false;
        return OS.docs().length > 1 || cur.pages.length > 1;
      }
      function applySide() {
        var has = hasSidebar();
        var show = has && sideOpen;
        side.hidden = !show;
        sideBtn.hidden = !has;
        sideBtn.setAttribute("aria-pressed", String(show));
        var lab = show ? "Hide sidebar" : "Show sidebar";
        sideBtn.setAttribute("aria-label", lab); sideBtn.title = lab;
      }

      /* ----- rendering ----- */
      function render(slug) {
        teardownViewer();
        var docs = OS.docs();
        var entry = null;
        for (var i = 0; i < docs.length; i++) if (docs[i].slug === slug) entry = docs[i];
        cur = entry ? norm(entry) : null;
        zoom = 1; pageNow = 0;
        ctx.win.setTitle(cur ? cur.title : "Documents");
        zoomBox.hidden = !(cur && cur.kind !== "pdf" && cur.pages.length);
        pageInd.hidden = true;
        openLink.hidden = dlLink.hidden = !cur || !cur.src;
        if (cur) {
          openLink.href = cur.src;
          dlLink.href = cur.src; dlLink.setAttribute("download", fileName(cur));
        }
        buildSide(docs);
        OS.util.clear(main);
        if (!cur) buildChooser(docs, slug);
        else if (cur.kind === "pdf") buildPdf();
        else buildImages();
        applySide();
        updateZoomUi();
      }

      function teardownViewer() {
        if (cancelRaf) { cancelAnimationFrame(cancelRaf); cancelRaf = 0; }
        scroller = null; pageEls = []; thumbEls = [];
      }

      function openDoc(slug) {
        if (cur && cur.slug === slug) return;
        render(slug);
        ctx.setRoute(slug);
      }

      /* sidebar: the document list when there are several, page thumbnails for an image set */
      function buildSide(docs) {
        OS.util.clear(side);
        if (!cur) return;
        if (docs.length > 1) {
          side.appendChild(h("h2", "os-preview-side-h", "Documents"));
          var list = h("div", "os-preview-doclist");
          docs.forEach(function (e) {
            var d = norm(e);
            var b = h("button", "os-preview-docbtn", null, { type: "button" });
            if (d.slug === cur.slug) b.setAttribute("aria-current", "true");
            b.appendChild(icon(h("span", "os-preview-docicon"), DOC_GLYPH));
            b.appendChild(h("span", "os-preview-doclabel", d.title));
            b.addEventListener("click", function () { openDoc(d.slug); });
            list.appendChild(b);
          });
          list.addEventListener("keydown", function (e) { arrowFocus(e, list.querySelectorAll("button")); });
          side.appendChild(list);
        }
        if (cur.kind !== "pdf" && cur.pages.length > 1) {
          side.appendChild(h("h2", "os-preview-side-h", "Pages"));
          var tl = h("div", "os-preview-thumbs");
          cur.pages.forEach(function (p, i) {
            var b = h("button", "os-preview-thumb", null, { type: "button", "aria-label": "Page " + (i + 1) });
            var im = h("img", null, null, { alt: "", loading: "lazy", decoding: "async", src: p.src, draggable: "false" });
            b.appendChild(im);
            b.appendChild(h("span", "os-preview-thumbnum", String(i + 1)));
            b.addEventListener("click", function () { goPage(i); });
            tl.appendChild(b); thumbEls.push(b);
          });
          tl.addEventListener("keydown", function (e) { arrowFocus(e, thumbEls); });
          side.appendChild(tl);
        }
      }

      // Up/Down (and Left/Right) move focus along a list of buttons; Home/End jump.
      function arrowFocus(e, nodes) {
        var list = Array.prototype.slice.call(nodes);
        var i = list.indexOf(document.activeElement);
        if (i < 0) return;
        var next = -1;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = Math.min(list.length - 1, i + 1);
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = Math.max(0, i - 1);
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = list.length - 1;
        if (next < 0) return;
        e.preventDefault();
        list[next].focus();
        if (list === thumbEls) goPage(next);
      }

      /* chooser */
      function buildChooser(docs, wanted) {
        var wrap = h("div", "os-preview-chooser");
        wrap.appendChild(h("h2", "os-preview-chooser-h", "Documents"));
        if (wanted) wrap.appendChild(h("p", "os-preview-note", "That document is not here. Pick one below."));
        if (!docs.length) wrap.appendChild(h("p", "os-preview-note", "No documents yet."));
        var list = h("div", "os-preview-choices");
        docs.forEach(function (e) {
          var d = norm(e);
          var b = h("button", "os-preview-choice", null, { type: "button" });
          b.appendChild(icon(h("span", "os-preview-choiceicon"), DOC_GLYPH_BIG));
          var txt = h("span", "os-preview-choicetext");
          txt.appendChild(h("span", "os-preview-choicetitle", d.title));
          var meta = [d.label || (d.kind === "pdf" ? "PDF document" : "Images"), d.date].filter(Boolean).join(" · ");
          txt.appendChild(h("span", "os-preview-choicemeta", meta));
          if (d.description) txt.appendChild(h("span", "os-preview-choicedesc", d.description));
          b.appendChild(txt);
          b.addEventListener("click", function () { openDoc(d.slug); });
          list.appendChild(b);
        });
        list.addEventListener("keydown", function (e) { arrowFocus(e, list.querySelectorAll("button")); });
        wrap.appendChild(list);
        main.appendChild(wrap);
      }

      /* pdf */
      function buildPdf() {
        var native = typeof navigator === "undefined" || navigator.pdfViewerEnabled !== false;
        if (native && cur.src) {
          var base = cur.src.indexOf("#") < 0 ? cur.src + "#view=FitH" : cur.src;
          var fr = h("iframe", "os-preview-frame", null, { title: cur.title, src: base });
          main.appendChild(fr);
          return;
        }
        var card = h("div", "os-preview-fallback");
        var inner = h("div", "os-preview-card");
        inner.appendChild(icon(h("span", "os-preview-cardicon"), DOC_GLYPH_BIG));
        inner.appendChild(h("h2", "os-preview-cardtitle", cur.title));
        if (cur.description) inner.appendChild(h("p", "os-preview-carddesc", cur.description));
        inner.appendChild(h("p", "os-preview-cardhint", "This browser cannot show PDFs inline."));
        var row = h("div", "os-preview-cardbtns");
        var o = h("a", "os-preview-cardbtn os-preview-cardbtn--primary", "Open in new tab ↗", { href: cur.src, target: "_blank", rel: "noopener" });
        var d = h("a", "os-preview-cardbtn", "Download", { href: cur.src, download: fileName(cur) });
        row.appendChild(o); row.appendChild(d);
        inner.appendChild(row);
        card.appendChild(inner);
        main.appendChild(card);
      }

      /* images and a single image */
      function buildImages() {
        scroller = h("div", "os-preview-scroll", null, {
          tabindex: "0", role: "region", "aria-label": cur.title + " pages. Arrow keys change page; plus, minus and zero zoom."
        });
        var stack = h("div", "os-preview-pages");
        cur.pages.forEach(function (p, i) {
          var fig = h("figure", "os-preview-page");
          var attrs = { src: p.src, alt: p.alt || cur.title + ", page " + (i + 1), decoding: "async", draggable: "false" };
          if (i > 0) attrs.loading = "lazy";
          if (p.width && p.height) { attrs.width = p.width; attrs.height = p.height; fig.style.aspectRatio = p.width + " / " + p.height; }
          fig.appendChild(h("img", null, null, attrs));
          stack.appendChild(fig); pageEls.push(fig);
        });
        if (!cur.pages.length) stack.appendChild(h("p", "os-preview-note", "This document has no pages yet."));
        scroller.appendChild(stack);
        main.appendChild(scroller);
        scroller.addEventListener("scroll", onScroll, { passive: true });
        scroller.addEventListener("keydown", onViewerKey);
        pageInd.hidden = cur.pages.length < 2;
        markPage(0);
      }

      function setZoom(z) {
        if (!scroller) return;
        zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
        if (Math.abs(zoom - 1) < 0.02) zoom = 1;
        scroller.style.setProperty("--pv-zoom", String(zoom));
        updateZoomUi();
      }
      function updateZoomUi() {
        zoomOut.disabled = !scroller || zoom <= ZOOM_MIN + 0.001;
        zoomIn.disabled = !scroller || zoom >= ZOOM_MAX - 0.001;
        zoomFit.disabled = !scroller || zoom === 1;
      }

      function goPage(i) {
        if (!pageEls.length) return;
        i = Math.max(0, Math.min(pageEls.length - 1, i));
        var el = pageEls[i];
        scroller.scrollTo({ top: el.offsetTop - 16, behavior: reduced ? "auto" : "smooth" });
        markPage(i);
      }

      function markPage(i) {
        pageNow = i;
        pageInd.textContent = "Page " + (i + 1) + " of " + pageEls.length;
        thumbEls.forEach(function (b, k) {
          if (k === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
        });
        var t = thumbEls[i];
        if (t && side.contains(t) && !side.hidden && t.scrollIntoView && document.activeElement !== t) {
          var sr = side.getBoundingClientRect(), tr = t.getBoundingClientRect();
          if (tr.top < sr.top || tr.bottom > sr.bottom) side.scrollTop += tr.top - sr.top - 40;
        }
      }

      // The page whose top is nearest the top of the viewer is the current one.
      function onScroll() {
        if (cancelRaf) return;
        cancelRaf = requestAnimationFrame(function () {
          cancelRaf = 0;
          if (!scroller) return;
          var top = scroller.scrollTop + scroller.clientHeight * 0.3, idx = 0;
          for (var i = 0; i < pageEls.length; i++) if (pageEls[i].offsetTop <= top) idx = i;
          if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) idx = pageEls.length - 1;
          if (idx !== pageNow) markPage(idx);
        });
      }

      function onViewerKey(e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        var k = e.key, handled = true;
        if (k === "ArrowDown" || k === "PageDown") goPage(pageNow + 1);
        else if (k === "ArrowUp" || k === "PageUp") goPage(pageNow - 1);
        else if (k === "Home") goPage(0);
        else if (k === "End") goPage(pageEls.length - 1);
        else handled = false;
        if (handled) e.preventDefault();
      }

      // + - 0 zoom from anywhere inside the window (not while typing in a field: there are none).
      function onRootKey(e) {
        if (e.altKey || e.ctrlKey || e.metaKey || !scroller) return;
        if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoom(zoom * ZOOM_STEP); }
        else if (e.key === "-" || e.key === "_") { e.preventDefault(); setZoom(zoom / ZOOM_STEP); }
        else if (e.key === "0") { e.preventDefault(); setZoom(1); }
      }
      root.addEventListener("keydown", onRootKey);

      ctx.onRoute(function (slug) { render(slug); });
      render(opts && opts.path ? opts.path : "");

      return function cleanup() {
        teardownViewer();
        root.removeEventListener("keydown", onRootKey);
      };
    }
  });
})();
