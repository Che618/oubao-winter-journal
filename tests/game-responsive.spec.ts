import { test, expect, type Page } from '@playwright/test';

const gameURL = '/assets/game/oubao-hanzhong/index.html';

async function openGame(page: Page, completed = false) {
  if (completed)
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
  await page.goto(gameURL);
  await expect(page.locator('#cover')).toHaveClass(/active/);
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 844, height: 390 },
]) {
  test(`${viewport.width}×${viewport.height} 封面完整、热点对齐，手机与电脑布局可操作`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openGame(page);
    await expect(page.locator('.rotate-tip')).toBeHidden();
    const panel = await page.locator('.app').boundingBox();
    expect(panel).toEqual({
      x: (viewport.width - Math.min(viewport.width, 560)) / 2,
      y: 0,
      width: Math.min(viewport.width, 560),
      height: viewport.height,
    });
    // Wait for the screen's entrance transform before measuring its final layout.
    await expect
      .poll(async () => {
        const bounds = await page.locator('.cover-artwork').boundingBox();
        return bounds!.y + bounds!.height;
      })
      .toBeLessThanOrEqual(viewport.height + 1);
    const cover = await page.locator('.cover-artwork').boundingBox();
    expect(cover!.width / cover!.height).toBeCloseTo(1072 / 1920, 3);
    expect(cover!.x).toBeGreaterThanOrEqual(0);
    expect(cover!.y).toBeGreaterThanOrEqual(0);
    expect(cover!.x + cover!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(cover!.y + cover!.height).toBeLessThanOrEqual(viewport.height + 1);
    const start = await page.locator('#startBtn').boundingBox();
    expect(start!.height).toBeGreaterThanOrEqual(44);
    expect(start!.y).toBeGreaterThan(cover!.y + cover!.height * 0.7);
    expect(start!.y + start!.height).toBeLessThanOrEqual(cover!.y + cover!.height);
    await page.screenshot({
      path: `test-results/game-responsive-cover-${viewport.width}x${viewport.height}.png`,
    });
    await page.locator('#startBtn').click();
    await expect(page.locator('#departure')).toHaveClass(/active/);
    await page.locator('#showGuideBtn').click();
    const takeoff = page.getByRole('button', { name: '长按帮助鸥宝起飞' });
    await takeoff.scrollIntoViewIfNeeded();
    await expect(takeoff).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `test-results/game-responsive-departure-${viewport.width}x${viewport.height}.png`,
    });
  });
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 1366, height: 768 },
]) {
  test(`${viewport.width}px 投喂说明和奖励页可滚动，保存与关闭按钮容易点击`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openGame(page, true);
    await page.locator('#startBtn').click();
    await page.locator('[data-destination="game2"]').click();
    await expect(page.locator('#feedingIntro')).toBeVisible();
    await page.locator('#startFeedingBtn').scrollIntoViewIfNeeded();
    await expect(page.locator('#startFeedingBtn')).toBeInViewport();
    const intro = page.locator('#feedingIntro');
    expect(await intro.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({
      path: `test-results/game-responsive-feeding-intro-${viewport.width}.png`,
    });
    await page.locator('#backBtn').click();
    await page.locator('#reportEntry').click();
    await page.locator('#reportNext').click();
    await page.locator('#reportNext').click();
    await page.locator('#giftBtn').click();
    await page.locator('#openEnvelopeBtn').click();
    await expect(page.locator('#gallery')).toHaveClass(/active/);
    const sizes = await page.locator('.gallery-art-action').evaluateAll((links) =>
      links.map((link) => {
        const rect = link.getBoundingClientRect();
        return [rect.width, rect.height];
      }),
    );
    expect(sizes).toHaveLength(2);
    expect(sizes.every(([width, height]) => width >= 44 && height >= 44)).toBe(true);
    await page.locator('.wallpaper-open').first().click();
    const preview = page.locator('.wallpaper-preview');
    await expect(preview).toBeVisible();
    await expect(preview.locator('.primary-btn')).toBeInViewport();
    const close = preview.locator('.modal-close');
    expect((await close.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `test-results/game-responsive-wallpaper-${viewport.width}.png` });
    await close.click();
    await page.locator('#posterBtn').click();
    await expect(page.locator('#nicknameInput')).toHaveCSS('font-size', '16px');
    await page.locator('#downloadPosterBtn').scrollIntoViewIfNeeded();
    await expect(page.locator('#downloadPosterBtn')).toBeInViewport();
  });
}

