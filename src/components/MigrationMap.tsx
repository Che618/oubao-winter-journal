import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type CSSProperties,
} from 'react';
import { Bird, Maximize2, RotateCcw, X } from 'lucide-react';
import type { MigrationMapConfig } from '../content/types';

type Point = { x: number; y: number };
const width = 2480,
  height = 3508;
const initialGull = { x: 1205, y: 863 };
let beepContext: AudioContext | null = null;
function playStopBeep() {
  const Context =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return;
  beepContext ??= new Context();
  const context = beepContext;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(880, context.currentTime);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.09, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.13);
  if (context.state === 'suspended') void context.resume().catch(() => {});
}
const bounded = (point: Point): Point => ({
  x: Math.max(80, Math.min(width - 80, point.x)),
  y: Math.max(650, Math.min(height - 180, point.y)),
});

export function MigrationMap({ config }: { config: MigrationMapConfig }) {
  const board = useRef<HTMLDivElement>(null);
  const fit = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{
    id: string;
    pointer: number;
    start: Point;
    origin: Point;
    scale: Point;
    target: HTMLButtonElement;
    next: Point;
  } | null>(null);
  const frame = useRef(0);
  const flight = useRef<Animation | null>(null);
  const flightPath = useRef<{ points: Point[]; offsets: number[] } | null>(null);
  const flightFrame = useRef(0);
  const autoFrame = useRef(0);
  const autoConsumed = useRef(false);
  const gullPosition = useRef<Point>(initialGull);
  const lastFlightPoint = useRef<Point>(initialGull);
  const measuredWidth = useRef(0);
  const startFlight = useRef<(restart?: boolean) => void>(() => {});
  const stopCurrentFlight = useRef<(preserve?: boolean) => Point>(() => initialGull);
  const lastStop = useRef<string | null>(config.stops[0]?.id ?? null);
  const pingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [points, setPoints] = useState<Record<string, Point>>({});
  const [gull, setGull] = useState<Point>(initialGull);
  const [active, setActive] = useState(config.stops[0].id);
  const [expanded, setExpanded] = useState(false);
  const [flying, setFlying] = useState(false);
  const [pinged, setPinged] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [boardWidth, setBoardWidth] = useState(0);
  const [pageReady, setPageReady] = useState(false);
  const [imagesReady, setImagesReady] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  useEffect(() => {
    const area = fit.current;
    const page = area?.closest('.book-page');
    if (!area || !page) return;
    const updateVisibility = () => {
      // 地图自己持有图片加载状态，避免React重绘/放大返回后外部赋值的src丢失。
      if (page.classList.contains('is-preloaded') || page.getAttribute('aria-hidden') === 'false')
        setLoaded(true);
      const visible = page.getAttribute('aria-hidden') === 'false';
      setPageReady(
        visible && page.getAttribute('data-motion-ready') === 'true' && !document.hidden,
      );
      if (!visible || document.hidden) {
        if (!visible) autoConsumed.current = false;
        cancelAnimationFrame(autoFrame.current);
        stopCurrentFlight.current();
      }
    };
    const visibility = new MutationObserver(updateVisibility);
    visibility.observe(page, {
      attributes: true,
      attributeFilter: ['class', 'aria-hidden', 'data-motion-ready'],
    });
    const shell = page.closest('.app-shell');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => {
      const allowed = !reduced.matches && shell?.getAttribute('data-motion') !== 'off';
      setMotionAllowed(allowed);
      if (!allowed) stopCurrentFlight.current();
    };
    const motion = new MutationObserver(updateMotion);
    if (shell) motion.observe(shell, { attributes: true, attributeFilter: ['data-motion'] });
    reduced.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    // 只在真实尺寸改变时测量；翻页库频繁改class时不强制同步布局。
    const resize = new ResizeObserver(([entry]) => {
      const { width: availableWidth, height: availableHeight } = entry.contentRect;
      if (availableWidth && availableHeight) {
        const next = Math.floor(Math.min(availableWidth, (availableHeight * width) / height));
        if (next !== measuredWidth.current) {
          if (measuredWidth.current) stopCurrentFlight.current();
          measuredWidth.current = next;
          setBoardWidth(next);
        }
      }
    });
    resize.observe(area);
    updateVisibility();
    updateMotion();
    return () => {
      visibility.disconnect();
      motion.disconnect();
      reduced.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
      resize.disconnect();
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(autoFrame.current);
      stopCurrentFlight.current(false);
      clearTimeout(pingTimer.current);
    };
  }, []);
  useEffect(() => {
    if (
      !pageReady ||
      !imagesReady ||
      failed ||
      !loaded ||
      !boardWidth ||
      expanded ||
      !motionAllowed ||
      autoConsumed.current
    )
      return;
    let cancelled = false;
    const images = Array.from(board.current?.querySelectorAll<HTMLImageElement>('img') ?? []);
    void Promise.all(images.map((image) => image.decode()))
      .then(() => {
        if (cancelled || autoConsumed.current) return;
        autoFrame.current = requestAnimationFrame(() => {
          if (cancelled || autoConsumed.current) return;
          autoConsumed.current = true;
          startFlight.current(true);
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setImagesReady(false);
        }
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(autoFrame.current);
    };
  }, [pageReady, imagesReady, failed, loaded, boardWidth, expanded, motionAllowed, revision]);
  const source = (url: string) =>
    loaded || expanded ? (revision ? `${url}?retry=${revision}` : url) : undefined;
  const stop = config.stops.find((item) => item.id === active)!;
  function projectOnRoute(point: Point) {
    const route = config.routePoints ?? config.stops.map(({ x, y }) => ({ x, y }));
    let best = route[0] ?? point;
    let distance = Number.POSITIVE_INFINITY;
    let segment = 0;
    for (let index = 0; index < route.length - 1; index += 1) {
      const start = route[index],
        end = route[index + 1],
        dx = end.x - start.x,
        dy = end.y - start.y,
        length = dx * dx + dy * dy;
      const ratio = length
        ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length))
        : 0;
      const candidate = { x: start.x + ratio * dx, y: start.y + ratio * dy };
      const currentDistance = Math.hypot(point.x - candidate.x, point.y - candidate.y);
      if (currentDistance < distance) {
        distance = currentDistance;
        best = candidate;
        segment = index;
      }
    }
    return { point: best, segment };
  }
  function projectToRoute(point: Point): Point {
    return projectOnRoute(point).point;
  }
  function placeGull(point: Point) {
    gullPosition.current = point;
    const target = board.current?.querySelector<HTMLButtonElement>('.migration-gull');
    if (target) {
      target.style.left = `${(point.x / width) * 100}%`;
      target.style.top = `${(point.y / height) * 100}%`;
    }
    setGull(point);
  }
  function currentFlightPoint(): Point {
    const path = flightPath.current;
    const progress = flight.current?.effect?.getComputedTiming().progress;
    if (!path || progress == null) return lastFlightPoint.current;
    let next = 1;
    while (next < path.offsets.length - 1 && progress > path.offsets[next]) next++;
    const start = path.points[next - 1],
      end = path.points[next];
    const length = path.offsets[next] - path.offsets[next - 1];
    const ratio = length ? (progress - path.offsets[next - 1]) / length : 0;
    return { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio };
  }
  function stopFlight(preserve = true): Point {
    const animation = flight.current;
    if (!animation) return gullPosition.current;
    const point = currentFlightPoint();
    flight.current = null;
    flightPath.current = null;
    cancelAnimationFrame(flightFrame.current);
    animation.onfinish = null;
    animation.oncancel = null;
    animation.cancel();
    if (preserve) {
      placeGull(point);
      setFlying(false);
    }
    return point;
  }
  stopCurrentFlight.current = stopFlight;
  function checkImages() {
    const images = Array.from(board.current?.querySelectorAll<HTMLImageElement>('img') ?? []);
    const ready =
      images.length > 0 && images.every((image) => image.complete && image.naturalWidth > 0);
    setImagesReady(ready);
    if (ready) setFailed(false);
  }
  function markRouteStop(point: Point) {
    let nearest = config.stops[0];
    let distance = Number.POSITIVE_INFINITY;
    for (const item of config.stops) {
      const nextDistance = Math.hypot(point.x - item.x, point.y - item.y);
      if (nextDistance < distance) {
        nearest = item;
        distance = nextDistance;
      }
    }
    if (distance > 145) {
      lastStop.current = null;
      return;
    }
    setActive(nearest.id);
    if (lastStop.current !== nearest.id) {
      lastStop.current = nearest.id;
      setPinged(nearest.id);
      clearTimeout(pingTimer.current);
      pingTimer.current = setTimeout(() => setPinged(null), 700);
      playStopBeep();
    }
  }
  function apply(id: string, point: Point) {
    const next = bounded(point);
    if (id === 'gull') {
      const routePoint = projectToRoute(next);
      placeGull(routePoint);
      markRouteStop(routePoint);
    } else {
      setPoints((previous) => ({ ...previous, [id]: next }));
      setActive(id);
    }
  }
  function begin(event: PointerEvent<HTMLButtonElement>, id: string, origin: Point) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    autoConsumed.current = true;
    const currentGull = stopFlight();
    if (id === 'gull') origin = currentGull;
    const rect = board.current!.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = 'true';
    drag.current = {
      id,
      pointer: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      origin,
      scale: { x: rect.width / width, y: rect.height / height },
      target: event.currentTarget,
      next: origin,
    };
    if (id !== 'gull') setActive(id);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || event.pointerId !== drag.current.pointer) return;
    const current = drag.current;
    current.next = bounded({
      x: current.origin.x + (event.clientX - current.start.x) / current.scale.x,
      y: current.origin.y + (event.clientY - current.start.y) / current.scale.y,
    });
    if (current.id === 'gull') current.next = projectToRoute(current.next);
    if (current.id === 'gull') markRouteStop(current.next);
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (drag.current !== current) return;
      const dx = (current.next.x - current.origin.x) * current.scale.x;
      const dy = (current.next.y - current.origin.y) * current.scale.y;
      // 拖动期间仅移动当前合成层；结束才提交React状态，避免重绘整张地图。
      current.target.style.transform = `translate(-50%, -50%) translate3d(${dx}px, ${dy}px, 0)`;
    });
  }
  function end(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointer) return;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    current.target.style.removeProperty('transform');
    delete current.target.dataset.dragging;
    apply(current.id, current.next);
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function key(event: KeyboardEvent<HTMLButtonElement>, id: string, point: Point) {
    const deltas: Record<string, Point> = {
      ArrowLeft: { x: -40, y: 0 },
      ArrowRight: { x: 40, y: 0 },
      ArrowUp: { x: 0, y: -40 },
      ArrowDown: { x: 0, y: 40 },
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    autoConsumed.current = true;
    const current = stopFlight();
    const origin = id === 'gull' ? current : point;
    apply(id, { x: origin.x + delta.x, y: origin.y + delta.y });
  }
  const position = (point: Point): CSSProperties => ({
    left: `${(point.x / width) * 100}%`,
    top: `${(point.y / height) * 100}%`,
  });
  function flyRoute(restart = false) {
    stopFlight();
    const target = board.current?.querySelector<HTMLButtonElement>('.migration-gull');
    if (!target) return;
    const rect = board.current!.getBoundingClientRect();
    const destination = config.stops.at(-1)!;
    const finish = () => {
      placeGull({ x: destination.x, y: destination.y });
      markRouteStop(destination);
      setFlying(false);
      flight.current = null;
      flightPath.current = null;
      cancelAnimationFrame(flightFrame.current);
    };
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      target.closest('.app-shell')?.getAttribute('data-motion') === 'off'
    ) {
      finish();
      return;
    }
    const fullRoute = config.routePoints ?? config.stops;
    const projection = projectOnRoute(gullPosition.current);
    const fromStart =
      restart ||
      Math.hypot(gullPosition.current.x - destination.x, gullPosition.current.y - destination.y) <
        1;
    const route = (
      fromStart ? [...fullRoute] : [projection.point, ...fullRoute.slice(projection.segment + 1)]
    ).filter(
      (point, index, points) =>
        index === 0 ||
        Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y) > 0.01,
    );
    if (route.length < 2) {
      finish();
      return;
    }
    const distances = [0];
    for (let index = 1; index < route.length; index++)
      distances.push(
        distances[index - 1] +
          Math.hypot(route[index].x - route[index - 1].x, route[index].y - route[index - 1].y),
      );
    const total = distances.at(-1)!;
    const fullLength = fullRoute
      .slice(1)
      .reduce(
        (sum, point, index) =>
          sum + Math.hypot(point.x - fullRoute[index].x, point.y - fullRoute[index].y),
        0,
      );
    const offsets = distances.map((distance) => distance / total);
    const start = route[0];
    placeGull(start);
    if (fromStart) {
      lastStop.current = config.stops[0].id;
      setActive(config.stops[0].id);
    }
    lastFlightPoint.current = start;
    const animation = target.animate(
      route.map((point, index) => ({
        offset: offsets[index],
        transform: `translate(-50%, -50%) translate3d(${((point.x - start.x) / width) * rect.width}px, ${((point.y - start.y) / height) * rect.height}px, 0)`,
      })),
      { duration: Math.max(300, (10000 * total) / (fullLength || total)), easing: 'linear' },
    );
    flight.current = animation;
    flightPath.current = { points: route, offsets };
    setFlying(true);
    animation.onfinish = () => {
      if (flight.current === animation) finish();
    };
    animation.oncancel = () => {
      if (flight.current !== animation) return;
      placeGull(lastFlightPoint.current);
      flight.current = null;
      flightPath.current = null;
      cancelAnimationFrame(flightFrame.current);
      setFlying(false);
    };
    const track = () => {
      if (flight.current !== animation) return;
      const point = currentFlightPoint();
      lastFlightPoint.current = point;
      markRouteStop(point);
      flightFrame.current = requestAnimationFrame(track);
    };
    flightFrame.current = requestAnimationFrame(track);
  }
  startFlight.current = flyRoute;
  const map = (
    <div
      className="migration-board"
      ref={board}
      onLoadCapture={checkImages}
      onErrorCapture={() => {
        setFailed(true);
        setImagesReady(false);
      }}
      data-no-flip
      aria-label="可拖动的红嘴鸥迁徙地图"
      style={
        expanded
          ? undefined
          : {
              width: boardWidth || '100%',
              height: boardWidth ? (boardWidth * height) / width : undefined,
            }
      }
    >
      <img
        className="migration-base"
        src={source(config.base)}
        width={2480}
        height={3508}
        alt="红嘴鸥越冬迁徙路线手绘地图：西伯利亚至汉中汉江，路线与日期按提供素材展示，非精确地理地图"
        draggable={false}
      />
      <img className="migration-route" src={source(config.route)} alt="" draggable={false} />
      <img
        className="migration-mascot"
        src={source(config.mascot)}
        alt="飞翔的鸥宝"
        draggable={false}
      />
      {config.stops.map((item) => {
        const point = points[item.id] ?? item;
        return (
          <button
            key={item.id}
            className={`migration-point ${active === item.id ? 'is-active' : ''} ${pinged === item.id ? 'is-ping' : ''}`}
            style={
              {
                ...position(point),
                '--marker-size': `${Math.max(7, (item.markerWidth / width) * (expanded ? 540 : boardWidth || 250))}px`,
              } as CSSProperties
            }
            aria-label={`拖动地点：${item.label}`}
            aria-pressed={active === item.id}
            title={`${item.label} · ${item.note}`}
            onPointerDown={(e) => begin(e, item.id, point)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onKeyDown={(e) => key(e, item.id, point)}
            onClick={() => {
              autoConsumed.current = true;
              stopFlight();
              setActive(item.id);
            }}
          >
            <img src={source(item.marker)} alt="" draggable={false} />
          </button>
        );
      })}
      <button
        className="migration-gull"
        style={{
          ...position(gull),
          width: Math.max(32, Math.min(80, (expanded ? 540 : boardWidth || 250) * 0.12)),
        }}
        aria-label="拖动海鸥探索迁徙路线"
        title="拖动海鸥探索迁徙路线"
        onPointerDown={(e) => begin(e, 'gull', gull)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => key(e, 'gull', gull)}
      >
        <img src={source(config.cursor)} alt="" draggable={false} />
      </button>
    </div>
  );
  const details = (
    <p className="migration-detail" role="status">
      <strong>{stop.label}</strong>
      <span>{stop.note}</span>
    </p>
  );
  return (
    <>
      <div className="page-inner migration-inner">
        <h2 className="sr-only">红嘴鸥越冬迁徙路线</h2>
        <div className="migration-fit" ref={fit}>
          {!expanded && map}
        </div>
        {failed && (
          <button
            className="migration-retry"
            onClick={() => {
              setFailed(false);
              setImagesReady(false);
              setRevision((previous) => previous + 1);
            }}
          >
            地图加载未完成，点击重试
          </button>
        )}
        <div className="migration-tools">
          <button
            aria-label="沿路线飞行"
            title={flying ? '暂停飞行' : '沿路线飞行'}
            aria-pressed={flying}
            onClick={() => {
              autoConsumed.current = true;
              flying ? stopFlight() : flyRoute();
            }}
          >
            <Bird size={16} />
          </button>
          <button
            aria-label="放大操作"
            title="放大操作"
            onClick={() => {
              autoConsumed.current = true;
              stopFlight();
              setExpanded(true);
              dialog.current?.showModal();
            }}
          >
            <Maximize2 size={15} />
          </button>
          <button
            aria-label="还原位置"
            title="还原位置"
            onClick={() => {
              autoConsumed.current = true;
              stopFlight();
              setPoints({});
              placeGull(initialGull);
              setActive(config.stops[0].id);
              lastStop.current = config.stops[0].id;
              setPinged(null);
            }}
          >
            <RotateCcw size={15} />
          </button>
        </div>
        <p className="sr-only" role="status">
          {stop.label} · {stop.note}
        </p>
      </div>
      <dialog
        ref={dialog}
        className="migration-dialog"
        aria-label="放大迁徙地图"
        onKeyDown={(event) => event.stopPropagation()}
        onCancel={() => setExpanded(false)}
        onClose={() => setExpanded(false)}
      >
        <div className="migration-dialog-heading">
          <span>拖动海鸥与地点 · 地图可滑动查看</span>
          <button aria-label="关闭放大地图" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <div className="migration-expanded">{expanded && map}</div>
        {details}
      </dialog>
    </>
  );
}
