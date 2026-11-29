/**
 * Lightweight Canvas2D-to-SVG Vector Context.
 * Records every Canvas2D vector call from renderer.js and icons.js into a
 * 100% faithful, self-contained vector SVG — preserving all isometric 3D icons,
 * glowing holographic tunnels, orthogonal arrows, grids, zones, and chrome.
 */

const fmt = (n) => (Math.abs(n) < 1e-4 ? '0' : Number(n.toFixed(2)).toString());

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

class SvgRadialGradient {
  constructor(id, x0, y0, r0, x1, y1, r1) {
    this.id = id;
    this.x0 = x0;
    this.y0 = y0;
    this.r0 = r0;
    this.x1 = x1;
    this.y1 = y1;
    this.r1 = r1;
    this.stops = [];
  }
  addColorStop(offset, color) {
    this.stops.push({ offset, color });
  }
  toDef() {
    const stops = this.stops
      .map((s) => `<stop offset="${fmt(s.offset * 100)}%" stop-color="${esc(s.color)}"/>`)
      .join('');
    return `<radialGradient id="${this.id}" gradientUnits="userSpaceOnUse" cx="${fmt(this.x1)}" cy="${fmt(this.y1)}" r="${fmt(this.r1)}" fx="${fmt(this.x0)}" fy="${fmt(this.y0)}">${stops}</radialGradient>`;
  }
}

export class SvgCanvasContext {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this._defs = [];
    this._elements = [];
    this._filterCache = new Map();
    this._gradCounter = 0;

    // Offscreen canvas for exact browser font measurement (with Node fallback)
    this._measureCtx =
      typeof document !== 'undefined'
        ? document.createElement('canvas').getContext('2d')
        : null;

