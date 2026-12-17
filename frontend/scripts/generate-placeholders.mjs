// Generates illustrated SVG placeholder cut-outs into /public/images.
// Replace any of them with real transparent PNG/WebP photos later and
// update the paths in data/dishes.ts.
//   node scripts/generate-placeholders.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "images");

// Small seeded RNG so the art is stable between runs.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 10) / 10;
const svg = (w, h, body, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${
    defs ? `<defs>${defs}</defs>` : ""
  }${body}</svg>\n`;
function write(rel, content) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

const BLUE = "#1E4C9A";
const BLUE_DEEP = "#163A78";
const PORCELAIN = "#FBF7EE";

/* ---------------------------------------------------------------- plates */

function arc(cx, cy, r, a0, a1) {
  const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  return `M${f(p0[0])} ${f(p0[1])}A${f(r)} ${f(r)} 0 ${large} 1 ${f(p1[0])} ${f(p1[1])}`;
}

function strands(rand, { light, dark, count = 70, maxR = 112, width = 5 }) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const r = 8 + Math.pow(rand(), 0.8) * maxR;
    const cx = 200 + (rand() - 0.5) * 26;
    const cy = 200 + (rand() - 0.5) * 26;
    const a0 = rand() * Math.PI * 2;
    const a1 = a0 + Math.PI * (0.6 + rand() * 1.3);
    const d = arc(cx, cy, r, a0, a1);
    out += `<path d="${d}" stroke="${dark}" stroke-width="${width + 2.2}" fill="none" stroke-linecap="round"/>`;
    out += `<path d="${d}" stroke="${light}" stroke-width="${width}" fill="none" stroke-linecap="round"/>`;
  }
  return out;
}

function ribbons(rand, { light, dark, count = 34 }) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const r = 14 + rand() * 98;
    const cx = 200 + (rand() - 0.5) * 30;
    const cy = 200 + (rand() - 0.5) * 30;
    const a0 = rand() * Math.PI * 2;
    const d = arc(cx, cy, r, a0, a0 + Math.PI * (0.5 + rand()));
    out += `<path d="${d}" stroke="${dark}" stroke-width="15" fill="none" stroke-linecap="round"/>`;
    out += `<path d="${d}" stroke="${light}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    out += `<path d="${d}" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  return out;
}

function tubes(rand, { light, dark, count = 44 }) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 100;
    const x = 200 + Math.cos(a) * r;
    const y = 200 + Math.sin(a) * r;
    const rot = rand() * 180;
    out += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">
