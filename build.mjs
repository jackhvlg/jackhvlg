// Generates the animated SVG panels in ./assets. Run: node build.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'assets');
mkdirSync(out, { recursive: true });

// ---- edit these -----------------------------------------------------------
const NAME = 'Jack Harris';
const PHRASES = [
  'design engineer',
  'design systems + internal tools',
  'tokens, not hex codes',
  'every state is designed',
  'accessibility is part of done',
];
const STACK = [
  ['TypeScript', 'React', 'Next.js', 'Tailwind CSS', 'Design tokens', 'Accessibility', 'Playwright', 'SVG', 'CSS'],
  ['Node.js', 'PostgreSQL', 'Azure', 'Docker', 'GitHub Actions', 'pnpm', 'Turborepo', 'Power BI', 'dbt'],
];
const CARDS = [
  { title: 'Design systems', lines: ['Tokens, components and the', 'rules that keep a hundred', 'screens feeling like one.'] },
  { title: 'Internal tools', lines: ['Enterprise apps people use all', 'day: fast, dense and honest', 'about every state.'] },
  { title: 'Design engineering', lines: ['From wireframe to shipped code,', 'with the design decisions made', 'in the browser.'] },
];
// ---------------------------------------------------------------------------

const W = 840;
const C = {
  bg0: '#0a0d14', bg1: '#121828', line: 'rgba(255,255,255,0.09)',
  text: '#e6edf3', mute: '#93a1b3',
  teal: '#5eead4', sky: '#38bdf8', violet: '#a78bfa', pink: '#f472b6', amber: '#fbbf24',
};
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v) => +v.toFixed(2);
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function panel(h, title, defs, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
<defs>
<clipPath id="clip"><rect width="${W}" height="${h}" rx="16"/></clipPath>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg1}"/><stop offset="1" stop-color="${C.bg0}"/></linearGradient>
${defs}
</defs>
<style>
.sans{font-family:${SANS}}
.mono{font-family:${MONO}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<g clip-path="url(#clip)">
<rect width="${W}" height="${h}" fill="url(#bg)"/>
${body}
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="15.5" fill="none" stroke="${C.line}"/>
</svg>
`;
}

// ---- hero -----------------------------------------------------------------
function hero() {
  const H = 320, HZ = 232, cx = W / 2;
  const r = rng(7);

  const stars = Array.from({ length: 46 }, () => {
    const x = n(r() * W), y = n(r() * (HZ - 12) + 6), rad = n(0.5 + r() * 1.1);
    return `<circle class="st" cx="${x}" cy="${y}" r="${rad}" style="animation-duration:${n(2 + r() * 4)}s;animation-delay:-${n(r() * 6)}s"/>`;
  }).join('');

  const vert = [];
  for (let x = -1680; x <= W + 1680; x += 105) vert.push(`<line x1="${cx}" y1="${HZ}" x2="${x}" y2="${H}"/>`);
  const rows = 7, fall = 4.2;
  const horiz = Array.from({ length: rows }, (_, i) =>
    `<line class="hl" x1="0" x2="${W}" y1="${HZ}" y2="${HZ}" style="animation-delay:-${n((i * fall) / rows)}s"/>`).join('');

  // typed line
  const FS = 18, CW = FS * 0.6, SLOT = 4, T = SLOT * PHRASES.length;
  const k = (v) => n(v / T).toFixed(4).replace(/0+$/, '').replace(/\.$/, '') || '0';
  const curT = ['0'], curV = [];
  const typed = PHRASES.map((p, i) => {
    const w = n(p.length * CW), x0 = n(cx - w / 2), a = i * SLOT + 0.2;
    const kt = [0, a, a + 1.2, a + 3, a + 3.6, T].map(k).join(';');
    if (i === 0) curV.push(x0);
    curT.push(k(a), k(a + 1.2), k(a + 3), k(a + 3.6));
    curV.push(x0, n(x0 + w), n(x0 + w), x0);
    return `<clipPath id="tc${i}"><rect x="${x0}" y="178" height="26" width="0"><animate attributeName="width" dur="${T}s" repeatCount="indefinite" values="0;0;${w};${w};0;0" keyTimes="${kt}"/></rect></clipPath>
<text class="mono" clip-path="url(#tc${i})" x="${x0}" y="196" font-size="${FS}" fill="${C.text}" textLength="${w}" lengthAdjust="spacing">${esc(p)}</text>`;
  }).join('\n');
  curT.push('1'); curV.push(curV[0]);
  const cursor = `<rect class="blink" y="181" width="9" height="19" rx="1.5" fill="${C.teal}" x="${curV[0]}"><animate attributeName="x" dur="${T}s" repeatCount="indefinite" values="${curV.map((v) => n(v + 3)).join(';')}" keyTimes="${curT.join(';')}"/></rect>`;

  const sw = [C.teal, C.sky, C.violet, C.pink, C.amber].map((c, i) =>
    `<circle class="sw" cx="${58 + i * 23}" cy="136" r="8" fill="${c}" style="animation-delay:${n(i * 0.25)}s"/>`).join('');
  const sk = [[702, 136, 70], [702, 146, 44], [680, 164, 100], [680, 176, 76]].map(([x, y, w], i) =>
    `<rect class="sk" x="${x}" y="${y}" width="${w}" height="5" rx="2.5" style="animation-delay:${n(i * 0.2)}s"/>`).join('');

  const defs = `
<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="55"/></filter>
<linearGradient id="ng" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="420" y2="0" spreadMethod="reflect">
<stop offset="0" stop-color="${C.teal}"/><stop offset=".5" stop-color="${C.violet}"/><stop offset="1" stop-color="${C.pink}"/>
<animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="840 0" dur="9s" repeatCount="indefinite"/>
</linearGradient>
<linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>
<mask id="gm"><rect x="0" y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#gf)"/></mask>
<linearGradient id="hz" x1="0" x2="1"><stop offset="0" stop-color="${C.teal}" stop-opacity="0"/><stop offset=".5" stop-color="${C.teal}"/><stop offset="1" stop-color="${C.teal}" stop-opacity="0"/></linearGradient>
<linearGradient id="sg" gradientUnits="userSpaceOnUse" x1="0" x2="80"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`;

  const css = `
.b1{animation:d1 15s ease-in-out infinite alternate}
.b2{animation:d2 19s ease-in-out infinite alternate}
.b3{animation:d3 17s ease-in-out infinite alternate}
@keyframes d1{to{transform:translate(110px,50px)}}
@keyframes d2{to{transform:translate(-130px,60px)}}
@keyframes d3{to{transform:translate(60px,-80px)}}
.st{fill:#fff;animation:tw 3s ease-in-out infinite alternate}
@keyframes tw{from{opacity:.08}to{opacity:.9}}
.shoot{opacity:0;animation:shoot 9s linear infinite 2s}
@keyframes shoot{0%{transform:translate(-90px,10px) rotate(17deg);opacity:0}1%{opacity:1}9%{opacity:1}11%,100%{transform:translate(640px,233px) rotate(17deg);opacity:0}}
.hl{animation:fall ${fall}s cubic-bezier(.55,0,1,.45) infinite}
@keyframes fall{to{transform:translateY(${H - HZ}px)}}
.w{fill:none;stroke:rgba(255,255,255,.32);stroke-width:1.25}
.fl{animation:float 7s ease-in-out infinite alternate}
.fl2{animation:float 9s ease-in-out infinite alternate-reverse}
@keyframes float{from{transform:translateY(-5px)}to{transform:translateY(5px)}}
.cur{animation:cur 6s ease-in-out infinite}
@keyframes cur{0%,100%{transform:translate(176px,152px)}30%,58%{transform:translate(126px,96px)}}
.bf{opacity:0;animation:click 6s linear infinite}
@keyframes click{0%,31%{opacity:0}35%{opacity:.6}62%,100%{opacity:0}}
.sw{animation:sw 2.5s ease-in-out infinite}
@keyframes sw{0%,100%{opacity:.3}50%{opacity:1}}
.kn{animation:kn 5s ease-in-out infinite}
@keyframes kn{0%,38%,100%{transform:translateX(0)}50%,88%{transform:translateX(18px)}}
.tf{animation:tf 5s ease-in-out infinite}
@keyframes tf{0%,38%,100%{opacity:0}50%,88%{opacity:.55}}
.sl{animation:sl 4s ease-in-out infinite alternate}
@keyframes sl{to{transform:translateX(56px)}}
.sk{fill:#fff;animation:skp 1.8s ease-in-out infinite alternate}
@keyframes skp{from{opacity:.08}to{opacity:.3}}
.name{font-weight:800;letter-spacing:-1.5px;fill:url(#ng);stroke:url(#ng);stroke-width:1.2;stroke-dasharray:600;animation:draw 2.6s ease .2s both,fillin 1.4s ease 1.9s both}
@keyframes draw{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}
@keyframes fillin{from{fill-opacity:0}to{fill-opacity:1}}
.kick{animation:rise 1s ease .1s both}
@keyframes rise{from{opacity:0;transform:translateY(8px)}}
.blink{animation:bl 1s steps(1) infinite}
@keyframes bl{50%{opacity:0}}`;

  const body = `
<g filter="url(#blur)" opacity=".36">
<circle class="b1" cx="180" cy="70" r="130" fill="${C.violet}"/>
<circle class="b2" cx="680" cy="60" r="120" fill="${C.teal}"/>
<circle class="b3" cx="430" cy="290" r="100" fill="${C.pink}"/>
</g>
${stars}
<line class="shoot" x1="0" y1="0" x2="80" y2="0" stroke="url(#sg)" stroke-width="1.5" stroke-linecap="round"/>
<g mask="url(#gm)" stroke="${C.violet}" stroke-width="1" opacity=".6">${vert.join('')}${horiz}</g>
<rect x="120" y="${HZ - 0.75}" width="600" height="1.5" fill="url(#hz)"/>

<g class="fl">
<rect class="w" x="48" y="78" width="104" height="32" rx="8"/>
<rect class="bf" x="48" y="78" width="104" height="32" rx="8" fill="${C.teal}"/>
<rect x="76" y="91" width="48" height="6" rx="3" fill="rgba(255,255,255,.4)"/>
<path class="cur" d="M0 0V14L4 10.5 7 16.5 9.2 15.4 6.3 9.6 11 9.2Z" fill="#fff" stroke="${C.bg0}" stroke-width=".8"/>
</g>
<g class="fl2">
${sw}
<text class="mono" x="48" y="170" font-size="10.5" fill="rgba(255,255,255,.4)">--color-accent</text>
<text class="mono" x="48" y="186" font-size="10.5" fill="rgba(255,255,255,.26)">--space-4: 16px</text>
</g>
<g class="fl2">
<rect class="tf" x="668" y="80" width="40" height="22" rx="11" fill="${C.teal}"/>
<rect class="w" x="668" y="80" width="40" height="22" rx="11"/>
<circle class="kn" cx="679" cy="91" r="7" fill="#fff"/>
<line class="w" x1="726" y1="91" x2="792" y2="91" stroke-linecap="round"/>
<circle class="sl" cx="731" cy="91" r="6" fill="${C.violet}"/>
</g>
<g class="fl">
<rect class="w" x="668" y="124" width="124" height="74" rx="10"/>
<circle class="sk" cx="686" cy="142" r="8"/>
${sk}
</g>

<text class="mono kick" x="${cx}" y="84" text-anchor="middle" font-size="12" letter-spacing="5" fill="${C.teal}">HI, I'M</text>
<text class="sans name" x="${cx}" y="152" text-anchor="middle" font-size="68">${esc(NAME)}</text>
${typed}
${cursor}`;

  return panel(H, `${NAME}. ${PHRASES.join('. ')}.`, defs, css, body);
}

// ---- focus cards ----------------------------------------------------------
function focus() {
  const H = 236, cw = 266, ch = 214, gap = 20, y = 11;
  const accents = [C.teal, C.violet, C.pink];
  const icons = [
    (c) => [[0, 0], [24, 0], [24, 24], [0, 24]].map(([x, yy], i) =>
      `<rect x="${x}" y="${yy}" width="20" height="20" rx="5" fill="none" stroke="${c}" stroke-width="1.5"/><rect class="cell" x="${x}" y="${yy}" width="20" height="20" rx="5" fill="${c}" style="animation-delay:${n(i * 0.8)}s"/>`).join(''),
    (c) => `<rect x=".75" y=".75" width="45" height="43" rx="7" fill="none" stroke="${c}" stroke-width="1.5"/><line x1="1" y1="12" x2="46" y2="12" stroke="${c}" stroke-width="1.5"/><circle cx="7" cy="6.5" r="1.5" fill="${c}"/><circle cx="12.5" cy="6.5" r="1.5" fill="${c}"/>`
      + [[19, 30], [27, 22], [35, 34]].map(([yy, w], i) => `<rect class="row" x="7" y="${yy}" width="${w}" height="4" rx="2" fill="${c}" style="animation-delay:${n(i * 0.25)}s"/>`).join(''),
    (c) => `<line x1="4" y1="40" x2="4" y2="10" stroke="${c}" stroke-opacity=".45"/><line x1="42" y1="6" x2="42" y2="36" stroke="${c}" stroke-opacity=".45"/><path class="bez" pathLength="100" d="M4 40C4 10 42 36 42 6" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="10" r="2.5" fill="${C.bg0}" stroke="${c}"/><circle cx="42" cy="36" r="2.5" fill="${C.bg0}" stroke="${c}"/><rect x="1" y="37" width="6" height="6" fill="${c}"/><rect x="39" y="3" width="6" height="6" fill="${c}"/>`,
  ];
  const css = `
.card{animation:in .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes in{from{opacity:0;transform:translateY(14px)}}
.orb{fill:none;stroke-width:1.5;stroke-linecap:round;stroke-dasharray:150 850;animation:orb 6s linear infinite}
@keyframes orb{to{stroke-dashoffset:-1000}}
.cell{opacity:.12;animation:cell 3.2s ease-in-out infinite}
@keyframes cell{0%,30%,100%{opacity:.12}12%{opacity:.95}}
.row{transform-box:fill-box;transform-origin:left center;animation:row 3s cubic-bezier(.3,.7,.2,1) infinite}
@keyframes row{0%{transform:scaleX(0);opacity:.9}35%,80%{transform:scaleX(1);opacity:.9}100%{transform:scaleX(1);opacity:0}}
.bez{stroke-dasharray:100;animation:bez 3.6s ease-in-out infinite}
@keyframes bez{0%{stroke-dashoffset:100}45%,80%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}`;
  const body = CARDS.map((card, i) => {
    const x = 1 + i * (cw + gap), c = accents[i];
    return `<g class="card" style="animation-delay:${n(i * 0.15)}s">
<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" fill="url(#bg)" stroke="${C.line}"/>
<rect class="orb" pathLength="1000" x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" stroke="${c}" style="animation-delay:-${i * 2}s"/>
<g transform="translate(${x + 22} ${y + 22})">${icons[i](c)}</g>
<text class="sans" x="${x + 22}" y="${y + 104}" font-size="18" font-weight="700" fill="${C.text}">${esc(card.title)}</text>
${card.lines.map((l, j) => `<text class="sans" x="${x + 22}" y="${y + 130 + j * 21}" font-size="13.5" fill="${C.mute}">${esc(l)}</text>`).join('\n')}
</g>`;
  }).join('\n');
  const title = CARDS.map((c) => `${c.title}: ${c.lines.join(' ')}`).join(' ');
  // cards sit on the page, not on a panel
  return panel(H, title, '', css, body)
    .replace(`<rect width="${W}" height="${H}" fill="url(#bg)"/>`, '')
    .replace(' clip-path="url(#clip)"', '')
    .replace(/<rect x="\.5" y="\.5"[^>]*\/>\n/, '');
}

// ---- stack marquee --------------------------------------------------------
function stack() {
  const H = 112, CW = 7.8, ph = 32, gap = 10;
  const dots = [C.teal, C.violet, C.pink, C.sky, C.amber];
  const rowsOut = [], css = [];
  STACK.forEach((items, ri) => {
    let x = 0;
    const one = items.map((label, i) => {
      const tw = n(label.length * CW), pw = n(tw + 40);
      const g = `<g transform="translate(${n(x)} 0)"><rect width="${pw}" height="${ph}" rx="16" fill="rgba(255,255,255,.045)" stroke="rgba(255,255,255,.12)"/><circle cx="15" cy="16" r="3.5" fill="${dots[(i + ri * 2) % dots.length]}"/><text class="mono" x="27" y="20.5" font-size="13" fill="${C.text}" textLength="${tw}" lengthAdjust="spacing">${esc(label)}</text></g>`;
      x += pw + gap;
      return g;
    }).join('');
    const rw = n(x);
    const copies = [0, 1, 2].map((k) => `<g transform="translate(${n(k * rw)} 0)">${one}</g>`).join('');
    css.push(`.r${ri}{animation:m${ri} ${ri ? 46 : 38}s linear infinite${ri ? ' reverse' : ''}}@keyframes m${ri}{to{transform:translateX(-${rw}px)}}`);
    rowsOut.push(`<g transform="translate(0 ${18 + ri * 44})"><g class="r${ri}">${copies}</g></g>`);
  });
  const defs = `<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#000"/><stop offset=".12" stop-color="#fff"/><stop offset=".88" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="fm"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>`;
  return panel(H, `Works with: ${STACK.flat().join(', ')}.`, defs, css.join('\n'), `<g mask="url(#fm)">${rowsOut.join('')}</g>`);
}

// ---- footer waves ---------------------------------------------------------
function footer() {
  const H = 96;
  const wave = (amp, wl, base, phase) => {
    let d = `M0 ${H}`;
    for (let x = 0; x <= W * 2; x += 10) d += `L${x} ${n(base + amp * Math.sin((2 * Math.PI * x) / wl + phase))}`;
    return `${d}L${W * 2} ${H}Z`;
  };
  const css = `
.wv{animation:wv linear infinite}
@keyframes wv{to{transform:translateX(-${W}px)}}`;
  const body = `
<text class="mono" x="${W / 2}" y="34" text-anchor="middle" font-size="12" fill="${C.mute}">hand-written SVG · no trackers · no widgets</text>
<path class="wv" style="animation-duration:16s" d="${wave(9, 420, 66, 0)}" fill="${C.violet}" opacity=".3"/>
<path class="wv" style="animation-duration:11s" d="${wave(7, 280, 73, 1.3)}" fill="${C.pink}" opacity=".28"/>
<path class="wv" style="animation-duration:7s" d="${wave(5, 210, 81, 2.1)}" fill="${C.teal}" opacity=".4"/>`;
  return panel(H, 'Animated waves. Hand-written SVG, no trackers, no widgets.', '', css, body);
}

for (const [name, fn] of Object.entries({ hero, focus, stack, footer })) {
  writeFileSync(join(out, `${name}.svg`), fn());
  console.log(`assets/${name}.svg`);
}
