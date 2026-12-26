/** 内容与页面分离：新章节复用这些类型，不需要复制书本组件。 */
export type ContentBlock =
  | { type: 'paragraph'; text: string; continued?: boolean }
  | { type: 'photo'; src: string; alt: string; caption?: string }
  | { type: 'subheading'; text: string };

export interface ChapterSummary {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  status: 'published' | 'upcoming';
  load?: () => Promise<{ default: ChapterContent }>;
}

export interface ChapterContent {
  id: string;
  /** 本章目录的原设计纸页；只含纸张区域，不含外部书本与江景。 */
  contentsDesign?: string;
  /** Shared full-book contents assembled from the supplied artwork layers. */
  bookContents?: BookContentsArtwork;
  /** 可选整页日记设计图；配置总目录时，将其放在日记图1之后。 */
  diaryPages?: { src: string; alt: string; footprints?: string[] }[];
  /** Chapter-specific designed pages that precede the video section. */
  artworkPages?: { src: string; alt: string }[];
  /** A chapter-local directory inserted after the opening page. */
  chapterContents?: boolean;
  album?: { id: string; title: string; photos: { src: string; alt: string; caption: string }[] }[];
  /** 可选的角色插画，在章节横向相簿末尾一起浏览。 */
  galleryExtras?: { src: string; alt: string; caption: string }[];
  opening: {
    greeting?: string;
    title: string;
    paragraphs: string[];
    illustration: string;
    illustrationAlt: string;
    annotation?: string;
    companions?: { name: string; src: string; alt: string }[];
  };
  diary: {
    title: string;
    date: string;
    weekday: string;
    weather: string;
    paragraphs: string[];
    signature: string;
  };
  video: { title: string; poster: string; src?: string; caption?: string; aiGenerated?: boolean };
  article: {
    title: string;
    titleArtwork?: string;
    subtitle?: string;
    author: string;
    blocks: ContentBlock[];
  };
  journey?: {
    title: string;
    description: string;
    stops: { label: string; note: string }[];
    aerial: { src: string; alt: string; panoramaUrl?: string };
    map?: MigrationMapConfig;
  };
  /** 可选的独立互动网页，作为本章翻页内容嵌入并按需加载。 */
  game?: { src: string; title: string; returnAfterCompleteOnly?: boolean };
  /** 后续小课堂、拼图等在此注册，不必改动翻书逻辑。 */
  activities?: ActivityConfig[];
  ending: {
    text: string;
    nextChapterId?: string;
    previousChapterId?: string;
    artwork?: ChapterEndingArtwork;
  };
}

export interface MigrationMapConfig {
  base: string;
  paper: string;
  scene?: string;
  route: string;
  cursor: string;
  mascot: string;
  /** 沿手绘路线取样的控制点，坐标同样基于原地图尺寸。 */
  routePoints?: { x: number; y: number }[];
  /** 坐标以原地图2480×3508为基准，来源是提供的预览图。 */
  stops: {
    id: string;
    label: string;
    note: string;
    x: number;
    y: number;
    marker: string;
    markerWidth: number;
  }[];
}

export interface ArtworkPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface BookContentsArtwork {
  paper: ArtworkPlacement;
  scene: string;
  background: string;
  arrow: string;
  pending: string;
  rows: {
    chapterId: string;
    artwork: ArtworkPlacement & { src: string };
    action: ArtworkPlacement;
    pending: ArtworkPlacement;
    bounds: ArtworkPlacement;
  }[];
  restart: ArtworkPlacement & { src: string };
}

export interface ChapterEndingArtwork {
  paper: ArtworkPlacement;
  scene: string;
  background: string;
  layers: (ArtworkPlacement & {
    src: string;
    alt: string;
    animation: 'static' | 'reveal' | 'sway';
  })[];
}

export type ActivityConfig =
  | {
      type: 'quiz';
      id: string;
      title: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  | { type: 'link'; id: string; title: string; description: string; href: string; label: string };

export type FlowSection = 'diary' | 'article';
export interface FlowPage {
  id: string;
  kind: 'flow';
  section: FlowSection;
  title?: string;
  subtitle?: string;
  author?: string;
  blocks: ContentBlock[];
}
export type BookPage =
  | { id: string; kind: 'album'; spread: NonNullable<ChapterContent['album']>[number] }
  | { id: string; kind: 'diaryArt'; artwork: string; alt: string; footprints?: string[] }
  | {
      id: string;
      kind:
        | 'cover'
        | 'contents'
        | 'contentsArt'
        | 'chapterContents'
        | 'intro'
        | 'video'
        | 'journey'
        | 'aerial'
        | 'letter'
        | 'backCover';
    }
  | { id: string; kind: 'artwork'; artwork: string; alt: string }
  | { id: string; kind: 'game'; src: string; title: string; returnAfterCompleteOnly?: boolean }
  | { id: string; kind: 'activity'; activity: ActivityConfig }
  | FlowPage;

// CSS变量中的相对URL会以构建后的CSS目录为基准；统一输出以页面为基准的绝对URL。
export const asset = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}assets/${path}`, document.baseURI).href;
