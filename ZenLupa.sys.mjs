// ==UserScript==
// @name           Zen Lupa
// @version        1.3.0
// @description    Preview, zoom, and rotate web images with a double tap of Ctrl.
// ==/UserScript==

import { DoubleControlTap } from "./ZenLupa/DoubleControlTap.sys.mjs";

const prefix = "chrome://userscripts/content/ZenLupa/";

ChromeUtils.registerWindowActor("ZenLupa", {
  matches: ["http://*/*", "https://*/*", "file:///*", "about:blank", "about:srcdoc"],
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

// A tab's address bar or sidebar can retain keyboard focus while the pointer
// is over its web content. Handle that gesture in the browser window too.
const installedWindows = new WeakSet();
function installChromeShortcut(win) {
  if (installedWindows.has(win)) return;
  installedWindows.add(win);
  const gesture = new DoubleControlTap();
  const onKey = event => {
    const target = event.composedPath()[0];
    if (!event.isTrusted || target?.ownerDocument !== win.document ||
        win.document.activeElement?.localName === "browser") {
      gesture.reset();
      return;
    }
    if (gesture.handleKey(event)) {
      const { openHoveredInBrowser } = ChromeUtils.importESModule(`${prefix}ZenLupaParent.sys.mjs`);
      void openHoveredInBrowser(win.gBrowser.selectedBrowser);
    }
  };
  win.addEventListener("keydown", onKey, true);
  win.addEventListener("keyup", onKey, true);
  win.addEventListener("pointerdown", event => gesture.interrupt(event), true);
  win.addEventListener("wheel", event => gesture.interrupt(event), { capture: true, passive: true });
  win.addEventListener("blur", () => gesture.reset());
}

Services.obs.addObserver(installChromeShortcut, "browser-delayed-startup-finished");
for (const win of Services.wm.getEnumerator("navigator:browser")) {
  if (win.gBrowserInit?.delayedStartupFinished) installChromeShortcut(win);
}
