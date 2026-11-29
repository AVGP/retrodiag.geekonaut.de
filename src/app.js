/**
 * RETRO.DIAG // Client-Side CRT Diagram Studio Controller.
 * Handles interactive canvas editing, undo/redo, DSL sync, WASM CRT FX,
 * PNG/SVG/JSON export, URL sharing, and offline Service Worker registration.
 */

import { NODE_CATALOG, NODE_META } from './icons.js';
import { CANVAS_W, CANVAS_H, THEMES, renderDiagram, hitTest, exportDiagramSVG } from './renderer.js';
import { cloneTemplate } from './templates.js';
import { diagramToDSL, parseDSL } from './dsl.js';
import { initCrtWasm, applyCrtToCanvas, isWasmActive } from './crt-wasm.js';

const STORAGE_KEY = 'retro-diag-v1';
const COLORS = ['blue', 'cyan', 'green', 'amber', 'magenta', 'white'];

const canvas = document.getElementById('diagram-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// Offscreen staging canvas for crisp vector rendering before WASM CRT pass
const stageCanvas = document.createElement('canvas');
stageCanvas.width = CANVAS_W;
stageCanvas.height = CANVAS_H;
const stageCtx = stageCanvas.getContext('2d', { willReadFrequently: true });

const ui = {
  templateSelect: document.getElementById('template-select'),
  toolBtns: Array.from(document.querySelectorAll('.tool-btn')),
  paletteList: document.getElementById('palette-list'),
  paletteFilter: document.getElementById('palette-filter'),
  inspectorTitle: document.getElementById('inspector-title'),
  inspectorBody: document.getElementById('inspector-body'),
  stageHint: document.getElementById('stage-hint'),
  wasmStatusText: document.getElementById('wasm-status-text'),
  dslDrawer: document.getElementById('dsl-drawer'),
  dslTextarea: document.getElementById('dsl-textarea'),
  dslErrors: document.getElementById('dsl-errors'),
  dslToggle: document.getElementById('btn-dsl-toggle'),
  toast: document.getElementById('toast'),
};

let diagram = loadInitialDiagram();
let tool = 'select'; // 'select' | 'tunnel' | 'flow' | 'line' | 'wireless'
let selected = null; // { kind: 'node'|'edge'|'zone', id: string }
let connectFrom = null;
let hoverNodeId = null;
let snapToGrid = true;
let dragState = null;
let pointerPos = null;
let toastTimer = null;
let lastCrtPerf = null;

// Undo / Redo history
const history = [];
let historyIdx = -1;

function pushHistory() {
  const snap = JSON.stringify(diagram);
  if (history[historyIdx] === snap) return;
  history.splice(historyIdx + 1);
  history.push(snap);
  if (history.length > 50) history.shift();
  historyIdx = history.length - 1;
  saveLocal();
  syncDslIfOpen();
}

function undo() {
  if (historyIdx <= 0) return;
  historyIdx--;
  diagram = JSON.parse(history[historyIdx]);
  selected = null;
  connectFrom = null;
  renderAll();
  renderInspector();
  syncDslIfOpen();
  showToast('Undid last change');
}

function redo() {
  if (historyIdx >= history.length - 1) return;
  historyIdx++;
  diagram = JSON.parse(history[historyIdx]);
  selected = null;
  connectFrom = null;
  renderAll();
  renderInspector();
  syncDslIfOpen();
  showToast('Redid change');
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(diagram));
  } catch { /* ignore quota errors */ }
}

function loadInitialDiagram() {
  // 1. Check URL hash (#d=<base64>)
  if (location.hash.startsWith('#d=')) {
    try {
      const b64 = location.hash.slice(3);
      const json = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(json);
      if (parsed && Array.isArray(parsed.nodes)) return parsed;
    } catch { /* fallback */ }
  }
  // 2. Check localStorage
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.nodes)) return parsed;
    }
  } catch { /* fallback */ }
  // 3. Default template
  return cloneTemplate('social-network');
}

function showToast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2200);
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
}

function snap(val) {
  return snapToGrid ? Math.round(val / 10) * 10 : Math.round(val);
}

