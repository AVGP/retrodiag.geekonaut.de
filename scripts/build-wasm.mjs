/**
 * Zero-dependency WebAssembly binary builder for crt-fx.wasm.
 * Emits a compact (~700 byte) WASM module implementing per-pixel CRT
 * barrel distortion, RGB chromatic aberration, scanlines, and vignette.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'src', 'wasm');
fs.mkdirSync(outDir, { recursive: true });

// LEB128 encoders
function uleb(v) {
  const out = [];
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
  return out;
}

function sleb(v) {
  const out = [];
  let more = true;
  while (more) {
    let b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
      more = false;
    } else {
      b |= 0x80;
    }
    out.push(b);
  }
  return out;
}

function f32Bytes(val) {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, val, true);
  return Array.from(new Uint8Array(buf));
}

function section(id, payload) {
  return [id, ...uleb(payload.length), ...payload];
}

function str(s) {
  const bytes = Array.from(Buffer.from(s, 'utf8'));
  return [...uleb(bytes.length), ...bytes];
}

// WASM types & opcodes
const I32 = 0x7f;
const F32 = 0x7d;
const VOID = 0x40;

const OP = {
  block: 0x02,
  loop: 0x03,
  if: 0x04,
  else: 0x05,
  end: 0x0b,
  br: 0x0c,
  br_if: 0x0d,
  local_get: 0x20,
  local_set: 0x21,
  local_tee: 0x22,
  i32_load8_u: 0x2d,
  i32_store8: 0x3a,
  i32_const: 0x41,
  f32_const: 0x43,
  i32_lt_s: 0x48,
  i32_gt_s: 0x4a,
  i32_ge_s: 0x4e,
  f32_lt: 0x5d,
  f32_gt: 0x5e,
  i32_add: 0x6a,
  i32_sub: 0x6b,
  i32_mul: 0x6c,
  i32_and: 0x71,
  i32_shl: 0x74,
  f32_abs: 0x8b,
  f32_add: 0x92,
  f32_sub: 0x93,
  f32_mul: 0x94,
  f32_div: 0x95,
  f32_min: 0x96,
  f32_max: 0x97,
  i32_trunc_f32_s: 0xa8,
  f32_convert_i32_s: 0xb2,
  f32_convert_i32_u: 0xb3,
};

const get = (idx) => [OP.local_get, ...uleb(idx)];
const set = (idx) => [OP.local_set, ...uleb(idx)];
const tee = (idx) => [OP.local_tee, ...uleb(idx)];
const i32c = (v) => [OP.i32_const, ...sleb(v)];
const f32c = (v) => [OP.f32_const, ...f32Bytes(v)];
const load8u = (offset = 0) => [OP.i32_load8_u, 0x00, ...uleb(offset)];
const store8 = (offset = 0) => [OP.i32_store8, 0x00, ...uleb(offset)];

/*
 * Function: crt_process(
 *   0: src i32,
 *   1: dst i32,
 *   2: width i32,
 *   3: height i32,
 *   4: curvature f32,
 *   5: scanlines f32,
 *   6: aberration f32,
 *   7: vignette f32
 * )
 *
 * Locals (i32):
 *   8:  x
 *   9:  y
 *   10: dstIdx
 *   11: sx
 *   12: sy
 *   13: sxR
 *   14: sxB
 *   15: maxX (width - 1)
 *   16: maxY (height - 1)
 *   17: rowOff (sy * width)
 *
 * Locals (f32):
 *   18: fw (float width)
 *   19: fh (float height)
 *   20: nx
 *   21: ny
 *   22: r2
 *   23: ux
 *   24: uy
 *   25: k
 *   26: mult (combined scanline * vignette * bezel feather)
 *   27: scanMul
 *   28: edge
 *   29: fSx
 */

const P_SRC = 0, P_DST = 1, P_W = 2, P_H = 3, P_CURV = 4, P_SCAN = 5, P_ABER = 6, P_VIG = 7;
const L_X = 8, L_Y = 9, L_DIDX = 10, L_SX = 11, L_SY = 12, L_SXR = 13, L_SXB = 14, L_MAXX = 15, L_MAXY = 16, L_ROWOFF = 17;
const L_FW = 18, L_FH = 19, L_NX = 20, L_NY = 21, L_R2 = 22, L_UX = 23, L_UY = 24, L_K = 25, L_MULT = 26, L_SCANM = 27, L_EDGE = 28, L_FSX = 29;

function clampInt(localIdx, maxLocal) {
  return [
    // if (local < 0) local = 0
    ...get(localIdx), ...i32c(0), OP.i32_lt_s,
    OP.if, VOID,
      ...i32c(0), ...set(localIdx),
    OP.end,
    // if (local > maxLocal) local = maxLocal
    ...get(localIdx), ...get(maxLocal), OP.i32_gt_s,
    OP.if, VOID,
      ...get(maxLocal), ...set(localIdx),
    OP.end,
  ];
}

