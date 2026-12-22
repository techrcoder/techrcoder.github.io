(() => {
  const dialog = document.getElementById("photo-viewer");
  if (typeof dialog?.showModal !== "function") return;

  const paris = Array.from(document.querySelectorAll("a.jigsaw-photo[data-paris-photo][href]"));
  const title = dialog.querySelector("#photo-viewer-title");
  const parisTitle = title.textContent;
  let photos = paris;
  if (!photos.length) return;

  const stage = dialog.querySelector(".photo-viewer-stage");
  const status = dialog.querySelector(".photo-viewer-status");
  const original = dialog.querySelector(".photo-viewer-original");
  const previous = dialog.querySelector(".photo-viewer-previous");
  const next = dialog.querySelector(".photo-viewer-next");
  let currentIndex;
  let opener;
  let touchStart;

  // The existing Paris links work at every size. Other rolls gain the viewer on phones.
  const narrow = matchMedia("(max-width: 740px)");
  const albums = new Map();
  function syncRolls() {
    if (!narrow.matches) {
      if (dialog.open && photos !== paris) dialog.close();
      document.querySelectorAll("[data-phone-photo]").forEach(link => link.replaceWith(link.firstElementChild));
      for (const [key, album] of albums) {
        if (album.group !== paris) albums.delete(key);
      }
      return;
    }
    for (const roll of document.querySelectorAll(".photo-roll")) {
      if (roll.querySelector("a.jigsaw-photo")) continue;
      const frames = Array.from(roll.querySelectorAll(".jigsaw-item > img"), image => {
        const link = document.createElement("a");
        link.className = "jigsaw-photo";
        link.dataset.phonePhoto = "";
        link.href = image.src;
        image.replaceWith(link);
        link.append(image);
        return link;
      });
      bind(frames, roll.querySelector("h2").textContent);
    }
  }

  function showPhoto(index) {
    currentIndex = index;
    const photo = photos[index];
    const image = new Image();
    image.alt = photo.querySelector("img").alt;
    image.src = photo.href;
    stage.replaceChildren(image);
    original.href = photo.href;

    const position = `${index + 1} / ${photos.length}`;
    const caption = photo.dataset.caption;
    status.textContent = caption ? `${position} · ${caption}` : position;
  }

  function openPhoto(index, group = paris, label = parisTitle) {
    photos = group;
    title.textContent = label;
    previous.hidden = next.hidden = photos.length < 2;
    if (!dialog.open) {
      opener = photos[index];
      dialog.showModal();
    }
    showPhoto(index);
  }

  function stepPhoto(direction) {
    if (photos.length < 2) return;
    showPhoto((currentIndex + direction + photos.length) % photos.length);
  }

  function bind(group, label) {
    if (!group.length) return;
    const album = group[0].closest(".photo-roll").getAttribute("aria-labelledby");
    albums.set(album, { group, label });
    group.forEach((photo, index) => {
      photo.setAttribute("aria-haspopup", "dialog");
      photo.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        // A swipe changes the frame, but Back always closes the viewer in one step.
        if (narrow.matches && !dialog.open) {
          history.pushState({ ...history.state, phonePhoto: { album, index } }, "");
        }
        openPhoto(index, group, label);
        event.preventDefault();
      });
    });
  }
  bind(paris, parisTitle);
  syncRolls();
  narrow.addEventListener("change", syncRolls);

  dialog.querySelector(".photo-viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    touchStart = null;
    if (!dialog.open && history.state?.phonePhoto) {
      // With a collection in the URL (#provence), going back also moves focus to that section.
      window.addEventListener("popstate", () => setTimeout(() => {
        const active = document.activeElement;
        if (active === document.body || (active.id && window.location.hash === `#${active.id}`)) returnFocus();
      }), { once: true });
      history.back();
    }
    returnFocus();
  });
  function returnFocus() {
    if (dialog.open || !opener?.isConnected) return;
    const fallback = opener.closest(".photo-roll")?.querySelector(".roll-toggle");
    (opener.getClientRects().length ? opener : fallback)?.focus({ preventScroll: true });
  }
  previous.addEventListener("click", () => stepPhoto(-1));
  next.addEventListener("click", () => stepPhoto(1));

  dialog.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
  });

  dialog.addEventListener("touchstart", (event) => {
    touchStart = null;
    if (event.touches.length !== 1 || !stage.contains(event.target) || window.visualViewport?.scale > 1) return;
    touchStart = event.touches[0];
  }, { passive: true });

  stage.addEventListener("touchend", (event) => {
    const start = touchStart;
    touchStart = null;
    if (!start || event.touches.length || window.visualViewport?.scale > 1) return;

    const end = event.changedTouches[0];
    if (end.identifier !== start.identifier) return;

    const distanceX = end.clientX - start.clientX;
    const distanceY = end.clientY - start.clientY;
    if (Math.abs(distanceX) < 48 || Math.abs(distanceX) < Math.abs(distanceY) * 1.5) return;
    stepPhoto(distanceX < 0 ? 1 : -1);
  }, { passive: true });

  stage.addEventListener("touchcancel", () => {
    touchStart = null;
  });

  function openHashPhoto() {
    const index = paris.findIndex((photo) => photo.id && window.location.hash === `#${photo.id}`);
    if (index !== -1) openPhoto(index);
  }

  function restoreViewer() {
    const frame = history.state?.phonePhoto;
    if (!frame) {
      if (dialog.open && narrow.matches) dialog.close();
      return;
    }
    if (!narrow.matches) return;
    const album = albums.get(frame.album);
    if (album?.group[frame.index]) openPhoto(frame.index, album.group, album.label);
  }

  window.addEventListener("popstate", restoreViewer);
  window.addEventListener("hashchange", openHashPhoto);
  if (history.state?.phonePhoto) restoreViewer();
  else openHashPhoto();
})();