// Convert screen client coordinates to logical 1200x860 canvas coords (accounting for CRT barrel curvature)
function clientToCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  let x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
  let y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

  if (diagram.settings?.crtEnabled && !dragState) {
    const curv = diagram.settings.curvature ?? 0.075;
    const nx = (x / CANVAS_W) * 2 - 1;
    const ny = (y / CANVAS_H) * 2 - 1;
    const k = 1 + curv * (nx * nx + ny * ny);
    x = ((nx * k) * 0.5 + 0.5) * CANVAS_W;
    y = ((ny * k) * 0.5 + 0.5) * CANVAS_H;
  }
  return { x, y };
}

// ---- Rendering ----
let rafPending = false;
function scheduleRender(skipCrt = false) {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    renderAll(skipCrt);
  });
}

function renderAll(skipCrt = false) {
  const uiState = { selected, connectFrom, hoverNodeId, pointer: pointerPos };
  renderDiagram(stageCtx, diagram, uiState);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.drawImage(stageCanvas, 0, 0);

  const s = diagram.settings || {};
  if (s.crtEnabled && !skipCrt) {
    lastCrtPerf = applyCrtToCanvas(ctx, CANVAS_W, CANVAS_H, {
      curvature: s.curvature ?? 0.075,
      scanlines: s.scanlines ?? 0.16,
      aberration: s.aberration ?? 1.0,
      vignette: s.vignette ?? 0.34,
    });
    ui.wasmStatusText.textContent = `${lastCrtPerf.engine.toUpperCase()}: ${lastCrtPerf.ms.toFixed(1)}ms`;
  } else if (!s.crtEnabled) {
    ui.wasmStatusText.textContent = isWasmActive() ? 'WASM: ready (FX off)' : 'JS: ready (FX off)';
  }
}

// ---- Left Component Palette ----
function buildPalette(filter = '') {
  const q = filter.trim().toLowerCase();
  const categories = ['Network', 'System', 'Flowchart', 'Blog & Tech', 'Annotation'];
  ui.paletteList.innerHTML = '';

  for (const cat of categories) {
    const items = NODE_CATALOG.filter(
      (n) => n.category === cat && (!q || n.label.toLowerCase().includes(q) || n.type.includes(q))
    );
    if (!items.length) continue;

    const sec = document.createElement('div');
    sec.className = 'palette-section';
    const h3 = document.createElement('h3');
    h3.textContent = cat;
    sec.appendChild(h3);

    const grid = document.createElement('div');
    grid.className = 'palette-grid';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-item';
      btn.textContent = item.label;
      btn.title = `Add ${item.label} to canvas`;
      btn.addEventListener('click', () => addNode(item.type));
      grid.appendChild(btn);
    }
    sec.appendChild(grid);
    ui.paletteList.appendChild(sec);
  }
}

function addNode(type) {
  const meta = NODE_META[type] || NODE_META.process;
  // Place near center with slight jitter so multiple adds don't stack identically
  const jitterX = (Math.random() - 0.5) * 120;
  const jitterY = (Math.random() - 0.5) * 90;
  const node = {
    id: uid(type.slice(0, 3)),
    type,
    x: snap(CANVAS_W * 0.5 + jitterX),
    y: snap(CANVAS_H * 0.48 + jitterY),
    w: meta.defaultW,
    h: meta.defaultH,
    color: meta.defaultColor,
    label: type === 'callout' ? 'SERVICE LABEL' : meta.label.toUpperCase(),
    subtitle: type === 'callout' ? '(Details)' : '',
  };
  diagram.nodes.push(node);
  selected = { kind: 'node', id: node.id };
  setTool('select');
  pushHistory();
  renderAll();
  renderInspector();
  showToast(`Added ${meta.label}`);
}

function addZone(style) {
  const zone = {
    id: uid('z'),
    x: snap(CANVAS_W * 0.5 - 160),
    y: snap(CANVAS_H * 0.5 - 110),
    w: 320,
    h: 220,
    title: style === 'iso' ? 'SUBNET ZONE' : 'GROUP ZONE',
    subtitle: style === 'iso' ? 'SUBNET: 10.0.0.0/24' : '',
    style,
  };
  diagram.zones.push(zone);
  selected = { kind: 'zone', id: zone.id };
  setTool('select');
  pushHistory();
  renderAll();
  renderInspector();
  showToast(`Added ${style === 'iso' ? 'Isometric Subnet' : 'Rect Zone'}`);
}

