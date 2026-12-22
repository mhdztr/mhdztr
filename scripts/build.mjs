// Generates the profile hero (light + dark). Run: node scripts/build.mjs
import { writeFileSync } from "node:fs";

const themes = {
  light: {
    bg: "#F2EFE7",
    ink: "#161616",
    muted: "#6B665C",
    line: "#D5CEBF",
    panel: "#FFFFFF",
  },
  dark: {
    bg: "#0E0E10",
    ink: "#F1EEE6",
    muted: "#9E998F",
    line: "#2B2B2F",
    panel: "#17171A",
  },
};

const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Menlo,Consolas,monospace";

// GoodAsNew's own mark, inlined so the hero stays self-contained.
const emblem = `<defs>
<linearGradient id="gn-tile" x1="64" y1="6" x2="64" y2="122" gradientUnits="userSpaceOnUse">
<stop offset="0%" stop-color="#292B30"/><stop offset="100%" stop-color="#121316"/>
</linearGradient>
<linearGradient id="gn-ring" x1="26" y1="26" x2="98" y2="102" gradientUnits="userSpaceOnUse">
<stop offset="0%" stop-color="#F2F3F5"/><stop offset="50%" stop-color="#B8BDC7"/><stop offset="100%" stop-color="#E4E7EC"/>
</linearGradient>
<linearGradient id="gn-check" x1="50" y1="42" x2="96" y2="82" gradientUnits="userSpaceOnUse">
<stop offset="0%" stop-color="#4ADE9B"/><stop offset="100%" stop-color="#10B981"/>
</linearGradient>
</defs>
<rect x="6" y="6" width="116" height="116" rx="28" fill="url(#gn-tile)" stroke="#3A3D45" stroke-width="1.5"/>
<path d="M84.5 34.5A34 34 0 1 0 97.4 58" fill="none" stroke="url(#gn-ring)" stroke-width="9" stroke-linecap="butt"/>
<path d="M49 62.5L60.5 74L95 39.5" fill="none" stroke="url(#gn-check)" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const hero = (t) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 460" width="1200" height="460" role="img" aria-label="Zakki Thoriq, software developer">
<rect width="1200" height="460" rx="20" fill="${t.bg}" stroke="${t.line}" stroke-width="1"/>
<text x="72" y="112" font-family="${MONO}" font-size="14" fill="${t.muted}" letter-spacing="0.04em">Software developer, Jakarta</text>
<text x="68" y="218" font-family="${SANS}" font-size="84" font-weight="600" letter-spacing="-2.5" fill="${t.ink}">Zakki Thoriq</text>
<text x="72" y="284" font-family="${SANS}" font-size="24" fill="${t.ink}">I build small tools that work offline and fail loudly.</text>
<text x="72" y="318" font-family="${SANS}" font-size="17" fill="${t.muted}">Command-line utilities, desktop apps, and the occasional internal system.</text>
<rect x="820" y="80" width="264" height="264" rx="20" fill="${t.panel}" stroke="${t.line}" stroke-width="1"/>
<g transform="translate(854 116) scale(1.5)">${emblem}</g>
<text x="952" y="386" text-anchor="middle" font-family="${MONO}" font-size="14" font-weight="600" fill="${t.ink}">GoodAsNew 1.2.0</text>
<text x="952" y="410" text-anchor="middle" font-family="${SANS}" font-size="15" fill="${t.muted}">zero-install laptop inspection</text>
</svg>`;

for (const [name, t] of Object.entries(themes)) {
  writeFileSync(`assets/hero-${name}.svg`, hero(t));
}
console.log("hero: light + dark written");