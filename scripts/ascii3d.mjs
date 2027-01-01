// Zero-dependency 3D ASCII extruded floating isometric "Z" monogram renderer.
// Outputs pure SVG + CSS stepped keyframe animation (no JS, GitHub-safe).

// Strictly 7-bit ASCII, zero XML-special characters (<, >, &).
const RAMP = " .,:;+=*#%@";

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function rotatePoint([x, y, z], yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  // Rotate around Y (yaw)
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  // Rotate around X (pitch)
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;
  return [x1, y2, z2];
}

// Build a clean, chunky 3D extruded "Z" point+normal cloud by sampling
// a signed/voxel grid of the letter Z and keeping only exposed surface faces.
// Each face sample carries position, outward normal, and an edge/bevel flag.
function buildZSurface() {
  const SAMPLES_X = 28;
  const SAMPLES_Y = 30;
  const SAMPLES_Z = 10;

  // Dimensions in model space (centered at origin)
  const W = 1.56;
  const H = 1.88;
  const D = 0.68;        // richer extruded 3D slab depth
  const barH = 0.42;     // top and bottom horizontal bars
  const diagW = 0.44;    // clean geometric diagonal stroke

  // Inside test for a bold, crisp geometric Z in the XY plane
  function insideZ(x, y) {
    if (Math.abs(x) > W / 2 || Math.abs(y) > H / 2) return false;
    // Top bar
    if (y >= H / 2 - barH) return true;
    // Bottom bar
    if (y <= -H / 2 + barH) return true;
    // Diagonal connecting top-right (W/2 - 0.08, H/2 - barH*0.5)
    // to bottom-left (-W/2 + 0.08, -H/2 + barH*0.5)
    const ax = -W / 2 + 0.06, ay = -H / 2 + barH * 0.52;
    const bx = W / 2 - 0.06, by = H / 2 - barH * 0.52;
    const abx = bx - ax, aby = by - ay;
    const ab2 = abx * abx + aby * aby;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / ab2));
    const px = ax + abx * t;
    const py = ay + aby * t;
    const dist = Math.hypot(x - px, y - py);
    return dist <= diagW * 0.56;
  }

  // Build 3D occupancy grid
  const occ = new Uint8Array(SAMPLES_X * SAMPLES_Y * SAMPLES_Z);
  const idx = (ix, iy, iz) => (iz * SAMPLES_Y + iy) * SAMPLES_X + ix;
  const dx = W / SAMPLES_X;
  const dy = H / SAMPLES_Y;
  const dz = D / SAMPLES_Z;

  for (let iz = 0; iz < SAMPLES_Z; iz++) {
    for (let iy = 0; iy < SAMPLES_Y; iy++) {
      const y = -H / 2 + (iy + 0.5) * dy;
      for (let ix = 0; ix < SAMPLES_X; ix++) {
        const x = -W / 2 + (ix + 0.5) * dx;
        if (insideZ(x, y)) occ[idx(ix, iy, iz)] = 1;
      }
    }
  }

  const isSolid = (ix, iy, iz) =>
    ix >= 0 && ix < SAMPLES_X && iy >= 0 && iy < SAMPLES_Y && iz >= 0 && iz < SAMPLES_Z
      ? occ[idx(ix, iy, iz)] === 1
      : false;

  // Emit dense face centers for every exposed voxel face.
  const faces = [
    { d: [1, 0, 0], n: [1, 0, 0] },
    { d: [-1, 0, 0], n: [-1, 0, 0] },
    { d: [0, 1, 0], n: [0, 1, 0] },
    { d: [0, -1, 0], n: [0, -1, 0] },
    { d: [0, 0, 1], n: [0, 0, 1] },
    { d: [0, 0, -1], n: [0, 0, -1] },
  ];

  const surfels = [];
  for (let iz = 0; iz < SAMPLES_Z; iz++) {
    const z = -D / 2 + (iz + 0.5) * dz;
    for (let iy = 0; iy < SAMPLES_Y; iy++) {
      const y = -H / 2 + (iy + 0.5) * dy;
      for (let ix = 0; ix < SAMPLES_X; ix++) {
        if (!isSolid(ix, iy, iz)) continue;
        const x = -W / 2 + (ix + 0.5) * dx;
        // Count how many neighbors are empty to highlight outer chamfer/rim edges
        let exposed = 0;
        for (const f of faces) {
          if (!isSolid(ix + f.d[0], iy + f.d[1], iz + f.d[2])) exposed++;
        }
        const isEdge = exposed >= 2;
        for (const f of faces) {
          if (!isSolid(ix + f.d[0], iy + f.d[1], iz + f.d[2])) {
            surfels.push({
              p: [x + f.d[0] * dx * 0.5, y + f.d[1] * dy * 0.5, z + f.d[2] * dz * 0.5],
              n: f.n,
              edge: isEdge,
            });
          }
        }
      }
    }
  }
  return surfels;
}