function storeScaledChannel(srcOffset, dstOffset, sxLocal) {
  return [
    ...get(L_DIDX),
    // load byte at src + ((rowOff + sxLocal) << 2) + srcOffset
    ...get(P_SRC),
    ...get(L_ROWOFF), ...get(sxLocal), OP.i32_add, ...i32c(2), OP.i32_shl,
    OP.i32_add,
    ...load8u(srcOffset),
    OP.f32_convert_i32_u,
    ...get(L_MULT),
    OP.f32_mul,
    ...f32c(255.0),
    OP.f32_min,
    ...f32c(0.0),
    OP.f32_max,
    OP.i32_trunc_f32_s,
    ...store8(dstOffset),
  ];
}

const body = [
  // Local declarations: 10 i32, 12 f32
  2,
  10, I32,
  12, F32,

  // maxX = width - 1; maxY = height - 1
  ...get(P_W), ...i32c(1), OP.i32_sub, ...set(L_MAXX),
  ...get(P_H), ...i32c(1), OP.i32_sub, ...set(L_MAXY),

  // fw = float(width); fh = float(height)
  ...get(P_W), OP.f32_convert_i32_s, ...set(L_FW),
  ...get(P_H), OP.f32_convert_i32_s, ...set(L_FH),

  // dstIdx = dst; y = 0
  ...get(P_DST), ...set(L_DIDX),
  ...i32c(0), ...set(L_Y),

  // outer loop y: 0 .. height - 1
  OP.block, VOID,
    OP.loop, VOID,
      ...get(L_Y), ...get(P_H), OP.i32_ge_s,
      OP.br_if, 1,

      // ny = ((y + 0.5) / fh) * 2.0 - 1.0
      ...get(L_Y), OP.f32_convert_i32_s, ...f32c(0.5), OP.f32_add,
      ...get(L_FH), OP.f32_div,
      ...f32c(2.0), OP.f32_mul,
      ...f32c(1.0), OP.f32_sub,
      ...set(L_NY),

      // scanMul = (y & 1) ? (1.0 - scanlines) : 1.0
      ...get(L_Y), ...i32c(1), OP.i32_and,
      OP.if, VOID,
        ...f32c(1.0), ...get(P_SCAN), OP.f32_sub, ...set(L_SCANM),
      OP.else,
        ...f32c(1.0), ...set(L_SCANM),
      OP.end,

      // x = 0
      ...i32c(0), ...set(L_X),

      // inner loop x: 0 .. width - 1
      OP.block, VOID,
        OP.loop, VOID,
          ...get(L_X), ...get(P_W), OP.i32_ge_s,
          OP.br_if, 1,

          // nx = ((x + 0.5) / fw) * 2.0 - 1.0
          ...get(L_X), OP.f32_convert_i32_s, ...f32c(0.5), OP.f32_add,
          ...get(L_FW), OP.f32_div,
          ...f32c(2.0), OP.f32_mul,
          ...f32c(1.0), OP.f32_sub,
          ...set(L_NX),

          // r2 = nx*nx + ny*ny
          ...get(L_NX), ...get(L_NX), OP.f32_mul,
          ...get(L_NY), ...get(L_NY), OP.f32_mul,
          OP.f32_add,
          ...tee(L_R2),

          // k = 1.0 + curvature * r2
          ...get(P_CURV), OP.f32_mul,
          ...f32c(1.0), OP.f32_add,
          ...set(L_K),

          // ux = nx * k; uy = ny * k
          ...get(L_NX), ...get(L_K), OP.f32_mul, ...set(L_UX),
          ...get(L_NY), ...get(L_K), OP.f32_mul, ...set(L_UY),

          // edge = max(abs(ux), abs(uy))
          ...get(L_UX), OP.f32_abs,
          ...get(L_UY), OP.f32_abs,
          OP.f32_max,
          ...tee(L_EDGE),

          // if (edge > 1.0) -> outside CRT glass: write dark bezel pixel (3, 7, 6, 255)
          ...f32c(1.0), OP.f32_gt,
          OP.if, VOID,
            ...get(L_DIDX), ...i32c(3), ...store8(0),
            ...get(L_DIDX), ...i32c(7), ...store8(1),
            ...get(L_DIDX), ...i32c(6), ...store8(2),
            ...get(L_DIDX), ...i32c(255), ...store8(3),
          OP.else,
            // fSx = (ux * 0.5 + 0.5) * fw
            ...get(L_UX), ...f32c(0.5), OP.f32_mul, ...f32c(0.5), OP.f32_add,
            ...get(L_FW), OP.f32_mul,
            ...tee(L_FSX),
            OP.i32_trunc_f32_s, ...set(L_SX),

            // sy = int((uy * 0.5 + 0.5) * fh)
            ...get(L_UY), ...f32c(0.5), OP.f32_mul, ...f32c(0.5), OP.f32_add,
            ...get(L_FH), OP.f32_mul,
            OP.i32_trunc_f32_s, ...set(L_SY),

            // sxR = int(fSx - aberration); sxB = int(fSx + aberration)
            ...get(L_FSX), ...get(P_ABER), OP.f32_sub, OP.i32_trunc_f32_s, ...set(L_SXR),
            ...get(L_FSX), ...get(P_ABER), OP.f32_add, OP.i32_trunc_f32_s, ...set(L_SXB),

            ...clampInt(L_SX, L_MAXX),
            ...clampInt(L_SXR, L_MAXX),
            ...clampInt(L_SXB, L_MAXX),
            ...clampInt(L_SY, L_MAXY),

            // rowOff = sy * width
            ...get(L_SY), ...get(P_W), OP.i32_mul, ...set(L_ROWOFF),

            // mult = scanMul * max(0.25, 1.0 - vignette * r2 * 0.42)
            ...f32c(1.0),
            ...get(P_VIG), ...get(L_R2), OP.f32_mul, ...f32c(0.42), OP.f32_mul,
            OP.f32_sub,
            ...f32c(0.25), OP.f32_max,
            ...get(L_SCANM), OP.f32_mul,
            ...set(L_MULT),

            // Smooth bezel feathering when edge > 0.965
            ...get(L_EDGE), ...f32c(0.965), OP.f32_gt,
            OP.if, VOID,
              // mult *= max(0.0, (1.0 - edge) / 0.035)
              ...get(L_MULT),
              ...f32c(1.0), ...get(L_EDGE), OP.f32_sub, ...f32c(0.035), OP.f32_div,
              ...f32c(0.0), OP.f32_max,
              OP.f32_mul,
              ...set(L_MULT),
            OP.end,

            ...storeScaledChannel(0, 0, L_SXR),
            ...storeScaledChannel(1, 1, L_SX),
            ...storeScaledChannel(2, 2, L_SXB),
            ...get(L_DIDX), ...i32c(255), ...store8(3),
          OP.end,

          // dstIdx += 4; x += 1
          ...get(L_DIDX), ...i32c(4), OP.i32_add, ...set(L_DIDX),
          ...get(L_X), ...i32c(1), OP.i32_add, ...set(L_X),
          OP.br, 0,
        OP.end,
      OP.end,

      // y += 1
      ...get(L_Y), ...i32c(1), OP.i32_add, ...set(L_Y),
      OP.br, 0,
    OP.end,
  OP.end,

  OP.end,
];