// ---- Tool Selection ----
function setTool(nextTool) {
  tool = nextTool;
  connectFrom = null;
  for (const btn of ui.toolBtns) {
    const active = btn.dataset.tool === tool;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
  if (tool === 'select') {
    canvas.style.cursor = 'default';
    ui.stageHint.textContent = 'Click components to add • Drag to move • Double-click edge to add bend • Del to remove';
  } else {
    canvas.style.cursor = 'crosshair';
    ui.stageHint.textContent = `Connect mode (${tool.toUpperCase()}): Click source node, then click target node • Esc to cancel`;
  }
  renderAll();
}

// ---- Pointer Interactions on Canvas ----
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const pt = clientToCanvas(e);
  pointerPos = pt;
  const hit = hitTest(diagram, pt.x, pt.y);

  // Connection drawing mode
  if (tool !== 'select') {
    if (hit && hit.kind === 'node') {
      if (!connectFrom) {
        connectFrom = hit.id;
        ui.stageHint.textContent = `Source selected (${hit.id}) — now click target node`;
        renderAll(true);
      } else if (connectFrom !== hit.id) {
        const edge = {
          id: uid('e'),
          from: connectFrom,
          to: hit.id,
          style: tool,
          label: tool === 'tunnel' ? 'VPN Tunnel' : '',
          color: tool === 'line' ? 'white' : tool === 'wireless' ? 'green' : 'cyan',
          locked: tool === 'tunnel',
          chevrons: tool === 'tunnel',
        };
        diagram.edges.push(edge);
        selected = { kind: 'edge', id: edge.id };
        connectFrom = null;
        pushHistory();
        renderAll();
        renderInspector();
        showToast(`Connected via ${tool}`);
      }
    } else {
      connectFrom = null;
      renderAll();
    }
    return;
  }

  // Select & drag mode
  if (!hit) {
    selected = null;
    renderAll();
    renderInspector();
    return;
  }

  if (hit.kind === 'waypoint') {
    selected = { kind: 'edge', id: hit.id };
    const edge = diagram.edges.find((item) => item.id === hit.id);
    dragState = { kind: 'waypoint', edge, wpIndex: hit.wpIndex };
  } else if (hit.kind === 'node') {
    selected = { kind: 'node', id: hit.id };
    const node = diagram.nodes.find((item) => item.id === hit.id);
    dragState = { kind: 'node', node, ox: pt.x - node.x, oy: pt.y - node.y };
  } else if (hit.kind === 'zone-resize') {
    selected = { kind: 'zone', id: hit.id };
    const zone = diagram.zones.find((item) => item.id === hit.id);
    dragState = { kind: 'zone-resize', zone };
  } else if (hit.kind === 'zone') {
    selected = { kind: 'zone', id: hit.id };
    const zone = diagram.zones.find((item) => item.id === hit.id);
    dragState = { kind: 'zone', zone, ox: pt.x - zone.x, oy: pt.y - zone.y };
  } else if (hit.kind === 'edge') {
    selected = { kind: 'edge', id: hit.id };
  }

  if (dragState) {
    canvas.setPointerCapture(e.pointerId);
  }
  renderAll(Boolean(dragState));
  renderInspector();
});

