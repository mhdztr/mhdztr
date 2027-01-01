// Social preview images (1280x640) in the Warm Ink Monochrome terminal-atelier theme.
// Run: node scripts/social.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { renderProjectEmblem } from "./pixel-art.mjs";

const cfg = JSON.parse(readFileSync("config.json", "utf8"));
const MONO = "'JetBrains Mono','Fira Code','Cascadia Code','SF Mono',ui-monospace,'DejaVu Sans Mono',monospace";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const dark = {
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
  onAccent: "#14110E",
};

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const wrap = (text, max) => {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= max) cur = next;
    else {
      if (cur) lines.push(cur);
      if (lines.length === 1) { cur = w; break; }
      cur = w;
    }
  }
  if (cur && lines.length < 2) lines.push(cur);
  const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
  if (consumed < words.length && lines.length > 0) {
    lines[lines.length - 1] = clip(`${lines[lines.length - 1]} ${words.slice(consumed).join(" ")}`, max);
  }
  return lines;
};

mkdirSync("social", { recursive: true });

for (const [name, info] of Object.entries(cfg.repoMeta || {})) {
  const size = name.length <= 8 ? 104 : name.length <= 12 ? 84 : 66;
  const tag = (info.topics?.[0] || "project").toUpperCase().split("").join(" ");
  const descLines = wrap(info.description, 54);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640">
<style>text{font-family:${MONO}}</style>
<defs><pattern id="sp" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${dark.dot}" opacity="0.6"/></pattern></defs>
<rect width="1280" height="640" fill="${dark.canvas}"/>
<rect width="1280" height="640" fill="url(#sp)"/>
<rect x="28" y="28" width="1224" height="584" rx="20" fill="none" stroke="${dark.rule}" stroke-width="2"/>
<rect x="28" y="96" width="5" height="190" rx="2.5" fill="${dark.accent}"/>

<text x="80" y="96" font-size="18" font-weight="600" letter-spacing="2" fill="${dark.accent}">${esc(tag)}</text>
${renderProjectEmblem(name, dark, 930, 172, 5.2)}
<text x="76" y="270" font-size="${size}" font-weight="700" fill="${dark.inkBright}">${esc(name)}</text>
<text x="80" y="346" font-size="26" fill="${dark.inkBody}">${esc(descLines[0] || "")}</text>
${descLines[1] ? `<text x="80" y="384" font-size="26" fill="${dark.inkMuted}">${esc(descLines[1])}</text>` : ""}

<line x1="80" y1="504" x2="1200" y2="504" stroke="${dark.rule}" stroke-width="1.5"/>
<text x="80" y="556" font-size="22" fill="${dark.inkMuted}"><tspan fill="${dark.accent}">$</tspan> github.com/${esc(cfg.user)}/${esc(name)}</text>
<text x="1200" y="556" text-anchor="end" font-size="20" fill="${dark.inkDim}">M H D Z T R</text>
</svg>`;
  writeFileSync(`social/${name}.svg`, svg);
  try {
    execFileSync("rsvg-convert", [`social/${name}.svg`, "-o", `social/${name}.png`]);
  } catch {
    console.warn("rsvg-convert missing; SVG only");
  }
}
console.log("Social preview images generated in Warm Ink Monochrome theme");
