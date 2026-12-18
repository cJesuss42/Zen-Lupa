// ==UserScript==
// @name           Zen Lupa
// @version        1.2.0
// @description    Preview, zoom, and rotate web images with a double tap of Ctrl.
// ==/UserScript==

const prefix = "chrome://userscripts/content/ZenLupa/";

ChromeUtils.registerWindowActor("ZenLupa", {
  matches: ["http://*/*", "https://*/*", "file:///*"],
  remoteTypes: ["web", "file"],
  // The parent only asks frames in the current tab to inspect their own pointer.
  safeForUntrustedWebProcess: true,
  allFrames: true,
  parent: { esModuleURI: `${prefix}ZenLupaParent.sys.mjs` },
  child: {
    esModuleURI: `${prefix}ZenLupaChild.sys.mjs`,
    events: {
      pointerover: { capture: true },
      pointermove: { capture: true, createActor: false },
      pointerout: { capture: true, createActor: false },
      keydown: { capture: true },
      keyup: { capture: true, createActor: false },
      pointerdown: { capture: true, createActor: false },
      wheel: { capture: true, passive: true, createActor: false },
      blur: { createActor: false },
      contextmenu: { capture: true, createActor: false }
    }
  }
});
