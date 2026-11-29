/**
 * Automated Speed, 3G Payload Size, WASM vs JS Kernel, and DSL Round-Trip Test Suite.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { applyCrtEffectJS } from '../src/crt-wasm.js';
import { TEMPLATES } from '../src/templates.js';
import { diagramToDSL, parseDSL } from '../src/dsl.js';
import { exportDiagramSVG } from '../src/renderer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const FILES = [
  'index.html',
  'styles.css',
  'manifest.json',
  'sw.js',
  'src/app.js',
  'src/icons.js',
  'src/renderer.js',
  'src/svg-context.js',
  'src/templates.js',
  'src/dsl.js',
  'src/crt-wasm.js',
  'src/wasm/crt-fx.wasm',
];

console.log('=== 1. CLIENT-SIDE PAYLOAD & 3G TRANSFER ESTIMATE ===');
let totalRaw = 0;
let totalGzip = 0;
for (const rel of FILES) {
  const buf = fs.readFileSync(path.join(root, rel));
  const gz = zlib.gzipSync(buf, { level: 9 });
  totalRaw += buf.length;
  totalGzip += gz.length;
  console.log(`  ${rel.padEnd(24)} raw: ${String(buf.length).padStart(6)} B | gzip: ${String(gz.length).padStart(5)} B`);
}
console.log(`  ${'TOTAL'.padEnd(24)} raw: ${String(totalRaw).padStart(6)} B (${(totalRaw / 1024).toFixed(1)} KB) | gzip: ${String(totalGzip).padStart(5)} B (${(totalGzip / 1024).toFixed(1)} KB)`);

const slow3gMs = (totalGzip * 8 / 400_000) * 1000;
const fast3gMs = (totalGzip * 8 / 1_600_000) * 1000;
console.log(`  Slow 3G (400 kbps) transfer time: ~${slow3gMs.toFixed(0)} ms (+1-2 RTT)`);
console.log(`  Fast 3G (1.6 Mbps) transfer time: ~${fast3gMs.toFixed(0)} ms (+1-2 RTT)`);

console.log('\n=== 2. WASM vs JS CRT POST-PROCESSING BENCHMARK ===');
const wasmBytes = fs.readFileSync(path.join(root, 'src/wasm/crt-fx.wasm'));

async function benchSize(label, w, h, runs = 10) {
  const byteLen = w * h * 4;
  const pages = Math.ceil((byteLen * 2 + 4096) / 65536);
  const mem = new WebAssembly.Memory({ initial: pages });
  const { instance } = await WebAssembly.instantiate(wasmBytes, { env: { memory: mem } });
  const src = new Uint8ClampedArray(byteLen);
  for (let i = 0; i < byteLen; i += 4) {
    src[i] = 40; src[i + 1] = 220; src[i + 2] = 190; src[i + 3] = 255;
  }
  const view = new Uint8Array(mem.buffer);
  view.set(src, 0);

  const opts = { curvature: 0.075, scanlines: 0.16, aberration: 1.0, vignette: 0.34 };

  // Warmup
  instance.exports.crt_process(0, byteLen, w, h, opts.curvature, opts.scanlines, opts.aberration, opts.vignette);
  applyCrtEffectJS(src, w, h, opts);

  const tW0 = performance.now();
  for (let i = 0; i < runs; i++) {
    instance.exports.crt_process(0, byteLen, w, h, opts.curvature, opts.scanlines, opts.aberration, opts.vignette);
  }
  const wasmMs = (performance.now() - tW0) / runs;

  const tJ0 = performance.now();
  for (let i = 0; i < runs; i++) {
    applyCrtEffectJS(src, w, h, opts);
  }
  const jsMs = (performance.now() - tJ0) / runs;

  console.log(`  ${label} (${w}x${h}): WASM ${wasmMs.toFixed(2)} ms | JS ${jsMs.toFixed(2)} ms | Speedup: ${(jsMs / wasmMs).toFixed(2)}x`);
}

await benchSize('Live Preview', 1200, 860, 12);
await benchSize('2x PNG Export', 2400, 1720, 5);

console.log('\n=== 3. DSL ROUND-TRIP VERIFICATION ===');
let dslPassed = 0;
for (const [key, tpl] of Object.entries(TEMPLATES)) {
  const dsl = diagramToDSL(tpl.diagram);
  const { diagram: parsed, errors } = parseDSL(dsl, tpl.diagram.settings);
  if (errors.length > 0) {
    throw new Error(`DSL errors in template ${key}: ${errors.join('; ')}`);
  }
  if (parsed.nodes.length !== tpl.diagram.nodes.length || parsed.edges.length !== tpl.diagram.edges.length || parsed.zones.length !== tpl.diagram.zones.length) {
    throw new Error(`DSL count mismatch in template ${key}`);
  }
  dslPassed++;
  console.log(`  PASS ${key.padEnd(22)} (${parsed.zones.length} zones, ${parsed.nodes.length} nodes, ${parsed.edges.length} edges)`);
}
console.log(`All ${dslPassed}/${Object.keys(TEMPLATES).length} templates passed DSL round-trip!`);

console.log('\n=== 4. VECTOR SVG EXPORT VERIFICATION ===');
for (const [key, tpl] of Object.entries(TEMPLATES)) {
  const svg = exportDiagramSVG(tpl.diagram);
  const pathCount = (svg.match(/<path /g) || []).length;
  const textCount = (svg.match(/<text /g) || []).length;
  if (!svg.startsWith('<svg ') || !svg.endsWith('</svg>') || pathCount < 20) {
    throw new Error(`SVG export incomplete for ${key}: ${pathCount} paths`);
  }
  console.log(`  PASS ${key.padEnd(22)} (${pathCount} vector paths, ${textCount} text nodes, ${(svg.length / 1024).toFixed(1)} KB)`);
}
