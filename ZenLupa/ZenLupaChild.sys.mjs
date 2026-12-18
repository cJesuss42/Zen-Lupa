import { fromElements } from "./Sources.sys.mjs";
import { ZenLupaViewer } from "./Viewer.sys.mjs";

const TAP_INTERVAL = 500;
const MAX_TAP_LENGTH = 420;

export class ZenLupaChild extends JSWindowActorChild {
  #pointer = null;
  #path = [];
  #downAt = null;
  #lastTap = null;
  #chord = false;
  #viewer = null;

  #rememberPointer(event) {
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    this.#pointer = { x: event.clientX, y: event.clientY };
    const { Element } = this.contentWindow;
    this.#path = event.composedPath().filter(element => element instanceof Element);
  }

  #resetKeys() {
    this.#downAt = this.#lastTap = null;
    this.#chord = false;
  }

  #openHovered() {
    if (this.#viewer || !this.#pointer || !this.document?.documentElement || this.document.hidden) return false;
    const { x, y } = this.#pointer;
    const hit = this.document.elementsFromPoint(x, y);
    if (!hit.length) return false;
    const stillUnderPointer = this.#path.filter(element => {
      if (!element.isConnected || !element.matches(":hover")) return false;
      const rect = element.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    });
    // The composed path also locates images inside open shadow roots.
    const source = fromElements(this.contentWindow, [...stillUnderPointer, ...hit]);
    if (!source) return false;
    this.#viewer = new ZenLupaViewer(this.contentWindow, source, () => {
      this.#viewer = null;
      this.#resetKeys();
      try { this.sendAsyncMessage("ZenLupa:ViewerClosed"); } catch {}
    });
    return true;
  }

  #keyDown(event) {
    if (this.#viewer?.handleKey(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (event.key === "Control" && !event.repeat && !event.altKey && !event.metaKey && !event.shiftKey) {
      if (this.#downAt === null) {
        this.#downAt = event.timeStamp;
        this.#chord = false;
      } else {
        this.#chord = true;
      }
    } else if (event.key !== "Control") {
      this.#interruptChord(event);
      this.#lastTap = null;
    }
  }

  #keyUp(event) {
    if (event.key !== "Control" || this.#downAt === null) return;
    const time = event.timeStamp;
    const tap = !this.#chord && !event.ctrlKey && !event.altKey && !event.metaKey && time - this.#downAt <= MAX_TAP_LENGTH;
    this.#downAt = null;
    if (!tap) {
      this.#lastTap = null;
      return;
    }
    if (this.#lastTap === null || time - this.#lastTap > TAP_INTERVAL) {
      this.#lastTap = time;
      return;
    }
    this.#lastTap = null;
    if (!this.#viewer) this.sendAsyncMessage("ZenLupa:FindHoveredFrame");
  }

  #interruptChord(event) {
    if (this.#downAt !== null || event.ctrlKey) {
      this.#chord = true;
      this.#lastTap = null;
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
      case "keydown": this.#keyDown(event); break;
      case "keyup": this.#keyUp(event); break;
      case "pointerdown":
      case "wheel": this.#interruptChord(event); break;
      case "blur": this.#resetKeys(); break;
      case "contextmenu":
        // Keep the native browser context menu on the viewer image.
        if (this.#viewer && event.composedPath().includes(this.#viewer.host)) event.stopImmediatePropagation();
        break;
    }
  }

  receiveMessage({ name }) {
    if (name === "ZenLupa:OpenHoveredFrame") return this.#openHovered();
    if (name === "ZenLupa:CloseViewer") this.#viewer?.close();
    return false;
  }

  didDestroy() {
    this.#viewer?.destroy();
    this.#pointer = null;
    this.#path = [];
  }
}
