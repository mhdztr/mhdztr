// Generates every SVG in assets/ (light + dark) in the Warm Ink Monochrome
// terminal-atelier theme with an animated 3D ASCII floating isometric "Z".
// Run: node scripts/build.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
import { renderAscii3dMonogram } from "./ascii3d.mjs";
import { renderWordmark, renderBuddy, renderProjectEmblem } from "./pixel-art.mjs";

const themes = {
  dark: {
    name: "dark",
    canvas: "#11100E",
    dot: "#26231F",
    surface: "#171512",
    surfaceAlt: "#201D19",
    screenBg: "#0C0B09",
    rule: "#2B2823",
    ruleStrong: "#3F3A33",
    inkBright: "#F3EDE2",
    inkBody: "#C5BEB2",
    inkMuted: "#847D72",
    inkDim: "#4C4740",
    buddyEye: "#F3EDE2",
    accent: "#E89B4C",
    accentSoft: "rgba(232,155,76,0.14)",
    onAccent: "#14110E",
  },
  light: {
    name: "light",
    canvas: "#F6F4EF",
    dot: "#DDD7CA",
    surface: "#FCFBF8",
    surfaceAlt: "#ECE8DF",
    screenBg: "#1C1916",
    rule: "#DDD7CC",
    ruleStrong: "#C4BDB0",
    inkBright: "#181613",
    inkBody: "#403C36",
    inkMuted: "#756E64",
    inkDim: "#B5AEA2",
    buddyEye: "#F3EDE2",
    accent: "#C8681C",
    accentSoft: "rgba(200,104,28,0.12)",
    onAccent: "#FCFBF8",
  },
};

const MONO = "'JetBrains Mono','Fira Code','Cascadia Code','SF Mono',ui-monospace,'DejaVu Sans Mono',monospace";

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const trackedUpper = (s) =>
  String(s)
    .toUpperCase()
    .split("")
    .join(" ");

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      if (lines.length === maxLines - 1) {
        cur = w;
        break;
      }
      cur = w;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  // If we stopped early, append any remaining words and clip cleanly
  const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
  if (consumed < words.length && lines.length > 0) {
    lines[lines.length - 1] = clip(`${lines[lines.length - 1]} ${words.slice(consumed).join(" ")}`, maxChars);
  }
  return lines.map((l) => clip(l, maxChars));
}

function paperPattern(id, t) {
  if (t.name !== "light") {
    return `<defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.9" fill="${t.dot}" opacity="0.55"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/>`;
  }
  return `<defs><pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${t.dot}"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/>`;
}

function pill(x, y, label, { bg, fg, stroke, fontSize = 11.5, h = 24, padX = 12, anchor = "left" }) {
  const txt = trackedUpper(label);
  const estW = Math.max(46, Math.round(txt.length * fontSize * 0.62 + padX * 2));
  const rx = anchor === "right" ? x - estW : x;
  return {
    w: estW,
    x: rx,
    markup: `<rect x="${rx}" y="${y}" width="${estW}" height="${h}" rx="5" fill="${bg}"${stroke ? ` stroke="${stroke}" stroke-width="1"` : ""}/><text x="${(rx + estW / 2).toFixed(1)}" y="${(y + h / 2 + fontSize * 0.36).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${fg}">${esc(txt)}</text>`,
  };
}

function moodLine(activeDays) {
  if (activeDays >= 20) return `in the zone · ${activeDays} active days`;
  if (activeDays >= 10) return `shipping lately · ${activeDays} active days`;
  if (activeDays >= 1) return `tinkering quietly · ${activeDays} active days`;
  return `cooling off · ready to build`;
}

// ---- data ----
const cfg = JSON.parse(readFileSync("config.json", "utf8"));
mkdirSync("data", { recursive: true });
const headers = { "User-Agent": "profile-build", Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function cached(url, file, fallback) {
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
    const data = await res.json();
    writeFileSync(file, JSON.stringify(data, null, 1));
    return data;
  } catch (e) {
    console.warn("API failed, using cache:", e.message);
    try {
      return JSON.parse(readFileSync(file, "utf8"));
    } catch {
      return fallback;
    }
  }
}

