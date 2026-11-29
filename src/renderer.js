/**
 * Retro CRT Diagram Renderer (Canvas 2D + SVG Exporter).
 * Renders CRT frame, perspective/flat phosphor grids, zones/subnets,
 * glowing holographic VPN/data tunnels, flowchart arrows, isometric hardware icons,
 * and terminal chrome.
 */

import { drawNodeVisual, drawPadlock, hexToRgba, NODE_META } from './icons.js';
import { SvgCanvasContext } from './svg-context.js';

export const THEMES = {
  phosphor: {
    name: 'Classic Phosphor',
    bgCenter: '#071714',
    bgEdge: '#020908',
    bezel: '#173832',
    grid: 'rgba(82, 235, 160, 0.065)',
    isoGrid: 'rgba(60, 210, 230, 0.09)',
    palette: {
      green: '#62f286',
      amber: '#f6b746',
      cyan: '#36e8ff',
      blue: '#5c92ff',
      white: '#d8f8ee',
      magenta: '#ff6ad5',
    },
    titleColor: '#62f286',
    zoneTitle: '#f6b746',
    zoneBorder: 'rgba(98, 242, 134, 0.48)',
    tunnelCore: '#36e8ff',
    tunnelEdge: '#8cf6ff',
    chevron: '#62f286',
    glow: true,
  },
  amber: {
    name: 'Amber Terminal',
    bgCenter: '#181005',
    bgEdge: '#080502',
    bezel: '#3d280b',
    grid: 'rgba(255, 179, 64, 0.065)',
    isoGrid: 'rgba(255, 179, 64, 0.10)',
    palette: {
      green: '#ffc65c',
      amber: '#ffaa2b',
      cyan: '#ffe08a',
      blue: '#e89530',
      white: '#fff0c2',
      magenta: '#ff7b3a',
    },
    titleColor: '#ffbe4f',
    zoneTitle: '#ffd670',
    zoneBorder: 'rgba(255, 180, 60, 0.50)',
    tunnelCore: '#ffb340',
    tunnelEdge: '#ffe599',
    chevron: '#fff0b8',
    glow: true,
  },
  green: {
    name: 'P31 Green CRT',
    bgCenter: '#041608',
    bgEdge: '#010703',
    bezel: '#113a1c',
    grid: 'rgba(60, 255, 110, 0.065)',
    isoGrid: 'rgba(60, 255, 110, 0.10)',
    palette: {
      green: '#4aff78',
      amber: '#9dff6b',
      cyan: '#52ffb8',
      blue: '#2fd96b',
      white: '#d2ffe0',
      magenta: '#88ffaa',
    },
    titleColor: '#4aff78',
    zoneTitle: '#9dff6b',
    zoneBorder: 'rgba(74, 255, 120, 0.48)',
    tunnelCore: '#4aff95',
    tunnelEdge: '#b8ffd2',
    chevron: '#d2ffe0',
    glow: true,
  },
  cyber: {
    name: 'Cyber Ice',
    bgCenter: '#070c1c',
    bgEdge: '#02040a',
    bezel: '#1b2b52',
    grid: 'rgba(72, 180, 255, 0.075)',
    isoGrid: 'rgba(255, 90, 210, 0.09)',
    palette: {
      green: '#4ef2d0',
      amber: '#ff73d6',
      cyan: '#38e8ff',
      blue: '#6b9aff',
      white: '#e4f2ff',
      magenta: '#ff52c8',
    },
    titleColor: '#38e8ff',
    zoneTitle: '#ff73d6',
    zoneBorder: 'rgba(78, 242, 208, 0.48)',
    tunnelCore: '#38e8ff',
    tunnelEdge: '#a8f6ff',
    chevron: '#ff73d6',
    glow: true,
  },
};

const FONT_MONO = '"Cascadia Mono", "Consolas", "SFMono-Regular", Menlo, Monaco, "Liberation Mono", monospace';

export const CANVAS_W = 1200;
export const CANVAS_H = 860;

/**
 * Compute connection anchor point on a node's perimeter toward (tx, ty).
 */
