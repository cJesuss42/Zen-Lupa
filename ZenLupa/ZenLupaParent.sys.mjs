const lastSearch = new WeakMap();
const openViewers = new Set();
const modId = "01a28756-c399-7bab-b3d2-922327634446";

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
  let entry;
  try {
    const mods = await IOUtils.readJSON(PathUtils.join(PathUtils.profileDir, "zen-themes.json"));
    entry = mods[modId];
  } catch {}
  if (sequence === changeSequence && (!entry || entry.enabled === false)) closeViewers();
}

Services.prefs.addObserver("zen.mods.updated-value-observer", onModsChanged);
Services.prefs.addObserver("zen.themes.disable-all", onModsChanged);

export class ZenLupaParent extends JSWindowActorParent {
  async receiveMessage({ name }) {
    if (name === "ZenLupa:ViewerClosed") {
      openViewers.delete(this);
      return;
    }
    if (name !== "ZenLupa:FindHoveredFrame") return;

    const origin = this.browsingContext;
    const top = origin.top;
    const browser = top.embedderElement;
    if (!browser?.docShellIsActive || !isEnabled(browser)) return;
    const now = Date.now();
    if (now - (lastSearch.get(top) ?? -Infinity) < 250) return;
    lastSearch.set(top, now);

    // Check the originating frame first, then the deepest frames of this tab.
    const frames = [origin, ...[...top.getAllBrowsingContextsInSubtree()].reverse().filter(frame => frame !== origin)];
    for (const frame of frames) {
      if (!isEnabled(browser)) return;
      try {
        const actor = frame.currentWindowGlobal?.getActor("ZenLupa");
        if (await actor?.sendQuery("ZenLupa:OpenHoveredFrame")) {
          if (isEnabled(browser)) openViewers.add(actor);
          else actor.sendAsyncMessage("ZenLupa:CloseViewer");
          return;
        }
      } catch {
        // A frame may navigate, close, or display an internal Zen page.
      }
    }
  }

  didDestroy() {
    openViewers.delete(this);
  }
}
