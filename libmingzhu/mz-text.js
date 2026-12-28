/**
 * mz-text.js — Zero-System-Chinese-Font Web Component (<mz-text>) & Global Hover DNA Inspector
 *
 * Renders ALL Chinese characters on a webpage using Chu Bong-Foo's Mingzhu SCG.EXE engine
 * (libmingzhu.js) + official cj5_map.json, without relying on any OS Chinese fonts!
 */

import { MingzhuFont } from "./libmingzhu.js";

export class MingzhuRuntime {
  constructor(font, cjMap) {
    this.font = font;
    this.cjMap = cjMap;
    this.imgCache = new Map(); // key: code|sizeMode|color|style -> dataURL
    this.globalStyle = "normal";
    this.tooltipEl = null;
    this.hoverEnabled = true;
    this._initTooltip();
  }

  setGlobalStyle(style) {
    this.globalStyle = style || "normal";
    renderAllMzText();
  }

  static async init(basePath = "./libmingzhu") {
    const [font, cjMap] = await Promise.all([
      MingzhuFont.load(`${basePath}/SCG.EXE`),
      fetch(`${basePath}/cj5_map.json`).then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch cj5_map.json (${r.status})`);
        return r.json();
      }),
    ]);
    const rt = new MingzhuRuntime(font, cjMap);
    window.__MINGZHU_RT__ = rt;
    return rt;
  }

  _initTooltip() {
    if (typeof document === "undefined") return;
    const tip = document.createElement("div");
    tip.id = "mz-dna-tooltip";
    tip.style.cssText = [
      "position:fixed",
      "z-index:99999",
      "pointer-events:none",
      "display:none",
      "background:#0f172a",
      "border:1px solid #38bdf8",
      "border-radius:8px",
      "padding:8px 10px",
      "box-shadow:0 8px 24px rgba(0,0,0,0.65)",
      "color:#e2e8f0",
      "font-family:Consolas,monospace",
      "font-size:12px",
      "max-width:280px",
    ].join(";");
    document.body.appendChild(tip);
    this.tooltipEl = tip;
  }

  showTooltip(char, code, res, clientX, clientY) {
    if (!this.hoverEnabled || !this.tooltipEl) return;
    const hex = Array.from(res.nbufdat)
      .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
      .join(" ");
    const previewUrl = this.getGlyphDataURL(code, 3, "#38bdf8");
    this.tooltipEl.innerHTML = `
      <div style="display:flex;gap:10px;align-items:center;">
        <img src="${previewUrl}" width="48" height="48" style="image-rendering:pixelated;background:#020617;border:1px solid #334155;border-radius:4px;padding:3px;" />
        <div>
          <div style="color:#38bdf8;font-weight:700;font-size:13px;">CJ5: ${code}</div>
          <div style="color:#94a3b8;font-size:11px;margin-top:2px;">NBUFDAT (${res.nbufdat.length} B):</div>
          <div style="color:#4ade80;font-size:11px;word-break:break-all;">${hex}</div>
        </div>
      </div>
    `;
    this.tooltipEl.style.display = "block";
    const x = Math.min(clientX + 14, window.innerWidth - 295);
    const y = Math.min(clientY + 14, window.innerHeight - 90);
    this.tooltipEl.style.left = `${x}px`;
    this.tooltipEl.style.top = `${y}px`;
  }

  hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.style.display = "none";
  }

  getGlyphDataURL(code, sizeMode = 3, color = "#f8fafc", style = null) {
    const st = style || this.globalStyle || "normal";
    const key = `${code}|${sizeMode}|${color}|${st}`;
    if (this.imgCache.has(key)) return this.imgCache.get(key);
    const res = this.font.render(code, sizeMode, false);
    if (!res.found || !res.bitmap) return null;

    const c = document.createElement("canvas");
    // Use 2x internal scale for 'medium' (+0.5px supersampled dilation) so subpixel weight is preserved cleanly
    const internalScale = st === "medium" ? 2 : 1;
    MingzhuFont.drawToCanvas(c, res, { scale: internalScale, color, bgColor: null, style: st });
    const url = c.toDataURL("image/png");
    this.imgCache.set(key, url);
    return url;
  }

  renderStringInto(container, text, opts = {}) {
    const reqPx = Number(opts.px || 20);
    // Use native 15x16 (Mode 1) for small UI text (<=17px) so 1px strokes NEVER vanish from downscaling;
    // use 24x24 (Mode 3) for larger text (>=18px).
    const sizeMode = opts.sizeMode !== undefined ? Number(opts.sizeMode) : (reqPx <= 17 ? 1 : 3);
    const nativeW = sizeMode <= 1 ? 15 : 24;
    const nativeH = sizeMode === 0 ? 15 : (sizeMode === 1 ? 16 : 24);
    // For small text, snap to 1:1 native 15x16 pixels; for downscaled 24x24 (18..23px), use smooth rendering so thin strokes never drop!
    const drawW = reqPx <= 17 ? nativeW : reqPx;
    const drawH = reqPx <= 17 ? nativeH : reqPx;
    const isDownscaled = drawW < nativeW || drawH < nativeH || this.globalStyle === "medium";
    const imgRender = isDownscaled ? "auto" : "pixelated";

    const color = opts.color || "currentColor";
    const resolvedColor = color === "currentColor"
      ? (getComputedStyle(container).color || "#f8fafc")
      : color;

    container.innerHTML = "";
    const frag = document.createDocumentFragment();

    const PUNCT_SKIP = new Set(["、", "。", "，", "：", "；", "！", "？", "（", "）", "「", "」", "『", "』", "・", "—", "～"]);
    for (const ch of String(text)) {
      const code = PUNCT_SKIP.has(ch) ? null : this.cjMap[ch];
      if (code) {
        const res = this.font.render(code, sizeMode, false);
        const url = res.found ? this.getGlyphDataURL(code, sizeMode, resolvedColor) : null;
        if (url) {
          const img = document.createElement("img");
          img.src = url;
          img.alt = ch;
          img.width = drawW;
          img.height = drawH;
          img.style.cssText = `display:inline-block;vertical-align:-0.18em;image-rendering:${imgRender};margin:0 0.5px;user-select:none;`;
          img.addEventListener("mouseenter", (e) => this.showTooltip(ch, code, res, e.clientX, e.clientY));
          img.addEventListener("mousemove", (e) => this.showTooltip(ch, code, res, e.clientX, e.clientY));
          img.addEventListener("mouseleave", () => this.hideTooltip());
          frag.appendChild(img);
          continue;
        }
      }
      // ASCII / punctuation / space
      const span = document.createElement("span");
      span.textContent = ch;
      span.style.fontFamily = "Consolas, 'Courier New', monospace";
      span.style.fontSize = `${Math.round(drawH * 0.82)}px`;
      frag.appendChild(span);
    }
    container.appendChild(frag);
  }
}

export function defineMzTextElement() {
  if (customElements.get("mz-text")) return;
  class MzTextElement extends HTMLElement {
    static get observedAttributes() {
      return ["text", "px", "color", "mode"];
    }
    connectedCallback() {
      if (!this.hasAttribute("text") && !this._rawText && this.textContent.trim()) {
        this._rawText = this.textContent;
      }
      this.render();
    }
    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }
    setText(t) {
      this._rawText = t;
      this.setAttribute("text", t);
      this.render();
    }
    render() {
      const rt = window.__MINGZHU_RT__;
      if (!rt) return;
      const text = this.hasAttribute("text") ? this.getAttribute("text") : (this._rawText || "");
      const px = this.getAttribute("px") || 18;
      const color = this.getAttribute("color") || "currentColor";
      const modeAttr = this.getAttribute("mode");
      rt.renderStringInto(this, text, {
        px: Number(px),
        color,
        sizeMode: modeAttr !== null ? Number(modeAttr) : undefined,
      });
    }
  }
  customElements.define("mz-text", MzTextElement);
}

export function renderAllMzText() {
  document.querySelectorAll("mz-text").forEach((el) => {
    if (typeof el.render === "function") el.render();
  });
}
