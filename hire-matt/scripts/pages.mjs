import { readdir, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import resume from '../src/data/resume.json' with { type: 'json' };
import { jobs as defaultJobs, projects } from './roles.mjs';

import { url, paths, publish, discovery } from './publication.mjs';
const dev = process.argv.includes('--dev');
const root = new URL(dev ? '../generated/' : '../dist/hire-matt/browser/', import.meta.url);
await mkdir(root, { recursive: true });

const file = (name) => new URL(name, root);
const save = (name, data) => writeFile(file(name), data);
const availability =
  'As of January 1, 2027, I’m only open to Internal Opportunities at Booz Allen.';
const licenses = dev ? [] : [await readFile(file('../3rdpartylicenses.txt'), 'utf8')];
for (const family of ['eb-garamond', 'source-sans-3']) {
  const path = new URL(`../node_modules/@fontsource-variable/${family}/LICENSE`, import.meta.url);
  licenses.push(family + '\n' + (await readFile(path, 'utf8')));
}
await save('licenses.txt', licenses.join('\n\n'));

let index = dev ? '' : await readFile(file('index.html'), 'utf8');
if (!dev && process.env.HIREMATT_ORIGIN) {
  const origin = new URL(process.env.HIREMATT_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== process.env.HIREMATT_ORIGIN) {
    throw Error('HIREMATT_ORIGIN must be an HTTPS origin without a trailing slash');
  }
  index = index.replace('</head>', '<meta name="hirematt" content="' + origin.origin + '"></head>');
}
if (
  !dev &&
  (!index.includes(defaultJobs[0].bullets[0]) || !index.includes('<base href="/resume/">'))
) {
  throw new Error('Expected the prerendered résumé at /resume/.');
}
const schema = {
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url,
  mainEntity: {
    '@type': 'Person',
    name: resume.name,
    url,
    jobTitle: resume.jobs[0].title,
    worksFor: { '@type': 'Organization', name: resume.jobs[0].company },
    description: resume.summary + ' ' + availability,
    sameAs: Object.values(resume.profiles),
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'University of Akron' },
    knowsAbout: ['AWS', 'Python', 'TypeScript', 'DevOps', 'SQL Server'],
  },
};
const stylesheet = dev ? 'styles.css' : index.match(/href="(styles-[^"]+\.css)"/)?.[1];
if (!stylesheet) throw Error('Missing site stylesheet');
await publish(root, stylesheet);
await save('profile.json', JSON.stringify(schema, null, 2));
if (!dev) {
  const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
  const fonts = (await readdir(file('media')))
    .filter((name) => name.endsWith('.woff2'))
    .map(
      (name) => `<link rel="preload" as="font" href="media/${name}" type="font/woff2" crossorigin>`,
    )
    .join('');
  await save(
    'index.html',
    index
      // Some microformats readers take a relative <base> as the document URL.
      // The deployed HTML already lives at the base of the project.
      .replace('<base href="/resume/">', fonts)
      .replace(
        '</head>',
        () => discovery() + '<script type="application/ld+json">' + json + '</script></head>',
      ),
  );
  await rm(file('index.csr.html'), { force: true });
  await mkdir(file('browser'), { recursive: true });
  await save(
    'browser/index.html',
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Matthew Martin — Résumé</title><link rel="canonical" href="${url}">
<meta http-equiv="refresh" content="0;url=/resume/"></head>
<body><a href="/resume/">Matthew Martin’s résumé</a></body></html>`,
  );
}
await save(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${url}${path}</loc></url>`).join('\n')}
</urlset>
`,
);
await save(
  'robots.txt',
  `User-agent: *
Allow: /resume/
Sitemap: ${url}sitemap.xml
`,
);
const profiles = Object.entries(resume.profiles)
  .map(([label, link]) => `- [${label}](${link})`)
  .join('\n');
const intro = `# ${resume.name}

> ${resume.summary} ${availability}`;
await save(
  'llms.txt',
  `${intro}

## Résumé

- [Full text](${url}llms-full.txt)
- [Markdown](${url}resume.md)
- [PDF](${url}Matthew_Martin.pdf)
- [Word](${url}Matthew_Martin.docx)
- [Interactive résumé](${url}) — career simulation

## Site

- [AI credits](${url}ai/)
- [Colophon](${url}colophon/)
- [Changelog](${url}changelog/)
- [Profile](${url}profile.json)

## Profiles

${profiles}
`,
);
const jobs = defaultJobs
  .map(
    (job) => `### ${job.title}, ${job.company} (${job.startText} – ${job.endText ?? 'Current'})

${job.bullets.map((line) => '- ' + line).join('\n')}`,
  )
  .join('\n\n');
const full = `${intro}

## Professional Experience

${jobs}

## ${projects[0].group}

${projects.map((p) => `- [${p.name}](${p.url}) — ${p.description}`).join('\n')}

## Education

${resume.education}

${resume.clearance}

## Profiles

${profiles}
`;
await save('resume.md', full);
await save('llms-full.txt', full);
