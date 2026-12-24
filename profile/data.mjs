import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const dayMs = 86_400_000;
const dateOf = time => new Date(time).toISOString().slice(0, 10);
export const random = seed => ((Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 8) & 65535) / 65536;

export const sample = {
  stats: { commits: 184, pullRequests: 26, issues: 12, stars: 41, repos: 9, followers: 8 },
  languages: [
    { name: 'JavaScript', size: 45 }, { name: 'Python', size: 28 }, { name: 'CSS', size: 14 },
    { name: 'HTML', size: 8 }, { name: 'Shell', size: 5 }
  ],
  days: Array.from({ length: 365 }, (_, index) => {
    const count = index >= 276 && index <= 299 || index >= 359 || random(index + 190) > 0.47
      ? 1 + Math.floor(random(index + 2317) * 12) : 0;
    return { date: dateOf(Date.UTC(2025, 11, 25) + index * dayMs), contributionCount: count };
  })
};
sample.totalContributions = sample.days.reduce((total, day) => total + day.contributionCount, 0);

export function streaks(days) {
  let previous;
  let current = [];
  let longest = [];
  for (const day of days) {
    const time = Date.parse(day.date);
    if (time - previous !== dayMs) current = [];
    if (day.contributionCount > 0) {
      current.push(day.date);
      if (current.length > longest.length) longest = [...current];
    } else if (day !== days.at(-1)) {
      current = [];
    }
    previous = time;
  }
  return { current, longest };
}

export function languageShares(languages) {
  const sorted = languages.filter(language => language.size > 0).sort((a, b) => b.size - a.size);
  if (sorted.length > 6) {
    const other = sorted.splice(5).reduce((total, language) => total + language.size, 0);
    sorted.push({ name: 'Other', size: other });
  }
  const total = sorted.reduce((sum, language) => sum + language.size, 0);
  const shares = sorted.map(language => {
    const percent = 100 * language.size / total;
    return { ...language, squares: Math.floor(percent), remainder: percent % 1 };
  });
  const remaining = 100 - shares.reduce((sum, language) => sum + language.squares, 0);
  for (const share of [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, remaining)) share.squares++;
  return shares;
}

export async function portrait(photo) {
  if (!photo?.source) return new Array(1600).fill(null);
  const limit = 16 * 1024 * 1024;
  let source;
  if (/^https:\/\//i.test(photo.source)) {
    const response = await fetch(photo.source, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Photo download returned HTTP ${response.status}.`);
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > limit) throw new Error('Photo exceeds 16 MB.');
      chunks.push(chunk);
    }
    source = Buffer.concat(chunks);
  } else {
    source = await readFile(new URL(photo.source, import.meta.url));
    if (source.length > limit) throw new Error('Photo exceeds 16 MB.');
  }
  const normalized = await sharp(source, { limitInputPixels: 40_000_000 }).autoOrient().toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = normalized.info;
  const image = sharp(normalized.data, { raw: normalized.info });
  if (photo.crop) {
    const { x, y, size } = photo.crop;
    if (![x, y, size].every(Number.isFinite) || Math.min(x, y) < 0 || size <= 0 || x > 1 || y > 1 || size > 1) {
      throw new Error('Photo crop expects normalized x, y and size between 0 and 1.');
    }
    const side = Math.max(1, Math.round(size * Math.min(width, height)));
    image.extract({ left: Math.round(x * (width - side)), top: Math.round(y * (height - side)), width: side, height: side });
  }
  const raw = await image.resize(40, 40, { fit: 'cover' }).raw().toBuffer();
  const pixels = Array.from({ length: 1600 }, (_, index) => [...raw.subarray(index * 4, index * 4 + 4)]);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const corners = [0, 39, 1560, 1599];
  const background = corners.map(index => pixels[index]).find(color => corners.filter(index => distance(color, pixels[index]) < 30).length >= 3);
  const empty = new Set();
  // ponytail: remove edge-connected flat backgrounds. Supply a transparent photo for complex backgrounds.
  if (background) {
    const edge = Array.from({ length: 1600 }, (_, index) => index).filter(index => index < 40 || index >= 1560 || [0, 39].includes(index % 40));
    while (edge.length) {
      const index = edge.pop();
      if (empty.has(index) || distance(background, pixels[index]) > 40) continue;
      empty.add(index);
      if (index % 40 > 0) edge.push(index - 1);
      if (index % 40 < 39) edge.push(index + 1);
      if (index >= 40) edge.push(index - 40);
      if (index < 1560) edge.push(index + 40);
    }
  }
  return pixels.map(([r, g, b, a], index) => empty.has(index) || a < 90 ? null : Math.min(6, Math.floor((r * 0.2126 + g * 0.7152 + b * 0.0722) * 7 / 256)));
}
