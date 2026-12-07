import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(
  root,
  '红嘴鸥第一章/第一章-鸥宝汉中越冬大合影壁纸设计游戏互动界面平面素材+壁纸/六张手机壁纸',
);
const output = path.join(root, 'public/assets/game/oubao-hanzhong/assets/report');
await mkdir(output, { recursive: true });

// The report pages use the supplied wallpapers in this order.
for (const [index, number] of [4, 2, 5].entries()) {
  const file = `适配手机zsr${number}.png`;
  const name = `card-${index + 1}.webp`;
  await sharp(path.join(source, file))
    .resize({ width: 1120, withoutEnlargement: true })
    .webp({ quality: 86, effort: 6 })
    .toFile(path.join(output, name));
  console.log(`${file} → report/${name}`);
}
