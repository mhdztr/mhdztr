// Crisp SVG <rect>-grid pixel art: sculpted wordmark, cute blinking Terminal Buddy,
// and mini cameo emblems for featured CLI/TUI projects. Zero font-metric drift.

const FONT_5X5 = {
  Z: [
    "11111",
    "00010",
    "00100",
    "01000",
    "11111",
  ],
  A: [
    "01110",
    "10001",
    "11111",
    "10001",
    "10001",
  ],
  K: [
    "10010",
    "10100",
    "11000",
    "10100",
    "10010",
  ],
  I: [
    "111",
    "010",
    "010",
    "010",
    "111",
  ],
  ".": [
    "0",
    "0",
    "0",
    "0",
    "1",
  ],
};

function lerpHex(hexA, hexB, t) {
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const mix = (shift) => {
    const a = (pa >> shift) & 255;
    const b = (pb >> shift) & 255;
    return Math.round(a + (b - a) * t);
  };
  const r = mix(16), g = mix(8), b = mix(0);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Renders the sculpted 5-row block wordmark "ZAKKI." with a subtle warm
 * monochrome gradient across the letters and a surgical accent period block.
 */
export function renderWordmark(theme, x, y, px = 8, text = "ZAKKI") {
  const gapCols = 1;
  const cols = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const glyph = FONT_5X5[ch];
    if (!glyph) continue;
    if (i > 0) {
      for (let g = 0; g < gapCols; g++) cols.push(null);
    }
    const gw = glyph[0].length;
    for (let c = 0; c < gw; c++) {
      cols.push(glyph.map((row) => row[c] === "1"));
    }
  }

  const totalW = cols.length;
  const rects = [];
  const gap = Math.max(0.8, px * 0.14);
  const sz = (px - gap).toFixed(2);

  for (let c = 0; c < totalW; c++) {
    const col = cols[c];
    if (!col) continue;
    const t = totalW <= 1 ? 0 : c / (totalW - 1);
    const fill = lerpHex(theme.inkBright, theme.inkBody, t * 0.85);
    for (let r = 0; r < col.length; r++) {
      if (!col[r]) continue;
      rects.push(
        `<rect x="${(x + c * px).toFixed(1)}" y="${(y + r * px).toFixed(1)}" width="${sz}" height="${sz}" rx="1.2" fill="${fill}"/>`
      );
    }
  }

  // Surgical accent period block right after ZAKKI
  const dotX = (x + (totalW + 0.8) * px).toFixed(1);
  const dotY = (y + 4 * px).toFixed(1);
  rects.push(
    `<rect x="${dotX}" y="${dotY}" width="${sz}" height="${sz}" rx="1.2" fill="${theme.accent}"/>`
  );

  return {
    width: (totalW + 2) * px,
    height: 5 * px,
    markup: `<g aria-hidden="true">${rects.join("")}</g>`,
  };
}

/**
 * Original cute living pixel Terminal Buddy (mini CRT workshop critter).
 * CSS animates an occasional soft blink and gentle floating sparks above.
 */
