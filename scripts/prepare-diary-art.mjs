import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createUnletteredCover,
  createBareCover,
  photoRect,
  titleRect,
  subtitleRect,
  invitationRect,
} from './cover-artwork.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const originals = path.join(root, '红嘴鸥第一章');
const output = path.join(root, 'public/assets/chapter-01');
await mkdir(output, { recursive: true });
const diaryBase = path.join(originals, '图/image.png');
const footprint = path.join(originals, '第一章 平面素材打包/日记本设计素材/欧宝脚印.png');
await sharp(diaryBase)
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-base.webp'));
// Only the flat paper belongs inside the shared flip-book page; the surrounding scene stays fixed.
await sharp(diaryBase)
  .extract({ left: 111, top: 127, width: 1007, height: 1490 })
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-paper.webp'));
// The second supplied page already includes its footprints; preserve them in the artwork.
await sharp(path.join(originals, '图/日记2.png'))
  .extract({ left: 136, top: 156, width: 1240, height: 1835 })
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-paper-2.webp'));
await sharp(footprint)
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(output, 'diary-footprint.webp'));

const cover = path.join(root, 'public/assets/notebook-title.webp');
await sharp(await createBareCover(root))
  .resize({ width: 900 })
  .webp({ quality: 90, effort: 6 })
  .toFile(path.join(output, 'cover-paper.webp'));
await sharp(await createUnletteredCover(root))
  .extract(photoRect)
  .resize({ width: 900 })
  .webp({ quality: 93, effort: 6 })
  .toFile(path.join(output, 'cover-photo.webp'));
await sharp(await createUnletteredCover(root))
  .resize({ width: 900 })
  .webp({ quality: 90, effort: 6 })
  .toFile(path.join(output, 'cover-unlettered.webp'));
for (const [rect, name] of [
  [titleRect, 'cover-writing-title.webp'],
  [subtitleRect, 'cover-writing-subtitle.webp'],
  [invitationRect, 'cover-writing-invitation.webp'],
])
  await sharp(cover).extract(rect).webp({ quality: 93 }).toFile(path.join(output, name));

// Preserve the original painted lettering while isolating its five glyphs.
const title = await sharp(cover)
  .extract(titleRect)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const alpha = new Uint8Array(title.info.width * title.info.height);
const columns = new Uint32Array(title.info.width);
for (let y = 0; y < title.info.height; y++) {
  for (let x = 0; x < title.info.width; x++) {
    const index = y * title.info.width + x;
    const pixel = index * 4;
    const r = title.data[pixel],
      g = title.data[pixel + 1],
      b = title.data[pixel + 2];
    const blue = Math.min(b - r - 12, g - r - 6);
    alpha[index] = Math.round(Math.max(0, Math.min(1, blue / 40)) * 255);
    if (alpha[index] > 200) columns[x]++;
  }
}
const groups = [];
for (let x = 0; x < columns.length; x++) {
  if (columns[x] < 3) continue;
  const previous = groups.at(-1);
  if (previous && x - previous.end <= 8) previous.end = x;
  else groups.push({ start: x, end: x });
}
const letters = groups.filter((group) => group.end - group.start > 40);
if (letters.length !== 5) throw new Error(`Expected five title glyphs, found ${letters.length}`);
for (let index = 0; index < alpha.length; index++) title.data[index * 4 + 3] = alpha[index];
const glyphs = [];
for (const [index, letter] of letters.entries()) {
  const left = Math.max(0, letter.start - 3);
  const width = Math.min(title.info.width, letter.end + 4) - left;
  const name = `cover-title-glyph-${index + 1}.webp`;
  await sharp(title.data, {
    raw: { width: title.info.width, height: title.info.height, channels: 4 },
  })
    .extract({ left, top: 0, width, height: title.info.height })
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(output, name));
  glyphs.push({
    src: `chapter-01/${name}`,
    x: titleRect.left + left,
    y: titleRect.top,
    width,
    height: titleRect.height,
  });
}
await writeFile(
  path.join(root, 'src/content/cover-title-glyphs.json'),
  JSON.stringify(glyphs, null, 2) + '\n',
);

console.log('已按新日记底图、日记2和原始欧宝脚印 PNG 生成网页图层，原素材保持不变。');
