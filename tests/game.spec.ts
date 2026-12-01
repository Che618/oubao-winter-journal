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
  await expect(game.locator('#departure')).toHaveClass(/active/);
  await game.getByRole('button', { name: '翻开《鸟类越冬必住榜》' }).click();
  await expect(game.locator('#departureGuide')).not.toHaveClass(/is-hidden/);
  expect(assetFailures).toEqual([]);

  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  await expect(gamePage.locator('iframe')).toHaveAttribute('data-loaded', 'false');
});
