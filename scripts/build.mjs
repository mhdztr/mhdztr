// Generates 3 transparent SVG pairs in assets/ (dark + light) that float
// directly on GitHub's native #0d1117 / #ffffff background with zero boxes.
// Run: node scripts/build.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
import { renderBraille3d } from "./ascii3d.mjs";
import { renderWordmark, renderAnnoyingCat } from "./pixel-art.mjs";

const themes = {
  dark: {
    inkPrimary: "#E6EDF3",
    inkSecondary: "#8B949E",
    inkMuted: "#6E7681",
    inkFaint: "#3D444D",
    hairline: "#30363D",
    accent: "#E09145",
  },
  light: {
    inkPrimary: "#1F2328",
    inkSecondary: "#59636E",
    inkMuted: "#6E7781",
    inkFaint: "#B8C0C9",
    hairline: "#D0D7DE",
    accent: "#BC4C00",
  },
};

const MONO = "'DejaVu Sans Mono','Noto Sans Mono','Liberation Mono','Adwaita Mono','Cascadia Mono',ui-monospace,monospace";

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "..." : s);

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

const byName = new Map(repos.map((r) => [r.name, r]));

const ago = (iso) => {
  if (!iso) return "local";
  const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return d < 1 ? "today" : d < 30 ? `${d}d ago` : d < 365 ? `${Math.floor(d / 30)}mo ago` : `${Math.floor(d / 365)}y ago`;
};

const eligible = repos
  .filter((r) => !r.fork && !r.archived && r.size > 0 && !cfg.hide.includes(r.name))
  .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));
const latestRepo = eligible[0];
const latest = {
  name: latestRepo.name,
  blurb: cfg.blurbs?.[latestRepo.name] || latestRepo.description || "",
  pushedAgo: ago(latestRepo.pushed_at),
  url: latestRepo.html_url,
};

// Language share across top recent original repos
const bytes = {};
for (const r of eligible.slice(0, 15)) {
  const l = await cached(r.languages_url, `data/lang-${r.name}.json`, {});
  for (const [k, v] of Object.entries(l)) {
    if (!cfg.ignoreLangs.includes(k)) bytes[k] = (bytes[k] || 0) + v;
  }
}
const totalBytes = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const topLangs = Object.entries(bytes)
  .filter(([, v]) => v / totalBytes >= 0.02)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 4);
const langShort = (name) =>
  ({ JavaScript: "js", TypeScript: "ts", Python: "py" }[name] || name.toLowerCase());
const langsInline = topLangs.map(([n]) => langShort(n)).join(" / ");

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

// ---- transparent SVG builders (NO background rects!) ----

