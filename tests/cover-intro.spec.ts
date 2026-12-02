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

test('首屏 LOGO 自动翻开，合影先显现，再出现原字，回封面重播', async ({ page }) => {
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
    await expect(page.locator('.startup-full')).toHaveAttribute('src', /homepage-logo.webp$/);
    await expect(cover).toHaveAttribute('data-artwork-ready', 'false');
    // Longer than the first glyph delay: the intro must not run under the startup cover.
    await page.waitForTimeout(900);
    await expect(cover).toHaveAttribute('data-artwork-ready', 'false');
    expect(
      await glyphs.evaluateAll((images) =>
        images.every((image) => getComputedStyle(image).opacity === '0'),
      ),
    ).toBe(true);
    await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '0');
    await page.screenshot({ path: 'test-results/cover-intro-logo.png' });

    release();
    await expect(page.locator('#startup-cover')).toHaveClass('is-opening');
    await expect(cover).toHaveAttribute('data-artwork-ready', 'false');
    await page.locator('.startup-leaf').evaluate((leaf) => {
      leaf.getAnimations().forEach((animation) => {
        animation.pause();
        animation.currentTime = 350;
      });
    });
    await page.screenshot({ path: 'test-results/cover-intro-page-turn.png' });
    await page.locator('.startup-leaf').evaluate((leaf) => {
      leaf.getAnimations().forEach((animation) => animation.finish());
    });
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
    await pauseIntro(page, 0);
    await expect(glyphs).toHaveCount(5);
    await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '0');
    expect(await bluePixels(await title.screenshot())).toBe(0);
    await page.screenshot({ path: 'test-results/cover-intro-blank.png' });
    await pauseIntro(page, 1300);
    await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '1');
    expect(await bluePixels(await title.screenshot())).toBe(0);
    await page.screenshot({ path: 'test-results/cover-intro-photo.png' });
    const delays = await glyphs.evaluateAll((images) =>
      images.map((image) => parseFloat(getComputedStyle(image).animationDelay)),
    );
    expect(delays[0]).toBeGreaterThanOrEqual(1.3);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    let previousInk = 0;
    for (let index = 0; index < 5; index++) {
      await pauseIntro(page, 1800 + index * 320);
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
    await pauseIntro(page, 5000);
    await expect(cover.locator('.cover-writing-subtitle')).toHaveCSS('opacity', '1');
    await expect(cover.locator('.cover-writing-invitation')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: 'test-results/cover-intro-complete.png' });

    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
    await page.getByRole('button', { name: '上一页', exact: true }).click();
    await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
    await pauseIntro(page, 0);
    expect(await bluePixels(await title.screenshot())).toBe(0);
    await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '0');
    await page.getByRole('button', { name: '装饰动效' }).click();
    for (const glyph of await glyphs.all()) await expect(glyph).toHaveCSS('opacity', '1');
    await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '1');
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
      const startup = await page.locator('.startup-scene').boundingBox();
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

test('慢加载合影时保留 LOGO，减少动态时直接显示完整封面', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/cover-photo.webp', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await expect(page.locator('.startup-full')).toBeVisible();
    await expect(page.locator('.cover-writing')).toHaveAttribute('data-artwork-ready', 'false');
    release();
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    await expect(page.locator('.cover-writing')).toHaveAttribute('data-artwork-ready', 'true');
    await expect(page.locator('.cover-photo')).toHaveCSS('opacity', '1');
    await expect(page.locator('.cover-title-glyph').first()).toHaveCSS('opacity', '1');
    await expect(page.locator('.cover-writing-invitation')).toHaveCSS('opacity', '1');
  } finally {
    release();
  }
});
