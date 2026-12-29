/**
 * mz-text.js — Zero-System-Chinese-Font Web Component (<mz-text>) & Global Hover DNA Inspector
 *
 * Renders ALL Chinese characters on a webpage using Chu Bong-Foo's Mingzhu SCG.EXE engine
 * (libmingzhu.js) + official cj5_map.json, without relying on any OS Chinese fonts!
 */

import { MingzhuFont } from "./libmingzhu.js";

// Engine codes for characters that cj5_map.json lacks, or lists wrongly (義).
// A leading X selects the next character sharing the same Cangjie code: LN = 鬥, XLN = 冖.
const EXTRA_CODES = {
  "广": "YH", "开": "MT", "匚": "MV", "彡": "HHH",
  "冖": "XLN", "宀": "XIB", "巛": "XVVV", "義": "TGHQI",
};

// Radical components SCG.EXE only draws inside whole characters. SCG draws the body first and
// the head last, so a component is either the finished glyph minus an earlier frame, or that frame itself.
const COMPONENTS = {
  "亻": { code: "OD", minusFrame: 0 },   // 休 - 木
  "氵": { code: "ED", minusFrame: 0 },   // 沐 - 木
  "艹": { code: "TOP", minusFrame: 3 },  // 花 - 化
  "氺": { code: "QKE", frame: 3 },       // body of 泰
};

// Punctuation drawn by SCG.EXE itself (ASCII set, corner brackets, and the dot stroke XI).
const SCG_PUNCT = {
  "：": ":", "，": ",", "；": ";", "！": "!", "？": "?", "（": "(", "）": ")", "＋": "+", "／": "/",
  "「": "YYYAA", "」": "YYYAB", "『": "YYYAC", "』": "YYYAD", "、": "XI", "・": "XI",
};

// Symbols SCG.EXE does not have: simple shapes on the same pixel grid. u = 1 (16 px) or 1.5 (24 px).
const triangle = (x, y, u) => Math.abs(y + 0.5 - 8 * u) <= (1 - x / (8 * u)) * 5 * u;
const DRAWN_SYMBOLS = {
  "。": { w: 6, on: (x, y, u) => { const d = Math.hypot(x - 2 * u, y - 12 * u); return d > 1.1 * u && d <= 2.3 * u; } },
  "—": { w: 14, on: (x, y, u) => y === Math.floor(8 * u) },
  "×": { w: 9, on: (x, y, u) => { const dx = Math.abs(x - Math.floor(4 * u)), dy = Math.abs(y - Math.floor(8 * u)); return dx === dy && dx <= 3 * u; } },
  "■": { w: 8, on: (x, y, u) => y >= 4 * u && y < 12 * u },
  "▶": { w: 8, on: triangle },
  "◀": { w: 8, on: (x, y, u) => triangle(8 * u - 1 - x, y, u) },
};

const GLYPH_STRIDE = 4;
const getPixel = (bmp, x, y) => (bmp[y * GLYPH_STRIDE + (x >> 3)] >> (7 - (x & 7))) & 1;

function makeBitmap(w, h, on) {
  const bmp = new Uint8Array(h * GLYPH_STRIDE);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (on(x, y)) bmp[y * GLYPH_STRIDE + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return bmp;
}

function inkBounds(bmp, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!getPixel(bmp, x, y)) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return { x0, y0, x1, y1 };
}

export class MingzhuRuntime {
  constructor(font, cjMap) {
    this.font = font;
    this.cjMap = cjMap;
    this.imgCache = new Map(); // key: code|sizeMode|color|style -> dataURL
    this.glyphCache = new Map(); // key: char|sizeMode -> glyph
    this.tipOwner = null; // element the tooltip currently describes
    this.globalStyle = "normal";
    this.tooltipEl = null;
    this.hoverEnabled = true;
    this.collisionRank = new Map(); // char -> how many earlier characters share its code
    const seen = new Map();
    for (const [ch, code] of Object.entries(cjMap)) {
      if (!/\p{Script=Han}/u.test(ch)) continue;
      const n = seen.get(code) || 0;
      if (n) this.collisionRank.set(ch, n);
      seen.set(code, n + 1);
    }
    this._initTooltip();
  }

