/**
 * RetroDiagram Declarative DSL Parser & Serializer.
 * Lets power users write or paste text diagrams (Mermaid-inspired) and
 * sync bidirectionally with the visual interactive canvas!
 *
 * Syntax:
 *   title "CENTRALISED SOCIAL NETWORK"
 *   theme phosphor | amber | green | cyber
 *   grid flat | iso | both | none
 *   watermark "RETRO.DIAG"
 *
 *   zone id "TITLE" (x, y, w, h) [style=rect|iso] [sub="Subtitle"]
 *   node id type "Label" (x, y) [color=blue|cyan|green|amber|magenta] [sub="Sub"] [locked]
 *   edge from ==> to "Label" [locked]       # Glowing holographic tunnel
 *   edge from --> to "Label" [color=cyan]   # Flowchart arrow
 *   edge from --- to                        # Solid wireframe line
 *   edge from ~~~ to                        # Dotted wireless arc
 */

import { NODE_META } from './icons.js';

function quote(str) {
  return `"${String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

function unquote(str) {
  if (!str) return '';
  const s = str.startsWith('"') && str.endsWith('"') ? str.slice(1, -1) : str;
  return s.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

export function diagramToDSL(diagram) {
  const lines = [];
  if (diagram.title) lines.push(`title ${quote(diagram.title)}`);
  if (diagram.settings?.theme) lines.push(`theme ${diagram.settings.theme}`);
  if (diagram.settings?.grid) lines.push(`grid ${diagram.settings.grid}`);
  if (diagram.settings?.watermark) lines.push(`watermark ${quote(diagram.settings.watermark)}`);

  if (diagram.zones?.length) {
    lines.push('');
    lines.push('# Zones / Subnets');
    for (const z of diagram.zones) {
      let line = `zone ${z.id} ${quote(z.title || '')} (${Math.round(z.x)}, ${Math.round(z.y)}, ${Math.round(z.w)}, ${Math.round(z.h)})`;
      if (z.style && z.style !== 'rect') line += ` style=${z.style}`;
      if (z.subtitle) line += ` sub=${quote(z.subtitle)}`;
      lines.push(line);
    }
  }

  if (diagram.nodes?.length) {
    lines.push('');
    lines.push('# Nodes (Hardware, System & Flowchart)');
    for (const n of diagram.nodes) {
      let line = `node ${n.id} ${n.type} ${quote(n.label || '')} (${Math.round(n.x)}, ${Math.round(n.y)})`;
      if (n.color) line += ` color=${n.color}`;
      if (n.subtitle) line += ` sub=${quote(n.subtitle)}`;
      if (n.locked) line += ' locked';
      lines.push(line);
    }
  }

  if (diagram.edges?.length) {
    lines.push('');
    lines.push('# Connections (==> tunnel, --> flow, ~> curve, --- line, ~~~ wireless)');
    for (const e of diagram.edges) {
      const op = e.style === 'tunnel' ? '==>' : e.style === 'flow' ? '-->' : e.style === 'curve' ? '~>' : e.style === 'wireless' ? '~~~' : '---';
      let line = `edge ${e.from} ${op} ${e.to}`;
      if (e.label) line += ` ${quote(e.label)}`;
      if (e.color && e.style !== 'tunnel') line += ` color=${e.color}`;
      if (e.locked) line += ' locked';
      if (e.dashed) line += ' dashed';
      if (e.waypoints?.length) {
        const wps = e.waypoints.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';');
        line += ` via=${wps}`;
      }
      lines.push(line);
    }
  }

  return lines.join('\n');
}

export function parseDSL(text, existingSettings = {}) {
  const diagram = {
    title: '',
    settings: {
      theme: existingSettings.theme || 'phosphor',
      grid: existingSettings.grid || 'flat',
      watermark: existingSettings.watermark ?? 'RETRO.DIAG',
      crtEnabled: existingSettings.crtEnabled ?? true,
      curvature: existingSettings.curvature ?? 0.075,
      scanlines: existingSettings.scanlines ?? 0.16,
      aberration: existingSettings.aberration ?? 1.0,
      vignette: existingSettings.vignette ?? 0.34,
    },
    zones: [],
    nodes: [],
    edges: [],
  };

  const errors = [];
  const rawLines = text.split(/\r?\n/);

  let autoX = 180;
  let autoY = 200;
  let edgeCounter = 1;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    // Header directives
    const titleM = line.match(/^title\s+("(?:\\.|[^"])*")$/i);
    if (titleM) { diagram.title = unquote(titleM[1]); continue; }

    const themeM = line.match(/^theme\s+(\w+)$/i);
    if (themeM) { diagram.settings.theme = themeM[1].toLowerCase(); continue; }

    const gridM = line.match(/^grid\s+(\w+)$/i);
    if (gridM) { diagram.settings.grid = gridM[1].toLowerCase(); continue; }

    const wmM = line.match(/^watermark\s+("(?:\\.|[^"])*")$/i);
    if (wmM) { diagram.settings.watermark = unquote(wmM[1]); continue; }

    // Zone
    if (line.startsWith('zone ')) {
      const m = line.match(/^zone\s+([\w-]+)\s+("(?:\\.|[^"])*")\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)(.*)$/);
      if (!m) {
        errors.push(`Line ${i + 1}: Invalid zone syntax`);
        continue;
      }
      const rest = m[7] || '';
      const styleM = rest.match(/style=(\w+)/);
      const subM = rest.match(/sub=("(?:\\.|[^"])*")/);
      diagram.zones.push({
        id: m[1],
        title: unquote(m[2]),
        x: Number(m[3]),
        y: Number(m[4]),
        w: Number(m[5]),
        h: Number(m[6]),
        style: styleM ? styleM[1] : 'rect',
        subtitle: subM ? unquote(subM[1]) : '',
      });
      continue;
    }

    // Node
    if (line.startsWith('node ')) {
      const m = line.match(/^node\s+([\w-]+)\s+([\w-]+)\s+("(?:\\.|[^"])*")(?:\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\))?(.*)$/);
      if (!m) {
        errors.push(`Line ${i + 1}: Invalid node syntax`);
        continue;
      }
      const type = NODE_META[m[2]] ? m[2] : 'process';
      const meta = NODE_META[type];
      const rest = m[6] || '';
      const colorM = rest.match(/color=(\w+)/);
      const subM = rest.match(/sub=("(?:\\.|[^"])*")/);
      const locked = /\blocked\b/.test(rest);

      let x = m[4] !== undefined ? Number(m[4]) : autoX;
      let y = m[5] !== undefined ? Number(m[5]) : autoY;
      if (m[4] === undefined) {
        autoX += 220;
        if (autoX > 1040) { autoX = 180; autoY += 160; }
      }

      diagram.nodes.push({
        id: m[1],
        type,
        label: unquote(m[3]),
        x,
        y,
        w: meta.defaultW,
        h: meta.defaultH,
        color: colorM ? colorM[1] : meta.defaultColor,
        subtitle: subM ? unquote(subM[1]) : '',
        locked,
      });
      continue;
    }

    // Edge
    if (line.startsWith('edge ')) {
      const m = line.match(/^edge\s+([\w-]+)\s+(==>|-->|~>|---|~~~)\s+([\w-]+)(?:\s+("(?:\\.|[^"])*"))?(.*)$/);
      if (!m) {
        errors.push(`Line ${i + 1}: Invalid edge syntax`);
        continue;
      }
      const op = m[2];
      const style = op === '==>' ? 'tunnel' : op === '-->' ? 'flow' : op === '~>' ? 'curve' : op === '~~~' ? 'wireless' : 'line';
      const rest = m[5] || '';
      const colorM = rest.match(/color=(\w+)/);
      const viaM = rest.match(/via=([\d.,;-]+)/);
      const locked = /\blocked\b/.test(rest);
      const dashed = /\bdashed\b/.test(rest);

      const waypoints = [];
      if (viaM) {
        for (const pair of viaM[1].split(';')) {
          const [wx, wy] = pair.split(',').map(Number);
          if (Number.isFinite(wx) && Number.isFinite(wy)) waypoints.push({ x: wx, y: wy });
        }
      }

      diagram.edges.push({
        id: `e-${edgeCounter++}`,
        from: m[1],
        to: m[3],
        style,
        label: m[4] ? unquote(m[4]) : '',
        color: colorM ? colorM[1] : (style === 'line' ? 'white' : 'cyan'),
        locked,
        dashed,
        chevrons: style === 'tunnel',
        waypoints: waypoints.length ? waypoints : undefined,
      });
      continue;
    }

    errors.push(`Line ${i + 1}: Unrecognized statement`);
  }

  return { diagram, errors };
}
