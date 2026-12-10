import { test, expect, type Page } from '@playwright/test';

async function openEnding(page: Page) {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '江边悄悄话', exact: true })
    .click();
  return page.locator('.book-page[aria-hidden="false"] .ending-artwork');
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test(`${viewport.width}px 原画章末六个图层比例不变，全部在一页内，减少动态时直接完整显示`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const ending = await openEnding(page);
    await expect(ending).toHaveAttribute('data-artwork-ready', 'true');
    await expect(ending.locator('.ending-art-layer')).toHaveCount(6);
    // Font/layout completion can recreate the book after its first ready frame.
    // Wait for the actual static presentation before taking one geometry snapshot.
    for (const layer of await ending.locator('.ending-art-layer').all()) {
      await expect(layer).toHaveCSS('opacity', '1');
    }
    const layers = await ending.locator('.ending-art-layer').evaluateAll((images) =>
      images.map((image) => {
        const el = image as HTMLImageElement;
        const bounds = el.getBoundingClientRect();
        return {
          top: bounds.top,
          left: bounds.left,
          right: bounds.right,
          bottom: bounds.bottom,
          ratio: bounds.width / bounds.height,
          original: el.naturalWidth / el.naturalHeight,
          opacity: getComputedStyle(el).opacity,
          animations: el.getAnimations().length,
        };
      }),
    );
    for (const layer of layers) {
      expect(layer.top).toBeGreaterThanOrEqual(0);
      expect(layer.left).toBeGreaterThanOrEqual(0);
      expect(layer.right).toBeLessThanOrEqual(viewport.width);
      expect(layer.bottom).toBeLessThanOrEqual(viewport.height);
      expect(layer.ratio).toBeCloseTo(layer.original, 1);
      expect(layer.opacity).toBe('1');
      expect(layer.animations).toBe(0);
    }
    await expect(page.locator('.book-stage')).toHaveCSS('background-image', /ending\/scene.webp/);
    await expect(ending.locator('..')).toHaveCSS('background-image', /ending\/paper.webp/);
    await expect(
      ending.locator('..').locator('.page-footer, .page-corner, .scroll-hint'),
    ).toHaveCount(0);
    await page.screenshot({ path: `test-results/ending-art-${viewport.width}.png` });
  });
}

test('章末等待图片加载，先后渐显两段原字图，最后轻晃提示语，离页后重播', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/ending/story.webp', async (route) => {
    await gate;
    await route.continue();
  });
  const ending = await openEnding(page);
  await expect(ending).toHaveAttribute('data-artwork-ready', 'false');
  const copy = ending.locator('.ending-art-layer:not([data-animation="static"])');
  await expect(copy).toHaveCount(3);
  for (const layer of await copy.all()) await expect(layer).toHaveCSS('opacity', '0');
  release();
  await expect(ending).toHaveAttribute('data-artwork-ready', 'true');
  const time = async (milliseconds: number) =>
    copy.evaluateAll(
      (images, ms) =>
        images.forEach((image) =>
          image.getAnimations().forEach((animation) => {
            animation.pause();
            animation.currentTime = ms;
          }),
        ),
      milliseconds,
    );
  const opacities = () =>
    copy.evaluateAll((images) => images.map((image) => Number(getComputedStyle(image).opacity)));
  await time(1100);
  let opacity = await opacities();
  expect(opacity[0]).toBeGreaterThan(0.5);
  expect(opacity.slice(1)).toEqual([0, 0]);
  await page.screenshot({ path: 'test-results/ending-first-reveal.png' });
  await time(2400);
  opacity = await opacities();
  expect(opacity[0]).toBe(1);
  expect(opacity[1]).toBeGreaterThan(0.5);
  expect(opacity[2]).toBe(0);
  await time(5000);
  expect(await opacities()).toEqual([1, 1, 1]);
  const promise = copy.last();
  const transform = await promise.evaluate((image) => getComputedStyle(image).transform);
  await time(6500);
  expect(await promise.evaluate((image) => getComputedStyle(image).transform)).not.toBe(transform);
  await page.screenshot({ path: 'test-results/ending-all-revealed.png' });
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
    'data-page-kind',
    'backCover',
  );
  await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
    'data-motion-ready',
    'true',
  );
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(ending).toHaveAttribute('data-artwork-ready', 'true');
  await expect(copy.last()).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: '装饰动效' }).click();
  for (const layer of await copy.all()) await expect(layer).toHaveCSS('opacity', '1');
});
