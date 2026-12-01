import layout from './chapter-01-ending.json';
import { asset, type ChapterEndingArtwork } from '../types';

export const endingArtwork: ChapterEndingArtwork = {
  paper: layout.paper,
  scene: asset(layout.scene),
  background: asset(layout.background),
  layers: layout.layers.map((layer) => ({
    ...layer,
    src: asset(layer.src),
    animation: layer.animation as ChapterEndingArtwork['layers'][number]['animation'],
  })),
};
