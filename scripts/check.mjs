// Profile transparent SVG & README checks. Run: node scripts/check.mjs (exit 1 on any failure)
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

console.log("strict transparency, size & accessibility");
for (const f of files) {
  const full = `assets/${f}`;
  const sizeKb = statSync(full).size / 1024;
  if (sizeKb > 80) bad(`${full} too large (${sizeKb.toFixed(1)} KB > 80 KB)`);
  const svg = readFileSync(full, "utf8");
  const vbW = Number(svg.match(/viewBox="0 0 (\d+)/)?.[1] || 0);
  // Enforce strict transparency on hero-* and link-* SVGs; filled containers allowed on card-* and contributions-*.
  if (/^(hero|link)-/.test(f)) {
    for (const m of svg.matchAll(/<rect\b[^>]*width="([^"]+)"[^>]*>/g)) {
      const tag = m[0];
      const w = m[1];
      if (/fill="none"/.test(tag)) continue;
      if (w === "100%" || Number(w) >= vbW * 0.9) {
        bad(`${full} contains filled background rect (width="${w}")`);
      }
    }
  }
  if (/@keyframes/.test(svg) && !/prefers-reduced-motion/.test(svg)) {
    bad(`${full} animates without prefers-reduced-motion guard`);
  }
  if (/\u2014/.test(svg)) bad(`${full} contains em dash`);
  if (/[\u{1F300}-\u{1FAFF}]/u.test(svg)) bad(`${full} contains emoji`);
  if (/<script|<foreignObject/i.test(svg)) bad(`${full} contains disallowed element`);
  if (/\u2800/.test(svg)) bad(`${full} contains U+2800 Braille blank (use ASCII space)`);
}
if (!fail) ok("all SVGs transparent, <= 80 KB, reduced-motion safe, no emoji/em-dash/U+2800");

console.log("README references & hygiene");
const readme = readFileSync("README.md", "utf8");
for (const m of readme.matchAll(/(?:src|srcset)="(assets\/[^"]+)"/g)) {
  if (!existsSync(m[1])) bad(`README points at missing ${m[1]}`);
}
if (/\{\{[A-Z_]+\}\}/.test(readme)) bad("unreplaced template placeholder");
if (/\u2014/.test(readme)) bad("README contains em dash");
if (/[\u{1F300}-\u{1FAFF}]/u.test(readme)) bad("README contains emoji");
if (!fail) ok("no dangling references, placeholders, emoji, or em dashes");

console.log("renders (rsvg-convert)");
for (const f of files) {
  try {
    const png = execFileSync("rsvg-convert", [`assets/${f}`]);
    if (png.length < 200) bad(`${f} renders almost empty (${png.length}B)`);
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
  if (/featured:/.test(out)) ok("build succeeds from cache with no network");
  else bad("offline build printed no summary");
} catch (e) {
  bad("offline build failed: " + String(e.stderr || e).split("\n")[0]);
}

console.log(fail ? `\n${fail} failure(s)` : "\nall checks passed");
process.exit(fail ? 1 : 0);
