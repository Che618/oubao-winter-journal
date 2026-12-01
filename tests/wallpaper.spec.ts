import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const assets = 'public/assets/game/oubao-hanzhong/assets/';
const artwork = JSON.parse(await readFile(`${assets}gallery/artwork.json`, 'utf8')) as {
  width: number;
  height: number;
  archive: string;
  wallpapers: {
    file: string;
    title: string;
    label: string;
    width: number;
    height: number;
    download: string;
    placement: { x: number; y: number; width: number; height: number };
  }[];
};

async function openGallery(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'oubao-hanzhong-journal-v1',
      JSON.stringify({
        stamps: { warm: true, food: true, guard: true },
        quiz: [true, true, true],
        sound: false,
      }),
    ),
  );
  await page.goto('/assets/game/oubao-hanzhong/index.html');
  await expect(page.locator('#cover')).toHaveClass(/active/);
  await page.locator('#startBtn').click();
  await page.locator('#reportEntry').click();
  await page.locator('#reportNext').click();
  await page.locator('#reportNext').click();
  await page.locator('#giftBtn').click();
  await page.locator('#openEnvelopeBtn').click();
  await expect(page.locator('#gallery')).toHaveClass(/active/);
  await expect
    .poll(() =>
      page
        .locator('#galleryArtwork img')
        .evaluateAll(
          (images) =>
            images.length === 8 &&
            images.every((image) => image.complete && image.naturalWidth > 0),
        ),
    )
    .toBe(true);
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1440, height: 1000 },
]) {
  test(`${viewport.width}px 奖励页使用原设计六图和两个按钮，逐张预览对应新的高清壁纸`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const failures: string[] = [];
    const downloads: string[] = [];
    page.on('response', (response) => {
      if (response.status() >= 400) failures.push(response.url());
    });
    page.on('request', (request) => {
      if (/\/wallpapers\/chapter-01-/.test(request.url())) downloads.push(request.url());
    });
    await openGallery(page);
    expect(downloads).toEqual([]);
    const scene = page.locator('#galleryArtwork');
    const box = (await scene.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(1511 / 2845, 3);
    await expect(scene).toHaveCSS('background-image', /gallery\/background.webp/);
    await expect(page.locator('.gallery-stamps, .wallpaper-download')).toHaveCount(0);
    const cards = scene.locator('.gallery-art-card');
    await expect(cards).toHaveCount(6);
    for (let i = 0; i < artwork.wallpapers.length; i++) {
      const expected = artwork.wallpapers[i];
      const actual = (await cards.nth(i).boundingBox())!;
      expect(actual.x - box.x).toBeCloseTo((expected.placement.x / artwork.width) * box.width, 0);
      expect(actual.y - box.y).toBeCloseTo((expected.placement.y / artwork.height) * box.height, 0);
    }
    await scene.screenshot({
      path: `test-results/wallpaper-original-design-${viewport.width}.png`,
    });
    for (let i = 0; i < 6; i++) {
      await cards.nth(i).click();
      const preview = page.getByRole('dialog', { name: '壁纸预览' });
      const image = preview.locator(':scope > img');
      await expect(image).toHaveAttribute('src', new RegExp(`${artwork.wallpapers[i].file}$`));
      await expect
        .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBe(artwork.wallpapers[i].width);
      expect(await image.evaluate((el) => (el as HTMLImageElement).naturalHeight)).toBe(
        artwork.wallpapers[i].height,
      );
      await expect(preview.locator('.primary-btn')).toHaveAttribute(
        'download',
        artwork.wallpapers[i].download,
      );
      expect(
        await image.evaluate(
          (el) =>
            !el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
        ),
      ).toBe(false);
      await expect(preview.locator('.primary-btn')).toBeInViewport();
      await preview.getByRole('button', { name: '关闭', exact: true }).click();
    }
    await page.getByRole('button', { name: '长按单张壁纸保存', exact: true }).click();
    const preview = page.getByRole('dialog', { name: '壁纸预览' });
    await expect(preview.locator('.wallpaper-preview-nav')).toContainText('6 / 6');
    await preview.getByRole('button', { name: '下一张壁纸' }).click();
    await expect(preview.locator('.wallpaper-preview-nav')).toContainText('1 / 6');
    await preview.getByRole('button', { name: '上一张壁纸' }).click();
    await expect(preview.locator('.wallpaper-preview-nav')).toContainText('6 / 6');
    await preview.getByRole('button', { name: '关闭', exact: true }).click();
    expect(failures).toEqual([]);
  });
}

test('两个原图按钮可真实下载一张高清壁纸和包含六张的 ZIP', async ({ page }) => {
  await openGallery(page);
  await page.getByRole('button', { name: '长按单张壁纸保存', exact: true }).click();
  const singleEvent = page.waitForEvent('download');
  await page.getByRole('dialog', { name: '壁纸预览' }).locator('.primary-btn').click();
  const single = await singleEvent;
  expect(single.suggestedFilename()).toBe(artwork.wallpapers[0].download);
  const image = await sharp((await single.path())!).metadata();
  expect([image.width, image.height]).toEqual([
    artwork.wallpapers[0].width,
    artwork.wallpapers[0].height,
  ]);
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  const zipEvent = page.waitForEvent('download');
  await page.getByRole('link', { name: '一键打包下载全部6张壁纸', exact: true }).click();
  const zip = await zipEvent;
  expect(zip.suggestedFilename()).toBe('鸥宝越冬志-第一章-6张手机壁纸.zip');
  expect(
    (await readFile((await zip.path())!)).equals(await readFile(assets + artwork.archive)),
  ).toBe(true);
});
