// Generates the animated SVG panels in ./assets from the public contribution calendar.
// Run: node build.mjs  (uses GITHUB_TOKEN, or `gh auth token` locally)
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'assets');
mkdirSync(out, { recursive: true });

const NAME = 'Jack Harris';
const LOGIN = process.env.GITHUB_REPOSITORY_OWNER || 'jackhvlg';

const W = 840;
const C = {
  bg0: '#0a0d14', bg1: '#121828', line: 'rgba(255,255,255,0.09)',
  text: '#e6edf3', mute: '#93a1b3',
  teal: '#5eead4', sky: '#38bdf8', violet: '#a78bfa', pink: '#f472b6', amber: '#fbbf24',
};
const HEAT = ['rgba(255,255,255,0.06)', '#12433f', '#167268', '#22a999', '#5eead4'];
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v) => +v.toFixed(2);
const fmt = (v) => v.toLocaleString('en-US');
const date = (s, opts = { month: 'short', day: 'numeric' }) =>
  new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- data -----------------------------------------------------------------
async function getData() {
  const token = process.env.GITHUB_TOKEN || execSync('gh auth token').toString().trim();
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
    body: JSON.stringify({
      query: `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount}}}}}}`,
      variables: { login: LOGIN },
    }),
  });
  const json = await res.json();
  if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
  const cal = json.data.user.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, wd: d.weekday, c: d.contributionCount })));
  const days = weeks.flat();

  let i = days.length - 1;
  if (days[i].c === 0) i--;
  let current = 0;
  while (i >= 0 && days[i].c > 0) { current++; i--; }
  let longest = { len: 0, from: null, to: null }, run = 0;
  days.forEach((d, j) => {
    run = d.c > 0 ? run + 1 : 0;
    if (run > longest.len) longest = { len: run, from: days[j - run + 1].date, to: d.date };
  });
  const best = days.reduce((a, b) => (b.c > a.c ? b : a));
  const nz = days.filter((d) => d.c > 0).map((d) => d.c).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] ?? 0;
  const th = [q(0.25), q(0.5), q(0.75)];
  const level = (c) => (c === 0 ? 0 : 1 + th.filter((t) => c > t).length);
  const weekly = weeks.filter((w) => w.length === 7).map((w) => ({ start: w[0].date, c: w.reduce((s, d) => s + d.c, 0) }));
  const wdNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const byWd = wdNames.map((name, wd) => {
    const ds = days.filter((d) => d.wd === wd);
    return { name, avg: ds.reduce((s, d) => s + d.c, 0) / Math.max(1, ds.length) };
  });
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((k) => byWd[k]);
  return {
    total: cal.totalContributions, weeks, days, current, longest, best, level, weekly, weekdays,
    active: nz.length, busiest: weekdays.reduce((a, b) => (b.avg > a.avg ? b : a)),
  };
}