  /**
   * The code that makes SCG.EXE draw exactly this character, or null if it cannot.
   * Usually the Cangjie code itself; characters sharing a code need X prefixes (己 SU, 已 XSU).
   */
  engineCodeFor(ch) {
    const code = EXTRA_CODES[ch]
      || (this.cjMap[ch] && "X".repeat(this.collisionRank.get(ch) || 0) + this.cjMap[ch]);
    if (!code || code.length > 5) return null;
    const res = this.font.render(code, 3, false);
    return res.found && res.bitmap.some((v) => v) ? code : null;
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

  /**
   * Resolve one character to an engine-drawn glyph, or null when it must stay as text (e.g. Latin).
   */
  getGlyph(ch, sizeMode = 3) {
    const key = `${ch}|${sizeMode}`;
    if (this.glyphCache.has(key)) return this.glyphCache.get(key);
    let glyph = null;
    if (SCG_PUNCT[ch] || DRAWN_SYMBOLS[ch]) glyph = this._symbolGlyph(ch, sizeMode);
    else if (COMPONENTS[ch]) glyph = this._componentGlyph(ch, sizeMode);
    else if (/\p{Script=Han}/u.test(ch)) {
      const code = this.engineCodeFor(ch);
      if (code) glyph = { ...this.font.render(code, sizeMode, false), key: code, hasDna: true };
    }
    this.glyphCache.set(key, glyph);
    return glyph;
  }

  _componentGlyph(ch, sizeMode) {
    const { code, frame, minusFrame } = COMPONENTS[ch];
    const res = this.font.render(code, sizeMode, true);
    const { width: w, height: h, frames } = res;
    const part = frame !== undefined
      ? frames[frame]
      : res.bitmap.map((v, i) => v & ~frames[minusFrame][i]);
    const b = inkBounds(part, w, h);
    const dx = Math.floor((w - (b.x1 - b.x0 + 1)) / 2) - b.x0;
    const dy = Math.floor((h - (b.y1 - b.y0 + 1)) / 2) - b.y0;
    const bitmap = makeBitmap(w, h, (x, y) => {
      const sx = x - dx, sy = y - dy;
      return sx >= 0 && sy >= 0 && sx < w && sy < h && getPixel(part, sx, sy);
    });
    return { ...res, bitmap, key: `part:${ch}`, partOf: code, hasDna: true };
  }

  _symbolGlyph(ch, sizeMode) {
    const h = sizeMode === 0 ? 15 : (sizeMode === 1 ? 16 : 24);
    const u = sizeMode <= 1 ? 1 : 1.5;
    const base = { found: true, height: h, stride: GLYPH_STRIDE, key: `sym:${ch}`, hasDna: false };
    const drawn = DRAWN_SYMBOLS[ch];
    if (drawn) {
      const ink = Math.ceil(drawn.w * u);
      return { ...base, width: ink + 2, bitmap: makeBitmap(ink + 2, h, (x, y) => x >= 1 && x <= ink && drawn.on(x - 1, y, u)) };
    }
    const res = this.font.render(SCG_PUNCT[ch], sizeMode, false);
    const b = inkBounds(res.bitmap, res.width, h);
    const inkH = b.y1 - b.y0 + 1;
    let dy = 0;
    if (ch === "・") dy = Math.floor((h - inkH) / 2) - b.y0;
    if (ch === "、") dy = h - inkH - Math.round(2 * u) - b.y0;
    const pad = Math.round(2 * u);
    const width = b.x1 - b.x0 + 1 + pad * 2;
    const bitmap = makeBitmap(width, h, (x, y) => {
      const sx = x - pad + b.x0, sy = y - dy;
      return sx >= 0 && sy >= 0 && sx < res.width && sy < h && getPixel(res.bitmap, sx, sy);
    });
    return { ...base, width, bitmap };
  }

  /** Plain text tooltip, drawn with engine glyphs (replaces the browser's native title popup). */
  showTextTooltip(owner, text, clientX, clientY) {
    if (!this.tooltipEl) return;
    if (this.tipOwner !== owner) {
      this.renderStringInto(this.tooltipEl, text, { px: 14, color: "#e2e8f0" });
      this.tipOwner = owner;
    }
    this._placeTooltip(clientX, clientY);
  }

  _placeTooltip(clientX, clientY) {
    this.tooltipEl.style.display = "block";
    const { offsetWidth: w, offsetHeight: h } = this.tooltipEl;
    this.tooltipEl.style.left = `${Math.max(4, Math.min(clientX + 14, window.innerWidth - w - 8))}px`;
    this.tooltipEl.style.top = `${Math.max(4, Math.min(clientY + 14, window.innerHeight - h - 8))}px`;
  }

  showTooltip(owner, res, clientX, clientY) {
    if (!this.hoverEnabled || !this.tooltipEl) return;
    if (this.tipOwner === owner) { this._placeTooltip(clientX, clientY); return; }
    this.tipOwner = owner;
    const hex = Array.from(res.nbufdat)
      .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
      .join(" ");
    const previewUrl = this._glyphURL(this.getGlyph(owner.alt, 3) || res, 3, "#38bdf8");
    this.tooltipEl.innerHTML = `
      <div style="display:flex;gap:10px;align-items:center;">
        <img src="${previewUrl}" width="48" height="48" style="image-rendering:pixelated;background:#020617;border:1px solid #334155;border-radius:4px;padding:3px;" />
        <div>
          <div style="color:#38bdf8;font-weight:700;font-size:13px;">${res.partOf ? `PART OF: ${res.partOf}` : `CJ5: ${res.code}`}</div>
          <div style="color:#94a3b8;font-size:11px;margin-top:2px;">NBUFDAT (${res.nbufdat.length} B):</div>
          <div style="color:#4ade80;font-size:11px;word-break:break-all;">${hex}</div>
        </div>
      </div>
    `;
    this._placeTooltip(clientX, clientY);
  }

  hideTooltip() {
    this.tipOwner = null;
    if (this.tooltipEl) this.tooltipEl.style.display = "none";
  }

  _glyphURL(res, sizeMode, color) {
    const st = this.globalStyle || "normal";
    const key = `${res.key}|${sizeMode}|${color}|${st}`;
    if (this.imgCache.has(key)) return this.imgCache.get(key);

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
    const scaleX = reqPx <= 17 ? 1 : reqPx / nativeW;
    const drawH = reqPx <= 17 ? nativeH : reqPx;
    const isDownscaled = scaleX < 1 || drawH < nativeH || this.globalStyle === "medium";
    const imgRender = isDownscaled ? "auto" : "pixelated";

    const color = opts.color || "currentColor";
    const resolvedColor = color === "currentColor"
      ? (getComputedStyle(container).color || "#f8fafc")
      : color;

    container.innerHTML = "";
    const frag = document.createDocumentFragment();

    for (const ch of String(text)) {
      const res = this.getGlyph(ch, sizeMode);
      if (res) {
        const img = document.createElement("img");
        img.src = this._glyphURL(res, sizeMode, resolvedColor);
        img.alt = ch;
        img.width = Math.round(res.width * scaleX);
        img.height = drawH;
        img.style.cssText = `display:inline-block;vertical-align:-0.18em;image-rendering:${imgRender};margin:0 0.5px;user-select:none;`;
        if (res.hasDna) {
          img.dataset.dna = "1";
          img.addEventListener("mouseenter", (e) => this.showTooltip(img, res, e.clientX, e.clientY));
          img.addEventListener("mousemove", (e) => this.showTooltip(img, res, e.clientX, e.clientY));
          img.addEventListener("mouseleave", () => this.hideTooltip());
        }
        frag.appendChild(img);
        continue;
      }
      // Latin letters, digits, ASCII punctuation, space
      const span = document.createElement("span");
      span.textContent = ch;
      span.style.fontFamily = "Consolas, 'Courier New', monospace";
      span.style.fontSize = `${Math.round(drawH * 0.82)}px`;
      frag.appendChild(span);
    }
    container.appendChild(frag);
    container.dataset.ready = "1";
    // A replaced glyph never fires mouseleave, so drop a tooltip whose glyph is gone
    if (this.tipOwner && !this.tipOwner.isConnected) this.hideTooltip();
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

/**
 * <mz-select value="a" prefix="..." options="a:Label|b:Label"> — dropdown whose options are engine-drawn.
 * Native <select> popups can only use system fonts. Fires "change"; read the choice from .value.
 */
export function defineMzSelectElement() {
  if (customElements.get("mz-select")) return;
  let openSelect = null;

  class MzSelectElement extends HTMLElement {
    connectedCallback() {
      if (this._btn) return;
      this._options = this.getAttribute("options").split("|").map((o) => {
        const i = o.indexOf(":");
        return { value: o.slice(0, i), label: o.slice(i + 1) };
      });
      this._value = this.getAttribute("value") || this._options[0].value;

      const text = (cls) => {
        const t = document.createElement("mz-text");
        t.className = cls;
        t.setAttribute("px", "13");
        t.setAttribute("color", "#f1f5f9");
        return t;
      };
      const label = this.getAttribute("aria-label") || "";
      this._btn = document.createElement("button");
      this._btn.type = "button";
      this._btn.className = "btn";
      this._btn.setAttribute("aria-haspopup", "listbox");
      this._btn.setAttribute("aria-expanded", "false");
      const prefix = text("mz-select-prefix");
      this._label = text("mz-select-label");
      const arrow = document.createElement("span");
      arrow.className = "mz-select-arrow";
      if (this.hasAttribute("prefix")) {
        this._btn.appendChild(prefix);
        prefix.setAttribute("text", this.getAttribute("prefix"));
      }
      this._btn.append(this._label, arrow);

      this._list = document.createElement("div");
      this._list.className = "mz-select-list";
      this._list.setAttribute("role", "listbox");
      this._list.setAttribute("aria-label", label);
      for (const o of this._options) {
        const row = document.createElement("div");
        row.className = "mz-select-option";
        row.setAttribute("role", "option");
        row.setAttribute("aria-label", o.label);
        const t = text("");
        t.setAttribute("text", o.label);
        row.appendChild(t);
        row.addEventListener("click", () => { this._pick(o.value); this.close(); });
        row.addEventListener("mouseenter", () => this._setActive(this._options.indexOf(o)));
        this._list.appendChild(row);
      }
      this.append(this._btn, this._list);
      this._btn.addEventListener("click", () => (openSelect === this ? this.close() : this.open()));
      this.addEventListener("keydown", (e) => this._onKey(e));
      this._sync();
    }

    get value() { return this._value; }
    set value(v) { this._value = String(v); this._sync(); }

    _sync() {
      const cur = this._options.find((o) => o.value === this._value);
      this._label.setAttribute("text", cur ? cur.label : "");
      this._btn.setAttribute("aria-label", `${this.getAttribute("aria-label") || ""} ${cur ? cur.label : ""}`.trim());
      [...this._list.children].forEach((row, i) =>
        row.setAttribute("aria-selected", String(this._options[i].value === this._value)));
    }

    _setActive(i) {
      this._active = i;
      [...this._list.children].forEach((row, n) => row.classList.toggle("active", n === i));
    }

    _pick(v) {
      if (v === this._value) return;
      this.value = v;
      this.dispatchEvent(new Event("change", { bubbles: true }));
    }

    open() {
      if (openSelect) openSelect.close();
      openSelect = this;
      this._list.classList.add("open");
      this._btn.setAttribute("aria-expanded", "true");
      this._setActive(this._options.findIndex((o) => o.value === this._value));
      const r = this._btn.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = this._list;
      const below = r.bottom + 4;
      this._list.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - w - 4))}px`;
      this._list.style.top = `${below + h <= window.innerHeight ? below : Math.max(4, r.top - h - 4)}px`;
    }

    close() {
      if (openSelect === this) openSelect = null;
      this._list.classList.remove("open");
      this._btn.setAttribute("aria-expanded", "false");
      window.__MINGZHU_RT__?.hideTooltip();
    }

    _onKey(e) {
      const isOpen = openSelect === this;
      const n = this._options.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!isOpen) this.open();
        else this._setActive((this._active + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
      } else if (isOpen && (e.key === "Enter" || e.key === " ")) {
        this._pick(this._options[this._active].value);
        this.close();
      } else if (isOpen && e.key === "Escape") {
        this.close();
      } else {
        if (isOpen && e.key === "Tab") this.close();
        return; // everything else still reaches the page's own shortcuts
      }
      e.preventDefault();
      e.stopPropagation();
    }
  }
  customElements.define("mz-select", MzSelectElement);

  document.addEventListener("pointerdown", (e) => {
    if (openSelect && !openSelect.contains(e.target)) openSelect.close();
  });
  window.addEventListener("resize", () => openSelect?.close());
}

export function renderAllMzText() {
  document.querySelectorAll("mz-text").forEach((el) => {
    if (typeof el.render === "function") el.render();
  });
}
