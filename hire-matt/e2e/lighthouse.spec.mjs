import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import lighthouse from 'lighthouse';

test('Lighthouse mobile quality gates', async ({ playwright, baseURL }, info) => {
  test.setTimeout(90000);
  const profile = info.outputPath('lighthouse');
  const context = await playwright.chromium.launchPersistentContext(profile, {
    args: ['--remote-debugging-port=0'],
  });
  try {
    const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n');
    const { lhr } = await lighthouse(baseURL, {
      port: Number(port),
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'seo'],
    });
    for (const [name, category] of Object.entries(lhr.categories)) {
      console.log(name, category.score);
      expect.soft(category.score, name).toBeGreaterThanOrEqual(name === 'performance' ? 0.8 : 0.95);
    }
  } finally {
    await context.close();
  }
});