// ---- shared ---------------------------------------------------------------
function panel(h, title, defs, css, body, bare = false) {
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
.h{font-family:${SANS};font-size:13px;font-weight:600;fill:${C.text}}
.ax{font-family:${SANS};font-size:10.5px;fill:${C.mute}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${bare ? `<g>${body}</g>` : `<g clip-path="url(#clip)">
<rect width="${W}" height="${h}" fill="url(#bg)"/>
${body}
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="15.5" fill="none" stroke="${C.line}"/>`}
</svg>
`;
}

let uid = 0;
const ODO_CSS = `
.roll{transform:translateY(var(--to));animation:roll 2.4s cubic-bezier(.16,.8,.2,1) both}
@keyframes roll{from{transform:translateY(0)}}`;
function odometer(x, y, str, fs, delay = 0) {
  const dw = fs * 0.62, lh = fs * 1.2;
  let s = '', cx = x, k = 0;
  for (const ch of str) {
    if (/\d/.test(ch)) {
      const id = `o${uid++}`;
      const col = Array.from({ length: 20 }, (_, j) => `<text x="${n(cx + dw / 2)}" y="${n(y + j * lh)}">${j % 10}</text>`).join('');
      s += `<clipPath id="${id}"><rect x="${n(cx)}" y="${n(y - fs * 0.92)}" width="${n(dw)}" height="${n(lh)}"/></clipPath><g clip-path="url(#${id})"><g class="roll" style="--to:-${n((10 + +ch) * lh)}px;animation-delay:${n(delay + k * 0.12)}s">${col}</g></g>`;
      cx += dw; k++;
    } else {
      s += `<text x="${n(cx + dw * 0.25)}" y="${y}">${esc(ch)}</text>`;
      cx += dw * 0.5;
    }
  }
  return `<g class="mono" font-size="${fs}" font-weight="700" fill="${C.text}" text-anchor="middle">${s}</g>`;
}

// ---- hero -----------------------------------------------------------------
function hero(d) {
  const H = 320, HZ = 232, cx = W / 2;
  const r = rng(7);
  const phrases = [
    `${fmt(d.total)} contributions in the last year`,
    `current streak: ${d.current} ${d.current === 1 ? 'day' : 'days'}`,
    `longest streak: ${d.longest.len} days`,
    `active ${d.active} of the last ${d.days.length} days`,
    `busiest on ${d.busiest.name}s`,
  ];

  const stars = Array.from({ length: 46 }, () => {
    const x = n(r() * W), y = n(r() * (HZ - 12) + 6), rad = n(0.5 + r() * 1.1);
    return `<circle class="st" cx="${x}" cy="${y}" r="${rad}" style="animation-duration:${n(2 + r() * 4)}s;animation-delay:-${n(r() * 6)}s"/>`;
  }).join('');

  const vert = [];
  for (let x = -1680; x <= W + 1680; x += 105) vert.push(`<line x1="${cx}" y1="${HZ}" x2="${x}" y2="${H}"/>`);
  const rows = 7, fall = 4.2;
  const horiz = Array.from({ length: rows }, (_, i) =>
    `<line class="hl" x1="0" x2="${W}" y1="${HZ}" y2="${HZ}" style="animation-delay:-${n((i * fall) / rows)}s"/>`).join('');

  const FS = 18, CW = FS * 0.6, SLOT = 4, T = SLOT * phrases.length;
  const k = (v) => String(+(v / T).toFixed(4));
  const curT = ['0'], curV = [];
  const typed = phrases.map((p, i) => {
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
.name{font-weight:800;letter-spacing:-1.5px;fill:url(#ng);stroke:url(#ng);stroke-width:1.2;stroke-dasharray:600;animation:draw 2.6s ease .2s both,fillin 1.4s ease 1.9s both}
@keyframes draw{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}
@keyframes fillin{from{fill-opacity:0}to{fill-opacity:1}}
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
<text class="sans name" x="${cx}" y="146" text-anchor="middle" font-size="72">${esc(NAME)}</text>
${typed}
${cursor}`;

  return panel(H, `${NAME}. ${phrases.join('. ')}.`, defs, css, body);
}

// ---- stat tiles -----------------------------------------------------------
function stats(d) {
  const H = 132, cw = 195, ch = 120, gap = 20, y = 6;
  const accents = [C.teal, C.violet, C.pink, C.amber];
  const tiles = [
    { label: 'Contributions', value: fmt(d.total), sub: 'in the last year' },
    { label: 'Current streak', value: fmt(d.current), sub: d.current === 1 ? 'day' : 'days in a row' },
    { label: 'Longest streak', value: fmt(d.longest.len), sub: d.longest.len ? `days, ${date(d.longest.from)} to ${date(d.longest.to)}` : 'days' },
    { label: 'Best day', value: fmt(d.best.c), sub: `on ${date(d.best.date, { month: 'short', day: 'numeric', year: 'numeric' })}` },
  ];
  const css = `${ODO_CSS}
.card{animation:in .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes in{from{opacity:0;transform:translateY(12px)}}
.orb{fill:none;stroke-width:1.5;stroke-linecap:round;stroke-dasharray:140 860;animation:orb 6s linear infinite}
@keyframes orb{to{stroke-dashoffset:-1000}}`;
  const body = tiles.map((t, i) => {
    const x = 0.5 + i * (cw + gap);
    return `<g class="card" style="animation-delay:${n(i * 0.12)}s">
<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" fill="url(#bg)" stroke="${C.line}"/>
<rect class="orb" pathLength="1000" x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" stroke="${accents[i]}" style="animation-delay:-${n(i * 1.5)}s"/>
<circle cx="${x + 24}" cy="${y + 27}" r="4" fill="${accents[i]}"/>
<text class="sans" x="${x + 36}" y="${y + 31.5}" font-size="13" font-weight="600" fill="${C.text}">${esc(t.label)}</text>
${odometer(x + 18, y + 76, t.value, 34, 0.3 + i * 0.15)}
<text class="sans" x="${x + 20}" y="${y + 101}" font-size="12" fill="${C.mute}">${esc(t.sub)}</text>
</g>`;
  }).join('\n');
  return panel(H, tiles.map((t) => `${t.label}: ${t.value} ${t.sub}`).join('. ') + '.', '', css, body, true);
}

// ---- heatmap --------------------------------------------------------------
function heatmap(d) {
  const H = 184, x0 = 54, y0 = 60, pitch = 14.5, cell = 11.5;
  let cells = '', months = '', lastLabelCol = -9, prevMonth = null;
  d.weeks.forEach((w, col) => {
    const m = w[0].date.slice(0, 7);
    const first = w.find((dd) => dd.date.endsWith('-01')) || (col === 0 ? w[0] : null);
    if (first && first.date.slice(0, 7) !== prevMonth && col - lastLabelCol >= 3 && col < d.weeks.length - 1) {
      months += `<text class="ax" x="${n(x0 + col * pitch)}" y="${y0 - 9}">${date(first.date, { month: 'short' })}</text>`;
      lastLabelCol = col; prevMonth = first.date.slice(0, 7);
    } else if (first) prevMonth = m;
    for (const dd of w) {
      const lv = d.level(dd.c);
      cells += `<rect class="c${lv === 4 ? ' hot' : ''}" x="${n(x0 + col * pitch)}" y="${n(y0 + dd.wd * pitch)}" width="${cell}" height="${cell}" rx="2.5" fill="${HEAT[lv]}" style="animation-delay:${n(0.2 + col * 0.022 + dd.wd * 0.035)}s${lv === 4 ? `,${n(2.5 + ((col * 7 + dd.wd) % 13) * 0.35)}s` : ''}"/>`;
    }
  });
  const dayLabels = [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']].map(([wd, l]) =>
    `<text class="ax" x="${x0 - 8}" y="${n(y0 + wd * pitch + 9.5)}" text-anchor="end">${l}</text>`).join('');
  const lx = W - 24 - 30 - 5 * 15;
  const legend = `<text class="ax" x="${lx - 6}" y="32.5" text-anchor="end">Less</text>${HEAT.map((c, i) => `<rect x="${lx + i * 15}" y="23" width="11.5" height="11.5" rx="2.5" fill="${c}"/>`).join('')}<text class="ax" x="${lx + 5 * 15 + 3}" y="32.5">More</text>`;
  const css = `
.c{transform-box:fill-box;transform-origin:center;animation:pop .55s cubic-bezier(.2,.9,.3,1.3) both}
.hot{animation:pop .55s cubic-bezier(.2,.9,.3,1.3) both,glow 4.5s ease-in-out infinite}
@keyframes pop{from{opacity:0;transform:scale(.2)}}
@keyframes glow{0%,70%,100%{fill:${HEAT[4]}}85%{fill:#d5fff7}}
.scan{animation:scan 7s cubic-bezier(.4,0,.6,1) infinite 2s}
@keyframes scan{from{transform:translateX(-140px)}45%,to{transform:translateX(${W + 40}px)}}`;
  const defs = `<linearGradient id="sc" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  const body = `
<text class="h" x="24" y="33">Contribution activity</text>
${legend}
${months}
${dayLabels}
${cells}
<rect class="scan" x="0" y="${y0 - 4}" width="100" height="${7 * pitch + 4}" fill="url(#sc)" transform="translate(-140 0)"/>`;
  return panel(H, `Contribution calendar: ${fmt(d.total)} contributions across ${d.active} active days in the last year.`, defs, css, body);
}

// ---- weekly line + weekday bars -------------------------------------------
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}
function activity(d) {
  const H = 236, px0 = 58, px1 = 556, py0 = 62, py1 = 190;
  const wk = d.weekly, max = niceMax(Math.max(...wk.map((w) => w.c)));
  const X = (i) => n(px0 + (i * (px1 - px0)) / Math.max(1, wk.length - 1));
  const Y = (v) => n(py1 - (v / max) * (py1 - py0));
  const pts = wk.map((w, i) => `${X(i)} ${Y(w.c)}`);
  const line = `M${pts.join('L')}`;
  const grid = [0, max / 2, max].map((v) =>
    `<line x1="${px0}" x2="${px1}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,${v ? 0.07 : 0.16})"/><text class="ax" x="${px0 - 8}" y="${Y(v) + 3.5}" text-anchor="end">${fmt(v)}</text>`).join('');
  let xl = '', prev = null, lastX = -99;
  wk.forEach((w, i) => {
    const m = w.start.slice(0, 7);
    if (m !== prev && i > 0 && X(i) - lastX > 70 && X(i) < px1 - 20) { xl += `<text class="ax" x="${X(i)}" y="${py1 + 17}" text-anchor="middle">${date(w.start, { month: 'short' })}</text>`; lastX = X(i); }
    prev = m;
  });
  const last = wk.length - 1, peak = wk.reduce((a, b, i) => (b.c > wk[a].c ? i : a), 0);
  const peakLabel = `<text class="ax" x="${Math.min(Math.max(X(peak), px0 + 20), px1 - 20)}" y="${Y(wk[peak].c) - 9}" text-anchor="middle" fill="${C.text}" style="fill:${C.text}">${fmt(wk[peak].c)}</text>`;

  // weekday bars
  const bx0 = 620, bw = 18, bp = 29, bmax = Math.max(...d.weekdays.map((w) => w.avg)) || 1;
  const bars = d.weekdays.map((w, i) => {
    const h = Math.max(2, (w.avg / bmax) * (py1 - py0 - 14)), x = bx0 + i * bp, top = n(py1 - h), rr = Math.min(4, h / 2);
    const isMax = w === d.busiest;
    return `<path class="bar" style="animation-delay:${n(0.5 + i * 0.09)}s" d="M${x} ${py1}V${n(top + rr)}Q${x} ${top} ${x + rr} ${top}H${x + bw - rr}Q${x + bw} ${top} ${x + bw} ${n(top + rr)}V${py1}Z" fill="${C.violet}" opacity="${isMax ? 1 : 0.55}"/>`
      + `<text class="ax" x="${x + bw / 2}" y="${py1 + 17}" text-anchor="middle">${w.name.slice(0, 2)}</text>`
      + (isMax ? `<text class="ax" x="${x + bw / 2}" y="${top - 6}" text-anchor="middle" style="fill:${C.text}">${w.avg.toFixed(1)}</text>` : '');
  }).join('');

  const defs = `
<linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.teal}" stop-opacity=".32"/><stop offset="1" stop-color="${C.teal}" stop-opacity="0"/></linearGradient>
<filter id="gl" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3"/></filter>`;
  const css = `
.ln{fill:none;stroke:${C.teal};stroke-width:2;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:1;animation:dr 2.6s cubic-bezier(.4,0,.2,1) .3s both}
@keyframes dr{from{stroke-dashoffset:1}}
.area{animation:fa 1.4s ease 1.8s both}
@keyframes fa{from{opacity:0}}
.lbl{animation:fa .8s ease 2.6s both}
.bar{transform-box:fill-box;transform-origin:center bottom;animation:grow .9s cubic-bezier(.2,.8,.2,1) both}
@keyframes grow{from{transform:scaleY(0)}}
.end{animation:pulse 2s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:.15}50%{opacity:.5}}`;
  const body = `
<text class="h" x="24" y="33">Weekly contributions</text>
<text class="ax" x="24" y="49">Last ${wk.length} full weeks</text>
${grid}
${xl}
<path class="area" d="${line}L${X(last)} ${py1}L${px0} ${py1}Z" fill="url(#ar)"/>
<path id="ln" class="ln" pathLength="1" d="${line}"/>
<g class="lbl">${peakLabel}
<circle class="end" cx="${X(last)}" cy="${Y(wk[last].c)}" r="9" fill="${C.teal}"/>
<circle cx="${X(last)}" cy="${Y(wk[last].c)}" r="4" fill="${C.teal}" stroke="${C.bg0}" stroke-width="2"/></g>
<g><circle r="5" fill="#fff" filter="url(#gl)" opacity=".9"/><circle r="2" fill="#fff"/><animateMotion dur="9s" begin="3s" repeatCount="indefinite" path="${line}"/></g>
<line x1="588" x2="588" y1="24" y2="${H - 24}" stroke="${C.line}"/>
<text class="h" x="${bx0}" y="33">Average by weekday</text>
<text class="ax" x="${bx0}" y="49">Contributions per day</text>
<line x1="${bx0 - 6}" x2="${bx0 + 6 * bp + bw + 6}" y1="${py1}" y2="${py1}" stroke="rgba(255,255,255,.16)"/>
${bars}`;
  const title = `Weekly contributions over the last ${wk.length} weeks, peaking at ${fmt(wk[peak].c)}. Average by weekday: ${d.weekdays.map((w) => `${w.name} ${w.avg.toFixed(1)}`).join(', ')}.`;
  return panel(H, title, defs, css, body);
}