canvas.addEventListener('pointermove', (e) => {
  const pt = clientToCanvas(e);
  pointerPos = pt;

  if (dragState) {
    if (dragState.kind === 'node') {
      dragState.node.x = snap(Math.max(40, Math.min(CANVAS_W - 40, pt.x - dragState.ox)));
      dragState.node.y = snap(Math.max(40, Math.min(CANVAS_H - 60, pt.y - dragState.oy)));
    } else if (dragState.kind === 'zone') {
      dragState.zone.x = snap(Math.max(20, Math.min(CANVAS_W - dragState.zone.w - 20, pt.x - dragState.ox)));
      dragState.zone.y = snap(Math.max(30, Math.min(CANVAS_H - dragState.zone.h - 40, pt.y - dragState.oy)));
    } else if (dragState.kind === 'zone-resize') {
      dragState.zone.w = snap(Math.max(120, pt.x - dragState.zone.x));
      dragState.zone.h = snap(Math.max(90, pt.y - dragState.zone.y));
    } else if (dragState.kind === 'waypoint') {
      dragState.edge.waypoints[dragState.wpIndex] = {
        x: snap(Math.max(30, Math.min(CANVAS_W - 30, pt.x))),
        y: snap(Math.max(30, Math.min(CANVAS_H - 50, pt.y))),
      };
    }
    scheduleRender(true); // Smooth 60fps drag without per-frame pixel-buffer overhead
    return;
  }

  if (connectFrom) {
    scheduleRender(true);
    return;
  }

  const hit = hitTest(diagram, pt.x, pt.y);
  const nextHover = hit && hit.kind === 'node' ? hit.id : null;
  if (nextHover !== hoverNodeId) {
    hoverNodeId = nextHover;
    if (tool === 'select') {
      canvas.style.cursor = hit?.kind === 'zone-resize' ? 'nwse-resize' : hit ? 'pointer' : 'default';
    }
    scheduleRender(false);
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!dragState) return;
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  dragState = null;
  pushHistory();
  renderAll(false); // Re-apply full WASM CRT pass on drop
  renderInspector();
});

// Double-click an edge to insert a bend waypoint (great for bent holographic tunnels!)
canvas.addEventListener('dblclick', (e) => {
  const pt = clientToCanvas(e);
  const hit = hitTest(diagram, pt.x, pt.y);
  if (hit && hit.kind === 'edge') {
    const edge = diagram.edges.find((item) => item.id === hit.id);
    if (!edge) return;
    if (!edge.waypoints) edge.waypoints = [];
    edge.waypoints.push({ x: snap(pt.x), y: snap(pt.y) });
    selected = { kind: 'edge', id: edge.id };
    pushHistory();
    renderAll();
    renderInspector();
    showToast('Added bend waypoint — drag orange handle to adjust');
  }
});

