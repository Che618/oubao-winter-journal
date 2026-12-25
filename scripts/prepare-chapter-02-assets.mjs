import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const source = path.join(root, '红嘴鸥第二章');
const pack = path.join(source, '第二期 汇群 给技术文件包');
const output = path.join(root, 'public/assets/chapter-02');
const pageCrop = { left: 136, top: 418, width: 1240, height: 1835 };

async function ensureFile(file) {
  await fs.access(file);
  return file;
}

await fs.mkdir(output, { recursive: true });
const art = [
  [
    'diary-page.webp',
    path.join(pack, '1第二期 汇群 鸥宝日记内页', '第一页 第二期 汇群 鸥宝日记内页 (1).png'),
    false,
  ],
  [
    'guide-01.webp',
    path.join(pack, '2第二期 汇群 观鸥指南', '第二页', '预览图 汉江观鸥 观鸟指南 四项.png'),
    true,
  ],
  ['guide-02.webp', path.join(pack, '2第二期 汇群 观鸥指南', '第三页', '预览图.png'), true],
  ['guide-03.webp', path.join(pack, '2第二期 汇群 观鸥指南', '第四页', '预览图.png'), true],
  ['game-transition.webp', path.join(pack, '3第二期 汇群 游戏衔接页', '预览效果.png'), true],
];

for (const [name, input, crop] of art) {
  const image = sharp(await ensureFile(input));
  await (crop ? image.extract(pageCrop) : image)
    .webp({ lossless: true })
    .toFile(path.join(output, name));
}

await sharp(await ensureFile(path.join(source, '视频封面.jpg')))
  .resize({ width: 1200, withoutEnlargement: true })
  .webp({ quality: 90 })
  .toFile(path.join(output, 'video-poster.webp'));
await fs.copyFile(await ensureFile(path.join(source, '视频.mp4')), path.join(output, 'video.mp4'));

const photos = path.join(source, '第2期图片');
const photoFiles = (await fs.readdir(photos))
  .filter((name) => /\.(jpe?g|png)$/i.test(name))
  .sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }));
if (photoFiles.length !== 8)
  throw new Error(`Expected 8 chapter photos, found ${photoFiles.length}`);
for (const [index, name] of photoFiles.entries()) {
  await sharp(await ensureFile(path.join(photos, name)))
    .rotate()
    .resize({ width: 1400, withoutEnlargement: true })
    .webp({ quality: 88 })
    .toFile(path.join(output, `photo-${String(index + 1).padStart(2, '0')}.webp`));
}

const gameSource = path.join(source, '鸥鸥找不同');
await fs.cp(gameSource, path.join(root, 'public/assets/game/ouou-find-differences'), {
  recursive: true,
  force: true,
});
// Keep chapter continuation when regenerating from the untouched source game.
const gamePage = path.join(root, 'public/assets/game/ouou-find-differences/index.html');
const gameHtml = await fs.readFile(gamePage, 'utf8');
const stageAnchor = '  window.scrollTo(0,0);';
if (!gameHtml.includes(stageAnchor)) throw new Error('Game stage hook was not found');
await fs.writeFile(
  gamePage,
  gameHtml.replace(
    stageAnchor,
    `${stageAnchor}
  if (window.parent !== window) {
    window.parent.postMessage({
      type: 'oubao-game-stage',
      canContinue: id === 'result' && !!run && run.idx === LEVELS.length - 1 && rewardUnlocked()
    }, window.location.origin);
  }`,
  ),
);
console.log(
  `Prepared chapter 02: ${art.length} designed pages, poster, video, ${photoFiles.length} photos, and game.`,
);
