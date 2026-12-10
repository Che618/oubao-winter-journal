import { test, expect } from '@playwright/test';
import sharp from 'sharp';

function completedGameState() {
  localStorage.setItem(
    'oubao-hanzhong-journal-v1',
    JSON.stringify({
      stamps: { warm: true, food: true, guard: true },
      quiz: [true, true, true],
      sound: false,
    }),
  );
}

test('首页图片和正文字体慢加载时，应用仍并行初始化书页', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/homepage-logo\.webp$|diary-kai.*\.woff2$/, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await expect(page.locator('#startup-cover')).toBeVisible();
    release();
    await expect(page.locator('#startup-cover')).toHaveCount(0);
    await page.getByRole('button', { name: '翻开我们的故事' }).click();
    await expect(page.locator('.book-page[aria-hidden="false"] .diary-art-inner')).toHaveAttribute(
      'data-artwork-ready',
      'true',
    );
  } finally {
    release();
  }
});

test('书本静止后停止重写页面样式，翻页后仍可继续操作', async ({ page }) => {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await expect(page.locator('#startup-cover')).toHaveCount(0);
  await expect(page.locator('.cover-writing')).toHaveAttribute('data-artwork-ready', 'true');
  const writes = await page.locator('.flip-engine').evaluate(
    (engine) =>
      new Promise<number>((resolve) => {
        let count = 0;
        const observer = new MutationObserver((records) => {
          count += records.length;
        });
        observer.observe(engine, { subtree: true, attributes: true, attributeFilter: ['style'] });
        setTimeout(() => {
          observer.disconnect();
          resolve(count);
        }, 600);
      }),
  );
  console.log(`PERF idle book style writes / 600ms: ${writes}`);
  expect(writes).toBeLessThan(5);
  await page.getByRole('button', { name: '翻开我们的故事' }).click();
  await expect(page.locator('.reading-position')).toContainText('鸥宝日记');
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('全书目录');
});

test('游戏覆盖书本后，后台书页不再持续绘制', async ({ page }) => {
  await page.addInitScript(completedGameState);
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await expect(page.locator('#startup-cover')).toHaveCount(0);
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '汉江影像', exact: true })
    .click();
  await expect(page.locator('.album-carousel img[src]')).toHaveCount(18);
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '汉中暖冬游戏', exact: true })
    .click();
  const game = page.frameLocator('.game-screen-overlay iframe');
  await expect(game.locator('#cover')).toHaveClass(/active/);
  await expect(page.locator('.album-carousel img[src]')).toHaveCount(0);
  expect(await page.locator('.book-page.is-preloaded').count()).toBeLessThanOrEqual(3);
  const writes = await page.locator('.flip-engine').evaluate(
    (engine) =>
      new Promise<number>((resolve) => {
        let count = 0;
        const observer = new MutationObserver((records) => {
          count += records.length;
        });
        observer.observe(engine, { subtree: true, attributes: true, attributeFilter: ['style'] });
        setTimeout(() => {
          observer.disconnect();
          resolve(count);
        }, 600);
      }),
  );
  expect(writes).toBe(0);
  await game.locator('#startBtn').click();
  await expect(game.locator('#map')).toHaveClass(/active/);
});

