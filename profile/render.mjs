import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';
import { languageShares, portrait, random, sample, streaks } from './data.mjs';
import { pixelName } from './pixels.mjs';

const here = new URL('.', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', here), 'utf8'));
const music = config.music;
if (typeof music.file !== 'string' || !/^[^/\\]+\.mp3$/i.test(music.file)) throw new Error('Set a local MP3 filename in profile/config.json.');
const musicLink = `./${encodeURIComponent(music.file)}`;
await readFile(new URL(`../${musicLink}`, here));
const name = config.name.normalize('NFC');
if (!name.trim() || [...name.replaceAll(' ', '')].length > 9) throw new Error('Set a header name of 1–9 letters.');
if (!/^[a-z\d][a-z\d-]{0,38}$/i.test(config.username)) throw new Error('Set a valid GitHub username.');
if (!Array.isArray(config.stack) || config.stack.length > 16 || config.projects.length !== 6) {
  throw new Error('Configure up to 16 tools and six projects.');
}
const data = await readFile(new URL('data/github.json', here), 'utf8').then(JSON.parse).catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
const real = data?.username?.toLowerCase() === config.username.toLowerCase();
const github = real ? data : sample;
const pitch = Math.min(17, Math.floor(790 / ([...name].length * 6 + 2)));
const faceSize = Math.round(336 / pitch);
const photo = await portrait(config.photo, faceSize);
const letters = pixelName(name);
const palette = {
  light: { card: '#F2F7FC', border: '#CDDDEE', text: '#0C2441', muted: '#4C6682', ink: '#0649AB', square: ['#E2ECF7', '#A6CBFA', '#5B9DF2', '#1264DB', '#073D99'], photo: ['#072D78', '#0649AB', '#105CCB', '#1264DB', '#3488F0', '#5B9DF2', '#A6CBFA'] },
  dark: { card: '#0B192B', border: '#213852', text: '#EDF6FF', muted: '#94B0CD', ink: '#80C5FF', square: ['#142841', '#173C79', '#245DBB', '#327FFD', '#80C5FF'], photo: ['#12346D', '#19489B', '#245DBB', '#286EEF', '#439CFF', '#80C5FF', '#BBE1FF'] }
};
const redPalette = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', ink: '#9A0B10', square: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'], photo: ['#67090D', '#9A0B10', '#BB1217', '#E1141A', '#EB544C', '#F08A80', '#F7C6BF'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', ink: '#FF5A5E', square: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'], photo: ['#4B0B0F', '#6E1014', '#9A1218', '#C01720', '#E4262D', '#FF5A5E', '#FF9996'] }
};
const greenPalette = {
  light: { card: '#F1F8F3', border: '#CBE5D2', text: '#103721', muted: '#466757', ink: '#0B763D', square: ['#E2F1E6', '#A9DFB7', '#59BD7D', '#14904E', '#075D2E'], photo: ['#064921', '#0B763D', '#108744', '#14904E', '#35A960', '#59BD7D', '#A9DFB7'] },
  dark: { card: '#0B2015', border: '#1E3B2A', text: '#F0FFF3', muted: '#98BAA4', ink: '#73E29B', square: ['#142F1F', '#145230', '#1F8347', '#25B362', '#73E29B'], photo: ['#12462B', '#186438', '#1F8347', '#219957', '#40CB78', '#73E29B', '#B0F7C9'] }
};

