// Borderless flat wordmark and chunky smelt-thickness animated pixel cat mascot.
// Zero background fills, zero emojis, zero em dashes, strict reduced-motion fallback.

const FONT_5X5 = {
  Z: ["11111", "00010", "00100", "01000", "11111"],
  A: ["01110", "10001", "11111", "10001", "10001"],
  K: ["10010", "10100", "11000", "10100", "10010"],
  I: ["111", "010", "010", "010", "111"],
};

/**
 * Renders a crisp, flat, solid 5-row geometric block wordmark ("ZAKKI.")
 * with zero gradient and a single surgical accent dot.
 */
export function renderWordmark(theme, x, y, px = 7.5, text = "ZAKKI") {
  const cols = [];
  for (let i = 0; i < text.length; i++) {
    const g = FONT_5X5[text[i]];
    if (!g) continue;
    if (i > 0) cols.push(null);
    for (let c = 0; c < g[0].length; c++) {
      cols.push(g.map((row) => row[c] === "1"));
    }
  }

  const gap = Math.max(0.8, px * 0.14);
  const sz = (px - gap).toFixed(2);
  const rects = [];

  for (let c = 0; c < cols.length; c++) {
    const col = cols[c];
    if (!col) continue;
    for (let r = 0; r < col.length; r++) {
      if (!col[r]) continue;
      rects.push(
        `<rect x="${(x + c * px).toFixed(1)}" y="${(y + r * px).toFixed(1)}" width="${sz}" height="${sz}" rx="0.8" fill="${theme.inkPrimary}"/>`
      );
    }
  }

  const dotX = (x + (cols.length + 0.8) * px).toFixed(1);
  const dotY = (y + 4 * px).toFixed(1);
  rects.push(
    `<rect x="${dotX}" y="${dotY}" width="${sz}" height="${sz}" rx="0.8" fill="${theme.accent}"/>`
  );

  return {
    width: (cols.length + 2) * px,
    height: 5 * px,
    markup: `<g aria-hidden="true">${rects.join("")}</g>`,
  };
}

/**
 * Chunky smelt-thickness sitting pixel cat (14x11 grid) with thick body/ears/paws
 * contrasted against crisp recessed face, delicate 1px whiskers, and 3 animated poses:
 *   0: smug side-eye (default & reduced-motion pose)
 *   1: annoyed squint + ear twitch + amber '!'
 *   2: cheeky blep + impatient front paw tap
 */
