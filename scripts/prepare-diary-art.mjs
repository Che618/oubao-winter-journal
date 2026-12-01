import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const originals = path.join(root, '红嘴鸥第一章');
const output = path.join(root, 'public/assets/chapter-01');
await mkdir(output, { recursive: true });
const diaryBase = path.join(originals, '第一章 平面素材打包/日记本设计素材/欧宝日记（无脚印）.jpg');
const footprint = path.join(originals, '第一章 平面素材打包/日记本设计素材/欧宝脚印.png');
await sharp(diaryBase)
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-base.webp'));
await sharp(footprint)
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-footprint.webp'));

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

console.log('已按无脚印日记 JPG 和原始欧宝脚印 PNG 生成网页图层，原素材保持不变。');
