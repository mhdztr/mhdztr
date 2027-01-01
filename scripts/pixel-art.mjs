// Borderless solid wordmark and cheeky, annoying animated pure-ASCII cat mascot.
// Zero background fills, zero emojis, zero em dashes, strict reduced-motion fallback.

const FONT_5X5 = {
  Z: ["11111", "00010", "00100", "01000", "11111"],
  A: ["01110", "10001", "11111", "10001", "10001"],
  K: ["10010", "10100", "11000", "10100", "10010"],
  I: ["111", "010", "010", "010", "111"],
};

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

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
 * Pure 7-bit ASCII animated annoying cat (6-frame 6.6s stepped story loop):
 *   0: judging side-eye glance at the dot (static & reduced-motion hero pose!)
 *   1: wide chaotic lock-on, raises paw
 *   2: WHACK -- swats the dot flying across the void
 *   3: smug totally-innocent face while the dot tumbles away
 *   4: deadpan blink, pretends nothing happened
 *   5: innocent stare as a fresh dot quietly reappears
 */
export function renderAnnoyingCat(theme, x, y, opts = {}) {
  const fontSize = opts.fontSize ?? 13.5;
  const lineH = opts.lineH ?? 16;
  const duration = opts.duration ?? 6.6;

  // Each row: [primaryBody, accentToken, mutedTailOrSpark]
  const frames = [
    // Frame 0: judging side-eye at the dot, tail flicked up right behind it
    [
      ["  |\\_/|    ", "", "  "],
      [" ( >_> )  ", "", "~ "],
      ["  > ^ <  ", "", "/  "],
      [" (  u  )_", "o", "  "],
      ["  \"   \"    ", "", "  "],
    ],
    // Frame 1: chaotic lock-on, paw raised menacingly
    [
      ["  |\\_/|    ", "", "  "],
      [" ( o_o ) ", "", "~ "],
      ["  > ^ < _/", "", " "],
      [" (  u  )  ", "o", " "],
      ["  \"   \"    ", "", "  "],
    ],
    // Frame 2: WHACK! swats the dot flying off to the right
    [
      ["  |\\_/|     ", "*", ""],
      [" ( >_< )   ", "'", " "],
      ["  > ^ < ===>", "", ""],
      [" (  u  )_  ", "", "~"],
      ["  \"   \"    ", "", " "],
    ],
    // Frame 3: smug innocent face, dot tumbling away
    [
      ["  |\\_/|    ", "", "  "],
      [" ( =w= )   ", "", " "],
      ["  > ^ <   ", "", "/ "],
      [" (  u  )_  ", "o", ""],
      ["  \"   \"   ", "", "~ "],
    ],
    // Frame 4: deadpan blink, completely unbothered
    [
      ["  |\\_/|    ", "", "  "],
      [" ( -.- )   ", "", " "],
      ["  > ^ <    ", "", " "],
      [" (  u  )_ ", "", "~"],
      ["  \"   \"    ", "", "  "],
    ],
    // Frame 5: innocent stare, fresh dot quietly reappears on the ledge
    [
      ["  |\\_/|    ", "", "  "],
      [" ( o_o )   ", "", " "],
      ["  > ^ <   ", "", "/ "],
      [" (  u  )_", "o", "  "],
      ["  \"   \"   ", "", "~ "],
    ],
  ];

  const encodeRow = (row, ry) => {
    const [body, acc, extra] = row;
    let content = `<tspan fill="${theme.inkPrimary}">${esc(body)}</tspan>`;
    if (acc) content += `<tspan fill="${theme.accent}" font-weight="700">${esc(acc)}</tspan>`;
    if (extra) content += `<tspan fill="${theme.inkMuted}">${esc(extra)}</tspan>`;
    return `<text x="${x}" y="${ry}" xml:space="preserve">${content}</text>`;
  };

  const count = frames.length;
  const stepPct = (100 / count).toFixed(3);
  let css = `.cat{opacity:0;animation:catLoop ${duration}s steps(1,end) infinite;font-size:${fontSize}px;font-weight:500}`;
  css += `@keyframes catLoop{0%{opacity:1}${stepPct}%,100%{opacity:0}}`;
  for (let i = 0; i < count; i++) {
    css += `.cf${i}{animation-delay:${i === 0 ? "0s" : `${((i * duration) / count).toFixed(3)}s`}}`;
  }
  css += `.cf0{opacity:1}`;
  css += `@media (prefers-reduced-motion:reduce){.cat{animation:none;opacity:0}.cf0{opacity:1}}`;

  const groups = frames.map((rows, fi) => {
    const body = rows.map((row, ri) => encodeRow(row, y + ri * lineH + fontSize * 0.85)).join("");
    return `<g class="cat cf${fi}">${body}</g>`;
  });

  return {
    css,
    markup: `<g aria-hidden="true">${groups.join("")}</g>`,
  };
}
