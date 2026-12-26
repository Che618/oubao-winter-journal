import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bird,
  Check,
  ChevronRight,
  Feather,
  MapPin,
  Play,
  MessageCircle,
  Heart,
  Compass,
  Image as ImageIcon,
} from 'lucide-react';
import { directoryChapters, getChapter } from '../content/chapters';
import {
  asset,
  type BookPage,
  type ChapterContent,
  type ChapterSummary,
  type ContentBlock,
  type ActivityConfig,
  type BookContentsArtwork,
  type ArtworkPlacement,
  type ChapterEndingArtwork,
} from '../content/types';
import { MigrationMap } from './MigrationMap';
import { useArtworkPlayback } from '../book/useArtworkPlayback';
import coverTitleGlyphs from '../content/cover-title-glyphs.json';

export interface PageViewProps {
  page: BookPage;
  index: number;
  total: number;
  chapter: ChapterContent;
  summary: ChapterSummary;
  next: () => void;
  selectChapter: (id: string) => void;
  notify: (text: string) => void;
  openImage: (src: string, alt: string) => void;
  navigate: (
    section:
      | 'cover'
      | 'diary'
      | 'artwork'
      | 'video'
      | 'article'
      | 'album'
      | 'journey'
      | 'game'
      | 'letter',
  ) => void;
}

function LazyImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return <img data-src={src} alt={alt} className={className} decoding="async" />;
}

function CoverLettering() {
  const host = useRef<HTMLDivElement>(null);
  const sources = [
    asset('chapter-01/cover-paper.webp'),
    asset('chapter-01/cover-writing-subtitle.webp'),
    asset('chapter-01/cover-writing-invitation.webp'),
    asset('chapter-01/cover-photo.webp'),
    ...coverTitleGlyphs.map((glyph) => asset(glyph.src)),
  ];
  const ready = useArtworkPlayback(host, sources, { waitForStartup: true });
  return (
    <div ref={host} className="cover-writing" data-artwork-ready={ready} aria-hidden="true">
      <LazyImage src={sources[0]} alt="" className="cover-writing-base" />
      <LazyImage src={sources[3]} alt="" className="cover-photo" />
      <div className="cover-writing-title">
        {coverTitleGlyphs.map((glyph, index) => (
          <img
            key={glyph.src}
            className="cover-title-glyph"
            data-src={asset(glyph.src)}
            alt=""
            decoding="async"
            style={
              {
                '--glyph': index,
                left: `${((glyph.x - 270) / 760) * 100}%`,
                top: 0,
                width: `${(glyph.width / 760) * 100}%`,
                height: '100%',
              } as CSSProperties
            }
          />
        ))}
      </div>
      <LazyImage src={sources[1]} alt="" className="cover-writing-subtitle" />
      <LazyImage src={sources[2]} alt="" className="cover-writing-invitation" />
    </div>
  );
}

function ArtworkContents({
  config,
  summary,
  next,
  selectChapter,
  navigate,
}: {
  config: BookContentsArtwork;
  summary: ChapterSummary;
  next: () => void;
  selectChapter: (id: string) => void;
  navigate: PageViewProps['navigate'];
}) {
  const position = (
    box: ArtworkPlacement,
    parent: ArtworkPlacement = config.paper,
  ): CSSProperties => ({
    left: `${((box.x - parent.x) / parent.width) * 100}%`,
    top: `${((box.y - parent.y) / parent.height) * 100}%`,
    width: `${(box.width / parent.width) * 100}%`,
    height: `${(box.height / parent.height) * 100}%`,
  });
  return (
    <div className="artwork-contents" data-no-flip>
      <h2 className="sr-only">全书八章</h2>
      <img className="contents-scene-preload" data-src={config.scene} alt="" aria-hidden="true" />
      <nav aria-label="全书章节目录">
        {config.rows
          .filter((row) => directoryChapters(summary.id).some((item) => item.id === row.chapterId))
          .map((row, index) => {
            const chapter = getChapter(row.chapterId);
            const current = chapter.id === summary.id;
            const published = chapter.status === 'published';
            return (
              <button
                key={row.chapterId}
                className="contents-art-row"
                data-chapter-id={row.chapterId}
                aria-current={current ? 'page' : undefined}
                aria-label={`第${chapter.number}章 ${chapter.title} ${chapter.subtitle}${published ? '，进入本章' : '，待更新'}`}
                disabled={!published}
                style={position({ ...row.bounds, y: config.rows[index].bounds.y })}
                onClick={() => (current ? next() : selectChapter(row.chapterId))}
              >
                <img
                  className="contents-chapter-art"
                  data-src={row.artwork.src}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  style={position(row.artwork, row.bounds)}
                />
                <img
                  className={published ? 'contents-chapter-arrow' : 'contents-chapter-pending'}
                  data-src={published ? config.arrow : config.pending}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  style={position(published ? row.action : row.pending, row.bounds)}
                />
              </button>
            );
          })}
      </nav>
      <button
        className="contents-art-restart"
        aria-label="从封面重新读起"
        style={position(config.restart)}
        onClick={() => navigate('cover')}
      >
        <img data-src={config.restart.src} alt="" aria-hidden="true" decoding="async" />
      </button>
    </div>
  );
}

