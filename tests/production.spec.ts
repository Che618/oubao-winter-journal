import { test, expect } from '@playwright/test';

test('原设计首页无需执行JavaScript就能直接显示', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const response = await page.goto(baseURL!);
  expect(response?.ok()).toBe(true);
  await expect(page.locator('#startup-cover img')).toBeVisible();
  const coverResponse = await context.request.get(
    new URL('assets/screen/homepage.webp', baseURL!).href,
  );
  expect(coverResponse.ok()).toBe(true);
  expect((await coverResponse.body()).byteLength).toBeLessThan(300000);
  await page.screenshot({ path: 'test-results/static-homepage.png' });
  await context.close();
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 1000 },
]) {
  test(`${viewport.width}px 构建产物在仓库子路径下可显示，封面背景目录图片均无404`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    page.on('requestfailed', (request) => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED')
        errors.push(`${request.failure()?.errorText} ${request.url()}`);
    });
    await page.goto('./');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    const firstImages = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((resource) => /\.(webp|mp4)(?:\?|$)/.test(resource.name))
        .map((resource) => resource.name),
    );
    expect(
      firstImages.some((url) => /\/migration\/|\/vlog[.-]|\/assets\/notebook-/.test(url)),
    ).toBe(false);
    // 验证浏览器实际解析出的CSS背景地址，不能只检查HTML或文件是否存在。
    const backgrounds = await page
      .locator('.book-stage, .page-cover, .landscape-background')
      .evaluateAll(async (elements) => {
        return Promise.all(
          elements.map(async (element) => {
            const url =
              getComputedStyle(element).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
            if (!url) return { url: '', loaded: false };
            const image = new Image();
            image.src = url;
            await image.decode();
            return { url, loaded: image.naturalWidth > 0 };
          }),
        );
      });
    expect(backgrounds).toHaveLength(3);
    expect(
      backgrounds.every(
        (background) => background.loaded && !background.url.includes('/assets/assets/'),
      ),
    ).toBe(true);
    await page.screenshot({ path: `test-results/production-cover-${viewport.width}.png` });
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
    const diary = page.locator('.book-page[aria-hidden="false"] .diary-art-inner');
    await expect(
      page.locator(
        '.diary-footprints-overlay[data-artwork-ready="true"] .diary-art-footprints img',
      ),
    ).toHaveCount(10);
    await expect(diary.locator('.diary-art-image')).toHaveAttribute('src', /diary-base.webp$/);
    await page.screenshot({ path: `test-results/production-diary-${viewport.width}.png` });
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('全书目录');
    const contents = page.locator('.book-page[aria-hidden="false"] .artwork-contents');
    await expect(contents.locator('.contents-art-row')).toHaveCount(8);
    await expect(contents.locator('.contents-chapter-pending')).toHaveCount(7);
    await expect(contents.locator('.contents-chapter-arrow')).toHaveCount(1);
    await expect
      .poll(() =>
        contents
          .locator('img')
          .evaluateAll((images) =>
            images.every((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await page.screenshot({ path: `test-results/production-contents-${viewport.width}.png` });
    await contents.locator('.contents-art-row:not(:disabled)').click();
    await expect(page.locator('.reading-position')).toContainText('影像日记');
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.book-page[aria-hidden="false"] .diary-art-image')).toHaveAttribute(
      'src',
      /diary-base.webp$/,
    );
    await expect(
      page.locator('.diary-footprints-overlay[data-diary-id="chapter-01-diary-art-2"]'),
    ).toHaveAttribute('data-artwork-ready', 'true');
    await expect
      .poll(() =>
        page
          .locator('.diary-footprints-overlay[data-artwork-ready="true"] img')
          .evaluateAll(
            (images) =>
              images.length === 10 &&
              images.every(
                (image) =>
                  image.complete &&
                  image.naturalWidth > 0 &&
                  Number(getComputedStyle(image).opacity) > 0.4,
              ),
          ),
      )
      .toBe(true);
    expect(
      await page.evaluate(
        () =>
          document.fonts.check('17px "Journal Kai"', '初见汉江') &&
          document.fonts.check('30px "Ma Shan Zheng"', '鸥宝日记'),
      ),
    ).toBe(true);
    await page.screenshot({ path: `test-results/production-diary-${viewport.width}.png` });
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page
      .locator('.section-tabs')
      .getByRole('button', { name: '来时的路', exact: true })
      .click();
    const migration = page.locator('.book-page[aria-hidden="false"] .migration-board');
    await expect
      .poll(() =>
        migration
          .locator('img')
          .evaluateAll((images) =>
            images.every((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await expect(migration.locator('.migration-point')).toHaveCount(6);
    await expect(page.locator('.book-page[aria-hidden="false"] .page-footer')).not.toBeVisible();
    await expect(page.locator('.book-stage')).toHaveCSS('background-image', /migration-scene.webp/);
    await page.screenshot({ path: `test-results/production-map-${viewport.width}.png` });
    const bird = migration.getByRole('button', { name: '拖动海鸥探索迁徙路线' });
    const birdPosition = await bird.getAttribute('style');
    await bird.focus();
    await bird.press('ArrowDown');
    expect(await bird.getAttribute('style')).not.toBe(birdPosition);
    await expect(page.locator('.reading-position')).toContainText('来时的路');
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('汉中暖冬游戏');
    const game = page.frameLocator('iframe[title="鸥宝的汉中暖冬手账互动游戏"]');
    await expect(game.locator('#cover')).toHaveClass(/active/);
    await expect(game.locator('.cover-image')).toBeVisible();
    await expect(game.locator('#startBtn')).toHaveCount(1);
    await expect(page.locator('.site-header')).toBeHidden();
    await expect(page.locator('.reader-controls')).toBeHidden();
    expect(await page.locator('.game-screen-overlay iframe').boundingBox()).toEqual({
      x: 0,
      y: 0,
      ...viewport,
    });
    const gameWidth = Math.min(viewport.width, 560);
    expect(await game.locator('.app').boundingBox()).toEqual({
      x: (viewport.width - gameWidth) / 2,
      y: 0,
      width: gameWidth,
      height: viewport.height,
    });
    await page.screenshot({ path: `test-results/production-game-${viewport.width}.png` });
    await game
      .locator('body')
      .evaluate(() => window.parent.postMessage({ type: 'oubao-game-complete' }, location.origin));
    await expect(page.locator('.reading-position')).toContainText('江边悄悄话');
    const ending = page.locator('.book-page[aria-hidden="false"] .ending-artwork');
    await expect(ending).toHaveAttribute('data-artwork-ready', 'true');
    await expect(ending.locator('.ending-art-layer')).toHaveCount(6);
    await expect(page.locator('.game-screen-overlay')).toHaveCount(0);
    await expect(page.locator('.book-stage')).toHaveCSS('background-image', /ending\/scene.webp/);
    await page.screenshot({ path: `test-results/production-ending-${viewport.width}.png` });
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page.locator('.section-tabs').getByRole('button', { name: '江边剪报' }).click();
    const photo = page.locator('.book-page[aria-hidden="false"] img').first();
    if (await photo.count())
      await expect
        .poll(() => photo.evaluate((image) => (image as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page
      .locator('.section-tabs')
      .getByRole('button', { name: '江边悄悄话', exact: true })
      .click();
    await expect(
      page.locator('.book-page[aria-hidden="false"] .wechat-comment-invitation'),
    ).toContainText('微信公众号文章');
    await expect(page.locator('textarea')).toHaveCount(0);
    await page.screenshot({ path: `test-results/production-comments-${viewport.width}.png` });
    expect(errors).toEqual([]);
  });
}

test('正式构建中的第一集可解码播放，视频播放时暂停背景音乐', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('./');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '翻开我们的故事' }).click();
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('全书目录');
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  const video = page.locator('.book-page[aria-hidden="false"] video');
  await expect(video).toHaveAttribute('src', /\/assets\/chapter-01\/vlog.mp4$/);
  await expect(video).toHaveAttribute('poster', /\/assets\/chapter-01\/vlog-poster.webp$/);
  const poster = await video.evaluate((element) => {
    const image = new Image();
    image.src = (element as HTMLVideoElement).poster;
    return image.decode().then(() => ({ width: image.naturalWidth, height: image.naturalHeight }));
  });
  expect(poster).toEqual({ width: 960, height: 540 });
  await expect(page.locator('.book-page[aria-hidden="false"] .ai-disclosure')).toContainText('AI');
  await video.evaluate((element) => (element as HTMLVideoElement).play());
  await expect
    .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0.2);
  expect(await video.evaluate((element) => (element as HTMLVideoElement).videoWidth)).toBe(1280);
  expect(await video.evaluate((element) => (element as HTMLVideoElement).duration)).toBeGreaterThan(
    68,
  );
  await expect
    .poll(() =>
      page.locator('.background-music').evaluate((element) => (element as HTMLAudioElement).paused),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/production-video.png' });
  await video.evaluate((element) => (element as HTMLVideoElement).pause());
  expect(errors).toEqual([]);
});
