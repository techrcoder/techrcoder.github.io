(() => {
  const dialog = document.getElementById("photo-viewer");
  if (typeof dialog?.showModal !== "function") return;

  const photos = Array.from(document.querySelectorAll("a.jigsaw-photo[data-paris-photo][href]"));
  if (!photos.length) return;

  const stage = dialog.querySelector(".photo-viewer-stage");
  const status = dialog.querySelector(".photo-viewer-status");
  const original = dialog.querySelector(".photo-viewer-original");
  const previous = dialog.querySelector(".photo-viewer-previous");
  const next = dialog.querySelector(".photo-viewer-next");
  let currentIndex;
  let opener;
  let touchStart;

  previous.hidden = next.hidden = photos.length < 2;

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

  function openPhoto(index) {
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

  photos.forEach((photo, index) => {
    photo.setAttribute("aria-haspopup", "dialog");
    photo.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      openPhoto(index);
      event.preventDefault();
    });
  });

  dialog.querySelector(".photo-viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    touchStart = null;
    if (!dialog.open) opener.focus();
  });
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
    const index = photos.findIndex((photo) => photo.id && window.location.hash === `#${photo.id}`);
    if (index !== -1) openPhoto(index);
  }

  window.addEventListener("hashchange", openHashPhoto);
  openHashPhoto();
})();