// ---- Inspector Panel ----
function renderInspector() {
  const body = ui.inspectorBody;
  body.innerHTML = '';

  if (selected?.kind === 'node') {
    const node = diagram.nodes.find((n) => n.id === selected.id);
    if (node) {
      ui.inspectorTitle.textContent = `NODE // ${node.type.toUpperCase()}`;
      body.appendChild(makeTextField('Label (\\n for lines)', node.label || '', (v) => {
        node.label = v; pushHistory(); renderAll();
      }, true));
      body.appendChild(makeTextField('Subtitle / IP / CIDR', node.subtitle || '', (v) => {
        node.subtitle = v; pushHistory(); renderAll();
      }));
      body.appendChild(makeSelectField('Component Type', node.type, NODE_CATALOG.map((c) => [c.type, `${c.category}: ${c.label}`]), (v) => {
        node.type = v;
        const m = NODE_META[v];
        if (m) { node.w = m.defaultW; node.h = m.defaultH; }
        pushHistory(); renderAll(); renderInspector();
      }));
      body.appendChild(makeSelectField('Phosphor Color', node.color || 'blue', COLORS.map((c) => [c, c.toUpperCase()]), (v) => {
        node.color = v; pushHistory(); renderAll();
      }));
      body.appendChild(makeRow([
        makeNumberField('Width', node.w, 40, 420, (v) => { node.w = v; pushHistory(); renderAll(); }),
        makeNumberField('Height', node.h, 30, 320, (v) => { node.h = v; pushHistory(); renderAll(); }),
      ]));
      body.appendChild(makeCheckbox('Show Lock Icon', Boolean(node.locked), (v) => {
        node.locked = v; pushHistory(); renderAll();
      }));
      body.appendChild(makeDivider());
      body.appendChild(makeRow([
        makeBtn('Duplicate', '', () => {
          const copy = structuredClone(node);
          copy.id = uid(node.type.slice(0, 3));
          copy.x += 30; copy.y += 30;
          diagram.nodes.push(copy);
          selected = { kind: 'node', id: copy.id };
          pushHistory(); renderAll(); renderInspector();
        }),
        makeBtn('Delete', 'btn-danger', () => deleteSelected()),
      ]));
      return;
    }
  }

  if (selected?.kind === 'edge') {
    const edge = diagram.edges.find((e) => e.id === selected.id);
    if (edge) {
      ui.inspectorTitle.textContent = 'CONNECTION // EDGE';
      body.appendChild(makeSelectField('Connection Style', edge.style, [
        ['tunnel', 'Glowing Tunnel (==>)'],
        ['flow', 'Flowchart Arrow (-->)'],
        ['curve', 'Curved Transition (~>)'],
        ['line', 'Solid Wireframe (---)'],
        ['wireless', 'Wireless Dotted (~~~)'],
      ], (v) => {
        edge.style = v;
        if (v === 'tunnel') edge.chevrons = true;
        pushHistory(); renderAll(); renderInspector();
      }));
      body.appendChild(makeTextField('Label', edge.label || '', (v) => {
        edge.label = v; pushHistory(); renderAll();
      }));
      if (edge.style !== 'tunnel') {
        body.appendChild(makeSelectField('Color', edge.color || 'cyan', COLORS.map((c) => [c, c.toUpperCase()]), (v) => {
          edge.color = v; pushHistory(); renderAll();
        }));
        body.appendChild(makeSelectField('Arrowhead', edge.arrow ?? (edge.style === 'flow' ? 'end' : 'none'), [
          ['none', 'None'], ['end', 'End Arrow ->'], ['both', 'Bidirectional <->'],
        ], (v) => { edge.arrow = v; pushHistory(); renderAll(); }));
        body.appendChild(makeCheckbox('Dashed Line', Boolean(edge.dashed), (v) => {
          edge.dashed = v; pushHistory(); renderAll();
        }));
        if (edge.style === 'curve') {
          body.appendChild(makeRangeField('Curve Bend', edge.bend ?? 48, -160, 160, 4, (v) => {
            edge.bend = v; renderAll(); saveLocal();
          }));
        }
      } else {
        body.appendChild(makeCheckbox('Encrypted Padlock', Boolean(edge.locked), (v) => {
          edge.locked = v; pushHistory(); renderAll();
        }));
        body.appendChild(makeCheckbox('Flow Chevrons >>>>', edge.chevrons !== false, (v) => {
          edge.chevrons = v; pushHistory(); renderAll();
        }));
      }
      body.appendChild(makeDivider());
      body.appendChild(makeRow([
        makeBtn('Clear Bends', '', () => {
          edge.waypoints = []; pushHistory(); renderAll();
        }),
        makeBtn('Delete', 'btn-danger', () => deleteSelected()),
      ]));
      return;
    }
  }

  if (selected?.kind === 'zone') {
    const zone = diagram.zones.find((z) => z.id === selected.id);
    if (zone) {
      ui.inspectorTitle.textContent = 'ZONE // SUBNET';
      body.appendChild(makeTextField('Header Title', zone.title || '', (v) => {
        zone.title = v; pushHistory(); renderAll();
      }));
      body.appendChild(makeTextField('Subtitle / CIDR / SSID', zone.subtitle || '', (v) => {
        zone.subtitle = v; pushHistory(); renderAll();
      }));
      body.appendChild(makeSelectField('Frame Style', zone.style || 'rect', [
        ['rect', 'Rectangular Frame'],
        ['iso', 'Isometric Subnet Frame'],
      ], (v) => { zone.style = v; pushHistory(); renderAll(); }));
      body.appendChild(makeRow([
        makeNumberField('Width', zone.w, 120, 1140, (v) => { zone.w = v; pushHistory(); renderAll(); }),
        makeNumberField('Height', zone.h, 90, 780, (v) => { zone.h = v; pushHistory(); renderAll(); }),
      ]));
      body.appendChild(makeDivider());
      body.appendChild(makeBtn('Delete Zone', 'btn-danger', () => deleteSelected()));
      return;
    }
  }

  // Default: Diagram & CRT FX settings
  ui.inspectorTitle.textContent = 'DIAGRAM & CRT FX';
  const s = diagram.settings;

  body.appendChild(makeTextField('Diagram Title', diagram.title || '', (v) => {
    diagram.title = v; pushHistory(); renderAll();
  }));
  body.appendChild(makeSelectField('Phosphor Theme', s.theme || 'phosphor', Object.entries(THEMES).map(([k, t]) => [k, t.name]), (v) => {
    s.theme = v; pushHistory(); renderAll();
  }));
  body.appendChild(makeSelectField('Background Grid', s.grid || 'flat', [
    ['flat', 'Flat Technical Grid'],
    ['iso', 'Isometric Center Grid'],
    ['both', 'Flat + Isometric'],
    ['none', 'No Grid'],
  ], (v) => { s.grid = v; pushHistory(); renderAll(); }));
  body.appendChild(makeTextField('Footer Watermark', s.watermark || '', (v) => {
    s.watermark = v; pushHistory(); renderAll();
  }));
  body.appendChild(makeCheckbox('Snap to Grid (10px)', snapToGrid, (v) => { snapToGrid = v; }));

  body.appendChild(makeDivider());
  body.appendChild(makeCheckbox('WASM CRT Post-Processing', s.crtEnabled !== false, (v) => {
    s.crtEnabled = v; pushHistory(); renderAll();
  }));
  body.appendChild(makeRangeField('CRT Barrel Curvature', s.curvature ?? 0.075, 0, 0.22, 0.005, (v) => {
    s.curvature = v; renderAll(); saveLocal();
  }));
  body.appendChild(makeRangeField('Phosphor Scanlines', s.scanlines ?? 0.16, 0, 0.45, 0.01, (v) => {
    s.scanlines = v; renderAll(); saveLocal();
  }));
  body.appendChild(makeRangeField('Chromatic Aberration', s.aberration ?? 1.0, 0, 3.0, 0.1, (v) => {
    s.aberration = v; renderAll(); saveLocal();
  }));
  body.appendChild(makeRangeField('Edge Vignette', s.vignette ?? 0.34, 0, 0.65, 0.02, (v) => {
    s.vignette = v; renderAll(); saveLocal();
  }));

  // Built-in WASM vs JS Speed Benchmark Widget
  const benchBox = document.createElement('div');
  benchBox.className = 'bench-box';
  const benchTitle = document.createElement('div');
  benchTitle.textContent = 'CRT Shader Benchmark (1200×860)';
  const benchOut = document.createElement('div');
  benchOut.className = 'bench-result';
  benchOut.textContent = lastCrtPerf
    ? `Last frame: ${lastCrtPerf.engine.toUpperCase()} ${lastCrtPerf.ms.toFixed(1)} ms`
    : 'Click to compare WASM vs JS';
  const benchBtn = makeBtn('Run WASM vs JS Benchmark', '', () => {
    const opts = {
      curvature: s.curvature ?? 0.075,
      scanlines: s.scanlines ?? 0.16,
      aberration: s.aberration ?? 1.0,
      vignette: s.vignette ?? 0.34,
    };
    const runs = 5;
    let wasmSum = 0, jsSum = 0;
    for (let i = 0; i < runs; i++) {
      ctx.drawImage(stageCanvas, 0, 0);
      wasmSum += applyCrtToCanvas(ctx, CANVAS_W, CANVAS_H, { ...opts, forceJS: false }).ms;
      ctx.drawImage(stageCanvas, 0, 0);
      jsSum += applyCrtToCanvas(ctx, CANVAS_W, CANVAS_H, { ...opts, forceJS: true }).ms;
    }
    const wAvg = wasmSum / runs;
    const jAvg = jsSum / runs;
    const ratio = jAvg / Math.max(0.01, wAvg);
    renderAll();
    benchOut.textContent = isWasmActive()
      ? `WASM: ${wAvg.toFixed(1)}ms | JS: ${jAvg.toFixed(1)}ms (${ratio.toFixed(2)}×)`
      : `JS fallback: ${jAvg.toFixed(1)}ms`;
  });
  benchBox.append(benchTitle, benchOut, benchBtn);
  body.appendChild(benchBox);
}

