import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

test('正式构建进入地图自动启航，键盘选站可原地暂停，继续和离页停止正常', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  const map = page.locator('.book-page[aria-hidden="false"]');
  const fly = map.getByRole('button', { name: '沿路线飞行' });
  const gull = map.locator('.migration-gull');
  await expect(fly).toHaveAttribute('aria-pressed', 'true');
  await gull.evaluate((el) => {
    const animation = el.getAnimations()[0];
    animation.pause();
    animation.currentTime = 3000;
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const before = (await gull.boundingBox())!;
  await map.getByRole('button', { name: '拖动地点：西安', exact: true }).press('Enter');
  await expect(fly).toHaveAttribute('aria-pressed', 'false');
  await expect(map.locator('.migration-inner [role="status"]')).toContainText('西安');
  const after = (await gull.boundingBox())!;
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
  await fly.click();
  await expect(fly).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/production-map-autoplay.png' });
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  expect(await page.locator('.migration-gull').evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('正式构建在仓库子路径中展示原设计壁纸页，嵌入游戏可下载六图ZIP并继续阅读', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  const failures: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(response.url());
  });
  await page.goto('./');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '汉中暖冬游戏', exact: true })
    .click();
  const game = page.frameLocator('.game-screen-overlay iframe');
  await expect(game.locator('#cover')).toHaveClass(/active/);
  await game.locator('#startBtn').click();
  await game.locator('#reportEntry').click();
  await game.locator('#reportNext').click();
  await game.locator('#reportNext').click();
  await game.locator('#giftBtn').click();
  await game.locator('#openEnvelopeBtn').click();
  await expect(game.locator('#gallery')).toHaveClass(/active/);
  await expect
    .poll(() =>
      game
        .locator('#galleryArtwork img')
        .evaluateAll(
          (images) =>
            images.length === 8 &&
            images.every((image) => image.complete && image.naturalWidth > 0),
        ),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/production-wallpaper-gallery.png' });
  await game.getByRole('button', { name: '长按单张壁纸保存', exact: true }).click();
  const preview = game.getByRole('dialog', { name: '壁纸预览' });
  await expect
    .poll(() =>
      preview.locator(':scope > img').evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBe(1152);
  await expect(preview.locator('.primary-btn')).toBeInViewport();
  await page.screenshot({ path: 'test-results/production-wallpaper-preview.png' });
  await preview.getByRole('button', { name: '关闭', exact: true }).click();
  const event = page.waitForEvent('download');
  await game.getByRole('link', { name: '一键打包下载全部6张壁纸', exact: true }).click();
  const download = await event;
  expect(download.suggestedFilename()).toBe('鸥宝越冬志-第一章-6张手机壁纸.zip');
  const archive = await readFile((await download.path())!);
  expect(archive.readUInt32LE(0)).toBe(0x04034b50);
  expect(archive.readUInt32LE(archive.length - 22)).toBe(0x06054b50);
  expect(archive.readUInt16LE(archive.length - 12)).toBe(6);
  await game.getByRole('button', { name: '结束游戏，继续阅读' }).click();
  await expect(page.locator('.game-screen-overlay')).toHaveCount(0);
  await expect(page.locator('.reading-position')).toContainText('江边悄悄话');
  expect(failures).toEqual([]);
});

test('未翻开 LOGO 首页无需执行 JavaScript 就能直接显示', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const response = await page.goto(baseURL!);
  expect(response?.ok()).toBe(true);
  await expect(page.locator('.startup-full')).toBeVisible();
  await expect(page.locator('.startup-full')).toHaveAttribute('src', /homepage-logo.webp$/);
  const coverResponse = await context.request.get(
    new URL('assets/screen/homepage-logo.webp', baseURL!).href,
  );
  expect(coverResponse.ok()).toBe(true);
  expect((await coverResponse.body()).byteLength).toBeLessThan(300000);
  const { data } = await sharp(await page.screenshot())
    .extract({ left: 92, top: 539, width: 225, height: 104 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let ink = 0;
  for (let i = 0; i < data.length; i += 3) {
    const blue = data[i + 2] - data[i] > 30 && data[i + 1] - data[i] > 15;
    const pink = data[i] - data[i + 1] > 30 && data[i] - data[i + 2] > 20;
    if (blue || pink) ink++;
  }
  // 原 LOGO 页下沿有蓝色台标与粉色箭头，应直接显示而不是被无字封面替换。
  expect(ink).toBeGreaterThan(100);
  await page.screenshot({ path: 'test-results/static-homepage.png' });
  await context.close();
});

test('构建版开场先翻 LOGO 页，再显现合影和文字，图层地址在子路径正确', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/screen/scene-edge.webp', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await page.screenshot({ path: 'test-results/production-intro-logo.png' });
    release();
    await page.locator('#startup-cover.is-opening').waitFor();
    const leaf = page.locator('.startup-leaf');
    expect(
      await leaf.evaluate((element) => {
        const animations = element.getAnimations();
        animations.forEach((animation) => {
          animation.pause();
          animation.currentTime = 350;
        });
        return animations.length;
      }),
    ).toBe(1);
    await page.locator('.startup-face').evaluateAll(async (faces) => {
      for (const face of faces) {
        const url = getComputedStyle(face).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
        if (!url) throw new Error('翻页正反面缺少图片');
        const image = new Image();
        image.src = url;
        await image.decode();
      }
    });
    await page.screenshot({ path: 'test-results/production-intro-page-turn.png' });
    await leaf.evaluate((element) =>
      element.getAnimations().forEach((animation) => animation.finish()),
    );
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    const cover = page.locator('.cover-writing');
    await expect(cover).toHaveAttribute('data-artwork-ready', 'true');
    for (const [time, name] of [
      [0, 'blank'],
      [1300, 'photo'],
      [5000, 'complete'],
    ] as const) {
      await cover.evaluate((element, currentTime) => {
        element.getAnimations({ subtree: true }).forEach((animation) => {
          animation.pause();
          animation.currentTime = currentTime;
        });
      }, time);
      if (time === 1300) {
        await expect(cover.locator('.cover-photo')).toHaveCSS('opacity', '1');
        await expect(cover.locator('.cover-title-glyph').first()).toHaveCSS('opacity', '0');
      }
      await page.screenshot({ path: `test-results/production-intro-${name}.png` });
    }
    expect(errors).toEqual([]);
  } finally {
    release();
  }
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
    expect(firstImages.some((url) => /\/chapter-01\/diary-(paper|footprint)/.test(url))).toBe(
      false,
    );
    const diaryResponse = await page.request.get(
      new URL('assets/screen/diary-paper.webp', page.url()).href,
    );
    expect(diaryResponse.ok()).toBe(true);
    expect((await diaryResponse.body()).byteLength).toBeLessThan(200000);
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
    const coverFrame = await page.locator('.book-size').boundingBox();
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
    const diary = page.locator('.book-page[aria-hidden="false"] .diary-art-inner');
    await expect(
      page.locator(
        '.diary-footprints-overlay[data-artwork-ready="true"] .diary-art-footprints img',
      ),
    ).toHaveCount(12);
    await expect(diary.locator('.diary-art-image')).toHaveAttribute('src', /diary-paper.webp$/);
    expect(await page.locator('.book-size').boundingBox()).toEqual(coverFrame);
    await page.screenshot({ path: `test-results/production-diary-${viewport.width}.png` });
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('全书目录');
    expect(await page.locator('.book-size').boundingBox()).toEqual(coverFrame);
    const contents = page.locator('.book-page[aria-hidden="false"] .artwork-contents');
    await expect(contents.locator('.contents-art-row')).toHaveCount(7);
    await expect(contents.locator('.contents-chapter-pending')).toHaveCount(6);
    await expect(contents.locator('.contents-chapter-arrow')).toHaveCount(1);
    await expect(contents.locator('[data-chapter-id="chapter-02"]')).toHaveCount(0);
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
    await contents.locator('.contents-art-row[aria-current="page"]').click();
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-page-id',
      'chapter-01-diary-art-2',
    );
    await expect(page.locator('.book-page[aria-hidden="false"] .diary-art-image')).toHaveAttribute(
      'src',
      /diary-paper-2.webp$/,
    );
    await page.screenshot({ path: `test-results/production-diary-2-${viewport.width}.png` });
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('影像日记');
    await page.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(page.locator('.reading-position')).toContainText('江边剪报');
    await expect(page.locator('.book-page[data-page-kind="diaryArt"]')).toHaveCount(2);
    expect(
      await page.evaluate(
        () =>
          document.fonts.check('17px "Journal Kai"', '初见汉江') &&
          document.fonts.check('30px "Ma Shan Zheng"', '鸥宝日记'),
      ),
    ).toBe(true);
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
    const game = page.frameLocator('.game-screen-overlay iframe');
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
  await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
    'data-page-id',
    'chapter-01-diary-art-2',
  );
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
