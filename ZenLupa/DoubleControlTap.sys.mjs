export class DoubleControlTap {
  #downAt = null;
  #lastTap = null;
  #chord = false;

  reset() {
    this.#downAt = this.#lastTap = null;
    this.#chord = false;
  }

  interrupt(event) {
    if (this.#downAt !== null || event.ctrlKey) {
      this.#chord = true;
      this.#lastTap = null;
    }
  }

  handleKey(event) {
    if (event.key !== "Control") {
      this.interrupt(event);
      this.#lastTap = null;
      return false;
    }
    if (event.type === "keydown") {
      if (event.repeat || event.altKey || event.metaKey || event.shiftKey) return false;
      if (this.#downAt === null) {
        this.#downAt = event.timeStamp;
        this.#chord = false;
      } else {
        this.#chord = true;
      }
      return false;
    }
    if (this.#downAt === null) return false;

    const time = event.timeStamp;
    const tap = !this.#chord && !event.ctrlKey && !event.altKey && !event.metaKey &&
      !event.shiftKey && time - this.#downAt <= 450;
    this.#downAt = null;
    if (!tap) {
      this.#lastTap = null;
      return false;
    }
    if (this.#lastTap === null || time - this.#lastTap > 650) {
      this.#lastTap = time;
      return false;
    }
    this.#lastTap = null;
    return true;
  }
}
