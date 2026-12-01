import { test, expect } from '@playwright/test';

async function openMap(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
}

test('海鸥沿路线飞行，支持暂停、复位、离页停止和关闭动效', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openMap(page);
  const active = page.locator('.book-page[aria-hidden="false"]');
  const gull = active.locator('.migration-gull');
  const initial = await gull.getAttribute('style');
  await page.evaluate(() => {
    const audio = window.AudioContext;
    const original = audio.prototype.createOscillator;
    (window as typeof window & { stopBeepCount: number }).stopBeepCount = 0;
    audio.prototype.createOscillator = function () {
      (window as typeof window & { stopBeepCount: number }).stopBeepCount += 1;
      return original.call(this);
    };
  });
  await expect(active).toHaveAttribute('data-motion-ready', 'true');
  await expect(active.locator('.migration-mascot')).toHaveCSS('animation-name', 'migration-float');
  await active.getByRole('button', { name: '沿路线飞行' }).click();
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect
    .poll(() =>
      gull.evaluate((el) => el.getAnimations().some((a) => (a.currentTime as number) > 100)),
    )
    .toBe(true);
  // 加速浏览器动画时间，验证终点与完成状态，无需让测试空等整段飞行。
  await gull.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(active.locator('[role="status"]').first()).toContainText('汉中');
  await expect(active.locator('.migration-point.is-ping')).toHaveCount(1);
  expect(
    await page.evaluate(() => (window as typeof window & { stopBeepCount: number }).stopBeepCount),
  ).toBe(1);
  expect(await gull.getAttribute('style')).not.toBe(initial);
  await active.getByRole('button', { name: '还原位置' }).click();
  expect(await gull.getAttribute('style')).toBe(initial);
  await active.getByRole('button', { name: '沿路线飞行' }).click();
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('汉中暖冬游戏');
  await expect(page.locator('.book-page[aria-hidden="false"] iframe')).toHaveAttribute(
    'data-loaded',
    'true',
  );
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-map-page', 'false');
  await expect
    .poll(() => page.locator('.migration-gull').evaluate((el) => el.getAnimations().length))
    .toBe(0);
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('汉中暖冬游戏');
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.getByRole('button', { name: '装饰动效' }).click();
  await expect(active.locator('.migration-mascot')).toHaveCSS('animation-name', 'none');
  await active.getByRole('button', { name: '沿路线飞行' }).click();
  await expect.poll(() => gull.evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('连续拖动只测量一次地图，位置更新跟随指针且没有误翻页', async ({ page }) => {
  await openMap(page);
  const gull = page.locator('.book-page[aria-hidden="false"] .migration-gull');
  const initial = await gull.boundingBox();
  const board = page.locator('.book-page[aria-hidden="false"] .migration-board');
  const mapBox = await board.boundingBox();
  const mapWidth = mapBox!.width;
  const targetX = initial!.x + initial!.width / 2 + 30;
  const targetY = initial!.y + initial!.height / 2 + 70;
  await page.evaluate(() => {
    const original = Element.prototype.getBoundingClientRect;
    (window as unknown as { mapMeasurements: number }).mapMeasurements = 0;
    Element.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('migration-board'))
        (window as unknown as { mapMeasurements: number }).mapMeasurements++;
      return original.call(this);
    };
  });
  await page.mouse.move(initial!.x + initial!.width / 2, initial!.y + initial!.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetX, targetY, { steps: 30 });
  const during = await gull.boundingBox();
  const actual = {
    x: ((during!.x + during!.width / 2 - mapBox!.x) / mapWidth) * 2480,
    y: ((during!.y + during!.height / 2 - mapBox!.y) / mapWidth) * 2480,
  };
  const route = await page.evaluate(async () => {
    const response = await fetch('/src/content/chapters/chapter-01-route.json');
    return (await response.json()).map((point: { x: number; y: number }) => [point.x, point.y]);
  });
  const routeDistance = Math.min(
    ...route.slice(0, -1).map((start, index) => {
      const end = route[index + 1];
      const dx = end[0] - start[0],
        dy = end[1] - start[1];
      const amount = Math.max(
        0,
        Math.min(
          1,
          ((actual.x - start[0]) * dx + (actual.y - start[1]) * dy) / (dx * dx + dy * dy),
        ),
      );
      return Math.hypot(actual.x - start[0] - amount * dx, actual.y - start[1] - amount * dy);
    }),
  );
  expect(routeDistance).toBeLessThan(2);
  await page.mouse.up();
  const after = await gull.boundingBox();
  expect(after!.x).toBeCloseTo(during!.x, 0);
  expect(after!.y).toBeCloseTo(during!.y, 0);
  expect(
    await page.evaluate(() => (window as unknown as { mapMeasurements: number }).mapMeasurements),
  ).toBe(1);
  await expect(page.locator('.reading-position')).toContainText('来时的路');
});