<rect x="-22" y="-9" width="44" height="18" rx="7" fill="${light}" stroke="${dark}" stroke-width="2"/>
<path d="M-14 -8V8M-6 -9V9M2 -9V9M10 -8V8" stroke="${dark}" stroke-opacity=".45" stroke-width="1.6"/>
<ellipse cx="22" cy="0" rx="4" ry="8.5" fill="${dark}"/></g>`;
  }
  return out;
}

function twists(rand, { light, dark, count = 60 }) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 104;
    const x = 200 + Math.cos(a) * r;
    const y = 200 + Math.sin(a) * r;
    const rot = rand() * 180;
    const d = "M-16 0C-10 -9 -4 9 2 0S12 -8 16 0";
    out += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">
<path d="${d}" stroke="${dark}" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="${d}" stroke="${light}" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  }
  return out;
}

function scatter(rand, n, radius, draw) {
  let out = "";
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * radius;
    out += draw(200 + Math.cos(a) * r, 200 + Math.sin(a) * r, rand() * 360, rand);
  }
  return out;
}

const garnish = {
  basil: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M0 -18C12 -12 13 8 0 18C-13 8 -12 -12 0 -18Z" fill="#3E8A3A" stroke="#245F25" stroke-width="1.5"/><path d="M0 -15V16" stroke="#2A6A2A" stroke-width="1.4"/></g>`,
  parsley: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><circle r="5" fill="#3F8C35"/><circle cx="5" cy="-3" r="4" fill="#4B9B3E"/><circle cx="-4" cy="4" r="3.5" fill="#367A2D"/></g>`,
  cheese: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-7 -3L6 -5L8 4L-5 5Z" fill="#FFF3C9" stroke="#E5CF8E" stroke-width="1"/></g>`,
  pine: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><ellipse rx="6.5" ry="3.4" fill="#F1DDAE" stroke="#C9A86B" stroke-width="1"/></g>`,
  zest: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-9 0Q0 -5 9 0" stroke="#F5D232" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`,
  pepper: (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.8" fill="#2A211B"/>`,
  truffle: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><ellipse rx="17" ry="15" fill="#5B4130" stroke="#3A281C" stroke-width="1.4"/><path d="M-10 -4C-3 2 4 -6 11 2M-8 6C-1 9 5 4 9 8" stroke="#D8C2A4" stroke-width="1.3" fill="none" opacity=".8"/></g>`,
  calamari: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><ellipse rx="13" ry="10" fill="none" stroke="#F4EEE3" stroke-width="5"/><ellipse rx="13" ry="10" fill="none" stroke="#E2D6C3" stroke-width="1.2"/></g>`,
  chili: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><circle r="3.4" fill="#D7261E"/><circle r="1.2" fill="#F5C76B"/></g>`,
  guanciale: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><rect x="-9" y="-7" width="18" height="14" rx="3" fill="#C46A4A"/><rect x="-9" y="-2" width="18" height="4" fill="#F3D9C0"/><rect x="-9" y="-7" width="18" height="14" rx="3" fill="none" stroke="#8E3F27" stroke-width="1.4"/></g>`,
  yolk: () =>
    `<circle cx="200" cy="200" r="26" fill="#F7A90E" stroke="#D98605" stroke-width="2"/><ellipse cx="192" cy="191" rx="9" ry="6" fill="#FFE08A" opacity=".8"/>`,
  tomato: (x, y, rot) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><circle r="9" fill="#E3361E" stroke="#A82013" stroke-width="1.4"/><circle cx="-3" cy="-3" r="2.6" fill="#FF8A6B" opacity=".8"/></g>`,
};

function plate({ seed, sauce, pasta, garnishes }) {
  const rand = rng(seed);
  let rim = "";
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x = 200 + Math.cos(a) * 185;
    const y = 200 + Math.sin(a) * 185;
    rim += `<circle cx="${f(x)}" cy="${f(y)}" r="2.3" fill="${PORCELAIN}" opacity=".85"/>`;
  }
  const defs = `<radialGradient id="well" cx=".45" cy=".4" r=".65"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".75" stop-color="${PORCELAIN}"/><stop offset="1" stop-color="#E6DDCB"/></radialGradient>
<radialGradient id="sauce" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${sauce}" stop-opacity=".95"/><stop offset=".8" stop-color="${sauce}" stop-opacity=".8"/><stop offset="1" stop-color="${sauce}" stop-opacity="0"/></radialGradient>
<radialGradient id="gloss" cx=".35" cy=".3" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const body = `
<circle cx="200" cy="200" r="198" fill="${BLUE}"/>
<circle cx="200" cy="200" r="198" fill="none" stroke="${BLUE_DEEP}" stroke-width="3"/>
${rim}
<circle cx="200" cy="200" r="172" fill="${PORCELAIN}"/>
<circle cx="200" cy="200" r="166" fill="none" stroke="${BLUE}" stroke-width="2.2"/>
<circle cx="200" cy="200" r="150" fill="url(#well)"/>
<circle cx="200" cy="200" r="128" fill="url(#sauce)"/>
${pasta(rand)}
${garnishes(rand)}
<circle cx="200" cy="200" r="130" fill="url(#gloss)"/>`;
  return svg(400, 400, body, defs);
}

