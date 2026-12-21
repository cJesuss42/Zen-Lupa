const CSS = `
  :host { all: initial !important; color-scheme: dark; }
  *, *::before, *::after { box-sizing: border-box; }
  dialog {
    color-scheme: dark; position: fixed; inset: 0; margin: auto;
    width: min(94vw, 1120px); height: min(89vh, 840px); max-width: none; max-height: none;
    padding: 0; border: 1px solid #414650; border-radius: 17px;
    background: #1b1e24; color: #f3f1ef; overflow: hidden;
    box-shadow: 0 20px 96px #0009; font: 14px/1.4 system-ui, sans-serif;
  }
  dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
  dialog::backdrop { background: #090b10ad; }
  .topbar {
    min-width: 0; display: flex; align-items: center; justify-content: space-between;
    flex-wrap: wrap; padding: 13px 16px; gap: 10px 16px; border-bottom: 1px solid #30353d;
  }
  .title { font-size: 15px; font-weight: 650; display: flex; align-items: center; gap: 9px; }
  .title::before { content: ''; width: 11px; height: 11px; border-radius: 50%; border: 2px solid #ef9b7c; }
  .toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  button {
    appearance: none; font: inherit; font-weight: 550; color: #e9e9ed;
    border: 1px solid #444a54; border-radius: 8px; background: #292e36;
    min-height: 34px; padding: 5px 11px; cursor: pointer; white-space: nowrap;
  }
  button:hover { background: #3b424c; border-color: #747d89; }
  button:focus-visible, img:focus-visible { outline: 2px solid #ef9b7c; outline-offset: 2px; }
  button:disabled { opacity: .42; cursor: default; }
  .icon { width: 35px; font-size: 19px; line-height: 1; padding: 0; }
  .fit { background: #edaa91; color: #231811; border-color: #edaa91; }
  .fit:hover { background: #f6bfa8; border-color: #f6bfa8; }
  .close { margin-left: 4px; border-color: transparent; background: transparent; }
  .stage {
    position: relative; overflow: hidden; isolation: isolate; min-height: 0;
    background-color: #111318;
    background-image: conic-gradient(#191c22 25%, transparent 0 50%, #191c22 0 75%, transparent 0);
    background-size: 24px 24px; touch-action: none; user-select: none;
  }
  .stage img {
    position: absolute; left: 50%; top: 50%; display: block; object-fit: contain;
    max-width: none; max-height: none; image-rendering: auto; cursor: grab; user-select: none;
  }
  .stage[data-panning] img { cursor: grabbing; }
  .stage .status {
    position: absolute; inset: 0; display: grid; place-items: center; padding: 20px;
    text-align: center; color: #cfd2d8; background: #15181cbb; pointer-events: none;
  }
  [hidden] { display: none !important; }
  .footer {
    display: flex; justify-content: space-between; align-items: center;
    min-width: 0; padding: 13px 17px; gap: 10px 18px; border-top: 1px solid #30353d;
  }
  .description { flex: 1 1 auto; overflow: auto; max-height: 4.4em; overflow-wrap: anywhere; }
  .description.empty { color: #a8adb6; }
  .metadata { display: flex; align-items: center; flex-shrink: 0; gap: 12px; color: #b7bdc6; font-variant-numeric: tabular-nums; }
  .zoom-value { color: #f4c0a9; font-weight: 650; min-width: 4ch; }
  @media (max-width: 620px) {
    dialog { width: 96vw; height: 94vh; border-radius: 12px; }
    .topbar { padding: 10px; gap: 7px; }
    .toolbar { gap: 4px; }
    button { padding: 4px 7px; }
    .footer { padding: 10px; flex-wrap: wrap; }
  }
  @media (max-height: 300px) {
    dialog { width: 98vw; height: 98vh; border-radius: 8px; }
    .topbar { padding: 3px 5px; }
    .title { display: none; }
    .toolbar { flex-wrap: nowrap; gap: 3px; width: 100%; overflow-x: auto; }
    button { min-height: 25px; padding: 2px 5px; font-size: 11px; }
    .icon { width: 25px; flex-shrink: 0; }
    .footer { padding: 3px 5px; font-size: 10px; flex-wrap: nowrap; gap: 5px; }
    .description { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .metadata { gap: 5px; }
  }
`;

const MARKUP = `
  <dialog aria-label="Enlarged image preview">
    <header class="topbar">
      <span class="title">Image preview</span>
      <div class="toolbar" role="toolbar" aria-label="Image controls">
        <button class="icon" data-action="out" type="button" title="Zoom out (−)" aria-label="Zoom out">−</button>
        <button class="icon" data-action="in" type="button" title="Zoom in (+)" aria-label="Zoom in">+</button>
        <button data-action="actual" type="button" title="Actual size (1)">100 %</button>
        <button class="fit" data-action="fit" type="button" title="Fit to viewer (0)">Fit</button>
        <button data-action="rotate" type="button" title="Rotate 90 degrees (R)">↻ Rotate</button>
        <button class="icon close" data-action="close" type="button" title="Close (Esc)" aria-label="Close preview">×</button>
      </div>
    </header>
    <div class="stage">
      <img alt="" draggable="false" tabindex="0" hidden>
      <div class="status" role="status" aria-live="polite">Loading image…</div>
    </div>
    <footer class="footer">
      <div class="description"></div>
      <div class="metadata" aria-live="polite"><span class="dimensions">—</span><span class="zoom-value">—</span></div>
    </footer>
  </dialog>
`;

