import { fromElements } from "./Sources.sys.mjs";
import { ZenLupaViewer } from "./Viewer.sys.mjs";
import { DoubleControlTap } from "./DoubleControlTap.sys.mjs";

export class ZenLupaChild extends JSWindowActorChild {
  #pointer = null;
  #path = [];
  #gesture = new DoubleControlTap();
  #viewer = null;

  #rememberPointer(event) {
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    this.#pointer = { x: event.clientX, y: event.clientY };
    const { Element } = this.contentWindow;
    this.#path = event.composedPath().filter(element => element instanceof Element);
  }

  #openHovered(requireHover = false) {
    if (this.#viewer || !this.#pointer || !this.document?.documentElement || this.document.hidden) return false;
    if (requireHover && !this.document.documentElement.matches(":hover")) return false;
    const { x, y } = this.#pointer;
    const hit = this.document.elementsFromPoint(x, y);
    if (!hit.length) return false;
    const stillUnderPointer = this.#path.filter(element => {
      if (!element.isConnected) return false;
      const rect = element.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    });
    // The composed path also locates images inside open shadow roots.
    const source = fromElements(this.contentWindow, [...stillUnderPointer, ...hit], { x, y });
    if (!source) return false;
    this.#viewer = new ZenLupaViewer(this.contentWindow, source, () => {
      this.#viewer = null;
      this.#gesture.reset();
      try { this.sendAsyncMessage("ZenLupa:ViewerClosed"); } catch {}
    });
    return true;
  }

  #handleKey(event) {
    if (event.type === "keydown" && this.#viewer?.handleKey(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (this.#gesture.handleKey(event) && !this.#viewer) {
      this.sendAsyncMessage("ZenLupa:FindHoveredFrame");
    }
  }

  handleEvent(event) {
    if (!event.isTrusted || !this.contentWindow) return;
    switch (event.type) {
      case "pointerover":
      case "pointermove":
        this.#rememberPointer(event);
        break;
      case "pointerout":
        if (!event.relatedTarget) {
          this.#pointer = null;
          this.#path = [];
        }
        break;
      case "keydown":
      case "keyup": this.#handleKey(event); break;
      case "pointerdown":
      case "wheel": this.#gesture.interrupt(event); break;
      case "blur": this.#gesture.reset(); break;
      case "contextmenu":
        // Keep the native browser context menu on the viewer image.
        if (this.#viewer && event.composedPath().includes(this.#viewer.host)) event.stopImmediatePropagation();
        break;
    }
  }

  receiveMessage({ name, data }) {
    if (name === "ZenLupa:OpenHoveredFrame") return this.#openHovered(data?.requireHover);
    if (name === "ZenLupa:CloseViewer") this.#viewer?.close();
    return false;
  }

  didDestroy() {
    this.#viewer?.destroy();
    this.#pointer = null;
    this.#path = [];
  }
}