const plates = {
  pomodoro: plate({
    seed: 11,
    sauce: "#C8371C",
    pasta: (r) => strands(r, { light: "#E2622F", dark: "#A92D16" }),
    garnishes: (r) =>
      scatter(r, 5, 80, garnish.tomato) + scatter(r, 4, 70, garnish.basil) + scatter(r, 22, 90, garnish.cheese),
  }),
  basilico: plate({
    seed: 23,
    sauce: "#4E8A2E",
    pasta: (r) => twists(r, { light: "#8DB64A", dark: "#4F7A26" }),
    garnishes: (r) => scatter(r, 16, 95, garnish.pine) + scatter(r, 5, 70, garnish.basil) + scatter(r, 14, 90, garnish.cheese),
  }),
  limone: plate({
    seed: 37,
    sauce: "#F3DE91",
    pasta: (r) => strands(r, { light: "#F7E3A0", dark: "#D9B962", count: 85, width: 4 }),
    garnishes: (r) => scatter(r, 18, 90, garnish.zest) + scatter(r, 40, 100, garnish.pepper) + scatter(r, 3, 60, garnish.basil),
  }),
  tartufo: plate({
    seed: 41,
    sauce: "#D9B77A",
    pasta: (r) => ribbons(r, { light: "#EBCB8C", dark: "#B88F4E" }),
    garnishes: (r) => scatter(r, 11, 80, garnish.truffle) + scatter(r, 12, 90, garnish.cheese),
  }),
  nero: plate({
    seed: 53,
    sauce: "#16171B",
    pasta: (r) => strands(r, { light: "#2B2D33", dark: "#0C0C0F", count: 80 }),
    garnishes: (r) =>
      scatter(r, 7, 80, garnish.calamari) + scatter(r, 12, 90, garnish.chili) + scatter(r, 12, 90, garnish.parsley),
  }),
  carbonara: plate({
    seed: 67,
    sauce: "#EFB43C",
    pasta: (r) => tubes(r, { light: "#F4CB63", dark: "#C9922C" }),
    garnishes: (r) => scatter(r, 12, 90, garnish.guanciale) + scatter(r, 60, 105, garnish.pepper) + scatter(r, 12, 90, garnish.cheese),
  }),
};
for (const [name, content] of Object.entries(plates)) write(`plates/${name}.svg`, content);

/* ------------------------------------------------------------ decorative */

function ceramicPlate() {
  let petals = "";
  for (let i = 0; i < 12; i++) {
    const rot = i * 30;
    petals += `<g transform="rotate(${rot} 300 300)"><path d="M300 300C282 250 286 196 300 168C314 196 318 250 300 300Z" fill="${BLUE}" opacity=".92"/><path d="M300 288C294 250 295 214 300 192C305 214 306 250 300 288Z" fill="${PORCELAIN}" opacity=".7"/></g>`;
  }
  let leaves = "";
  for (let i = 0; i < 24; i++) {
    const rot = i * 15 + 7.5;
    leaves += `<g transform="rotate(${rot} 300 300)"><path d="M300 132C290 112 292 94 300 82C308 94 310 112 300 132Z" fill="${BLUE}"/><circle cx="300" cy="146" r="4" fill="${BLUE}"/></g>`;
  }
  let scallops = "";
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    scallops += `<circle cx="${f(300 + Math.cos(a) * 270)}" cy="${f(300 + Math.sin(a) * 270)}" r="13" fill="${BLUE}"/>`;
  }
  let dots = "";
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    dots += `<circle cx="${f(300 + Math.cos(a) * 242)}" cy="${f(300 + Math.sin(a) * 242)}" r="3" fill="${BLUE}"/>`;
  }
  const defs = `<radialGradient id="glaze" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".7" stop-color="${PORCELAIN}"/><stop offset="1" stop-color="#E2D8C4"/></radialGradient>`;
  return svg(
    600,
    600,
    `<circle cx="300" cy="300" r="292" fill="url(#glaze)" stroke="#D9CEB8" stroke-width="4"/>
${scallops}<circle cx="300" cy="300" r="262" fill="url(#glaze)"/>
<circle cx="300" cy="300" r="256" fill="none" stroke="${BLUE}" stroke-width="4"/>
${dots}<circle cx="300" cy="300" r="226" fill="none" stroke="${BLUE}" stroke-width="2.5"/>
${leaves}<circle cx="300" cy="300" r="160" fill="none" stroke="${BLUE}" stroke-width="2"/>
${petals}<circle cx="300" cy="300" r="26" fill="${BLUE}"/><circle cx="300" cy="300" r="12" fill="${PORCELAIN}"/>
<ellipse cx="220" cy="170" rx="120" ry="60" fill="#fff" opacity=".22" transform="rotate(-30 220 170)"/>`,
    defs,
  );
}
write("decor/ceramic-plate.svg", ceramicPlate());

