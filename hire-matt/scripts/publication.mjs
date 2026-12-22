import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { micromark } from 'micromark';
import { parse } from 'smol-toml';
import pkg from '../package.json' with { type: 'json' };
import resume from '../src/data/resume.json' with { type: 'json' };
import { label as edition } from './roles.mjs';

export const url = 'https://matthewdeanmartin.github.io/resume/';
const repo = resume.profiles.GitHub + '/resume';
const read = (path) => readFile(new URL('../../' + path, import.meta.url), 'utf8');
const { humans, sessions } = parse(await read('data/credits.toml'));
const date = (value) => value.toISOString().slice(0, 10);
const esc = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const link = (href, title) =>
  `<a href="${esc(href.startsWith('https://') ? href : '../' + href)}">${esc(title)}</a>`;
const mastodon = new URL(resume.profiles.Mastodon);
const handle = mastodon.pathname.slice(1) + '@' + mastodon.hostname;

function releasesFrom(markdown) {
  const entries = [];
  for (const section of markdown.replaceAll('\r\n', '\n').split(/^## /m).slice(1)) {
    const [heading, ...lines] = section.split('\n');
    const match = /^\[(Unreleased|[\w.+-]+)\](?: - (\d{4}-\d\d-\d\d))?$/.exec(heading.trim());
    if (!match) throw Error('Unexpected changelog heading ' + heading);
    const [, name, day] = match;
    const body = lines
      .filter((line) => !/^\[[^\]]+\]: /.test(line))
      .join('\n')
      .trim();
    if (name === 'Unreleased' && !body) continue;
    const id = 'v' + name;
    entries.push({ name, day, id, html: micromark(body), href: url + 'changelog/#' + id });
  }
  if (entries.find((item) => item.day)?.name !== pkg.version)
    throw Error('Résumé and package versions disagree');
  return entries;
}
const entries = releasesFrom(await read('CHANGELOG.md'));
const dated = entries.filter((item) => item.day);

const pages = {
  changelog: ['Changelog', 'Résumé versions, dates and changes', changes],
  ai: ['AI credits', 'People, models, tools and sources', credits],
  colophon: ['Colophon', 'Type, data, software and publication', colophon],
};
export const paths = ['', ...Object.keys(pages).map((slug) => slug + '/')];
export const discovery = (prefix = '') => `
<link rel="author" type="text/plain" href="${prefix}humans.txt">
<link rel="profile" href="https://gmpg.org/xfn/11">
<link rel="meta" type="application/rdf+xml" title="FOAF" href="${prefix}foaf.rdf">
<link rel="alternate" type="application/atom+xml" title="Résumé changelog" href="${prefix}atom.xml">
<link rel="alternate" type="application/ld+json" title="Profile" href="${prefix}profile.json">
<link rel="alternate" type="text/plain" title="llms.txt" href="${prefix}llms.txt">
<link rel="alternate" type="text/plain" title="Full text" href="${prefix}llms-full.txt">
<link rel="blogroll" type="text/x-opml" title="Mastodon" href="${prefix}mastodon.opml">
<link rel="sitemap" type="application/xml" href="${prefix}sitemap.xml">
<link rel="me" href="${esc(mastodon.href)}">
<meta name="fediverse:creator" content="${esc(handle)}">`;

function changes() {
  return entries
    .map(
      ({ name, day, html, id }) => `
  <article class="h-entry" id="${id}">
    <h2><a class="p-name u-url u-uid" href="../changelog/#${id}">${name}</a>
    ${day ? `<time class="dt-published" datetime="${day}">${day}</time>` : ''}</h2>
    <div class="e-content">${html}</div>
  </article>`,
    )
    .join('');
}

function credits() {
  const owners = humans
    .map(
      (person) => `
    <section><h2>${link(person.url, person.name)} <time datetime="${date(person.since)}">Since ${date(person.since)}</time></h2>
    <p>${esc(person.role)}</p></section>`,
    )
    .join('');
  return (
    owners +
    `<h2>Models and tools</h2>
  <ol class="ledger">${sessions
    .toReversed()
    .map(
      (s) => `<li>
    <time datetime="${date(s.date)}">${date(s.date)}</time>
    <div><h3>${esc(s.model === 'Unknown model' ? s.tool : s.model)} <small>· ${esc(s.model === 'Unknown model' ? s.model : s.tool)}</small></h3><p>${esc(s.line)}</p></div>
    ${s.path ? link(repo + '/' + s.path, s.source) : ''}
  </li>`,
    )
    .join('')}</ol>
  <p class="note">Historical dates · Publication or commit</p>`
  );
}

