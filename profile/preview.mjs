import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const root = new URL('../', import.meta.url);
const readme = await readFile(new URL('README.md', root), 'utf8');
const paths = new Set([...readme.matchAll(/(?:src|srcset)="(profile\/cards\/[a-z0-9-]+\.svg)"/g)].map(match => match[1]));

if (process.argv.includes('--check')) {
  const { default: sharp } = await import('sharp');
  const { languageShares, streaks } = await import('./data.mjs');
  const { pixelName } = await import('./pixels.mjs');
  assert.equal(paths.size, 34);
  assert.equal((await readdir(new URL('profile/cards/', root))).filter(name => name.endsWith('.svg')).length, paths.size);
  assert.equal([...readme.matchAll(/<img [^>]*alt="[^"]+"/g)].length, 17);
  assert.equal((readme.match(/width="49%"/g) ?? []).length, 6);
  assert.equal((readme.match(/width="19%"/g) ?? []).length, 5);
  assert.notDeepEqual(pixelName('Minh'), pixelName('MINH'));
  const markedU = new Set(pixelName('ứ').map(pixel => pixel.join(',')));
  for (const pixel of ['3,2', '2,3', '5,3', '5,4']) assert.ok(markedU.has(pixel));
  assert.deepEqual(languageShares([{ size: 1 }, { size: 1 }, { size: 1 }]).map(entry => entry.squares), [34, 33, 33]);
  assert.deepEqual(streaks([1, 2, 4, 5].map((day, index) => ({ date: `2026-01-0${day}`, contributionCount: index === 3 ? 0 : 1 }))), {
    current: ['2026-01-04'], longest: ['2026-01-01', '2026-01-02']
  });
  for (const path of paths) {
    const svg = await readFile(new URL(path, root), 'utf8');
    assert.doesNotMatch(svg, /<(?:script|foreignObject)\b|\son\w+=|(?:href|src)="https?:/i, path);
    assert.match(svg, /@media\(prefers-reduced-motion:reduce\)/, path);
    assert.match(svg, /@keyframes color-cycle\{0%,100%[^}]+\}33\.333333%[^}]+\}66\.666667%/, path);
    assert.match(svg, /:root\{animation:color-cycle 38\.4s steps\(1,end\) infinite\}/, path);
    const delays = [...svg.matchAll(/--delay:([\d.]+)s/g)].map(match => Number(match[1]));
    assert.ok(delays.every(delay => delay + 0.84 * 12.8 < 12.8), `${path}: late animation would remain visible during a color switch`);
    const fonts = [...svg.matchAll(/data:font\/woff2;base64,([\w+/=]+)/g)];
    assert.ok(fonts.length > 0 && fonts.every(match => Buffer.from(match[1], 'base64').subarray(0, 4).toString() === 'wOF2'), path);
    const image = sharp(Buffer.from(svg));
    const { format, width } = await image.metadata();
    const expectedWidth = /\/link-/.test(path) ? 244 : /\/(stats|languages|project-\d)-/.test(path) ? 630 : 1280;
    assert.equal(format, 'svg', path);
    assert.equal(width, expectedWidth, path);
    await image.resize(160).png().toBuffer();
  }
  console.log(`Validated ${paths.size} SVGs, README image layout and data calculations.`);
} else {
  const sections = ['light', 'dark'].map(theme => {
    const markup = readme.replace(/<source[^>]+>/g, '').replace(/(<img src="[^"<>]+)-light\.svg/g, `$1-${theme}.svg`);
    return `<section class="${theme}"><h2>${theme === 'light' ? 'Light' : 'Dark'}</h2><article>${markup}</article></section>`;
  }).join('\n');
  const page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>GitHub profile preview</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#eaeef2;color:#1f2328;font:16px system-ui,sans-serif}
h1{max-width:1764px;margin:24px auto 18px;padding:0 16px;font-size:24px}h2{font-size:16px;margin:0 0 12px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,866px),1fr));max-width:1764px;margin:auto;gap:12px;padding:0 10px 18px}
section{padding:16px 8px;border:1px solid #d1d9e0;border-radius:8px;min-width:0}section.light{background:#fff}section.dark{background:#0d1117;color:#f0f6fc;border-color:#30363d}
article,h2{max-width:848px;margin-inline:auto}p{margin:0 0 12px}p:last-child{margin-bottom:0}img{display:inline-block;height:auto;vertical-align:middle}img[width="100%"]{width:100%}img[width="49%"]{width:49%}img[width="19%"]{width:19%}
a:focus-visible{outline:2px solid #0969da;outline-offset:3px}
</style><h1>GitHub profile preview</h1><main>${sections}</main></html>`;

  const port = Number(process.env.PROFILE_PREVIEW_PORT ?? 4173);
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname.slice(1);
    if (path === '') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    } else if (paths.has(path)) {
      const file = await readFile(new URL(path, root)).catch(() => null);
      if (file) response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(file);
      else response.writeHead(404).end();
    } else {
      response.writeHead(404).end();
    }
  });
  server.listen(port, '127.0.0.1', () => console.log(`Preview at http://127.0.0.1:${server.address().port}/`));
}
