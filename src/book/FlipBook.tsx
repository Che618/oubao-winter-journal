import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { PageFlip } from '../vendor/page-flip';
import { PageView, type PageViewProps } from '../components/PageView';
import type { BookPage } from '../content/types';

export interface BookHandle {
  next: () => void;
  previous: () => void;
  goTo: (index: number) => void;
}
interface Props extends Omit<PageViewProps, 'page' | 'index' | 'total' | 'next' | 'navigate'> {
  motionEnabled: boolean;
  pages: BookPage[];
  width: number;
  height: number;
  startPage: number;
  onFlip: (index: number) => void;
  onRead: () => void;
}

/** 翻书库独占 host 内的 DOM，React 页面挂在独立根上，避免重排时互相移动节点。 */
export const FlipBook = forwardRef<BookHandle, Props>(function FlipBook(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<PageFlip | null>(null);
  const live = useRef(props);
  live.current = props;
  const reducedMotion = !props.motionEnabled;

  const next = () => {
    const book = engine.current;
    if (!book || book.getState() !== 'read') return;
    if (book.getCurrentPageIndex() < live.current.pages.length - 1) {
      live.current.onRead();
      book.flipNext('bottom');
    }
  };
  const previous = () => {
    const book = engine.current;
    if (!book || book.getState() !== 'read') return;
    if (book.getCurrentPageIndex() > 0) {
      live.current.onRead();
      book.flipPrev('bottom');
    }
  };
  useImperativeHandle(ref, () => ({
    next,
    previous,
    goTo: (index) => {
      const book = engine.current;
      if (book && index >= 0 && index < live.current.pages.length) {
        if (index > 0) live.current.onRead();
        book.turnToPage(index);
      }
    },
  }));

  useEffect(() => {
    if (!host.current) return;
    const { pages, width, height, startPage } = live.current;
    const container = document.createElement('div');
    container.className = 'flip-engine';
    container.style.width = `${width}px`;
    container.style.height = `${height}px`;
    host.current.append(container);
    const nodes: HTMLElement[] = [],
      roots: Root[] = [];
    pages.forEach((page, index) => {
      const element = document.createElement('article');
      element.className = `book-page page-${page.kind}`;
      if (page.kind === 'contents' && live.current.chapter.contentsDesign)
        element.classList.add('has-contents-design');
      if (page.kind === 'diaryArt') element.classList.add('has-diary-artwork');
      if (page.kind === 'journey' && live.current.chapter.journey?.map) {
        element.classList.add('has-migration-map');
      }
      if (page.kind === 'game') element.classList.add('page-game');
      element.dataset.pageId = page.id;
      element.dataset.pageKind = page.kind;
      element.setAttribute('aria-label', page.kind === 'cover' ? '日记本封面' : `第${index}页`);
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
      element.dataset.motionReady = 'false';
      if (page.kind === 'cover') element.dataset.density = 'hard';
      container.append(element);
      nodes.push(element);
      const root = createRoot(element);
      roots.push(root);
    });
    const book = new PageFlip(container, {
      width,
      height,
      size: 'fixed',
      usePortrait: true,
      autoSize: false,
      showCover: false,
      startPage,
      // 实时阴影需要每帧重绘整张书页。触控设备的绘制预算更小，关闭后翻页更顺滑；
      // 桌面端保留阴影，维持原有的纸张层次感。
      drawShadow:
        !reducedMotion &&
        !window.matchMedia('(pointer: coarse)').matches &&
        (navigator.hardwareConcurrency ?? 8) > 4,
      maxShadowOpacity: 0.2,
      flippingTime: reducedMotion ? 1 : 720,
      // 手势由下面统一处理，视频、地图、输入框不交给库拦截。
      useMouseEvents: false,
      showPageCorners: true,
      mobileScrollSupport: true,
    });
    let disposed = false;
    let initialized = false;
    let activeIndex = -1;
    let motionReadyIndex = -1;
    const preloaded = new Set<number>();
    const preloadImages = (index: number) => {
      // Release distant photo pages before entering the game; retain just the current page and neighbors.
      for (const previous of preloaded) {
        if (Math.abs(previous - index) <= 1) continue;
        const node = nodes[previous];
        node.classList.remove('is-preloaded');
        node.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((image) => {
          image.removeAttribute('src');
        });
        preloaded.delete(previous);
      }
      for (const neighbor of [index - 1, index, index + 1]) {
        const node = nodes[neighbor];
        if (!node) continue;
        if (preloaded.has(neighbor)) continue;
        preloaded.add(neighbor);
        node.classList.add('is-preloaded');
        node.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((img) => {
          if (!img.src) img.src = img.dataset.src!;
        });
        node.querySelectorAll<HTMLVideoElement>('video[data-poster]').forEach((video) => {
          if (!video.poster) video.poster = video.dataset.poster!;
        });
      }
    };
    const setMotionReady = (index: number, ready: boolean) => {
      if (!nodes[index]) return;
      if (motionReadyIndex >= 0 && motionReadyIndex !== index)
        nodes[motionReadyIndex].dataset.motionReady = 'false';
      nodes[index].dataset.motionReady = String(ready);
      motionReadyIndex = ready ? index : -1;
    };
    function reveal(index: number) {
      if (!nodes[index]) return;
      // 翻页完成时只更新前后两张页面；此前遍历整本书会在每次翻页触发一轮无谓的
      // inert、无障碍树和图片查询更新。
      if (activeIndex >= 0 && activeIndex !== index) {
        const previous = nodes[activeIndex];
        previous.inert = true;
        previous.setAttribute('aria-hidden', 'true');
        previous.querySelectorAll('video').forEach((video) => video.pause());
      }
      const active = nodes[index];
      active.inert = false;
      active.setAttribute('aria-hidden', 'false');
      setMotionReady(index, book.getState() === 'read');
      preloadImages(index);
      activeIndex = index;
      live.current.onFlip(index);
    }
    book.on('flip', (event) => reveal(Number(event.data)));
    book.on('changeState', (event) => {
      const index = book.getCurrentPageIndex();
      setMotionReady(index, event.data === 'read');
    });
    // 在父树生命周期外一次提交所有独立页面，再启动翻页，避免封面已可操作而正文尚未就绪。
    queueMicrotask(() => {
      if (disposed) return;
      flushSync(() =>
        pages.forEach((page, index) => {
          roots[index].render(
            <PageView
              {...live.current}
              page={page}
              index={index}
              total={pages.length}
              next={next}
              navigate={(section) => {
                const target = pages.findIndex((item) =>
                  item.kind === 'flow'
                    ? item.section === section
                    : section === 'diary'
                      ? item.kind === 'diaryArt' ||
                        item.kind === 'intro' ||
                        (item.kind === 'artwork' && item.id.endsWith('-artwork-1'))
                      : section === 'artwork'
                        ? item.kind === 'artwork' && item.id.endsWith('-artwork-2')
                        : item.kind === section,
                );
                if (target >= 0) {
                  live.current.onRead();
                  book.turnToPage(target);
                }
              }}
            />,
          );
        }),
      );
      engine.current = book;
      book.loadFromHTML(nodes);
      initialized = true;
      reveal(startPage);
      container.dataset.ready = 'true';
    });

    let pointer: { x: number; y: number; time: number; folding: boolean } | null = null;
    const point = (e: PointerEvent) => {
      const rect = book.getUI().getDistElement().getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const interactive = (target: EventTarget | null) =>
      target instanceof Element &&
      !!target.closest('button,a,input,textarea,select,video,[data-no-flip]');
    const down = (e: PointerEvent) => {
      if (!initialized || interactive(e.target) || book.getState() !== 'read' || e.button !== 0)
        return;
      const pos = point(e);
      const folding = pos.x > width - 65 && pos.y > height - 100;
      pointer = { x: e.clientX, y: e.clientY, time: Date.now(), folding };
      container.setPointerCapture(e.pointerId);
      if (folding) {
        live.current.onRead();
        book.startUserTouch(pos);
      }
    };
    const move = (e: PointerEvent) => {
      if (pointer?.folding) book.userMove(point(e), true);
    };
    const up = (e: PointerEvent) => {
      if (!pointer) return;
      const dx = e.clientX - pointer.x,
        dy = e.clientY - pointer.y;
      const inCarousel = e.target instanceof Element && !!e.target.closest('.album-carousel');
      if (pointer.folding) book.userStop(point(e));
      else if (!inCarousel && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5)
        dx < 0 ? next() : previous();
      pointer = null;
      if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
    };
    const cancel = (e: PointerEvent) => {
      if (pointer?.folding) book.userStop(point(e));
      pointer = null;
    };
    container.addEventListener('pointerdown', down);
    container.addEventListener('pointermove', move);
    container.addEventListener('pointerup', up);
    container.addEventListener('pointercancel', cancel);
    return () => {
      disposed = true;
      engine.current = null;
      container.removeEventListener('pointerdown', down);
      container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerup', up);
      container.removeEventListener('pointercancel', cancel);
      // 独立根在父树提交完成后卸载，避免 React 生命周期内嵌套卸载。
      setTimeout(() => {
        roots.forEach((root) => root.unmount());
        if (initialized) book.destroy();
        else container.remove();
      }, 0);
      container.style.display = 'none';
      nodes.forEach((node) => {
        node.inert = true;
        node.setAttribute('aria-hidden', 'true');
        node.querySelectorAll('video').forEach((video) => video.pause());
      });
    };
  }, [props.pages, props.width, props.height, reducedMotion]);

  return <div className="book-host" ref={host} />;
});
