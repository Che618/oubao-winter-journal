import { test, expect, type Page } from '@playwright/test';

async function openGame(page: Page) {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await expect(page.locator('.game-screen-overlay iframe')).toHaveCount(0);
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  const game = page.frameLocator('.game-screen-overlay iframe');
  await expect(game.locator('#cover')).toHaveClass(/active/);
  return game;
}

test('小游戏加载时显示清晰反馈，载入完成后自动收起', async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/ouou-find-differences/index.html*', async (route) => {
    await blocked;
    await route.continue();
  });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('正在打开小游戏');
  release();
  await expect(page.locator('.game-loading')).toHaveCount(0);
  await expect(page.frameLocator('.game-screen-overlay iframe').locator('#cover')).toHaveClass(
    /active/,
  );
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1440, height: 1000 },
]) {
  test(`${viewport.width}px 进入游戏封面就覆盖全屏，不依赖浏览器全屏权限，返回封面也不露出书本`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/assets/game/')) requests.push(request.url());
    });
    page.on('response', (response) => {
      if (response.url().includes('/assets/game/') && response.status() >= 400)
        errors.push(response.url());
    });
    await page.goto('/');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    expect(requests).toEqual([]);
    const game = await openGame(page);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'true');
    for (const selector of [
      '.site-header',
      '.reader-controls',
      '.reading-room',
      '.landscape-background',
    ])
      await expect(page.locator(selector)).toBeHidden();
    await expect(page.locator('.book-page iframe')).toHaveCount(0);
    expect(await page.locator('.game-screen-overlay iframe').boundingBox()).toEqual({
      x: 0,
      y: 0,
      ...viewport,
    });
    const panelWidth = Math.min(viewport.width, 560);
    expect(await game.locator('.app').boundingBox()).toEqual({
      x: (viewport.width - panelWidth) / 2,
      y: 0,
      width: panelWidth,
      height: viewport.height,
    });
    await expect(game.locator('.cover-image')).toBeVisible();
    const returnToDiary = page.getByRole('button', { name: '返回章节继续阅读' });
    await expect(returnToDiary).toBeVisible();
    const backBounds = await returnToDiary.boundingBox();
    expect(backBounds?.width).toBeGreaterThanOrEqual(44);
    expect(backBounds?.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `test-results/game-full-cover-${viewport.width}.png` });
    await expect
      .poll(() =>
        page.locator('.background-music').evaluate((audio) => (audio as HTMLAudioElement).paused),
      )
      .toBe(true);
    await page.evaluate(() => window.postMessage({ type: 'oubao-game-exit' }, location.origin));
    await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'true');
    await returnToDiary.click();
    await expect(page.locator('.game-screen-overlay')).toHaveCount(0);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'false');
    await expect(page.locator('.reading-position')).toContainText('江边悄悄话');
    await expect(page.locator('.book-page[aria-hidden="false"]')).toHaveAttribute(
      'data-page-kind',
      'letter',
    );
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.locator('.reader-controls')).toBeVisible();
    await expect
      .poll(() =>
        page.locator('.background-music').evaluate((audio) => !(audio as HTMLAudioElement).paused),
      )
      .toBe(true);
    await openGame(page);
    await game.locator('body').evaluate(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
      document.documentElement.requestFullscreen = () => Promise.reject(new Error('Unavailable'));
    });
    await game.locator('#startBtn').click();
    await expect(game.locator('#departure')).toHaveClass(/active/);
    await expect(returnToDiary).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(game.locator('body')).toHaveAttribute('data-game-started', 'true');
    expect(await page.locator('.game-screen-overlay iframe').boundingBox()).toEqual({
      x: 0,
      y: 0,
      ...viewport,
    });
    await page.screenshot({ path: `test-results/game-full-play-${viewport.width}.png` });
    await game.getByRole('button', { name: '翻开《鸟类越冬必住榜》' }).click();
    await expect(game.locator('#departureGuide')).not.toHaveClass(/is-hidden/);
    await game.getByRole('button', { name: '返回上一页' }).click();
    await expect(game.locator('#cover')).toHaveClass(/active/);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'true');
    await page.evaluate(() => window.postMessage({ type: 'oubao-game-complete' }, location.origin));
    await page.keyboard.press('ArrowRight');
    await expect(game.locator('#cover')).toHaveClass(/active/);
    expect(errors).toEqual([]);
  });
}

test('通关保留六张壁纸下载，点击结束后卸载游戏并直接恢复原画章末页', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'oubao-hanzhong-journal-v1',
      JSON.stringify({
        stamps: { warm: true, food: true, guard: true },
        quiz: [true, true, true],
        sound: false,
      }),
    );
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const game = await openGame(page);
  await game.locator('#startBtn').click();
  await expect(game.locator('#map')).toHaveClass(/active/);
  await game.locator('#reportEntry').click();
  await expect(game.locator('#report')).toHaveClass(/active/);
  await game.locator('#reportNext').click();
  await game.locator('#reportNext').click();
  await game.locator('#giftBtn').click();
  await game.locator('#openEnvelopeBtn').click();
  await expect(game.locator('#gallery')).toHaveClass(/active/);
  await expect(game.locator('.gallery-art-card')).toHaveCount(6);
  await expect(game.locator('#downloadAllWallpapersBtn')).toHaveAttribute(
    'href',
    /chapter-01-wallpapers.zip$/,
  );
  await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'true');
  await game.getByRole('button', { name: '结束游戏，继续阅读' }).click();
  await expect(page.locator('.game-screen-overlay')).toHaveCount(0);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'false');
  await expect(page.locator('.site-header')).toBeVisible();
  await expect(page.locator('.reader-controls')).toBeVisible();
  await expect(page.locator('.reading-position')).toContainText('江边悄悄话');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-ending-art', 'true');
  const ending = page.locator('.book-page[aria-hidden="false"] .ending-artwork');
  await expect(ending).toHaveAttribute('data-artwork-ready', 'true');
  await expect(ending.locator('.ending-art-layer')).toHaveCount(6);
  await expect(ending.getByRole('button', { name: '下一章 · 汇群' })).toBeEnabled();
  await expect
    .poll(() =>
      page.locator('.background-music').evaluate((audio) => !(audio as HTMLAudioElement).paused),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/game-completed-ending.png' });
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.game-screen-overlay iframe')).toHaveCount(1);
  await expect(page.frameLocator('.game-screen-overlay iframe').locator('#cover')).toHaveClass(
    /active/,
  );
  expect(errors).toEqual([]);
});