// Cache surface geometry across light/dark builds in the same process.
const Z_SURFELS = buildZSurface();

function projectFrame(yaw, pitch, yOffset, { cols, rows, cellAspect }) {
  const size = cols * rows;
  const zbuf = new Float32Array(size);
  zbuf.fill(-1e9);
  const chbuf = new Array(size).fill(" ");
  const bucket = new Uint8Array(size); // 0=dim, 1=muted, 2=body, 3=bright, 4=accent

  const keyLight = norm([-0.38, 0.52, 0.92]);
  const fillLight = norm([0.55, -0.25, 0.2]);
  const camDist = 5.4;
  const scaleY = rows * 0.58;
  const scaleX = (scaleY / cellAspect) * 1.12;

  for (let i = 0; i < Z_SURFELS.length; i++) {
    const s = Z_SURFELS[i];
    const [rx, ry, rz] = rotatePoint([s.p[0], s.p[1], s.p[2]], yaw, pitch);
    const [nx, ny, nz] = rotatePoint(s.n, yaw, pitch);

    // Back-face cull in view space (camera sits at +Z looking toward origin)
    if (nz <= -0.04) continue;

    const pz = camDist - rz;
    const invZ = 1 / pz;
    const fx = cols / 2 + rx * scaleX * invZ * (camDist * 0.58);
    const fy = rows / 2 - (ry + yOffset + 0.06) * scaleY * invZ * (camDist * 0.58);
    const col = Math.round(fx);
    const row = Math.round(fy);
    if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

    const k = row * cols + col;
    if (invZ <= zbuf[k]) continue;
    zbuf[k] = invZ;

    // Lambertian + subtle rim lighting
    const diff = Math.max(0, dot([nx, ny, nz], keyLight));
    const fill = Math.max(0, dot([nx, ny, nz], fillLight)) * 0.25;
    const rim = Math.pow(1 - Math.max(0, nz), 2.2) * 0.22;
    const lum = Math.max(0, Math.min(1, 0.16 + diff * 0.74 + fill + rim));

    // Color by face orientation + luminance so the 3D volume pops unmistakably:
    // - top face / upward chamfer = surgical warm accent
    // - lit front face            = bright chalk (# / %)
    // - side extruded wall        = muted / dim (= / : / ;)
    const isTopFace = s.n[1] > 0.5;
    const isFrontFace = s.n[2] > 0.5;
    const isBackFace = s.n[2] < -0.5;

    let finalLum = lum;
    if (isTopFace) {
      finalLum = Math.max(0.75, Math.min(1, lum + 0.16));
      bucket[k] = 4; // surgical amber top plane
    } else if (isFrontFace) {
      finalLum = Math.max(0.68, Math.min(0.92, lum));
      bucket[k] = 3; // crisp bright front face
    } else if (isBackFace) {
      finalLum = Math.max(0.45, Math.min(0.72, lum));
      bucket[k] = 2; // softer back face
    } else {
      // Extruded side walls: distinctly darker so depth pops!
      finalLum = Math.max(0.22, Math.min(0.54, lum * 0.72));
      bucket[k] = finalLum >= 0.36 ? 1 : 0;
    }

    const ri = Math.max(1, Math.min(RAMP.length - 1, Math.round(finalLum * (RAMP.length - 1))));
    chbuf[k] = RAMP[ri];
  }

  return { chbuf, bucket };
}

function encodeFrameRows(chbuf, bucket, { cols, rows, x, y, cellW, cellH, fontSize, colors }) {
  let out = "";
  for (let r = 0; r < rows; r++) {
    // Trim trailing spaces so XML stays super compact
    let last = cols - 1;
    while (last >= 0 && chbuf[r * cols + last] === " ") last--;
    if (last < 0) continue;

    // Trim leading spaces and shift x directly to avoid extra whitespace bytes
    let first = 0;
    while (first <= last && chbuf[r * cols + first] === " ") first++;

    let spans = "";
    let runStart = first;
    while (runStart <= last) {
      const b = chbuf[r * cols + runStart] === " " ? -1 : bucket[r * cols + runStart];
      let runEnd = runStart + 1;
      while (runEnd <= last) {
        const nb = chbuf[r * cols + runEnd] === " " ? -1 : bucket[r * cols + runEnd];
        // Spaces join into the active color run cleanly so we don't split tspans needlessly
        if (nb !== -1 && b !== -1 && nb !== b) break;
        if (b === -1 && nb !== -1) break;
        runEnd++;
      }
      const text = chbuf.slice(r * cols + runStart, r * cols + runEnd).join("");
      if (b === -1) {
        spans += text;
      } else {
        spans += `<tspan fill="${colors[b]}">${text}</tspan>`;
      }
      runStart = runEnd;
    }

    const tx = (x + first * cellW).toFixed(1);
    const ty = (y + r * cellH + fontSize * 0.85).toFixed(1);
    out += `<text x="${tx}" y="${ty}" xml:space="preserve">${spans}</text>`;
  }
  return out;
}

