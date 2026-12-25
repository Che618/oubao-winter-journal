import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Feather,
  List,
  RotateCcw,
  Sparkles,
  Pause,
  Music2,
  VolumeX,
  X,
} from 'lucide-react';
import { chapters, getChapter, loadChapter } from './content/chapters';
import { asset, type BookPage, type ChapterContent } from './content/types';
import { buildPages } from './book/paginate';
import { readSaved, saveLocal, type ReadingPosition } from './book/storage';
import { FlipBook, type BookHandle } from './book/FlipBook';
import { useMotionSettings } from './book/useMotionSettings';
import { useBackgroundMusic } from './book/useBackgroundMusic';
import { GameScreen } from './components/GameScreen';

const pageNames: Record<BookPage['kind'], string> = {
  cover: '封面',
  diaryArt: '鸥宝日记',
  artwork: '本期内容',
  backCover: '合上日记',
  album: '汉江影像',
  contents: '目录',
  contentsArt: '全书目录',
  intro: '认识鸥宝',
  flow: '日记',
  video: '影像日记',
  journey: '来时的路',
  game: '汉中暖冬游戏',
  aerial: '鸟瞰汉江',
  activity: '和鸥宝一起玩',
  letter: '江边悄悄话',
};

function getPageName(page: BookPage) {
  if (page.kind === 'game') return page.title;
  return page.kind === 'flow' && page.section === 'article' ? '江边剪报' : pageNames[page.kind];
}

function requestedChapterId() {
  const id = new URLSearchParams(window.location.search).get('chapter');
  const chapter = id ? chapters.find((item) => item.id === id) : undefined;
  return chapter?.status === 'published' ? chapter.id : chapters[0].id;
}

