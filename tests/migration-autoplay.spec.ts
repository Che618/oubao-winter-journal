import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const route = JSON.parse(readFileSync('src/content/chapters/chapter-01-route.json', 'utf8')) as {
  x: number;
  y: number;
}[];

async function openMap(page: Page) {
  await page.goto('/');
  await page.locator('.flip-engine[data-ready="true"]').waitFor();
  await page.getByRole('button', { name: '打开全书目录' }).click();
  await page
    .locator('.section-tabs')
    .getByRole('button', { name: '来时的路', exact: true })
    .click();
  return page.locator('.book-page[aria-hidden="false"]');
}
async function paint(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
function distanceToRoute(point: { x: number; y: number }) {
  return Math.min(
    ...route.slice(1).map((end, index) => {
      const start = route[index],
        dx = end.x - start.x,
        dy = end.y - start.y;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy || 1),
        ),
      );
      return Math.hypot(point.x - start.x - dx * t, point.y - start.y - dy * t);
    }),
  );
}

test('进入地图不用点击就沿路线飞一遍，途经站点高亮，结束不循环，重进再启航', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const active = await openMap(page);
  const fly = active.getByRole('button', { name: '沿路线飞行' });
  const gull = active.locator('.migration-gull');
  await expect(fly).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() =>
      gull.evaluate((el) =>
        el.getAnimations().some((animation) => Number(animation.currentTime) > 100),
      ),
    )
    .toBe(true);
  const lengths = [0];
  for (let i = 1; i < route.length; i++)
    lengths.push(
      lengths[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y),
    );
  const nearest = route.reduce(
    (best, point, i) =>
      Math.hypot(point.x - 1361, point.y - 2045) <
      Math.hypot(route[best].x - 1361, route[best].y - 2045)
        ? i
        : best,
    0,
  );
  const progress = lengths[nearest] / lengths.at(-1)!;
  await gull.evaluate((el, ratio) => {
    const animation = el.getAnimations()[0];
    animation.pause();
    animation.currentTime = Number(animation.effect!.getTiming().duration) * ratio;
  }, progress);
  await paint(page);
  await expect(
    active.getByRole('button', { name: '拖动地点：内蒙古自治区', exact: true }),
  ).toHaveClass(/is-ping/);
  await page.screenshot({ path: 'test-results/map-autoplay-station.png' });
  await gull.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
  await expect(fly).toHaveAttribute('aria-pressed', 'false');
  await expect(active.locator('.migration-inner [role="status"]')).toContainText('汉中');
  await paint(page);
  expect(await gull.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(fly).toHaveAttribute('aria-pressed', 'true');
});

for (const input of ['touch', 'mouse'] as const) {
  test(`${input} 中途接手不跳回起点，拖动仍限定在线路上，暂停后可继续`, async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(
      input === 'touch' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    );
    const active = await openMap(page);
    const fly = active.getByRole('button', { name: '沿路线飞行' });
    const gull = active.locator('.migration-gull');
    await expect(fly).toHaveAttribute('aria-pressed', 'true');
    await gull.evaluate((el) => {
      const animation = el.getAnimations()[0];
      animation.pause();
      animation.currentTime = Number(animation.effect!.getTiming().duration) * 0.35;
    });
    await paint(page);
    const before = (await gull.boundingBox())!;
    const x = before.x + before.width / 2,
      y = before.y + before.height / 2;
    const session = input === 'touch' ? await context.newCDPSession(page) : null;
    if (session)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
    await expect(fly).toHaveAttribute('aria-pressed', 'false');
    const paused = (await gull.boundingBox())!;
    expect(paused.x).toBeCloseTo(before.x, 0);
    expect(paused.y).toBeCloseTo(before.y, 0);
    if (session) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + 35, y: y + 30 }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(x + 35, y + 30, { steps: 5 });
      await page.mouse.up();
    }
    const bird = (await gull.boundingBox())!,
      board = (await active.locator('.migration-board').boundingBox())!;
    expect(
      distanceToRoute({
        x: ((bird.x + bird.width / 2 - board.x) / board.width) * 2480,
        y: ((bird.y + bird.height / 2 - board.y) / board.height) * 3508,
      }),
    ).toBeLessThan(2);
    await expect(page.locator('.reading-position')).toContainText('来时的路');
    await paint(page);
    expect(await gull.evaluate((el) => el.getAnimations().length)).toBe(0);
    await fly.click();
    await expect(fly).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => gull.evaluate((el) => el.getAnimations().length)).toBe(1);
    const duration = await gull.evaluate((el) =>
      Number(el.getAnimations()[0].effect!.getTiming().duration),
    );
    expect(duration).toBeLessThan(10000);
    await page.screenshot({ path: `test-results/map-autoplay-handoff-${input}.png` });
    await fly.click();
    await expect(fly).toHaveAttribute('aria-pressed', 'false');
    await active.getByRole('button', { name: '还原位置' }).click();
    await paint(page);
    expect(await gull.evaluate((el) => el.getAnimations().length)).toBe(0);
  });
}

test('地图图层没加载完不提前飞行，翻离后不启动，返回时自动启航', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/migration/route.webp', async (request) => {
    await gate;
    await request.continue();
  });
  const active = await openMap(page);
  await expect(active).toHaveAttribute('data-motion-ready', 'true');
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await paint(page);
  expect(await active.locator('.migration-gull').evaluate((el) => el.getAnimations().length)).toBe(
    0,
  );
  await page.getByRole('button', { name: '上一页', exact: true }).click();
  await expect(page.locator('.reading-position')).toContainText('鸟瞰汉江');
  release();
  await expect
    .poll(() =>
      page.locator('.migration-route').evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(await page.locator('.migration-gull').evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('等待加载时用户先操作，也不会在加载完成后被自动飞行抢回控制', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/migration/route.webp', async (request) => {
    await gate;
    await request.continue();
  });
  const active = await openMap(page);
  const gull = active.locator('.migration-gull');
  await gull.focus();
  await gull.press('ArrowDown');
  const point = await gull.getAttribute('style');
  release();
  await expect
    .poll(() =>
      active
        .locator('.migration-board img')
        .evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0)),
    )
    .toBe(true);
  await paint(page);
  await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(await gull.getAttribute('style')).toBe(point);
});

for (const preference of ['reduce', 'off'] as const) {
  test(`${preference} 设置下不自动飞行，也不直接跳到终点`, async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: preference === 'reduce' ? 'reduce' : 'no-preference',
    });
    if (preference === 'off') {
      await page.goto('/');
      await page.locator('.flip-engine[data-ready="true"]').waitFor();
      await page.getByRole('button', { name: '装饰动效' }).click();
    }
    const active = await openMap(page);
    await expect
      .poll(() =>
        active
          .locator('.migration-board img')
          .evaluateAll((images) =>
            images.every((image) => image.complete && image.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await paint(page);
    await expect(active.getByRole('button', { name: '沿路线飞行' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(
      await active.locator('.migration-gull').evaluate((el) => el.getAnimations().length),
    ).toBe(0);
    await expect(active.locator('.migration-inner [role="status"]')).toContainText('西伯利亚');
  });
}
