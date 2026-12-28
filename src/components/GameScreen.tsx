import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, RotateCw } from 'lucide-react';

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
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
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
      {loading && (
        <div className="game-loading" role="status" aria-live="polite">
          {loadFailed ? (
            <>
              <p>游戏暂时没能打开</p>
              <button
                type="button"
                onClick={() => {
                  setLoadFailed(false);
                  setLoading(true);
                  setReloadKey((key) => key + 1);
                }}
              >
                <RotateCw size={16} /> 再试一次
              </button>
            </>
          ) : (
            <>
              <span className="game-loading-spinner" aria-hidden="true" />
              <p>正在打开小游戏…</p>
              <small>游戏素材加载后就可以开始啦</small>
            </>
          )}
        </div>
      )}
      {(!returnAfterCompleteOnly || completed) && (
        <button
          className={`game-return-reading${completed ? ' is-complete' : ''}`}
          type="button"
          onClick={onExit}
          aria-label="返回章节继续阅读"
          title="返回章节继续阅读"
        >
          <BookOpen size={18} />
          <span>
            {completed ? '游戏完成，返回阅读' : '返回章节继续阅读'}
            <small>点击这里回到书本</small>
          </span>
          <ArrowLeft size={19} />
        </button>
      )}
      <iframe
        key={reloadKey}
        ref={frame}
        src={src}
        title={title}
        loading="eager"
        onLoad={() => {
          setLoading(false);
          setLoadFailed(false);
          frame.current?.focus();
        }}
        onError={() => {
          setLoadFailed(true);
          setLoading(true);
        }}
        allow="autoplay; fullscreen"
        sandbox="allow-scripts allow-same-origin allow-downloads"
      />
    </div>
  );
}
