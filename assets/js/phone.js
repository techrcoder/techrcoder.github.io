// Narrow screens use the same links and content as the desktop site.
(() => {
  const phone = matchMedia("(max-width: 740px)");
  const header = document.querySelector(".site-nav");
  const more = header?.querySelector(".phone-more button");
  if (more) {
    const close = () => more.setAttribute("aria-expanded", "false");
    more.addEventListener("click", () => {
      more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true"));
    });
    document.addEventListener("click", event => {
      if (!header.contains(event.target) || event.target.closest("a")) close();
    });
    header.addEventListener("focusout", event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) close();
    });
    // Touch browsers can leave focus on the document when opening the menu.
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || more.getAttribute("aria-expanded") !== "true") return;
      close();
      more.focus();
    });
    phone.addEventListener("change", close);
    header.classList.add("phone-ready");
  }

  const sections = document.querySelector(".phone-sections");
  if (sections) {
    const timeline = sections.querySelector("button");
    const band = document.getElementById("timeline");
    const links = [...sections.querySelectorAll("a")];
    const targets = links.map(link => document.getElementById(link.hash.slice(1)));
    const highlight = () => {
      if (!phone.matches) return;
      let i = 0;
      for (const [index, section] of targets.entries()) {
        if (section.getBoundingClientRect().top <= 130) i = index;
      }
      links.forEach((link, index) => {
        if (i === index) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    timeline.addEventListener("click", () => {
      const open = timeline.getAttribute("aria-expanded") !== "true";
      timeline.setAttribute("aria-expanded", String(open));
      band.classList.toggle("phone-open", open);
      if (open) window.dispatchEvent(new Event("resize"));
    });
    for (const btn of document.querySelectorAll(".phone-expand")) {
      const row = btn.closest(".xp-row");
      btn.addEventListener("click", () => {
        const open = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", String(open));
        btn.textContent = open ? "−" : "+";
        row.classList.toggle("phone-open", open);
      });
    }
    sections.classList.add("is-ready");
    sections.parentElement.classList.add("phone-ready");
    highlight();
    window.addEventListener("scroll", highlight, { passive: true });
    window.addEventListener("resize", highlight);
  }

  const photoTitle = document.querySelector(".photo-head .page-head");
  if (photoTitle) {
    const picker = document.createElement("select");
    picker.className = "phone-rolls";
    picker.hidden = true;
    picker.setAttribute("aria-label", "Jump to a photo collection");
    const rolls = [...document.querySelectorAll(".photo-roll")];
    picker.add(new Option("All collections (" + rolls.length + ")", ""));
    for (const roll of rolls) {
      if (!roll.id) roll.id = "photo-archive";
      picker.add(new Option(roll.querySelector("h2").textContent, roll.id));
    }
    picker.addEventListener("change", () => {
      if (picker.value) {
        const target = document.getElementById(picker.value);
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        location.hash = target.id;
        target.scrollIntoView({ block: "start" });
      }
      picker.selectedIndex = 0;
    });
    photoTitle.append(picker);
  }
})();