const cycleDuration = 12800;
function colorCycle(theme) {
  const colors = new Map();
  for (const key of Object.keys(redPalette[theme])) {
    const blue = [palette[theme][key]].flat();
    const red = [redPalette[theme][key]].flat();
    const green = [greenPalette[theme][key]].flat();
    blue.forEach((color, index) => colors.set(color, [red[index], green[index]]));
  }
  const redLanguages = [redPalette[theme].square[3], '#C47DDE', '#D39C42', '#5166BA', '#0D927C', '#9E7A86'];
  const greenLanguages = [greenPalette[theme].square[3], '#C56F4C', '#2C83D5', '#9F5FD2', '#DFB83E', '#70898B'];
  languageColors.forEach((color, index) => colors.set(color, [redLanguages[index], greenLanguages[index]]));
  const entries = [...colors].map(([blue, [red, green]], index) => ({ blue, red, green, variable: `--tone-${index}` }));
  const declarations = entries.map(({ blue, variable }) => `@property ${variable}{syntax:"&lt;color&gt;";inherits:true;initial-value:${blue}}
[fill="${blue}"]{fill:var(${variable},${blue})}[stroke="${blue}"]{stroke:var(${variable},${blue})}`).join('\n');
  const frame = color => entries.map(entry => `${entry.variable}:${entry[color]}`).join(';');
  // Hold each color until the letters start fading at 78% of their cycle.
  const tones = ['blue', 'red', 'green'];
  const frames = tones.map((tone, i) =>
    `${100 * i / tones.length}%,${(100 * i + 78) / tones.length}%{${frame(tone)}}`
  ).join('');
  return `${declarations}
:root{animation:color-cycle ${cycleDuration * tones.length}ms ease-in-out infinite}
@keyframes color-cycle{${frames}100%{${frame('blue')}}}
@media(prefers-reduced-motion:reduce){:root{animation:none!important;${frame('blue')}}}`;
}
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const format = new Intl.NumberFormat('en-US').format;
const rect = (x, y, width, height, fill, radius = 0, extra = '') => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" ${extra}/>`;
const square = (x, y, size, color, extra) => rect(x, y, size, size, color, 2, extra);
const cssTime = seconds => `${seconds.toFixed(2)}s`;
const motion = (kind, delay = 0) => `class="${kind}" style="--delay:${cssTime(delay)}"`;
const animate = (body, delay, kind = 'pop') => `<g ${motion(kind, delay)}>${body}</g>`;
const fit = (value, size, width) => Math.min(size, width / (Math.max(1, [...value].length) * 0.62));
const trim = (value, length) => [...value].length <= length ? value : `${[...value].slice(0, length - 1).join('')}…`;
function wrap(value, length) {
  const words = value.trim().split(/\s+/).flatMap(word => [...word].length <= length ? [word] : [...word].reduce((parts, letter, index) => {
    if (index % length === 0) parts.push('');
    parts[parts.length - 1] += letter;
    return parts;
  }, []));
  const lines = [''];
  for (const word of words) {
    const line = lines.at(-1);
    if (line && [...`${line} ${word}`].length > length) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

const fontRoot = new URL('../node_modules/@fontsource/jetbrains-mono/', here);
const fontCss = await readFile(new URL('400.css', fontRoot), 'utf8');
const fontFaces = [...fontCss.matchAll(/src: url\(([^)]+\.woff2)\)[^;]+;\s*unicode-range: ([^;]+);/g)].reverse().map(([, path, range]) => ({
  file: readFile(new URL(path, fontRoot)),
  ranges: range.split(',').map(part => part.slice(2).split('-').map(hex => parseInt(hex, 16)))
}));
const fontCache = new Map();
function embeddedFont(glyphs) {
  const key = [...glyphs].sort().join('');
  if (!fontCache.has(key)) {
    let remaining = [...key];
    fontCache.set(key, Promise.all(fontFaces.map(async ({ file, ranges }) => {
      const characters = remaining.filter(char => ranges.some(([start, end = start]) => {
        const code = char.codePointAt(0);
        return start <= code && end >= code;
      }));
      remaining = remaining.filter(char => !characters.includes(char));
      if (!characters.length) return '';
      const subset = await subsetFont(await file, characters.join(''), { targetFormat: 'woff2' });
      const range = characters.map(char => `U+${char.codePointAt(0).toString(16)}`).join(',');
      return `@font-face{font-family:JetBrains Mono;src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');unicode-range:${range}}`;
    })).then(faces => faces.join('\n')));
  }
  return fontCache.get(key);
}

const logoKeys = Object.fromEntries(Object.values(icons).map(icon => [icon.slug, icon.path]));
const aliases = { nodejs: 'nodedotjs', threejs: 'threedotjs' };
const lineIcons = {
  email: 'M2 5h20v14H2z M2 6l10 8 10-8',
  linkedin: 'M3 3h18v18H3z M7 10v7 M7 7v1 M11 17v-7 M11 13c0-4 6-4 6 0v4',
  generic: 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16'
};
function icon(label, x, y, size, color) {
  const key = label.toLowerCase().replace(/\+/g, 'plus').replace(/#/g, 'sharp').replace(/[^a-z\d]/g, '');
  const path = logoKeys[aliases[key] ?? key];
  const shape = path ? `<path d="${path}" fill="${color}"/>`
    : `<path d="${lineIcons[key] ?? lineIcons.generic}" fill="none" stroke="${color}" stroke-width="1.7"/>`;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24">${shape}</svg>`;
}

const styles = `
text{font-family:JetBrains Mono,monospace;font-variant-ligatures:none}
.pop,.drop,.flip,.draw,.done,.name,.highlight,.sweep,.spark,.commit-row{animation-duration:${cycleDuration}ms;animation-iteration-count:infinite;animation-delay:var(--delay,0s);animation-fill-mode:both;animation-timing-function:ease-in-out;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}rect.pop,.name,.highlight{animation-name:cell}.drop{animation-name:drop}.flip{animation-name:flip}.draw{animation-name:draw;transform-origin:top}.done{animation-name:done}.sweep{animation-name:sweep;opacity:0}.spark{animation-name:spark;opacity:0}.commit-row{animation-name:commit-row}
@keyframes pop{0%,84%,100%{opacity:0;transform:scale(.55)}5%,78%{opacity:1;transform:scale(1)}}
@keyframes cell{0%,84%,100%{opacity:0;transform:scale(.3)}5%{opacity:1;transform:scale(1.18)}9%,78%{opacity:1;transform:scale(1)}}
@keyframes drop{0%,84%,100%{opacity:0;transform:translateY(-26px)}5%{opacity:1;transform:translateY(2px)}9%,78%{opacity:1;transform:translateY(0)}}
@keyframes flip{0%,84%,100%{opacity:0;transform:scaleX(.04)}5%,78%{opacity:1;transform:scaleX(1)}}
@keyframes draw{0%,84%,100%{opacity:0;transform:scaleY(.02)}5%,78%{opacity:1;transform:scaleY(1)}}
@keyframes commit-row{0%,84%,100%{opacity:0;transform:translateX(-9px)}5%,78%{opacity:1;transform:translateX(0)}}
@keyframes done{0%,84%,100%{opacity:0}8%,78%{opacity:1}}
@keyframes spark{0%,23%,100%{opacity:0;transform:scale(.5)}4%,12%{opacity:1;transform:scale(1)}}
@keyframes sweep{0%,19%{opacity:0;transform:translateX(0)}24%{opacity:.9}36%,100%{opacity:0;transform:translateX(var(--span))}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.sweep,.spark{display:none}}
`;
const cards = [];
function card(id, width, height, alt, draw, link = '') {
  cards.push({ id, width, height, alt, draw, link });
}

function section({ t, p }, title, detail, width = 1280) {
  return square(36, 31, 11, p.ink) + t(60, 49, title, 24, p.text, 'font-weight="700"')
    + (detail ? t(width - 36, 48, detail, 17, p.muted, 'text-anchor="end"') : '');
}

card('header', 1280, 420, `${name} (@${config.username}) — ${config.role} · ${config.location} · Open ${music.title} by ${music.artist} (MP3)`, ({ t, p }) => {
  const gx = 427, gy = 90;
  const columns = Math.floor(790 / pitch);
  const lit = letters.map(([x, y]) => square(gx + (x + 1) * pitch, gy + y * pitch, pitch - 3, p.square[4]));
  const reveal = (cell, column) => animate(cell, 0.24 + column * 0.026, 'name');
  const nameCells = lit.map((cell, index) => reveal(cell, letters[index][0])).join('');
  const field = Array.from({ length: columns * 11 }, (_, index) => {
    const shade = random(index + 713);
    const x = gx + index % columns * pitch;
    const y = gy + Math.floor(index / columns) * pitch;
    return square(x, y, pitch - 3, p.square[shade > 0.86 ? 1 : 0]) + (shade > 0.86
      ? square(x, y, pitch - 3, p.square[shade > 0.97 ? 4 : 2], motion('spark', (index % columns) * 0.012)) : '');
  }).join('');
  const inset = Math.round(24 / pitch);
  const faceWidth = faceSize - 2 * inset;
  const lastColumn = Math.max(...letters.map(([x]) => x));
  const face = [], cells = [];
  photo.forEach((shade, index) => {
    const x = index % faceSize - inset, y = Math.floor(index / faceSize);
    if (x < 0 || x >= faceWidth || shade === null) return;
    const cell = square(208 + (x - faceWidth / 2) * pitch, 210 + (y - faceSize / 2) * pitch, pitch - 3, p.photo[shade]);
    cells.push(cell);
    face.push(reveal(cell, x * lastColumn / (faceWidth - 1)));
  });
  const role = wrap(config.role, 63);
  if (role.length > 2) role.splice(1, role.length - 1, role.slice(1).join(' '));
  const sweepWidth = ([...name].length * 6 + 1) * pitch;
  return `<clipPath id="avatar">${cells.join('')}</clipPath>${face.join('')}
    <g clip-path="url(#avatar)">${rect(-70, 30, 110, 360, 'url(#shine)', 0, 'class="sweep" style="--span:450px"')}</g>`
    + rect(407, 34, 1, 352, p.border) + square(gx, 52, 10, p.ink)
    + t(gx + 22, 64, `@${config.username}`, 21, p.muted)
    + `<circle cx="1216" cy="50" r="30" fill="${p.ink}"/><path d="M1208 36v28l23-14z" fill="${p.card}"/>`
    + field + nameCells
    + `<defs><clipPath id="pixel-name">${lit.join('')}</clipPath><linearGradient id="shine"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`
    + `<g clip-path="url(#pixel-name)">${rect(gx - 110, gy, 110, 185, 'url(#shine)', 0, `class="sweep" style="--span:${sweepWidth + 110}px"`)}</g>`
    + role.map((line, index) => t(gx, 312 + index * 25, line, fit(line, 20, 785))).join('')
    + square(gx, 358, 8, p.ink) + t(gx + 20, 369, config.location, fit(config.location, 18, 750), p.muted);
}, musicLink);

const query = new URLSearchParams({
  q: `author:${config.username} user:${config.username} is:public`,
  sort: 'committer-date', order: 'desc', per_page: '4'
});
const response = await fetch(`https://api.github.com/search/commits?${query}`, { signal: AbortSignal.timeout(15000) });
if (!response.ok) throw new Error(`GitHub commit search returned HTTP ${response.status}.`);
const { items, incomplete_results } = await response.json();
if (incomplete_results) throw new Error('GitHub commit search returned incomplete results.');
const localTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short'
});
const about = items.map(({ sha, repository, commit }) => ({
  hash: sha.slice(0, 7), repo: repository.name, message: commit.message.split(/\r?\n/)[0],
  date: localTime.format(new Date(commit.committer.date))
}));
const aboutAlt = about.map(({ hash, repo, message, date }) => `${hash} ${repo}: ${message} (${date})`).join('. ');
const logHeight = 13 + 43 * about.length;
const rowDelay = Math.min(0.37, 2 / about.length);
card('about', 1280, 125 + logHeight, `Recent commits — newest first, UTC+7. ${aboutAlt}`, api => {
  const { t, p } = api;
  return section(api, 'Recent commits', 'git log --graph · UTC+7') + rect(38, 90, 1204, logHeight, p.square[0], 5)
    + about.slice(1).map((_, index) => rect(61, 116 + index * 43, 2, 43, p.square[2], 0,
      motion('draw', (index + 1) * rowDelay))).join('')
    + about.map(({ hash, repo, message, date }, index) => {
      const y = 120 + index * 43;
      return animate(square(56, y - 10, 12, p.ink) + t(86, y, hash, 19, p.ink)
        + t(187, y, trim(repo, 28), 18, p.ink)
        + t(518, y, trim(message, 42), 19, p.text)
        + t(1217, y, date, 18, p.muted, 'text-anchor="end"'), index * rowDelay, 'commit-row');
    }).join('');
});

