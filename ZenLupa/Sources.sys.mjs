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
    originalImage: element,
    width: element.naturalWidth, height: element.naturalHeight,
    referrerPolicy: element.referrerPolicy || "", crossOrigin: element.crossOrigin
  };
}

function backgroundLayers(value) {
  const layers = [];
  let start = 0;
  let depth = 0;
  let quote = "";
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === "\\") { i++; continue; }
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (char === "," && depth === 0) {
      layers.push(value.slice(start, i));
      start = i + 1;
    }
  }
  layers.push(value.slice(start));
  return layers;
}

function fromBackground(element) {
  if (!element || ["html", "body"].includes(element.localName)) return null;
  const background = element.ownerDocument.defaultView.getComputedStyle(element).backgroundImage;
  const layer = backgroundLayers(background).find(value => /url\(/i.test(value));
  if (!layer) return null;
  const matches = [...layer.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^()]*))\s*\)/gi)];
  if (!matches.length) return null;
  const first = matches[0];
  let sources = [imageUrl(first[1] ?? first[2] ?? first[3], element.baseURI)];
  if (/image-set\(/i.test(layer.slice(0, first.index))) {
    // Use the larger density variants when the background supplies image-set().
    const variants = matches.map(match => ({
      url: imageUrl(match[1] ?? match[2] ?? match[3], element.baseURI),
      density: Number(/^\s*([\d.]+)(?:dppx|x)\b/i.exec(layer.slice(match.index + match[0].length))?.[1] || 1)
    }));
    sources = variants.sort((a, b) => b.density - a.density).map(item => item.url);
  }
  sources = [...new Set(sources.filter(Boolean))];
  return sources.length ? { sources, fallback: sources[0], description: describe(element) } : null;
}

function fromRenderedImage(window, element) {
  if (element instanceof window.HTMLImageElement) return fromImage(element);
  const svgNamespace = "http://www.w3.org/2000/svg";
  if (element.namespaceURI === svgNamespace && element.localName === "image") {
    const url = imageUrl(element.getAttribute("href") || element.getAttributeNS("http://www.w3.org/1999/xlink", "href"), element.baseURI);
    if (url) return { sources: [url], fallback: url, description: describe(element) || describe(element.closest("svg")) };
  }
  if (element instanceof window.HTMLCanvasElement) {
    try {
      const url = imageUrl(element.toDataURL("image/png"), element.baseURI);
      if (url) return { sources: [url], fallback: url, description: describe(element), width: element.width, height: element.height };
    } catch {
      // Browsers restrict canvas pixel access when it contains cross-origin data.
    }
    return null;
  }
  return null;
}

function fromInlineSvg(window, element) {
  const svg = element.closest("svg");
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const copy = svg.cloneNode(true);
  copy.setAttribute("width", String(rect.width));
  copy.setAttribute("height", String(rect.height));
  copy.style.color = window.getComputedStyle(svg).color;
  const markup = new window.XMLSerializer().serializeToString(copy);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  return { sources: [url], fallback: url, description: describe(svg) || cleanText(svg.querySelector("title")?.textContent) };
}

export function fromElements(window, elements, point) {
  const candidates = [...new Set(elements.filter(element => element instanceof window.Element && element.isConnected))];
  for (const element of candidates) {
    const result = fromRenderedImage(window, element);
    if (result) return result;
  }
  // Some images sit behind pointer-events:none or a transparent overlay.
  // Inspect nearby containers only, and require the image to cover the pointer.
  if (point) {
    for (const container of candidates.slice(0, 5)) {
      if (["html", "body"].includes(container.localName)) continue;
      for (const element of container.querySelectorAll("img, svg image, canvas")) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height || point.x < rect.left || point.x > rect.right ||
            point.y < rect.top || point.y > rect.bottom ||
            !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const result = fromRenderedImage(window, element);
        if (result) return result;
      }
    }
  }
  for (const element of candidates) {
    const result = fromBackground(element);
    if (result) return result;
  }
  for (const element of candidates) {
    const result = fromInlineSvg(window, element);
    if (result) return result;
  }
  return null;
}
