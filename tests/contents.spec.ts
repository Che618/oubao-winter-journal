import { test, expect } from '@playwright/test';

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test(`${viewport.width}px 第一章目录隐藏第二章，保留当前章箭头和六个待更新标记`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await expect(page.locator('.book-page').nth(2)).toHaveAttribute(
      'data-page-kind',
      'contentsArt',
    );
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('全书目录');
    const contents = page.locator('.book-page[aria-hidden="false"] .artwork-contents');
    const rows = contents.locator('.contents-art-row');
    await expect(rows).toHaveCount(7);
    await expect(contents.locator('.contents-art-row:disabled')).toHaveCount(6);
    await expect(contents.locator('.contents-chapter-pending')).toHaveCount(6);
    await expect(contents.locator('.contents-chapter-arrow')).toHaveCount(1);
    await expect(contents.locator('[aria-current="page"]')).toHaveAttribute(
      'data-chapter-id',
      'chapter-01',
    );
    await expect
      .poll(() =>
        contents
          .locator('img')
          .evaluateAll((images) =>
            images.every((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await expect(page.locator('.book-stage')).toHaveCSS(
      'background-image',
      /book-contents\/scene.webp/,
    );
    expect(
      await rows.evaluateAll((buttons) =>
        buttons.map((button) => button.getAttribute('data-chapter-id')),
      ),
    ).toEqual([
      'chapter-01',
      'chapter-03',
      'chapter-04',
      'chapter-05',
      'chapter-06',
      'chapter-07',
      'chapter-08',
    ]);
    await page.screenshot({ path: `test-results/contents-art-${viewport.width}.png` });
    await contents.locator('.contents-art-row[aria-current="page"]').click();
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-page-id',
      'chapter-01-diary-art-2',
    );
    await page.getByRole('button', { name: '上一页', exact: true }).click();
    await contents.getByRole('button', { name: '从封面重新读起' }).click();
    await expect(page.getByRole('button', { name: '翻开我们的故事' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('图片慢加载时，日记文字整页不动，脚印加载后从左向右逐个出现', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/diary-footprint.webp', async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  const cover = page.locator('.page-cover .cover-writing');
  await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
  await expect(cover.locator('.cover-title-glyph')).toHaveCount(5);
  const letterDelays = await cover
    .locator('.cover-title-glyph')
    .evaluateAll((glyphs) =>
      glyphs.map((glyph) => parseFloat(getComputedStyle(glyph).animationDelay)),
    );
  expect(letterDelays).toEqual([...letterDelays].sort((a, b) => a - b));
  expect(letterDelays[4]).toBeGreaterThan(letterDelays[0]);
  await cover
    .locator('.cover-title-glyph')
    .evaluateAll((glyphs) =>
      glyphs.forEach((glyph) => glyph.getAnimations().forEach((animation) => animation.finish())),
    );
  await page.screenshot({ path: 'test-results/cover-title-glyphs.png' });
  await page.getByRole('button', { name: '翻开我们的故事' }).click();
  const diary = page.locator('.book-page[aria-hidden="false"] .diary-art-inner');
  const steps = page.locator(
    '.diary-footprints-overlay[data-diary-id="chapter-01-diary-art-1"] .diary-art-footprints img',
  );
  await expect(diary).toHaveAttribute('data-artwork-ready', 'false');
  expect(
    await steps.evaluateAll((images) =>
      images.every((image) => getComputedStyle(image).opacity === '0'),
    ),
  ).toBe(true);
  release();
  await expect(diary).toHaveAttribute('data-artwork-ready', 'true');
  await expect(steps).toHaveCount(12);
  const before = await diary.boundingBox();
  await steps.evaluateAll((images) =>
    images.forEach((image) =>
      image.getAnimations().forEach((animation) => {
        animation.pause();
        animation.currentTime = 1500;
      }),
    ),
  );
  const opacity = await steps.evaluateAll((images) =>
    images.map((image) => Number(getComputedStyle(image).opacity)),
  );
  expect(opacity[0]).toBeGreaterThan(0.7);
  expect(opacity[1]).toBeGreaterThan(0.5);
  expect(opacity.slice(2).every((value) => value === 0)).toBe(true);
  await page.screenshot({ path: 'test-results/diary-footsteps-partial.png' });
  await steps.evaluateAll((images) =>
    images.forEach((image) =>
      image.getAnimations().forEach((animation) => {
        animation.currentTime = 10000;
      }),
    ),
  );
  expect(
    await steps.evaluateAll((images) =>
      images.every((image) => Number(getComputedStyle(image).opacity) > 0.4),
    ),
  ).toBe(true);
  expect(await diary.boundingBox()).toEqual(before);
  await page.screenshot({ path: 'test-results/diary-footsteps-complete.png' });
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('全书目录');
  await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
    'data-motion-ready',
    'true',
  );
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(diary).toHaveAttribute('data-artwork-ready', 'true');
  await expect(steps.last()).toHaveCSS('opacity', '0');
});
