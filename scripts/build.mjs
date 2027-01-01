// Generates the clean 3-block GitHub profile SVGs (dark + light):
//   1. Transparent hero (chunky smelt-style cat, ZAKKI., 3D Braille wireframe) + contact icons
//   2. 2x2 filled project containers (#161b22 dark / #f6f8fa light)
//   3. Filled 3D isometric skyscraper contribution cityscape
// Run: node scripts/build.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { renderBraille3d } from "./ascii3d.mjs";
import { renderWordmark, renderAnnoyingCat } from "./pixel-art.mjs";
import { renderSkyline3d } from "./skyline3d.mjs";

const themes = {
  dark: {
    surface: "#161B22",
    inkPrimary: "#E6EDF3",
    inkSecondary: "#8B949E",
    inkMuted: "#6E7681",
    inkFaint: "#3D444D",
    hairline: "#30363D",
    accent: "#E09145",
    barMid: "#586270",
    barLow: "#303844",
    catBody: "#A0A8B3",
    catShade: "#6E7681",
    catBelly: "#C2C8D0",
    catFace: "#161B22",
    catEye: "#F0F6FC",
    gridTile: "#2A313C",
    towerEdge: "#161B22",
    towerMono: {
      top: "#7A828C",
      left: "#4A525D",
      right: "#2E3540",
      rim: "#98A1AC",
      tick: "#161B22",
    },
    towerAccent: {
      top: "#F2B066",
      left: "#E09145",
      right: "#9E591F",
      rim: "#FFD29D",
      tick: "#6B3810",
    },
  },
  light: {
    surface: "#F6F8FA",
    inkPrimary: "#1F2328",
    inkSecondary: "#59636E",
    inkMuted: "#6E7781",
    inkFaint: "#B8C0C9",
    hairline: "#D0D7DE",
    accent: "#BC4C00",
    barMid: "#7D8793",
    barLow: "#C6CDD5",
    catBody: "#57606A",
    catShade: "#424A53",
    catBelly: "#8C959F",
    catFace: "#24292F",
    catEye: "#F6F8FA",
    gridTile: "#D8DEE4",
    towerEdge: "#F6F8FA",
    towerMono: {
      top: "#9AA2AC",
      left: "#B8C0C9",
      right: "#717A85",
      rim: "#6E7781",
      tick: "#F6F8FA",
    },
    towerAccent: {
      top: "#E08438",
      left: "#BC4C00",
      right: "#8A3600",
      rim: "#F0A96A",
      tick: "#FFE0C2",
    },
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

async function fetchContributions(user, file) {
  // 1. Prefer GraphQL when GITHUB_TOKEN is available
  if (process.env.GITHUB_TOKEN) {
    try {
      const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { login: user } }),
      });
      if (!res.ok) throw new Error(`GraphQL ${res.status}`);
      const json = await res.json();
      const weeks = json?.data?.user?.contributionsCollection?.contributionCalendar?.weeks || [];
      const lvlMap = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
      const days = weeks
        .flatMap((w) => w.contributionDays)
        .map((d) => ({ date: d.date, count: d.contributionCount, level: lvlMap[d.contributionLevel] ?? 0 }))
        .sort((a, b) => a.date.localeCompare(b.date));
      if (days.length) {
        writeFileSync(file, JSON.stringify(days, null, 1));
        return days;
      }
    } catch (e) {
      console.warn("GraphQL contributions failed:", e.message);
    }
  }

  // 2. Public HTML calendar endpoint (no API rate limit, exact tooltip counts)
  try {
    const res = await fetch(`https://github.com/users/${user}/contributions`, {
      headers: { "User-Agent": "profile-build" },
    });
    if (!res.ok) throw new Error(`Contributions page ${res.status}`);
    const html = await res.text();
    const countsById = new Map();
    for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g)) {
      const id = m[1];
      const txt = m[2].trim();
      const numMatch = txt.match(/^(\d[\d,]*)\s+contribution/);
      countsById.set(id, numMatch ? Number(numMatch[1].replace(/,/g, "")) : 0);
    }
    const days = [];
    for (const m of html.matchAll(/<td\b[^>]*>/g)) {
      const tag = m[0];
      const dm = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
      if (!dm) continue;
      const lm = tag.match(/data-level="(\d)"/);
      const im = tag.match(/id="([^"]+)"/);
      const level = lm ? Number(lm[1]) : 0;
      const count = im && countsById.has(im[1]) ? countsById.get(im[1]) : level;
      days.push({ date: dm[1], count, level });
    }
    if (days.length) {
      days.sort((a, b) => a.date.localeCompare(b.date));
      writeFileSync(file, JSON.stringify(days, null, 1));
      return days;
    }
  } catch (e) {
    console.warn("Public contributions fetch failed, using cache:", e.message);
  }

  // 3. Offline cache fallback
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return [];
  }
}