card('stack', 1280, 88 + Math.max(1, Math.ceil(config.stack.length / 8)) * 157, `Stack — ${config.stack.join(', ')}`, api => {
  const { t, p } = api;
  return section(api, 'Stack', '') + config.stack.map((label, index) => {
    const x = 36 + index % 8 * 152, y = 72 + Math.floor(index / 8) * 157;
    return animate(rect(x, y, 143, 143, p.square[0], 5, `stroke="${p.border}"`)
      + square(x + 12, y + 12, 6, p.square[2]) + icon(label, x + 51, y + 32, 41, p.ink)
      + t(x + 71.5, y + 107, label, fit(label, 17, 127), p.text, 'text-anchor="middle"'), index * 0.12, 'flip');
  }).join('');
});

const sampleLabel = real ? '' : 'Sample data';
const stats = [['commits', 'Commits'], ['pullRequests', 'PRs'], ['issues', 'Issues'], ['stars', 'Stars'], ['repos', 'Repos']];
const statsAlt = stats.map(([key, label]) => `${label} ${format(github.stats[key])}`).join(', ');
card('stats', 630, 382, `GitHub stats. ${statsAlt}. ${sampleLabel}`.trim(), api => {
  const { t, p } = api;
  const peak = Math.max(1, ...stats.map(([key]) => github.stats[key]));
  return section(api, 'GitHub stats', sampleLabel, 630)
    + t(36, 80, 'Yearly activity · public totals', 17, p.muted)
    + rect(36, 315, 558, 1, p.border) + stats.map(([key, label], index) => {
      const value = github.stats[key];
      const x = 88 + 113 * index;
      const blocks = value ? Math.max(1, Math.round(8 * Math.log1p(value) / Math.log1p(peak))) : 0;
      const tower = Array.from({ length: 8 }, (_, row) => {
        const y = 284 - row * 24;
        return square(x - 10, y, 20, p.square[0]) + (row < blocks
          ? square(x - 10, y, 20, p.square[1 + Math.round(3 * row / Math.max(1, blocks - 1))], motion('drop', row * 0.12 + index * 0.15)) : '');
      }).join('');
      return tower + animate(t(x, 274 - Math.max(0, blocks - 1) * 24, format(value), fit(format(value), 22, 105), p.text, 'text-anchor="middle"'), blocks * 0.12 + index * 0.15, 'done')
        + t(x, 350, label, 18, p.muted, 'text-anchor="middle"');
    }).join('');
});