const repos = await cached(
  `https://api.github.com/users/${cfg.user}/repos?per_page=100&sort=pushed`,
  "data/repos.json",
  []
);
if (!repos.length) throw new Error("No repo data and no cache");

const events = await cached(
  `https://api.github.com/users/${cfg.user}/events/public?per_page=100`,
  "data/events.json",
  []
);

// Originals only: no forks, not archived, not empty, not hidden; newest push first
const eligible = repos
  .filter((r) => !r.fork && !r.archived && r.size > 0 && !cfg.hide.includes(r.name))
  .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));
const picked = eligible.slice(0, cfg.count);

const ago = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return d < 1 ? "today" : d < 30 ? `${d}d ago` : d < 365 ? `${Math.floor(d / 30)}mo ago` : `${Math.floor(d / 365)}y ago`;
};

const projects = picked.map((r, i) => {
  const blurb = cfg.blurbs?.[r.name] || r.description || `A ${r.language || "code"} project.`;
  const extraTag = cfg.tags?.[r.name] || "";
  return {
    n: String(i + 1).padStart(2, "0"),
    name: r.name,
    lang: r.language || "Code",
    blurb,
    tag: [extraTag, `pushed ${ago(r.pushed_at)}`].filter(Boolean).join(" · "),
    pushedAgo: ago(r.pushed_at),
    hot: i === 0,
    url: r.html_url,
  };
});

// Language share by bytes across originals (top 15 recent repos)
const bytes = {};
for (const r of eligible.slice(0, 15)) {
  const l = await cached(r.languages_url, `data/lang-${r.name}.json`, {});
  for (const [k, v] of Object.entries(l)) {
    if (!cfg.ignoreLangs.includes(k)) bytes[k] = (bytes[k] || 0) + v;
  }
}
const totalBytes = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const topLangs = Object.entries(bytes)
  .filter(([, v]) => v / totalBytes >= 0.01)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 4);
const primaryLang = topLangs[0]?.[0] || "Rust";

// Activity: public events per day for the last 6 weeks (42 days)
const DAYS = 42;
const perDay = new Map();
for (const e of events) {
  if (e.type !== "WatchEvent") {
    const d = e.created_at.slice(0, 10);
    perDay.set(d, (perDay.get(d) || 0) + 1);
  }
}
const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const cellsData = [];
for (let i = DAYS - 1; i >= 0; i--) {
  const d = new Date(today - i * 864e5);
  cellsData.push({ d, n: perDay.get(d.toISOString().slice(0, 10)) || 0 });
}
const activeDays = cellsData.filter((c) => c.n > 0).length;
const maxN = Math.max(1, ...cellsData.map((c) => c.n));
const mood = moodLine(activeDays);
const latest = projects[0];

// ---- SVG builders ----

