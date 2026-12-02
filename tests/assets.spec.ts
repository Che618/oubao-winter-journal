import { test, expect } from '@playwright/test';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const manifest: { source: string; asset: string }[] = JSON.parse(
  readFileSync('public/assets/chapter-01-sources.json', 'utf8'),
);

test('第一章素材来源清单完整，影像相簿仅保留18张实景照片', async ({ page }) => {
  expect(manifest).toHaveLength(28);
  // 本机还保留原图时，逐文件核对；CI不依赖原始素材。
  const sourceRoot = '红嘴鸥第一章';
  if (existsSync(sourceRoot)) {
    const files = readdirSync(sourceRoot, { recursive: true })
      .filter((file) => /\.(png|jpe?g)$/i.test(String(file)))
      .map((file) => String(file).replaceAll(path.sep, '/'))
      .filter((file) => file.startsWith('第一章 平面素材打包/') || file.startsWith('红嘴鸥照片/'))
      .filter((file) => !file.endsWith('/欧宝日记（无脚印）.jpg'))
      .sort();
    expect(manifest.map((entry) => entry.source).sort()).toEqual(files);
  }
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  const rendered = await page.evaluate(() =>
    [
      ...Array.from(document.querySelectorAll('img')).map(
        (img) => img.getAttribute('data-src') || img.getAttribute('src') || '',
      ),
      ...[
        '--paper-image',
        '--blank-image',
        '--cover-image',
        '--logo-image',
        '--contents-image',
      ].map((key) => getComputedStyle(document.querySelector('.app-shell')!).getPropertyValue(key)),
    ].join('\n'),
  );
  for (const entry of manifest)
    if (['oubao.webp', 'family.webp', 'mother.webp', 'father.webp'].includes(entry.asset)) {
      // 最新要求将这几张独立角色图移出相簿，原素材及来源清单仍保留。
      continue;
    } else if (entry.asset === 'footprint.webp') {
      expect(rendered, `未展示：${entry.source}`).toContain(
        'assets/chapter-01/diary-footprint.webp',
      );
    } else if (entry.asset === 'notebook-title.webp') {
      expect(rendered, `未展示：${entry.source}`).toContain(
        'assets/chapter-01/cover-unlettered.webp',
      );
    } else {
      expect(rendered, `未展示：${entry.source}`).toContain(
        `assets/${entry.asset.startsWith('notebook-') ? 'screen/' : ''}${entry.asset}`,
      );
    }
  const photos = await page
    .locator('.album-carousel img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('data-src')));
  expect(new Set(photos).size).toBe(18);
  expect(photos.every((src) => /assets\/chapter-01\/photo-\d{2}\.webp$/.test(src ?? ''))).toBe(
    true,
  );
  expect(await page.locator('.family-companions img').count()).toBe(0);
  expect(await page.locator('.page-artwork').count()).toBe(0);
});

test('场景背景保留原PNG像素，首页纸面来自指定的2号设计图', async () => {
  test.skip(!existsSync('红嘴鸥第一章'), 'CI只使用网页派生素材，本地核对原图像素');
  const original = (asset: string) =>
    path.join('红嘴鸥第一章', manifest.find((entry) => entry.asset === asset)!.source);
  const background = await sharp(original('notebook-blank.webp')).ensureAlpha().raw().toBuffer();
  const derivedBackground = await sharp('public/assets/notebook-scene.webp')
    .ensureAlpha()
    .raw()
    .toBuffer();
  expect(background.equals(derivedBackground)).toBe(true);
  const cover = await sharp(original('notebook-title.webp'))
    .extract({ left: 136, top: 418, width: 1240, height: 1835 })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const derivedCover = await sharp('public/assets/notebook-title.webp')
    .ensureAlpha()
    .raw()
    .toBuffer();
  expect(cover.equals(derivedCover)).toBe(true);
  const diarySource = await sharp(
    path.join('红嘴鸥第一章', '第一章 平面素材打包', '日记本设计素材', '欧宝日记（无脚印）.jpg'),
  )
    .ensureAlpha()
    .raw()
    .toBuffer();
  const diaryDerived = await sharp('public/assets/chapter-01/diary-base.webp')
    .ensureAlpha()
    .raw()
    .toBuffer();
  expect(diarySource.equals(diaryDerived)).toBe(true);
  const paperSource = await sharp('public/assets/chapter-01/diary-base.webp')
    .extract({ left: 74, top: 90, width: 671, height: 1008 })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const paperDerived = await sharp('public/assets/chapter-01/diary-paper.webp')
    .ensureAlpha()
    .raw()
    .toBuffer();
  expect(paperSource.equals(paperDerived)).toBe(true);
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test(`${viewport.width}px 首页直接用原封面，保留一张日记设计页和18张照片`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await page.evaluate(async () => {
      const styles = getComputedStyle(document.querySelector('.app-shell')!);
      await Promise.all(
        ['--scene-image', '--cover-image'].map(async (key) => {
          const image = new Image();
          image.src = styles.getPropertyValue(key).trim().slice(5, -2);
          await image.decode();
        }),
      );
    });
    await expect(page.locator('.page-cover')).toHaveCSS('background-image', /cover-paper.webp/);
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
    await expect(page.locator('.page-contents')).toHaveCount(0);
    const diary = page.locator('.book-page[aria-hidden="false"] .diary-art-inner');
    await expect(diary).toHaveCount(1);
    const steps = page.locator(
      '.diary-footprints-overlay[data-diary-id="chapter-01-diary-art-1"] .diary-art-footprints img',
    );
    await expect(steps).toHaveCount(10);
    await expect(diary.locator('.diary-art-image')).toHaveAttribute('src', /diary-paper.webp$/);
    const sceneRatio = await page.locator('.book-stage').evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width / rect.height;
    });
    expect(sceneRatio).toBeCloseTo(1511 / 2845, 3);
    await expect(steps.first()).toHaveAttribute('src', /diary-footprint.webp$/);
    await page.screenshot({ path: `test-results/diary-design-${viewport.width}.png` });
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page
      .locator('.section-tabs')
      .getByRole('button', { name: '汉江影像', exact: true })
      .click();
    await expect(page.locator('.reading-position')).toContainText('汉江影像');
    let spreads = 0;
    const total = await page.locator('.book-page').count();
    for (let i = 0; i < total; i++) {
      const current = page.locator('.book-page[aria-hidden="false"]');
      const kind = await current.getAttribute('data-page-kind');
      const previousId = await current.getAttribute('data-page-id');
      if (kind === 'album') {
        spreads++;
        await expect(current.locator('.album-carousel figure')).toHaveCount(18);
        const images = current.locator('img');
        await expect
          .poll(() =>
            images.evaluateAll((imgs) =>
              imgs.every((image) => image.complete && image.naturalWidth > 0),
            ),
          )
          .toBe(true);
        const layout = await current.locator('.page-inner').evaluate((inner) => ({
          fits: inner.scrollHeight <= inner.clientHeight + 1,
          images: Array.from(inner.querySelectorAll('.album-carousel img')).every(
            (image) => getComputedStyle(image).objectFit === 'contain',
          ),
          imageCount: inner.querySelectorAll('.album-carousel img').length,
        }));
        expect(layout).toEqual({ fits: true, images: true, imageCount: 18 });
        await expect
          .poll(() =>
            images.evaluateAll(
              (items) =>
                items.filter((image) => (image as HTMLImageElement).naturalWidth > 0).length,
            ),
          )
          .toBe(18);
        expect(
          await images.first().evaluate((image) => (image as HTMLImageElement).clientHeight),
        ).toBeGreaterThan(40);
        await current.locator('.photo-button').first().click();
        await expect(page.getByRole('dialog', { name: '照片查看器' })).toBeVisible();
        await page.getByRole('button', { name: '关闭照片' }).click();
        if (kind === 'album' && spreads === 1)
          await page.screenshot({ path: `test-results/album-${viewport.width}.png` });
        if (spreads === 1) {
          const nextPhoto = current.getByRole('button', { name: '下一张照片' });
          for (let imageIndex = 1; imageIndex < 18; imageIndex++) await nextPhoto.click();
          await expect(current.locator('.album-carousel-controls')).toContainText('18 / 18');
          await expect(current.locator('.album-carousel-controls button').last()).toBeDisabled();
        }
      }
      if (kind === 'game') {
        // Asset traversal resumes through the same completion message as the game, whose actual
        // reward/finish flow is covered separately in game.spec.ts. Book controls stay hidden here.
        const game = page.frameLocator('.game-screen-overlay iframe');
        await expect(game.locator('#cover')).toHaveClass(/active/);
        await game
          .locator('body')
          .evaluate(() =>
            window.parent.postMessage({ type: 'oubao-game-complete' }, location.origin),
          );
        await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
          'data-page-kind',
          'letter',
        );
        continue;
      }
      if (await page.getByRole('button', { name: '下一页', exact: true }).isDisabled()) break;
      await page.getByRole('button', { name: '下一页', exact: true }).click();
      await expect
        .poll(() => page.locator('.book-page[aria-hidden="false"]').getAttribute('data-page-id'))
        .not.toBe(previousId);
      await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
        'data-motion-ready',
        'true',
      );
    }
    await expect(page.locator('.reading-position')).toContainText('合上日记');
    expect(spreads).toBe(1);
  });
}