const shares = languageShares(github.languages);
const languageAlt = shares.map(({ name, squares }) => `${name} ${squares}%`).join(', ');
const languageColors = ['#327FFD', '#D99A35', '#8669CC', '#279D8A', '#83AE43', '#8194A8'];
card('languages', 630, 382, `Languages by bytes. ${languageAlt || 'No language data'}. ${sampleLabel}`.trim(), api => {
  const { t, p } = api;
  const fills = shares.flatMap(({ squares }, index) => Array(squares).fill(languageColors[index]));
  return section(api, 'Languages', sampleLabel, 630) + t(36, 80, 'Share of code by bytes', 17, p.muted)
    + Array.from({ length: 100 }, (_, index) => {
      const x = 36 + index % 10 * 25, y = 105 + Math.floor(index / 10) * 25;
      return square(x, y, 20, p.square[0]) + (fills[index] ? square(x, y, 20, fills[index], motion('pop', index * 0.019)) : '');
    }).join('')
    + shares.map(({ name, squares }, index) => {
      const y = 132 + index * 37;
      return animate(square(312, y - 13, 15, languageColors[index]) + t(342, y, name, fit(name, 20, 170))
        + t(593, y, `${squares}%`, 20, p.muted, 'text-anchor="end"'), index * 0.28);
    }).join('') + (shares.length ? '' : t(312, 132, 'No language data', 20, p.muted));
});