export function renderBuddy(theme, x, y, px = 6) {
  const gap = 0.6;
  const sz = (px - gap).toFixed(2);
  const cell = (c, r, fill, w = 1, h = 1, cls = "") =>
    `<rect${cls ? ` class="${cls}"` : ""} x="${(x + c * px).toFixed(1)}" y="${(y + r * px).toFixed(1)}" width="${(w * px - gap).toFixed(2)}" height="${(h * px - gap).toFixed(2)}" rx="1" fill="${fill}"/>`;

  // Shell rows (11 cols wide, 8 rows tall starting at r=2 to leave headroom for sparks)
  const parts = [];
  // Little antenna nub on top
  parts.push(cell(5, 1.3, theme.inkMuted, 1, 0.7));
  parts.push(cell(5, 0.6, theme.accent, 1, 0.7, "bspk1"));

  // Top bezel
  parts.push(cell(1, 2, theme.inkBody, 9, 1));
  // Side bezels
  parts.push(cell(0, 3, theme.inkMuted, 1, 4));
  parts.push(cell(10, 3, theme.inkMuted, 1, 4));
  parts.push(cell(1, 3, theme.inkBody, 9, 4));
  // Inner recessed dark CRT face (always dark so buddy reads as a cute screen)
  parts.push(cell(1.8, 3.6, theme.screenBg, 7.4, 3.0));
  // Bottom bezel + cute chin accent LED
  parts.push(cell(1, 7, theme.inkMuted, 9, 1));
  parts.push(cell(8.2, 7.25, theme.accent, 0.9, 0.5, "bled"));
  // Tiny feet
  parts.push(cell(2, 8, theme.inkDim, 2, 0.85));
  parts.push(cell(7, 8, theme.inkDim, 2, 0.85));

  // Cheerful eyes (open vs blink)
  const openEyes =
    cell(3.2, 4.3, theme.buddyEye, 1.2, 1.4, "eye-open") +
    cell(6.6, 4.3, theme.buddyEye, 1.2, 1.4, "eye-open") +
    // Tiny subtle smile dash
    cell(5.0, 5.65, theme.accent, 1.0, 0.35, "eye-open");

  const blinkEyes =
    cell(3.1, 4.95, theme.buddyEye, 1.4, 0.4, "eye-blink") +
    cell(6.5, 4.95, theme.buddyEye, 1.4, 0.4, "eye-blink") +
    cell(5.0, 5.65, theme.accent, 1.0, 0.35, "eye-blink");

  // Ambient drifting sparks above buddy
  const sparks = [
    `<text class="bspk1" x="${(x + 1.8 * px).toFixed(1)}" y="${(y + 1.2 * px).toFixed(1)}" font-size="11" fill="${theme.accent}">✦</text>`,
    `<text class="bspk2" x="${(x + 8.5 * px).toFixed(1)}" y="${(y + 0.8 * px).toFixed(1)}" font-size="11" fill="${theme.inkMuted}">°</text>`,
    `<text class="bspk3" x="${(x + 0.2 * px).toFixed(1)}" y="${(y + 0.3 * px).toFixed(1)}" font-size="10" fill="${theme.inkMuted}">·</text>`,
  ].join("");

  const css = [
    `.eye-open{animation:bOpen 4.8s steps(1,end) infinite}`,
    `.eye-blink{opacity:0;animation:bShut 4.8s steps(1,end) infinite}`,
    `@keyframes bOpen{0%,92%,97%,100%{opacity:1}93%,96%{opacity:0}}`,
    `@keyframes bShut{0%,92%,97%,100%{opacity:0}93%,96%{opacity:1}}`,
    `.bspk1{animation:spk 3.6s ease-in-out infinite}`,
    `.bspk2{animation:spk 4.4s ease-in-out -1.4s infinite}`,
    `.bspk3{animation:spk 5.0s ease-in-out -2.6s infinite}`,
    `.bled{animation:ledPulse 2.8s ease-in-out infinite}`,
    `@keyframes spk{0%,100%{opacity:.28;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}`,
    `@keyframes ledPulse{0%,100%{opacity:.45}50%{opacity:1}}`,
    `@media (prefers-reduced-motion:reduce){.eye-open,.eye-blink,.bspk1,.bspk2,.bspk3,.bled{animation:none}.eye-open{opacity:1}.eye-blink{opacity:0}}`,
  ].join("");

  void sz;
  return {
    css,
    width: 11 * px,
    height: 9 * px,
    markup: `<g aria-hidden="true">${sparks}${parts.join("")}${openEyes}${blinkEyes}</g>`,
  };
}

/**
 * Mini 40x36 cameo emblem tailored to each featured repository.
 */
