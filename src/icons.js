/**
 * Procedural Isometric 3D Wireframe Hardware Icons & Flowchart Shapes.
 * Zero external image/SVG assets — 100% vector Canvas2D drawing for instant 3G loads
 * and crisp scaling at any DPI.
 */

export const NODE_CATALOG = [
  // Network & Hardware (Isometric 3D)
  { type: 'server', label: 'Server / VPS', category: 'Network', defaultW: 76, defaultH: 96, defaultColor: 'blue' },
  { type: 'server-stack', label: 'Server Stack', category: 'Network', defaultW: 66, defaultH: 82, defaultColor: 'blue' },
  { type: 'desktop', label: 'Desktop PC', category: 'Network', defaultW: 86, defaultH: 76, defaultColor: 'blue' },
  { type: 'laptop', label: 'Laptop', category: 'Network', defaultW: 80, defaultH: 72, defaultColor: 'blue' },
  { type: 'phone', label: 'Mobile Phone', category: 'Network', defaultW: 52, defaultH: 74, defaultColor: 'blue' },
  { type: 'monitor', label: 'Terminal Display', category: 'Network', defaultW: 78, defaultH: 76, defaultColor: 'blue' },
  { type: 'switch', label: 'Network Switch', category: 'Network', defaultW: 72, defaultH: 52, defaultColor: 'green' },
  { type: 'router', label: 'Wi-Fi AP / Router', category: 'Network', defaultW: 72, defaultH: 64, defaultColor: 'cyan' },
  { type: 'firewall', label: 'Firewall / Gateway', category: 'Network', defaultW: 64, defaultH: 72, defaultColor: 'green' },
  { type: 'cloud', label: 'Internet Cloud', category: 'Network', defaultW: 210, defaultH: 138, defaultColor: 'cyan' },
  { type: 'cell-tower', label: 'Cell Tower', category: 'Network', defaultW: 60, defaultH: 84, defaultColor: 'green' },
  { type: 'user-laptop', label: 'Remote User', category: 'Network', defaultW: 88, defaultH: 74, defaultColor: 'blue' },

  // System Architecture
  { type: 'database', label: 'Database', category: 'System', defaultW: 72, defaultH: 82, defaultColor: 'cyan' },
  { type: 'load-balancer', label: 'Load Balancer', category: 'System', defaultW: 78, defaultH: 66, defaultColor: 'amber' },
  { type: 'queue', label: 'Message Queue', category: 'System', defaultW: 86, defaultH: 56, defaultColor: 'green' },
  { type: 'container', label: 'Container / Pod', category: 'System', defaultW: 72, defaultH: 72, defaultColor: 'cyan' },
  { type: 'shield', label: 'Auth / Security', category: 'System', defaultW: 66, defaultH: 76, defaultColor: 'green' },

  // General Flowchart & Annotations
  { type: 'process', label: 'Process Box', category: 'Flowchart', defaultW: 156, defaultH: 58, defaultColor: 'cyan' },
  { type: 'decision', label: 'Decision', category: 'Flowchart', defaultW: 146, defaultH: 88, defaultColor: 'amber' },
  { type: 'terminator', label: 'Start / End', category: 'Flowchart', defaultW: 144, defaultH: 50, defaultColor: 'green' },
  { type: 'io', label: 'Input / Output', category: 'Flowchart', defaultW: 156, defaultH: 56, defaultColor: 'blue' },
  { type: 'circle', label: 'State / Node', category: 'Flowchart', defaultW: 86, defaultH: 86, defaultColor: 'cyan' },
  { type: 'double-circle', label: 'Accept / End State', category: 'Flowchart', defaultW: 90, defaultH: 90, defaultColor: 'green' },
  { type: 'hexagon', label: 'Hexagon / Module', category: 'Flowchart', defaultW: 136, defaultH: 76, defaultColor: 'amber' },

  // Geeky Blog & Tech Primitives
  { type: 'browser', label: 'Browser / Web App', category: 'Blog & Tech', defaultW: 112, defaultH: 82, defaultColor: 'cyan' },
  { type: 'code-block', label: 'Code / CLI Block', category: 'Blog & Tech', defaultW: 176, defaultH: 86, defaultColor: 'green' },
  { type: 'document', label: 'Document / File', category: 'Blog & Tech', defaultW: 84, defaultH: 94, defaultColor: 'amber' },
  { type: 'memory-row', label: 'Memory / Packet Row', category: 'Blog & Tech', defaultW: 240, defaultH: 54, defaultColor: 'cyan' },
  { type: 'chip', label: 'CPU / WASM Chip', category: 'Blog & Tech', defaultW: 84, defaultH: 84, defaultColor: 'amber' },
  { type: 'actor', label: 'User / Actor', category: 'Blog & Tech', defaultW: 64, defaultH: 80, defaultColor: 'blue' },
  { type: 'key', label: 'Key / Token', category: 'Blog & Tech', defaultW: 76, defaultH: 56, defaultColor: 'amber' },

  // Annotations
  { type: 'callout', label: 'Callout Badge', category: 'Annotation', defaultW: 210, defaultH: 48, defaultColor: 'green' },
  { type: 'note', label: 'Blog Note / Tip', category: 'Annotation', defaultW: 196, defaultH: 64, defaultColor: 'amber' },
  { type: 'text', label: 'Floating Label', category: 'Annotation', defaultW: 160, defaultH: 42, defaultColor: 'cyan' },
];

