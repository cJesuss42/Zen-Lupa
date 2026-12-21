const lastSearch = new WeakMap();
const openViewers = new Set();

function isEnabled(browser) {
  const win = browser?.ownerDocument?.defaultView;
  return Boolean(win && !Services.prefs.getBoolPref("zen.themes.disable-all", false) &&
    win.getComputedStyle(win.document.documentElement).getPropertyValue("--zen-lupa-enabled").trim() === "1");
}

function closeViewers() {
  for (const actor of openViewers) {
    try { actor.sendAsyncMessage("ZenLupa:CloseViewer"); } catch {}
  }
  openViewers.clear();
}

// Zen updates its registry before notifying the mod-change preference.
// Close existing previews when the mod is switched off or removed.
let changeSequence = 0;
async function onModsChanged() {
  const sequence = ++changeSequence;
  if (Services.prefs.getBoolPref("zen.themes.disable-all", false)) {
    closeViewers();
    return;
  }
  if (!openViewers.size) return;
  let enabled = false;
  try {
    const mods = await IOUtils.readJSON(PathUtils.join(PathUtils.profileDir, "zen-themes.json"));
    enabled = Object.values(mods).some(mod => mod?.name === "Zen Lupa" && mod.enabled !== false);
  } catch {}
  if (sequence === changeSequence && !enabled) closeViewers();
}

Services.prefs.addObserver("zen.mods.updated-value-observer", onModsChanged);
Services.prefs.addObserver("zen.themes.disable-all", onModsChanged);

export async function openHoveredInBrowser(browser, origin = null) {
  if (!browser?.docShellIsActive || !isEnabled(browser)) return;
  const top = browser.browsingContext;
  if (!top) return;
  const now = Date.now();
  if (now - (lastSearch.get(top) ?? -Infinity) < 250) return;
  lastSearch.set(top, now);

  // Prefer the frame that received the gesture, then the deepest frames.
  const frames = [...top.getAllBrowsingContextsInSubtree()].reverse();
  if (origin) {
    const index = frames.indexOf(origin);
    if (index !== -1) frames.splice(index, 1);
    frames.unshift(origin);
  }
  for (const frame of frames) {
    if (!isEnabled(browser)) return;
    try {
      const actor = frame.currentWindowGlobal?.getActor("ZenLupa");
      if (await actor?.sendQuery("ZenLupa:OpenHoveredFrame", { requireHover: !origin })) {
        if (isEnabled(browser)) openViewers.add(actor);
        else actor.sendAsyncMessage("ZenLupa:CloseViewer");
        return;
      }
    } catch {
      // A frame may navigate, close, or display an internal Zen page.
    }
  }
}

export class ZenLupaParent extends JSWindowActorParent {
  receiveMessage({ name }) {
    if (name === "ZenLupa:ViewerClosed") {
      openViewers.delete(this);
    } else if (name === "ZenLupa:FindHoveredFrame") {
      const origin = this.browsingContext;
      return openHoveredInBrowser(origin.top.embedderElement, origin);
    }
  }

  didDestroy() {
    openViewers.delete(this);
  }
}