test('地图不依赖翻书组件给图片补src，目录直达后自行加载所有图层', async ({ page }) => {
  await page.addInitScript(() => {
    const select = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function (selector: string) {
      if (this.classList.contains('page-journey') && selector === 'img[data-src]')
        return select.call(this, '[data-test-no-external-image-loader]');
      return select.call(this, selector);
    } as typeof Element.prototype.querySelectorAll;
  });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  const images = page.locator('.book-page[aria-hidden="false"] .migration-board img');
  await expect(images).toHaveCount(10);
  await expect
    .poll(() =>
      images.evaluateAll((elements) =>
        elements.every((image) => image.complete && image.naturalWidth > 0),
      ),
    )
    .toBe(true);
});

test('地图延后加载失败可重试，切页及放大返回后图片仍可见', async ({ page }) => {
  const mapRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/migration/')) mapRequests.push(request.url());
  });
  await page.route('**/migration/map.webp', (route) => route.abort());
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  expect(mapRequests).toHaveLength(0);
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  await expect(page.getByRole('button', { name: '地图加载未完成，点击重试' })).toBeVisible();
  await page.unroute('**/migration/map.webp');
  await page.getByRole('button', { name: '地图加载未完成，点击重试' }).click();
  const image = page.locator('.book-page[aria-hidden="false"] .migration-base');
  await expect
    .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('汉中暖冬游戏');
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(image).toBeVisible();
  await page.getByRole('button', { name: '放大操作' }).click();
  await expect(
    page.getByRole('dialog', { name: '放大迁徙地图' }).locator('.migration-base'),
  ).toBeVisible();
  await page.getByRole('button', { name: '关闭放大地图' }).click();
  await expect
    .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(image).toBeVisible();
});

