import { test, expect } from '@playwright/test';
import sharp from 'sharp';

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1440, height: 1000 },
  { width: 2880, height: 1280 },
]) {
  test(`${viewport.width}px 每个日记脚印都实际画在屏幕上，没有被翻书区域裁掉`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    const coverFrame = await page.locator('.book-size').boundingBox();
    const coverScene = await page.locator('.book-stage').boundingBox();
    await page.screenshot({ path: `test-results/alignment-cover-${viewport.width}.png` });
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    const diary = page.locator('.book-page[aria-hidden="false"] .diary-art-inner');
    await expect(diary).toHaveAttribute('data-artwork-ready', 'true');
    expect(await page.locator('.book-size').boundingBox()).toEqual(coverFrame);
    expect(await page.locator('.book-stage').boundingBox()).toEqual(coverScene);
    await expect(page.locator('.book-stage')).toHaveCSS(
      'background-image',
      /screen\/notebook-scene.webp/,
    );
    await expect(page.locator('.book-page[data-page-kind="diaryArt"]')).toHaveCount(2);
    await expect(page.locator('.book-page[data-page-id="chapter-01-diary-art-2"]')).toHaveCount(1);
    const steps = page.locator(
      '.book-page[aria-hidden="false"] .diary-art-footprints img, .diary-footprints-overlay[data-artwork-ready="true"] .diary-art-footprints img',
    );
    await expect(steps).toHaveCount(12);
    await steps.evaluateAll((images) =>
      images.forEach((image) =>
        image.getAnimations().forEach((animation) => {
          animation.pause();
          animation.currentTime = 10000;
        }),
      ),
    );
    const bounds = await steps.evaluateAll((images) =>
      images.map((image) => {
        const box = image.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      }),
    );
    await steps.evaluateAll((images) =>
      images.forEach((image) =>
        (image as HTMLElement).style.setProperty('visibility', 'hidden', 'important'),
      ),
    );
    const hidden = await page.screenshot();
    await steps.evaluateAll((images) =>
      images.forEach((image) => (image as HTMLElement).style.removeProperty('visibility')),
    );
    const visible = await page.screenshot({
      path: `test-results/diary-visible-footprints-${viewport.width}.png`,
    });
    const before = await sharp(hidden).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const after = await sharp(visible).ensureAlpha().raw().toBuffer();
    const changes = bounds.map((box) => {
      let changed = 0;
      for (
        let y = Math.max(0, Math.floor(box.y));
        y < Math.min(viewport.height, Math.ceil(box.y + box.height));
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(box.x));
          x < Math.min(viewport.width, Math.ceil(box.x + box.width));
          x++
        ) {
          const p = (y * before.info.width + x) * 4;
          if (
            Math.abs(before.data[p] - after[p]) +
              Math.abs(before.data[p + 1] - after[p + 1]) +
              Math.abs(before.data[p + 2] - after[p + 2]) >
            20
          )
            changed++;
        }
      }
      return changed;
    });
    for (const [index, changed] of changes.entries())
      expect(
        changed,
        `第${index + 1}个脚印应在最终屏幕中可见，所有脚印可见像素：${changes}`,
      ).toBeGreaterThan(20);

    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('全书目录');
    await expect(page.locator('.diary-footprints-overlay[data-artwork-ready="true"]')).toHaveCount(
      0,
    );
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-motion-ready',
      'true',
    );
    expect(await page.locator('.book-size').boundingBox()).toEqual(coverFrame);
    expect(await page.locator('.book-stage').boundingBox()).toEqual(coverScene);
    await page.screenshot({ path: `test-results/alignment-contents-${viewport.width}.png` });
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-page-id',
      'chapter-01-diary-art-2',
    );
    await expect(page.locator('.book-page[aria-hidden="false"] .diary-art-image')).toHaveAttribute(
      'src',
      /diary-paper-2.webp$/,
    );
    await expect(page.locator('.diary-footprints-overlay[data-artwork-ready="true"]')).toHaveCount(
      0,
    );
    await page.screenshot({ path: `test-results/diary-second-page-${viewport.width}.png` });
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('影像日记');
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-motion-ready',
      'true',
    );
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('江边剪报');
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-motion-ready',
      'true',
    );
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page
      .locator('.section-tabs')
      .getByRole('button', { name: '鸥宝日记', exact: true })
      .click();
    const replay = page.locator(
      '.diary-footprints-overlay[data-diary-id="chapter-01-diary-art-1"]',
    );
    await expect(replay).toHaveAttribute('data-artwork-ready', 'true');
    await expect(replay.locator('img').last()).toHaveCSS('opacity', '0');
    await page.getByRole('button', { name: '装饰动效' }).click();
    await expect
      .poll(() =>
        replay
          .locator('img')
          .evaluateAll((images) =>
            images.every(
              (image) =>
                image.complete &&
                image.naturalWidth > 0 &&
                Number(getComputedStyle(image).opacity) > 0.4,
            ),
          ),
      )
      .toBe(true);
    const replayBounds = await replay.locator('img').evaluateAll((images) =>
      images.map((image) => {
        const box = image.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      }),
    );
    expect(replayBounds).toEqual(bounds);
    await page.setViewportSize({ width: 430, height: 932 });
    await expect(replay).toHaveAttribute('data-artwork-ready', 'true');
    await expect(page.locator('.diary-footprints-overlay')).toHaveCount(1);
    await expect(page.locator('.diary-footprints-overlay[data-artwork-ready="true"]')).toHaveCount(
      1,
    );
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('全书目录');
    await expect(page.locator('.diary-footprints-overlay[data-artwork-ready="true"]')).toHaveCount(
      0,
    );
  });
}
