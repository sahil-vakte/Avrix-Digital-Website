import fs from 'node:fs';
import { loadEnv } from 'vite';
import { createElement } from 'react';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import satori from 'satori';
import { decompress } from 'wawoff2';
import { loadContent } from '../src/content/loader';
import { buildRoutes, ogSlug } from '../src/content/routes';
import { offeringPath } from '../src/content/paths';
const c = loadContent();
const routes = buildRoutes(c);
const base = c.site.site_url;
const production =
  (process.env.VITE_SITE_ENV || loadEnv('production', process.cwd(), 'VITE_').VITE_SITE_ENV) ===
  'production';
const esc = (v: string) =>
  v.replace(
    /[<>&"']/g,
    (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[ch]!,
  );
let fallback = new Date().toISOString().slice(0, 10);
try {
  fallback =
    execFileSync('git', ['log', '-1', '--format=%cs'], { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim() || fallback;
} catch {
  /* ZIP builds use the build date. */
}
fs.writeFileSync(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes
    .filter((r) => !r.noindex)
    .map((r) => `<url><loc>${base}${r.path}</loc><lastmod>${r.updated || fallback}</lastmod></url>`)
    .join('')}</urlset>`,
);
fs.writeFileSync(
  'dist/robots.txt',
  production
    ? `User-agent: *\nAllow: /\nDisallow: /thank-you/\nSitemap: ${base}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n',
);
// llms.txt: a plain-text map of the site for AI assistants.
{
  const strip = (v: string) => v.replaceAll('*', '');
  const hubs = c.offerings.filter((o) => o.slug === 'index');
  const lines = [
    `# ${c.site.brand_name}`,
    '',
    `> ${c.site.tagline} Contact: ${c.site.email}.`,
    '',
    ...hubs.flatMap((h) => [
      `## ${h.title}`,
      '',
      `- [${h.title}](${base}${offeringPath(h)}): ${h.summary}`,
      ...c.offerings
        .filter((o) => o.pillar === h.pillar && o.slug !== 'index')
        .map((o) => `- [${o.title}](${base}${offeringPath(o)}): ${o.summary}`),
      ...(h.pillar === 'cyber-security'
        ? c.services.map((s) => `- [${s.title}](${base}/services/${s.slug}/): ${s.summary}`)
        : []),
      '',
    ]),
    '## Case studies',
    '',
    ...c.caseStudies.map((s) => `- [${s.title}](${base}/case-studies/${s.slug}/): ${s.summary}`),
    '',
    '## Company',
    '',
    `- [About](${base}/about/): ${strip(c.pages.find((p) => p.slug === 'about')!.seo_description)}`,
    `- [Industries](${base}/industries/)`,
    `- [Insights](${base}/blog/)`,
    `- [FAQs](${base}/faqs/)`,
    `- [Contact](${base}/contact-us/)`,
    '',
  ];
  fs.writeFileSync('dist/llms.txt', lines.join('\n'));
}
fs.writeFileSync(
  'dist/rss.xml',
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(c.site.brand_name)}</title><link>${base}/blog/</link><description>${esc(c.pages.find((p) => p.slug === 'blog')!.seo_description)}</description><language>en-gb</language>${c.posts.map((p) => `<item><title>${esc(p.title)}</title><link>${base}/blog/${p.slug}/</link><guid>${base}/blog/${p.slug}/</guid><description>${esc(p.excerpt)}</description><pubDate>${new Date(p.published).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`,
);
fs.mkdirSync('dist/og', { recursive: true });
const font = await decompress(
  fs.readFileSync('node_modules/@fontsource/mulish/files/mulish-latin-900-normal.woff2'),
);
const fontData = font.buffer.slice(
  font.byteOffset,
  font.byteOffset + font.byteLength,
) as ArrayBuffer;
fs.writeFileSync('public/fonts/display.ttf', font);
const template = fs
  .readFileSync('../content/assets/graphics/og-template.svg', 'utf8')
  .replace(/<text[^>]*>\{\{TITLE\}\}<\/text>/, '')
  .replaceAll('{{EYEBROW}}', esc(c.site.service_area.toUpperCase()))
  .replace(
    '{{LOGO}}',
    `data:image/png;base64,${(await sharp(`public${c.site.logo.light_on_dark}`).png().toBuffer()).toString('base64')}`,
  );
for (const r of routes) {
  const overlay = await satori(
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          width: 1056,
          height: 320,
          fontSize: 64,
          lineHeight: 1.05,
          fontFamily: 'Mulish',
          fontWeight: 900,
          color: 'white',
          alignItems: 'center',
        },
      },
      r.h1.replaceAll('*', ''),
    ),
    {
      width: 1056,
      height: 320,
      fonts: [{ name: 'Mulish', data: fontData, weight: 900, style: 'normal' }],
    },
  );
  const merged = template.replace(
    '</svg>',
    `<g transform="translate(72 160)">${overlay.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`,
  );
  // Palette PNGs keep social cards sharp at about a third of the size, so the
  // deploy release stays under the server's upload limit as the blog grows.
  const png = new Resvg(merged, {
    font: { fontFiles: ['public/fonts/display.ttf'], loadSystemFonts: false },
  })
    .render()
    .asPng();
  fs.writeFileSync(
    `dist/og/${ogSlug(r.path)}.png`,
    await sharp(png).png({ palette: true, quality: 85, compressionLevel: 9 }).toBuffer(),
  );
}
fs.copyFileSync('dist/og/home.png', 'dist/og/default.png');
for (const folder of ['services', 'blog'])
  for (const file of fs
    .readdirSync(`../content/assets/covers/${folder}`)
    .filter((f) => f.endsWith('.svg'))) {
    const name = file.replace(/\.svg$/, '');
    for (const width of [640, 1280])
      for (const format of ['webp', 'avif'] as const)
        await sharp(`../content/assets/covers/${folder}/${file}`)
          .resize(width)
          .toFormat(format, { quality: 75, effort: 0 })
          .toFile(`dist/media/covers/${folder}/${name}-${width}.${format}`);
  }
// The VPS (nginx) ignores Cloudflare-style _redirects, so give every retired
// page in _redirects an instant-redirect page with a canonical link. Search
// engines treat an immediate meta refresh as a permanent redirect.
for (const line of fs.readFileSync('public/_redirects', 'utf8').split('\n')) {
  const [from, to] = line.trim().split(/\s+/);
  if (!from?.startsWith('/') || !from.endsWith('/') || from.includes('*') || !to) continue;
  const file = `dist${from}index.html`;
  if (fs.existsSync(file)) continue;
  const target = to.startsWith('http') ? to : base + to;
  fs.mkdirSync(`dist${from}`, { recursive: true });
  fs.writeFileSync(
    file,
    `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${esc(target)}"><meta http-equiv="refresh" content="0; url=${esc(to)}"><script>location.replace(${JSON.stringify(to)})</script></head><body><p>This page has moved to <a href="${esc(to)}">${esc(target)}</a>.</p></body></html>`,
  );
}
const notFound = 'dist/404/index.html';
if (fs.existsSync(notFound)) fs.copyFileSync(notFound, 'dist/404.html');
if (!production) fs.appendFileSync('dist/_headers', '\n/*\n  X-Robots-Tag: noindex, nofollow\n');
fs.writeFileSync(
  'dist/routes.json',
  JSON.stringify(
    routes.map((r) => ({ path: r.path, noindex: !!r.noindex })),
    null,
    2,
  ),
);
console.log(
  `Generated sitemap, RSS, robots, ${routes.length} OG images, responsive covers and favicons.`,
);