test('不支持容器查询单位的浏览器中地图仍具有实际宽高', async ({ page }) => {
  await page.route('**/src/migration.css*', async (route) => {
    const response = await route.fetch();
    const css = (await response.text()).replace(/[^{};]*(?:container-type|cqw|cqh)[^{};]*;/g, '');
    await route.fulfill({ response, body: css });
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  const board = page.locator('.book-page[aria-hidden="false"] .migration-board');
  await expect(board).toBeVisible();
  await expect
    .poll(() =>
      board.evaluate((element) => {
        const fit = element.parentElement!;
        const rect = element.getBoundingClientRect();
        return (
          rect.width > 100 &&
          rect.height > 100 &&
          rect.width <= fit.clientWidth + 1 &&
          rect.height <= fit.clientHeight + 1
        );
      }),
    )
    .toBe(true);
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test(`${viewport.width}px 原地图分层完整，海鸥与六个地标能拖动、放大、复位且不误翻页`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('.flip-engine[data-ready="true"]').waitFor();
    await page.getByRole('button', { name: '打开全书目录' }).click();
    await page
      .locator('.section-tabs')
      .getByRole('button', { name: '来时的路', exact: true })
      .click();
    const active = page.locator('.book-page[aria-hidden="false"]');
    const position = await page.locator('.reading-position').textContent();
    await expect(active.locator('.migration-board')).toHaveCount(1);
    await expect(active.locator('.migration-board')).toBeVisible();
    await expect
      .poll(() =>
        active
          .locator('.migration-board img')
          .evaluateAll((images) =>
            images.every((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await expect(active.locator('.migration-point')).toHaveCount(6);
    await expect(active.locator('.journey-path')).toHaveCount(0);
    const layout = await active.locator('.migration-inner').evaluate((element) => ({
      clipped: element.scrollHeight > element.clientHeight + 1,
      boardWidth: element.querySelector('.migration-board')!.getBoundingClientRect().width,
      pageWidth: element.clientWidth,
    }));
    expect(layout.clipped).toBe(false);
    expect(layout.boardWidth).toBeGreaterThan(layout.pageWidth * 0.93);
    await expect(
      active.locator('.migration-note, .migration-guide, .migration-inner .migration-detail'),
    ).toHaveCount(0);
    await expect(active.locator('.page-footer')).not.toBeVisible();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-map-page', 'true');
    await page.screenshot({ path: `test-results/migration-${viewport.width}.png` });
    const gull = active.getByRole('button', { name: '拖动海鸥探索迁徙路线' });
    const initial = await gull.getAttribute('style');
    const box = await gull.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2 - 10, box!.y + box!.height / 2 + 80, {
      steps: 10,
    });
    await page.mouse.up();
    expect(await gull.getAttribute('style')).not.toBe(initial);
    await expect(page.locator('.reading-position')).toHaveText(position!);
    await active.getByRole('button', { name: '放大操作' }).click();
    const dialog = page.getByRole('dialog', { name: '放大迁徙地图' });
    await expect(dialog).toBeVisible();
    // 先把海鸥移到路线左侧，避免已移动的海鸥覆盖接下来逐个拖动的地标。
    const expandedGull = dialog.getByRole('button', { name: '拖动海鸥探索迁徙路线' });
    await expandedGull.focus();
    for (let i = 0; i < 10; i++) await expandedGull.press('ArrowLeft');
    const landmark = dialog.getByRole('button', { name: '拖动地点：西伯利亚', exact: true });
    await landmark.scrollIntoViewIfNeeded();
    const pointStyle = await landmark.getAttribute('style');
    const pointBox = await landmark.boundingBox();
    await page.mouse.move(pointBox!.x + pointBox!.width / 2, pointBox!.y + pointBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      pointBox!.x + pointBox!.width / 2 + 40,
      pointBox!.y + pointBox!.height / 2 + 15,
      { steps: 5 },
    );
    await page.mouse.up();
    expect(await landmark.getAttribute('style')).not.toBe(pointStyle);
    await expect(dialog.locator('.migration-detail')).toContainText('西伯利亚');
    for (const label of ['内蒙古自治区', '宁夏沙湖', '延安·延河', '西安', '汉中·汉江']) {
      const point = dialog.getByRole('button', { name: `拖动地点：${label}`, exact: true });
      await point.scrollIntoViewIfNeeded();
      const original = await point.getAttribute('style');
      const rect = await point.boundingBox();
      await page.mouse.move(rect!.x + rect!.width / 2, rect!.y + rect!.height / 2);
      await page.mouse.down();
      await page.mouse.move(rect!.x + rect!.width / 2 - 30, rect!.y + rect!.height / 2, {
        steps: 4,
      });
      await page.mouse.up();
      expect(await point.getAttribute('style')).not.toBe(original);
      await expect(dialog.locator('.migration-detail')).toContainText(label);
    }
    await page.screenshot({ path: `test-results/migration-expanded-${viewport.width}.png` });
    await page.getByRole('button', { name: '关闭放大地图' }).click();
    await expect(dialog).not.toBeVisible();
    await expect
      .poll(() =>
        active
          .locator('.migration-base')
          .evaluate((image) => (image as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await active.getByRole('button', { name: '还原位置' }).click();
    expect(await gull.getAttribute('style')).toBe(initial);
    // 键盘也能选择与移动，保持书页本身不动。
    const xian = active.getByRole('button', { name: '拖动地点：西安', exact: true });
    const before = await xian.getAttribute('style');
    await xian.focus();
    await xian.press('ArrowRight');
    expect(await xian.getAttribute('style')).not.toBe(before);
    await expect(active.locator('.migration-inner [role="status"]')).toContainText('西安');
    await expect(page.locator('.reading-position')).toHaveText(position!);
  });
}

test('触屏拖动地图海鸥时，不触发书本翻页', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  const gull = page.getByRole('button', { name: '拖动海鸥探索迁徙路线' });
  const before = await gull.getAttribute('style');
  const box = await gull.boundingBox();
  const session = await context.newCDPSession(page);
  const x = box!.x + box!.width / 2,
    y = box!.y + box!.height / 2;
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 5; i++)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + i * 8, y: y + i * 10 }],
    });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await gull.getAttribute('style')).not.toBe(before);
  await expect(page.locator('.reading-position')).toContainText('来时的路');
  await page.getByRole('button', { name: '放大操作' }).click();
  const scroller = page.locator('.migration-expanded');
  const viewport = await scroller.boundingBox();
  const startX = viewport!.x + viewport!.width - 45,
    startY = viewport!.y + 45;
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: startX, y: startY }],
  });
  for (let i = 1; i <= 6; i++)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: startX - i * 20, y: startY }],
    });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await expect(page.locator('.reading-position')).toContainText('来时的路');
});