test('高像素比手机在CPU减速下限制画布开销，重复开始和投喂点击仍可正常响应', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  try {
    await context.addInitScript(completedGameState);
    await context.addInitScript(() => {
      Math.random = () => 0.1;
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof draw>) {
        const image = args[0];
        if (
          this.canvas.id === 'feedingCanvas' &&
          image instanceof HTMLCanvasElement &&
          image.dataset.sprite?.endsWith('/feeding/fish.webp')
        ) {
          const transform = this.getTransform();
          const ratio = Number(this.canvas.dataset.renderScale || 1);
          (window as typeof window & { foodTarget?: { x: number; y: number } }).foodTarget = {
            x: transform.e / ratio,
            y: transform.f / ratio,
          };
        }
        return draw.apply(this, args);
      };
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto('/assets/game/oubao-hanzhong/index.html');
    await expect(page.locator('#cover')).toHaveClass(/active/);
    await page.locator('#startBtn').click();
    await page.locator('[data-destination="game2"]').click();
    const start = page.locator('#startFeedingBtn');
    await expect(start).toBeEnabled();
    await start.evaluate((element) => {
      (element as HTMLButtonElement).click();
      (element as HTMLButtonElement).click();
    });
    const canvas = page.locator('#feedingCanvas');
    const pixels = await canvas.evaluate(
      (element) => (element as HTMLCanvasElement).width * (element as HTMLCanvasElement).height,
    );
    console.log(`PERF phone DPR=3 canvas pixels: ${pixels}`);
    expect(pixels).toBeLessThanOrEqual(1002000);
    const writes = await page.locator('#feedingHud').evaluate(
      (hud) =>
        new Promise<number>((resolve) => {
          let count = 0;
          const observer = new MutationObserver((records) => {
            count += records.length;
          });
          observer.observe(hud, {
            subtree: true,
            attributes: true,
            childList: true,
            characterData: true,
          });
          setTimeout(() => {
            observer.disconnect();
            resolve(count);
          }, 1000);
        }),
    );
    console.log(`PERF feeding HUD mutations / second: ${writes}`);
    expect(writes).toBeLessThanOrEqual(16);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const target = (window as typeof window & { foodTarget?: { x: number; y: number } })
            .foodTarget;
          return !!target && target.y > 100 && target.y < innerHeight - 100;
        }),
      )
      .toBe(true);
    await canvas.evaluate((element) => {
      const target = (window as typeof window & { foodTarget?: { x: number; y: number } })
        .foodTarget!;
      const rect = element.getBoundingClientRect();
      element.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          isPrimary: true,
          pointerType: 'touch',
          button: 0,
          clientX: rect.left + target.x,
          clientY: rect.top + target.y,
        }),
      );
    });
    await expect(page.locator('#feedingValue')).toHaveText('1');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.screenshot({ path: 'test-results/performance-mobile-feeding.png' });
    await page.locator('#backBtn').click();
    await expect(page.locator('#map')).toHaveClass(/active/);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('明信片提前生成PNG，改昵称不下载旧图，点击保存不再临时编码', async ({ page }) => {
  await page.addInitScript(completedGameState);
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    (window as typeof window & { posterEncodes: number }).posterEncodes = 0;
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      (window as typeof window & { posterEncodes: number }).posterEncodes++;
      encode.call(this, (blob) => setTimeout(() => callback(blob), 350), ...args);
    };
  });
  await page.goto('/assets/game/oubao-hanzhong/index.html');
  await expect(page.locator('#cover')).toHaveClass(/active/);
  await page.locator('#startBtn').click();
  await page.locator('#reportEntry').click();
  await page.locator('#reportNext').click();
  await page.locator('#reportNext').click();
  await page.locator('#giftBtn').click();
  await page.locator('#openEnvelopeBtn').click();
  await expect(page.locator('#gallery')).toHaveClass(/active/);
  await page.locator('#posterBtn').click();
  const save = page.locator('#downloadPosterBtn');
  await page.locator('#nicknameInput').fill('冬日小鸥');
  await expect(save).toHaveAttribute('aria-disabled', 'true');
  await expect(save).toHaveAttribute('aria-disabled', 'false');
  await expect(save).toHaveAttribute('download', '冬日小鸥-汉中护鸥明信片.png');
  const image = page.locator('#posterImage');
  await expect(image).toBeVisible();
  expect(
    await image.evaluate(
      (element) =>
        !element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    ),
  ).toBe(false);
  const before = await page.evaluate(
    () => (window as typeof window & { posterEncodes: number }).posterEncodes,
  );
  await page.screenshot({ path: 'test-results/performance-poster-save-ready.png' });
  const downloading = page.waitForEvent('download');
  await save.click();
  const download = await downloading;
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  const metadata = await sharp((await download.path())!).metadata();
  expect([metadata.width, metadata.height]).toEqual([750, 1200]);
  expect(download.suggestedFilename()).toBe('冬日小鸥-汉中护鸥明信片.png');
  expect(
    await page.evaluate(() => (window as typeof window & { posterEncodes: number }).posterEncodes),
  ).toBe(before);
});
