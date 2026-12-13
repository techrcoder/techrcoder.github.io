/* Playground: the picker around the full-size figure on /playground.html.
   The figure itself is assets/js/figure.js (window.Figure); this file only wires the form
   buttons, the caption and the keys to it. A small worked example of the Figure API.
   ?form=<slug> opens on that form. */
(function () {
  "use strict";

  function mountPlayground(root) {
    var canvas = root.querySelector(".pg-canvas");
    var help = root.querySelector(".pg-help");
    var hud = root.querySelector(".pg-hud");
    if (!canvas || !canvas.getContext || !window.Figure) return;
    var buttons = Array.prototype.slice.call(root.querySelectorAll("[data-pg-form]"));
    var captions = Array.prototype.slice.call(root.querySelectorAll("[data-pg-caption]"));
    var slugs = buttons.map(function (b) { return b.getAttribute("data-pg-form"); }).filter(window.Figure.has);
    if (!slugs.length) return;

    var asked = null;
    try { asked = new URLSearchParams(window.location.search).get("form"); } catch (e) { /* old browser: start on the first form */ }
    var at = Math.max(0, slugs.indexOf(asked));

    root.classList.add("is-live");            // shows the canvas, so it is measured at its real size
    var fig = window.Figure.mount(canvas, {
      form: slugs[at],
      padTop: function () { return (help ? help.offsetHeight : 0) + 18; },
      padBottom: function () { return (hud ? hud.offsetHeight : 0) + 12; },
      onForm: describe,
      onKey: function (e) {
        var k = e.key;
        if (k === "ArrowDown") show(at + 1);
        else if (k === "ArrowUp") show(at - 1);
        else if (k === "Home") show(0);
        else if (k === "End") show(slugs.length - 1);
        else return false;
        return true;
      }
    });
    if (!fig) {
      root.classList.remove("is-live");
      return;
    }

    // Buttons, caption and the canvas label all say which form is up.
    function describe(slug) {
      var name = "";
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-pg-form") === slug)); });
      captions.forEach(function (c) {
        var on = c.getAttribute("data-pg-caption") === slug;
        c.hidden = !on;
        if (on) name = c.getAttribute("data-name") || "";
      });
      canvas.setAttribute("aria-label", "3D figure of dots" + (name ? ", now " + name : "") +
        ". Left and right arrows turn it. Up and down arrows change the form.");
    }

    function show(n) {
      at = (n + slugs.length) % slugs.length;
      fig.setForm(slugs[at]);
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () { show(slugs.indexOf(b.getAttribute("data-pg-form"))); });
    });
    describe(fig.getForm());
    if ("ResizeObserver" in window && hud) new ResizeObserver(fig.measure).observe(hud);
  }

  function start() {
    var list = document.querySelectorAll("[data-playground]");
    for (var n = 0; n < list.length; n++) mountPlayground(list[n]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
