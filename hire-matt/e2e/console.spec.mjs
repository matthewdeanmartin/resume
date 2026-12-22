import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => window.matt?.version === 1);
});

test('console and résumé share appearance, history and decisions', async ({ page }) => {
  const first = page.locator('main article').first();
  await page.evaluate(() => {
    matt.help();
    matt.darkMode();
    matt.year(1998);
  });
  await expect(page.locator('app-root')).toHaveClass(/dark/);
  await expect(first).toContainText('Prince William County');
  expect(await page.evaluate(() => matt.jobs(2025)[0].company)).toBe('Booz Allen');
  expect(await page.evaluate(() => matt.status().year)).toBe(1998);
  await page.evaluate(() => {
    matt.today();
    matt.lightMode();
    matt.ats(true);
    matt.promote(0, 'Technical Lead');
  });
  await expect(first.locator('h3')).toHaveText('Technical Lead');
  await expect(page.locator('main')).toHaveClass(/redacted/);
  await page.evaluate(() => matt.simulator());
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(first.locator('h3')).toHaveText('DevOps Engineer');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    matt.ats(false);
    matt.fire(1);
  });
  await expect(page.getByRole('dialog')).toContainText('Artemis Consulting');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    matt.hire('Architect', 'Example');
    matt.fire(0, matt.reasons()[0]);
  });
  await expect(first).toContainText('Fired');
  await page.evaluate(() => {
    matt.future();
    matt.rehire();
    matt.rehire();
  });
  await expect(first).toContainText('Slop Code Repair Consultant');
  await page.evaluate(() => {
    matt.undo();
  });
  await expect(first).toContainText('AI Assistant');
  await page.evaluate(() => {
    matt.reset();
    matt.share();
  });
  await expect(page.getByRole('dialog')).toContainText('Share my résumé');
});

test('read-only snapshots, validation and factual Markdown', async ({ page, request }) => {
  await page.evaluate(() => {
    matt.jobs()[0].bullets.length = 0;
    matt.resume().jobs.length = 0;
  });
  expect(await page.evaluate(() => matt.resume().jobs.length)).toBe(9);
  await expect(page.evaluate(() => matt.year(1800))).rejects.toThrow(/Year/);
  await expect(page.evaluate(() => matt.fire(100))).rejects.toThrow(/index/);
  await page.evaluate(() => matt.rehire());
  const original = await (await request.get('resume.md')).text();
  expect(await page.evaluate(() => matt.markdown())).toBe(original);
  expect(original).not.toContain('Slop Code');
  for (const download of [
    () => page.getByRole('link', { name: 'Download Markdown' }).click(),
    () => page.evaluate(() => matt.download('markdown')),
  ]) {
    const [file] = await Promise.all([page.waitForEvent('download'), download()]);
    expect(file.suggestedFilename()).toMatch(/\.md$/);
    expect(await readFile(await file.path(), 'utf8')).toBe(original);
  }
});