// Inspector DOM builders
function makeTextField(label, value, onChange, multiline = false) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  const input = document.createElement(multiline ? 'textarea' : 'input');
  if (!multiline) input.type = 'text';
  else input.rows = 2;
  input.value = value;
  input.addEventListener('input', () => onChange(input.value));
  wrap.append(lbl, input);
  return wrap;
}

function makeNumberField(label, value, min, max, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = min;
  input.max = max;
  input.value = Math.round(value);
  input.addEventListener('change', () => {
    const num = Number(input.value);
    if (Number.isFinite(num)) onChange(Math.max(min, Math.min(max, num)));
  });
  wrap.append(lbl, input);
  return wrap;
}

function makeSelectField(label, value, options, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  const sel = document.createElement('select');
  for (const [val, text] of options) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = text;
    if (val === value) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => onChange(sel.value));
  wrap.append(lbl, sel);
  return wrap;
}

function makeRangeField(label, value, min, max, step, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lbl = document.createElement('label');
  const valSpan = document.createElement('span');
  valSpan.textContent = Number(value).toFixed(step < 0.01 ? 3 : 2);
  lbl.append(document.createTextNode(label), valSpan);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;
  input.addEventListener('input', () => {
    const num = Number(input.value);
    valSpan.textContent = num.toFixed(step < 0.01 ? 3 : 2);
    onChange(num);
  });
  wrap.append(lbl, input);
  return wrap;
}

