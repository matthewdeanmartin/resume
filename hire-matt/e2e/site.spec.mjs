import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import resume from '../src/data/resume.json' with { type: 'json' };
import { jobs } from '../scripts/roles.mjs';

const site = 'https://matthewdeanmartin.github.io/resume/';
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('the prerendered profile, assets and local links work without JavaScript', async ({
  browser,
  baseURL,
  request,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(baseURL);
  await expect(page.locator('article')).toHaveCount(resume.jobs.length);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site);
  await expect(page.locator('main')).toContainText('Internal Opportunities at Booz Allen');
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(schema.mainEntity.jobTitle).toBe('DevOps Engineer');
  expect(schema.mainEntity.sameAs).toContain(resume.profiles.LinkedIn);
  const links = await page
    .locator('[src],[href]')
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute('src') || el.getAttribute('href')).filter(Boolean),
    );
  for (const link of new Set([
    ...links,
    'preview.png',
    'sitemap.xml',
    'llms.txt',
    'llms-full.txt',
    'robots.txt',
  ])) {
    const url = new URL(link, baseURL);
    if (url.origin !== new URL(baseURL).origin) continue;
    expect(url.pathname).toMatch(/^\/resume\//);
    const asset = await request.get(url.href);
    expect(asset.ok(), url.href).toBeTruthy();
  }
  const markdown = await (await request.get('llms-full.txt')).text();
  expect(markdown).toContain(jobs[1].bullets[0]);
  expect(markdown).not.toMatch(/AI Assistant|Slop Code|Fire Matt/);
  expect(await (await request.get('sitemap.xml')).text()).toContain('<loc>' + site + '</loc>');
  await page.close();
});

test('legacy URL and custom 404 lead home', async ({ page, baseURL }) => {
  const response = await page.goto('missing/path');
  expect(response.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('You were lookin for Matthew Martin?');
  await page.getByRole('link', { name: "He's right here" }).click();
  await expect(page).toHaveURL(baseURL);
  await page.goto('browser/');
  await expect(page).toHaveURL(baseURL);
});

test('hire, promote, exit interview, undo and reset', async ({ page }) => {
  await page.goto('./');
  const dialog = page.getByRole('dialog');
  const title = page.locator('main h3').first();
  await button(page, 'Simulator').click();
  await button(page, 'Hire Matt').click();
  await button(dialog, 'Hire Matt').click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Job title').fill('Software Engineer');
  await dialog.getByLabel('Company').fill('Acme');
  await button(dialog, 'Hire Matt').click();
  await expect(title).toHaveText('Software Engineer');
  await button(page, 'Simulator').click();
  await button(page, 'Promote').click();
  await dialog.getByLabel('New job title').selectOption({ label: 'Technical Lead' });
  await button(dialog, 'Promote Matt').click();
  await expect(title).toHaveText('Technical Lead');
  await button(page, 'Simulator').click();
  await button(page, 'Fire').click();
  await expect(dialog).toContainText('Exit interview');
  await dialog.getByLabel('Reason for firing').selectOption({ index: 1 });
  await button(dialog, 'Fire Matt').click();
  await button(page, 'Simulator').click();
  await expect(page.locator('.notice')).toContainText('Thanks for the reference.');
  await expect(button(page, 'Fire')).toBeDisabled();
  await button(page, 'Undo').click();
  await expect(button(page, 'Fire')).toBeEnabled();
  await button(page, 'Reset').click();
  await expect(title).toHaveText('DevOps Engineer');
});

test('Customize changes the bullets, downloads, shared link and printout', async ({ page }) => {
  const count = (id) =>
    resume.jobs
      .flatMap((job) => job.bullets)
      .filter((bullet) => id === 'complete' || bullet.roles.includes(id)).length;
  const bullets = page.locator('main article li');
  const choice = page.getByLabel('Customize');
  await page.goto('./');
  await expect(choice.locator('option:checked')).toHaveText('Developer and DevOps');
  await expect(bullets).toHaveCount(count(resume.defaultRole));
  await choice.selectOption({ label: 'Everything' });
  await expect(bullets).toHaveCount(count('complete'));
  await expect(page.locator('main .project')).toHaveCount(resume.projects.length);
  await choice.selectOption({ label: 'DBA' });
  await expect(bullets).toHaveCount(count('dba'));
  await expect(page).toHaveURL(/\?role=dba$/);
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
    'href',
    /Matthew_Martin_dba\.pdf$/,
  );
  await button(page, 'Share').click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(site + '?role=dba');
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(choice.locator('option:checked')).toHaveText('DBA');
  await expect(bullets).toHaveCount(count('dba'));
  await button(page, 'Simulator').click();
  await page.getByRole('slider').press('Home');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('article li:visible')).toHaveCount(count('dba'));
  await page.emulateMedia({ media: 'screen' });
  await button(page, 'Reset').click();
  await page.keyboard.press('Escape');
  await choice.selectOption({ label: 'Developer and DevOps' });
  await expect(page).toHaveURL(/\/resume\/$/);
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
    'href',
    'Matthew_Martin.pdf',
  );
});