function oliveBoard() {
  const rand = rng(99);
  let grain = "";
  for (let i = 0; i < 46; i++) {
    const cx = 380 + (rand() - 0.5) * 140;
    const cy = 380 + (rand() - 0.5) * 140;
    const rx = 30 + i * 8 + rand() * 10;
    const ry = rx * (0.7 + rand() * 0.25);
    let d = "";
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const wob = 1 + Math.sin(a * 3 + i) * 0.05 + Math.sin(a * 7 + i * 2) * 0.025;
      const x = cx + Math.cos(a) * rx * wob;
      const y = cy + Math.sin(a) * ry * wob;
      d += `${s ? "L" : "M"}${f(x)} ${f(y)}`;
    }
    const dark = i % 3 === 0;
    grain += `<path d="${d}Z" fill="none" stroke="${dark ? "#6B4426" : "#B98D57"}" stroke-opacity="${dark ? 0.5 : 0.35}" stroke-width="${f(1 + rand() * 3)}"/>`;
  }
  const defs = `<radialGradient id="wood" cx=".46" cy=".44" r=".6"><stop offset="0" stop-color="#D8AE72"/><stop offset=".6" stop-color="#C08A50"/><stop offset="1" stop-color="#93602F"/></radialGradient>
<clipPath id="disc"><circle cx="380" cy="380" r="372"/></clipPath>
<radialGradient id="sheen" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  return svg(
    760,
    760,
    `<circle cx="380" cy="380" r="376" fill="#7A4F28"/>