export default function App() {
  const motion = useMotionSettings();
  const [chapterId, setChapterId] = useState(requestedChapterId);
  const [content, setContent] = useState<ChapterContent | null>(null);
  const [error, setError] = useState('');
  const [pages, setPages] = useState<BookPage[]>([]);
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
  const [resume, setResume] = useState(() => readSaved<ReadingPosition | null>('position', null));
  const savedPosition = useRef<ReadingPosition | null>(
    requestedChapterId() === chapters[0].id
      ? null
      : {
          chapterId: requestedChapterId(),
          pageId: `${requestedChapterId()}-artwork-1`,
          pageIndex: 1,
        },
  );
  const book = useRef<BookHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const summary = getChapter(chapterId);
  const menuRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLDialogElement>(null);

  const notify = useCallback((text: string) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const music = useBackgroundMusic(notify);

  useEffect(() => {
    let cancelled = false;
    setError('');
    setContent(null);
    loadChapter(getChapter(chapterId))
      .then((chapter) => {
        if (!cancelled) setContent(chapter);
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : '日记暂时无法打开。');
      });
    return () => {
      cancelled = true;
    };
  }, [chapterId]);

  useLayoutEffect(() => {
    if (!stage.current) return;
    const measure = () => {
      const rect = stage.current!.getBoundingClientRect();
      // 键盘弹出时保持书页尺寸，避免输入过程中重排并丢失焦点。
      if (document.activeElement instanceof HTMLTextAreaElement) return;
      const width = Math.round(rect.width),
        height = Math.round(rect.height);
      if (width && height)
        setSize((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height },
        );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current);
    measure();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!content) return;
    let cancelled = false;
    // Artwork pages do not depend on web fonts; load text fonts alongside the book.
    const fontsReady = Promise.all([
      document.fonts.load(
        '17px "Journal Kai"',
        [
          content.diary.title,
          content.diary.signature,
          ...content.diary.paragraphs,
          ...content.opening.paragraphs,
          ...content.article.blocks.map((block) => (block.type === 'photo' ? '' : block.text)),
        ].join(''),
      ),
      document.fonts.load('30px "Ma Shan Zheng"', '鸥宝日记'),
    ]).catch(() => []);
    void (content.diaryPages?.length ? Promise.resolve() : fontsReady).then(() => {
      if (cancelled) return;
      try {
        const nextPages = buildPages(content);
        const previous = savedPosition.current;
        const savedPageIndex =
          previous?.chapterId === content.id
            ? nextPages.findIndex((page) => page.id === previous.pageId)
            : -1;
        const nextIndex =
          previous?.chapterId === content.id
            ? savedPageIndex >= 0
              ? savedPageIndex
              : content.diaryPages?.length || content.artworkPages?.length
                ? Math.max(
                    0,
                    nextPages.findIndex(
                      (page) => page.kind === 'diaryArt' || page.kind === 'artwork',
                    ),
                  )
                : Math.max(0, Math.min(previous.pageIndex, nextPages.length - 1))
            : 0;
        setIndex(nextIndex);
        setPages(nextPages);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : '书页排版失败。');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [content]);

  useEffect(() => {
    const syncChapterFromUrl = () => {
      const id = requestedChapterId();
      if (id === chapterId) return;
      savedPosition.current = { chapterId: id, pageId: `${id}-artwork-1`, pageIndex: 1 };
      setChapterId(id);
    };
    window.addEventListener('popstate', syncChapterFromUrl);
    return () => window.removeEventListener('popstate', syncChapterFromUrl);
  }, [chapterId]);

  const onFlip = useCallback(
    (value: number) => {
      setIndex(value);
      const page = pages[value];
      if (!page) return;
      const position = { chapterId, pageId: page.id, pageIndex: value };
      savedPosition.current = position;
      // 封面和目录不覆盖上次读到的正文，保留“继续阅读”的意义。
      if (value > 1) saveLocal('position', position);
    },
    [pages, chapterId],
  );

  const selectChapter = useCallback(
    (id: string) => {
      const target = getChapter(id);
      if (target.status !== 'published') {
        notify(`「${target.title}」还在写给你的路上。`);
        return;
      }
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('chapter', id);
      window.history.pushState({}, '', nextUrl);
      setMenu(false);
      music.startReading();
      if (id === chapterId) {
        const first = pages.findIndex(
          (page) => page.kind === 'diaryArt' || page.kind === 'artwork' || page.kind === 'intro',
        );
        book.current?.goTo(Math.max(0, first));
      } else {
        const firstPageId = target.status === 'published' ? `${id}-artwork-1` : `${id}-intro`;
        savedPosition.current = { chapterId: id, pageId: firstPageId, pageIndex: 1 };
        setPages([]);
        setChapterId(id);
      }
    },
    [chapterId, pages, notify, music.startReading],
  );

  function continueReading() {
    if (!resume) return;
    if (getChapter(resume.chapterId).status !== 'published') {
      setResume(null);
      return;
    }
    if (resume.chapterId === chapterId) {
      const found = pages.findIndex((page) => page.id === resume.pageId);
      book.current?.goTo(found >= 0 ? found : Math.min(resume.pageIndex, pages.length - 1));
    } else {
      savedPosition.current = resume;
      setPages([]);
      setChapterId(resume.chapterId);
    }
    setResume(null);
  }

  useEffect(() => {
    const dialog = menuRef.current;
    if (menu && !dialog?.open) dialog?.showModal();
    if (!menu && dialog?.open) dialog.close();
  }, [menu]);
  useEffect(() => {
    const dialog = imageRef.current;
    if (image && !dialog?.open) dialog?.showModal();
    if (!image && dialog?.open) dialog.close();
  }, [image]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        menu ||
        image ||
        pages[index]?.kind === 'game' ||
        (event.target instanceof Element && event.target.closest('.album-carousel')) ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      )
        return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        book.current?.next();
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        book.current?.previous();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [menu, image, pages, index]);

  const currentPage = pages[index];
  const gameFullscreen = currentPage?.kind === 'game';
  const continueAfterGame = useCallback(() => {
    const gameIndex = pages.findIndex((page) => page.kind === 'game');
    const nextIndex = gameIndex + 1;
    if (gameIndex >= 0 && nextIndex < pages.length) book.current?.goTo(nextIndex);
  }, [pages]);
  const previousGamePage = useRef(false);
  useEffect(() => {
    const isGamePage = currentPage?.kind === 'game';
    if (previousGamePage.current !== isGamePage) {
      previousGamePage.current = isGamePage;
      music.startReading();
    }
  }, [currentPage?.kind, music.startReading]);
  const progress = pages.length > 1 ? index / (pages.length - 1) : 0;
  const sections = pages.reduce<{ title: string; index: number }[]>((result, page, i) => {
    const title = getPageName(page);
    if (!result.some((section) => section.title === title)) result.push({ title, index: i });
    return result;
  }, []);

  return (
    <div
      className="app-shell"
      data-motion={motion.enabled ? 'on' : 'off'}
      data-map-page={currentPage?.kind === 'journey' && !!content?.journey?.map}
      data-diary-page={currentPage?.kind === 'diaryArt'}
      data-contents-art={currentPage?.kind === 'contentsArt'}
      data-ending-art={currentPage?.kind === 'letter' && !!content?.ending.artwork}
      data-game-fullscreen={gameFullscreen}
      style={
        {
          '--paper-image': `url("${asset('paper.webp')}")`,
          '--blank-image': `url("${asset('screen/notebook-blank.webp')}")`,
          '--cover-image': `url("${asset('chapter-01/cover-unlettered.webp')}")`,
          '--cover-paper': `url("${asset('chapter-01/cover-paper.webp')}")`,
          '--logo-image': `url("${asset('screen/notebook-logo.webp')}")`,
          '--scene-image': `url("${asset('screen/notebook-scene.webp')}")`,
          '--scene-edge': `url("${asset('screen/scene-edge.webp')}")`,
          '--contents-image': `url("${content?.contentsDesign ?? asset('notebook-blank.webp')}")`,
          '--book-contents-paper': `url("${content?.bookContents?.background ?? ''}")`,
          '--book-contents-scene': `url("${content?.bookContents?.scene ?? ''}")`,
          '--ending-paper': `url("${content?.ending.artwork?.background ?? ''}")`,
          '--ending-scene': `url("${content?.ending.artwork?.scene ?? ''}")`,
          '--migration-paper': `url("${content?.journey?.map?.paper ?? asset('notebook-blank.webp')}")`,
          '--migration-scene': `url("${content?.journey?.map?.scene ?? asset('screen/notebook-scene.webp')}")`,
        } as React.CSSProperties
      }
    >
      <audio
        ref={music.audioRef}
        className="background-music"
        src={`${import.meta.env.BASE_URL}audio/dream-culture-web.mp3`}
        // 只预取元数据；完整音频等播放时再下载，避免 2MB 音频拖住首屏。
        preload="metadata"
        loop
        aria-hidden="true"
      />
      {currentPage?.kind === 'game' && (
        <GameScreen
          src={currentPage.src}
          title={currentPage.title}
          onComplete={currentPage.returnAfterCompleteOnly ? undefined : continueAfterGame}
          onExit={continueAfterGame}
          returnAfterCompleteOnly={currentPage.returnAfterCompleteOnly}
        />
      )}
      <div className="landscape-background" aria-hidden="true" />
      <header className="site-header">
        <a
          className="site-brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            book.current?.goTo(0);
          }}
        >
          <Feather size={17} />
          <span>鸥宝越冬志</span>
          <span className="brand-divider" />
          <small>汉中 · 冬日手记</small>
        </a>
        <div className="header-actions">
          <button
            className={`music-toggle ${music.playing ? 'is-playing' : ''}`}
            aria-label="背景音乐"
            aria-pressed={music.enabled}
            title={
              music.blocked
                ? '重试播放音乐'
                : music.needsGesture
                  ? '轻触播放音乐'
                  : music.enabled
                    ? '关闭背景音乐'
                    : '播放背景音乐'
            }
            onClick={music.toggle}
          >
            {music.enabled ? <Music2 size={16} /> : <VolumeX size={16} />}
            <span>
              {music.blocked
                ? '重试音乐'
                : music.playing
                  ? '音乐开'
                  : music.needsGesture && music.enabled
                    ? '轻触听音乐'
                    : music.enabled
                      ? '音乐待播'
                      : '音乐关'}
            </span>
            <i className="music-bars" aria-hidden="true">
              <b />
              <b />
              <b />
            </i>
          </button>
          <button
            className="motion-toggle"
            aria-label="装饰动效"
            aria-pressed={motion.enabled}
            disabled={motion.reduced}
            title={
              motion.reduced
                ? '已跟随系统减少动态效果'
                : motion.enabled
                  ? '暂停装饰动效'
                  : '开启装饰动效'
            }
            onClick={motion.toggle}
          >
            {motion.enabled ? <Pause size={14} /> : <Sparkles size={14} />}
            <span>{motion.enabled ? '静止画面' : '开启动效'}</span>
          </button>
          <button className="header-menu" onClick={() => setMenu(true)} aria-label="打开全书目录">
            <List size={17} />
            <span>目录</span>
          </button>
        </div>
      </header>
      <main className="reading-room">
        <div className="desktop-margin margin-left">
          <span>WINTER IN HANZHONG</span>
          <i />
          <span>把相逢，写进日记。</span>
        </div>
        <div className="book-stage">
          <div className="book-size" ref={stage}>
            <div className="book-paper-stack" aria-hidden="true" />
            {content && pages.length && !error ? (
              <FlipBook
                motionEnabled={motion.enabled}
                ref={book}
                pages={pages}
                chapter={content}
                summary={summary}
                width={size.width}
                height={size.height}
                startPage={index}
                onFlip={onFlip}
                onRead={music.startReading}
                selectChapter={selectChapter}
                notify={notify}
                openImage={(src, alt) => setImage({ src, alt })}
              />
            ) : (
              <div className="loading-page" role="status">
                <Feather size={30} />
                <p>{error || '正在翻开冬天的故事…'}</p>
                {error && (
                  <button className="text-link" onClick={() => window.location.reload()}>
                    重新打开
                    <RotateCcw size={14} />
                  </button>
                )}
              </div>
            )}
            <button
              className="ribbon-bookmark"
              onClick={() => setMenu(true)}
              aria-label="打开章节书签"
            >
              <Bookmark size={16} />
              <span>
                目<br />录
              </span>
            </button>
          </div>
        </div>
        <div className="desktop-margin margin-right">
          <span>八期连载</span>
          <i />
          <span>一场山水间的约定</span>
        </div>
      </main>
      <footer className="reader-controls">
        <div className="navigation-row">
          <button
            className="nav-arrow"
            aria-label="上一页"
            disabled={index === 0 || !pages.length}
            onClick={() => book.current?.previous()}
          >
            <ArrowLeft size={19} />
          </button>
          <div className="reading-position" aria-live="polite">
            <span>
              {index === 0
                ? '一只小鸥的冬日来信'
                : `第${summary.number}章 · ${summary.title} · ${currentPage ? getPageName(currentPage) : ''}`}
            </span>
            <small>
              {index === 0
                ? '向左轻滑，或点击翻开'
                : `${String(index).padStart(2, '0')} / ${String(pages.length - 1).padStart(2, '0')}`}
            </small>
          </div>
          <button
            className="nav-arrow next-arrow"
            aria-label="下一页"
            disabled={index === pages.length - 1 || !pages.length}
            onClick={() => book.current?.next()}
          >
            <ArrowRight size={19} />
          </button>
        </div>
        <div
          className="reading-progress"
          role="progressbar"
          aria-label="本章阅读进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <span style={{ width: `${progress * 100}%` }} />
        </div>
        <p className="room-caption">
          从一江相逢，到一年之约 <span>·</span> 鸥宝在汉中
        </p>
      </footer>
      {resume && index === 0 && pages.length > 0 && (
        <button className="resume-reading" onClick={continueReading}>
          <BookOpen size={14} /> 继续上次的阅读
          <ChevronRight size={14} />
        </button>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          {toast}
        </div>
      )}
      <dialog
        className="contents-dialog"
        ref={menuRef}
        aria-labelledby="directory-title"
        onCancel={() => setMenu(false)}
        onClose={() => setMenu(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setMenu(false);
        }}
      >
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">BOOKMARKS · 我的书签</span>
            <h2 id="directory-title">冬天，读到哪一页？</h2>
          </div>
          <button className="icon-button" aria-label="关闭目录" onClick={() => setMenu(false)}>
            <X size={20} />
          </button>
        </div>
        <div className="dialog-body">
          <div className="section-tabs">
            {sections.map((section) => (
              <button
                key={section.title}
                className={
                  getPageName(currentPage ?? { id: '', kind: 'cover' }) === section.title
                    ? 'active'
                    : ''
                }
                onClick={() => {
                  book.current?.goTo(section.index);
                  setMenu(false);
                }}
              >
                {section.title}
              </button>
            ))}
          </div>
          <span className="eyebrow chapter-directory-label">全书八章</span>
          {chapters.map((item) =>
            item.status === 'published' ? (
              <a
                className={`drawer-chapter ${item.id === chapterId ? 'active' : ''}`}
                key={item.id}
                href={`?chapter=${item.id}`}
                aria-current={item.id === chapterId ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  selectChapter(item.id);
                }}
              >
                <span>{String(item.number).padStart(2, '0')}</span>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
                <ArrowRight size={15} />
              </a>
            ) : (
              <button className="drawer-chapter" key={item.id} disabled>
                <span>{String(item.number).padStart(2, '0')}</span>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
                <em>待更新</em>
              </button>
            ),
          )}
          <button
            className="restart-button"
            onClick={() => {
              book.current?.goTo(0);
              setMenu(false);
            }}
          >
            <RotateCcw size={14} />
            从封面重新读起
          </button>
          <div className="music-credit">
            <span className="eyebrow">音乐 · 冬日伴奏</span>
            <p>“Dream Culture” — Kevin MacLeod</p>
            <p>网页音频已压缩，乐曲内容未剪辑。</p>
            <p>
              <a
                href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300046"
                target="_blank"
                rel="noreferrer"
              >
                incompetech.com
              </a>
              <span> · </span>
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 4.0
              </a>
            </p>
          </div>
        </div>
      </dialog>
      <dialog
        className="image-dialog"
        ref={imageRef}
        aria-label="照片查看器"
        onCancel={() => setImage(null)}
        onClose={() => setImage(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setImage(null);
        }}
      >
        <button
          className="image-close icon-button"
          aria-label="关闭照片"
          onClick={() => setImage(null)}
        >
          <X size={24} />
        </button>
        {image && (
          <figure>
            <img src={image.src} alt={image.alt} />
            <figcaption>{image.alt}</figcaption>
          </figure>
        )}
      </dialog>
    </div>
  );
}
