import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../src/content/loader';
import { prepareBrandAssets } from './brand-assets';
fs.mkdirSync('src/content', { recursive: true });
const data = loadContent();
// Keep API validation aligned with the exact service and case-study choices in this build.
fs.writeFileSync(
  '../backend/enquiries/topic_choices.json',
  JSON.stringify(
    [
      ...new Set([
        ...data.offerings.map((item) => (item.slug === 'index' ? item.pillar : item.slug)),
        ...data.services.map((item) => item.slug),
        ...data.caseStudies.map((item) => `case-study:${item.slug}`),
      ]),
    ],
    null,
    2,
  ) + '\n',
);
for (const collection of [
  'pages',
  'legal',
  'services',
  'solutions',
  'industries',
  'posts',
] as const) {
  const bodies = Object.fromEntries(
    data[collection].map((p) => [p.slug, { html: p.html, toc: p.toc }]),
  );
  fs.writeFileSync(`src/content/generated-${collection}.json`, JSON.stringify(bodies));
}
fs.writeFileSync(
  'src/content/generated.json',
  JSON.stringify(data, (key, value) => (key === 'html' ? '' : key === 'toc' ? [] : value)),
);
fs.cpSync('../content/assets', 'public/media', { recursive: true });
fs.cpSync('../content/assets/brand', 'public/brand', { recursive: true });
await prepareBrandAssets(data.site);
fs.mkdirSync('public/fonts', { recursive: true });
for (const [pkg, name, match] of [
  ['@fontsource-variable/manrope', 'body', 'latin-wght-normal.woff2'],
  ['@fontsource-variable/space-grotesk', 'display', 'latin-wght-normal.woff2'],
]) {
  const dir = `node_modules/${pkg}/files`;
  const file = fs.readdirSync(dir).find((f) => f.endsWith(match) && !f.includes('latin-ext'));
  if (!file) throw new Error(`Missing font ${pkg}`);
  fs.copyFileSync(path.join(dir, file), `public/fonts/${name}.woff2`);
}
