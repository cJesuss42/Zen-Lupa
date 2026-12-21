# Zen Lupa

Preview any supported web image in [Zen Browser](https://zen-browser.app/) by hovering over it and tapping **Ctrl** twice. Explore the image at its available resolution, rotate it, and use the browser's native image context menu.

![Zen Lupa image preview](image.png)

## Features

- Double-tap **Ctrl** over an image to open an enlarged preview, even when the address bar has keyboard focus.
- Zoom with the mouse wheel, **+** or **−**. Use **1** for actual size and **0** to fit the image.
- Drag to pan and press **R** to rotate by 90 degrees. Press **Esc** to close.
- View the image description, pixel dimensions, and current zoom percentage.
- Right-click the preview to open Zen's native image actions, including saving and copying.
- The viewer tries the higher-resolution sources offered by the page. Zoom and rotation preserve the loaded source without recompressing it.
- If a site blocks additional image requests, the viewer can use an already loaded image and restore it to its original position when closed.

## Installation

Zen Lupa consists of a CSS component controlled through Zen Mods and a JavaScript companion that implements the interactive viewer. Both components are required. The [official Zen Mods catalog](https://github.com/zen-browser/theme-store) is currently archived, so installation is manual.

1. Set up [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig#install) for your Zen installation and profile. Its program-level setup may require administrator permissions.
2. Download and extract the latest release. In Zen, open `about:support`, locate **Profile Folder**, and close Zen completely.
3. Copy `ZenLupa.sys.mjs` and the `ZenLupa` folder into your profile's `chrome/JS/` directory.
4. Create `chrome/zen-themes/01a28756-c399-7bab-b3d2-922327634446/` in the profile. Copy `chrome.css` into it and copy `README.md` there as `readme.md`.
5. In the profile's `zen-themes.json`, add an entry keyed by `01a28756-c399-7bab-b3d2-922327634446` with the contents of [theme.json](theme.json), adding `"enabled": true`. Preserve any existing entries. If the file is absent, create a JSON object containing the new entry.
6. Start Zen. Open **Settings → Zen Mods** and switch Zen Lupa on. If it already appears enabled, switch it off and back on once to rebuild the native mod stylesheet. The home button opens this repository. The mod switch controls activation of the image viewer.

### Updating Zen Lupa

Copy the release's `ZenLupa.sys.mjs` and `ZenLupa` folder over the existing files while Zen is closed. Update the CSS, README and registry entry using the new release. Start Zen and switch the mod off and back on once to rebuild its stylesheet.

## Compatibility and privacy

Tested with Zen Browser 1.27b on Windows. Supports HTTP, HTTPS, and local HTML documents, image elements, responsive image sources, layered CSS backgrounds, SVG images, origin-clean canvases, and images within frames. Available image quality depends on the sources provided by each page. Canvas previews require the page to permit pixel access, and vector previews depend on embedded resources.

Image data and descriptions are processed within the browser. Zen Lupa loads image sources only when opening a preview and uses no independent external service or analytics.

## Disable or uninstall

Switch Zen Lupa off in Zen Mods to stop opening previews. To uninstall, remove the mod through Zen Mods, then remove `ZenLupa.sys.mjs` and the `ZenLupa` folder from `chrome/JS/` while Zen is closed. If other user scripts use fx-autoconfig, keep the loader installed.

## License

[MIT](LICENSE).
