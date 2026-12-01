import layout from './book-contents-art.json';
import { asset, type BookContentsArtwork } from './types';

export const bookContents: BookContentsArtwork = {
  ...layout,
  scene: asset(layout.scene),
  background: asset(layout.background),
  arrow: asset(layout.arrow),
  pending: asset(layout.pending),
  rows: layout.rows.map((row) => ({
    ...row,
    artwork: { ...row.artwork, src: asset(row.artwork.src) },
  })),
  restart: { ...layout.restart, src: asset(layout.restart.src) },
};