function EndingArtwork({
  config,
  chapter,
  selectChapter,
}: {
  config: ChapterEndingArtwork;
  chapter: ChapterContent;
  selectChapter: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ready = useArtworkPlayback(host, [
    config.scene,
    config.background,
    ...config.layers.map((layer) => layer.src),
  ]);
  const next = chapter.ending.nextChapterId ? getChapter(chapter.ending.nextChapterId) : undefined;
  let sequence = 0;
  return (
    <div ref={host} className="ending-artwork" data-artwork-ready={ready}>
      <h2 className="sr-only">江边悄悄话 · 把下一页，留给下一次相遇</h2>
      <div className="sr-only">
        <p className="wechat-comment-invitation">
          回到发布《鸥宝越冬志》的微信公众号文章，在文末评论区留下你的冬日心情。
        </p>
      </div>
      <img className="ending-scene-preload" data-src={config.scene} alt="" aria-hidden="true" />
      {config.layers.map((layer) => (
        <img
          key={layer.src}
          className="ending-art-layer"
          data-animation={layer.animation}
          data-src={layer.src}
          alt={layer.alt}
          decoding="async"
          style={
            {
              left: `${((layer.x - config.paper.x) / config.paper.width) * 100}%`,
              top: `${((layer.y - config.paper.y) / config.paper.height) * 100}%`,
              width: `${(layer.width / config.paper.width) * 100}%`,
              height: `${(layer.height / config.paper.height) * 100}%`,
              '--reveal-step': layer.animation === 'static' ? 0 : sequence++,
            } as CSSProperties
          }
        />
      ))}
      {next && (
        <button
          className="ending-next-chapter"
          aria-label={`下一章 · ${next.title}，${next.status === 'published' ? '继续阅读' : '待更新'}`}
          disabled={next.status !== 'published'}
          onClick={() => selectChapter(next.id)}
        />
      )}
    </div>
  );
}

function ScrollHint() {
  const hint = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const inner = hint.current?.closest('.book-page')?.querySelector<HTMLElement>('.page-inner');
    if (!inner) return;
    const update = () => setVisible(inner.scrollHeight - inner.clientHeight - inner.scrollTop > 14);
    const observer = new ResizeObserver(update);
    observer.observe(inner);
    inner.addEventListener('scroll', update, { passive: true });
    const frame = requestAnimationFrame(update);
    return () => {
      observer.disconnect();
      inner.removeEventListener('scroll', update);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <button
      className={`scroll-hint ${visible ? 'visible' : ''}`}
      ref={hint}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      onClick={() => {
        const inner = hint.current?.closest('.book-page')?.querySelector('.page-inner');
        inner?.scrollBy({
          top: inner.clientHeight * 0.65,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
      }}
    >
      上滑，继续读
      <ChevronRight size={11} />
    </button>
  );
}

function Paragraphs({
  blocks,
  openImage,
}: {
  blocks: ContentBlock[];
  openImage: PageViewProps['openImage'];
}) {
  return (
    <div className="prose">
      {blocks.map((block, i) => {
        if (block.type === 'paragraph')
          return (
            <p key={i} data-source-paragraph data-continued={block.continued ? 'true' : undefined}>
              {block.text}
            </p>
          );
        if (block.type === 'subheading') return <h3 key={i}>{block.text}</h3>;
        return (
          <figure className="reader-figure" key={i}>
            <button
              className="photo-button"
              aria-label={`放大照片：${block.alt}`}
              onClick={() => openImage(block.src, block.alt)}
            >
              <LazyImage src={block.src} alt={block.alt} />
            </button>
            {block.caption && <figcaption>{block.caption}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}

function DiaryArtwork({
  pageId,
  artwork,
  alt,
  footprints,
}: {
  pageId: string;
  artwork: string;
  alt: string;
  footprints?: string[];
}) {
  const steps = footprints ?? [];
  const host = useRef<HTMLDivElement>(null);
  const ready = useArtworkPlayback(host, [artwork, ...steps]);
  return (
    <div
      ref={host}
      className="diary-art-inner"
      data-artwork-ready={ready}
      role="img"
      aria-label={alt}
    >
      <div className="diary-art-sheet">
        <img className="diary-art-image" data-src={artwork} alt="" decoding="async" />
        {steps.length > 0 && (
          <div
            className="diary-footprints-overlay"
            data-diary-id={pageId}
            data-artwork-ready={ready}
            aria-hidden="true"
          >
            <div className="diary-art-canvas">
              <div className="diary-art-footprints" aria-hidden="true">
                {steps.map((src, index) => (
                  <img
                    key={index}
                    data-src={src}
                    src={ready ? src : undefined}
                    alt=""
                    decoding="async"
                    style={
                      {
                        '--step': index,
                        '--foot-left': `${[13.7, 20.3, 27.8, 34.7, 43, 49.9, 57, 63.8, 71.5, 78.8, 85.7, 92.3][index]}%`,
                        '--foot-top': `${index % 2 ? 95.6 : 93}%`,
                        '--foot-rotate': `${index % 2 ? 110 : 70}deg`,
                        '--foot-opacity': Math.max(0.48, 0.9 - index * 0.045),
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AlbumCarousel({
  spread,
  openImage,
}: {
  spread: NonNullable<ChapterContent['album']>[number];
  openImage: PageViewProps['openImage'];
}) {
  const track = useRef<HTMLDivElement>(null);
  const currentRef = useRef(0);
  const programmaticScroll = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  const photos = spread.photos;
  const go = (index: number) => {
    const next = Math.max(0, Math.min(photos.length - 1, index));
    currentRef.current = next;
    setCurrent(next);
    programmaticScroll.current = true;
    clearTimeout(settleTimer.current);
    track.current?.children[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    settleTimer.current = setTimeout(() => {
      programmaticScroll.current = false;
    }, 500);
  };
  return (
    <div className="page-inner album-carousel-inner">
      <div className="eyebrow">汉江影像 · 冬日相簿</div>
      <h2>{spread.title}</h2>
      <div
        className="album-carousel"
        ref={track}
        data-no-flip
        onScroll={(event) => {
          if (programmaticScroll.current) return;
          const element = event.currentTarget;
          const center = element.getBoundingClientRect().left + element.clientWidth / 2;
          const nearest = Array.from(element.children).reduce(
            (best, child, index) => {
              const distance = Math.abs(
                child.getBoundingClientRect().left + child.clientWidth / 2 - center,
              );
              return distance < best.distance ? { index, distance } : best;
            },
            { index: 0, distance: Number.POSITIVE_INFINITY },
          );
          currentRef.current = nearest.index;
          setCurrent(nearest.index);
        }}
        aria-label="左右滑动浏览汉江影像"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.stopPropagation();
            go(currentRef.current + (event.key === 'ArrowRight' ? 1 : -1));
          }
        }}
      >
        {photos.map((photo, index) => (
          <figure key={photo.src}>
            <button
              className="photo-button"
              aria-label={`放大照片：${photo.alt}`}
              onClick={() => openImage(photo.src, photo.alt)}
            >
              <LazyImage src={photo.src} alt={photo.alt} />
            </button>
            <figcaption>{photo.caption}</figcaption>
            <span className="album-photo-number">
              {String(index + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
            </span>
          </figure>
        ))}
      </div>
      <div className="album-carousel-controls">
        <button
          aria-label="上一张照片"
          onClick={() => go(currentRef.current - 1)}
          disabled={current === 0}
        >
          <ArrowRight size={15} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <span aria-live="polite">
          左右滑动 · {current + 1} / {photos.length}
        </span>
        <button
          aria-label="下一张照片"
          onClick={() => go(currentRef.current + 1)}
          disabled={current === photos.length - 1}
        >
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

function CommentsInvitation({
  chapter,
  selectChapter,
  notify,
}: Pick<PageViewProps, 'chapter' | 'selectChapter' | 'notify'>) {
  const next = chapter.ending.nextChapterId ? getChapter(chapter.ending.nextChapterId) : undefined;
  return (
    <div className="page-inner letter-inner">
      <div className="eyebrow">
        <Feather size={13} /> 江边悄悄话
      </div>
      <h2>
        把悄悄话
        <br />
        留在评论区
      </h2>
      <p className="soft-copy">
        想对鸥宝说的话，
        <br />
        就写在微信公众号文章的评论区吧。
      </p>
      <div className="wechat-comment-invitation">
        <MessageCircle size={30} aria-hidden="true" />
        <p>
          回到发布《鸥宝越冬志》的
          <br />
          微信公众号文章，
          <br />
          在文末评论区留下你的冬日心情。
        </p>
        <span>一江相逢，也想听听你的故事。</span>
      </div>
      {chapter.ending.previousChapterId && (
        <button
          className="previous-chapter-link"
          onClick={() => selectChapter(chapter.ending.previousChapterId!)}
        >
          返回第一章 · 先至 <ArrowRight size={14} />
        </button>
      )}
      <div className="next-chapter-note">
        <span className="eyebrow">把下一页，留给下一次相遇</span>
        <p>“{chapter.ending.text}”</p>
        {next && (
          <button
            onClick={() =>
              next.status === 'published'
                ? selectChapter(next.id)
                : notify(`下一章「${next.title}」，正在写给你的路上。`)
            }
          >
            下一章 · {next.title}
            <ArrowRight size={15} />{' '}
            <small>{next.status === 'published' ? '继续阅读' : '待更新'}</small>
          </button>
        )}
      </div>
    </div>
  );
}

function Activity({ activity }: { activity: ActivityConfig }) {
  const [answer, setAnswer] = useState<number | null>(null);
  return (
    <div className="page-inner activity-inner">
      <div className="eyebrow">和鸥宝一起发现</div>
      <h2>{activity.title}</h2>
      {activity.type === 'quiz' ? (
        <>
          <p className="soft-copy">{activity.question}</p>
          <div className="quiz-options">
            {activity.options.map((option, i) => (
              <button
                className={answer === i ? 'selected' : ''}
                key={option}
                onClick={() => setAnswer(i)}
              >
                {option}
                {answer === i && <Check size={16} />}
              </button>
            ))}
          </div>
          {answer !== null && (
            <p className="quiz-feedback" role="status">
              {answer === activity.correctIndex ? '答对啦！' : '再认识一下鸥宝吧。'}
              {activity.explanation}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="soft-copy">{activity.description}</p>
          <a className="ink-button" href={activity.href} target="_blank" rel="noreferrer">
            {activity.label}
            <ArrowUpRight size={15} />
          </a>
        </>
      )}
    </div>
  );
}

export function PageView(props: PageViewProps) {
  const { page, chapter, summary, next, selectChapter, notify, openImage, index, total } = props;
  let content;
  switch (page.kind) {
    case 'cover':
      content = (
        <div className="page-inner cover-inner original-cover">
          <h1 className="sr-only">鸥宝越冬志</h1>
          <CoverLettering />
          <button className="open-book" onClick={next} aria-label="翻开我们的故事">
            <span className="sr-only">翻开我们的故事</span>
          </button>
        </div>
      );
      break;
    case 'diaryArt':
      content = (
        <DiaryArtwork
          pageId={page.id}
          artwork={page.artwork}
          alt={page.alt}
          footprints={page.footprints}
        />
      );
      break;
    case 'artwork':
      content = <DiaryArtwork pageId={page.id} artwork={page.artwork} alt={page.alt} />;
      break;
    case 'contentsArt':
      content = chapter.bookContents ? (
        <ArtworkContents
          config={chapter.bookContents}
          summary={summary}
          next={next}
          selectChapter={selectChapter}
          navigate={props.navigate}
        />
      ) : null;
      break;
    case 'chapterContents': {
      const links = [
        { section: 'diary', title: '鸥宝日记' },
        { section: 'artwork', title: '文明观鸥指南' },
        { section: 'video', title: '影像日记' },
        { section: 'article', title: '江边剪报' },
        { section: 'album', title: '汉江影像' },
        { section: 'game', title: '鸥鸥找不同' },
        { section: 'letter', title: '江边悄悄话' },
      ] as const;
      content = (
        <div className="page-inner chapter-contents-inner" data-no-flip>
          <div className="eyebrow">CONTENTS · 第{summary.number}章</div>
          <h2>{summary.title} · 本章目录</h2>
          <p className="soft-copy">{summary.subtitle}</p>
          <nav className="local-contents-links" aria-label="本章阅读目录">
            {links.map((link, i) => (
              <button key={link.section} onClick={() => props.navigate(link.section)}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <strong>{link.title}</strong>
                <ArrowRight size={14} />
              </button>
            ))}
          </nav>
          {chapter.ending.previousChapterId && (
            <button
              className="previous-chapter-link"
              onClick={() => selectChapter(chapter.ending.previousChapterId!)}
            >
              返回第一章 · 先至 <ArrowRight size={14} />
            </button>
          )}
        </div>
      );
      break;
    }
    case 'contents':
      if (chapter.contentsDesign) {
        const links = [
          { section: 'diary', title: '鸥宝日记' },
          { section: 'video', title: '影像日记' },
          { section: 'article', title: '江边剪报' },
          ...(chapter.album?.length ? [{ section: 'album', title: '汉江影像' }] : []),
          ...(chapter.journey ? [{ section: 'journey', title: '来时的路' }] : []),
          { section: 'letter', title: '江边悄悄话' },
        ] as const;
        content = (
          <div className="page-inner original-contents">
            <h2 className="sr-only">第一章 · {summary.title} · 目录</h2>
            <nav className="chapter-links" aria-label="本章阅读目录">
              {links.map((link, i) => (
                <button
                  key={link.section}
                  onClick={() =>
                    props.navigate(link.section as Parameters<PageViewProps['navigate']>[0])
                  }
                >
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <span className={link.section === 'diary' ? 'diary-wordmark' : undefined}>
                    {link.title}
                  </span>
                  <ArrowRight size={12} />
                </button>
              ))}
            </nav>
          </div>
        );
        break;
      }
      content = (
        <div className="page-inner contents-inner">
          <div className="eyebrow">CONTENTS · 越冬手记</div>
          <h2>
            把冬天，
            <br />
            一页页收藏。
          </h2>
          <div className="toc-list">
            {directoryChapters(summary.id).map((item) => (
              <button
                key={item.id}
                className={`toc-row ${item.id === summary.id ? 'current' : ''}`}
                disabled={item.status !== 'published'}
                onClick={() => (item.id === summary.id ? next() : selectChapter(item.id))}
              >
                <span className="toc-number">{String(item.number).padStart(2, '0')}</span>
                <span className="toc-text">
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
                {item.status === 'published' ? (
                  <span className="toc-read">
                    翻开
                    <ArrowUpRight size={13} />
                  </span>
                ) : (
                  <span className="toc-upcoming">待更新</span>
                )}
              </button>
            ))}
          </div>
          <p className="toc-footnote">
            <Feather size={13} /> 故事还在继续，冬天慢慢读。
          </p>
        </div>
      );
      break;
    case 'intro':
      content = (
        <div className="page-inner intro-inner">
          <div className="eyebrow">
            第
            {['一', '二', '三', '四', '五', '六', '七', '八'][summary.number - 1] ?? summary.number}
            章 · {summary.title}
          </div>
          {chapter.opening.greeting && (
            <span className="intro-handwriting">{chapter.opening.greeting}</span>
          )}
          <h2>{chapter.opening.title}</h2>
          <div className="intro-composition">
            <LazyImage src={chapter.opening.illustration} alt={chapter.opening.illustrationAlt} />
            {chapter.opening.annotation && (
              <span className="age-note">
                <Heart size={13} /> {chapter.opening.annotation}
              </span>
            )}
          </div>
          <div className="intro-copy">
            {chapter.opening.paragraphs.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>
          {chapter.opening.companions && (
            <div className="family-companions" aria-label="和我一起远行的家人">
              {chapter.opening.companions.map((companion) => (
                <figure key={companion.name}>
                  <button
                    className="photo-button"
                    aria-label={`看看${companion.name}`}
                    onClick={() => openImage(companion.src, companion.alt)}
                  >
                    <LazyImage src={companion.src} alt={companion.alt} />
                  </button>
                  <figcaption>{companion.name}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <img className="intro-footprint" src={asset('footprint.webp')} alt="" />
        </div>
      );
      break;
    case 'flow':
      content = (
        <div
          className={`page-inner flow-inner ${page.section === 'diary' ? 'diary-flow' : 'article-flow'}`}
        >
          <div className="eyebrow">
            {page.section === 'diary' ? (
              <>
                <span className="diary-wordmark">鸥宝日记</span>
                <span>{`${chapter.diary.date} · ${chapter.diary.weekday} · ${chapter.diary.weather}`}</span>
              </>
            ) : (
              '江边剪报 · 汉中的冬天'
            )}
          </div>
          {page.title && (
            <h2
              className={`flow-title${page.section === 'article' && chapter.article.titleArtwork ? ' flow-title-artwork' : ''}`}
            >
              {page.section === 'article' && chapter.article.titleArtwork ? (
                <>
                  <span className="sr-only">{page.title}</span>
                  <LazyImage src={chapter.article.titleArtwork} alt="" />
                </>
              ) : (
                page.title
              )}
            </h2>
          )}
          {page.subtitle && <p className="flow-subtitle">{page.subtitle}</p>}
          {page.author && <p className="flow-author">{page.author}</p>}
          <Paragraphs blocks={page.blocks} openImage={openImage} />
        </div>
      );
      break;
    case 'video':
      content = (
        <div className="page-inner video-inner">
          <div className="eyebrow">
            <Play size={12} /> 一段会动的日记
          </div>
          <h2>{chapter.video.title}</h2>
          <p className="soft-copy">
            风从翅膀下经过，
            <br />
            我的故事，也有了声音。
          </p>
          <div className="video-frame">
            <div className="paper-tape" />
            {chapter.video.src ? (
              <video
                controls
                playsInline
                preload="none"
                data-poster={chapter.video.poster}
                src={chapter.video.src}
                aria-label={chapter.video.title}
              />
            ) : (
              <div className="video-pending">
                <LazyImage src={chapter.video.poster} alt="飞翔在汉江上的红嘴鸥" />
                <span className="video-symbol">
                  <Bird size={28} />
                </span>
                <span className="pending-label">影像日记 · 即将更新</span>
              </div>
            )}
            <div className="video-caption">
              <span>VOL. {String(summary.number).padStart(2, '0')}</span>
              <span>鸥宝的冬日影像</span>
            </div>
          </div>
          <p className="video-note">{chapter.video.caption}</p>
          {chapter.video.aiGenerated && (
            <p className="ai-disclosure">本视频包含 AI 生成或 AI 辅助内容。</p>
          )}
          {!chapter.video.src && (
            <p className="pending-copy">
              这段旅程还在剪辑中，
              <br />
              先翻一页，读读汉江边的故事吧。
            </p>
          )}
          <div className="handwritten-note">
            下一页，是被镜头记录的真实相逢。
            <ArrowRight size={17} />
          </div>
        </div>
      );
      break;
    case 'journey':
      if (chapter.journey?.map) {
        content = <MigrationMap config={chapter.journey.map} />;
        break;
      }
      content = (
        <div className="page-inner journey-inner">
          <div className="eyebrow">
            <Compass size={13} /> 跟着鸥宝，看看来时的路
          </div>
          <h2>{chapter.journey!.title}</h2>
          <p className="soft-copy">{chapter.journey!.description}</p>
          <div className="journey-illustration">
            <svg className="journey-path" viewBox="0 0 300 250" fill="none" aria-hidden="true">
              <path
                d="M205 22C55 38 265 110 120 130S40 210 100 230"
                stroke="#bd8c6b"
                strokeWidth="1.6"
                strokeDasharray="4 7"
              />
              <path d="m165 87 13-12 2 10 11 2-14 12-2-9Z" fill="#58877a" />
            </svg>
            {chapter.journey!.stops.map((stop, i) => (
              <button
                className={`journey-stop stop-${i}`}
                key={stop.label}
                onClick={() => notify(`${stop.label}，${stop.note}。`)}
              >
                <MapPin size={19} />
                <strong>{stop.label}</strong>
                <span>{stop.note}</span>
              </button>
            ))}
            <LazyImage
              src={asset('oubao.webp')}
              alt="跟随族群远行的鸥宝"
              className="journey-gull"
            />
          </div>
          <p className="route-note">起终点示意 · 不代表实际迁徙轨迹</p>
          <button className="text-link" onClick={next}>
            再看看，我落脚的那条江
            <ArrowRight size={15} />
          </button>
        </div>
      );
      break;
    case 'game':
      // The active game is mounted by App outside the transformed book and owns the viewport.
      content = <div className="sr-only">汉中暖冬游戏</div>;
      break;
    case 'aerial':
      content = (
        <div className="page-inner aerial-inner">
          <div className="eyebrow">
            <ImageIcon size={13} /> 鸥宝眼里的汉江
          </div>
          <h2>
            落脚的地方，
            <br />
            原来这么美。
          </h2>
          <figure className="aerial-photo">
            <button
              className="photo-button"
              aria-label="放大汉江鸟瞰照片"
              onClick={() => openImage(chapter.journey!.aerial.src, chapter.journey!.aerial.alt)}
            >
              <LazyImage src={chapter.journey!.aerial.src} alt={chapter.journey!.aerial.alt} />
            </button>
            <figcaption>天汉湿地公园 · 汉江岸边</figcaption>
          </figure>
          <p className="soft-copy">
            江水亮亮的，岸边绿绿的。
            <br />
            这里，是我们冬天的家。
          </p>
          {chapter.journey!.aerial.panoramaUrl ? (
            <a
              className="ink-button"
              href={chapter.journey!.aerial.panoramaUrl}
              target="_blank"
              rel="noreferrer"
            >
              打开360°鸟瞰
              <ArrowUpRight size={15} />
            </a>
          ) : (
            <p className="panorama-note">先收下一张空中的风景。</p>
          )}
        </div>
      );
      break;
    case 'backCover':
      content = (
        <div className="page-inner original-back-cover">
          <h2>未完，待续</h2>
          <p>
            把相逢写进日记，
            <br />
            下一次，再一起翻开。
          </p>
          <button className="back-cover-restart" onClick={() => selectChapter(chapter.id)}>
            从这一章重新读起 <ArrowRight size={14} />
          </button>
        </div>
      );
      break;
    case 'album':
      content = <AlbumCarousel spread={page.spread} openImage={openImage} />;
      break;
    case 'letter':
      content = chapter.ending.artwork ? (
        <EndingArtwork
          config={chapter.ending.artwork}
          chapter={chapter}
          selectChapter={selectChapter}
        />
      ) : (
        <CommentsInvitation {...props} />
      );
      break;
    case 'activity':
      content = <Activity activity={page.activity} />;
      break;
  }
  return (
    <>
      {content}
      {page.kind !== 'cover' &&
        (page.kind !== 'letter' || !chapter.ending.artwork) &&
        page.kind !== 'backCover' &&
        page.kind !== 'diaryArt' &&
        page.kind !== 'artwork' &&
        page.kind !== 'contentsArt' &&
        page.kind !== 'game' &&
        (page.kind !== 'flow' || page.section === 'diary' || page.section === 'article') && (
          <ScrollHint />
        )}
      {page.kind !== 'cover' &&
        (page.kind !== 'letter' || !chapter.ending.artwork) &&
        page.kind !== 'backCover' &&
        page.kind !== 'diaryArt' &&
        page.kind !== 'artwork' &&
        page.kind !== 'contentsArt' &&
        page.kind !== 'game' && (
          <div className="page-footer">
            <span>鸥宝越冬志 · {summary.title}</span>
            <span>
              {String(index).padStart(2, '0')}
              <i />
              {String(total - 1).padStart(2, '0')}
            </span>
          </div>
        )}
      {index < total - 1 &&
        (page.kind !== 'letter' || !chapter.ending.artwork) &&
        page.kind !== 'cover' &&
        page.kind !== 'game' &&
        page.kind !== 'artwork' &&
        page.kind !== 'contentsArt' && (
          <div className="page-corner" aria-hidden="true">
            <ChevronRight size={13} />
          </div>
        )}
    </>
  );
}
