// Zero-dependency high-res transparent 3D Unicode Braille wireframe engine.
// Renders a geodesic outer icosahedron + counter-rotating inner octahedron core
// onto a 2x4 sub-pixel-per-cell Braille grid (36x16 cells = 72x64 dot resolution).
// Zero background fill, pure SVG + CSS stepped loop, GitHub-safe (no JS).

function rotateXYZ([x, y, z], rx, ry, rz) {
  // Rotate around X
  let cx = Math.cos(rx), sx = Math.sin(rx);
  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  let x1 = x;
  // Rotate around Y
  let cy = Math.cos(ry), sy = Math.sin(ry);
  let x2 = x1 * cy + z1 * sy;
  let z2 = -x1 * sy + z1 * cy;
  let y2 = y1;
  // Rotate around Z
  let cz = Math.cos(rz), sz = Math.sin(rz);
  let x3 = x2 * cz - y2 * sz;
  let y3 = x2 * sz + y2 * cz;
  return [x3, y3, z2];
}

function buildIcosahedron(radius = 1.0) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const verts = raw.map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [(x / l) * radius, (y / l) * radius, (z / l) * radius];
  });
  // Exact edge length on unit icosahedron is 2 / sqrt(1 + phi^2) ~= 1.0515
  const edges = [];
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const d = Math.hypot(
        verts[i][0] - verts[j][0],
        verts[i][1] - verts[j][1],
        verts[i][2] - verts[j][2]
      );
      if (d < 1.15 * radius) edges.push([i, j]);
    }
  }
  return { verts, edges };
}

function buildOctahedron(radius = 0.48) {
  const verts = [
    [radius, 0, 0], [-radius, 0, 0],
    [0, radius, 0], [0, -radius, 0],
    [0, 0, radius], [0, 0, -radius],
  ];
  const edges = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  return { verts, edges };
}

const OUTER = buildIcosahedron(1.0);
const INNER = buildOctahedron(0.47);

// Unicode Braille dot bit positions inside a 2x4 cell:
// (0,0)=0x01  (1,0)=0x08
// (0,1)=0x02  (1,1)=0x10
// (0,2)=0x04  (1,2)=0x20
// (0,3)=0x40  (1,3)=0x80
const BRAILLE_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

// Layers: 0 = outer-back (faint), 1 = outer-front (primary), 2 = inner core (accent)
function rasterizeFrame(t, { cols, rows }) {
  const dw = cols * 2;
  const dh = rows * 4;
  const cellMask = new Uint8Array(cols * rows);
  const cellLayer = new Uint8Array(cols * rows);
  const cellZ = new Float32Array(cols * rows);
  cellZ.fill(-1e9);

  // Use a subtle non-zero start angle so Frame 0 looks sculptural & balanced
  const ang = t * Math.PI * 2;
  const outerRx = 0.42 + Math.sin(ang) * 0.14;
  const outerRy = 0.34 + ang;
  const outerRz = 0.12 + Math.cos(ang) * 0.08;

  const innerRx = -0.35 - ang;
  const innerRy = 0.28 - ang * 1.0; // exact integer harmonic for seamless loop
  const innerRz = 0.55 + Math.sin(ang) * 0.25;

  const camDist = 3.45;
  // Slightly wider than tall inside dot-space? Actually Braille cells are ~1:1.6..1:1.8,
  // and each cell holds 2x4 dots (ratio 1:2), so dot spacing is nearly square!
  const scale = Math.min(dw, dh) * 0.46;

  function project(v) {
    const pz = camDist - v[2];
    const inv = camDist / pz;
    return [
      dw * 0.5 + v[0] * scale * inv * 0.88,
      dh * 0.5 - v[1] * scale * inv * 0.90,
      v[2],
    ];
  }

  function plotDot(px, py, z, layer) {
    const ix = Math.round(px);
    const iy = Math.round(py);
    if (ix < 0 || ix >= dw || iy < 0 || iy >= dh) return;
    const cx = ix >> 1;
    const cy = iy >> 2;
    const k = cy * cols + cx;
    const bit = BRAILLE_BITS[iy & 3][ix & 1];
    cellMask[k] |= bit;

    // Priority: inner accent core always wins its cell, otherwise closest Z wins
    if (layer === 2) {
      cellLayer[k] = 2;
      cellZ[k] = Math.max(cellZ[k], z + 0.5);
    } else if (cellLayer[k] !== 2 && z > cellZ[k]) {
      cellZ[k] = z;
      cellLayer[k] = layer;
    }
  }

  function drawLine(a, b, layer) {
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))
    );
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = a[0] + (b[0] - a[0]) * u;
      const y = a[1] + (b[1] - a[1]) * u;
      const z = a[2] + (b[2] - a[2]) * u;
      plotDot(x, y, z, layer);
    }
  }

  // Outer icosahedron edges (depth-split into faint back vs crisp front)
  const oProj = OUTER.verts.map((v) => project(rotateXYZ(v, outerRx, outerRy, outerRz)));
  for (const [i, j] of OUTER.edges) {
    const a = oProj[i];
    const b = oProj[j];
    const avgZ = (a[2] + b[2]) * 0.5;
    drawLine(a, b, avgZ >= -0.05 ? 1 : 0);
  }

  // Inner counter-rotating octahedron core (surgical warm accent)
  const iProj = INNER.verts.map((v) => project(rotateXYZ(v, innerRx, innerRy, innerRz)));
  for (const [i, j] of INNER.edges) {
    drawLine(iProj[i], iProj[j], 2);
  }

  return { cellMask, cellLayer };
}

