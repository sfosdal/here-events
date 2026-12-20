import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeSitemaps } from './sitemaps.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const url = (c) => c.url || `https://${c.key}.here.events/`;
const { cities } = JSON.parse(readFileSync(join(site, 'cities.json'), 'utf8'));

const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', PR: 'Puerto Rico', QR: 'Quintana Roo, Mexico' };
const stateName = (c) => STATES[c.state] || c.state;
const byState = {};
cities.forEach((c) => (byState[stateName(c)] = byState[stateName(c)] || []).push(c));
const groups = Object.keys(byState).sort().map((st) => `      <section><h3>${esc(st)}</h3><ul>\n` +
  byState[st].sort((a, b) => a.name.localeCompare(b.name)).map((c) => {
    const name = c.live ? `<a href="${esc(url(c))}">${esc(c.name)}</a>` : `<span title="Coming soon">${esc(c.name)}</span>`;
    const hood = c.city && !c.name.includes(c.city) ? `<small>${esc(c.city)}</small>` : '';
    return `        <li${c.live ? '' : ' class="is-soon"'}>${name}${hood}${c.live ? '' : '<small>soon</small>'}</li>`;
  }).join('\n') + '\n      </ul></section>');
const html = readFileSync(join(site, 'index.html'), 'utf8');
const re = /(<div id="cityGroups" class="city-groups">)[\s\S]*?(<\/div>)/;
if (!re.test(html)) throw new Error('index.html has no <div id="cityGroups">');
writeFileSync(join(site, 'index.html'), html.replace(re, `$1\n${groups.join('\n')}\n    $2`));

const live = cities.filter((c) => c.live);
const { maps: mapCount } = writeSitemaps(site, cities);
writeFileSync(join(site, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://here.events/sitemap.xml\nSitemap: https://here.events/sitemap-index.xml\n');
const REDIRECT = '<meta name="generator" content="here.events short address">';
const targets = Object.fromEntries(live.map((c) => [c.key, url(c)]));
for (const d of readdirSync(site, { withFileTypes: true })) {
  const page = join(site, d.name, 'index.html');
  if (d.isDirectory() && !targets[d.name] && existsSync(page) && readFileSync(page, 'utf8').includes(REDIRECT)) rmSync(join(site, d.name), { recursive: true });
}
for (const c of live) {
  const to = url(c);
  mkdirSync(join(site, c.key), { recursive: true });
  writeFileSync(join(site, c.key, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${REDIRECT}
<title>${esc(c.name)} — here.events</title>
<link rel="canonical" href="${esc(to)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>
</head>
<body><p><a href="${esc(to)}">${esc(c.name)} is at ${esc(to.replace(/^https:\/\/|\/$/g, ''))}</a></p></body>
</html>
`);
}
writeFileSync(join(site, '404.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found — here.events</title>
<meta name="robots" content="noindex">
<script>
(function () {
  var to = ${JSON.stringify(targets)};
  var parts = location.pathname.split('/').filter(Boolean);
  var dest = parts.length && to[parts[0].toLowerCase()];
  if (dest) location.replace(dest + parts.slice(1).join('/') + location.search + location.hash);
})();
</script>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:48px 16px;text-align:center;background:#edf1f4;color:#141a20}@media (prefers-color-scheme:dark){body{background:#141a20;color:#edf1f4}a{color:#f08a33}}</style>
</head>
<body><p>Nothing here. <a href="https://here.events/">Pick a city on the map</a>.</p></body>
</html>
`);
console.log(`cities-static: ${cities.length} cities in the pop-up (${live.length} live), sitemap-index.xml ${mapCount} sitemaps, robots.txt, ${live.length} short-address redirects + 404.html`);