function makeCheckbox(label, checked, onChange) {
  const lbl = document.createElement('label');
  lbl.className = 'field-check';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = checked;
  cb.addEventListener('change', () => onChange(cb.checked));
  lbl.append(cb, document.createTextNode(label));
  return lbl;
}

function makeRow(children) {
  const row = document.createElement('div');
  row.className = 'field-row';
  children.forEach((c) => row.appendChild(c));
  return row;
}

function makeDivider() {
  const d = document.createElement('div');
  d.className = 'divider';
  return d;
}

function makeBtn(text, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  if (cls) b.className = cls;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

function deleteSelected() {
  if (!selected) return;
  if (selected.kind === 'node') {
    diagram.nodes = diagram.nodes.filter((n) => n.id !== selected.id);
    diagram.edges = diagram.edges.filter((e) => e.from !== selected.id && e.to !== selected.id);
  } else if (selected.kind === 'edge') {
    diagram.edges = diagram.edges.filter((e) => e.id !== selected.id);
  } else if (selected.kind === 'zone') {
    diagram.zones = diagram.zones.filter((z) => z.id !== selected.id);
  }
  selected = null;
  pushHistory();
  renderAll();
  renderInspector();
  showToast('Deleted element');
}

// ---- DSL Drawer ----
function syncDslIfOpen() {
  if (!ui.dslDrawer.classList.contains('hidden')) {
    ui.dslTextarea.value = diagramToDSL(diagram);
    ui.dslErrors.textContent = '';
  }
}

ui.dslToggle.addEventListener('click', () => {
  const isHidden = ui.dslDrawer.classList.toggle('hidden');
  ui.dslToggle.setAttribute('aria-expanded', String(!isHidden));
  if (!isHidden) {
    ui.dslTextarea.value = diagramToDSL(diagram);
    ui.dslErrors.textContent = '';
    ui.dslTextarea.focus();
  }
});

document.getElementById('btn-dsl-close').addEventListener('click', () => {
  ui.dslDrawer.classList.add('hidden');
  ui.dslToggle.setAttribute('aria-expanded', 'false');
});

document.getElementById('btn-dsl-apply').addEventListener('click', () => {
  const { diagram: parsed, errors } = parseDSL(ui.dslTextarea.value, diagram.settings);
  if (errors.length) {
    ui.dslErrors.textContent = errors[0];
    return;
  }
  ui.dslErrors.textContent = '';
  diagram = parsed;
  selected = null;
  pushHistory();
  renderAll();
  renderInspector();
  showToast('Applied RetroDiagram DSL');
});

// ---- Export & Share ----
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugName(ext) {
  const base = (diagram.title || 'retro-diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${base || 'retro-diagram'}.${ext}`;
}

document.getElementById('btn-export-png').addEventListener('click', () => {
  const scale = 2;
  const outW = CANVAS_W * scale;
  const outH = CANVAS_H * scale;
  const expCanvas = document.createElement('canvas');
  expCanvas.width = outW;
  expCanvas.height = outH;
  const expCtx = expCanvas.getContext('2d', { willReadFrequently: true });
  expCtx.scale(scale, scale);
  renderDiagram(expCtx, diagram, null); // Clean render without selection handles

  const s = diagram.settings || {};
  let perfNote = '';
  if (s.crtEnabled !== false) {
    const res = applyCrtToCanvas(expCtx, outW, outH, {
      curvature: s.curvature ?? 0.075,
      scanlines: s.scanlines ?? 0.16,
      aberration: (s.aberration ?? 1.0) * scale,
      vignette: s.vignette ?? 0.34,
    });
    perfNote = ` (${res.engine.toUpperCase()} ${res.ms.toFixed(0)}ms)`;
  }

  expCanvas.toBlob((blob) => {
    if (blob) {
      downloadBlob(blob, slugName('png'));
      showToast(`Exported 2× PNG${perfNote}`);
    }
  }, 'image/png');
});

document.getElementById('btn-export-svg').addEventListener('click', () => {
  const svgStr = exportDiagramSVG(diagram);
  downloadBlob(new Blob([svgStr], { type: 'image/svg+xml' }), slugName('svg'));
  showToast('Exported Vector SVG');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const json = JSON.stringify(diagram, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json' }), slugName('json'));
  showToast('Saved JSON');
});

const fileImport = document.getElementById('file-import');
document.getElementById('btn-import-json').addEventListener('click', () => fileImport.click());
fileImport.addEventListener('change', async () => {
  const file = fileImport.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.nodes)) throw new Error('Invalid diagram JSON');
    diagram = parsed;
    selected = null;
    pushHistory();
    renderAll();
    renderInspector();
    showToast(`Loaded ${file.name}`);
  } catch (err) {
    showToast(`Load failed: ${err.message}`);
  }
  fileImport.value = '';
});