for (const input of ['touch', 'mouse'] as const) {
  test(`${input} 飞行操作有效，改变屏幕尺寸不重置关卡，投喂画布跟随尺寸变化`, async ({ page }) => {
    const viewport = input === 'touch' ? { width: 390, height: 844 } : { width: 1366, height: 768 };
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openGame(page);
    await page.locator('#startBtn').click();
    await page.locator('#showGuideBtn').click();
    const takeoff = page.locator('#takeoffBtn');
    await takeoff.scrollIntoViewIfNeeded();
    const hold = (await takeoff.boundingBox())!;
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down();
    await expect(page.locator('#game1')).toHaveClass(/active/);
    await page.mouse.up();
    await page.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof draw>) {
        const image = args[0];
        const sprite =
          image instanceof HTMLImageElement
            ? image.src
            : image instanceof HTMLCanvasElement
              ? image.dataset.sprite
              : undefined;
        if (this.canvas.id === 'flightCanvas' && sprite?.endsWith('/assets/oubao.webp')) {
          const matrix = this.getTransform();
          (window as typeof window & { birdX?: number }).birdX =
            matrix.e / Number(this.canvas.dataset.renderScale || 1);
        }
        return draw.apply(this, args);
      };
    });
    await page.locator('#startFlightBtn').click();
    const canvas = page.locator('#flightCanvas');
    await expect
      .poll(() => page.evaluate(() => (window as typeof window & { birdX?: number }).birdX))
      .toBeGreaterThan(0);
    const before = (await canvas.boundingBox())!;
    const center = before.x + before.width / 2;
    if (input === 'touch') {
      const session = await page.context().newCDPSession(page);
      const y = before.y + before.height * 0.72;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: center, y, id: 1 }],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: before.x + before.width * 0.75, y, id: 1 }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(center, before.y + before.height * 0.72);
      await page.mouse.down();
      await page.mouse.move(before.x + before.width * 0.75, before.y + before.height * 0.72);
      await page.mouse.up();
    }
    await expect
      .poll(() => page.evaluate(() => (window as typeof window & { birdX?: number }).birdX))
      .toBeGreaterThan(before.width * 0.65);
    await page.keyboard.down('ArrowLeft');
    await expect
      .poll(() => page.evaluate(() => (window as typeof window & { birdX?: number }).birdX))
      .toBeLessThan(before.width * 0.5);
    await page.keyboard.up('ArrowLeft');
    const progress = await page
      .locator('#flightProgress')
      .evaluate((el) => parseFloat((el as HTMLElement).style.width));
    await page.setViewportSize(
      input === 'touch' ? { width: 844, height: 390 } : { width: 1024, height: 640 },
    );
    await expect(page.locator('#game1')).toHaveClass(/active/);
    await expect(page.locator('#flightIntro')).toBeHidden();
    await expect
      .poll(() =>
        canvas.evaluate((el) =>
          Math.abs(
            (el as HTMLCanvasElement).width /
              Number((el as HTMLCanvasElement).dataset.renderScale || 1) -
              el.getBoundingClientRect().width,
          ),
        ),
      )
      .toBeLessThan(1);
    await expect
      .poll(() =>
        page
          .locator('#flightProgress')
          .evaluate((el) => parseFloat((el as HTMLElement).style.width)),
      )
      .toBeGreaterThanOrEqual(progress);
    await page.screenshot({ path: `test-results/game-responsive-flight-${input}.png` });
    await page.evaluate(() =>
      localStorage.setItem(
        'oubao-hanzhong-journal-v1',
        JSON.stringify({ stamps: { warm: true }, sound: false }),
      ),
    );
    await page.reload();
    await expect(page.locator('#cover')).toHaveClass(/active/);
    await page.locator('#startBtn').click();
    await page.locator('[data-destination="game2"]').click();
    await page.locator('#startFeedingBtn').click();
    const feeding = page.locator('#feedingCanvas');
    await expect(page.locator('#feedingIntro')).toBeHidden();
    await feeding.click({ position: { x: 100, y: 150 } });
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        feeding.evaluate((el) =>
          Math.abs(
            (el as HTMLCanvasElement).height /
              Number((el as HTMLCanvasElement).dataset.renderScale || 1) -
              el.getBoundingClientRect().height,
          ),
        ),
      )
      .toBeLessThan(1);
    await expect(page.locator('#feedingIntro')).toBeHidden();
    await page.screenshot({ path: `test-results/game-responsive-feeding-${input}.png` });
    expect(errors).toEqual([]);
  });
}