    this._state = {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      lineDash: [],
      font: '14px monospace',
      textAlign: 'start',
      textBaseline: 'alphabetic',
      shadowColor: 'transparent',
      shadowBlur: 0,
      transforms: [],
    };
    this._stack = [];
    this._path = [];
  }

  // ---- Style getters/setters ----
  get fillStyle() { return this._state.fillStyle; }
  set fillStyle(v) { this._state.fillStyle = v; }

  get strokeStyle() { return this._state.strokeStyle; }
  set strokeStyle(v) { this._state.strokeStyle = v; }

  get lineWidth() { return this._state.lineWidth; }
  set lineWidth(v) { this._state.lineWidth = v; }

  get lineCap() { return this._state.lineCap; }
  set lineCap(v) { this._state.lineCap = v; }

  get lineJoin() { return this._state.lineJoin; }
  set lineJoin(v) { this._state.lineJoin = v; }

  get font() { return this._state.font; }
  set font(v) { this._state.font = v; }

  get textAlign() { return this._state.textAlign; }
  set textAlign(v) { this._state.textAlign = v; }

  get textBaseline() { return this._state.textBaseline; }
  set textBaseline(v) { this._state.textBaseline = v; }

  get shadowColor() { return this._state.shadowColor; }
  set shadowColor(v) { this._state.shadowColor = v; }

  get shadowBlur() { return this._state.shadowBlur; }
  set shadowBlur(v) { this._state.shadowBlur = v; }

  setLineDash(dash) {
    this._state.lineDash = Array.isArray(dash) ? [...dash] : [];
  }

  // ---- State & Transforms ----
  save() {
    this._stack.push({
      ...this._state,
      lineDash: [...this._state.lineDash],
      transforms: [...this._state.transforms],
    });
  }

  restore() {
    if (this._stack.length) {
      this._state = this._stack.pop();
    }
  }

  translate(x, y) {
    if (x !== 0 || y !== 0) {
      this._state.transforms.push(`translate(${fmt(x)},${fmt(y)})`);
    }
  }

  scale(sx, sy = sx) {
    if (sx !== 1 || sy !== 1) {
      this._state.transforms.push(`scale(${fmt(sx)},${fmt(sy)})`);
    }
  }

  rotate(rad) {
    if (rad !== 0) {
      this._state.transforms.push(`rotate(${fmt((rad * 180) / Math.PI)})`);
    }
  }

  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    const grad = new SvgRadialGradient(`rg${++this._gradCounter}`, x0, y0, r0, x1, y1, r1);
    this._defs.push(grad);
    return grad;
  }

  // ---- Paths ----
  beginPath() {
    this._path = [];
  }

  moveTo(x, y) {
    this._path.push(`M${fmt(x)} ${fmt(y)}`);
  }

  lineTo(x, y) {
    this._path.push(`${this._path.length ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`);
  }

  quadraticCurveTo(cpx, cpy, x, y) {
    this._path.push(`Q${fmt(cpx)} ${fmt(cpy)} ${fmt(x)} ${fmt(y)}`);
  }

  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    this._path.push(`C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(x)} ${fmt(y)}`);
  }

  closePath() {
    this._path.push('Z');
  }

  arc(x, y, r, startAngle, endAngle, ccw = false) {
    this.ellipse(x, y, r, r, 0, startAngle, endAngle, ccw);
  }

  ellipse(cx, cy, rx, ry, rotation, startAngle, endAngle, ccw = false) {
    if (rx <= 0 || ry <= 0) return;
    let delta = endAngle - startAngle;
    const tau = Math.PI * 2;

    if (!ccw) {
      if (delta >= tau) delta = tau;
      else {
        while (delta < 0) delta += tau;
      }
    } else {
      if (delta <= -tau) delta = -tau;
      else {
        while (delta > 0) delta -= tau;
      }
    }

    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    const pt = (ang) => {
      const lx = Math.cos(ang) * rx;
      const ly = Math.sin(ang) * ry;
      return [cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR];
    };

    const [sx, sy] = pt(startAngle);
    this._path.push(`${this._path.length ? 'L' : 'M'}${fmt(sx)} ${fmt(sy)}`);

    const rotDeg = (rotation * 180) / Math.PI;
    const sweep = ccw ? 0 : 1;

    // Split full or nearly-full ellipse into two 180° SVG arcs
    if (Math.abs(delta) >= tau - 1e-4) {
      const mid = startAngle + (ccw ? -Math.PI : Math.PI);
      const [mx, my] = pt(mid);
      const [ex, ey] = pt(startAngle + (ccw ? -tau : tau));
      this._path.push(`A${fmt(rx)} ${fmt(ry)} ${fmt(rotDeg)} 0 ${sweep} ${fmt(mx)} ${fmt(my)}`);
      this._path.push(`A${fmt(rx)} ${fmt(ry)} ${fmt(rotDeg)} 0 ${sweep} ${fmt(ex)} ${fmt(ey)}`);
    } else if (Math.abs(delta) > 1e-5) {
      const [ex, ey] = pt(startAngle + delta);
      const largeArc = Math.abs(delta) > Math.PI ? 1 : 0;
      this._path.push(`A${fmt(rx)} ${fmt(ry)} ${fmt(rotDeg)} ${largeArc} ${sweep} ${fmt(ex)} ${fmt(ey)}`);
    }
  }

  roundRect(x, y, w, h, radii = 0) {
    const rVal = Array.isArray(radii) ? radii[0] : radii;
    const r = Math.max(0, Math.min(rVal || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    if (r === 0) {
      this.moveTo(x, y);
      this.lineTo(x + w, y);
      this.lineTo(x + w, y + h);
      this.lineTo(x, y + h);
      this.closePath();
      return;
    }
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
  }

  // ---- Internal helpers ----
  _resolvePaint(style) {
    if (style instanceof SvgRadialGradient) return `url(#${style.id})`;
    if (!style || style === 'transparent') return 'none';
    return esc(style);
  }

  _transformAttr() {
    if (!this._state.transforms.length) return '';
    return ` transform="${this._state.transforms.join(' ')}"`;
  }

  _filterAttr() {
    const blur = this._state.shadowBlur;
    const col = this._state.shadowColor;
    if (!blur || blur <= 0 || !col || col === 'transparent') return '';
    const std = Number((blur * 0.42).toFixed(2));
    const key = `${col}|${std}`;
    let id = this._filterCache.get(key);
    if (!id) {
      id = `f${this._filterCache.size + 1}`;
      this._filterCache.set(key, id);
      this._defs.push(
        `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="0" stdDeviation="${std}" flood-color="${esc(col)}" flood-opacity="0.72"/></filter>`
      );
    }
    return ` filter="url(#${id})"`;
  }

  _strokeAttrs() {
    const parts = [
      `stroke="${this._resolvePaint(this._state.strokeStyle)}"`,
      `stroke-width="${fmt(this._state.lineWidth)}"`,
    ];
    if (this._state.lineCap !== 'butt') parts.push(`stroke-linecap="${this._state.lineCap}"`);
    if (this._state.lineJoin !== 'miter') parts.push(`stroke-linejoin="${this._state.lineJoin}"`);
    if (this._state.lineDash.length) {
      parts.push(`stroke-dasharray="${this._state.lineDash.map(fmt).join(',')}"`);
    }
    return parts.join(' ');
  }

  // ---- Painting ----
  fill() {
    if (!this._path.length) return;
    const paint = this._resolvePaint(this._state.fillStyle);
    if (paint === 'none') return;
    this._elements.push(
      `<path d="${this._path.join(' ')}" fill="${paint}" stroke="none"${this._transformAttr()}${this._filterAttr()}/>`
    );
  }

  stroke() {
    if (!this._path.length) return;
    const paint = this._resolvePaint(this._state.strokeStyle);
    if (paint === 'none') return;
    this._elements.push(
      `<path d="${this._path.join(' ')}" fill="none" ${this._strokeAttrs()}${this._transformAttr()}${this._filterAttr()}/>`
    );
  }

  fillRect(x, y, w, h) {
    const paint = this._resolvePaint(this._state.fillStyle);
    if (paint === 'none') return;
    this._elements.push(
      `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${paint}"${this._transformAttr()}${this._filterAttr()}/>`
    );
  }

  strokeRect(x, y, w, h) {
    const paint = this._resolvePaint(this._state.strokeStyle);
    if (paint === 'none') return;
    this._elements.push(
      `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="none" ${this._strokeAttrs()}${this._transformAttr()}${this._filterAttr()}/>`
    );
  }

  _parseFont() {
    const m = String(this._state.font).match(/(?:(bold|\d{3})\s+)?(\d+(?:\.\d+)?)px\s+(.+)/i);
    return {
      weight: m?.[1] || '400',
      size: m ? Number(m[2]) : 14,
      family: m?.[3] || 'monospace',
    };
  }

  measureText(text) {
    if (this._measureCtx) {
      this._measureCtx.font = this._state.font;
      return this._measureCtx.measureText(String(text));
    }
    const { size } = this._parseFont();
    return { width: String(text).length * size * 0.602 };
  }

  fillText(text, x, y) {
    const str = String(text ?? '');
    if (!str) return;
    const paint = this._resolvePaint(this._state.fillStyle);
    if (paint === 'none') return;

    const { weight, size } = this._parseFont();
    const anchorMap = { left: 'start', start: 'start', center: 'middle', right: 'end', end: 'end' };
    const anchor = anchorMap[this._state.textAlign] || 'start';

    // Use dy offsets instead of dominant-baseline for universal SVG viewer compatibility
    let dy = 0;
    if (this._state.textBaseline === 'top') dy = size * 0.82;
    else if (this._state.textBaseline === 'middle') dy = size * 0.34;
    else if (this._state.textBaseline === 'bottom') dy = -size * 0.16;

    this._elements.push(
      `<text x="${fmt(x)}" y="${fmt(y + dy)}" fill="${paint}" font-family="Cascadia Mono, Consolas, Menlo, monospace" font-size="${fmt(size)}" font-weight="${weight}" text-anchor="${anchor}" xml:space="preserve"${this._transformAttr()}${this._filterAttr()}>${esc(str)}</text>`
    );
  }

  // ---- Final SVG assembly ----
  toSVG({ scanlines = 0.14 } = {}) {
    const defsOut = this._defs.map((d) => (typeof d === 'string' ? d : d.toDef()));
    if (scanlines > 0) {
      const alpha = Math.min(0.45, Math.max(0.05, scanlines * 0.9)).toFixed(2);
      defsOut.push(
        `<pattern id="crt-scanlines" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="rgba(0,0,0,${alpha})"/></pattern>`
      );
    }

    const lines = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}">`,
      `<defs>`,
      ...defsOut,
      `</defs>`,
      ...this._elements,
    ];
    if (scanlines > 0) {
      lines.push(`<rect width="${this.width}" height="${this.height}" fill="url(#crt-scanlines)" pointer-events="none"/>`);
    }
    lines.push(`</svg>`);
    return lines.join('\n');
  }
}
