function imageUrl(value, base) {
  if (!value) return "";
  try {
    const url = new URL(value, base);
    return ["https:", "http:", "file:", "blob:", "data:"].includes(url.protocol) &&
      (url.protocol !== "data:" || /^data:image\//i.test(url.href)) ? url.href : "";
  } catch {
    return "";
  }
}

// Parse w/x descriptors without splitting commas that belong to an image URL.
function parseSrcset(value, base) {
  const entries = [];
  let index = 0;
  while (index < value.length) {
    while (index < value.length && /[\s,]/.test(value[index])) index++;
    const start = index;
    while (index < value.length && !/\s/.test(value[index])) index++;
    let url = value.slice(start, index);
    if (!url) break;

    let descriptor = "";
    if (url.endsWith(",")) {
      url = url.replace(/,+$/, "");
    } else {
      let parentheses = 0;
      const descriptorStart = index;
      while (index < value.length) {
        const char = value[index];
        if (char === "(") parentheses++;
        if (char === ")") parentheses--;
        if (char === "," && parentheses === 0) break;
        index++;
      }
      descriptor = value.slice(descriptorStart, index).trim();
    }
    const absolute = imageUrl(url, base);
    const match = /^(\d+)w$|^(\d*\.?\d+)x$/.exec(descriptor);
    const weight = descriptor === "" ? 1 : Number(match?.[1] ?? match?.[2]);
    if (absolute && Number.isFinite(weight) && weight > 0) {
      entries.push({ url: absolute, weight });
    }
  }
  return entries;
}

function cleanText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function describe(element) {
  if (!element) return "";
  const labelledBy = (element.getAttribute("aria-labelledby") || "").split(/\s+/)
    .map(id => element.ownerDocument.getElementById(id)?.textContent).filter(Boolean).join(" ");
  const figure = element.closest("figure");
  return [element.getAttribute("alt"), element.getAttribute("aria-label"), labelledBy,
    figure?.querySelector("figcaption")?.textContent, element.getAttribute("title")]
    .map(cleanText).find(Boolean) || "";
}

function fromImage(element) {
  const base = element.baseURI;
  const current = imageUrl(element.currentSrc || element.getAttribute("src"), base);
  if (!current) return null;

  let candidates = parseSrcset(element.getAttribute("srcset") || "", base);
  const picture = element.parentElement?.localName === "picture" ? element.parentElement : null;
  if (picture) {
    // Preserve the crop selected by <picture> and improve that variant's resolution.
    const activeSource = [...picture.querySelectorAll(":scope > source")]
      .map(source => parseSrcset(source.getAttribute("srcset") || "", base))
      .find(entries => entries.some(entry => entry.url === current));
    if (activeSource) candidates = activeSource;
    else if (candidates.length && !candidates.some(entry => entry.url === current)) candidates = [];
  }
  const best = candidates.reduce((largest, entry) => !largest || entry.weight > largest.weight ? entry : largest, null);
  const linked = imageUrl(element.closest("a[href]")?.getAttribute("href"), base);
  const directImageLink = linked && /\.(?:avif|webp|png|jpe?g|gif|bmp|svg|tiff?)(?:[?#]|$)/i.test(linked) ? linked : "";
  const fullSizeHint = ["data-full-src", "data-original", "data-large-image", "data-original-src"]
    .map(attribute => imageUrl(element.getAttribute(attribute), base)).find(Boolean);
  const sources = [...new Set([best?.url !== current ? best?.url : null, fullSizeHint, directImageLink, current].filter(Boolean))];
  return {
    sources, description: describe(element), fallback: current,
    width: element.naturalWidth, height: element.naturalHeight,
    referrerPolicy: element.referrerPolicy || "", crossOrigin: element.crossOrigin
  };
}

function fromBackground(element) {
  if (!element || ["html", "body"].includes(element.localName)) return null;
  const background = element.ownerDocument.defaultView.getComputedStyle(element).backgroundImage;
  const match = /^url\((?:"(.*)"|'(.*)'|([^()]*))\)$/.exec(background);
  const url = imageUrl(match?.[1] ?? match?.[2] ?? match?.[3], element.baseURI);
  return url ? { sources: [url], fallback: url, description: describe(element) } : null;
}

export function fromElements(window, elements) {
  const candidates = [...new Set(elements.filter(element => element instanceof window.Element && element.isConnected))];
  for (const element of candidates) {
    if (element instanceof window.HTMLImageElement) {
      const result = fromImage(element);
      if (result) return result;
    }
  }
  for (const element of candidates) {
    const result = fromBackground(element);
    if (result) return result;
  }
  return null;
}