export class ZenLupaViewer {
  constructor(window, source, onClose) {
    const { document, CSSStyleSheet, ResizeObserver } = window;
    this.source = source;
    this.onClose = onClose;
    this.scale = 1;
    this.angle = 0;
    this.panX = 0;
    this.panY = 0;
    this.fitMode = true;
    this.loaded = false;
    this.sourceIndex = 0;
    this.previousFocus = document.activeElement;

    this.host = document.createElement("zen-lupa-viewer");
    this.host.lang = "en";
    this.host.translate = false;
    this.shadow = this.host.attachShadow({ mode: "open" });
    const stylesheet = new CSSStyleSheet();
    stylesheet.replaceSync(CSS);
    this.shadow.adoptedStyleSheets = [stylesheet];
    this.shadow.innerHTML = MARKUP;
    this.dialog = this.shadow.querySelector("dialog");
    this.stage = this.shadow.querySelector(".stage");
    this.image = this.shadow.querySelector("img");
    this.status = this.shadow.querySelector(".status");
    this.dimensionLabel = this.shadow.querySelector(".dimensions");
    this.zoomLabel = this.shadow.querySelector(".zoom-value");
    this.description = this.shadow.querySelector(".description");
    this.controls = [...this.shadow.querySelectorAll("button[data-action]:not([data-action=close])")];
    this.description.textContent = source.description || "No image description";
    this.description.classList.toggle("empty", !source.description);
    this.image.alt = source.description || "Enlarged image";
    if (source.referrerPolicy) this.image.referrerPolicy = source.referrerPolicy;
    if (source.crossOrigin != null) this.image.crossOrigin = source.crossOrigin;
    this.controls.forEach(button => button.disabled = true);
    this.bindEvents();

    (document.body || document.documentElement).append(this.host);
    try {
      this.dialog.showModal();
    } catch (error) {
      this.host.remove();
      throw error;
    }
    this.shadow.querySelector(".close").focus({ preventScroll: true });
    this.resizeObserver = new ResizeObserver(() => this.fitMode ? this.fit() : this.render());
    this.resizeObserver.observe(this.stage);
    this.loadNextSource();
  }

  bindEvents() {
    this.dialog.addEventListener("close", () => this.destroy(), { once: true });
    this.dialog.addEventListener("click", event => {
      const button = event.target.closest("button[data-action]");
      if (button) this.perform(button.dataset.action);
      else if (event.target === this.dialog) this.close();
    });
    // Keep a real <img> element so the browser context menu retains its image actions.
    this.stage.addEventListener("wheel", event => {
      if (!this.loaded) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = this.stage.getBoundingClientRect();
      const factor = Math.exp(-Math.sign(event.deltaY) * .19);
      this.zoom(factor, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
    }, { passive: false });

    this.stage.addEventListener("pointerdown", event => {
      if (!this.loaded || event.button !== 0) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: this.panX, panY: this.panY };
      this.stage.setPointerCapture(event.pointerId);
      this.stage.setAttribute("data-panning", "");
      event.preventDefault();
    });
    this.stage.addEventListener("pointermove", event => {
      if (!this.drag || event.pointerId !== this.drag.id) return;
      this.panX = this.drag.panX + event.clientX - this.drag.x;
      this.panY = this.drag.panY + event.clientY - this.drag.y;
      this.render();
    });
    const stopDrag = () => {
      this.drag = null;
      this.stage.removeAttribute("data-panning");
    };
    this.stage.addEventListener("pointerup", stopDrag);
    this.stage.addEventListener("pointercancel", stopDrag);
    this.stage.addEventListener("lostpointercapture", stopDrag);

    this.image.addEventListener("load", () => {
      const { naturalWidth: width, naturalHeight: height } = this.image;
      if (!width || !height) return this.loadNextSource();
      // Fall back to the original page image when a candidate has fewer pixels.
      if (this.currentSource !== this.source.fallback && this.source.width && this.source.height &&
        width * height < this.source.width * this.source.height) return this.loadNextSource();

      this.showImage();
    });
    this.image.addEventListener("error", () => this.loadNextSource());
  }

  loadNextSource() {
    this.currentSource = this.source.sources[this.sourceIndex++];
    if (this.currentSource) {
      this.image.src = this.currentSource;
    } else if (!this.reuseOriginalImage()) {
      this.showLoadError();
    }
  }

