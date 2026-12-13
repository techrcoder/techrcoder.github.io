// Gradient text via background-clip prints as a solid box in Preview, so each .heat-text run is
// redrawn onto a 4x canvas and swapped for an image of the same size and baseline.
(() => {
  const stops = ['#4d94ff', '#8570ff', '#db6bdb', '#ff7885'];
  const scale = 4;
  for (const el of document.querySelectorAll('.heat-text')) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.font = font;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const m = ctx.measureText(el.textContent);
    const ascent = m.fontBoundingBoxAscent, descent = m.fontBoundingBoxDescent;
    const w = Math.ceil(r.width) + 4, h = Math.ceil(ascent + descent);
    canvas.width = w * scale; canvas.height = h * scale;
    ctx.scale(scale, scale);
    ctx.font = font;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const g = ctx.createLinearGradient(0, 0, r.width, 0);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillText(el.textContent, 0, ascent);
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    img.style.cssText = `width:${w}px;height:${h}px;vertical-align:${-descent}px;display:inline;margin-right:-4px`;
    el.replaceWith(img);
  }
})();
