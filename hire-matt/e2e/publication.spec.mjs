import { test, expect } from '@playwright/test';
import { mf2 } from 'microformats-parser';
import { readFile } from 'node:fs/promises';
import { parse } from 'smol-toml';
import AxeBuilder from '@axe-core/playwright';
import resume from '../src/data/resume.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };

const site = 'https://matthewdeanmartin.github.io/resume/';
const credits = parse(await readFile(new URL('../../data/credits.toml', import.meta.url), 'utf8'));

function checkResume(html) {
  const { items, rels } = mf2(html, { baseUrl: site });
  expect(items).toHaveLength(1);
  expect(items[0].type).toEqual(['h-resume']);
  const { experience, contact, education, skill, summary, name } = items[0].properties;
  expect(name).toEqual([resume.name]);
  expect(summary).toEqual([resume.summary]);
  expect(contact[0].type).toEqual(['h-card']);
  expect(contact[0].properties.uid).toEqual([site]);
  expect(contact[0].properties.email).toEqual(['mailto:' + resume.email]);
  expect(rels.me.sort()).toEqual(Object.values(resume.profiles).sort());
  expect(experience).toHaveLength(resume.jobs.length);
  for (const [i, job] of resume.jobs.entries()) {
    const event = experience[i];
    expect(event.type).toEqual(['h-event']);
    expect(event.properties.name).toEqual([job.title]);
    expect(event.properties.start).toEqual([String(job.start)]);
    expect(event.properties.end).toEqual(job.end === null ? undefined : [String(job.end)]);
    expect(event.properties.location[0].properties.org).toEqual([job.company]);
  }
  expect(skill).toEqual(expect.arrayContaining(['Python', 'AWS', 'SQL Server']));
  expect(education[0].properties.location[0].properties.name).toEqual(['University of Akron']);
}

test('the public h-resume stays factual during simulations', async ({ request, page }) => {
  checkResume(await (await request.get('./')).text());
  await page.goto('./');
  await page.getByRole('button', { name: 'Simulator' }).click();
  await page.getByRole('button', { name: 'Show future jobs' }).click();
  await page.getByRole('button', { name: 'Rehire Matt' }).click();
  await page.getByRole('button', { name: 'How ATS sees my résumé' }).click();
  await expect(page.locator('main')).toContainText('Slop Code Repair Consultant');
  checkResume(await page.content());
});

test('the changelog feed matches the résumé versions and Atom', async ({ request, page }) => {
  const html = await (await request.get('changelog/')).text();
  const { items, rels } = mf2(html, { baseUrl: site + 'changelog/' });
  expect(items[0].type).toEqual(['h-feed']);
  expect(rels.alternate).toContain(site + 'atom.xml');
  const entries = items[0].children.filter((e) => e.properties.published);
  expect(entries[0].properties.name).toEqual([pkg.version]);
  expect(entries.map((e) => [e.properties.name[0], e.properties.published[0]])).toEqual(
    expect.arrayContaining([
      ['1.0.0', '2024-11-11'],
      ['2.0.0', '2026-12-21'],
    ]),
  );
  const xml = await (await request.get('atom.xml')).text();
  const ids = await page.evaluate(
    (text) =>
      Array.from(
        new DOMParser().parseFromString(text, 'application/xml').querySelectorAll('entry id'),
        (node) => node.textContent,
      ),
    xml,
  );
  expect(ids).toEqual(entries.map((e) => e.properties.uid[0]));
  for (const entry of entries) {
    expect(entry.type).toEqual(['h-entry']);
    expect(entry.properties.content[0].value).toBeTruthy();
    expect(entry.properties.uid[0]).toBe(site + 'changelog/#v' + entry.properties.name[0]);
  }
});

test('the credits and humans.txt share the public ledger', async ({ request }) => {
  const humans = await (await request.get('humans.txt')).text();
  const ai = await (await request.get('ai/')).text();
  for (const s of credits.sessions) {
    for (const value of [s.model, s.tool, s.line, s.date.toISOString().slice(0, 10)]) {
      expect(humans).toContain(value);
      expect(ai).toContain(
        value
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;')
          .replaceAll('"', '&quot;'),
      );
    }
  }
  expect(credits.sessions.map((s) => s.model)).toEqual(
    expect.arrayContaining(['Claude Opus 5', 'Claude Opus 5.5', 'GPT-6']),
  );
  expect(humans).not.toMatch(/session_|noreply@/);
});

test('discovery documents and static pages without scripts', async ({
  browser,
  request,
  baseURL,
}) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 850 },
  });
  const sitemap = await (await request.get('sitemap.xml')).text();
  for (const file of ['sitemap.xml', 'foaf.rdf', 'mastodon.opml', 'atom.xml']) {
    const text = await (await request.get(file)).text();
    expect(
      await page.evaluate(
        (text) =>
          new DOMParser().parseFromString(text, 'application/xml').querySelector('parsererror')
            ?.textContent ?? null,
        text,
      ),
      file,
    ).toBeNull();
  }
  const profile = await (await request.get('profile.json')).json();
  expect(profile.mainEntity.sameAs).toContain(resume.profiles.Mastodon);
  const checked = new Set();
  for (const slug of ['ai', 'colophon', 'changelog']) {
    await page.goto(baseURL + slug);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site + slug + '/');
    expect(sitemap).toContain('<loc>' + site + slug + '/</loc>');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const urls = await page.locator('[href]').evaluateAll((els) => els.map((el) => el.href));
    for (const href of urls) {
      if (!href.startsWith(new URL(baseURL).origin) || checked.has(href)) continue;
      checked.add(href);
      expect(href).toMatch(new RegExp('^' + baseURL));
      expect((await request.get(href)).status(), href).toBe(200);
    }
  }
  await page.close();
});

test('accessible publication pages', async ({ page }) => {
  for (const path of ['ai/', 'changelog/', 'colophon/']) {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      path,
    ).toEqual([]);
  }
});