<circle cx="380" cy="380" r="370" fill="url(#wood)"/>
<g clip-path="url(#disc)">${grain}</g>
<circle cx="380" cy="380" r="370" fill="url(#sheen)"/>
<circle cx="380" cy="380" r="364" fill="none" stroke="#E3BF88" stroke-opacity=".5" stroke-width="3"/>`,
    defs,
  );
}
write("decor/olive-board.svg", oliveBoard());

/* ----------------------------------------------------------- ingredients */

const ing = {};
const g = (id, stops, opts = 'cx=".35" cy=".3" r=".75"') =>
  `<radialGradient id="${id}" ${opts}>${stops
    .map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`)
    .join("")}</radialGradient>`;

ing.tomato = svg(
  200,
  200,
  `<circle cx="100" cy="108" r="78" fill="url(#t)"/>
<path d="M100 40C92 30 80 28 70 34C82 38 88 44 92 50C80 50 70 56 64 66C78 62 90 62 98 60C96 70 98 82 104 88C106 78 110 68 114 62C124 66 134 72 140 80C138 66 128 56 116 52C124 46 132 40 142 38C130 32 116 34 108 42C108 36 106 30 102 26Z" fill="#3D7A2C" stroke="#285A1C" stroke-width="2"/>`,
  g("t", [[0, "#FF8A63"], [0.35, "#E8391D"], [1, "#9E1D10"]]),
);
ing["tomato-half"] = svg(
  200,
  200,
  `<circle cx="100" cy="100" r="86" fill="#C42716"/>
<circle cx="100" cy="100" r="78" fill="url(#f)"/>
${[0, 72, 144, 216, 288]
  .map(
    (r) =>
      `<g transform="rotate(${r} 100 100)"><ellipse cx="100" cy="58" rx="20" ry="26" fill="#F06D4C"/>${[0, 1, 2, 3]
        .map((k) => `<ellipse cx="${92 + (k % 2) * 14}" cy="${50 + Math.floor(k / 2) * 16}" rx="3.2" ry="4.6" fill="#F7D46A"/>`)
        .join("")}</g>`,
  )
  .join("")}
<circle cx="100" cy="100" r="14" fill="#F59478"/>`,
  g("f", [[0, "#FF9C7E"], [1, "#E2401F"]]),
);
ing.basil = svg(
  200,
  200,
  `<path d="M100 14C150 34 170 96 142 146C126 174 108 184 100 188C92 184 74 174 58 146C30 96 50 34 100 14Z" fill="url(#b)" stroke="#1F5A1E" stroke-width="3"/>
<path d="M100 26V182" stroke="#1F5A1E" stroke-width="3"/>
${[50, 80, 110, 140].map((y) => `<path d="M100 ${y}Q${125} ${y + 4} 140 ${y - 12}M100 ${y}Q75 ${y + 4} 60 ${y - 12}" stroke="#2C6E2A" stroke-width="2" fill="none"/>`).join("")}`,
  `<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7CC45A"/><stop offset=".6" stop-color="#3F9033"/><stop offset="1" stop-color="#25661F"/></linearGradient>`,
);
ing.parsley = svg(
  200,
  200,
  `<path d="M100 196V110M100 140L66 104M100 130L138 96" stroke="#3C7A2A" stroke-width="5" stroke-linecap="round"/>
${[
  [100, 70],
  [62, 92],
  [140, 86],
]
  .map(
    ([x, y]) =>
      `<g transform="translate(${x} ${y})"><path d="M0 -38L14 -26L30 -30L26 -12L38 0L24 10L28 28L10 24L0 38L-10 24L-28 28L-24 10L-38 0L-26 -12L-30 -30L-14 -26Z" fill="url(#p)" stroke="#265E1C" stroke-width="2.5" stroke-linejoin="round"/></g>`,
  )
  .join("")}`,
  g("p", [[0, "#86CB5E"], [1, "#2F7A25"]]),
);
ing.garlic = svg(
  200,
  200,
  `<path d="M100 18C104 34 110 42 120 50C160 66 176 110 160 146C146 176 120 186 100 186C80 186 54 176 40 146C24 110 40 66 80 50C90 42 96 34 100 18Z" fill="url(#gl)" stroke="#CDBFA8" stroke-width="3"/>
<path d="M100 50C84 80 80 140 98 184M100 50C116 80 120 140 102 184M80 54C56 84 52 140 74 178M120 54C144 84 148 140 126 178" stroke="#D9C8B4" stroke-width="2.5" fill="none"/>
<path d="M60 150C76 170 124 170 140 150" stroke="#C99AA6" stroke-opacity=".5" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  g("gl", [[0, "#FFFFFF"], [0.6, "#F4ECDD"], [1, "#D8C7AE"]]),
);
const cheeseWedge = (id, body, rind, spot) =>
  svg(
    220,
    200,
    `<path d="M14 150L190 40L206 120L40 186Z" fill="${rind}"/>
<path d="M14 150L190 40L196 66L28 168Z" fill="url(#${id})"/>
<path d="M14 150L190 40L206 120L40 186Z" fill="none" stroke="#00000022" stroke-width="2"/>
${[
  [70, 140],
  [110, 112],
  [150, 86],
  [128, 136],
  [86, 160],
]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" fill="${spot}"/>`)
  .join("")}`,
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFBEA"/><stop offset="1" stop-color="${body}"/></linearGradient>`,
  );
ing.parmigiano = svg(
  220,
  200,
  `<path d="M14 150L190 40L206 120L40 186Z" fill="url(#pc)" stroke="#C99B45" stroke-width="2"/>
<path d="M190 40L206 120L196 124L182 46Z" fill="#B8812E"/>
<path d="M14 150L40 186L48 182L22 148Z" fill="#B8812E"/>
${[
  [70, 140],
  [110, 112],
  [150, 86],
  [128, 136],
  [86, 160],
  [160, 110],
]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" fill="#E1BF6F"/>`)
  .join("")}`,
  `<linearGradient id="pc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1C2"/><stop offset="1" stop-color="#EFCB76"/></linearGradient>`,
);
ing.pecorino = cheeseWedge("pe", "#EFE4CC", "#2E2A26", "#D9CBAF");
ing.pinenuts = svg(
  200,
  200,
  [
    [70, 80, 20],
    [120, 70, -30],
    [100, 120, 70],
    [60, 130, -10],
    [146, 124, 40],
    [100, 40, 90],
  ]
    .map(
      ([x, y, r]) =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 -26C14 -20 16 14 0 26C-14 14 -14 -20 0 -26Z" fill="url(#pn)" stroke="#C79F5F" stroke-width="2"/></g>`,
    )
    .join(""),
  g("pn", [[0, "#FFF6DD"], [1, "#E4C285"]]),
);
ing.lemon = svg(
  220,
  180,
  `<path d="M20 92C28 88 32 80 40 72C70 40 150 40 180 72C188 80 192 88 200 92C192 96 188 104 180 112C150 144 70 144 40 112C32 104 28 96 20 92Z" fill="url(#l)" stroke="#C99A0A" stroke-width="2.5"/>
<path d="M150 46C164 22 196 18 208 24C198 44 172 52 150 46Z" fill="#4E8F34" stroke="#2F6820" stroke-width="2"/>
${Array.from({ length: 30 }, (_, i) => `<circle cx="${50 + ((i * 37) % 130)}" cy="${62 + ((i * 53) % 64)}" r="1.4" fill="#D8A90D" opacity=".6"/>`).join("")}`,
  g("l", [[0, "#FFF59A"], [0.5, "#F7D22A"], [1, "#D9A70A"]]),
);
ing["lemon-half"] = svg(
  200,
  200,
  `<circle cx="100" cy="100" r="88" fill="#F2C519"/>
<circle cx="100" cy="100" r="80" fill="#FFF7D6"/>
<circle cx="100" cy="100" r="74" fill="#FBE57C"/>
${Array.from({ length: 10 }, (_, i) => `<path d="M100 100L${f(100 + Math.cos((i / 10) * Math.PI * 2) * 74)} ${f(100 + Math.sin((i / 10) * Math.PI * 2) * 74)}" stroke="#FFF7D6" stroke-width="4"/>`).join("")}
<circle cx="100" cy="100" r="10" fill="#FFF7D6"/>
<ellipse cx="74" cy="66" rx="26" ry="14" fill="#fff" opacity=".35" transform="rotate(-30 74 66)"/>`,
);
ing.peppercorns = svg(
  200,
  200,
  [
    [70, 80],
    [110, 70],
    [140, 104],
    [96, 112],
    [60, 124],
    [120, 144],
    [84, 152],
    [150, 64],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="url(#pp)"/><circle cx="${x - 5}" cy="${y - 6}" r="4" fill="#fff" opacity=".25"/>`)
    .join(""),
  g("pp", [[0, "#5A4A3E"], [1, "#1B1511"]]),
);
function bumpy(cx, cy, r, n, amp, seed) {
  const rand = rng(seed);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + (rand() - 0.5) * amp;
    d += `${i ? "L" : "M"}${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr * 0.92)}`;
  }
  return d + "Z";
}
ing.truffle = svg(
  200,
  200,
  `<path d="${bumpy(100, 104, 80, 70, 10, 5)}" fill="url(#tr)" stroke="#1E140E" stroke-width="2"/>
${Array.from({ length: 60 }, (_, i) => {
  const r = rng(i + 7);
  const a = r() * Math.PI * 2;
  const d = Math.sqrt(r()) * 66;
  return `<circle cx="${f(100 + Math.cos(a) * d)}" cy="${f(104 + Math.sin(a) * d)}" r="${f(2 + r() * 3)}" fill="#1E140E" opacity=".45"/>`;
}).join("")}`,
  g("tr", [[0, "#6E5240"], [0.6, "#3E2B20"], [1, "#22170F"]]),
);
ing["truffle-slice"] = svg(
  200,
  200,
  `<path d="${bumpy(100, 100, 82, 60, 8, 9)}" fill="#3A281C"/>
<path d="${bumpy(100, 100, 74, 60, 5, 10)}" fill="#8C6A50"/>
<path d="M40 90C70 70 90 120 120 90S160 100 164 110M50 130C80 120 100 150 140 130M70 50C90 70 120 60 140 70" stroke="#EADBC5" stroke-width="3" fill="none" opacity=".85"/>`,
);
ing.mushroom = svg(
  200,
  200,
  `<path d="M78 100C74 140 70 170 82 186C94 194 110 194 120 186C132 170 126 140 122 100Z" fill="url(#ms)" stroke="#C7B08A" stroke-width="2"/>
<path d="M18 104C18 52 58 18 100 18C142 18 182 52 182 104C150 116 50 116 18 104Z" fill="url(#mc)" stroke="#4A2E1A" stroke-width="2.5"/>
<ellipse cx="70" cy="50" rx="26" ry="12" fill="#fff" opacity=".18" transform="rotate(-20 70 50)"/>`,
  g("mc", [[0, "#B07B4E"], [0.6, "#7A4B2A"], [1, "#4E2E19"]]) + g("ms", [[0, "#FFF8EA"], [1, "#E2D0AF"]]),
);
ing.chili = svg(
  220,
  160,
  `<path d="M40 52C80 40 150 50 190 120C196 132 186 136 178 128C140 90 90 82 48 90C30 92 22 58 40 52Z" fill="url(#ch)" stroke="#8E120B" stroke-width="2.5"/>
<path d="M44 52C34 40 22 38 12 44C18 30 36 26 50 38" fill="#3D7A2C" stroke="#285A1C" stroke-width="2.5"/>
<path d="M70 58C110 56 150 72 176 108" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  `<linearGradient id="ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0483A"/><stop offset="1" stop-color="#A9150D"/></linearGradient>`,
);
ing.egg = svg(
  200,
  200,
  `<path d="M24 92C24 150 60 186 100 186C140 186 176 150 176 92L160 104L144 86L126 104L108 84L92 104L74 86L58 104L40 86Z" fill="url(#es)" stroke="#D9C4A4" stroke-width="2.5"/>
<ellipse cx="100" cy="92" rx="66" ry="24" fill="#FFFDF6"/>
<circle cx="100" cy="90" r="34" fill="url(#ey)" stroke="#D98605" stroke-width="2"/>
<ellipse cx="88" cy="80" rx="11" ry="7" fill="#FFE7A0" opacity=".85"/>`,
  g("es", [[0, "#FFF8EE"], [1, "#E8D5B8"]]) + g("ey", [[0, "#FFC63A"], [1, "#E88A00"]]),
);
ing.guanciale = svg(
  220,
  180,
  `<g transform="rotate(-8 110 90)">
<rect x="24" y="40" width="172" height="100" rx="16" fill="#B8573A" stroke="#7E3320" stroke-width="3"/>
<rect x="24" y="66" width="172" height="20" fill="#F6E2CC"/>
<rect x="24" y="104" width="172" height="12" fill="#F6E2CC"/>
<rect x="24" y="40" width="172" height="14" rx="7" fill="#8A3E24"/>
<rect x="24" y="40" width="172" height="100" rx="16" fill="none" stroke="#7E3320" stroke-width="3"/>
<path d="M40 128C80 134 140 134 180 126" stroke="#fff" stroke-opacity=".2" stroke-width="5" fill="none"/></g>`,
);

