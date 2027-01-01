// Generates transparent SVG pairs in assets/ (dark + light) that float directly
// on GitHub's native #0d1117 / #ffffff background using open 1px wireframe containers
// (fill="none"), a chunky smelt-style pixel cat, 3D Braille wireframe, and 3D skyscraper contributions.
// Run: node scripts/build.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
import { renderBraille3d } from "./ascii3d.mjs";
import { renderWordmark, renderAnnoyingCat } from "./pixel-art.mjs";
import { renderSkyline3d } from "./skyline3d.mjs";

const themes = {
  dark: {
    inkPrimary: "#E6EDF3",
    inkSecondary: "#8B949E",
    inkMuted: "#6E7681",
    inkFaint: "#3D444D",
    hairline: "#30363D",
    hairlineHot: "#6E4C2B",
    accent: "#E09145",
    catBody: "#A0A8B3",
    catShade: "#6E7681",
    catBelly: "#C2C8D0",
    catFace: "#161B22",
    catEye: "#F0F6FC",
    gridTile: "#262C36",
    towerEdge: "#0D1117",
    towerMono: {
      top: "#7A828C",
      left: "#4A525D",
      right: "#2B313A",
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
    inkPrimary: "#1F2328",
    inkSecondary: "#59636E",
    inkMuted: "#6E7781",
    inkFaint: "#B8C0C9",
    hairline: "#D0D7DE",
    hairlineHot: "#D4A373",
    accent: "#BC4C00",
    catBody: "#57606A",
    catShade: "#424A53",
    catBelly: "#8C959F",
    catFace: "#24292F",
    catEye: "#F6F8FA",
    gridTile: "#DCE1E7",
    towerEdge: "#FFFFFF",
    towerMono: {
      top: "#9AA2AC",
      left: "#B8C0C9",
      right: "#717A85",
      rim: "#6E7781",
      tick: "#FFFFFF",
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
  // 1. Prefer GraphQL when GITHUB_TOKEN is available (exact daily counts)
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

  // 2. Public HTML calendar endpoint (no API rate limit, includes exact tooltip counts!)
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

// ---- transparent SVG builders (ZERO opaque background rects!) ----

const hero = (t) => {
  const cat = renderAnnoyingCat(t, 10, 56, 5.4);
  const wm = renderWordmark(t, 114, 68, 7.5, "ZAKKI");
  const braille = renderBraille3d(t, {
    cols: 34,
    rows: 16,
    frames: 24,
    cellW: 8.6,
    cellH: 14.8,
    fontSize: 14.2,
    duration: 6.0,
    x: 632,
    y: 12,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 256" width="960" height="256" role="img" aria-label="Zakki Thoriq (${esc(cfg.user)}): small binaries, tactile terminals, and offline tools">
<style>
text{font-family:${MONO}}
${cat.css}
${braille.css}
</style>
${cat.markup}
${wm.markup}
<text x="12" y="176" font-size="16.5" font-weight="400" fill="${t.inkPrimary}">Small binaries, tactile terminals, and offline tools.</text>
<text x="12" y="206" font-size="13.5" font-weight="400" fill="${t.inkSecondary}">Zakki Thoriq · Indonesia · Rust, Linux, and CLI craft</text>
${braille.markup}
</svg>`;
};

const latestStrip = (t) => {
  const W = 960;
  const H = 64;
  const nameX = 24;
  const estNameW = latest.name.length * 15 * 0.62;
  const arrowX = Math.round(nameX + estNameW + 18);
  const blurbX = arrowX + 54;
  const blurbTxt = clip(latest.blurb, 64);

  const leftNotch = "latest";
  const rightNotch = `pushed ${latest.pushedAgo}`;
  const leftEnd = Math.round(22 + leftNotch.length * 12 * 0.61 + 8);
  const rightStart = Math.round(W - 22 - rightNotch.length * 12 * 0.61 - 8);
  const framePath = [
    `M ${leftEnd} 10 H ${rightStart}`,
    `M ${W - 14} 10 H ${W - 10} Q ${W - 1} 10 ${W - 1} 19 V ${H - 10} Q ${W - 1} ${H - 1} ${W - 10} ${H - 1} H 10 Q 1 ${H - 1} 1 ${H - 10} V 19 Q 1 10 10 10 H 14`,
  ].join(" ");

  const flowFrames = ["·──▶", "─·─▶", "──·▶", "───▶"];
  const flowMarkup = flowFrames
    .map(
      (f, i) =>
        `<text class="lw lw${i}" x="${arrowX}" y="42" font-size="13.5" font-weight="600" fill="${t.accent}">${f}</text>`
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Latest push: ${esc(latest.name)} - ${esc(latest.blurb)}">
<style>
text{font-family:${MONO}}
.lw{opacity:0;animation:lwLoop 1.6s steps(1,end) infinite}
@keyframes lwLoop{0%{opacity:1}25%,100%{opacity:0}}
.lw0{animation-delay:0s;opacity:1}.lw1{animation-delay:.4s}.lw2{animation-delay:.8s}.lw3{animation-delay:1.2s}
@media (prefers-reduced-motion:reduce){.lw{animation:none;opacity:0}.lw3{opacity:1}}
</style>
<path d="${framePath}" fill="none" stroke="${t.hairlineHot}" stroke-width="1.15" stroke-linecap="round"/>
<text x="20" y="14" font-size="12" font-weight="500" fill="${t.accent}">${leftNotch}</text>
<text x="${W - 20}" y="14" text-anchor="end" font-size="12" font-weight="500" fill="${t.inkMuted}">${esc(rightNotch)}</text>
<rect x="11" y="27" width="2.5" height="20" rx="1.2" fill="${t.accent}"/>
<text x="${nameX}" y="42" font-size="15.5" font-weight="600" fill="${t.inkPrimary}">${esc(latest.name)}</text>
${flowMarkup}
<text x="${blurbX}" y="42" font-size="13.5" fill="${t.inkSecondary}">${esc(blurbTxt)}</text>
</svg>`;
};

// ---- contact icon + username SVGs (transparent, zero box) ----
const linkLinkedIn = (t) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 26" width="148" height="26" role="img" aria-label="LinkedIn: zakkithoriq">
<style>text{font-family:${MONO}}</style>
<path d="M4.2 5.5h8.6A1.7 1.7 0 0 1 14.5 7.2v11.6a1.7 1.7 0 0 1-1.7 1.7H4.2a1.7 1.7 0 0 1-1.7-1.7V7.2a1.7 1.7 0 0 1 1.7-1.7Z" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35"/>
<circle cx="5.7" cy="9.4" r="0.95" fill="${t.inkSecondary}"/>
<path d="M5.7 11.8v5.4M8.5 17.2v-3.4a1.65 1.65 0 0 1 3.3 0v3.4M8.5 11.8v1.2" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35" stroke-linecap="round"/>
<text x="23" y="17.5" font-size="13" font-weight="500" fill="${t.inkPrimary}">zakkithoriq</text>
</svg>`;

const linkEmail = (t) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 226 26" width="226" height="26" role="img" aria-label="Email: zakkithoriq@gmail.com">
<style>text{font-family:${MONO}}</style>
<rect x="2" y="7" width="16" height="12" rx="2" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35"/>
<path d="M2.8 8l7.2 5.2L17.2 8" fill="none" stroke="${t.inkSecondary}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
<text x="26" y="17.5" font-size="13" font-weight="500" fill="${t.inkPrimary}">zakkithoriq@gmail.com</text>
</svg>`;

// ---- open 1px wireframe group headers & framed clickable project rows ----
const sectionHeader = (t, label) => {
  const estW = Math.round(label.length * 12 * 0.62);
  const lineX = estW + 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 28" width="960" height="28" role="img" aria-label="${esc(label)}">
<style>text{font-family:${MONO}}</style>
<text x="2" y="20" font-size="12" font-weight="500" fill="${t.inkMuted}">${esc(label)}</text>
<line x1="${lineX}" y1="16" x2="960" y2="16" stroke="${t.hairline}" stroke-width="1"/>
</svg>`;
};

const projectRow = (t, item) => {
  const isHot = item.name === latest.name;
  const markerFill = isHot ? t.accent : t.inkFaint;
  const borderColor = isHot ? t.hairlineHot : t.hairline;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 40" width="960" height="40" role="img" aria-label="${esc(item.name)}: ${esc(item.summary)}">
<style>text{font-family:${MONO}}</style>
<rect x="1" y="3" width="958" height="34" rx="7" fill="none" stroke="${borderColor}" stroke-width="1.1"/>
<text x="16" y="24" font-size="11" fill="${markerFill}">▪</text>
<text x="36" y="24.5" font-size="14.5" font-weight="600" fill="${t.inkPrimary}">${esc(item.name)}</text>
<text x="176" y="24.5" font-size="13.5" fill="${t.inkSecondary}">${esc(clip(item.summary, 58))}</text>
<text x="852" y="24.5" text-anchor="end" font-size="12.5" fill="${t.inkMuted}">${esc(item.lang)}</text>
<text x="942" y="24.5" text-anchor="end" font-size="12.5" fill="${t.inkMuted}">${esc(item.updated)}</text>
</svg>`;
};

// ---- showcase data ----
const groups = (cfg.showcase?.groups || []).map((g) => ({
  ...g,
  items: g.items.map((item) => {
    const repo = byName.get(item.name);
    return {
      ...item,
      slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      url: repo?.html_url || `https://github.com/${cfg.user}/${item.name}`,
      updated: repo ? ago(repo.pushed_at) : "github",
    };
  }),
}));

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
  writeFileSync(`assets/link-linkedin-${k}.svg`, linkLinkedIn(t));
  writeFileSync(`assets/link-email-${k}.svg`, linkEmail(t));
  for (const g of groups) {
    writeFileSync(`assets/sec-${g.id}-${k}.svg`, sectionHeader(t, g.label));
    for (const item of g.items) {
      writeFileSync(`assets/row-${item.slug}-${k}.svg`, projectRow(t, item));
    }
  }
  writeFileSync(
    `assets/contributions-${k}.svg`,
    renderSkyline3d(t, contributions, { weeks: 20, langsInline, mono: MONO })
  );
}

const linksHtml = [
  `<a href="https://linkedin.com/in/zakkithoriq">${pic("link-linkedin", "LinkedIn: zakkithoriq", 148)}</a>`,
  `<a href="mailto:zakkithoriq@gmail.com">${pic("link-email", "Email: zakkithoriq@gmail.com", 226)}</a>`,
].join("&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;");

const workHtml = groups
  .map((g) => {
    const head = pic(`sec-${g.id}`, g.label, 900);
    const rows = g.items
      .map((item) => `<a href="${item.url}">${pic(`row-${item.slug}`, `${item.name}: ${item.summary}`, 900)}</a>`)
      .join("<br />\n");
    return `${head}<br />\n${rows}`;
  })
  .join("<br /><br />\n");

const out = readFileSync("README.tpl.md", "utf8")
  .replace("{{HERO}}", pic("hero", "Zakki Thoriq: small binaries, tactile terminals, and offline tools", 900))
  .replace("{{LINKS}}", linksHtml)
  .replace("{{LATEST}}", `<a href="${latest.url}">${pic("latest", `Latest push: ${latest.name}`, 900)}</a>`)
  .replace("{{WORK}}", workHtml)
  .replace("{{SYSTEMS}}", systemsLinks)
  .replace("{{CONTRIBUTIONS}}", pic("contributions", "20-week 3D contribution skyline", 900));

writeFileSync("README.md", out);
console.log(
  "latest:",
  latest.name,
  "| contribDays:",
  contributions.length,
  "| groups:",
  groups.map((g) => `${g.id}(${g.items.length})`).join(", "),
  "| langs:",
  langsInline
);