test('the time machine controls jobs, skills and summary', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Simulator').click();
  const year = page.getByRole('slider');
  await year.press('Home');
  await expect(page.locator('main article')).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText(/Booz Allen|AWS|Python|TypeScript|2025/);
  await expect(page.locator('.summary')).toContainText('SQL Server');
  await year.fill('2015');
  await expect(page.locator('main .project')).toHaveCount(1);
  await year.fill('2024');
  await expect(page.locator('main .project')).toHaveCount(3);
  await expect(button(page, 'Promote')).toBeEnabled();
  await year.press('End');
  await expect(page.locator('main article')).toHaveCount(resume.jobs.length);
});

test('future jobs and ATS are screen-only, even after a promotion', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Simulator').click();
  await button(page, 'Promote').click();
  await button(page, 'Promote Matt').click();
  await expect(page.locator('main h3').first()).toHaveText('Senior DevOps Engineer');
  await button(page, 'Simulator').click();
  await button(page, 'Show future jobs').click();
  const first = page.locator('main article').first();
  await expect(first).toContainText('AI Assistant');
  await expect(first).toContainText('I click "Y" to approve.');
  await button(page, 'Rehire Matt').click();
  await expect(first).toContainText('Slop Code Repair Consultant');
  await expect(first).toContainText('I tell Astra to fix it.');
  const ats = button(page, 'How ATS sees my résumé');
  await ats.click();
  await ats.hover();
  await expect(ats).toHaveAttribute('aria-pressed', 'true');
  const contrast = await ats.evaluate((button) => {
    // Canvas normalizes RGB and color-mix results into the same sRGB color space.
    const ctx = document.createElement('canvas').getContext('2d');
    function luminance(color) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (channel) => {
        const x = channel / 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const style = getComputedStyle(button);
    const fg = luminance(style.color);
    const bg = luminance(style.backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await expect(page.locator('.ink').first()).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  await expect(
    page.locator('main .keyword').getByText('Python', { exact: true }).first(),
  ).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  const print = await page.locator('body').innerText();
  expect(print).not.toMatch(/AI Assistant|Slop Code|Senior DevOps|Hire Matt|time machine|ATS view/);
  expect(print).toContain(resume.jobs[0].title);
  expect(print).toContain(jobs[0].bullets[0]);
  await expect(page.locator('article:visible')).toHaveCount(resume.jobs.length);
  await page.emulateMedia({ media: 'screen' });
  await button(page, 'Reset').click();
  await expect(page.getByText('AI Assistant')).toHaveCount(0);
});

test('the clock sets the future year beyond 2027', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2032-06-01T12:00:00Z'));
  await page.goto('./');
  await button(page, 'Simulator').click();
  await button(page, 'Show future jobs').click();
  await expect(page.locator('main .period').first()).toHaveText('2032 – Current');
});

test('mobile, desktop, theme and sharing', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 900, 1024, 1366]) {
    await page.setViewportSize({ width, height: 880 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator('.controls')).toBeHidden();
    await expect(page.locator('main article').first()).toBeInViewport();
    await button(page, 'Simulator').click();
    const buttons = await page.locator('.actions button').all();
    for (const control of buttons) await expect(control).toBeInViewport();
    await page.keyboard.press('Escape');
  }
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await button(page, 'Dark mode').click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  }
  await button(page, 'Share').click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(site);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});
test('the printed page looks identical before and after changing history', async ({ page }) => {
  await page.goto('./');
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  const capture = () => page.screenshot({ fullPage: true, animations: 'disabled' });
  const original = await capture();
  await page.emulateMedia({ media: 'screen' });
  await button(page, 'Simulator').click();
  await page.getByRole('slider').press('Home');
  await button(page, 'How ATS sees my résumé').click();
  await page.emulateMedia({ media: 'print' });
  const historical = await capture();
  expect(historical.equals(original)).toBe(true);
});
test('past roles have independent promotion and firing actions', async ({ page }) => {
  await page.goto('./');
  const jobs = page.locator('main article');
  await expect(jobs.locator('.role-actions')).toHaveCount(resume.jobs.length);
  const artemis = jobs.nth(1);
  await artemis.getByRole('button', { name: /Promote/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Artemis Consulting');
  await dialog.getByLabel('New job title').selectOption({ label: 'Principal Engineer' });
  await button(dialog, 'Promote Matt').click();
  await expect(artemis.locator('h3')).toHaveText('Principal Engineer');
  await artemis.getByRole('button', { name: /Fire/ }).click();
  await dialog.getByLabel('Reason for firing').selectOption({ index: 2 });
  await button(dialog, 'Fire Matt').click();
  await expect(artemis).toContainText('Fired');
  await expect(artemis.locator('.period')).toHaveText('Sept 2019 – Oct 2024');
  await expect(jobs.first().locator('h3')).toHaveText('DevOps Engineer');
  await button(page, 'Simulator').click();
  await button(page, 'Undo').click();
  await expect(artemis).not.toContainText('Fired');
  await button(page, 'Reset').click();
  await expect(artemis.locator('h3')).toHaveText(resume.jobs[1].title);
});

test('only an explicit request leaves the static résumé', async ({ page }) => {
  const calls = [];
  page.on('request', (req) => {
    if (new URL(req.url()).port === '8787') calls.push(req.url());
  });
  await page.route('http://localhost:8787/**', (route) => route.fulfill({ body: 'Guest' }));
  await page.goto('./');
  await button(page, 'Do more').click();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: /Ask for a referral/ }).click();
  await expect(page).toHaveURL('http://localhost:8787/?intent=referral');
});