export const NODE_META = Object.fromEntries(NODE_CATALOG.map((item) => [item.type, item]));

export function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Helper: draw an isometric 3D box centered horizontally at (cx, cyTop)
function drawIsoBox(ctx, cx, cy, rx, ry, h, stroke, fillTop, fillLeft, fillRight, lineWidth = 1.4) {
  // Top diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = fillTop;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx, cy + ry + h);
  ctx.lineTo(cx - rx, cy + h);
  ctx.closePath();
  ctx.fillStyle = fillLeft;
  ctx.fill();
  ctx.stroke();

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx, cy + ry + h);
  ctx.lineTo(cx + rx, cy + h);
  ctx.closePath();
  ctx.fillStyle = fillRight;
  ctx.fill();
  ctx.stroke();
}

export function drawPadlock(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = hexToRgba(color, 0.28);
  ctx.lineWidth = 1.8;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  // Shackle
  ctx.beginPath();
  ctx.arc(0, -6, 6, Math.PI, 0);
  ctx.lineTo(6, -1);
  ctx.moveTo(-6, -6);
  ctx.lineTo(-6, -1);
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.roundRect(-9, -2, 18, 15, 2.5);
  ctx.fill();
  ctx.stroke();

  // Keyhole
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 4.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-0.9, 5.5, 1.8, 4);
  ctx.restore();
}

/**
 * Draws the icon/shape for a node centered at (x, y) with bounding box (w, h).
 */
