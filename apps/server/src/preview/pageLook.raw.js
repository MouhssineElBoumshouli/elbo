// Only measures; `pageFaults` in packages/shared decides what counts as a fault.
(() => {
  const MAX_TEXTS = 1500;
  const MAX_CONTROLS = 300;
  const ink = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const known = new Map();
  // The canvas turns any CSS colour, oklch() included, into plain red, green, blue and alpha.
  const rgba = (css) => {
    if (!known.has(css)) {
      ink.clearRect(0, 0, 1, 1);
      ink.fillStyle = css;
      ink.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ink.getImageData(0, 0, 1, 1).data;
      known.set(css, [r, g, b, a / 255]);
    }
    return known.get(css);
  };
  const label = (el) =>
    (el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || el.tagName)
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 60);
  const box = ({ left, top, right, bottom }) => ({ left, top, right, bottom });
  const shown = (el) =>
    el.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
      contentVisibilityAuto: true,
    });
  const pinned = (el) => {
    for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).position === "fixed") return n;
    return null;
  };

  // null when a picture, gradient or see-through layer hides what is really behind the text.
  const layersBehind = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== "none" || s.opacity !== "1" || s.mixBlendMode !== "normal")
        return null;
      const colour = rgba(s.backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) return layers;
      if (s.position === "fixed" || s.position === "absolute") return null;
    }
    return layers;
  };

  const texts = [];
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.length < MAX_TEXTS && words.nextNode()) {
    const text = words.currentNode.data.trim();
    const el = words.currentNode.parentElement;
    if (!text || !el || !shown(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(words.currentNode);
    const { width, height } = range.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    // Text for screen readers only is kept in a one-pixel box.
    if (width < 2 || height < 2 || own.width < 2 || own.height < 2) continue;
    const s = getComputedStyle(el);
    if (s.textShadow !== "none" || parseFloat(s.webkitTextStrokeWidth) > 0) continue;
    const layers = layersBehind(el);
    if (layers)
      texts.push({ text: text.slice(0, 60), colour: rgba(s.webkitTextFillColor), layers });
  }

  const controls = [];
  const selector = "button,a[href],input:not([type=hidden]),select,textarea,[role=button]";
  for (const el of document.querySelectorAll(selector)) {
    if (controls.length >= MAX_CONTROLS) break;
    if (el.disabled || !shown(el) || pinned(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    controls.push({ name: label(el), box: box(r) });
  }

  const pins = [];
  for (const el of document.body.querySelectorAll("*")) {
    const s = getComputedStyle(el);
    if (s.position !== "fixed" || s.pointerEvents === "none" || !shown(el)) continue;
    pins.push({ name: label(el), box: box(el.getBoundingClientRect()) });
  }

  const root = document.scrollingElement || document.documentElement;
  return {
    width: innerWidth,
    height: innerHeight,
    pageWidth: root.scrollWidth,
    scrollsSideways:
      !["hidden", "clip"].includes(getComputedStyle(document.documentElement).overflowX) &&
      !["hidden", "clip"].includes(getComputedStyle(document.body).overflowX),
    scrolled: root.scrollTop,
    canScroll: Math.max(0, root.scrollHeight - innerHeight),
    texts,
    controls,
    pins,
  };
})();
