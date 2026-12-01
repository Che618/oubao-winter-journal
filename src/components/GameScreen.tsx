import { useEffect, useRef } from 'react';

/** Keep the live game outside the transformed flip-book DOM, so every viewport pixel is covered. */
export function GameScreen({
  src,
  title,
  onComplete,
}: {
  src: string;
  title: string;
  onComplete: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.current?.contentWindow ||
        event.data?.type !== 'oubao-game-complete'
      )
        return;
      onComplete();
    };
    window.addEventListener('message', receive);
    frame.current?.focus();
    return () => window.removeEventListener('message', receive);
  }, [onComplete]);

  return (
    <div className="game-screen-overlay" role="region" aria-label="汉中暖冬游戏全屏界面">
      <iframe
        ref={frame}
        src={src}
        title={title}
        loading="eager"
        allow="autoplay; fullscreen"
        sandbox="allow-scripts allow-same-origin allow-downloads"
      />
    </div>
  );
}