export function getNodeAnchor(node, tx, ty) {
  const dx = tx - node.x;
  const dy = ty - node.y;
  const dist = Math.hypot(dx, dy) || 1;
  const rx = (node.w || 72) * 0.44;
  const ry = (node.h || 72) * 0.44;

  if (node.type === 'cloud') {
    return {
      x: node.x + (dx / dist) * (rx * 0.65),
      y: node.y + (dy / dist) * (ry * 0.55),
    };
  }
  if (node.type === 'circle' || node.type === 'double-circle') {
    const r = Math.min(node.w || 86, node.h || 86) * 0.48;
    return { x: node.x + (dx / dist) * r, y: node.y + (dy / dist) * r };
  }
  if (node.type === 'decision') {
    const t = 1 / (Math.abs(dx) / (node.w / 2) + Math.abs(dy) / (node.h / 2) || 1);
    return { x: node.x + dx * t, y: node.y + dy * t };
  }
  if (['process', 'terminator', 'io', 'callout', 'hexagon', 'code-block', 'memory-row', 'note', 'browser'].includes(node.type)) {
    const hw = node.w / 2;
    const hh = node.h / 2;
    const scale = Math.min(
      Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity,
      Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity
    );
    return { x: node.x + dx * scale, y: node.y + dy * scale };
  }
  return {
    x: node.x + (dx / dist) * rx,
    y: node.y + (dy / dist) * ry,
  };
}

