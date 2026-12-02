import { createRoot } from 'react-dom/client';
import App from './App';
import './fonts/title.css';
import './styles.css';
import './motion.css';
import './music.css';
import './album.css';
import './design.css';
import './typography.css';
import './migration.css';

createRoot(document.getElementById('root')!).render(<App />);

// LOGO 原图先显示；封面图层准备好后自动翻开，合影和文字等翻稳后再入场。
const startup = document.getElementById('startup-cover');
if (startup) {
  const firstPaint = performance.now();
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let opening: Animation | undefined;
  let hold: ReturnType<typeof setTimeout> | undefined;
  const finish = () => {
    clearTimeout(hold);
    opening?.cancel();
    startup.remove();
    observer.disconnect();
    motionPreference.removeEventListener('change', skipIfStatic);
    shellObserver.disconnect();
  };
  const motionEnabled = () =>
    !motionPreference.matches &&
    document.querySelector('.app-shell')?.getAttribute('data-motion') === 'on';
  const skipIfStatic = () => {
    if (!motionEnabled() && (opening || hold)) finish();
  };
  motionPreference.addEventListener('change', skipIfStatic);
  const shellObserver = new MutationObserver(skipIfStatic);
  const observer = new MutationObserver(() => {
    if (document.querySelector('.loading-page .text-link')) {
      finish();
      return;
    }
    if (!document.querySelector('.flip-engine[data-ready="true"]')) return;
    observer.disconnect();
    Promise.all(
      [
        'screen/notebook-scene.webp',
        'screen/notebook-logo.webp',
        'chapter-01/cover-paper.webp',
        'chapter-01/cover-photo.webp',
        'screen/scene-edge.webp',
      ].map((source) => {
        const image = new Image();
        image.src = new URL(`assets/${source}`, document.baseURI).href;
        return image.decode().catch(() => {});
      }),
    ).then(() => {
      if (!startup.isConnected) return;
      if (!motionEnabled()) {
        finish();
        return;
      }
      const shell = document.querySelector('.app-shell');
      if (shell)
        shellObserver.observe(shell, { attributes: true, attributeFilter: ['data-motion'] });
      hold = setTimeout(
        () => {
          if (!motionEnabled()) {
            finish();
            return;
          }
          startup.classList.add('is-opening');
          const leaf = startup.querySelector<HTMLElement>('.startup-leaf')!;
          opening = leaf.animate(
            [
              {
                transform: 'rotateY(0deg)',
                opacity: 1,
                boxShadow: '-2px 5px 12px #2b38242a',
                offset: 0,
              },
              {
                transform: 'rotateY(-72deg)',
                opacity: 1,
                boxShadow: '16px 12px 28px #2b382440',
                offset: 0.48,
              },
              {
                transform: 'rotateY(-150deg)',
                opacity: 1,
                boxShadow: '4px 4px 12px #2b382420',
                offset: 0.85,
              },
              {
                transform: 'rotateY(-178deg)',
                opacity: 0,
                boxShadow: '0 0 0 #2b382400',
                offset: 1,
              },
            ],
            { duration: 1350, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
          );
          void opening.finished.then(finish, () => {});
        },
        Math.max(0, 650 - (performance.now() - firstPaint)),
      );
    });
  });
  observer.observe(document.getElementById('root')!, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-ready'],
  });
}
