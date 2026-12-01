import { useEffect, useState, type RefObject } from 'react';

/** Start artwork animations only after the visible page and its images are ready. */
export function useArtworkPlayback(host: RefObject<HTMLElement | null>, sources: string[]) {
  const [ready, setReady] = useState(false);
  const sourceKey = [...new Set(sources)].join('\n');
  useEffect(() => {
    const page = host.current?.closest('.book-page');
    if (!page) return;
    let active = false;
    let cancelled = false;
    let generation = 0;
    let frame = 0;
    const sync = () => {
      const visible =
        page.getAttribute('aria-hidden') === 'false' &&
        page.getAttribute('data-motion-ready') === 'true';
      if (!visible) {
        active = false;
        generation++;
        cancelAnimationFrame(frame);
        setReady(false);
        return;
      }
      if (active) return;
      active = true;
      const token = ++generation;
      setReady(false);
      void Promise.all(
        sourceKey
          .split('\n')
          .filter(Boolean)
          .map(async (source) => {
            const image = new Image();
            image.src = source;
            await image.decode().catch(() => {});
          }),
      ).then(() => {
        if (cancelled || !active || token !== generation) return;
        frame = requestAnimationFrame(() => {
          if (!cancelled && active && token === generation) setReady(true);
        });
      });
    };
    const observer = new MutationObserver(sync);
    observer.observe(page, {
      attributes: true,
      attributeFilter: ['aria-hidden', 'data-motion-ready'],
    });
    sync();
    return () => {
      cancelled = true;
      generation++;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [host, sourceKey]);
  return ready;
}