ing["tomato-cluster"] = svg(
  260,
  220,
  `<path d="M60 40C90 20 150 18 200 44M120 26C122 50 118 70 110 84M170 34C176 60 180 80 186 96M84 34C76 56 70 74 64 90" stroke="#3D7A2C" stroke-width="6" fill="none" stroke-linecap="round"/>
${[
  [66, 128, 50],
  [134, 140, 58],
  [196, 132, 48],
  [104, 190, 26],
]
  .map(
    ([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#tc)"/><ellipse cx="${x - r * 0.35}" cy="${y - r * 0.4}" rx="${r * 0.28}" ry="${r * 0.18}" fill="#fff" opacity=".35"/><path d="M${x - 12} ${y - r + 6}L${x} ${y - r - 4}L${x + 12} ${y - r + 6}" stroke="#2F6A22" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  )
  .join("")}`,
  g("tc", [[0, "#FF8A63"], [0.4, "#E8391D"], [1, "#9E1D10"]]),
);
ing.walnut = svg(
  200,
  200,
  `<path d="${bumpy(100, 100, 78, 48, 8, 21)}" fill="url(#wn)" stroke="#6B4423" stroke-width="3"/>
<path d="M100 26C92 60 108 140 100 176M60 50C80 80 70 120 58 150M140 50C120 80 130 120 142 150M40 100C70 96 130 104 160 98" stroke="#7A5030" stroke-width="3" fill="none"/>`,
  g("wn", [[0, "#D7A86E"], [1, "#94683A"]]),
);

for (const [name, content] of Object.entries(ing)) write(`ingredients/${name}.svg`, content);

console.log(`Wrote ${Object.keys(plates).length} plates, ${Object.keys(ing).length} ingredients, 2 decor images.`);