  showImage() {
    const { naturalWidth: width, naturalHeight: height } = this.image;
    this.width = width;
    this.height = height;
    this.loaded = true;
    this.image.hidden = false;
    this.status.hidden = true;
    this.image.style.width = `${width}px`;
    this.image.style.height = `${height}px`;
    this.dimensionLabel.textContent = `${width.toLocaleString("en-US")} × ${height.toLocaleString("en-US")} px`;
    this.controls.forEach(button => button.disabled = false);
    this.fit();
  }

  showLoadError() {
    this.loaded = false;
    this.controls.forEach(button => button.disabled = true);
    this.status.hidden = false;
    this.status.textContent = "Could not load this image. Close the preview to continue browsing.";
  }

  // Some image documents forbid new image requests via their content policy.
  // Move the already loaded element within the same document and restore it on close.
  reuseOriginalImage() {
    const original = this.source.originalImage;
    if (!original?.isConnected || !original.complete || !original.naturalWidth || !original.naturalHeight) return false;

    const marker = original.ownerDocument.createComment("Zen Lupa image position");
    const attributes = new Map(["style", "hidden", "draggable", "tabindex"].map(name => [name, original.getAttribute(name)]));
    const onError = () => {
      this.restoreOriginalImage();
      this.showLoadError();
    };
    original.before(marker);
    this.originalState = { element: original, marker, attributes, onError };
    this.image.replaceWith(original);
    this.image = original;
    original.removeAttribute("style");
    original.draggable = false;
    original.tabIndex = 0;
    if (!original.naturalWidth || !original.naturalHeight) {
      this.restoreOriginalImage();
      return false;
    }
    original.addEventListener("error", onError, { once: true });
    this.showImage();
    return true;
  }

  restoreOriginalImage() {
    if (!this.originalState) return;
    const { element, marker, attributes, onError } = this.originalState;
    this.originalState = null;
    element.removeEventListener("error", onError);
    for (const [name, value] of attributes) {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    }
    if (marker.parentNode && this.stage.contains(element)) marker.replaceWith(element);
    else marker.remove();
  }

  dimensions() {
    const rotated = this.angle % 180 !== 0;
    return rotated ? [this.height, this.width] : [this.width, this.height];
  }

  fit() {
    if (!this.loaded) return;
    const [width, height] = this.dimensions();
    this.scale = Math.min(16, Math.max(1, this.stage.clientWidth - 30) / width,
      Math.max(1, this.stage.clientHeight - 30) / height);
    this.fitMode = true;
    this.panX = this.panY = 0;
    this.render();
  }

  zoom(factor, anchorX = 0, anchorY = 0) {
    if (!this.loaded) return;
    const [width, height] = this.dimensions();
    const minimum = Math.min(.05, this.stage.clientWidth / width / 4, this.stage.clientHeight / height / 4);
    const next = Math.max(minimum, Math.min(32, this.scale * factor));
    const ratio = next / this.scale;
    this.panX = anchorX - ratio * (anchorX - this.panX);
    this.panY = anchorY - ratio * (anchorY - this.panY);
    this.scale = next;
    this.fitMode = false;
    this.render();
  }

  render() {
    if (!this.loaded) return;
    const [width, height] = this.dimensions();
    const limitX = Math.max(0, (width * this.scale - this.stage.clientWidth) / 2);
    const limitY = Math.max(0, (height * this.scale - this.stage.clientHeight) / 2);
    this.panX = Math.max(-limitX, Math.min(limitX, this.panX));
    this.panY = Math.max(-limitY, Math.min(limitY, this.panY));
    this.image.style.transform = `translate(-50%, -50%) translate(${this.panX}px, ${this.panY}px) rotate(${this.angle}deg) scale(${this.scale})`;
    const percent = this.scale * 100;
    this.zoomLabel.textContent = `${percent < 1 ? percent.toFixed(1) : Math.round(percent)} %`;
  }

  perform(action) {
    if (action === "close") return this.close();
    if (!this.loaded) return;
    switch (action) {
      case "in": this.zoom(1.25); break;
      case "out": this.zoom(.8); break;
      case "fit": this.fit(); break;
      case "actual":
        this.fitMode = false;
        this.scale = 1;
        this.panX = this.panY = 0;
        this.render();
        break;
      case "rotate":
        this.angle = (this.angle + 90) % 360;
        this.panX = this.panY = 0;
        this.fitMode ? this.fit() : this.render();
        break;
    }
  }

  handleKey(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    const actions = { Escape: "close", "+": "in", "=": "in", "-": "out", "0": "fit", "1": "actual", r: "rotate", R: "rotate" };
    const action = actions[event.key];
    if (!action) return false;
    this.perform(action);
    return true;
  }

  close() {
    if (this.dialog.open) this.dialog.close();
    else this.destroy();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.restoreOriginalImage();
    this.host.remove();
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.onClose();
  }
}
