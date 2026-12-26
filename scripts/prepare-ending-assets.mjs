import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, '红嘴鸥第一章/给技术2026.11.30晚/第一章与第二章衔接页');
const destination = path.join(root, 'public/assets/chapter-01/ending');
await mkdir(destination, { recursive: true });
const reference = await sharp(path.join(source, '第一章与第二章衔接页   预览图.png'))
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const paper = { x: 136, y: 418, width: 1240, height: 1835 };

// Recover the designer's placements from the preview, keeping the supplied lettering intact.
async function locate(file, search, scales = [1]) {
  const metadata = await sharp(path.join(source, file)).metadata();
  let best = { score: Infinity };
  for (const scale of scales) {
    const image = await sharp(path.join(source, file))
      .resize({ width: Math.round(metadata.width * scale) })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const candidates = [];
    for (let y = 0; y < image.info.height; y++) {
      for (let x = 0; x < image.info.width; x++) {
        const p = (y * image.info.width + x) * 4;
        if (image.data[p + 3] > 245 && Math.min(...image.data.subarray(p, p + 3)) < 175)
          candidates.push([x, y, ...image.data.subarray(p, p + 3)]);
      }
    }
    const samples = Array.from(
      { length: Math.min(100, candidates.length) },
      (_, i) => candidates[Math.floor((i * candidates.length) / Math.min(100, candidates.length))],
    );
    if (!samples.length) throw new Error(`No matching pixels: ${file}`);
    const scoreAt = (x, y) => {
      let sum = 0;
      for (const [sx, sy, r, g, b] of samples) {
        const p = ((y + sy) * reference.info.width + x + sx) * 4;
        sum +=
          (reference.data[p] - r) ** 2 +
          (reference.data[p + 1] - g) ** 2 +
          (reference.data[p + 2] - b) ** 2;
      }
      return sum / samples.length;
    };
    for (let y = search.top; y <= search.bottom; y += 2) {
      for (let x = search.left; x <= search.right; x += 2) {
        const score = scoreAt(x, y);
        if (score < best.score)
          best = { x, y, width: image.info.width, height: image.info.height, score, scale };
      }
    }
    if (best.scale === scale) {
      const center = { ...best };
      for (let y = center.y - 2; y <= center.y + 2; y++) {
        for (let x = center.x - 2; x <= center.x + 2; x++) {
          const score = scoreAt(x, y);
          if (score < best.score) best = { ...best, x, y, score };
        }
      }
    }
  }
  if (best.score > 2500) throw new Error(`Layer does not match preview: ${file} (${best.score})`);
  console.log(file, best);
  return best;
}
const scales = (start, end, step) =>
  Array.from({ length: Math.round((end - start) / step) + 1 }, (_, i) =>
    Number((start + i * step).toFixed(4)),
  );
const layers = [];
for (const [file, name, alt, animation, search, sizes] of [
  [
    '爸.png',
    'dad',
    '鸥爸戴着墨镜思考',
    'static',
    { left: 180, right: 270, top: 455, bottom: 535 },
    scales(0.2, 0.25, 0.002),
  ],
  [
    '妈.png',
    'mom',
    '鸥妈托着脸微笑',
    'static',
    { left: 1000, right: 1090, top: 790, bottom: 870 },
    scales(0.92, 1.04, 0.005),
  ],
  [
    '宝.png',
    'oubao',
    '期待下一次相遇的鸥宝',
    'static',
    { left: 770, right: 840, top: 1630, bottom: 1700 },
    scales(0.94, 1.04, 0.005),
  ],
  [
    '渐渐显现出来的效果.png',
    'story',
    '一江相逢，也想听听你的故事',
    'reveal',
    { left: 410, right: 480, top: 1200, bottom: 1310 },
    [1],
  ],
  [
    '渐渐显现出来的效果2.png',
    'meeting',
    '把下一页，留给下一次相遇',
    'reveal',
    { left: 430, right: 500, top: 1350, bottom: 1450 },
    [1],
  ],
  [
    '轻微摇晃效果.png',
    'promise',
    '明天，我要好好认识这条美丽的江。',
    'sway',
    { left: 325, right: 385, top: 1485, bottom: 1540 },
    [1],
  ],
]) {
  const placement = await locate(file, search, sizes);
  await sharp(path.join(source, file))
    .resize({ width: placement.width })
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(destination, `${name}.webp`));
  const { x, y, width, height } = placement;
  layers.push({ src: `chapter-01/ending/${name}.webp`, x, y, width, height, alt, animation });
}
const background = path.join(source, '框架背景页.png');
const sceneOutput = path.join(destination, 'scene.webp');
const sceneBase = await sharp(background).resize({ width: 1200 }).png().toBuffer();
// The supplied chapter ending artwork predates chapter two and contains the baked-in
// label “待更新”. Retouch that label while keeping the paper texture and arrow intact.
const scenePatch = await sharp(sceneBase)
  .extract({ left: 535, top: 1435, width: 210, height: 110 })
  .png()
  .toBuffer();
const updatedLabel = Buffer.from(
  `<svg width="210" height="110" xmlns="http://www.w3.org/2000/svg"><text x="0" y="71" fill="#7da39a" font-family="Microsoft YaHei, sans-serif" font-size="42">已更新</text></svg>`,
);
const finalScene = await sharp(sceneBase)
  .composite([
    { input: scenePatch, left: 320, top: 1435 },
    { input: updatedLabel, left: 320, top: 1435 },
  ])
  .webp({ quality: 94, effort: 6 })
  .toBuffer();
const fs = await import('node:fs/promises');
await fs.writeFile(sceneOutput, finalScene);
await sharp(background)
  .extract({ left: paper.x, top: paper.y, width: paper.width, height: paper.height })
  .resize({ width: 1000 })
  .webp({ quality: 94, effort: 6 })
  .toFile(path.join(destination, 'paper.webp'));
const result = {
  paper,
  scene: 'chapter-01/ending/scene.webp',
  background: 'chapter-01/ending/paper.webp',
  layers,
};
await writeFile(
  path.join(root, 'src/content/chapters/chapter-01-ending.json'),
  JSON.stringify(result, null, 2) + '\n',
);
console.log('Created chapter ending from original background and six supplied layers.');
