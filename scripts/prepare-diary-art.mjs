import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const originals = path.join(root, '红嘴鸥第一章');
const output = path.join(root, 'public/assets/chapter-01');
await mkdir(output, { recursive: true });
const files = await readdir(originals);
const footprints = [
  { x: 232, y: 1546, w: 70, h: 78 },
  { x: 298, y: 1589, w: 70, h: 76 },
  { x: 381, y: 1546, w: 72, h: 78 },
  { x: 449, y: 1589, w: 72, h: 76 },
  { x: 540, y: 1546, w: 72, h: 78 },
  { x: 607, y: 1589, w: 72, h: 76 },
  { x: 687, y: 1546, w: 72, h: 78 },
  { x: 750, y: 1589, w: 76, h: 76 },
  { x: 836, y: 1546, w: 72, h: 78 },
];
const baseScene = path.join(root, 'public/assets/notebook-scene.webp');
const pageFrame = { left: 136, top: 418, width: 1240, height: 1835 };

for (const [prefix, name] of [
  ['欧宝日记1', 'diary-1.webp'],
  ['欧宝日记2', 'diary-2.webp'],
]) {
  const file = files.find((item) => item.startsWith(prefix) && item.endsWith('.png'));
  if (!file) throw new Error(`Missing diary artwork: ${prefix}`);
  const input = path.join(originals, file);
  // PNGs are complete scenes with a notebook. Crop only the paper and place it into the book's paper rectangle on the original full scene.
  const cleanPaper = await sharp(input)
    .extract({ left: 115, top: 132, width: 1052, height: 1560 })
    .png()
    .toBuffer();
  await sharp(baseScene)
    .composite([
      {
        input: await sharp(cleanPaper)
          .resize({ width: pageFrame.width, height: pageFrame.height })
          .png()
          .toBuffer(),
        left: pageFrame.left,
        top: pageFrame.top,
      },
    ])
    .webp({ quality: 91, effort: 6 })
    .toFile(path.join(output, name));
  await Promise.all(
    footprints.map(async ({ x, y, w, h }, index) => {
      await sharp(input)
        .extract({ left: x, top: y, width: w, height: h })
        .webp({ quality: 92, alphaQuality: 100, effort: 6 })
        .toFile(path.join(output, `diary-step-${index + 1}.webp`));
    }),
  );
}

const cover = path.join(root, 'public/assets/notebook-title.webp');
const blank = path.join(root, 'public/assets/notebook-blank.webp');
const titleRect = { left: 270, top: 1400, width: 760, height: 190 };
const subtitleRect = { left: 350, top: 1598, width: 590, height: 65 };
await sharp(cover)
  .composite(
    await Promise.all(
      [titleRect, subtitleRect].map(async (rect) => ({
        input: await sharp(blank).extract(rect).png().toBuffer(),
        left: rect.left,
        top: rect.top,
      })),
    ),
  )
  .resize({ width: 900 })
  .webp({ quality: 90 })
  .toFile(path.join(output, 'cover-writing-base.webp'));
for (const [rect, name] of [
  [titleRect, 'cover-writing-title.webp'],
  [subtitleRect, 'cover-writing-subtitle.webp'],
])
  await sharp(cover).extract(rect).webp({ quality: 93 }).toFile(path.join(output, name));

console.log('两张鸥宝日记场景与逐步脚印图层已生成，原始PNG保持不变。');