export function renderAnnoyingCat(theme, x, y, px = 5.4) {
  const gap = 0.35;
  const r = (c, row, w, h, fill, rx = 0.9, extra = "") =>
    `<rect x="${(x + c * px).toFixed(1)}" y="${(y + row * px).toFixed(1)}" width="${(w * px - gap).toFixed(1)}" height="${(h * px - gap).toFixed(1)}" rx="${rx}" fill="${fill}"${extra}/>`;

  const whiskerLine = (x1, y1, x2, y2) =>
    `<line x1="${(x + x1 * px).toFixed(1)}" y1="${(y + y1 * px).toFixed(1)}" x2="${(x + x2 * px).toFixed(1)}" y2="${(y + y2 * px).toFixed(1)}" stroke="${theme.catShade}" stroke-width="1.15" stroke-linecap="round"/>`;

  // Shared plump head + sitting loaf body + delicate whiskers
  const bodyBase = [
    // Chubby head block (rows 2..6.6, cols 1.2..11.2)
    r(1.2, 2.0, 10.0, 4.7, theme.catBody, 2.4),
    // Soft cheek/body step (rows 6.4..10.2, cols 0.8..11.6)
    r(0.8, 6.2, 10.8, 3.8, theme.catBody, 2.2),
    // Recessed dark face mask so bright eyes pop on both GitHub dark & light
    r(2.0, 2.7, 8.4, 3.3, theme.catFace, 1.8),
    // Delicate thin whiskers contrasting with thick block silhouette
    whiskerLine(0.0, 4.0, 1.4, 3.8),
    whiskerLine(0.0, 4.9, 1.4, 4.9),
    whiskerLine(11.0, 3.8, 12.4, 4.0),
    whiskerLine(11.0, 4.9, 12.4, 4.9),
    // Little belly patch
    r(3.7, 7.2, 5.0, 2.3, theme.catBelly, 1.6),
    // Left chunky paw (always planted)
    r(2.3, 9.4, 2.4, 1.4, theme.catShade, 1.1),
  ].join("");

  // Pose 0: Smug side-eye, ears upright, thick fluffy tail curled high
  const pose0 = [
    // Ears
    r(1.5, 0.2, 2.4, 2.1, theme.catBody, 0.8),
    r(2.2, 0.9, 1.1, 1.1, theme.accent, 0.4),
    r(8.5, 0.2, 2.4, 2.1, theme.catBody, 0.8),
    r(9.1, 0.9, 1.1, 1.1, theme.accent, 0.4),
    // Side-eye bright pupils shifted right
    r(4.3, 3.3, 1.5, 1.6, theme.catEye, 0.5),
    r(8.1, 3.3, 1.5, 1.6, theme.catEye, 0.5),
    // Subtle heavy upper eyelid shading for smug mood
    r(4.2, 3.1, 1.7, 0.5, theme.catBody, 0.2),
    r(8.0, 3.1, 1.7, 0.5, theme.catBody, 0.2),
    // Tiny cute 'w' snout
    `<path d="M${(x + 5.25 * px).toFixed(1)} ${(y + 5.15 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(0.4 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(-0.35 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(0.35 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(-0.4 * px).toFixed(1)}" fill="none" stroke="${theme.catEye}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    // Right chunky paw planted
    r(7.7, 9.4, 2.4, 1.4, theme.catShade, 1.1),
    // Thick tail curled high
    r(11.3, 7.6, 1.8, 2.2, theme.catShade, 1.0),
    r(12.2, 5.2, 1.6, 3.4, theme.catShade, 1.0),
    r(12.4, 4.4, 1.5, 1.2, theme.catBody, 0.8),
  ].join("");

  // Pose 1: Annoyed squint + ear twitch + crisp amber '!'
  const pose1 = [
    // Left ear upright, right ear dipped (twitch!)
    r(1.5, 0.2, 2.4, 2.1, theme.catBody, 0.8),
    r(2.2, 0.9, 1.1, 1.1, theme.accent, 0.4),
    r(8.6, 0.8, 2.6, 1.5, theme.catBody, 0.8),
    r(9.2, 1.2, 1.1, 0.8, theme.accent, 0.4),
    // Flat judging slit eyes
    r(3.2, 3.85, 2.3, 0.72, theme.catEye, 0.4),
    r(7.1, 3.85, 2.3, 0.72, theme.catEye, 0.4),
    // Tiny stern flat mouth
    r(5.6, 5.1, 1.3, 0.45, theme.catEye, 0.2),
    // Right chunky paw planted
    r(7.7, 9.4, 2.4, 1.4, theme.catShade, 1.1),
    // Tail flicked down flat
    r(11.3, 8.6, 2.8, 1.4, theme.catShade, 0.9),
    // Annoyed amber '!' popping above ear
    r(12.1, 0.2, 1.1, 2.2, theme.accent, 0.5),
    r(12.1, 2.9, 1.1, 1.0, theme.accent, 0.5),
  ].join("");

  // Pose 2: Cheeky blep + impatient paw tap
  const pose2 = [
    // Ears perked tall
    r(1.5, 0.0, 2.4, 2.3, theme.catBody, 0.8),
    r(2.2, 0.7, 1.1, 1.2, theme.accent, 0.4),
    r(8.5, 0.0, 2.4, 2.3, theme.catBody, 0.8),
    r(9.1, 0.7, 1.1, 1.2, theme.accent, 0.4),
    // Wide innocent bright eyes
    r(3.3, 3.25, 1.75, 1.75, theme.catEye, 0.7),
    r(7.35, 3.25, 1.75, 1.75, theme.catEye, 0.7),
    // Tiny cute mouth + unmistakable amber tongue BLEP!
    `<path d="M${(x + 5.25 * px).toFixed(1)} ${(y + 5.05 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(0.35 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(-0.3 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(0.3 * px).toFixed(1)} l${(0.55 * px).toFixed(1)} ${(-0.35 * px).toFixed(1)}" fill="none" stroke="${theme.catEye}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    r(5.65, 5.25, 1.25, 1.1, theme.accent, 0.65),
    // Right chunky paw lifted up tapping!
    r(7.7, 8.6, 2.4, 1.4, theme.catShade, 1.1),
    r(8.5, 10.3, 0.8, 0.4, theme.accent, 0.2),
    // Thick tail raised happy-cheeky
    r(11.3, 7.2, 1.8, 2.4, theme.catShade, 1.0),
    r(12.2, 4.6, 1.6, 3.5, theme.catShade, 1.0),
  ].join("");

  const css = [
    `.cp0,.cp1,.cp2{opacity:0}`,
    `.cp0{opacity:1;animation:cPose0 6s steps(1,end) infinite}`,
    `.cp1{animation:cPose1 6s steps(1,end) infinite}`,
    `.cp2{animation:cPose2 6s steps(1,end) infinite}`,
    `@keyframes cPose0{0%{opacity:1}38%,100%{opacity:0}}`,
    `@keyframes cPose1{0%,37.9%{opacity:0}38%{opacity:1}68%,100%{opacity:0}}`,
    `@keyframes cPose2{0%,67.9%{opacity:0}68%{opacity:1}100%{opacity:0}}`,
    `@media (prefers-reduced-motion:reduce){.cp0{animation:none;opacity:1}.cp1,.cp2{animation:none;opacity:0}}`,
  ].join("");

  return {
    css,
    width: 14 * px,
    height: 11 * px,
    markup: `<g aria-hidden="true">${bodyBase}<g class="cp0">${pose0}</g><g class="cp1">${pose1}</g><g class="cp2">${pose2}</g></g>`,
  };
}
