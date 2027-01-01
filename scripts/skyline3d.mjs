// Zero-dependency 3D oblique top-side isometric skyscraper contribution cityscape.
// Pure transparent root (fill="none" wireframe container), painter's sorted back-to-front,
// 3-face architectural shading, floor ticks on tall towers, GitHub-safe (no JS).

const r1 = (n) => Math.round(n * 10) / 10;

function poly(points, fill, stroke = "", sw = 0) {
  const pts = points.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");
  const st = stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : "";
  return `<polygon points="${pts}" fill="${fill}"${st}/>`;
}

/**
 * Group chronological contribution days into the last `numWeeks` (Sun..Sat) columns.
 */
function buildMatrix(days, numWeeks = 20) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return [];

  // Map date -> day object for quick lookup
  const byDate = new Map(sorted.map((d) => [d.date, d]));
  const lastDate = new Date(`${sorted[sorted.length - 1].date}T00:00:00Z`);
  // Align last column to the Saturday ending the latest week
  const endSat = new Date(lastDate);
  endSat.setUTCDate(endSat.getUTCDate() + (6 - endSat.getUTCDay()));

  const matrix = [];
  for (let w = numWeeks - 1; w >= 0; w--) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(endSat);
      dt.setUTCDate(dt.getUTCDate() - w * 7 - (6 - d));
      const iso = dt.toISOString().slice(0, 10);
      const found = byDate.get(iso);
      col.push(found || { date: iso, count: 0, level: 0, future: dt > lastDate });
    }
    matrix.push(col);
  }
  return matrix;
}

/**
 * Render the framed 3D isometric skyscraper contribution chart (960 x 336).
 * Root is 100% transparent with a crisp open 1px wireframe container border.
 */
