// Generates the clean 3-block GitHub profile SVGs (dark + light):
//   1. Transparent hero (chunky smelt-style cat, ZAKKI., 3D Braille wireframe) + contact icons
//   2. 2x2 filled project containers (#161b22 dark / #f6f8fa light)
//   3. Filled 3D isometric skyscraper contribution cityscape
// Run: node scripts/build.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync, mkdirSync } from "node:fs";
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

const featured = (cfg.featured || []).map((item) => {
  const repo = byName.get(item.name);
  return {
    ...item,
    slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    url: repo?.html_url || `https://github.com/${cfg.user}/${item.name}`,
    updated: repo ? ago(repo.pushed_at) : "github",
  };
});

// ---- SVG builders ----

// Transparent hero (NO background fill)
const hero = (t) => {
  const cat = renderAnnoyingCat(t, 10, 52, 5.4);
  const wm = renderWordmark(t, 114, 64, 7.5, "ZAKKI");
  const braille = renderBraille3d(t, {
    cols: 34,
    rows: 16,
    frames: 24,
    cellW: 8.6,
    cellH: 14.8,
    fontSize: 14.2,
    duration: 6.0,
    x: 632,
    y: 10,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 248" width="960" height="248" role="img" aria-label="Zakki Thoriq (${esc(cfg.user)}): small binaries, tactile terminals, and offline tools">
<style>
text{font-family:${MONO}}
${cat.css}
${braille.css}
</style>
${cat.markup}
${wm.markup}
<text x="12" y="172" font-size="16.5" font-weight="400" fill="${t.inkPrimary}">Small binaries, tactile terminals, and offline tools.</text>
<text x="12" y="202" font-size="13.5" font-weight="400" fill="${t.inkSecondary}">Zakki Thoriq, Indonesia</text>
${braille.markup}
</svg>`;
};

// Transparent logo + username links (NO background fill)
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

// Filled GitHub-native project container (zero leading dots, squares, pills, or icons)
const projectCard = (t, item) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 468 126" width="468" height="126" role="img" aria-label="${esc(item.name)}: ${esc(item.summary)}">
<style>text{font-family:${MONO}}</style>
<rect x="0.75" y="0.75" width="466.5" height="124.5" rx="10" fill="${t.surface}" stroke="${t.hairline}" stroke-width="1.2"/>
<text x="24" y="42" font-size="18.5" font-weight="600" fill="${t.inkPrimary}">${esc(item.name)}</text>
<text x="24" y="69" font-size="13" fill="${t.inkSecondary}">${esc(clip(item.summary, 54))}</text>
<text x="24" y="102" font-size="12" fill="${t.inkMuted}">${esc(item.lang)}</text>
<text x="444" y="102" text-anchor="end" font-size="12" fill="${t.inkMuted}">${esc(item.updated)}</text>
</svg>`;

// ---- write ----
mkdirSync("assets", { recursive: true });
for (const f of readdirSync("assets")) unlinkSync("assets/" + f);

const pic = (name, alt, w) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`;

for (const [k, t] of Object.entries(themes)) {
  writeFileSync(`assets/hero-${k}.svg`, hero(t));
  writeFileSync(`assets/link-linkedin-${k}.svg`, linkLinkedIn(t));
  writeFileSync(`assets/link-email-${k}.svg`, linkEmail(t));
  for (const item of featured) {
    writeFileSync(`assets/card-${item.slug}-${k}.svg`, projectCard(t, item));
  }
  writeFileSync(
    `assets/contributions-${k}.svg`,
    renderSkyline3d(t, contributions, { weeks: 20, mono: MONO })
  );
}

const linksHtml = [
  `<a href="https://linkedin.com/in/zakkithoriq">${pic("link-linkedin", "LinkedIn: zakkithoriq", 148)}</a>`,
  `<a href="mailto:zakkithoriq@gmail.com">${pic("link-email", "Email: zakkithoriq@gmail.com", 226)}</a>`,
].join("&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;");

const cardTags = featured.map(
  (item) => `<a href="${item.url}">${pic(`card-${item.slug}`, `${item.name}: ${item.summary}`, 444)}</a>`
);
const cardRows = [];
for (let i = 0; i < cardTags.length; i += 2) {
  cardRows.push(cardTags.slice(i, i + 2).join("&nbsp;&nbsp;"));
}
const cardsHtml = cardRows.join("<br />\n");

const out = readFileSync("README.tpl.md", "utf8")
  .replace("{{HERO}}", pic("hero", "Zakki Thoriq: small binaries, tactile terminals, and offline tools", 900))
  .replace("{{LINKS}}", linksHtml)
  .replace("{{CARDS}}", cardsHtml)
  .replace("{{CONTRIBUTIONS}}", pic("contributions", "20-week 3D contribution skyline", 900));

writeFileSync("README.md", out);
console.log("featured:", featured.map((f) => f.name).join(", "), "| contribDays:", contributions.length);
