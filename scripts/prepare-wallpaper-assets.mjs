import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const originals = path.join(
  root,
  '红嘴鸥第一章/第一章-鸥宝汉中越冬大合影壁纸设计游戏互动界面平面素材+壁纸',
);
const source = path.join(originals, '第一章-鸥宝汉中越冬大合影壁纸设计游戏互动界面平面素材');
const assets = path.join(root, 'public/assets/game/oubao-hanzhong/assets');
const output = path.join(assets, 'gallery');
await mkdir(output, { recursive: true });
await mkdir(path.join(assets, 'wallpapers'), { recursive: true });
const reference = await sharp(path.join(source, '日记内页+游戏壁纸 zsr  效果图.png'))
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

// Match each supplied transparent layer to the designer's preview, including its baked-in rotation.
async function locate(file, search, start = 0.85, end = 1.1) {
  const metadata = await sharp(path.join(source, file)).metadata();
  let best = { score: Infinity };
  for (let s = Math.round(start * 200); s <= Math.round(end * 200); s++) {
    const scale = s / 200;
    const image = await sharp(path.join(source, file))
      .resize({ width: Math.round(metadata.width * scale) })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const candidates = [];
    for (let y = 0; y < image.info.height; y++)
      for (let x = 0; x < image.info.width; x++) {
        const p = (y * image.info.width + x) * 4;
        if (image.data[p + 3] > 245 && Math.min(...image.data.subarray(p, p + 3)) < 175)
          candidates.push([x, y, ...image.data.subarray(p, p + 3)]);
      }
    const count = Math.min(90, candidates.length);
    const samples = Array.from(
      { length: count },
      (_, i) => candidates[Math.floor((i * candidates.length) / count)],
    );
    if (!count) throw new Error(`No matching pixels: ${file}`);
    const scoreAt = (left, top) => {
      let sum = 0;
      for (const [x, y, r, g, b] of samples) {
        const p = ((top + y) * reference.info.width + left + x) * 4;
        sum +=
          (reference.data[p] - r) ** 2 +
          (reference.data[p + 1] - g) ** 2 +
          (reference.data[p + 2] - b) ** 2;
      }
      return sum / count;
    };
    for (let y = search.top; y <= search.bottom; y += 3)
      for (let x = search.left; x <= search.right; x += 3) {
        const score = scoreAt(x, y);
        if (score < best.score)
          best = { x, y, width: image.info.width, height: image.info.height, scale, score };
      }
    if (best.scale === scale) {
      const center = { ...best };
      for (let y = center.y - 3; y <= center.y + 3; y++)
        for (let x = center.x - 3; x <= center.x + 3; x++) {
          const score = scoreAt(x, y);
          if (score < best.score) best = { ...best, x, y, score };
        }
    }
  }
  console.log(file, best);
  if (best.score > 6000) throw new Error(`Layer does not match reference: ${file}`);
  const { x, y, width, height } = best;
  return { x, y, width, height };
}

const labels = ['气候篇', '水质篇', '邻居篇', '落日篇', '人文篇', '越冬大合影'];
const titles = [
  '秦岭挡寒，汉中好暖和呀！',
  '汉江的水，鲜鱼管够！',
  '和国宝朱鹮当邻居，生态超级棒！',
  '吹着暖和江风，看橘子海落日～',
  '汉中的人类太温柔啦，全五星好评！',
  '3000公里的双向奔赴',
];
const names = ['秦岭暖冬', '汉江鲜鱼', '朱鹮邻居', '橘子海落日', '温柔汉中', '越冬大合影'];
const wallpapers = [];
for (let i = 0; i < 6; i++) {
  const column = i % 3;
  const row = Math.floor(i / 3);
  const position = await locate(`日记内页+游戏壁纸点击${i + 1} zsr  效果图.png`, {
    left: [100, 545, 935][column],
    right: [200, 635, 1040][column],
    top: row ? 1340 : 680,
    bottom: row ? 1460 : 800,
  });
  const thumb = `gallery/card-${i + 1}.webp`;
  await sharp(path.join(source, `日记内页+游戏壁纸点击${i + 1} zsr  效果图.png`))
    .resize({ width: position.width })
    .webp({ quality: 94, alphaQuality: 100, effort: 6 })
    .toFile(path.join(assets, thumb));
  const original = path.join(originals, `六张手机壁纸/适配手机zsr${i + 1}.png`);
  const landmarkCover = { 1: 'landmark-food.webp', 2: 'landmark-eco.webp' }[i];
  if (landmarkCover)
    await sharp(original)
      .resize({ width: 480 })
      .webp({ quality: 92, effort: 6 })
      .toFile(path.join(assets, landmarkCover));
  const metadata = await sharp(original).metadata();
  const file = `chapter-01-${String(i + 1).padStart(2, '0')}.jpg`;
  await sharp(original)
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile(path.join(assets, 'wallpapers', file));
  wallpapers.push({
    file,
    thumb,
    title: titles[i],
    label: labels[i],
    download: `${String(i + 1).padStart(2, '0')}-${names[i]}.jpg`,
    width: metadata.width,
    height: metadata.height,
    placement: position,
  });
}
const buttons = [];
for (let i = 0; i < 2; i++) {
  const placement = await locate(
    `按钮${i + 1}.png`,
    {
      left: i ? 745 : 200,
      right: i ? 815 : 285,
      top: 2040,
      bottom: 2135,
    },
    0.85,
    1.1,
  );
  const src = `gallery/button-${i + 1}.webp`;
  await sharp(path.join(source, `按钮${i + 1}.png`))
    .resize({ width: placement.width })
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(assets, src));
  buttons.push({ src, ...placement });
}
await sharp(path.join(source, '日记内页+游戏壁纸 zsr空白背景.png'))
  .resize({ width: 1200 })
  .webp({ quality: 94, effort: 6 })
  .toFile(path.join(output, 'background.webp'));

// A normal static ZIP works on GitHub Pages and avoids fetching six large images into phone memory.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};
const chunks = [],
  directory = [];
let offset = 0;
const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 2;
for (const item of wallpapers) {
  const data = await readFile(path.join(assets, 'wallpapers', item.file));
  const name = Buffer.from(item.download, 'utf8');
  const crc = crc32(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x800, 6);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  chunks.push(local, name, data);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x800, 8);
  central.writeUInt16LE(dosDate, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(offset, 42);
  directory.push(central, name);
  offset += local.length + name.length + data.length;
}
const central = Buffer.concat(directory);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(6, 8);
end.writeUInt16LE(6, 10);
end.writeUInt32LE(central.length, 12);
end.writeUInt32LE(offset, 16);
const archive = 'wallpapers/chapter-01-wallpapers.zip';
await writeFile(path.join(assets, archive), Buffer.concat([...chunks, central, end]));
const artwork = {
  width: 1511,
  height: 2845,
  background: 'gallery/background.webp',
  buttons,
  wallpapers,
  archive,
};
await writeFile(path.join(output, 'artwork.json'), JSON.stringify(artwork, null, 2) + '\n');
await writeFile(
  path.join(output, 'artwork.js'),
  `window.oubaoGalleryArtwork = ${JSON.stringify(artwork)};\n`,
);
console.log(
  'Generated the original gallery layers, six full-resolution JPEGs, and a six-image ZIP.',
);