function colophon() {
  const groups = {
    Résumé: [
      ['Browser console', '<code>matt.help()</code> · v1'],
      ['Edition', link('changelog/#v' + pkg.version, pkg.version)],
      ['First publication', dated.at(-1).day],
      ['Author', link(resume.profiles.GitHub, resume.name)],
      [
        'Source',
        edition +
          ' · ' +
          link('Matthew_Martin.docx', 'Word') +
          ' · ' +
          link('Matthew_Martin.pdf', 'PDF'),
      ],
      [
        'Tools and profiles',
        link(repo + '/blob/main/hire-matt/scripts/sync.py', 'Python') + ' · TOML · JSON',
      ],
      ['Credits', link('ai/', 'Models and tools') + ' · ' + link('humans.txt', 'humans.txt')],
    ],
    'Typography and artwork': [
      ['Text and headings', 'EB Garamond'],
      ['Labels and controls', 'Source Sans 3'],
      ['Icons', link('https://lucide.dev/', 'Lucide')],
      ['Original stylesheet', link('https://github.com/vincentdoerig/latex-css', 'LaTeX.css')],
      [
        'Licenses',
        link(repo + '/blob/main/LICENSE', 'CC0 1.0') +
          ' · ' +
          link('licenses.txt', 'Software and fonts'),
      ],
    ],
    'Build and publication': [
      [
        'Framework',
        'Angular ' +
          pkg.dependencies['@angular/core'] +
          ' · TypeScript ' +
          pkg.devDependencies.typescript,
      ],
      ['Toolchain', 'Node.js ' + pkg.engines.node + ' · npm ' + pkg.engines.npm],
      ['Hosting', 'GitHub Pages · Prerendered HTML'],
      ['Checks', 'Vitest · Playwright · axe · Lighthouse · kaclm · zizmor'],
      ['Source code', link(repo, 'matthewdeanmartin/resume')],
    ],
    'IndieWeb and other formats': [
      [
        'Identity',
        'h-card · rel=me · ' +
          link('foaf.rdf', 'FOAF') +
          ' · ' +
          link('profile.json', 'JSON-LD') +
          ' · ' +
          link('Matthew_Martin.vcf', 'vCard'),
      ],
      ['Résumé', 'h-resume · h-event · ' + link('resume.md', 'Markdown')],
      [
        'Feeds',
        'h-feed · h-entry · ' +
          link('atom.xml', 'Atom') +
          ' · ' +
          link('mastodon.opml', 'Mastodon OPML'),
      ],
      [
        'Discovery',
        link('sitemap.xml', 'Sitemap') +
          ' · ' +
          link('llms.txt', 'llms.txt') +
          ' · ' +
          link('llms-full.txt', 'llms-full.txt'),
      ],
    ],
  };
  return Object.entries(groups)
    .map(
      ([title, rows]) =>
        `<section><h2>${title}</h2><dl>${rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl></section>`,
    )
    .join('');
}

function render(slug, styles) {
  const [title, description, content] = pages[slug];
  const canonical = url + slug + '/';
  const nav = Object.entries(pages)
    .map(
      ([key, [label]]) =>
        `<a href="../${key}/"${key === slug ? ' aria-current="page"' : ''}>${label}</a>`,
    )
    .join('');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Matthew Martin</title>
<meta name="description" content="Matthew Martin · ${description}">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="../favicon.svg">
<meta property="og:type" content="website"><meta property="og:title" content="${title} · Matthew Martin">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}"><meta property="og:image" content="${url}preview.png">
<meta name="twitter:card" content="summary_large_image">
${discovery('../')}
<link rel="stylesheet" href="../${styles}">
</head><body class="publication">
<div class="sheet">
<nav class="tools" aria-label="Site"><a class="identity" href="../">Matthew Martin</a><div>${nav}</div></nav>
<main${slug === 'changelog' ? ' class="h-feed"' : ''}>
<h1 class="p-name">${title}</h1>
${slug === 'changelog' ? '<p class="byline"><a class="p-author h-card" href="../">Matthew Martin</a> · <a href="../atom.xml">Atom</a></p>' : ''}
${content()}
</main>
<footer><a href="../">← My résumé</a><a href="../humans.txt">humans.txt</a>${link(repo, 'Source code')}</footer>
</div></body></html>`;
}

function atom() {
  const stamp = (day) => day + 'T00:00:00Z';
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Matthew Martin · Résumé changelog</title><id>${url}changelog/</id>
<link href="${url}atom.xml" rel="self"/><link href="${url}changelog/"/>
<updated>${stamp(dated[0].day)}</updated>
<author><name>${esc(resume.name)}</name><uri>${url}</uri></author>
${dated
  .map(
    (entry) => `<entry><title>Résumé ${entry.name}</title><id>${entry.href}</id>
<link href="${entry.href}"/><updated>${stamp(entry.day)}</updated>
<content type="html">${esc(entry.html)}</content></entry>`,
  )
  .join('\n')}
</feed>`;
}

export async function publish(root, styles) {
  const save = (name, content) => writeFile(new URL(name, root), content);
  for (const path of paths.slice(1)) {
    await mkdir(new URL(path, root), { recursive: true });
    await save(path + 'index.html', render(path.slice(0, -1), styles));
  }
  await save('atom.xml', atom());
  await save(
    'humans.txt',
    `/* PEOPLE */
${humans.map((h) => [h.name, h.role, h.url].join(' · ')).join('\n')}

/* MODELS AND TOOLS */
${sessions.map((s) => [date(s.date), s.model, s.tool, s.line].join(' · ')).join('\n')}

/* SITE */
${url}ai/
${url}colophon/
${url}changelog/
`,
  );
  await save(
    'mastodon.opml',
    `<?xml version="1.0" encoding="utf-8"?>
<opml version="2.0"><head><title>Matthew Martin · Mastodon</title></head>
<body><outline type="rss" text="${esc(handle)}" xmlUrl="${esc(mastodon.href)}.rss" htmlUrl="${esc(mastodon.href)}"/></body></opml>`,
  );
  await save(
    'foaf.rdf',
    `<?xml version="1.0" encoding="utf-8"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:foaf="http://xmlns.com/foaf/0.1/">
<foaf:PersonalProfileDocument rdf:about=""><foaf:primaryTopic rdf:resource="#me"/></foaf:PersonalProfileDocument>
<foaf:Person rdf:ID="me"><foaf:name>${esc(resume.name)}</foaf:name><foaf:homepage rdf:resource="${url}"/>
${Object.values(resume.profiles)
  .map(
    (profile) =>
      `<foaf:account><foaf:OnlineAccount rdf:about="${esc(profile)}"><foaf:accountServiceHomepage rdf:resource="${new URL(profile).origin}/"/></foaf:OnlineAccount></foaf:account>`,
  )
  .join('\n')}
</foaf:Person></rdf:RDF>`,
  );
}