const days = [...github.days].sort((a, b) => a.date.localeCompare(b.date));
const { current, longest } = streaks(days);
const longestIndex = new Map(longest.map((date, index) => [date, index]));
const isoTime = date => Date.parse(date);
const weekday = date => new Date(date).getUTCDay();
const weekZero = days.length ? isoTime(days[0].date) - weekday(days[0].date) * 86_400_000 : 0;
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format;
const dateRange = dates => dates.length > 1 ? `${dates[0]} – ${dates.at(-1)}` : dates[0] ?? '—';
card('streak', 1280, 322, `Contribution streak. ${format(github.totalContributions)} total. Current streak: ${current.length} days (${dateRange(current)}). Longest streak: ${longest.length} days (${dateRange(longest)}). ${sampleLabel}`.trim(), api => {
  const { t, p } = api;
  const x0 = 86, y0 = 111, pitch = 15.5;
  const calendarLevels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  let lastMonth = -1;
  let lastMonthColumn = -4;
  const calendar = days.map(day => {
    const time = isoTime(day.date), month = new Date(time).getUTCMonth();
    const column = Math.floor((time - weekZero) / 604_800_000);
    const x = x0 + column * pitch, y = y0 + weekday(day.date) * pitch;
    const level = day.contributionLevel ? calendarLevels.indexOf(day.contributionLevel) : Math.ceil(day.contributionCount / 3);
    const color = p.square[Math.min(4, Math.max(0, level))];
    let label = '';
    if (month !== lastMonth && column - lastMonthColumn >= 3) {
      label = t(x, 96, monthName(time), 14, p.muted);
      lastMonth = month;
      lastMonthColumn = column;
    }
    const i = longestIndex.get(day.date);
    const highlight = i === undefined ? '' : square(x, y, 13, p.ink,
      `${motion('highlight', 1.25 + i * 0.65 / longest.length)} stroke="${p.text}" stroke-width=".7"`);
    return label + square(x, y, 13, p.square[0]) + (day.contributionCount > 0
      ? square(x, y, 13, color, motion('pop', column * 0.01)) + highlight : '');
  }).join('');
  return section(api, 'Contribution streak', sampleLabel) + calendar
    + ['Mon', 'Wed', 'Fri'].map((label, index) => t(38, y0 + (index * 2 + 1) * pitch + 11, label, 14, p.muted)).join('')
    + t(86, 251, 'Less', 15, p.muted)
    + p.square.map((color, index) => square(138 + index * 18, 239, 13, color)).join('') + t(237, 251, 'More', 15, p.muted)
    + square(345, 239, 13, p.ink, `stroke="${p.text}" stroke-width=".7"`) + t(372, 251, 'Longest streak', 15, p.muted)
    + t(86, 284, `${days[0]?.date ?? '—'} to ${days.at(-1)?.date ?? '—'}`, 15, p.muted)
    + rect(926, 78, 1, 210, p.border)
    + [['Total contributions', format(github.totalContributions), 'Past year'], ['Current streak', `${current.length} ${current.length === 1 ? 'day' : 'days'}`, dateRange(current)], ['Longest streak', `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`, dateRange(longest)]]
      .map(([label, value, detail], index) => {
        const y = 102 + index * 73;
        return t(951, y, label, 15, p.muted) + t(951, y + 27, value, 24, p.text, 'font-weight="700"') + t(951, y + 47, detail, 14, p.muted);
      }).join('');
});

