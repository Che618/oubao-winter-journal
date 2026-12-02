import sharp from 'sharp';
import path from 'node:path';

// Coordinates in the original paper crop; retain the painted family and paper texture.
export const coverPaper = { left: 136, top: 418, width: 1240, height: 1835 };
export const titleRect = { left: 270, top: 1400, width: 760, height: 190 };
export const subtitleRect = { left: 350, top: 1598, width: 590, height: 65 };
export const invitationRect = { left: 400, top: 1670, width: 500, height: 80 };
export const photoRect = { left: 40, top: 80, width: 1160, height: 1510 };

async function clearCoverAreas(root, rectangles) {
  const cover = path.join(root, 'public/assets/notebook-title.webp');
  const original = await sharp(cover).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const patches = await Promise.all(
    rectangles.map(async (rect) => {
      // Use this cover's own unruled lower margin, not a lined diary-page patch.
      const { data: texture } = await sharp(cover)
        .extract({ left: rect.left, top: 1750, width: rect.width, height: 80 })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const data = Buffer.alloc(rect.width * rect.height * 4);
      const feather = Math.min(12, Math.floor(rect.height / 12));
      for (let y = 0; y < rect.height; y++) {
        // Mirror the grain at its native scale; follow the untouched paper's row colors.
        const textureY = y % 160 < 80 ? y % 160 : 159 - (y % 160);
        const textureMean = [0, 0, 0];
        const left = [0, 0, 0];
        const right = [0, 0, 0];
        for (let x = 0; x < rect.width; x++) {
          for (let c = 0; c < 3; c++)
            textureMean[c] += texture[(textureY * rect.width + x) * 4 + c] / rect.width;
        }
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = 1; dx <= 12; dx++) {
            for (let c = 0; c < 3; c++) {
              const row = (rect.top + y + dy) * original.info.width;
              left[c] += original.data[(row + rect.left - dx) * 4 + c] / 108;
              right[c] += original.data[(row + rect.left + rect.width + dx - 1) * 4 + c] / 108;
            }
          }
        }
        for (let x = 0; x < rect.width; x++) {
          const index = (y * rect.width + x) * 4;
          for (let c = 0; c < 3; c++) {
            const color = left[c] + ((right[c] - left[c]) * x) / (rect.width - 1);
            data[index + c] = Math.round(
              Math.max(
                0,
                Math.min(
                  255,
                  color + texture[(textureY * rect.width + x) * 4 + c] - textureMean[c],
                ),
              ),
            );
          }
          const edge = Math.min(x, y, rect.width - 1 - x, rect.height - 1 - y);
          data[index + 3] = Math.round(255 * Math.min(1, edge / feather));
        }
      }
      return {
        input: await sharp(data, { raw: { width: rect.width, height: rect.height, channels: 4 } })
          .png()
          .toBuffer(),
        left: rect.left,
        top: rect.top,
      };
    }),
  );
  return sharp(cover).composite(patches).png().toBuffer();
}

export const createUnletteredCover = (root) =>
  clearCoverAreas(root, [titleRect, subtitleRect, invitationRect]);

export const createBareCover = (root) =>
  clearCoverAreas(root, [photoRect, subtitleRect, invitationRect]);