function encodeBrailleFrame(cellMask, cellLayer, { cols, rows, x, y, cellW, cellH, fontSize }) {
  let out = "";
  for (let r = 0; r < rows; r++) {
    let last = cols - 1;
    while (last >= 0 && cellMask[r * cols + last] === 0) last--;
    if (last < 0) continue;

    let first = 0;
    while (first <= last && cellMask[r * cols + first] === 0) first++;

    let spans = "";
    let runStart = first;
    while (runStart <= last) {
      const m0 = cellMask[r * cols + runStart];
      const l0 = m0 === 0 ? -1 : cellLayer[r * cols + runStart];
      let runEnd = runStart + 1;
      while (runEnd <= last) {
        const m = cellMask[r * cols + runEnd];
        const l = m === 0 ? -1 : cellLayer[r * cols + runEnd];
        if (l !== l0) break;
        runEnd++;
      }
      let seg = "";
      for (let c = runStart; c < runEnd; c++) {
        const mask = cellMask[r * cols + c];
        // Use plain ASCII space for empty cells (NEVER U+2800 blank) for uniform width
        seg += mask === 0 ? " " : String.fromCharCode(0x2800 + mask);
      }
      // Layer 1 (outer-front) and spaces inherit parent fill directly (zero extra tag bytes!)
      if (l0 === 0) {
        spans += `<tspan class="k">${seg}</tspan>`;
      } else if (l0 === 2) {
        spans += `<tspan class="a">${seg}</tspan>`;
      } else {
        spans += seg;
      }
      runStart = runEnd;
    }

    const tx = Math.round((x + first * cellW) * 10) / 10;
    const ty = Math.round((y + r * cellH + fontSize * 0.85) * 10) / 10;
    out += `<text x="${tx}" y="${ty}">${spans}</text>`;
  }
  return out;
}

/**
 * Renders a transparent 24-frame CSS-animated 3D Braille wireframe sculpture.
 * Returns `{ css, markup }`.
 */
export function renderBraille3d(theme, opts = {}) {
  const cols = opts.cols ?? 34;
  const rows = opts.rows ?? 16;
  const frames = opts.frames ?? 24;
  const cellW = opts.cellW ?? 8.6;
  const cellH = opts.cellH ?? 14.8;
  const fontSize = opts.fontSize ?? 14.2;
  const duration = opts.duration ?? 6.0;
  const x = opts.x ?? 616;
  const y = opts.y ?? 16;

  const stepPct = (100 / frames).toFixed(3);
  let css = `.b3d{opacity:0;animation:b3dLoop ${duration}s steps(1,end) infinite;font-size:${fontSize}px;fill:${theme.inkPrimary}}`;
  css += `.k{fill:${theme.inkFaint}}.a{fill:${theme.accent}}`;
  css += `@keyframes b3dLoop{0%{opacity:1}${stepPct}%,100%{opacity:0}}`;
  for (let i = 0; i < frames; i++) {
    const delay = i === 0 ? "0s" : `${((i * duration) / frames).toFixed(3)}s`;
    css += `.bf${i}{animation-delay:${delay}}`;
  }
  css += `.bf0{opacity:1}`;
  css += `@media (prefers-reduced-motion:reduce){.b3d{animation:none;opacity:0}.bf0{opacity:1}}`;

  const groups = [];
  for (let i = 0; i < frames; i++) {
    const t = i / frames;
    const { cellMask, cellLayer } = rasterizeFrame(t, { cols, rows });
    const inner = encodeBrailleFrame(cellMask, cellLayer, {
      cols,
      rows,
      x,
      y,
      cellW,
      cellH,
      fontSize,
    });
    groups.push(`<g class="b3d bf${i}">${inner}</g>`);
  }

  return {
    css,
    markup: `<g aria-hidden="true" xml:space="preserve">${groups.join("")}</g>`,
  };
}