card('projects', 1280, 82, 'Selected projects', api => animate(section(api, 'Selected projects', ''), 0.12));
for (const project of config.projects) {
  const { name: repo, description, language, link, tags } = project;
  if (!/^[\w.-]+$/.test(repo)) throw new Error(`Invalid repository name: ${repo}`);
  if (tags.length < 2 || tags.length > 3) throw new Error(`Set two or three tags for ${repo}.`);
  card(`project-${repo}`, 630, 240, `${repo} — ${description} ${language}. ${tags.join(', ')}`, api => {
    const { t, p } = api;
    const rows = wrap(description, 47);
    let tagX = 36;
    const tagTiles = tags.map(tag => {
      const label = trim(tag, 18);
      const width = 23 + [...label].length * 10;
      const tile = rect(tagX, 182, width, 32, p.square[0], 3) + t(tagX + 11, 203, label, 16, p.muted);
      tagX += width + 8;
      return tile;
    });
    return square(36, 29, 13, p.ink) + t(59, 42, repo, fit(repo, 26, 490), p.text, 'font-weight="700"')
      + `<path d="M579 42l14-14m-12 0h12v12" stroke="${p.ink}" stroke-width="2" fill="none"/>`
      + animate(rows.slice(0, 3).map((line, row) => t(36, 79 + row * 22, row === 2 && rows.length > 3 ? trim(`${line}…`, 47) : line, 18, p.muted)).join(''), 0.24)
      + animate(`<circle cx="42" cy="151" r="5" fill="${p.ink}"/>` + t(57, 157, language, 17), 0.42)
      + tagTiles.map((tile, i) => animate(tile, 0.56 + i * 0.16)).join('');
  }, link);
}

