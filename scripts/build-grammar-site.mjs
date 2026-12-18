#!/usr/bin/env node
// Builds the public JLPT grammar website from content/n5..n1.json: an index, one page per level
// and one page per grammar point, plus a sitemap. Plain HTML and CSS, no dependencies.
//
//   node scripts/build-grammar-site.mjs [outDir]
//
// SITE_URL sets the address the site is served at (for canonical links and the sitemap).
// Links between pages are relative, so the output works from any folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist-grammar'));
const SITE_URL = (process.env.SITE_URL ?? 'https://theoleone10.github.io/kaeru/grammar/').replace(/\/?$/, '/');
const APP_STORE_URL = 'https://apps.apple.com/app/id6821724249';
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const LEVEL_COLOR = { N5: '#3FA34D', N4: '#2A9D8F', N3: '#2F7FC1', N2: '#8E5BB5', N1: '#D9663D' };
const LEVEL_BLURB = {
  N5: 'The basics: です, particles, verb forms and the sentence patterns every beginner needs.',
  N4: 'Everyday grammar for plans, permission, giving and receiving, and simple conditionals.',
  N3: 'The bridge to natural Japanese: nuance, reported speech, and the grammar of conversation.',
  N2: 'Grammar for news, work and essays: formal connectors, emphasis and fine shades of meaning.',
  N1: 'Advanced and literary grammar for formal writing, speeches and native-level reading.',
};

// ---------- content ----------