const hero = (t) => {
  const cat = renderAnnoyingCat(t, 6, 48, { fontSize: 13.5, lineH: 16.5, duration: 6.6 });
  const wm = renderWordmark(t, 152, 68, 7.5, "ZAKKI");
  const braille = renderBraille3d(t, {
    cols: 34,
    rows: 16,
    frames: 24,
    cellW: 8.6,
    cellH: 14.8,
    fontSize: 14.2,
    duration: 6.0,
    x: 632,
    y: 14,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 264" width="960" height="264" role="img" aria-label="Zakki Thoriq (${esc(cfg.user)}): small binaries, tactile terminals, and offline tools">
<style>
text{font-family:${MONO}}
${cat.css}
${braille.css}
</style>
${cat.markup}
${wm.markup}
<text x="12" y="182" font-size="16.5" font-weight="400" fill="${t.inkPrimary}">Small binaries, tactile terminals, and offline tools.</text>
<text x="12" y="212" font-size="13.5" font-weight="400" fill="${t.inkSecondary}">Zakki Thoriq · Indonesia · Rust, Linux, and CLI craft</text>
${braille.markup}
</svg>`;
};

const latestStrip = (t) => {
  const nameX = 76;
  const estNameW = latest.name.length * 15 * 0.62;
  const arrowX = Math.round(nameX + estNameW + 18);
  const blurbX = arrowX + 54;
  const blurbTxt = clip(latest.blurb, 64);

  const flowFrames = ["·──▶", "─·─▶", "──·▶", "───▶"];
  const flowMarkup = flowFrames
    .map(
      (f, i) =>
        `<text class="lw lw${i}" x="${arrowX}" y="35" font-size="13.5" font-weight="600" fill="${t.accent}">${f}</text>`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 56" width="960" height="56" role="img" aria-label="Latest push: ${esc(latest.name)} - ${esc(latest.blurb)}">
<style>
text{font-family:${MONO}}
.lw{opacity:0;animation:lwLoop 1.6s steps(1,end) infinite}
@keyframes lwLoop{0%{opacity:1}25%,100%{opacity:0}}
.lw0{animation-delay:0s;opacity:1}.lw1{animation-delay:.4s}.lw2{animation-delay:.8s}.lw3{animation-delay:1.2s}
@media (prefers-reduced-motion:reduce){.lw{animation:none;opacity:0}.lw3{opacity:1}}
</style>
<line x1="0" y1="1" x2="960" y2="1" stroke="${t.hairline}" stroke-width="1"/>
<rect x="2" y="20" width="2.5" height="20" rx="1.2" fill="${t.accent}"/>
<text x="16" y="35" font-size="12.5" fill="${t.inkMuted}">latest</text>
<text x="${nameX}" y="35" font-size="15" font-weight="600" fill="${t.inkPrimary}">${esc(latest.name)}</text>
${flowMarkup}
<text x="${blurbX}" y="35" font-size="13.5" fill="${t.inkSecondary}">${esc(blurbTxt)}</text>
<text x="958" y="35" text-anchor="end" font-size="12.5" fill="${t.inkMuted}">pushed ${esc(latest.pushedAgo)}</text>
</svg>`;
};

const pulse = (t) => {
  const bx = 122;
  const bw = 4;
  const gap = 2.5;
  const base = 38;
  const maxH = 18;
  const bars = cellsData
    .map((c, i) => {
      const ratio = c.n / maxN;
      const h = c.n === 0 ? 2 : Math.max(4, Math.round(4 + (maxH - 4) * ratio));
      const fill =
        c.n === 0 ? t.inkFaint : ratio >= 0.7 ? t.accent : ratio >= 0.35 ? t.inkPrimary : t.inkSecondary;
      const op = c.n === 0 ? 0.5 : 0.72 + 0.28 * ratio;
      return `<rect x="${(bx + i * (bw + gap)).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw}" height="${h}" rx="1" fill="${fill}" opacity="${op.toFixed(2)}"/>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 54" width="960" height="54" role="img" aria-label="${activeDays} active days in the last 6 weeks; ${esc(langsInline)}">
<style>text{font-family:${MONO}}</style>
<line x1="0" y1="1" x2="960" y2="1" stroke="${t.hairline}" stroke-width="1"/>
<text x="2" y="35" font-size="12.5" fill="${t.inkMuted}">last 6 weeks</text>
${bars}
<text x="958" y="35" text-anchor="end" font-size="12.5" fill="${t.inkMuted}">${activeDays} active days · ${esc(langsInline)} · rebuilt every 12h</text>
</svg>`;
};

// ---- Markdown tables ----
const cliRows = (cfg.showcase?.clis || [])
  .map((item) => {
    const repo = byName.get(item.name);
    const url = repo?.html_url || `https://github.com/${cfg.user}/${item.name}`;
    const updated = repo ? ago(repo.pushed_at) : "github";
    return `| [**${item.name}**](${url}) | ${item.summary} | \`${item.try}\` | ${updated} |`;
  })
  .join("\n");

const cliTable = [
  "| tool | what it does | try | updated |",
  "| :--- | :--- | :--- | :--- |",
  cliRows,
].join("\n");

const systemsLinks = (cfg.showcase?.systems || [])
  .map((name) => {
    const repo = byName.get(name);
    const url = repo?.html_url || `https://github.com/${cfg.user}/${name}`;
    return `[${name}](${url})`;
  })
  .join(" / ");

// ---- write ----
mkdirSync("assets", { recursive: true });
for (const f of readdirSync("assets")) unlinkSync("assets/" + f);

const pic = (name, alt, w) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`;

for (const [k, t] of Object.entries(themes)) {
  writeFileSync(`assets/hero-${k}.svg`, hero(t));
  writeFileSync(`assets/latest-${k}.svg`, latestStrip(t));
  writeFileSync(`assets/pulse-${k}.svg`, pulse(t));
}

const out = readFileSync("README.tpl.md", "utf8")
  .replace("{{HERO}}", pic("hero", "Zakki Thoriq: small binaries, tactile terminals, and offline tools", 900))
  .replace("{{LATEST}}", `<a href="${latest.url}">${pic("latest", `Latest push: ${latest.name}`, 900)}</a>`)
  .replace("{{CLI_TABLE}}", cliTable)
  .replace("{{SYSTEMS}}", systemsLinks)
  .replace("{{PULSE}}", pic("pulse", `${activeDays} active days in the last 6 weeks`, 900));

writeFileSync("README.md", out);
console.log("latest:", latest.name, "| langs:", langsInline, "| activeDays:", activeDays);