const linkNames = ['Instagram', 'GitHub', 'LinkedIn', 'Facebook', 'Email'];
for (const label of linkNames) {
  const link = config.links[label] ?? '';
  card(`link-${label.toLowerCase()}`, 244, 86, link ? label : `${label} (not set)`, ({ t, p }) => {
    return animate(icon(label, 23, 24, 36, p.ink) + t(77, link ? 52 : 40, label, 23, p.text, 'font-weight="700"'), 0.11, 'flip')
      + (link ? square(218, 38, 9, p.square[3], motion('pop', 0.48)) : t(77, 63, 'Not set', 15, p.muted));
  }, link);
}

const awards = config.awards;
const awardsAlt = awards.map(({ award, message, date }) => `${award} • ${message} (${date})`).join('. ');
card('awards', 1280, 138 + 43 * awards.length, `Awards — ${awardsAlt}`, api => {
  const { t, p } = api;
  return section(api, 'AWARDS', '') + rect(36, 65, 1208, 2, p.border)
    + awards.map(({ award, message, date }, index) => {
      const y = 120 + index * 43;
      const prefix = `${award} • `;
      const size = fit(prefix + message, 20, 1120);
      return animate(t(36, y, prefix, size, p.ink, 'font-weight="700"')
        + t(36 + prefix.length * size * 0.6, y, message, size)
        + t(1244, y, date, 19, p.muted, 'text-anchor="end"'), index * Math.min(0.37, 2 / awards.length), 'commit-row');
    }).join('');
});

card('footer', 1280, 153, 'git push origin main — Everything up-to-date', ({ t, p }) => {
  return t(38, 53, '$ git push origin main', 23, p.text, 'font-weight="700"') + Array.from({ length: 40 }, (_, index) => {
    const x = 39 + index * 20;
    return square(x, 92, 15, p.square[0]) + square(x, 92, 15, p.square[1 + Math.floor(index / 10)], motion('pop', index * 0.026));
  }).join('') + animate(t(865, 108, 'Everything up-to-date', 23, p.muted), 1.75, 'done');
});

function safeLink(link) {
  if (link === musicLink) return escape(link);
  const url = new URL(link);
  if (!['https:', 'mailto:'].includes(url.protocol) || /[\u0000-\u0020<>]/.test(link)) throw new Error(`Invalid link in profile/config.json: ${link}`);
  return escape(link);
}

const output = new URL('cards/', here);
await mkdir(output, { recursive: true });
await Promise.all(cards.flatMap(spec => Object.entries(palette).map(async ([theme, p]) => {
  const { id, width, height, alt, draw } = spec;
  const glyphs = new Set();
  const t = (x, y, value, size, fill = p.text, extra = '') => {
    for (const char of String(value)) glyphs.add(char);
    return `<text x="${x}" y="${y}" font-size="${Math.round(size * 10) / 10}" fill="${fill}" ${extra}>${escape(value)}</text>`;
  };
  const body = draw({ t, p, theme });
  const font = await embeddedFont(glyphs);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="title">
<title id="title">${escape(alt)}</title>
<style>${font}${styles}${colorCycle(theme)}</style>
${rect(1, 1, width - 2, height - 2, p.card, 8, `stroke="${p.border}" stroke-width="2"`)}
${body}
</svg>\n`;
  await writeFile(new URL(`${id}-${theme}.svg`, output), svg);
})));

const full = [100];
const rows = [[0, ...full], [1, ...full], [2, ...full], [3, 49, 49], [5, ...full], [6, ...full],
  [7, 49, 49], [9, 49, 49], [11, 49, 49], [13, 19, 19, 19, 19, 19], [18, ...full], [19, ...full]];
const readme = rows.map(([index, ...widths]) => `<p align="center">\n${widths.map((width, offset) => {
  const spec = cards[index + offset];
  const path = `profile/cards/${spec.id}`;
  const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg"><img src="${path}-light.svg" alt="${escape(spec.alt)}" width="${width}%"></picture>`;
  return spec.link ? `<a href="${safeLink(spec.link)}">${picture}</a>` : picture;
}).join('\n')}\n</p>`).join('\n\n');
await writeFile(new URL('../README.md', here), `${readme}\n`);
console.log(`Rendered ${cards.length * 2} SVGs and README.md.`);
