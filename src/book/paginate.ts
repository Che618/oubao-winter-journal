import type {
  BookPage,
  ChapterContent,
  ContentBlock,
  FlowPage,
  FlowSection,
} from '../content/types';

function flowPage(chapter: ChapterContent, section: FlowSection): FlowPage {
  const diary = section === 'diary';
  const blocks: ContentBlock[] = diary
    ? [...chapter.diary.paragraphs, chapter.diary.signature].map((text) => ({
        type: 'paragraph',
        text,
      }))
    : chapter.article.blocks;

  return {
    id: `${chapter.id}-${section}-1`,
    kind: 'flow',
    section,
    blocks,
    title: diary ? chapter.diary.title : chapter.article.title,
    subtitle: diary ? undefined : chapter.article.subtitle,
    author: diary ? undefined : chapter.article.author,
  };
}

export function buildPages(chapter: ChapterContent): BookPage[] {
  const designedDiary = chapter.diaryPages?.length;
  const albumPhotos = [
    ...(chapter.album?.flatMap((spread) => spread.photos) ?? []),
    ...(chapter.galleryExtras ?? []),
  ];
  const pages: BookPage[] = [{ id: 'cover', kind: 'cover' }];
  if (chapter.artworkPages?.length) {
    pages.push(
      ...chapter.artworkPages.flatMap((artwork, index): BookPage[] => [
        {
          id: `${chapter.id}-artwork-${index + 1}`,
          kind: 'artwork',
          artwork: artwork.src,
          alt: artwork.alt,
        },
        ...(index === 0 && chapter.chapterContents
          ? [{ id: `${chapter.id}-contents`, kind: 'contentsArt' as const }]
          : []),
      ]),
      { id: `${chapter.id}-video`, kind: 'video' },
    );
  } else if (designedDiary) {
    pages.push({
      id: `${chapter.id}-diary-art-1`,
      kind: 'diaryArt',
      artwork: chapter.diaryPages![0].src,
      alt: chapter.diaryPages![0].alt,
      footprints: chapter.diaryPages![0].footprints,
    });
    if (chapter.bookContents) pages.push({ id: 'book-contents', kind: 'contentsArt' });
    if (chapter.diaryPages![1])
      pages.push({
        id: `${chapter.id}-diary-art-2`,
        kind: 'diaryArt',
        artwork: chapter.diaryPages![1].src,
        alt: chapter.diaryPages![1].alt,
        footprints: chapter.diaryPages![1].footprints,
      });
    pages.push({ id: `${chapter.id}-video`, kind: 'video' });
  } else {
    pages.push({ id: 'contents', kind: chapter.bookContents ? 'contentsArt' : 'contents' });
    pages.push({ id: `${chapter.id}-intro`, kind: 'intro' });
    pages.push(flowPage(chapter, 'diary'));
    pages.push({ id: `${chapter.id}-video`, kind: 'video' });
  }
  pages.push(flowPage(chapter, 'article'));
  if (albumPhotos.length) {
    const first = chapter.album![0];
    pages.push({
      id: `${chapter.id}-album-all`,
      kind: 'album',
      spread: { ...first, id: 'album-all', photos: albumPhotos },
    });
  }
  pages.push(
    // An illustrated chapter ending follows the game directly; keep the aerial photo before the map.
    ...(chapter.journey && chapter.ending.artwork
      ? [{ id: `${chapter.id}-aerial`, kind: 'aerial' as const }]
      : []),
    ...(chapter.journey ? [{ id: `${chapter.id}-journey`, kind: 'journey' as const }] : []),
    ...(chapter.game
      ? [
          {
            id: `${chapter.id}-game`,
            kind: 'game' as const,
            src: chapter.game.src,
            title: chapter.game.title,
            returnAfterCompleteOnly: chapter.game.returnAfterCompleteOnly,
          },
        ]
      : []),
    ...(chapter.journey && !chapter.ending.artwork
      ? [{ id: `${chapter.id}-aerial`, kind: 'aerial' as const }]
      : []),
    ...(chapter.activities ?? []).map((activity) => ({
      id: `${chapter.id}-${activity.id}`,
      kind: 'activity' as const,
      activity,
    })),
    { id: `${chapter.id}-letter`, kind: 'letter' },
    { id: `${chapter.id}-back-cover`, kind: 'backCover' },
  );
  if (chapter.id === 'chapter-02') {
    const desiredOrder = [
      'cover',
      'chapter-02-artwork-1',
      'chapter-02-contents',
      'chapter-02-article-1',
      'chapter-02-video',
      'chapter-02-album-all',
      'chapter-02-artwork-2',
      'chapter-02-artwork-3',
      'chapter-02-artwork-4',
      'chapter-02-artwork-5',
      'chapter-02-game',
      'chapter-02-letter',
      'chapter-02-back-cover',
    ];
    const byId = new Map(pages.map((page) => [page.id, page]));
    pages.splice(
      0,
      pages.length,
      ...desiredOrder.map((id) => byId.get(id)).filter((page): page is BookPage => !!page),
    );
  }
  return pages;
}