/**
 * Generates CSS + SVG markup for a 24-frame orbiting 3D ASCII isometric "Z".
 * Returns `{ css, markup }`.
 */
export function renderAscii3dMonogram(theme, opts = {}) {
  const cols = opts.cols ?? 30;
  const rows = opts.rows ?? 14;
  const frames = opts.frames ?? 24;
  const cellW = opts.cellW ?? 9.6;
  const cellH = opts.cellH ?? 16.0;
  const fontSize = opts.fontSize ?? 15.5;
  const duration = opts.duration ?? 5.4;
  const x = opts.x ?? 804;
  const y = opts.y ?? 70;
  const cellAspect = cellW / cellH;

  // On light paper, darkest ink sits on bright lit surfaces? Wait: keep shading
  // physically readable on BOTH dark and light themes:
  // - dark theme: shadow = inkDim, lit face = inkBright, glint = accent
  // - light theme: shadow/back-face = inkDim (soft stone), lit front face = inkBright (deep charcoal), glint = accent
  const colors = [
    theme.inkDim,
    theme.inkMuted,
    theme.inkBody,
    theme.inkBright,
    theme.accent,
  ];

  // Build frame-switching CSS using steps(1, end) so each frame snaps crisply.
  let css = `.a3d{opacity:0;animation:a3dLoop ${duration}s steps(1,end) infinite;font-size:${fontSize}px;font-weight:700}`;
  const stepPct = 100 / frames;
  // Compact CSS animation via per-frame negative delay!
  // Only ONE @keyframes definition is needed instead of 24!
  const onEnd = stepPct.toFixed(3);
  css += `@keyframes a3dLoop{0%{opacity:1}${onEnd}%,100%{opacity:0}}`;
  for (let i = 0; i < frames; i++) {
    const delay = (-((frames - i) % frames) * (duration / frames)).toFixed(3);
    // Use positive start offset so f0 is visible at t=0
    const d = i === 0 ? "0s" : `${(-duration + (i * duration) / frames).toFixed(3)}s`;
    css += `.f${i}{animation-delay:${i === 0 ? "0s" : `${(i * duration / frames).toFixed(3)}s`}}`;
    void delay;
    void d;
  }
  // Override initial state for f0 so static SVG viewers (rsvg-convert) show Frame 0
  css += `.f0{opacity:1}`;
  css += `@media (prefers-reduced-motion:reduce){.a3d{animation:none;opacity:0}.f0{opacity:1}}`;

  // Wait: CSS negative vs positive animation-delay check!
  // With `animation-delay: +d`, frame i is invisible before t=d during the first loop
  // (fine on looping GIF/SVG, wait — at t=0 ONLY f0 should be visible!).
  // Negative delay wraps immediately into the active loop cleanly with zero dead frames.
  // Actually let's check both: at t=0, positive delay > 0 leaves opacity at stylesheet value (0),
  // so f0 is ON for [0, dt), f1 turns ON at t=dt for [dt, 2dt), etc.!
  // That means at t=0 exact, f0 is 1 and f1..f23 are 0 — perfect for BOTH animation and static render!

  const frameGroups = [];
  for (let i = 0; i < frames; i++) {
    const t = i / frames;
    // Frame 0 = crisp 3/4 isometric hero angle (-24 deg yaw, +16 deg pitch)
    const yaw = (-24 * Math.PI) / 180 + t * Math.PI * 2;
    const pitch = ((16 + Math.sin(t * Math.PI * 2) * 5) * Math.PI) / 180;
    const yOffset = Math.sin(t * Math.PI * 2) * 0.06;

    const { chbuf, bucket } = projectFrame(yaw, pitch, yOffset, {
      cols,
      rows,
      cellAspect,
    });
    const inner = encodeFrameRows(chbuf, bucket, {
      cols,
      rows,
      x,
      y,
      cellW,
      cellH,
      fontSize,
      colors,
    });
    frameGroups.push(`<g class="a3d f${i}">${inner}</g>`);
  }

  // Subtle floating shadow/pedestal bar beneath the 3D monogram
  const pedX = (x + (cols * cellW) / 2).toFixed(1);
  const pedY = (y + rows * cellH + 8).toFixed(1);
  const pedestal =
    `<text x="${pedX}" y="${pedY}" text-anchor="middle" font-size="13" fill="${theme.inkMuted}" opacity="0.55" letter-spacing="2" class="ped">· · ═══ · ·</text>`;

  // Fix CSS pedestal breathing gently in sync with the Z bob
  css += `.ped{animation:pedPulse ${duration}s ease-in-out infinite}@keyframes pedPulse{0%,100%{opacity:.4}50%{opacity:.85}}`;
  css += `@media (prefers-reduced-motion:reduce){.ped{animation:none;opacity:.65}}`;

  return {
    css,
    markup: `<g aria-hidden="true">${frameGroups.join("")}${pedestal}</g>`,
  };
}