// ---- footer waves ---------------------------------------------------------
function footer() {
  const H = 96;
  const wave = (amp, wl, base, phase) => {
    let p = `M0 ${H}`;
    for (let x = 0; x <= W * 2; x += 10) p += `L${x} ${n(base + amp * Math.sin((2 * Math.PI * x) / wl + phase))}`;
    return `${p}L${W * 2} ${H}Z`;
  };
  const css = `
.wv{animation:wv linear infinite}
@keyframes wv{to{transform:translateX(-${W}px)}}`;
  const body = `
<text class="mono" x="${W / 2}" y="34" text-anchor="middle" font-size="12" fill="${C.mute}">refreshed daily · hand-written SVG · no trackers</text>
<path class="wv" style="animation-duration:16s" d="${wave(9, 420, 66, 0)}" fill="${C.violet}" opacity=".3"/>
<path class="wv" style="animation-duration:11s" d="${wave(7, 280, 73, 1.3)}" fill="${C.pink}" opacity=".28"/>
<path class="wv" style="animation-duration:7s" d="${wave(5, 210, 81, 2.1)}" fill="${C.teal}" opacity=".4"/>`;
  return panel(H, 'Refreshed daily. Hand-written SVG, no trackers.', '', css, body);
}

const data = await getData();
for (const [name, fn] of Object.entries({ hero, stats, heatmap, activity, footer })) {
  writeFileSync(join(out, `${name}.svg`), fn(data));
  console.log(`assets/${name}.svg`);
}
console.log(`total ${data.total}, current ${data.current}, longest ${data.longest.len}, best ${data.best.c}`);
