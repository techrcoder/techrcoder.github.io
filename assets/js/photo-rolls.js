// Trip rolls on the Photography page: show one row, expand to the full roll.
// Progressive: without this script every frame shows.
(() => {
  document.querySelectorAll(".photo-roll[data-collapsible]").forEach((roll) => {
    const items = roll.querySelectorAll(".jigsaw-item");
    if (items.length <= 4) return;
    const meta = roll.querySelector(".gallery-meta");
    const label = meta.querySelector(".mono-label");
    const end = document.createElement("div");
    end.className = "gallery-meta-end";
    label.replaceWith(end);
    end.appendChild(label);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "roll-toggle";
    const grid = roll.querySelector(".jigsaw-gallery");
    grid.id = grid.id || roll.id + "-grid";
    button.setAttribute("aria-controls", grid.id);
    end.appendChild(button);
    const set = (open) => {
      roll.classList.toggle("is-collapsed", !open);
      button.setAttribute("aria-expanded", String(open));
      button.innerHTML = (open ? "Show fewer" : "Show all " + items.length) +
        '<span class="roll-toggle-icon" aria-hidden="true">&#8595;</span>';
    };
    button.addEventListener("click", () => {
      const open = roll.classList.contains("is-collapsed");
      set(open);
      if (!open) roll.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    set(false);
  });
})();