const repos = await cached(
  `https://api.github.com/users/${cfg.user}/repos?per_page=100&sort=pushed`,
  "data/repos.json",
  []
);
if (!repos.length) throw new Error("No repo data and no cache");

const contributions = await fetchContributions(cfg.user, "data/contributions.json");
const byName = new Map(repos.map((r) => [r.name, r]));

const ago = (iso) => {
  if (!iso) return "local";
  const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return d < 1 ? "today" : d < 30 ? `${d}d ago` : d < 365 ? `${Math.floor(d / 30)}mo ago` : `${Math.floor(d / 365)}y ago`;
};

async function fetchRepoCommits(user, repoName, file) {
  const numWeeks = 12;
  const since = new Date(Date.now() - numWeeks * 7 * 864e5).toISOString();
  // 1. Live GitHub API (paginated up to 3 pages so repos with >100 commits are exact)
  try {
    const dates = [];
    for (let page = 1; page <= 3; page++) {
      const res = await fetch(
        `https://api.github.com/repos/${user}/${repoName}/commits?since=${encodeURIComponent(since)}&per_page=100&page=${page}`,
        { headers }
      );
      if (!res.ok) throw new Error(`GitHub API ${res.status} for ${repoName} commits`);
      const list = await res.json();
      if (!Array.isArray(list) || !list.length) break;
      for (const c of list) {
        const d = c?.commit?.committer?.date || c?.commit?.author?.date;
        if (d) dates.push(d);
      }
      if (list.length < 100) break;
    }
    writeFileSync(file, JSON.stringify(dates, null, 1));
    return dates;
  } catch (e) {
    console.warn(`Commits API failed for ${repoName}:`, e.message);
  }

  // 2. Existing cache file
  if (existsSync(file)) {
    try {
      return JSON.parse(readFileSync(file, "utf8"));
    } catch {
      // fall through
    }
  }

  // 3. Seed from local sibling checkout if present (local offline builds)
  const localRepo = `/home/pinefeast/Projects/${repoName}`;
  if (existsSync(`${localRepo}/.git`)) {
    try {
      const out = execFileSync(
        "git",
        ["-C", localRepo, "log", `--since=${numWeeks * 7} days ago`, "--format=%cI"],
        { encoding: "utf8" }
      );
      const dates = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      writeFileSync(file, JSON.stringify(dates, null, 1));
      return dates;
    } catch {
      // ignore
    }
  }
  return [];
}

function bucketWeeks(dates, numWeeks = 12) {
  const now = new Date();
  now.setUTCHours(23, 59, 59, 999);
  const weekMs = 7 * 864e5;
  const startMs = now.getTime() - numWeeks * weekMs;
  const bins = new Array(numWeeks).fill(0);
  for (const iso of dates) {
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms < startMs || ms > now.getTime()) continue;
    const idx = Math.min(numWeeks - 1, Math.max(0, Math.floor((ms - startMs) / weekMs)));
    bins[idx]++;
  }
  const monthFmt = (ms) =>
    new Date(ms).toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase();
  const labels = [
    monthFmt(startMs),
    monthFmt(startMs + (numWeeks * weekMs) / 2),
    monthFmt(now.getTime()),
  ];
  return { bins, total: bins.reduce((a, b) => a + b, 0), labels };
}

