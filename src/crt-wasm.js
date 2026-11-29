/**
 * WebAssembly CRT Post-Processing Engine (with pure-JS fallback).
 * Applies per-pixel CRT barrel curvature, RGB chromatic aberration,
 * phosphor scanlines, and edge vignette on Canvas ImageData.
 */

let wasmExports = null;
let wasmMemory = null;
let wasmReady = false;
let wasmInitPromise = null;

export function isWasmActive() {
  return wasmReady;
}

export async function initCrtWasm() {
  if (wasmInitPromise) return wasmInitPromise;
  wasmInitPromise = (async () => {
    if (typeof WebAssembly === 'undefined') return false;
    try {
      wasmMemory = new WebAssembly.Memory({ initial: 32 }); // 2 MB initial
      const imports = { env: { memory: wasmMemory } };
      const wasmUrl = new URL('./wasm/crt-fx.wasm', import.meta.url);

      let result;
      if (WebAssembly.instantiateStreaming) {
        try {
          const resp = await fetch(wasmUrl);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const contentType = resp.headers.get('content-type') || '';
          if (contentType.includes('application/wasm')) {
            result = await WebAssembly.instantiateStreaming(resp, imports);
          } else {
            const bytes = await resp.arrayBuffer();
            result = await WebAssembly.instantiate(bytes, imports);
          }
        } catch {
          const resp = await fetch(wasmUrl);
          const bytes = await resp.arrayBuffer();
          result = await WebAssembly.instantiate(bytes, imports);
        }
      } else {
        const resp = await fetch(wasmUrl);
        const bytes = await resp.arrayBuffer();
        result = await WebAssembly.instantiate(bytes, imports);
      }

      wasmExports = result.instance.exports;
      wasmReady = typeof wasmExports.crt_process === 'function';
      return wasmReady;
    } catch (err) {
      console.warn('CRT WASM unavailable, using JS fallback:', err);
      wasmReady = false;
      return false;
    }
  })();
  return wasmInitPromise;
}

function ensureMemory(byteLength) {
  const neededBytes = byteLength * 2 + 4096;
  const currentBytes = wasmMemory.buffer.byteLength;
  if (neededBytes > currentBytes) {
    const pagesToGrow = Math.ceil((neededBytes - currentBytes) / 65536);
    wasmMemory.grow(pagesToGrow);
  }
}

export function applyCrtEffectJS(srcData, width, height, opts) {
  const { curvature = 0.08, scanlines = 0.18, aberration = 1.1, vignette = 0.35 } = opts;
  const out = new Uint8ClampedArray(srcData.length);
  const maxX = width - 1;
  const maxY = height - 1;

  let dstIdx = 0;
  for (let y = 0; y < height; y++) {
    const ny = ((y + 0.5) / height) * 2 - 1;
    const scanMul = (y & 1) ? 1 - scanlines : 1;
    for (let x = 0; x < width; x++) {
      const nx = ((x + 0.5) / width) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const k = 1 + curvature * r2;
      const ux = nx * k;
      const uy = ny * k;
      const edge = Math.max(Math.abs(ux), Math.abs(uy));

      if (edge > 1.0) {
        out[dstIdx] = 3;
        out[dstIdx + 1] = 7;
        out[dstIdx + 2] = 6;
        out[dstIdx + 3] = 255;
      } else {
        const fSx = (ux * 0.5 + 0.5) * width;
        let sx = fSx | 0;
        let sy = ((uy * 0.5 + 0.5) * height) | 0;
        let sxR = (fSx - aberration) | 0;
        let sxB = (fSx + aberration) | 0;

        if (sx < 0) sx = 0; else if (sx > maxX) sx = maxX;
        if (sxR < 0) sxR = 0; else if (sxR > maxX) sxR = maxX;
        if (sxB < 0) sxB = 0; else if (sxB > maxX) sxB = maxX;
        if (sy < 0) sy = 0; else if (sy > maxY) sy = maxY;

        const rowOff = sy * width;
        let mult = scanMul * Math.max(0.25, 1 - vignette * r2 * 0.42);
        if (edge > 0.965) {
          mult *= Math.max(0, (1 - edge) / 0.035);
        }

        out[dstIdx] = srcData[(rowOff + sxR) * 4] * mult;
        out[dstIdx + 1] = srcData[(rowOff + sx) * 4 + 1] * mult;
        out[dstIdx + 2] = srcData[(rowOff + sxB) * 4 + 2] * mult;
        out[dstIdx + 3] = 255;
      }
      dstIdx += 4;
    }
  }
  return out;
}

/**
 * Applies CRT post-processing in-place on a 2D canvas context.
 * Returns { engine: 'wasm' | 'js', ms: number }.
 */
export function applyCrtToCanvas(ctx, width, height, opts = {}) {
  const {
    curvature = 0.075,
    scanlines = 0.16,
    aberration = 1.0,
    vignette = 0.34,
    forceJS = false,
  } = opts;

  const t0 = performance.now();
  const imgData = ctx.getImageData(0, 0, width, height);
  const src = imgData.data;

  if (wasmReady && !forceJS) {
    const byteLen = src.byteLength;
    ensureMemory(byteLen);
    const dstOffset = byteLen;
    const memView = new Uint8Array(wasmMemory.buffer);
    memView.set(src, 0);

    wasmExports.crt_process(
      0,
      dstOffset,
      width,
      height,
      curvature,
      scanlines,
      aberration,
      vignette
    );

    const outView = new Uint8ClampedArray(wasmMemory.buffer, dstOffset, byteLen);
    imgData.data.set(outView);
    ctx.putImageData(imgData, 0, 0);
    return { engine: 'wasm', ms: performance.now() - t0 };
  }

  const out = applyCrtEffectJS(src, width, height, {
    curvature,
    scanlines,
    aberration,
    vignette,
  });
  imgData.data.set(out);
  ctx.putImageData(imgData, 0, 0);
  return { engine: 'js', ms: performance.now() - t0 };
}
