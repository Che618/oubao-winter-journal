import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

/** Keep the live game outside the transformed flip-book DOM, so every viewport pixel is covered. */
export function GameScreen({
  src,
  title,
  onComplete,
  onExit,
  returnAfterCompleteOnly = false,
}: {
  src: string;
  title: string;
  onComplete?: () => void;
  onExit: () => void;
  returnAfterCompleteOnly?: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [completed, setCompleted] = useState(false);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow)
        return;
      if (event.data?.type === 'oubao-game-complete') {
        setCompleted(true);
        onComplete?.();
      }
      if (event.data?.type === 'oubao-game-stage' && typeof event.data.canContinue === 'boolean') {
        setCompleted(event.data.canContinue);
      }
      if (event.data?.type === 'oubao-game-exit') onExit();
    };
    window.addEventListener('message', receive);
    frame.current?.focus();
    return () => window.removeEventListener('message', receive);
  }, [onComplete, onExit]);

  return (
    <div className="game-screen-overlay" role="region" aria-label="汉中暖冬游戏全屏界面">
      {(!returnAfterCompleteOnly || completed) && (
        <button className="game-return-reading" type="button" onClick={onExit}>
          <ArrowLeft size={16} />
          返回章节继续阅读
        </button>
      )}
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