export function renderProjectEmblem(repoName, theme, x, y, scale = 1) {
  const key = String(repoName || "").toLowerCase();
  let inner = "";

  if (key === "smelt") {
    // Mini Crucible pot with surgical molten accent rim and cute bright eyes
    inner = `
      <text x="19" y="7" text-anchor="middle" font-size="9" fill="${theme.accent}">✦</text>
      <rect x="6" y="10" width="26" height="5" rx="1.5" fill="${theme.accent}"/>
      <rect x="4" y="15" width="30" height="14" rx="3" fill="${theme.inkMuted}"/>
      <rect x="7" y="17" width="24" height="10" rx="2" fill="${theme.screenBg}"/>
      <rect x="13" y="20" width="3" height="3" rx="0.5" fill="${theme.buddyEye}"/>
      <rect x="22" y="20" width="3" height="3" rx="0.5" fill="${theme.buddyEye}"/>
      <rect x="10" y="30" width="4" height="3" rx="0.8" fill="${theme.inkDim}"/>
      <rect x="24" y="30" width="4" height="3" rx="0.8" fill="${theme.inkDim}"/>
    `;
  } else if (key === "sweep") {
    // Crisp slanted mini ASCII broom + sparkle
    inner = `
      <text x="19" y="12" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.inkMuted}">/</text>
      <text x="19" y="22" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.inkBright}">_/|_</text>
      <text x="19" y="32" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.inkBody}">/||||\\</text>
      <text x="31" y="11" text-anchor="middle" font-size="9" fill="${theme.accent}">✦</text>
    `;
  } else if (key === "goodasnew") {
    // Mini laptop frame with crisp accent checkmark inside screen
    inner = `
      <rect x="5" y="7" width="28" height="19" rx="2.5" fill="${theme.surfaceAlt}" stroke="${theme.inkMuted}" stroke-width="1.5"/>
      <rect x="8" y="10" width="22" height="13" rx="1.2" fill="${theme.screenBg}"/>
      <path d="M13 17 L17 20.5 L25 13" fill="none" stroke="${theme.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="2" y="27" width="34" height="3.5" rx="1.5" fill="${theme.inkMuted}"/>
    `;
  } else if (key === "screencrag") {
    // Mini display split by a razor-sharp vertical accent fault line
    inner = `
      <rect x="4" y="6" width="30" height="21" rx="2.5" fill="${theme.surfaceAlt}" stroke="${theme.inkMuted}" stroke-width="1.5"/>
      <rect x="7" y="9" width="12" height="15" fill="${theme.inkDim}" opacity="0.22"/>
      <rect x="19" y="9" width="12" height="15" fill="${theme.screenBg}"/>
      <line x1="19" y1="8.5" x2="19" y2="24.5" stroke="${theme.accent}" stroke-width="2"/>
      <line x1="23" y1="9" x2="23" y2="24" stroke="${theme.inkMuted}" stroke-width="0.9" opacity="0.5"/>
      <rect x="15" y="28" width="8" height="3" rx="1" fill="${theme.inkMuted}"/>
    `;
  } else if (key === "hyprcam") {
    // Mini frameless camera viewfinder with lens and accent live dot
    inner = `
      <rect x="4" y="8" width="30" height="20" rx="3" fill="${theme.screenBg}" stroke="${theme.inkMuted}" stroke-width="1.5"/>
      <circle cx="19" cy="18" r="6" fill="none" stroke="${theme.inkBright}" stroke-width="1.6"/>
      <circle cx="19" cy="18" r="2.2" fill="${theme.inkBody}"/>
      <circle cx="29" cy="13" r="2" fill="${theme.accent}"/>
    `;
  } else if (key === "figforge") {
    // Mini forged anvil / stacked block mark
    inner = `
      <rect x="8" y="8" width="22" height="6" rx="1.5" fill="${theme.inkBright}"/>
      <rect x="12" y="15" width="14" height="7" rx="1" fill="${theme.inkMuted}"/>
      <rect x="7" y="23" width="24" height="5" rx="1.5" fill="${theme.inkBody}"/>
      <rect x="26" y="8" width="4" height="6" rx="1" fill="${theme.accent}"/>
    `;
  } else if (["sikap", "nakhoda", "radar-poa", "nautika"].includes(key)) {
    // Mini crisp radar / maritime compass glyph
    inner = `
      <circle cx="19" cy="18" r="12" fill="none" stroke="${theme.inkDim}" stroke-width="1.4"/>
      <circle cx="19" cy="18" r="6.5" fill="none" stroke="${theme.inkMuted}" stroke-width="1.2"/>
      <line x1="19" y1="18" x2="27" y2="10" stroke="${theme.accent}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="19" cy="18" r="2" fill="${theme.inkBright}"/>
    `;
  } else {
    // Crisp terminal prompt fallback >_
    inner = `
      <rect x="4" y="6" width="30" height="24" rx="3" fill="${theme.screenBg}" stroke="${theme.inkMuted}" stroke-width="1.4"/>
      <text x="11" y="23" font-size="13" font-weight="700" fill="${theme.inkBright}">&gt;</text>
      <rect x="20" y="21" width="7" height="2.4" rx="0.6" fill="${theme.accent}"/>
    `;
  }

  return `<g transform="translate(${x} ${y}) scale(${scale})" aria-hidden="true">${inner}</g>`;
}
