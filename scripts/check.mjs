// Profile SVG & README checks. Run: node scripts/check.mjs (exit 1 on any failure)
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";

let fail = 0;
const ok = (m) => console.log("  ok  ", m);
const bad = (m) => { console.log("  FAIL", m); fail++; };

const files = readdirSync("assets").filter((f) => f.endsWith(".svg"));
const names = [...new Set(files.map((f) => f.replace(/-(light|dark)\.svg$/, "")))];

console.log("pairs & well-formed");
for (const n of names) {
  for (const k of ["light", "dark"]) {
    const f = `assets/${n}-${k}.svg`;
    if (!existsSync(f)) { bad(`${f} missing`); continue; }
    try { execFileSync("xmllint", ["--noout", f]); } catch { bad(`${f} not valid XML`); }
  }
}
if (!fail) ok(`${names.length} assets x2 themes valid`);

console.log("size & accessibility");
for (const f of files) {
  const full = `assets/${f}`;
  const sizeKb = statSync(full).size / 1024;
  if (sizeKb > 80) bad(`${full} too large (${sizeKb.toFixed(1)} KB > 80 KB)`);
  const svg = readFileSync(full, "utf8");
  if (/@keyframes/.test(svg) && !/prefers-reduced-motion/.test(svg)) {
    bad(`${full} animates without prefers-reduced-motion guard`);
  }
  if (/\u2014/.test(svg)) bad(`${full} contains em dash`);
  if (/[\u{1F300}-\u{1FAFF}]/u.test(svg)) bad(`${full} contains emoji`);
  if (/<script|<foreignObject/i.test(svg)) bad(`${full} contains disallowed element`);
}
if (!fail) ok(`all SVGs <= 80 KB, reduced-motion safe, no emoji/em-dash`);

console.log("README references & hygiene");
const readme = readFileSync("README.md", "utf8");
for (const m of readme.matchAll(/(?:src|srcset)="(assets\/[^"]+)"/g)) {
  if (!existsSync(m[1])) bad(`README points at missing ${m[1]}`);
}
if (/\{\{[A-Z]+\}\}/.test(readme)) bad("unreplaced template placeholder");
if (/\u2014/.test(readme)) bad("README contains em dash");
if (/[\u{1F300}-\u{1FAFF}]/u.test(readme)) bad("README contains emoji");
if (!fail) ok("no dangling references, placeholders, emoji, or em dashes");

console.log("text fits its container (mono estimate ~0.6em/char)");
for (const f of files) {
  const svg = readFileSync(`assets/${f}`, "utf8");
  const w = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
  // Strip animated 3D ASCII frames so individual ASCII rows are not misread as headings
  const clean = svg.replace(/<g class="a3d f\d+">[\s\S]*?<\/g>/g, "");
  for (const m of clean.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    const [, attrs, txt] = m;
    if (/text-anchor="(end|middle)"/.test(attrs)) continue;
    const xm = attrs.match(/\bx="([\d.]+)"/);
    const sm = attrs.match(/font-size="([\d.]+)"/);
    if (!xm || !sm) continue;
    const x = Number(xm[1]);
    const size = Number(sm[1]);
    const estWidth = txt.length * size * 0.61;
    const limit = /tile-/.test(f) ? w - 28 : w - 36;
    if (x + estWidth > limit) {
      bad(`${f}: "${txt.slice(0, 32)}" may overflow (${Math.round(x + estWidth)} > ${limit})`);
    }
  }
}
if (!fail) ok("no overflow suspects");

console.log("renders (rsvg-convert)");
for (const f of files) {
  try {
    const png = execFileSync("rsvg-convert", [`assets/${f}`]);
    if (png.length < 1500) bad(`${f} renders almost empty`);
  } catch {
    bad(`${f} failed to render`);
  }
}
if (!fail) ok("all render non-empty");

console.log("offline fallback");
try {
  const out = execFileSync(
    "node",
    [
      "--no-warnings",
      "-e",
      `globalThis.fetch = async () => { throw new Error("offline"); }; await import("./scripts/build.mjs");`,
      "--input-type=module",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
  if (/projects:/.test(out)) ok("build succeeds from cache with no network");
  else bad("offline build printed no summary");
} catch (e) {
  bad("offline build failed: " + String(e.stderr || e).split("\n")[0]);
}

console.log(fail ? `\n${fail} failure(s)` : "\nall checks passed");
process.exit(fail ? 1 : 0);