const featured = [];
for (const item of cfg.featured || []) {
  const repo = byName.get(item.name);
  const slug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const commitDates = await fetchRepoCommits(cfg.user, item.name, `data/commits-${slug}.json`);
  const activity = bucketWeeks(commitDates, 12);
  featured.push({
    ...item,
    slug,
    url: repo?.html_url || `https://github.com/${cfg.user}/${item.name}`,
    updated: repo ? ago(repo.pushed_at) : "github",
    activity,
  });
}

// ---- SVG builders ----

// Transparent hero (NO background fill), tightened bottom padding
const hero = (t) => {
  const cat = renderAnnoyingCat(t, 10, 44, 5.4);
  const wm = renderWordmark(t, 114, 56, 7.5, "ZAKKI");
  const braille = renderBraille3d(t, {
    cols: 34,
    rows: 16,
    frames: 24,
    cellW: 8.6,
    cellH: 13.8,
    fontSize: 13.4,
    duration: 6.0,
    x: 632,
    y: 2,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 226" width="960" height="226" role="img" aria-label="Zakki Thoriq (${esc(cfg.user)}): small binaries, tactile terminals, and offline tools">
<style>
text{font-family:${MONO}}
${cat.css}
${braille.css}
</style>
${cat.markup}
${wm.markup}
<text x="12" y="164" font-size="16.5" font-weight="400" fill="${t.inkPrimary}">Small binaries, tactile terminals, and offline tools.</text>
<text x="12" y="194" font-size="13.5" font-weight="400" fill="${t.inkSecondary}">Zakki Thoriq, Indonesia</text>
${braille.markup}
</svg>`;
};

// Continuous low-opacity procedural ASCII texture across two flush 380x76 halves.
// Fades softly at all four outer edges and clears cleanly behind the icon + username.
function renderContactBandTexture(t, side) {
  const COLS_HALF = 40;
  const TOTAL_COLS = COLS_HALF * 2;
  const ROWS = 5;
  const cellW = 9.5;
  const cellH = 14.5;
  const startY = 12;
  const ramp = "  .,:;-~=+/";
  const isLight = t.surface === "#F6F8FA";
  const colOffset = side === "left" ? 0 : COLS_HALF;

  const out = [];
  for (let r = 0; r < ROWS; r++) {
    const ry = (startY + r * cellH).toFixed(1);
    for (let lc = 0; lc < COLS_HALF; lc++) {
      const col = colOffset + lc;
      const v =
        (Math.sin(col * 0.21 + r * 0.55) +
          Math.cos(col * 0.12 - r * 0.42) +
          Math.sin((col - r * 2.1) * 0.16) +
          3) /
        6;
      const idx = Math.min(ramp.length - 1, Math.max(0, Math.round(v * (ramp.length - 1))));
      const ch = ramp[idx];
      if (ch === " ") continue;

      const edgeX = Math.pow(Math.sin((Math.PI * (col + 0.5)) / TOTAL_COLS), 0.65);
      const edgeY = Math.pow(Math.sin((Math.PI * (r + 0.5)) / ROWS), 0.55);
      let op = edgeX * edgeY * (isLight ? 0.42 : 0.40);

      // Clear-zone halo behind LinkedIn (col 20..37) and Email (col 43..68)
      const inLeftHalo = col >= 20 && col <= 37 && r >= 1 && r <= 3;
      const inRightHalo = col >= 43 && col <= 68 && r >= 1 && r <= 3;
      if (inLeftHalo || inRightHalo) continue;

      // Slightly soften glyphs directly bordering the halos
      const nearLeft = col >= 18.5 && col <= 38.5 && r >= 1 && r <= 3;
      const nearRight = col >= 41.5 && col <= 69.5 && r >= 1 && r <= 3;
      if (nearLeft || nearRight) op *= 0.48;

      if (op < 0.05) continue;
      const isGlint = v > 0.8 && op >= 0.14;
      const fill = isGlint ? t.accent : t.inkMuted;
      const finalOp = (isGlint ? op * 0.9 : op).toFixed(2);
      const tx = (lc * cellW + 4.75).toFixed(1);
      out.push(`<text x="${tx}" y="${ry}" text-anchor="middle" font-size="12.5" fill="${fill}" opacity="${finalOp}">${esc(ch)}</text>`);
    }
  }
  return `<g aria-hidden="true">${out.join("")}</g>`;
}

// Transparent logo + username links over the continuous low-opacity ASCII field
const linkLinkedIn = (t) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 76" width="380" height="76" role="img" aria-label="LinkedIn: zakkithoriq">
<style>text{font-family:${MONO}}</style>
${renderContactBandTexture(t, "left")}
<g transform="translate(204 25)">
<path d="M4.2 5.5h8.6A1.7 1.7 0 0 1 14.5 7.2v11.6a1.7 1.7 0 0 1-1.7 1.7H4.2a1.7 1.7 0 0 1-1.7-1.7V7.2a1.7 1.7 0 0 1 1.7-1.7Z" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35"/>
<circle cx="5.7" cy="9.4" r="0.95" fill="${t.inkSecondary}"/>
<path d="M5.7 11.8v5.4M8.5 17.2v-3.4a1.65 1.65 0 0 1 3.3 0v3.4M8.5 11.8v1.2" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35" stroke-linecap="round"/>
<text x="23" y="17.5" font-size="13" font-weight="500" fill="${t.inkPrimary}">zakkithoriq</text>
</g>
</svg>`;

const linkEmail = (t) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 76" width="380" height="76" role="img" aria-label="Email: zakkithoriq@gmail.com">
<style>text{font-family:${MONO}}</style>
${renderContactBandTexture(t, "right")}
<g transform="translate(36 25)">
<rect x="2" y="7" width="16" height="12" rx="2" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35"/>
<path d="M2.8 8l7.2 5.2L17.2 8" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
<text x="26" y="17.5" font-size="13" font-weight="500" fill="${t.inkPrimary}">zakkithoriq@gmail.com</text>
</g>
</svg>`;

// Full-width alternating row: filled project card + transparent 12-week commit bar chart
// with floating top-cap ripple animation. Never wraps on narrower GitHub README columns.
const projectRow = (t, item, index) => {
  const cardLeft = index % 2 === 0;
  const cardX = cardLeft ? 0.75 : 469.25;
  const cardW = 490;
  const chartX = cardLeft ? 530 : 2;
  const chartW = 428;

  const { bins, total, labels } = item.activity;
  const numWeeks = bins.length;
  const maxCount = Math.max(1, ...bins);
  const gap = 10;
  const bw = (chartW - gap * (numWeeks - 1)) / numWeeks;
  const baseY = 96;
  const maxBarH = 50;

  let bars = "";
  let capCss = "";
  for (let i = 0; i < numWeeks; i++) {
    const c = bins[i];
    const x = chartX + i * (bw + gap);
    if (c === 0) {
      bars += `<rect x="${x.toFixed(1)}" y="${baseY - 2}" width="${bw.toFixed(1)}" height="2" rx="1" fill="${t.inkFaint}" opacity="0.45"/>`;
      continue;
    }
    const h = Math.max(8, Math.round(8 + (maxBarH - 8) * Math.pow(c / maxCount, 0.75)));
    const isPeak = c >= maxCount * 0.75;
    const fill = isPeak ? t.accent : c >= maxCount * 0.35 ? t.barMid : t.barLow;
    const capFill = isPeak ? t.accent : t.inkPrimary;
    const by = baseY - h;
    const capY = by - 6.5;
    bars += `<rect x="${x.toFixed(1)}" y="${by}" width="${bw.toFixed(1)}" height="${h}" rx="2" fill="${fill}"/>`;
    bars += `<rect class="cap c${i}" x="${x.toFixed(1)}" y="${capY.toFixed(1)}" width="${bw.toFixed(1)}" height="2.6" rx="1" fill="${capFill}"/>`;
    capCss += `.c${i}{animation-delay:${(i * 0.14).toFixed(2)}s}`;
  }

  const totalLabel = total === 1 ? "1 commit" : `${total} commits`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 126" width="960" height="126" role="img" aria-label="${esc(item.name)}: ${esc(item.summary)} (${totalLabel} in 12 weeks)">
<style>
text{font-family:${MONO}}
.cap{animation:capWave 3.4s ease-in-out infinite;opacity:.76}
${capCss}
@keyframes capWave{0%,58%,100%{transform:translateY(0);opacity:.72}22%{transform:translateY(-4.5px);opacity:1}}
@media (prefers-reduced-motion:reduce){.cap{animation:none;transform:none;opacity:.9}}
</style>
<rect x="${cardX}" y="0.75" width="${cardW}" height="124.5" rx="10" fill="${t.surface}" stroke="${t.hairline}" stroke-width="1.2"/>
<text x="${cardX + 24}" y="42" font-size="18.5" font-weight="600" fill="${t.inkPrimary}">${esc(item.name)}</text>
<text x="${cardX + 24}" y="69" font-size="13" fill="${t.inkSecondary}">${esc(clip(item.summary, 52))}</text>
<text x="${cardX + 24}" y="102" font-size="12" fill="${t.inkMuted}">${esc(item.lang)}</text>
<text x="${cardX + cardW - 24}" y="102" text-anchor="end" font-size="12" fill="${t.inkMuted}">${esc(item.updated)}</text>
<text x="${chartX}" y="20" font-size="11.5" fill="${t.inkMuted}">12w commits</text>
<text x="${chartX + chartW}" y="20" text-anchor="end" font-size="11.5" fill="${t.inkMuted}">${esc(totalLabel)}</text>
${bars}
<line x1="${chartX}" y1="${baseY + 2}" x2="${chartX + chartW}" y2="${baseY + 2}" stroke="${t.hairline}" stroke-width="1"/>
<text x="${chartX}" y="116" font-size="11" fill="${t.inkMuted}">${esc(labels[0])}</text>
<text x="${(chartX + chartW / 2).toFixed(1)}" y="116" text-anchor="middle" font-size="11" fill="${t.inkMuted}">${esc(labels[1])}</text>
<text x="${chartX + chartW}" y="116" text-anchor="end" font-size="11" fill="${t.inkMuted}">${esc(labels[2])}</text>
</svg>`;
};

// ---- write ----
mkdirSync("assets", { recursive: true });
for (const f of readdirSync("assets")) unlinkSync("assets/" + f);

const pic = (name, alt, w) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`;

for (const [k, t] of Object.entries(themes)) {
  writeFileSync(`assets/hero-${k}.svg`, hero(t));
  writeFileSync(`assets/link-linkedin-${k}.svg`, linkLinkedIn(t));
  writeFileSync(`assets/link-email-${k}.svg`, linkEmail(t));
  featured.forEach((item, idx) => {
    writeFileSync(`assets/row-${item.slug}-${k}.svg`, projectRow(t, item, idx));
  });
  writeFileSync(
    `assets/contributions-${k}.svg`,
    renderSkyline3d(t, contributions, { weeks: 20, mono: MONO })
  );
}

const linksHtml = [
  `<a href="https://linkedin.com/in/zakkithoriq">${pic("link-linkedin", "LinkedIn: zakkithoriq", 350)}</a>`,
  `<a href="mailto:zakkithoriq@gmail.com">${pic("link-email", "Email: zakkithoriq@gmail.com", 350)}</a>`,
].join("");

const rowsHtml = featured
  .map((item) => `<a href="${item.url}">${pic(`row-${item.slug}`, `${item.name}: ${item.summary}`, 900)}</a>`)
  .join("<br /><br />\n");

const out = readFileSync("README.tpl.md", "utf8")
  .replace("{{HERO}}", pic("hero", "Zakki Thoriq: small binaries, tactile terminals, and offline tools", 900))
  .replace("{{LINKS}}", linksHtml)
  .replace("{{ROWS}}", rowsHtml)
  .replace("{{CONTRIBUTIONS}}", pic("contributions", "20-week 3D contribution skyline", 900));

writeFileSync("README.md", out);
console.log(
  "featured:",
  featured.map((f) => `${f.name}(${f.activity.total})`).join(", "),
  "| contribDays:",
  contributions.length
);