export function renderSkyline3d(theme, contributions, meta = {}) {
  const W = 960;
  const H = 336;
  const numWeeks = meta.weeks ?? 20;
  const matrix = buildMatrix(contributions, numWeeks);

  // Sum stats across the displayed 20-week window
  let total = 0;
  let activeDays = 0;
  let maxCount = 1;
  for (const col of matrix) {
    for (const day of col) {
      if (day.future) continue;
      total += day.count;
      if (day.count > 0) activeDays++;
      if (day.count > maxCount) maxCount = day.count;
    }
  }

  // Oblique top-side isometric projection vectors (stretched cleanly across 960px)
  const dxW = 35;     // week axis: right and slightly down
  const dyW = 4.6;
  const dxD = -18;    // day-of-week axis: front-left
  const dyD = 12.2;
  const fillFrac = 0.78; // crisp street alleys between towers

  // Compute grid footprint bounds to center cleanly inside the wireframe viewport
  const gridMinX = (7 - 1) * dxD;
  const gridMaxX = numWeeks * dxW;
  const gridSpanX = gridMaxX - gridMinX;
  const originX = (W - gridSpanX) / 2 - gridMinX;
  const maxTowerH = 92;
  const originY = 118; // generous headroom so tallest skyscrapers never clip top border, airy above footer

  const pt = (wf, df, h = 0) => [originX + wf * dxW + df * dxD, originY + wf * dyW + df * dyD - h];

  const inset = (1 - fillFrac) / 2;
  const shapes = [];
  const beacons = [];
  let peakRank = [];

  for (let w = 0; w < matrix.length; w++) {
    for (let d = 0; d < 7; d++) {
      const cell = matrix[w][d];
      if (cell.future) continue;
      if (cell.count > 0) peakRank.push({ w, d, count: cell.count });
    }
  }
  peakRank.sort((a, b) => b.count - a.count);
  const topKeys = new Set(peakRank.slice(0, 2).map((p) => `${p.w},${p.d}`));

  // Painter's algorithm: back-to-front (w ascending, d ascending)
  for (let w = 0; w < matrix.length; w++) {
    for (let d = 0; d < 7; d++) {
      const cell = matrix[w][d];
      if (cell.future) continue;

      const w0 = w + inset;
      const w1 = w + 1 - inset;
      const d0 = d + inset;
      const d1 = d + 1 - inset;

      const b00 = pt(w0, d0, 0);
      const b10 = pt(w1, d0, 0);
      const b11 = pt(w1, d1, 0);
      const b01 = pt(w0, d1, 0);

      if (cell.count === 0) {
        // Empty city lot: quiet 1px wireframe ground tile
        shapes.push(poly([b00, b10, b11, b01], "none", theme.gridTile, 0.85));
        continue;
      }

      // Non-linear height curve so low days stay crisp low-rises and peak days soar
      const norm = Math.pow(cell.count / maxCount, 0.68);
      const level = Math.max(1, Math.min(4, cell.level || Math.ceil(norm * 4)));
      const h = Math.round(12 + norm * (maxTowerH - 12));

      const t00 = pt(w0, d0, h);
      const t10 = pt(w1, d0, h);
      const t11 = pt(w1, d1, h);
      const t01 = pt(w0, d1, h);

      // 3-face architectural shading (warm amber skyscrapers for busy/peak days L3-L4)
      const pal = level >= 3 ? theme.towerAccent : theme.towerMono;

      // Visible front-left face (d = d1 edge, running w0 -> w1)
      shapes.push(poly([b01, b11, t11, t01], pal.left, theme.towerEdge, 0.45));
      // Visible front-right face (w = w1 edge, running d0 -> d1)
      shapes.push(poly([b11, b10, t10, t11], pal.right, theme.towerEdge, 0.45));
      // Subtle horizontal floor/window ticks on mid-to-tall towers
      if (h >= 34) {
        for (let fh = 12; fh < h - 7; fh += 12) {
          const fl0 = pt(w0 + 0.1, d1, fh);
          const fl1 = pt(w1 - 0.1, d1, fh);
          shapes.push(
            `<line x1="${r1(fl0[0])}" y1="${r1(fl0[1])}" x2="${r1(fl1[0])}" y2="${r1(fl1[1])}" stroke="${pal.tick}" stroke-width="0.7" opacity="0.55"/>`
          );
        }
      }
      // Roof cap (brightest sunlit plane)
      shapes.push(poly([t00, t10, t11, t01], pal.top, pal.rim, 0.6));

      // Tiny roof beacon antenna on top 2 skyscrapers
      if (topKeys.has(`${w},${d}`) && h >= 42) {
        const cx = (t00[0] + t11[0]) / 2;
        const cy = (t00[1] + t11[1]) / 2;
        beacons.push(
          `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(cx)}" y2="${r1(cy - 8)}" stroke="${pal.rim}" stroke-width="1"/>` +
            `<circle class="bcn" cx="${r1(cx)}" cy="${r1(cy - 9)}" r="1.8" fill="${theme.accent}"/>`
        );
      }
    }
  }

  const leftNotch = `contributions · ${numWeeks} weeks`;
  const rightNotch = `${total.toLocaleString("en-US")} contributions · ${activeDays} active days`;
  const leftEnd = Math.round(22 + leftNotch.length * 12 * 0.61 + 8);
  const rightStart = Math.round(W - 22 - rightNotch.length * 12 * 0.61 - 8);
  const langs = meta.langsInline ? `${meta.langsInline} · rebuilt every 12h` : "rebuilt every 12h";

  // Open 1px rounded wireframe frame broken at the top notches so ZERO background rect masks GitHub's bg!
  const framePath = [
    `M ${leftEnd} 10 H ${rightStart}`,
    `M ${W - 14} 10 H ${W - 10} Q ${W - 1} 10 ${W - 1} 19 V ${H - 10} Q ${W - 1} ${H - 1} ${W - 10} ${H - 1} H 10 Q 1 ${H - 1} 1 ${H - 10} V 19 Q 1 10 10 10 H 14`,
  ].join(" ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${total} GitHub contributions across ${activeDays} active days in the last ${numWeeks} weeks">
<style>
text{font-family:${meta.mono}}
.bcn{animation:bcnPulse 2.8s ease-in-out infinite}
@keyframes bcnPulse{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.bcn{animation:none;opacity:.85}}
</style>
<path d="${framePath}" fill="none" stroke="${theme.hairline}" stroke-width="1.15" stroke-linecap="round"/>
<text x="20" y="14" font-size="12" font-weight="500" fill="${theme.inkMuted}">${leftNotch}</text>
<text x="${W - 20}" y="14" text-anchor="end" font-size="12" font-weight="500" fill="${theme.inkMuted}">${rightNotch}</text>
<g aria-hidden="true">${shapes.join("")}${beacons.join("")}</g>
<text x="22" y="${H - 16}" font-size="11.5" fill="${theme.inkMuted}">${numWeeks}w ago</text>
<text x="84" y="${H - 16}" font-size="11.5" fill="${theme.inkFaint}">──────▶</text>
<text x="148" y="${H - 16}" font-size="11.5" fill="${theme.inkMuted}">today</text>
<text x="${W - 22}" y="${H - 16}" text-anchor="end" font-size="11.5" fill="${theme.inkMuted}">${langs}</text>
</svg>`;
}