const hero = (t) => {
  const buddy = renderBuddy(t, 58, 92, 6);
  const wm = renderWordmark(t, 148, 104, 8, "ZAKKI");
  const ascii3d = renderAscii3dMonogram(t, {
    cols: 30,
    rows: 14,
    frames: 24,
    cellW: 9.8,
    cellH: 15.8,
    fontSize: 15.2,
    duration: 5.4,
    x: 825,
    y: 58,
  });
  const statusText = `active · ${primaryLang.toLowerCase()}`;
  const statusDotX = Math.round(1164 - statusText.length * 12.5 * 0.62 - 12);
  const whoamiText = "$ whoami  ·  rust · linux · cli/tui · offline-first";
  const cursorX = Math.round(52 + whoamiText.length * 14 * 0.59 + 8);
  const handlePill = pill(1164, 333, "mhdztr", {
    bg: t.surfaceAlt,
    fg: t.inkMuted,
    stroke: t.rule,
    fontSize: 11,
    h: 24,
    padX: 12,
    anchor: "right",
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 380" width="1200" height="380" role="img" aria-label="Zakki Thoriq (${esc(cfg.user)}): CLI tools, tactile TUIs, and offline utilities">
<style>
text{font-family:${MONO}}
.cur{animation:curBlink 1.2s steps(1,end) infinite}
@keyframes curBlink{0%,55%{opacity:1}56%,100%{opacity:0}}
.ldot{animation:dotBreath 3.2s ease-in-out infinite}
@keyframes dotBreath{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.cur,.ldot{animation:none;opacity:1}}
${buddy.css}
${ascii3d.css}
</style>
<clipPath id="hc"><rect width="1200" height="380" rx="16"/></clipPath>
<rect width="1200" height="380" rx="16" fill="${t.canvas}"/>
<g clip-path="url(#hc)">
  ${paperPattern("hpat", t)}
  <rect x="0" y="0" width="1200" height="50" fill="${t.surface}" opacity="0.72"/>
</g>
<rect x="0.75" y="0.75" width="1198.5" height="378.5" rx="15.5" fill="none" stroke="${t.rule}" stroke-width="1.5"/>

<!-- Minimal window chrome -->
<circle cx="34" cy="25" r="5" fill="${t.inkDim}" opacity="0.65"/>
<circle cx="52" cy="25" r="5" fill="${t.inkDim}" opacity="0.65"/>
<circle cx="70" cy="25" r="5" fill="${t.inkDim}" opacity="0.65"/>
<text x="600" y="30" text-anchor="middle" font-size="13" font-weight="500" fill="${t.inkMuted}">~/workshop</text>
<circle class="ldot" cx="${statusDotX}" cy="25" r="4" fill="${t.accent}"/>
<text x="1164" y="30" text-anchor="end" font-size="12.5" font-weight="500" fill="${t.inkMuted}">${esc(statusText)}</text>
<line x1="0" y1="50" x2="1200" y2="50" stroke="${t.rule}" stroke-width="1"/>

<!-- Left stage: Terminal Buddy + sculpted ZAKKI. wordmark + mood + bio -->
${buddy.markup}
${wm.markup}
<text x="150" y="170" font-size="15" font-style="italic" fill="${t.accent}">${esc(mood)}</text>
<text x="60" y="232" font-size="20" font-weight="500" fill="${t.inkBright}">I build small, fast CLI tools, tactile TUIs,</text>
<text x="60" y="264" font-size="20" font-weight="400" fill="${t.inkMuted}">and offline utilities that do one thing well.</text>

<!-- Vertical whisper divider separating editorial left from 3D ASCII centerpiece -->
<line x1="744" y1="78" x2="744" y2="296" stroke="${t.rule}" stroke-width="1" stroke-dasharray="3 5"/>

<!-- Right stage: 24-frame orbiting 3D ASCII floating isometric Z monogram -->
${ascii3d.markup}

<!-- Bottom status rail -->
<line x1="0" y1="316" x2="1200" y2="316" stroke="${t.rule}" stroke-width="1"/>
<text x="52" y="352" font-size="14" font-weight="600" fill="${t.inkBody}"><tspan fill="${t.accent}">$</tspan> whoami  <tspan fill="${t.inkDim}">·</tspan>  <tspan font-weight="400" fill="${t.inkMuted}">rust · linux · cli/tui · offline-first</tspan></text>
<rect class="cur" x="${cursorX}" y="338" width="9" height="17" rx="1" fill="${t.accent}"/>
${handlePill.markup}
</svg>`;
};

const nowCard = (t) => {
  const langPill = pill(1108, 56, latest.lang, {
    bg: t.accent,
    fg: t.onAccent,
    fontSize: 12,
    h: 28,
    padX: 14,
    anchor: "right",
  });
  const titleSize = latest.name.length <= 10 ? 34 : latest.name.length <= 14 ? 28 : 24;
  const arrowX = Math.round(102 + latest.name.length * titleSize * 0.62 + 24);
  const flowX = Math.min(arrowX, langPill.x - 90);
  const sub = [latest.blurb, cfg.tags?.[latest.name]].filter(Boolean).join("  ·  ");

  const flowFrames = ["▓▓▓▶", "▒▓▓▶", "░▒▓▶", "▓░▒▶"];
  const flowMarkup = flowFrames
    .map(
      (f, i) =>
        `<text class="fw fw${i}" x="${flowX}" y="79" font-size="17" font-weight="700" fill="${t.accent}">${f}</text>`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 148" width="1200" height="148" role="img" aria-label="In the workshop: ${esc(latest.name)}">
<style>
text{font-family:${MONO}}
.fw{opacity:0;animation:fwLoop 1.2s steps(1,end) infinite}
@keyframes fwLoop{0%{opacity:1}25%,100%{opacity:0}}
.fw0{animation-delay:0s;opacity:1}.fw1{animation-delay:.3s}.fw2{animation-delay:.6s}.fw3{animation-delay:.9s}
@media (prefers-reduced-motion:reduce){.fw{animation:none;opacity:0}.fw0{opacity:1}}
</style>
<rect width="1200" height="148" rx="14" fill="${t.surface}"/>
<rect x="0.75" y="0.75" width="1198.5" height="146.5" rx="13.5" fill="none" stroke="${t.rule}" stroke-width="1.5"/>
<!-- Surgical accent active rail (smelt signature) -->
<rect x="20" y="24" width="4" height="100" rx="2" fill="${t.accent}"/>

<text x="48" y="42" font-size="11.5" font-weight="600" letter-spacing="1.6" fill="${t.inkMuted}">IN THE WORKSHOP</text>
<text x="1164" y="42" text-anchor="end" font-size="12" fill="${t.inkMuted}">pushed ${esc(latest.pushedAgo)}</text>

${renderProjectEmblem(latest.name, t, 46, 54, 1.05)}
<text x="102" y="83" font-size="${titleSize}" font-weight="700" fill="${t.inkBright}">${esc(latest.name)}</text>
${flowMarkup}
${langPill.markup}
<text x="1164" y="79" text-anchor="end" font-size="22" font-weight="500" fill="${t.inkMuted}">↗</text>

<text x="48" y="122" font-size="14.5" fill="${t.inkBody}">${esc(clip(sub, 92))}</text>
</svg>`;
};

const tile = (t, p) => {
  const titleSize = p.name.length <= 10 ? 25 : p.name.length <= 14 ? 21 : 18;
  const langPill = pill(556, 30, p.lang, {
    bg: p.hot ? t.accent : t.surfaceAlt,
    fg: p.hot ? t.onAccent : t.inkBody,
    stroke: p.hot ? null : t.ruleStrong,
    fontSize: 10.5,
    h: 24,
    padX: 10,
    anchor: "right",
  });
  const lines = wrapLines(p.blurb, 46, 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 584 216" width="584" height="216" role="img" aria-label="${esc(p.name)}: ${esc(p.blurb)}">
<style>text{font-family:${MONO}}</style>
<rect width="584" height="216" rx="14" fill="${t.surface}"/>
<rect x="0.75" y="0.75" width="582.5" height="214.5" rx="13.5" fill="none" stroke="${t.rule}" stroke-width="1.5"/>
${p.hot ? `<rect x="0" y="18" width="3" height="44" rx="1.5" fill="${t.accent}"/>` : ""}

${renderProjectEmblem(p.name, t, 26, 24, 1.0)}
<text x="76" y="49" font-size="${titleSize}" font-weight="700" fill="${t.inkBright}">${esc(p.name)}</text>
${langPill.markup}

<text x="28" y="102" font-size="15" fill="${t.inkBody}">${esc(lines[0] || "")}</text>
${lines[1] ? `<text x="28" y="128" font-size="15" fill="${t.inkMuted}">${esc(lines[1])}</text>` : ""}

<line x1="28" y1="162" x2="556" y2="162" stroke="${t.rule}" stroke-width="1"/>
<text x="28" y="191" font-size="12.5" fill="${t.inkMuted}">${esc(clip(p.tag, 48))}</text>
<text x="556" y="192" text-anchor="end" font-size="18" fill="${p.hot ? t.accent : t.inkMuted}">↗</text>
</svg>`;
};

const telemetry = (t) => {
  // Left column: segmented sweep-style ASCII block bar for top languages
  const CELL_COUNT = 34;
  const barX = 48;
  const barY = 98;
  const cellW = 11;
  const cellGap = 3;
  const cellH = 22;
  const segColors = [t.accent, t.inkBright, t.inkBody, t.inkMuted];

  // Allocate integer cell counts summing to CELL_COUNT
  const raw = topLangs.map(([, v]) => (v / totalBytes) * CELL_COUNT);
  const counts = raw.map((x) => Math.max(1, Math.floor(x)));
  let diff = CELL_COUNT - counts.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [i, x - Math.floor(x)]).sort((a, b) => b[1] - a[1]);
  let oi = 0;
  while (diff > 0 && order.length) {
    counts[order[oi % order.length][0]]++;
    diff--;
    oi++;
  }
  while (diff < 0) {
    const idx = counts.findIndex((c) => c > 1);
    if (idx === -1) break;
    counts[idx]--;
    diff++;
  }

  let segRects = "";
  let ci = 0;
  counts.forEach((n, li) => {
    const fill = segColors[li] || t.inkDim;
    for (let j = 0; j < n && ci < CELL_COUNT; j++, ci++) {
      segRects += `<rect x="${barX + ci * (cellW + cellGap)}" y="${barY}" width="${cellW}" height="${cellH}" rx="2" fill="${fill}"/>`;
    }
  });
  while (ci < CELL_COUNT) {
    segRects += `<rect x="${barX + ci * (cellW + cellGap)}" y="${barY}" width="${cellW}" height="${cellH}" rx="2" fill="${t.surfaceAlt}"/>`;
    ci++;
  }

  // 2x2 monospace legend
  let legend = "";
  topLangs.forEach(([name, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = 36 + col * 256;
    const ly = 154 + row * 24;
    const pct = Math.round((v / totalBytes) * 100);
    const fill = segColors[i] || t.inkDim;
    legend += `<rect x="${lx}" y="${ly - 9}" width="9" height="9" rx="1.5" fill="${fill}"/>`;
    legend += `<text x="${lx + 18}" y="${ly}" font-size="13.5" font-weight="600" fill="${t.inkBright}">${esc(name)}</text>`;
    legend += `<text x="${lx + 216}" y="${ly}" text-anchor="end" font-size="13.5" fill="${t.inkMuted}">${pct}%</text>`;
  });

  // Right column: 42 daily vertical terminal bars
  const ax = 614;
  const aw = 550;
  const base = 156;
  const maxH = 56;
  const gap = 4;
  const bw = (aw - gap * (DAYS - 1)) / DAYS;
  let bars = "";
  cellsData.forEach((c, i) => {
    const ratio = c.n / maxN;
    const h = c.n === 0 ? 4 : Math.max(10, Math.round(10 + (maxH - 10) * ratio));
    const fill =
      c.n === 0
        ? t.ruleStrong
        : ratio >= 0.7
          ? t.accent
          : ratio >= 0.35
            ? t.inkBright
            : t.inkMuted;
    const op = c.n === 0 ? 0.55 : 0.65 + 0.35 * ratio;
    bars += `<rect x="${(ax + i * (bw + gap)).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h}" rx="1.5" fill="${fill}" opacity="${op.toFixed(2)}"/>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 204" width="1200" height="204" role="img" aria-label="Telemetry: ${esc(topLangs.map(([n, v]) => `${n} ${Math.round((v / totalBytes) * 100)}%`).join(", "))}; ${activeDays} active days in the last 6 weeks">
<style>text{font-family:${MONO}}</style>
<rect width="1200" height="204" rx="14" fill="${t.surface}"/>
<rect x="0.75" y="0.75" width="1198.5" height="202.5" rx="13.5" fill="none" stroke="${t.rule}" stroke-width="1.5"/>

<!-- Header -->
<text x="36" y="34" font-size="11.5" font-weight="600" letter-spacing="1.6" fill="${t.inkMuted}">TELEMETRY</text>
<text x="1164" y="34" text-anchor="end" font-size="12" fill="${t.inkMuted}">last 6 weeks · github api</text>
<line x1="0" y1="50" x2="1200" y2="50" stroke="${t.rule}" stroke-width="1"/>

<!-- Center divider -->
<line x1="576" y1="68" x2="576" y2="182" stroke="${t.rule}" stroke-width="1"/>

<!-- Left: Languages -->
<text x="36" y="80" font-size="11.5" font-weight="600" letter-spacing="1.4" fill="${t.inkMuted}">LANGUAGES</text>
<text x="32" y="116" font-size="22" font-weight="700" fill="${t.inkDim}">[</text>
${segRects}
<text x="526" y="116" font-size="22" font-weight="700" fill="${t.inkDim}">]</text>
${legend}

<!-- Right: Activity -->
<text x="614" y="80" font-size="11.5" font-weight="600" letter-spacing="1.4" fill="${t.inkMuted}">ACTIVITY</text>
<text x="1164" y="80" text-anchor="end" font-size="12" font-weight="600" fill="${t.accent}">${activeDays} active days</text>
${bars}
<text x="614" y="180" font-size="11.5" fill="${t.inkMuted}">6 weeks ago</text>
<text x="1164" y="180" text-anchor="end" font-size="11.5" fill="${t.inkMuted}">today</text>
</svg>`;
};

// ---- write ----
mkdirSync("assets", { recursive: true });
for (const f of readdirSync("assets")) unlinkSync("assets/" + f);

const pic = (name, alt, w) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`;

for (const [k, t] of Object.entries(themes)) {
  writeFileSync(`assets/hero-${k}.svg`, hero(t));
  writeFileSync(`assets/now-${k}.svg`, nowCard(t));
  writeFileSync(`assets/telemetry-${k}.svg`, telemetry(t));
  projects.forEach((p, i) => writeFileSync(`assets/tile-${i + 1}-${k}.svg`, tile(t, p)));
}

const cells = projects.map(
  (p, i) => `<td><a href="${p.url}">${pic(`tile-${i + 1}`, `${p.name}: ${p.blurb}`, 430)}</a></td>`
);
const rows = [];
for (let i = 0; i < cells.length; i += 2) {
  rows.push(`<tr>\n${cells.slice(i, i + 2).join("\n")}\n</tr>`);
}

const out = readFileSync("README.tpl.md", "utf8")
  .replace("{{HERO}}", pic("hero", "Zakki Thoriq: CLI tools, tactile TUIs, and offline utilities", 880))
  .replace("{{NOW}}", `<a href="${latest.html_url}">${pic("now", `In the workshop: ${latest.name}`, 880)}</a>`)
  .replace("{{TILES}}", `<table>\n${rows.join("\n")}\n</table>`)
  .replace(
    "{{TELEMETRY}}",
    pic(
      "telemetry",
      `Languages: ${topLangs.map(([n]) => n).join(", ")}; ${activeDays} active days in the last 6 weeks`,
      880
    )
  )
  .replace("{{DAYS}}", String(activeDays));

writeFileSync("README.md", out);
console.log(
  "projects:",
  projects.map((p) => p.name).join(", "),
  "| langs:",
  topLangs.map(([l, v]) => `${l} ${Math.round((v / totalBytes) * 100)}%`).join(", "),
  "| activeDays:",
  activeDays
);