// Build sections
const typeSection = section(1, [
  1, // 1 type
  0x60, // func
  8, I32, I32, I32, I32, F32, F32, F32, F32, // params
  0, // results
]);

// Import memory from JS ("env", "memory", min=1 page)
const importSection = section(2, [
  1,
  ...str('env'),
  ...str('memory'),
  0x02, // memory
  0x00, // flags: no max
  ...uleb(1), // initial 1 page (JS grows as needed)
]);

const funcSection = section(3, [
  1, // 1 function
  0, // type 0
]);

const exportSection = section(7, [
  1,
  ...str('crt_process'),
  0x00, // func
  0,    // func index 0
]);

const codeSection = section(10, [
  1,
  ...uleb(body.length),
  ...body,
]);

const wasmBytes = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, // \0asm
  0x01, 0x00, 0x00, 0x00, // version 1
  ...typeSection,
  ...importSection,
  ...funcSection,
  ...exportSection,
  ...codeSection,
]);

if (!WebAssembly.validate(wasmBytes)) {
  throw new Error('Generated WASM module failed WebAssembly.validate()!');
}

const outPath = path.join(outDir, 'crt-fx.wasm');
fs.writeFileSync(outPath, wasmBytes);
console.log(`Built ${outPath} (${wasmBytes.length} bytes) — WebAssembly.validate() PASSED!`);

// Quick smoke test
const mem = new WebAssembly.Memory({ initial: 2 });
const { instance } = await WebAssembly.instantiate(wasmBytes, { env: { memory: mem } });
const buf = new Uint8Array(mem.buffer);
// Fill 4x4 white test image at offset 0
for (let i = 0; i < 4 * 4 * 4; i++) buf[i] = 255;
instance.exports.crt_process(0, 64, 4, 4, 0.12, 0.25, 1.0, 0.35);
const centerPixel = Array.from(buf.slice(64 + (1 * 4 + 1) * 4, 64 + (1 * 4 + 1) * 4 + 4));
console.log('Smoke test center pixel:', centerPixel);
if (centerPixel[3] !== 255 || centerPixel[1] === 0) {
  throw new Error('Unexpected smoke test output!');
}