document.getElementById('btn-share').addEventListener('click', async () => {
  try {
    const json = JSON.stringify(diagram);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    const url = `${location.origin}${location.pathname}#d=${b64}`;
    history.replaceState(null, '', `#d=${b64}`);
    await navigator.clipboard.writeText(url);
    showToast('Shareable diagram link copied!');
  } catch {
    showToast('Updated URL hash — copy from address bar');
  }
});

// ---- Topbar & Keyboard Bindings ----
ui.templateSelect.addEventListener('change', () => {
  diagram = cloneTemplate(ui.templateSelect.value);
  selected = null;
  connectFrom = null;
  pushHistory();
  renderAll();
  renderInspector();
  showToast(`Loaded template: ${ui.templateSelect.selectedOptions[0].textContent}`);
});

ui.toolBtns.forEach((btn) => btn.addEventListener('click', () => setTool(btn.dataset.tool)));
document.getElementById('btn-undo').addEventListener('click', undo);
document.getElementById('btn-redo').addEventListener('click', redo);

document.getElementById('btn-clear').addEventListener('click', () => {
  diagram = {
    title: 'UNTITLED RETRO DIAGRAM',
    settings: { ...diagram.settings },
    zones: [],
    nodes: [],
    edges: [],
  };
  selected = null;
  pushHistory();
  renderAll();
  renderInspector();
  showToast('Cleared canvas');
});

document.querySelectorAll('[data-add-zone]').forEach((btn) => {
  btn.addEventListener('click', () => addZone(btn.dataset.addZone));
});

ui.paletteFilter.addEventListener('input', () => buildPalette(ui.paletteFilter.value));

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (selected) { e.preventDefault(); deleteSelected(); }
    return;
  }
  if (e.key === 'Escape') {
    connectFrom = null;
    selected = null;
    setTool('select');
    renderInspector();
    return;
  }
  const keyMap = { v: 'select', t: 'tunnel', f: 'flow', c: 'curve', l: 'line', w: 'wireless' };
  const mapped = keyMap[e.key.toLowerCase()];
  if (mapped && !e.ctrlKey && !e.metaKey) {
    setTool(mapped);
  }
});

// ---- Boot ----
buildPalette();
pushHistory();
renderAll(true); // Immediate crisp First Paint before WASM finishes loading
renderInspector();

initCrtWasm().then((ok) => {
  ui.wasmStatusText.textContent = ok ? 'WASM: active' : 'JS: fallback';
  renderAll(false);
  renderInspector();
});

// Register offline-first Service Worker for instant 3G repeat visits
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
