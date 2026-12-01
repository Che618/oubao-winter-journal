import { test, expect } from '@playwright/test';

test('路线地图后按需加载暖冬互动游戏并可开始旅程', async ({ page }) => {
  const assetFailures: string[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/assets/game/') && response.status() >= 400)
      assetFailures.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  const gamePage = page.locator('.book-page[data-page-kind="game"]');
  await expect(gamePage.locator('iframe')).not.toHaveAttribute('data-loaded', 'true');

  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  await expect(page.locator('.reading-position')).toContainText('来时的路');
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('汉中暖冬游戏');
  const game = page.frameLocator('iframe[title="鸥宝的汉中暖冬手账互动游戏"]');
  await expect(game.locator('#cover')).toHaveClass(/active/);
  await expect(game.locator('.cover-image')).toBeVisible();
  await expect
    .poll(() =>
      page.locator('.background-music').evaluate((audio) => (audio as HTMLAudioElement).paused),
    )
    .toBe(true);

  await game.locator('#startBtn').click();
  await expect(game.locator('body')).toHaveAttribute('data-game-started', 'true');
  await expect(game.locator('#departure')).toHaveClass(/active/);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'true');
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.reader-controls')).toBeHidden();
  await expect
    .poll(() => page.locator('.book-page[aria-hidden="false"] iframe').boundingBox())
    .toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/game-fullscreen.png' });
  await game.getByRole('button', { name: '翻开《鸟类越冬必住榜》' }).click();
  await expect(game.locator('#departureGuide')).not.toHaveClass(/is-hidden/);
  await game.getByRole('button', { name: '返回上一页' }).click();
  await expect(game.locator('#cover')).toHaveClass(/active/);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-game-fullscreen', 'false');
  await expect(page.locator('.site-header')).toBeVisible();
  expect(assetFailures).toEqual([]);

  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  await expect(gamePage.locator('iframe')).toHaveAttribute('data-loaded', 'false');
});

test('浏览器不支持 iframe 全屏时，游戏切换为独立全屏页面且返回可回到日记本', async ({ page }) => {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  const frame = await page.locator('iframe[title="鸥宝的汉中暖冬手账互动游戏"]').elementHandle();
  const child = await frame!.contentFrame();
  await child!.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
  });
  await child!.getByRole('button', { name: '开启寻冬之旅' }).click();
  await expect(page).toHaveURL(/\/assets\/game\/oubao-hanzhong\/index\.html\?fromBook=1&start=1$/);
  await expect(page.locator('body')).toHaveClass(/game-standalone/);
  await expect(page.locator('#departure')).toHaveClass(/active/);
  expect(
    await page.locator('.app').evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return [rect.width, rect.height];
    }),
  ).toEqual([390, 844]);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#startup-cover')).toBeVisible();
});