export function drawNodeVisual(ctx, node, palette, theme) {
  const { x, y, w, h, type, locked } = node;
  const baseColor = palette[node.color] || palette.blue;
  const fillTop = hexToRgba(baseColor, 0.20);
  const fillLeft = hexToRgba(baseColor, 0.13);
  const fillRight = hexToRgba(baseColor, 0.08);
  const glow = baseColor;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = baseColor;
  ctx.shadowColor = glow;
  ctx.shadowBlur = theme.glow ? 10 : 0;

  switch (type) {
    case 'server': {
      const rx = w * 0.40;
      const ry = rx * 0.52;
      const bh = h * 0.62;
      const topY = y - bh * 0.42;
      drawIsoBox(ctx, x, topY, rx, ry, bh, baseColor, fillTop, fillLeft, fillRight, 1.5);

      // Rack bay horizontal lines on left face
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = hexToRgba(baseColor, 0.78);
      for (let i = 1; i <= 5; i++) {
        const dy = (bh / 6.5) * i;
        ctx.beginPath();
        ctx.moveTo(x - rx + 4, topY + dy + 2);
        ctx.lineTo(x - 3, topY + ry + dy - 1);
        ctx.stroke();
      }
      // Status LEDs on top-left bay
      ctx.fillStyle = palette.cyan;
      ctx.beginPath();
      ctx.arc(x - rx * 0.65, topY + ry * 0.65 + 4, 1.8, 0, Math.PI * 2);
      ctx.arc(x - rx * 0.45, topY + ry * 0.78 + 4, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Side drive badge on right face
      ctx.strokeStyle = hexToRgba(baseColor, 0.7);
      ctx.beginPath();
      ctx.moveTo(x + rx * 0.35, topY + ry * 0.8 + bh * 0.35);
      ctx.lineTo(x + rx * 0.75, topY + ry * 0.4 + bh * 0.35);
      ctx.lineTo(x + rx * 0.75, topY + ry * 0.4 + bh * 0.56);
      ctx.lineTo(x + rx * 0.35, topY + ry * 0.8 + bh * 0.56);
      ctx.closePath();
      ctx.stroke();
      break;
    }

    case 'server-stack': {
      const rx = w * 0.42;
      const ry = rx * 0.52;
      const unitH = h * 0.21;
      const gap = 3;
      const startY = y - h * 0.28;
      for (let i = 2; i >= 0; i--) {
        const uy = startY + i * (unitH + gap);
        drawIsoBox(ctx, x, uy, rx, ry, unitH, baseColor, fillTop, fillLeft, fillRight, 1.3);
        // LED dots
        ctx.fillStyle = i === 0 ? palette.green : palette.cyan;
        ctx.beginPath();
        ctx.arc(x - rx * 0.65, uy + ry * 0.55 + unitH * 0.45, 1.6, 0, Math.PI * 2);
        ctx.arc(x - rx * 0.45, uy + ry * 0.7 + unitH * 0.45, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'desktop': {
      // Tower on right
      const trx = w * 0.16;
      const try_ = trx * 0.55;
      const th = h * 0.56;
      drawIsoBox(ctx, x + w * 0.27, y - h * 0.22, trx, try_, th, baseColor, fillTop, fillLeft, fillRight, 1.3);

      // Isometric Monitor on left
      const mx = x - w * 0.15;
      const my = y - h * 0.10;
      ctx.fillStyle = hexToRgba(baseColor, 0.24);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx - 22, my - 24);
      ctx.lineTo(mx + 18, my - 4);
      ctx.lineTo(mx + 18, my + 24);
      ctx.lineTo(mx - 22, my + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner screen glow
      ctx.fillStyle = hexToRgba(palette.cyan, 0.25);
      ctx.beginPath();
      ctx.moveTo(mx - 18, my - 19);
      ctx.lineTo(mx + 14, my - 3);
      ctx.lineTo(mx + 14, my + 18);
      ctx.lineTo(mx - 18, my + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stand
      ctx.beginPath();
      ctx.moveTo(mx - 2, my + 14);
      ctx.lineTo(mx - 2, my + 24);
      ctx.moveTo(mx - 12, my + 21);
      ctx.lineTo(mx + 10, my + 31);
      ctx.stroke();

      // Keyboard parallelogram
      ctx.fillStyle = fillTop;
      ctx.beginPath();
      ctx.moveTo(mx - 28, my + 24);
      ctx.lineTo(mx - 12, my + 17);
      ctx.lineTo(mx + 12, my + 29);
      ctx.lineTo(mx - 4, my + 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'laptop': {
      // Screen tilted back (isometric)
      ctx.fillStyle = hexToRgba(baseColor, 0.22);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 30);
      ctx.lineTo(x + 28, y - 10);
      ctx.lineTo(x + 28, y + 14);
      ctx.lineTo(x - 10, y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner screen
      ctx.fillStyle = hexToRgba(palette.cyan, 0.20);
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 24);
      ctx.lineTo(x + 24, y - 8);
      ctx.lineTo(x + 24, y + 9);
      ctx.lineTo(x - 6, y - 7);
      ctx.closePath();
      ctx.fill();

      // Keyboard base
      ctx.fillStyle = fillTop;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 6);
      ctx.lineTo(x + 28, y + 14);
      ctx.lineTo(x + 2, y + 29);
      ctx.lineTo(x - 36, y + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Key rows
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = hexToRgba(baseColor, 0.65);
      for (let i = 1; i <= 3; i++) {
        const t = i / 4.5;
        ctx.beginPath();
        ctx.moveTo(x - 10 - 26 * t, y - 6 + 15 * t);
        ctx.lineTo(x + 28 - 26 * t, y + 14 + 15 * t);
        ctx.stroke();
      }

      if (locked) {
        drawPadlock(ctx, x + 9, y - 9, 0.65, palette.green);
      }
      break;
    }

    case 'phone': {
      // Isometric upright smartphone
      ctx.fillStyle = hexToRgba(baseColor, 0.22);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 24);
      ctx.lineTo(x + 12, y - 34);
      ctx.lineTo(x + 16, y - 31);
      ctx.lineTo(x + 16, y + 24);
      ctx.lineTo(x - 10, y + 34);
      ctx.lineTo(x - 14, y + 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Screen face
      ctx.fillStyle = hexToRgba(palette.cyan, 0.20);
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 19);
      ctx.lineTo(x + 12, y - 27);
      ctx.lineTo(x + 12, y + 18);
      ctx.lineTo(x - 10, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (locked) {
        drawPadlock(ctx, x + 1, y - 2, 0.55, palette.green);
      }
      break;
    }

    case 'monitor': {
      // Angled isometric widescreen display (like User A in image 1)
      ctx.fillStyle = hexToRgba(baseColor, 0.22);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 28, y - 14);
      ctx.lineTo(x + 26, y - 34);
      ctx.lineTo(x + 26, y + 12);
      ctx.lineTo(x - 28, y + 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner UI frame
      ctx.fillStyle = hexToRgba(palette.cyan, 0.16);
      ctx.beginPath();
      ctx.moveTo(x - 23, y - 10);
      ctx.lineTo(x + 21, y - 27);
      ctx.lineTo(x + 21, y + 8);
      ctx.lineTo(x - 23, y + 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stand base
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 22);
      ctx.lineTo(x - 1, y + 32);
      ctx.moveTo(x - 14, y + 35);
      ctx.lineTo(x + 14, y + 26);
      ctx.stroke();
      break;
    }

    case 'switch': {
      const rx = w * 0.44;
      const ry = rx * 0.50;
      const bh = h * 0.28;
      drawIsoBox(ctx, x, y - bh * 0.3, rx, ry, bh, baseColor, fillTop, fillLeft, fillRight, 1.5);

      // 4-way arrows on top face
      ctx.strokeStyle = palette.green;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.42, y - bh * 0.3);
      ctx.lineTo(x + rx * 0.42, y - bh * 0.3);
      ctx.moveTo(x, y - bh * 0.3 - ry * 0.48);
      ctx.lineTo(x, y - bh * 0.3 + ry * 0.48);
      ctx.stroke();

      // Front ports
      ctx.fillStyle = palette.cyan;
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x - rx * 0.72 + i * 6, y + ry * 0.32 + i * 2.5, 3, 2);
      }
      break;
    }

    case 'router': {
      const rx = w * 0.38;
      const ry = rx * 0.50;
      const bh = h * 0.24;
      const baseY = y + 4;
      drawIsoBox(ctx, x, baseY, rx, ry, bh, baseColor, fillTop, fillLeft, fillRight, 1.4);

      // Two antennas
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.45, baseY - ry * 0.2);
      ctx.lineTo(x - rx * 0.45, baseY - 26);
      ctx.moveTo(x + rx * 0.25, baseY - ry * 0.55);
      ctx.lineTo(x + rx * 0.25, baseY - 30);
      ctx.stroke();

      // Wireless arcs
      ctx.strokeStyle = palette.cyan;
      ctx.lineWidth = 1.1;
      for (const r of [6, 11]) {
        ctx.beginPath();
        ctx.arc(x + rx * 0.25, baseY - 30, r, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }
      break;
    }

    case 'firewall': {
      // Isometric brick wall block (thin tall slab)
      const dx = 18, dy = 10, th = 6, hWall = 44;
      const bx = x, by = y - 16;

      // Top face
      ctx.fillStyle = fillTop;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx - dx, by - dy);
      ctx.lineTo(bx + dx, by - dy - 10);
      ctx.lineTo(bx + dx + th, by - dy - 10 + 4);
      ctx.lineTo(bx - dx + th, by - dy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front angled brick wall face
      ctx.fillStyle = fillLeft;
      ctx.beginPath();
      ctx.moveTo(bx - dx + th, by - dy + 4);
      ctx.lineTo(bx + dx + th, by - dy - 6);
      ctx.lineTo(bx + dx + th, by - dy - 6 + hWall);
      ctx.lineTo(bx - dx + th, by - dy + 4 + hWall);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Side face
      ctx.fillStyle = fillRight;
      ctx.beginPath();
      ctx.moveTo(bx - dx, by - dy);
      ctx.lineTo(bx - dx + th, by - dy + 4);
      ctx.lineTo(bx - dx + th, by - dy + 4 + hWall);
      ctx.lineTo(bx - dx, by - dy + hWall);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brick courses
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = hexToRgba(baseColor, 0.72);
      for (let row = 1; row <= 4; row++) {
        const ryOff = (hWall / 5) * row;
        ctx.beginPath();
        ctx.moveTo(bx - dx + th, by - dy + 4 + ryOff);
        ctx.lineTo(bx + dx + th, by - dy - 6 + ryOff);
        ctx.stroke();
      }
      for (let col = 1; col <= 3; col++) {
        const t = col / 4;
        const cxBrick = bx - dx + th + (2 * dx) * t;
        const cyTop = by - dy + 4 - 10 * t;
        for (let row = 0; row < 5; row++) {
          if ((row + col) % 2 === 0) {
            ctx.beginPath();
            ctx.moveTo(cxBrick, cyTop + (hWall / 5) * row);
            ctx.lineTo(cxBrick, cyTop + (hWall / 5) * (row + 1));
            ctx.stroke();
          }
        }
      }
      break;
    }

    case 'cloud': {
      // Iconic glowing multi-ring neon Internet Cloud (like images 2, 3, 5)
      const sx = w / 200;
      const sy = h / 130;
      ctx.save();
      ctx.translate(x, y + 6);
      ctx.scale(sx, sy);

      const traceCloud = (inset = 0) => {
        const s = 1 - inset;
        ctx.beginPath();
        ctx.moveTo(-54 * s, 38 * s);
        ctx.bezierCurveTo(-84 * s, 38 * s, -90 * s, -2 * s, -62 * s, -12 * s);
        ctx.bezierCurveTo(-60 * s, -48 * s, -12 * s, -64 * s, 14 * s, -40 * s);
        ctx.bezierCurveTo(44 * s, -54 * s, 82 * s, -26 * s, 72 * s, 4 * s);
        ctx.bezierCurveTo(94 * s, 14 * s, 84 * s, 40 * s, 54 * s, 38 * s);
        ctx.closePath();
      };

      // Outer ambient glow
      ctx.fillStyle = hexToRgba(baseColor, 0.10);
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = theme.glow ? 26 : 0;
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 3.2;
      traceCloud(0);
      ctx.fill();
      ctx.stroke();

      // Second inner neon ring
      ctx.shadowBlur = theme.glow ? 12 : 0;
      ctx.strokeStyle = hexToRgba('#ffffff', 0.78);
      ctx.lineWidth = 1.4;
      traceCloud(0.08);
      ctx.stroke();

      // Third faint dashed ring
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = hexToRgba(baseColor, 0.65);
      ctx.lineWidth = 1.1;
      traceCloud(0.18);
      ctx.stroke();
      ctx.setLineDash([]);

      // Digital pixel sparks around cloud
      ctx.fillStyle = baseColor;
      const sparks = [
        [-78, -22, 3], [-68, -42, 2], [62, -38, 3], [84, -8, 2.5],
        [-74, 24, 2], [74, 26, 2.5], [18, -56, 2], [-22, -52, 2],
      ];
      for (const [px, py, sz] of sparks) {
        ctx.fillRect(px, py, sz, sz);
      }
      ctx.restore();
      break;
    }

    case 'cell-tower': {
      ctx.lineWidth = 1.4;
      // Lattice pyramid
      ctx.beginPath();
      ctx.moveTo(x, y - 34);
      ctx.lineTo(x - 16, y + 32);
      ctx.moveTo(x, y - 34);
      ctx.lineTo(x + 16, y + 32);
      ctx.moveTo(x - 13, y + 18);
      ctx.lineTo(x + 13, y + 18);
      ctx.moveTo(x - 9, y + 2);
      ctx.lineTo(x + 9, y + 2);
      ctx.moveTo(x - 5, y - 14);
      ctx.lineTo(x + 5, y - 14);
      // X-bracing
      ctx.moveTo(x - 13, y + 18);
      ctx.lineTo(x + 9, y + 2);
      ctx.moveTo(x + 13, y + 18);
      ctx.lineTo(x - 9, y + 2);
      ctx.stroke();

      // Signal waves
      ctx.strokeStyle = palette.cyan;
      for (const r of [8, 15, 22]) {
        ctx.beginPath();
        ctx.arc(x, y - 32, r, -Math.PI * 0.85, -Math.PI * 0.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y - 32, r, -Math.PI * 0.55, -Math.PI * 0.15);
        ctx.stroke();
      }
      break;
    }

    case 'user-laptop': {
      // Person silhouette on left
      ctx.fillStyle = hexToRgba(baseColor, 0.22);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x - 20, y - 16, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 34, y + 16);
      ctx.quadraticCurveTo(x - 34, y - 4, x - 20, y - 4);
      ctx.quadraticCurveTo(x - 6, y - 4, x - 6, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Small laptop on right
      ctx.save();
      ctx.translate(x + 14, y + 6);
      ctx.scale(0.68, 0.68);
      drawNodeVisual(ctx, { x: 0, y: 0, w: 72, h: 64, type: 'laptop', color: node.color, locked }, palette, theme);
      ctx.restore();
      break;
    }

    case 'database': {
      const rx = w * 0.38;
      const ry = h * 0.15;
      const cylH = h * 0.56;
      const topY = y - cylH * 0.5;

      // Cylinder body
      ctx.fillStyle = fillLeft;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, topY, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(x + rx, topY + cylH);
      ctx.ellipse(x, topY + cylH, rx, ry, 0, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top cap
      ctx.fillStyle = fillTop;
      ctx.beginPath();
      ctx.ellipse(x, topY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mid platter rings
      for (const frac of [0.34, 0.68]) {
        ctx.beginPath();
        ctx.ellipse(x, topY + cylH * frac, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
      }
      break;
    }

    case 'load-balancer': {
      // Isometric diamond/hex hub with branching arrows
      const rx = w * 0.42;
      const ry = h * 0.34;
      ctx.fillStyle = fillTop;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - ry);
      ctx.lineTo(x + rx, y);
      ctx.lineTo(x, y + ry);
      ctx.lineTo(x - rx, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner arrows
      ctx.strokeStyle = palette.cyan;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.45, y);
      ctx.lineTo(x + rx * 0.42, y);
      ctx.moveTo(x - rx * 0.1, y);
      ctx.lineTo(x + rx * 0.32, y - ry * 0.38);
      ctx.moveTo(x - rx * 0.1, y);
      ctx.lineTo(x + rx * 0.32, y + ry * 0.38);
      ctx.stroke();
      break;
    }

    case 'queue': {
      // Horizontal retro message pipe with slots
      const hw = w * 0.44;
      const hh = h * 0.32;
      ctx.fillStyle = fillTop;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - hw, y - hh, hw * 2, hh * 2, 6);
      ctx.fill();
      ctx.stroke();

      // Message blocks inside
      ctx.fillStyle = hexToRgba(baseColor, 0.32);
      for (let i = -2; i <= 1; i++) {
        ctx.fillRect(x + i * 16 - 4, y - hh + 6, 11, hh * 2 - 12);
        ctx.strokeRect(x + i * 16 - 4, y - hh + 6, 11, hh * 2 - 12);
      }
      break;
    }

    case 'container': {
      const rx = w * 0.36;
      const ry = rx * 0.54;
      const bh = h * 0.46;
      drawIsoBox(ctx, x, y - bh * 0.48, rx, ry, bh, baseColor, fillTop, fillLeft, fillRight, 1.5);
      // Inner wireframe cube
      ctx.strokeStyle = hexToRgba(palette.cyan, 0.65);
      ctx.lineWidth = 1;
      drawIsoBox(ctx, x, y - bh * 0.32, rx * 0.46, ry * 0.46, bh * 0.46, hexToRgba(baseColor, 0.75), 'transparent', 'transparent', 'transparent', 1.0);
      break;
    }

    case 'shield': {
      const hw = w * 0.38;
      const hh = h * 0.44;
      ctx.fillStyle = fillTop;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - hh);
      ctx.lineTo(x + hw, y - hh * 0.55);
      ctx.lineTo(x + hw * 0.84, y + hh * 0.25);
      ctx.quadraticCurveTo(x + hw * 0.5, y + hh * 0.75, x, y + hh);
      ctx.quadraticCurveTo(x - hw * 0.5, y + hh * 0.75, x - hw * 0.84, y + hh * 0.25);
      ctx.lineTo(x - hw, y - hh * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawPadlock(ctx, x, y + 1, 0.72, baseColor);
      break;
    }

    // ---- General Flowchart & Callout Shapes ----
    case 'process': {
      ctx.fillStyle = hexToRgba(baseColor, 0.11);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Corner bracket ticks for retro CRT feel
      ctx.lineWidth = 2.2;
      const bx = x - w / 2, by = y - h / 2, len = 8;
      ctx.beginPath();
      ctx.moveTo(bx, by + len); ctx.lineTo(bx, by); ctx.lineTo(bx + len, by);
      ctx.moveTo(bx + w - len, by); ctx.lineTo(bx + w, by); ctx.lineTo(bx + w, by + len);
      ctx.moveTo(bx, by + h - len); ctx.lineTo(bx, by + h); ctx.lineTo(bx + len, by + h);
      ctx.moveTo(bx + w - len, by + h); ctx.lineTo(bx + w, by + h); ctx.lineTo(bx + w, by + h - len);
      ctx.stroke();
      break;
    }

    case 'decision': {
      ctx.fillStyle = hexToRgba(baseColor, 0.12);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - h / 2);
      ctx.lineTo(x + w / 2, y);
      ctx.lineTo(x, y + h / 2);
      ctx.lineTo(x - w / 2, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'terminator': {
      ctx.fillStyle = hexToRgba(baseColor, 0.13);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'io': {
      const skew = 16;
      ctx.fillStyle = hexToRgba(baseColor, 0.12);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + skew, y - h / 2);
      ctx.lineTo(x + w / 2, y - h / 2);
      ctx.lineTo(x + w / 2 - skew, y + h / 2);
      ctx.lineTo(x - w / 2, y + h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'callout': {
      // Exact match for AUTHENTICATION / DATA HOSTING / COMMUNICATION HUB badges in image 1!
      ctx.fillStyle = 'rgba(7, 26, 20, 0.82)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 7);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'circle': {
      const r = Math.min(w, h) * 0.48;
      ctx.fillStyle = hexToRgba(baseColor, 0.13);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'double-circle': {
      const r = Math.min(w, h) * 0.48;
      ctx.fillStyle = hexToRgba(baseColor, 0.13);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(x, y, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'hexagon': {
      const hw = w / 2;
      const hh = h / 2;
      const inset = Math.min(22, hw * 0.34);
      ctx.fillStyle = hexToRgba(baseColor, 0.12);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - hw + inset, y - hh);
      ctx.lineTo(x + hw - inset, y - hh);
      ctx.lineTo(x + hw, y);
      ctx.lineTo(x + hw - inset, y + hh);
      ctx.lineTo(x - hw + inset, y + hh);
      ctx.lineTo(x - hw, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'browser': {
      const bx = x - w / 2, by = y - h / 2;
      ctx.fillStyle = hexToRgba(baseColor, 0.10);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Title bar divider
      const barH = 17;
      ctx.beginPath();
      ctx.moveTo(bx, by + barH);
      ctx.lineTo(bx + w, by + barH);
      ctx.stroke();

      // Window traffic dots
      ctx.fillStyle = baseColor;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(bx + 10 + i * 8, by + barH / 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Address bar pill
      ctx.strokeStyle = hexToRgba(baseColor, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx + 36, by + 4.5, w - 44, 8, 3);
      ctx.stroke();

      // Subtle content wireframe blocks inside viewport
      ctx.fillStyle = hexToRgba(baseColor, 0.16);
      ctx.fillRect(bx + 10, by + barH + 10, w * 0.45, 10);
      ctx.fillRect(bx + 10, by + barH + 26, w - 20, h - barH - 36);
      break;
    }

    case 'code-block': {
      const bx = x - w / 2, by = y - h / 2;
      ctx.fillStyle = 'rgba(4, 18, 14, 0.88)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Header bar
      ctx.fillStyle = hexToRgba(baseColor, 0.14);
      ctx.fillRect(bx + 1, by + 1, w - 2, 16);
      ctx.beginPath();
      ctx.moveTo(bx, by + 17);
      ctx.lineTo(bx + w, by + 17);
      ctx.stroke();

      // Mini >_ glyph in header
      ctx.fillStyle = baseColor;
      ctx.fillRect(bx + 8, by + 6, 4, 5);
      ctx.fillRect(bx + 15, by + 9, 6, 2);
      break;
    }

    case 'document': {
      const hw = w * 0.40, hh = h * 0.46, fold = 16;
      ctx.fillStyle = hexToRgba(baseColor, 0.12);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - hw, y - hh);
      ctx.lineTo(x + hw - fold, y - hh);
      ctx.lineTo(x + hw, y - hh + fold);
      ctx.lineTo(x + hw, y + hh);
      ctx.lineTo(x - hw, y + hh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Folded corner
      ctx.beginPath();
      ctx.moveTo(x + hw - fold, y - hh);
      ctx.lineTo(x + hw - fold, y - hh + fold);
      ctx.lineTo(x + hw, y - hh + fold);
      ctx.stroke();

      // Document text lines
      ctx.strokeStyle = hexToRgba(baseColor, 0.65);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) {
        const ly = y - hh + 26 + i * 11;
        const len = i === 3 ? hw * 1.1 : hw * 1.45;
        ctx.beginPath();
        ctx.moveTo(x - hw + 10, ly);
        ctx.lineTo(x - hw + 10 + len, ly);
        ctx.stroke();
      }
      break;
    }

    case 'memory-row': {
      // Segmented horizontal byte/array/packet layout strip
      const bx = x - w / 2, by = y - h / 2;
      ctx.fillStyle = hexToRgba(baseColor, 0.11);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 4);
      ctx.fill();
      ctx.stroke();

      // Draw 4 cell dividers (or visual tick marks) so it reads like a memory/packet strip
      const cells = 4;
      ctx.strokeStyle = hexToRgba(baseColor, 0.42);
      ctx.lineWidth = 1.0;
      for (let i = 1; i < cells; i++) {
        const cxCell = bx + (w / cells) * i;
        ctx.beginPath();
        ctx.moveTo(cxCell, by);
        ctx.lineTo(cxCell, by + 9);
        ctx.moveTo(cxCell, by + h - 9);
        ctx.lineTo(cxCell, by + h);
        ctx.stroke();
      }
      break;
    }

    case 'chip': {
      // Square microchip with pins on all 4 sides
      const s = Math.min(w, h) * 0.62;
      const hs = s / 2;
      const pinLen = 9;
      ctx.lineWidth = 1.4;
      // Pins
      for (let i = -1; i <= 1; i++) {
        const off = i * (s * 0.28);
        ctx.beginPath();
        ctx.moveTo(x + off, y - hs); ctx.lineTo(x + off, y - hs - pinLen);
        ctx.moveTo(x + off, y + hs); ctx.lineTo(x + off, y + hs + pinLen);
        ctx.moveTo(x - hs, y + off); ctx.lineTo(x - hs - pinLen, y + off);
        ctx.moveTo(x + hs, y + off); ctx.lineTo(x + hs + pinLen, y + off);
        ctx.stroke();
      }
      // Outer die package
      ctx.fillStyle = hexToRgba(baseColor, 0.16);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - hs, y - hs, s, s, 5);
      ctx.fill();
      ctx.stroke();

      // Inner silicon die
      ctx.fillStyle = hexToRgba(palette.cyan, 0.18);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(x - hs * 0.56, y - hs * 0.56, s * 0.56, s * 0.56, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'actor': {
      ctx.fillStyle = hexToRgba(baseColor, 0.18);
      ctx.lineWidth = 1.6;
      // Head
      ctx.beginPath();
      ctx.arc(x, y - 18, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shoulders/body
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 26);
      ctx.quadraticCurveTo(x - 22, y + 2, x, y + 2);
      ctx.quadraticCurveTo(x + 22, y + 2, x + 22, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'key': {
      ctx.fillStyle = hexToRgba(baseColor, 0.18);
      ctx.lineWidth = 1.7;
      // Key bow (ring)
      ctx.beginPath();
      ctx.arc(x - 16, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 16, y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      // Key blade + teeth
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 26, y);
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 14, y + 9);
      ctx.moveTo(x + 22, y);
      ctx.lineTo(x + 22, y + 11);
      ctx.stroke();
      break;
    }

    case 'note': {
      const bx = x - w / 2, by = y - h / 2, fold = 14;
      ctx.fillStyle = hexToRgba(baseColor, 0.09);
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + w - fold, by);
      ctx.lineTo(bx + w, by + fold);
      ctx.lineTo(bx + w, by + h);
      ctx.lineTo(bx, by + h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(bx + w - fold, by);
      ctx.lineTo(bx + w - fold, by + fold);
      ctx.lineTo(bx + w, by + fold);
      ctx.stroke();
      break;
    }

    case 'text': {
      // Pure text annotation (no shape outline unless selected)
      break;
    }
  }

  ctx.restore();
}
