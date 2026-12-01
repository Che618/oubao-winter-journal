import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, '红嘴鸥第一章/给技术2026.11.30晚/总目录 设计 平面素材 zsr');
const destination = path.join(root, 'public/assets/book-contents');
await mkdir(destination, { recursive: true });
const reference = await sharp(path.join(source, '目录 设计 zsr.png'))
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const referenceWidth = reference.info.width;
const paper = { x: 136, y: 418, width: 1240, height: 1835 };

// Match the supplied layers to the reference pixels instead of guessing their layout.
async function locate(file, search, scales = [1]) {
  let best = { score: Infinity };
  for (const scale of scales) {
    const input = await sharp(path.join(source, file)).metadata();
    const image = await sharp(path.join(source, file))
      .resize({ width: Math.round(input.width * scale) })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const candidates = [];
    for (let y = 0; y < image.info.height; y++) {
      for (let x = 0; x < image.info.width; x++) {
        const offset = (y * image.info.width + x) * 4;
        if (image.data[offset + 3] > 245 && image.data[offset] < 190)
          candidates.push([
            x,
            y,
            image.data[offset],
            image.data[offset + 1],
            image.data[offset + 2],
          ]);
      }
    }
    const samples = Array.from(
      { length: Math.min(110, candidates.length) },
      (_, index) =>
        candidates[Math.floor((index * candidates.length) / Math.min(110, candidates.length))],
    );
    if (!samples.length) throw new Error(`No opaque matching pixels in ${file}`);
    const scoreAt = (left, top) => {
      let sum = 0;
      for (const [x, y, r, g, b] of samples) {
        const offset = ((top + y) * referenceWidth + left + x) * 4;
        sum +=
          (reference.data[offset] - r) ** 2 +
          (reference.data[offset + 1] - g) ** 2 +
          (reference.data[offset + 2] - b) ** 2;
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
  return best;
}

const layer = async (sourceFile, outputName, placement) => {
  await sharp(path.join(source, sourceFile))
    .resize({ width: placement.width })
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(destination, outputName));
  return {
    src: `book-contents/${outputName}`,
    x: placement.x,
    y: placement.y,
    width: placement.width,
    height: placement.height,
  };
};
const scales = (start, end, step) =>
  Array.from({ length: Math.round((end - start) / step) + 1 }, (_, index) =>
    Number((start + index * step).toFixed(3)),
  );
const titles = ['先至', '汇群', '蓄翼', '横空', '集影', '守寒', '辞津', '有期'];
const rows = [];
for (const [index, title] of titles.entries()) {
  const position = await locate(`${index + 1} ${title}.png`, {
    left: 210,
    right: 285,
    top: 555 + index * 168,
    bottom: 650 + index * 168,
  });
  const artwork = await layer(`${index + 1} ${title}.png`, `chapter-${index + 1}.webp`, position);
  rows.push({ chapterId: `chapter-${String(index + 1).padStart(2, '0')}`, artwork });
  console.log(title, position);
}
const arrowPosition = await locate(
  '箭头.png',
  {
    left: 1070,
    right: 1160,
    top: 560,
    bottom: 640,
  },
  scales(0.34, 0.47, 0.005),
);
const arrow = await layer('箭头.png', 'arrow.webp', arrowPosition);
const pendingPosition = await locate(
  '待更新 字.png',
  {
    left: 1075,
    right: 1150,
    top: 750,
    bottom: 820,
  },
  scales(0.15, 0.2, 0.002),
);
const pending = await layer('待更新 字.png', 'pending.webp', pendingPosition);
const mascotPosition = await locate(
  '躺鸥.png',
  {
    left: 805,
    right: 915,
    top: 215,
    bottom: 315,
  },
  scales(0.34, 0.44, 0.005),
);
console.log({ arrowPosition, pendingPosition, mascotPosition });
await layer('躺鸥.png', 'mascot.webp', mascotPosition);
for (const [index, row] of rows.entries()) {
  row.action = {
    x: arrow.x,
    y: arrow.y + row.artwork.y - rows[0].artwork.y,
    width: arrow.width,
    height: arrow.height,
  };
  row.pending = {
    x: pending.x,
    y: pending.y + row.artwork.y - rows[1].artwork.y,
    width: pending.width,
    height: pending.height,
  };
  row.bounds = {
    x: 225,
    y: row.artwork.y - 9,
    width: 1000,
    height: Math.max(row.artwork.height + 18, 110),
  };
}
const scene = await sharp(path.join(source, '目录设计 zsr 笔记本背景 zsr.png'))
  .composite([
    {
      input: await sharp(path.join(source, '躺鸥.png'))
        .resize({ width: mascotPosition.width })
        .png()
        .toBuffer(),
      left: mascotPosition.x,
      top: mascotPosition.y,
    },
  ])
  .png()
  .toBuffer();
await sharp(scene)
  .resize({ width: 1200 })
  .webp({ quality: 94, effort: 6 })
  .toFile(path.join(destination, 'scene.webp'));
await sharp(scene)
  .extract({ left: paper.x, top: paper.y, width: paper.width, height: paper.height })
  .resize({ width: 1000 })
  .webp({ quality: 94, effort: 6 })
  .toFile(path.join(destination, 'paper.webp'));
const restart = { x: 247, y: 1952, width: 335, height: 65 };
await sharp(path.join(source, '目录 设计 zsr.png'))
  .extract({ left: restart.x, top: restart.y, width: restart.width, height: restart.height })
  .webp({ lossless: true, effort: 6 })
  .toFile(path.join(destination, 'restart.webp'));
const result = {
  paper,
  scene: 'book-contents/scene.webp',
  background: 'book-contents/paper.webp',
  arrow: arrow.src,
  pending: pending.src,
  rows,
  restart: { ...restart, src: 'book-contents/restart.webp' },
};
await writeFile(
  path.join(root, 'src/content/book-contents-art.json'),
  JSON.stringify(result, null, 2) + '\n',
);
console.log('Created native contents layers from the provided originals.');