function drawBackground(ctx, diagram, theme) {
  // Deep phosphor radial gradient
  const grad = ctx.createRadialGradient(
    CANVAS_W * 0.5, CANVAS_H * 0.46, 80,
    CANVAS_W * 0.5, CANVAS_H * 0.5, CANVAS_W * 0.72
  );
  grad.addColorStop(0, theme.bgCenter);
  grad.addColorStop(1, theme.bgEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const gridMode = diagram.settings?.grid || 'flat';

  // Flat orthogonal technical grid
  if (gridMode === 'flat' || gridMode === 'both') {
    ctx.save();
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    const step = 34;
    ctx.beginPath();
    for (let x = 24; x < CANVAS_W - 24; x += step) {
      ctx.moveTo(x, 22);
      ctx.lineTo(x, CANVAS_H - 44);
    }
    for (let y = 22; y < CANVAS_H - 44; y += step) {
      ctx.moveTo(24, y);
      ctx.lineTo(CANVAS_W - 24, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Isometric perspective center grid (like images 2, 3, 5, 6)
  if (gridMode === 'iso' || gridMode === 'both') {
    ctx.save();
    ctx.strokeStyle = theme.isoGrid;
    ctx.lineWidth = 1;
    const cx = CANVAS_W * 0.5;
    const cy = CANVAS_H * 0.54;
    const cols = 11;
    const rows = 11;
    const dx = 28;
    const dy = 16;

    ctx.beginPath();
    for (let i = -cols; i <= cols; i++) {
      const x1 = cx + i * dx - rows * dx;
      const y1 = cy + i * dy + rows * dy;
      const x2 = cx + i * dx + rows * dx;
      const y2 = cy + i * dy - rows * dy;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    for (let j = -rows; j <= rows; j++) {
      const x1 = cx - cols * dx + j * dx;
      const y1 = cy - cols * dy - j * dy;
      const x2 = cx + cols * dx + j * dx;
      const y2 = cy + cols * dy - j * dy;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Subtle CRT glass inner frame border
  ctx.save();
  ctx.strokeStyle = theme.bezel;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(14, 12, CANVAS_W - 28, CANVAS_H - 54, 16);
  ctx.stroke();
  ctx.restore();
}

function drawZone(ctx, zone, theme, isSelected) {
  const { x, y, w, h, title, subtitle, style = 'rect' } = zone;
  const borderColor = isSelected ? theme.palette.cyan : (zone.color ? hexToRgba(theme.palette[zone.color] || theme.palette.green, 0.55) : theme.zoneBorder);
  const titleColor = zone.titleColor ? (theme.palette[zone.titleColor] || theme.zoneTitle) : theme.zoneTitle;

  ctx.save();
  ctx.lineWidth = isSelected ? 2 : 1.3;
  ctx.strokeStyle = borderColor;
  ctx.fillStyle = hexToRgba(theme.palette.green, 0.025);

  if (style === 'iso') {
    // Perspective / isometric subnet enclosure (like Office Location A/B & Home Network LAN)
    const slant = Math.min(72, w * 0.22);
    const topY = y + 36;
    const botY = y + h;
    ctx.beginPath();
    ctx.moveTo(x + 12, topY);
    ctx.lineTo(x, topY);
    ctx.lineTo(x, botY - slant * 0.65);
    ctx.lineTo(x + slant, botY);
    ctx.lineTo(x + w - slant * 0.6, botY);
    ctx.lineTo(x + w, botY - slant * 0.65);
    ctx.lineTo(x + w, topY);
    ctx.lineTo(x + w - 12, topY);
    ctx.fill();
    ctx.stroke();

    // Top title & CIDR subtitle
    ctx.font = `600 22px ${FONT_MONO}`;
    ctx.fillStyle = titleColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = titleColor;
    ctx.shadowBlur = theme.glow ? 10 : 0;
    ctx.fillText(title || '', x + w / 2, y + 10);

    if (subtitle) {
      ctx.shadowBlur = 0;
      ctx.font = `500 14px ${FONT_MONO}`;
      ctx.fillStyle = theme.palette.green;
      ctx.textBaseline = 'middle';
      const subW = ctx.measureText(subtitle).width + 20;
      const midX = x + w / 2;
      // Top bracket lines meeting the subtitle
      ctx.beginPath();
      ctx.moveTo(x + 12, topY);
      ctx.lineTo(Math.max(x + 12, midX - subW / 2), topY);
      ctx.moveTo(Math.min(x + w - 12, midX + subW / 2), topY);
      ctx.lineTo(x + w - 12, topY);
      ctx.stroke();
      ctx.fillText(subtitle, midX, topY);
    } else {
      ctx.beginPath();
      ctx.moveTo(x + 12, topY);
      ctx.lineTo(x + w - 12, topY);
      ctx.stroke();
    }
  } else {
    // Classic rectangular wireframe box with title gap in top border (like USER A / CENTRAL INSTANCE / VPN HUB)
    ctx.font = `600 22px ${FONT_MONO}`;
    const titleW = title ? ctx.measureText(title).width + 24 : 0;
    const midX = x + w / 2;
    const r = 6;

    // Subtle interior fill
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();

    // Outer border with gap at top for title
    ctx.beginPath();
    if (titleW > 0 && titleW < w - 24) {
      ctx.moveTo(midX + titleW / 2, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.lineTo(midX - titleW / 2, y);
    } else {
      ctx.roundRect(x, y, w, h, r);
    }
    ctx.stroke();

    if (title) {
      ctx.fillStyle = titleColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = titleColor;
      ctx.shadowBlur = theme.glow ? 10 : 0;
      ctx.fillText(title, midX, y);
    }

    if (subtitle) {
      ctx.shadowBlur = 0;
      ctx.font = `500 14px ${FONT_MONO}`;
      ctx.fillStyle = hexToRgba(titleColor, 0.88);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(subtitle, midX, y + 15);
    }
  }

  ctx.restore();
}

/**
 * Draws the signature glowing holographic cylindrical VPN/data tunnel!
 */
function drawTunnelEdge(ctx, pts, edge, theme, isSelected) {
  const core = theme.tunnelCore;
  const edgeCol = theme.tunnelEdge;
  const radius = edge.width || 11;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  // 1. Outer ambient cyan-teal glow
  ctx.strokeStyle = hexToRgba(core, isSelected ? 0.34 : 0.20);
  ctx.lineWidth = radius * 3.1;
  ctx.shadowColor = core;
  ctx.shadowBlur = theme.glow ? 22 : 0;
  tracePath();
  ctx.stroke();

  // 2. Translucent glowing tube interior
  ctx.shadowBlur = theme.glow ? 12 : 0;
  ctx.strokeStyle = hexToRgba(core, 0.24);
  ctx.lineWidth = radius * 2;
  tracePath();
  ctx.stroke();

  // 3. Upper & lower bright cylindrical glass rim highlights per segment
  ctx.shadowBlur = theme.glow ? 8 : 0;
  ctx.strokeStyle = hexToRgba(edgeCol, 0.82);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang) * radius;
    const ny = Math.cos(ang) * radius;

    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.moveTo(a.x - nx, a.y - ny);
    ctx.lineTo(b.x - nx, b.y - ny);
    ctx.stroke();
  }

  // 4. Glowing elliptical end-caps at start and end (and bend rings)
  const drawCap = (pt, angle, alpha = 0.9) => {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angle);
    ctx.fillStyle = hexToRgba(edgeCol, 0.26 * alpha);
    ctx.strokeStyle = hexToRgba(edgeCol, alpha);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.42, radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  const startAng = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  const endAng = Math.atan2(
    pts[pts.length - 1].y - pts[pts.length - 2].y,
    pts[pts.length - 1].x - pts[pts.length - 2].x
  );
  drawCap(pts[0], startAng, 0.95);
  drawCap(pts[pts.length - 1], endAng, 0.95);
  for (let i = 1; i < pts.length - 1; i++) {
    const a1 = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const a2 = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
    drawCap(pts[i], (a1 + a2) / 2, 0.55);
  }

  // 5. Directional chevrons >>>> inside the tunnel
  if (edge.chevrons !== false) {
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = theme.chevron;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = theme.chevron;
    ctx.shadowBlur = theme.glow ? 8 : 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 55) continue;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(ang);
      ctx.fillText('>>>>', 0, 0.5);
      ctx.restore();
    }
  }

  // Pick longest segment for label & padlock placement
  let bestIdx = 0;
  let bestLen = -1;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    if (l > bestLen) {
      bestLen = l;
      bestIdx = i;
    }
  }
  const pa = pts[bestIdx], pb = pts[bestIdx + 1];
  let labelAng = Math.atan2(pb.y - pa.y, pb.x - pa.x);
  if (labelAng > Math.PI / 2) labelAng -= Math.PI;
  if (labelAng < -Math.PI / 2) labelAng += Math.PI;

  // 6. Optional Padlock icon on tunnel
  if (edge.locked) {
    const lx = pa.x + (pb.x - pa.x) * 0.34;
    const ly = pa.y + (pb.y - pa.y) * 0.34;
    drawPadlock(ctx, lx, ly - 1, 0.85, theme.palette.green);
  }

  // 7. Optional rotated label along the tunnel (e.g. "VPN Tunnel")
  if (edge.label) {
    const mx = (pa.x + pb.x) * 0.5;
    const my = (pa.y + pb.y) * 0.5;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(labelAng);
    ctx.font = `600 14px ${FONT_MONO}`;
    ctx.fillStyle = theme.palette.green;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = theme.palette.green;
    ctx.shadowBlur = theme.glow ? 8 : 0;
    ctx.fillText(edge.label, 0, -(radius + 5));
    ctx.restore();
  }

  ctx.restore();
}

function drawArrowHead(ctx, x, y, angle, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.52);
  ctx.lineTo(-size * 0.72, 0);
  ctx.lineTo(-size, size * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEdge(ctx, edge, nodeMap, theme, isSelected) {
  const src = nodeMap.get(edge.from);
  const dst = nodeMap.get(edge.to);
  if (!src || !dst) return;

  const wps = Array.isArray(edge.waypoints) ? edge.waypoints : [];
  const firstTarget = wps.length ? wps[0] : dst;
  const lastTarget = wps.length ? wps[wps.length - 1] : src;

  const pStart = getNodeAnchor(src, firstTarget.x, firstTarget.y);
  const pEnd = getNodeAnchor(dst, lastTarget.x, lastTarget.y);
  const pts = [pStart, ...wps, pEnd];

  if (edge.style === 'tunnel') {
    drawTunnelEdge(ctx, pts, edge, theme, isSelected);
    return;
  }

  const color = isSelected
    ? theme.palette.cyan
    : (theme.palette[edge.color] || (edge.style === 'wireless' ? theme.palette.green : theme.palette.white));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = isSelected ? 2.4 : (edge.style === 'flow' ? 2.0 : 1.5);
  ctx.shadowColor = color;
  ctx.shadowBlur = theme.glow ? (isSelected ? 12 : 6) : 0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (edge.style === 'wireless') {
    // Sagging dotted wireless arc (like Hotel Wi-Fi AP to Laptop in images 3-6)
    ctx.setLineDash([4, 5]);
    const mx = (pStart.x + pEnd.x) * 0.5;
    const my = (pStart.y + pEnd.y) * 0.5 + 28;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.quadraticCurveTo(mx, my, pEnd.x, pEnd.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (edge.label) {
      drawEdgePillLabel(ctx, mx, my + 8, edge.label, color, theme);
    }
    ctx.restore();
    return;
  }

  if (edge.style === 'curve') {
    // Smooth curved Bezier transition arrow (ideal for state machines, feedback loops, cycles)
    let cpx, cpy;
    if (wps.length) {
      cpx = wps[0].x;
      cpy = wps[0].y;
    } else {
      const dx = pEnd.x - pStart.x;
      const dy = pEnd.y - pStart.y;
      const len = Math.hypot(dx, dy) || 1;
      const bend = edge.bend ?? Math.min(70, len * 0.28);
      cpx = (pStart.x + pEnd.x) * 0.5 - (dy / len) * bend;
      cpy = (pStart.y + pEnd.y) * 0.5 + (dx / len) * bend;
    }
    if (edge.dashed) ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.quadraticCurveTo(cpx, cpy, pEnd.x, pEnd.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const arrow = edge.arrow ?? 'end';
    if (arrow === 'end' || arrow === 'both') {
      drawArrowHead(ctx, pEnd.x, pEnd.y, Math.atan2(pEnd.y - cpy, pEnd.x - cpx), 11, color);
    }
    if (arrow === 'both') {
      drawArrowHead(ctx, pStart.x, pStart.y, Math.atan2(pStart.y - cpy, pStart.x - cpx), 11, color);
    }
    if (edge.label) {
      // Midpoint of quadratic Bezier at t=0.5
      const lx = 0.25 * pStart.x + 0.5 * cpx + 0.25 * pEnd.x;
      const ly = 0.25 * pStart.y + 0.5 * cpy + 0.25 * pEnd.y;
      drawEdgePillLabel(ctx, lx, ly, edge.label, color, theme);
    }
    ctx.restore();
    return;
  }

  let drawPts = pts;
  if (edge.style === 'flow' && wps.length === 0) {
    // Clean orthogonal elbow routing when nodes are offset on both axes
    const dx = Math.abs(pEnd.x - pStart.x);
    const dy = Math.abs(pEnd.y - pStart.y);
    if (dx > 24 && dy > 24) {
      if (dx >= dy) {
        const midX = (pStart.x + pEnd.x) * 0.5;
        drawPts = [pStart, { x: midX, y: pStart.y }, { x: midX, y: pEnd.y }, pEnd];
      } else {
        const midY = (pStart.y + pEnd.y) * 0.5;
        drawPts = [pStart, { x: pStart.x, y: midY }, { x: pEnd.x, y: midY }, pEnd];
      }
    }
  }

  if (edge.dashed) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(drawPts[0].x, drawPts[0].y);
  for (let i = 1; i < drawPts.length; i++) {
    ctx.lineTo(drawPts[i].x, drawPts[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrowheads
  const arrow = edge.arrow ?? (edge.style === 'flow' ? 'end' : 'none');
  if (arrow === 'end' || arrow === 'both') {
    const a = drawPts[drawPts.length - 2], b = drawPts[drawPts.length - 1];
    drawArrowHead(ctx, b.x, b.y, Math.atan2(b.y - a.y, b.x - a.x), 11, color);
  }
  if (arrow === 'both') {
    const a = drawPts[1], b = drawPts[0];
    drawArrowHead(ctx, b.x, b.y, Math.atan2(b.y - a.y, b.x - a.x), 11, color);
  }

  // Optional label pill at midpoint
  if (edge.label) {
    const midIdx = Math.floor((drawPts.length - 1) / 2);
    const mx = (drawPts[midIdx].x + drawPts[midIdx + 1].x) * 0.5;
    const my = (drawPts[midIdx].y + drawPts[midIdx + 1].y) * 0.5;
    drawEdgePillLabel(ctx, mx, my, edge.label, color, theme);
  }

  ctx.restore();
}

function drawEdgePillLabel(ctx, x, y, text, color, theme) {
  ctx.save();
  ctx.font = `600 12px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(4, 15, 13, 0.90)';
  ctx.strokeStyle = hexToRgba(color, 0.65);
  ctx.lineWidth = 1;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, y - 10, tw, 20, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawNodeLabel(ctx, node, theme) {
  const { x, y, w, h, type, label, subtitle } = node;
  if (!label && !subtitle) return;

  const isInsideShape = [
    'process', 'decision', 'terminator', 'io', 'callout', 'text',
    'circle', 'double-circle', 'hexagon', 'code-block', 'memory-row', 'note',
  ].includes(type);
  const labelColor = node.labelColor
    ? (theme.palette[node.labelColor] || theme.palette.amber)
    : (type === 'text' ? (theme.palette[node.color] || theme.palette.cyan)
      : type === 'cloud' ? theme.palette.cyan
      : isInsideShape ? theme.palette.amber
      : theme.palette.amber);

  ctx.save();
  ctx.textAlign = 'center';

  if (type === 'cloud') {
    // Bold glowing title above/inside cloud like INTERNET / PUBLIC INTERNET
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillStyle = labelColor;
    ctx.shadowColor = labelColor;
    ctx.shadowBlur = theme.glow ? 14 : 0;
    ctx.textBaseline = 'middle';
    const lines = (label || '').split('\n');
    const startY = y - h * 0.52 - (lines.length - 1) * 12;
    lines.forEach((line, idx) => {
      ctx.fillText(line, x, startY + idx * 24);
    });
    ctx.restore();
    return;
  }

  if (type === 'text') {
    const fontSize = node.fontSize || 22;
    ctx.font = `700 ${fontSize}px ${FONT_MONO}`;
    ctx.fillStyle = labelColor;
    ctx.shadowColor = labelColor;
    ctx.shadowBlur = theme.glow ? 12 : 0;
    ctx.textBaseline = 'middle';
    const lines = (label || '').split('\n');
    const lh = fontSize + 5;
    const startY = y - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => ctx.fillText(line, x, startY + idx * lh));
    ctx.restore();
    return;
  }

  if (isInsideShape) {
    ctx.textBaseline = 'middle';
    const titleLines = (label || '').split('\n');
    const subLines = subtitle ? subtitle.split('\n') : [];
    const totalLines = titleLines.length + subLines.length;
    const lineH = 17;
    const yOffset = type === 'code-block' ? 9 : 0;
    let curY = y + yOffset - ((totalLines - 1) * lineH) / 2;

    ctx.font = `600 14px ${FONT_MONO}`;
    ctx.fillStyle = labelColor;
    ctx.shadowColor = labelColor;
    ctx.shadowBlur = theme.glow ? 6 : 0;
    for (const line of titleLines) {
      ctx.fillText(line, x, curY);
      curY += lineH;
    }

    if (subLines.length) {
      ctx.font = `500 12px ${FONT_MONO}`;
      ctx.fillStyle = theme.palette.green;
      ctx.shadowBlur = 0;
      for (const line of subLines) {
        ctx.fillText(line, x, curY);
        curY += lineH;
      }
    }
    ctx.restore();
    return;
  }

  // Hardware / system icons: label & subtitle neatly below the icon
  const baseY = y + h * 0.5 + 14;
  ctx.textBaseline = 'top';
  let curY = baseY;

  if (label) {
    ctx.font = `600 14px ${FONT_MONO}`;
    ctx.fillStyle = labelColor;
    ctx.shadowColor = labelColor;
    ctx.shadowBlur = theme.glow ? 6 : 0;
    for (const line of label.split('\n')) {
      ctx.fillText(line, x, curY);
      curY += 17;
    }
  }
  if (subtitle) {
    ctx.font = `500 12.5px ${FONT_MONO}`;
    ctx.fillStyle = theme.palette.amber;
    ctx.shadowBlur = 0;
    for (const line of subtitle.split('\n')) {
      ctx.fillText(line, x, curY);
      curY += 16;
    }
  }
  ctx.restore();
}

function drawChrome(ctx, diagram, theme) {
  // Top-left diagram title (like CENTRALISED SOCIAL NETWORK / WIREGUARD MESH NETWORK)
  if (diagram.title) {
    ctx.save();
    ctx.font = `600 25px ${FONT_MONO}`;
    ctx.fillStyle = theme.titleColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = theme.titleColor;
    ctx.shadowBlur = theme.glow ? 12 : 0;
    ctx.fillText(diagram.title, 46, 28);
    ctx.restore();
  }

  // Bottom-left terminal prompt >_
  ctx.save();
  const footY = CANVAS_H - 22;
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = theme.palette.green;
  ctx.shadowColor = theme.palette.green;
  ctx.shadowBlur = theme.glow ? 8 : 0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('>', 24, footY);
  ctx.fillRect(38, footY - 8, 9, 16);
  ctx.restore();

  // Bottom-right customizable watermark
  const wm = diagram.settings?.watermark;
  if (wm && wm.trim()) {
    ctx.save();
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillStyle = theme.palette.green;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = theme.palette.green;
    ctx.shadowBlur = theme.glow ? 8 : 0;
    const text = wm.trim();
    const tw = ctx.measureText(text).width;
    ctx.fillText(text, CANVAS_W - 26, footY);

    // Tiny retro CRT robot badge left of watermark text
    const bx = CANVAS_W - 26 - tw - 24;
    ctx.strokeStyle = theme.palette.cyan;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = theme.palette.cyan;
    ctx.beginPath();
    ctx.roundRect(bx, footY - 8, 18, 15, 3);
    ctx.stroke();
    ctx.fillStyle = theme.palette.amber;
    ctx.fillRect(bx + 4, footY - 3, 3, 3);
    ctx.fillRect(bx + 11, footY - 3, 3, 3);
    ctx.restore();
  }
}

function drawSelectionOverlay(ctx, diagram, uiState, theme) {
  const { selected, connectFrom, hoverNodeId } = uiState || {};

  // Hover highlight
  if (hoverNodeId) {
    const hn = diagram.nodes.find((n) => n.id === hoverNodeId);
    if (hn) {
      ctx.save();
      ctx.strokeStyle = hexToRgba(theme.palette.cyan, 0.55);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(hn.x - hn.w / 2 - 6, hn.y - hn.h / 2 - 6, hn.w + 12, hn.h + 12);
      ctx.restore();
    }
  }

  // Pending connect preview line
  if (connectFrom && uiState.pointer) {
    const src = diagram.nodes.find((n) => n.id === connectFrom);
    if (src) {
      ctx.save();
      ctx.strokeStyle = theme.palette.cyan;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(uiState.pointer.x, uiState.pointer.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!selected) return;

  if (selected.kind === 'node') {
    const n = diagram.nodes.find((item) => item.id === selected.id);
    if (!n) return;
    ctx.save();
    ctx.strokeStyle = theme.palette.cyan;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(n.x - n.w / 2 - 8, n.y - n.h / 2 - 8, n.w + 16, n.h + 16);
    ctx.setLineDash([]);
    // Corner resize handles
    ctx.fillStyle = theme.palette.cyan;
    const pts = [
      [n.x - n.w / 2 - 8, n.y - n.h / 2 - 8],
      [n.x + n.w / 2 + 8, n.y - n.h / 2 - 8],
      [n.x + n.w / 2 + 8, n.y + n.h / 2 + 8],
      [n.x - n.w / 2 - 8, n.y + n.h / 2 + 8],
    ];
    for (const [px, py] of pts) {
      ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
    }
    ctx.restore();
  } else if (selected.kind === 'zone') {
    const z = diagram.zones.find((item) => item.id === selected.id);
    if (!z) return;
    ctx.save();
    ctx.fillStyle = theme.palette.cyan;
    // Bottom-right resize handle
    ctx.fillRect(z.x + z.w - 5, z.y + z.h - 5, 10, 10);
    ctx.restore();
  } else if (selected.kind === 'edge') {
    const e = diagram.edges.find((item) => item.id === selected.id);
    if (!e || !e.waypoints?.length) return;
    ctx.save();
    ctx.fillStyle = theme.palette.amber;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    for (const wp of e.waypoints) {
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Main render function: draws the full diagram onto a 2D canvas context.
 */
export function renderDiagram(ctx, diagram, uiState = null) {
  const theme = THEMES[diagram.settings?.theme] || THEMES.phosphor;
  ctx.save();

  drawBackground(ctx, diagram, theme);

  // 1. Zones (behind nodes and edges)
  for (const z of diagram.zones || []) {
    const isSel = uiState?.selected?.kind === 'zone' && uiState.selected.id === z.id;
    drawZone(ctx, z, theme, isSel);
  }

  // Build node lookup
  const nodeMap = new Map();
  for (const n of diagram.nodes || []) {
    const meta = NODE_META[n.type] || { defaultW: 80, defaultH: 72 };
    if (!n.w) n.w = meta.defaultW;
    if (!n.h) n.h = meta.defaultH;
    nodeMap.set(n.id, n);
  }

  // 2. Cloud nodes render behind tunnels so tunnels can pass through the cloud!
  for (const n of diagram.nodes || []) {
    if (n.type === 'cloud') {
      drawNodeVisual(ctx, n, theme.palette, theme);
      drawNodeLabel(ctx, n, theme);
    }
  }

  // 3. Edges / Tunnels
  for (const e of diagram.edges || []) {
    const isSel = uiState?.selected?.kind === 'edge' && uiState.selected.id === e.id;
    drawEdge(ctx, e, nodeMap, theme, isSel);
  }

  // 4. All other nodes on top of edges
  for (const n of diagram.nodes || []) {
    if (n.type !== 'cloud') {
      drawNodeVisual(ctx, n, theme.palette, theme);
      drawNodeLabel(ctx, n, theme);
    }
  }

  // 5. Title & terminal footer chrome
  drawChrome(ctx, diagram, theme);

  // 6. Interactive selection handles (skipped on export)
  if (uiState) {
    drawSelectionOverlay(ctx, diagram, uiState, theme);
  }

  ctx.restore();
}

/**
 * Hit-test helper for interactive canvas selection.
 */
export function hitTest(diagram, px, py) {
  // 1. Check selected edge waypoints first
  for (const e of diagram.edges || []) {
    if (e.waypoints) {
      for (let i = 0; i < e.waypoints.length; i++) {
        const wp = e.waypoints[i];
        if (Math.hypot(px - wp.x, py - wp.y) <= 10) {
          return { kind: 'waypoint', id: e.id, wpIndex: i };
        }
      }
    }
  }

  // 2. Nodes (top-most first, non-cloud before cloud)
  const nodesOrdered = [
    ...(diagram.nodes || []).filter((n) => n.type !== 'cloud').reverse(),
    ...(diagram.nodes || []).filter((n) => n.type === 'cloud').reverse(),
  ];
  for (const n of nodesOrdered) {
    const hw = (n.w || 72) / 2 + 8;
    const hh = (n.h || 72) / 2 + 8;
    if (px >= n.x - hw && px <= n.x + hw && py >= n.y - hh && py <= n.y + hh) {
      return { kind: 'node', id: n.id };
    }
  }

  // 3. Edges (distance to polyline segments)
  const nodeMap = new Map((diagram.nodes || []).map((n) => [n.id, n]));
  for (const e of [...(diagram.edges || [])].reverse()) {
    const src = nodeMap.get(e.from);
    const dst = nodeMap.get(e.to);
    if (!src || !dst) continue;
    const pts = [src, ...(e.waypoints || []), dst];
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= 12) {
        return { kind: 'edge', id: e.id };
      }
    }
  }

  // 4. Zones (resize handle first, then border/header/body)
  for (const z of [...(diagram.zones || [])].reverse()) {
    if (Math.hypot(px - (z.x + z.w), py - (z.y + z.h)) <= 14) {
      return { kind: 'zone-resize', id: z.id };
    }
    if (px >= z.x && px <= z.x + z.w && py >= z.y - 16 && py <= z.y + z.h) {
      return { kind: 'zone', id: z.id };
    }
  }

  return null;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Generates a 100% faithful standalone vector SVG by replaying the exact
 * Canvas2D render pipeline into SvgCanvasContext — preserving all isometric 3D
 * icons, glowing tunnels, orthogonal arrows, grids, zones, padlocks, and chrome.
 */
export function exportDiagramSVG(diagram) {
  const svgCtx = new SvgCanvasContext(CANVAS_W, CANVAS_H);
  renderDiagram(svgCtx, diagram, null);
  const s = diagram.settings || {};
  const scanlines = s.crtEnabled === false ? 0 : (s.scanlines ?? 0.16);
  return svgCtx.toSVG({ scanlines });
}
