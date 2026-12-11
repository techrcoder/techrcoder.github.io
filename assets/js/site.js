/* Signal & Ledger — shared behaviors (dependency-free)
   1. Marks <html> as JS-capable so reveal styles activate
   2. Duplicates the ticker track for a seamless marquee loop
   3. Scroll reveals: in-view at load shows at once, rest via observer */

(function () {
  document.documentElement.classList.add("js");

  // --- Ticker: duplicate items once for a seamless -50% loop ---
  // Each duplicate is aria-hidden so screen readers only hear the set once.
  document.querySelectorAll(".ticker-track").forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (node) {
      var copy = node.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.appendChild(copy);
    });
  });

  // --- Scroll reveal ---
  // Elements already in view at load show immediately (no fade), so the first
  // screen never waits on the observer. The rest fade in as they scroll into
  // view, and a timer reveals anything still hidden after 1.2s as a fallback.
  var revealed = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  var pending = [];

  function show(el) { el.classList.add("is-visible"); }

  revealed.forEach(function (el) {
    var box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) {
      show(el);
    } else {
      pending.push(el);
    }
  });

  if (!("IntersectionObserver" in window)) {
    pending.forEach(show);
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          show(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0, rootMargin: "0px 0px -40px 0px" }
  );

  pending.forEach(function (el) { observer.observe(el); });

  setTimeout(function () {
    pending.forEach(show);
    observer.disconnect();
  }, 1200);
})();
