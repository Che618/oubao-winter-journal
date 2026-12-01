import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';

async function pauseIntro(page: Page, time: number) {
  await page.locator('.cover-writing').evaluate((cover, currentTime) => {
    cover.getAnimations({ subtree: true }).forEach((animation) => {
      animation.pause();
      animation.currentTime = currentTime;
    });
  }, time);
}

async function bluePixels(buffer: Buffer) {
  const { data } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let count = 0;
  for (let i = 0; i < data.length; i += 3) {
    if (data[i + 2] - data[i] > 30 && data[i + 1] - data[i] > 15) count++;
  }
  return count;
}

test('首页先无字，加载遮罩撤下后五个原字依次蹦出，回封面重播', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/screen/scene-edge.webp', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    const cover = page.locator('.page-cover .cover-writing');
    const title = cover.locator('.cover-writing-title');
    const glyphs = cover.locator('.cover-title-glyph');
    await expect(page.locator('#startup-cover')).toBeVisible();
    await expect(cover).toHaveAttribute('data-artwork-ready', 'false');
    // Longer than the first glyph delay: the intro must not run under the startup cover.
    await page.waitForTimeout(900);
    await expect(cover).toHaveAttribute('data-artwork-ready', 'false');
    expect(await bluePixels(await title.screenshot())).toBe(0);

    release();
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
    await pauseIntro(page, 0);
    await expect(glyphs).toHaveCount(5);
    expect(await bluePixels(await title.screenshot())).toBe(0);
    await page.screenshot({ path: 'test-results/cover-intro-blank.png' });
    const delays = await glyphs.evaluateAll((images) =>
      images.map((image) => parseFloat(getComputedStyle(image).animationDelay)),
    );
    expect(delays[0]).toBeGreaterThanOrEqual(0.5);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    let previousInk = 0;
    for (let index = 0; index < 5; index++) {
      await pauseIntro(page, 850 + index * 320);
      const opacity = await glyphs.evaluateAll((images) =>
        images.map((image) => Number(getComputedStyle(image).opacity)),
      );
      expect(opacity.slice(0, index + 1).every((value) => value > 0.8)).toBe(true);
      expect(opacity.slice(index + 1).every((value) => value === 0)).toBe(true);
      const ink = await bluePixels(await title.screenshot());
      expect(ink).toBeGreaterThan(previousInk + 20);
      previousInk = ink;
      await expect(cover.locator('.cover-writing-subtitle')).toHaveCSS('opacity', '0');
      await expect(cover.locator('.cover-writing-invitation')).toHaveCSS('opacity', '0');
      if (index === 1) await page.screenshot({ path: 'test-results/cover-intro-partial.png' });
    }
    await pauseIntro(page, 4000);
    await expect(cover.locator('.cover-writing-subtitle')).toHaveCSS('opacity', '1');
    await expect(cover.locator('.cover-writing-invitation')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: 'test-results/cover-intro-complete.png' });

    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
    await page.getByRole('button', { name: '上一页', exact: true }).click();
    await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
    await pauseIntro(page, 0);
    expect(await bluePixels(await title.screenshot())).toBe(0);
    await page.getByRole('button', { name: '装饰动效' }).click();
    for (const glyph of await glyphs.all()) await expect(glyph).toHaveCSS('opacity', '1');
    await expect(cover.locator('.cover-writing-invitation')).toHaveCSS('opacity', '1');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const glyph of await glyphs.all()) await expect(glyph).toHaveCSS('opacity', '1');
  } finally {
    release();
  }
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1440, height: 1000 },
]) {
  test(`${viewport.width}px 静态首页和交互书本场景等大对齐`, async ({ page }) => {
    await page.setViewportSize(viewport);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/screen/scene-edge.webp', async (route) => {
      await gate;
      await route.continue();
    });
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.locator('.flip-engine[data-ready="true"]').waitFor();
      const startup = await page.locator('#startup-cover img').boundingBox();
      const book = await page.locator('.book-stage').boundingBox();
      expect(startup).not.toBeNull();
      expect(book).not.toBeNull();
      for (const key of ['x', 'y', 'width', 'height'] as const)
        expect(startup![key]).toBeCloseTo(book![key], 1);
      release();
      await expect(page.locator('#startup-cover')).toHaveCount(0);
      expect(await page.locator('.book-stage').boundingBox()).toEqual(book);
    } finally {
      release();
    }
  });
}