const points = [];
for (const level of LEVELS) {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${level.toLowerCase()}.json`), 'utf8'));
  for (const p of file.points) points.push(p);
}
const byId = new Map(points.map((p) => [p.id, p]));
const byLevel = Object.fromEntries(LEVELS.map((l) => [l, points.filter((p) => p.level === l)]));

/** n5-desu → "n5/desu/" (relative to the site root). */
function pointPath(p) {
  const prefix = `${p.level.toLowerCase()}-`;
  return `${p.level.toLowerCase()}/${p.id.startsWith(prefix) ? p.id.slice(prefix.length) : p.id}/`;
}

// ---------- html helpers ----------

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Plain text with *emphasis*. */
function inline(s) {
  return esc(s).replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
}

function paragraphs(s) {
  return s
    .split(/\n\s*\n/)
    .map((para) => `<p>${inline(para.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

/** "{漢字|かんじ}です" → ruby markup. */
function furigana(s) {
  let out = '';
  let last = 0;
  for (const m of s.matchAll(/\{([^|{}]+)\|([^|{}]+)\}/g)) {
    out += esc(s.slice(last, m.index));
    out += `<ruby>${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>`;
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}

function plain(s) {
  return s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
}

function clip(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 20))}…`;
}

const CSS = `
:root{--bg:#F4F5F9;--card:#fff;--text:#1B1F33;--muted:#5B6178;--border:#E1E4EE;--accent:#3D4FA8;--soft:#E4E8F7}
@media (prefers-color-scheme:dark){:root{--bg:#10131F;--card:#1A1E2E;--text:#ECEEF6;--muted:#A3A9C0;--border:#2A2F44;--accent:#9CB0FF;--soft:#262C4A}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif}
a{color:var(--accent)}
main,header,footer{max-width:760px;margin:0 auto;padding:0 20px}
header{padding-top:20px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
header a.home{font-weight:800;text-decoration:none;color:var(--text);font-size:18px}
nav.levels{display:flex;gap:6px;margin-left:auto}
nav.levels a{text-decoration:none;color:#fff;font-weight:700;font-size:14px;padding:3px 10px;border-radius:999px}
h1{font-size:34px;line-height:1.25;margin:28px 0 6px}
h1 .jp{font-size:44px}
h2{font-size:21px;margin:32px 0 10px}
.meaning{font-size:20px;color:var(--muted);margin:0 0 18px}
.badge{display:inline-block;color:#fff;font-weight:800;font-size:13px;padding:2px 10px;border-radius:999px;vertical-align:middle}
.card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px 20px;margin:12px 0}
.structure{list-style:none;padding:0;margin:0}
.structure li{font-weight:600;padding:4px 0}
ul.notes li{margin:6px 0}
.example{border-left:4px solid var(--line,var(--accent));padding:6px 14px;margin:14px 0}
.example .ja{font-size:22px;line-height:2}
.example .en{color:var(--muted)}
rt{font-size:.5em;color:var(--muted)}
.points{list-style:none;padding:0;margin:0}
.points li{border-bottom:1px solid var(--border)}
.points a{display:flex;gap:14px;align-items:baseline;padding:10px 2px;text-decoration:none;color:var(--text)}
.points .t{font-weight:700;font-size:19px;min-width:9em}
.points .m{color:var(--muted)}
.cta{background:var(--soft);border-radius:16px;padding:18px 20px;margin:32px 0}
.cta a.button{display:inline-block;background:#3D4FA8;color:#fff;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:12px;margin-top:8px}
.pager{display:flex;justify-content:space-between;gap:12px;margin:28px 0}
.levelgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.levelgrid a{text-decoration:none;color:var(--text)}
footer{color:var(--muted);font-size:14px;padding-bottom:40px}
@media (max-width:520px){h1{font-size:28px}h1 .jp{font-size:36px}.points a{flex-direction:column;gap:0}.points .t{min-width:0}}
`;

function page({ rel, title, description, canonical, body, jsonLd }) {
  const levelNav = LEVELS.map((l) => `<a href="${rel}${l.toLowerCase()}/" style="background:${LEVEL_COLOR[l]}">${l}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta name="apple-itunes-app" content="app-id=6821724249">
<style>${CSS}</style>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<header><a class="home" href="${rel}">Kaeru JLPT grammar</a><nav class="levels">${levelNav}</nav></header>
<main>
${body}
</main>
<footer>
<p>Grammar explanations from <a href="${APP_STORE_URL}">Kaeru</a>, a free app for learning all 421 JLPT grammar points from N5 to N1 with spaced repetition. JLPT is a registered trademark of the Japan Foundation and JEES, who are not connected with Kaeru.</p>
</footer>
</body>
</html>
`;
}

function cta(level) {
  return `<div class="cta"><strong>Learn ${level ? `${level} grammar` : 'JLPT grammar'} with Kaeru.</strong> One grammar point a day, typed reviews that come back just before you forget, and a metro map of your progress from N5 to N1. Free, works offline, no account needed.<br><a class="button" href="${APP_STORE_URL}">Get Kaeru on the App Store</a></div>`;
}

function pointList(rel, list) {
  return `<ul class="points">${list
    .map((p) => `<li><a href="${rel}${pointPath(p)}"><span class="t" lang="ja">${esc(p.title)}</span><span class="m">${inline(p.meaning)}</span></a></li>`)
    .join('')}</ul>`;
}

// ---------- pages ----------

const files = new Map();
const urls = [];

function emit(relPath, html) {
  files.set(path.join(relPath, 'index.html'), html);
  urls.push(SITE_URL + relPath.split(path.sep).filter(Boolean).join('/') + (relPath ? '/' : ''));
}

emit(
  '',
  page({
    rel: './',
    title: 'JLPT Grammar List N5 to N1: All 421 Points Explained | Kaeru',
    description: 'Every JLPT grammar point from N5 to N1, each with its meaning, structure, nuances, common mistakes and example sentences with furigana.',
    canonical: SITE_URL,
    body: `<h1>JLPT grammar from N5 to N1</h1>
<p class="meaning">All ${points.length} grammar points, each with its structure, nuances, common mistakes and example sentences with furigana.</p>
<div class="levelgrid">${LEVELS.map(
      (l) => `<a class="card" href="./${l.toLowerCase()}/"><span class="badge" style="background:${LEVEL_COLOR[l]}">${l}</span> <strong>${byLevel[l].length} grammar points</strong><br><span style="color:var(--muted)">${esc(LEVEL_BLURB[l])}</span></a>`,
    ).join('')}</div>
${cta(null)}`,
  }),
);

for (const level of LEVELS) {
  const list = byLevel[level];
  emit(
    level.toLowerCase(),
    page({
      rel: '../',
      title: `JLPT ${level} Grammar List: All ${list.length} Points with Examples | Kaeru`,
      description: `All ${list.length} JLPT ${level} grammar points with meanings, structures and example sentences. ${LEVEL_BLURB[level]}`,
      canonical: `${SITE_URL}${level.toLowerCase()}/`,
      body: `<h1><span class="badge" style="background:${LEVEL_COLOR[level]}">${level}</span> JLPT ${level} grammar</h1>
<p class="meaning">${esc(LEVEL_BLURB[level])} ${list.length} points, in the order Kaeru teaches them.</p>
${pointList('../', list)}
${cta(level)}`,
    }),
  );
}

for (const level of LEVELS) {
  const list = byLevel[level];
  list.forEach((p, i) => {
    const rel = '../../';
    const color = LEVEL_COLOR[p.level];
    const title = `${p.title} (${plain(p.meaning)}): JLPT ${p.level} Grammar | Kaeru`;
    const description = clip(`${p.title}: ${plain(p.meaning)}. ${plain(p.explanation.split(/\n\s*\n/)[0])}`, 158);
    const related = (p.related_ids ?? []).map((id) => byId.get(id)).filter(Boolean);
    const prev = list[i - 1];
    const next = list[i + 1];
    const examples = (p.examples ?? [])
      .map((e) => `<div class="example"><div class="ja" lang="ja">${furigana(e.furigana ?? e.japanese)}</div><div class="en">${esc(e.english)}</div></div>`)
      .join('\n');
    const body = `<div style="--line:${color}">
<p style="margin:24px 0 0"><a href="${rel}${p.level.toLowerCase()}/"><span class="badge" style="background:${color}">${p.level}</span></a> grammar point ${i + 1} of ${list.length}</p>
<h1><span class="jp" lang="ja">${esc(p.title)}</span></h1>
<p class="meaning">${inline(p.meaning)}</p>
<div class="card"><strong>Structure</strong><ul class="structure" lang="ja">${p.structure.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>${p.formality ? `<div style="color:var(--muted);margin-top:6px">Formality: ${esc(p.formality)}</div>` : ''}</div>
<h2>Explanation</h2>
${paragraphs(p.explanation)}
${examples ? `<h2>Examples</h2>\n${examples}` : ''}
${p.nuances?.length ? `<h2>Nuances</h2><ul class="notes">${p.nuances.map((n) => `<li>${inline(n)}</li>`).join('')}</ul>` : ''}
${p.common_mistakes?.length ? `<h2>Common mistakes</h2><ul class="notes">${p.common_mistakes.map((n) => `<li>${inline(n)}</li>`).join('')}</ul>` : ''}
${related.length ? `<h2>Related grammar</h2>${pointList(rel, related)}` : ''}
${cta(p.level)}
<div class="pager">${prev ? `<a href="${rel}${pointPath(prev)}">← <span lang="ja">${esc(prev.title)}</span></a>` : '<span></span>'}${next ? `<a href="${rel}${pointPath(next)}"><span lang="ja">${esc(next.title)}</span> →</a>` : '<span></span>'}</div>
</div>`;
    emit(
      pointPath(p).replace(/\/$/, ''),
      page({
        rel,
        title,
        description,
        canonical: SITE_URL + pointPath(p),
        body,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'LearningResource',
          name: `${p.title}: ${plain(p.meaning)}`,
          description,
          inLanguage: ['en', 'ja'],
          educationalLevel: `JLPT ${p.level}`,
          learningResourceType: 'Grammar explanation',
          url: SITE_URL + pointPath(p),
          isAccessibleForFree: true,
        },
      }),
    );
  });
}

// ---------- write ----------

fs.rmSync(OUT, { recursive: true, force: true });
for (const [rel, html] of files) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`,
);
console.log(`Wrote ${files.size} pages (${points.length} grammar points) and sitemap.xml to ${OUT}`);
