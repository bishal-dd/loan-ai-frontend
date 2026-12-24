"use client";

import { Minus, Plus, RotateCw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/src/lib/cn";
import { Button, IconButton } from "./button";

type Fit = "page" | "width" | "free";
type Anchor = { px: number; py: number; clientX: number; clientY: number };

const MIN = 0.1;
const MAX = 6;
const PAD = 24; // space around the page, px
const STEP = 1.25;

// The officer's Fit page / Fit width choice is remembered in this browser (a display preference, no customer data).
const FIT_KEY = "ledger.viewer.fit";
const fitListeners = new Set<() => void>();
const readFit = (): "page" | "width" => (localStorage.getItem(FIT_KEY) === "page" ? "page" : "width");
const saveFit = (fit: "page" | "width") => {
  localStorage.setItem(FIT_KEY, fit);
  fitListeners.forEach((fn) => fn());
};
const subscribeFit = (fn: () => void) => {
  fitListeners.add(fn);
  return () => fitListeners.delete(fn);
};

/**
 * The original document. It scrolls on its own (wheel, trackpad, scrollbars, drag with the mouse).
 * Zoom: Ctrl or Cmd + wheel, trackpad pinch, touch pinch, or the − / + buttons; zooming keeps the point under
 * the pointer still. Fit page, fit width and rotate in the toolbar. Sizes are true image pixels (100% = actual size).
 */
export function DocumentViewer({
  src,
  alt,
  toolbarEnd,
}: {
  src: string;
  alt: string;
  /** Extra controls at the right of the toolbar, e.g. page navigation. */
  toolbarEnd?: React.ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [rotate, setRotate] = useState(0);
  const savedFit = useSyncExternalStore(subscribeFit, readFit, () => "width" as const);
  const [zoomed, setZoomed] = useState(false); // true once the officer zooms freely; a Fit button clears it
  const fit: Fit = zoomed ? "free" : savedFit;
  const setFit = (f: Fit) => {
    if (f === "free") {
      setZoomed(true);
      return;
    }
    setZoomed(false);
    saveFit(f);
  };
  const [freeScale, setFreeScale] = useState(1);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const anchor = useRef<Anchor | null>(null);
  const img = useRef<HTMLImageElement>(null);

  // Follow the viewer's size, so "fit" stays fitted when the window changes.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setArea({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const turned = rotate % 180 !== 0;
  const rw = natural ? (turned ? natural.h : natural.w) : 0;
  const rh = natural ? (turned ? natural.w : natural.h) : 0;
  const fitWidth = rw ? clamp((area.w - 2 * PAD) / rw) : 1;
  const fitPage = rw && rh ? clamp(Math.min((area.w - 2 * PAD) / rw, (area.h - 2 * PAD) / rh)) : 1;
  const scale = fit === "page" ? fitPage : fit === "width" ? fitWidth : freeScale;

  // A ref so the wheel / gesture listeners (added once) always see the current scale.
  const scaleRef = useRef(scale);
  useLayoutEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  /** Zoom to `next`, keeping the point at (clientX, clientY) where it is; no point = the middle of the view. */
  const zoomTo = useCallback((next: number, clientX?: number, clientY?: number) => {
    const el = scroller.current;
    const b = box.current;
    if (!el || !b) return;
    const s0 = scaleRef.current;
    const s1 = clamp(next);
    if (s1 === s0) return;
    const r = el.getBoundingClientRect();
    const cx = clientX ?? r.left + r.width / 2;
    const cy = clientY ?? r.top + r.height / 2;
    const br = b.getBoundingClientRect();
    anchor.current = { px: (cx - br.left) / s0, py: (cy - br.top) / s0, clientX: cx, clientY: cy };
    setFit("free");
    setFreeScale(s1);
  }, []);

  // After the new size is on screen, scroll so the anchored point is back under the pointer.
  useLayoutEffect(() => {
    const a = anchor.current;
    const el = scroller.current;
    const b = box.current;
    if (!a || !el || !b) return;
    anchor.current = null;
    const br = b.getBoundingClientRect();
    el.scrollLeft += br.left + a.px * scale - a.clientX;
    el.scrollTop += br.top + a.py * scale - a.clientY;
  }, [scale]);

  // Ctrl/Cmd + wheel and trackpad pinch (Chrome, Edge, Firefox send pinch as a wheel with ctrlKey) zoom;
  // a plain wheel scrolls as usual. Safari sends pinch as gesture events.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const d = Math.max(-60, Math.min(60, e.deltaY));
      zoomTo(scaleRef.current * Math.exp(-d * 0.006), e.clientX, e.clientY);
    };
    let gestureStart = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureStart = scaleRef.current;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      zoomTo(gestureStart * g.scale, g.clientX, g.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
    };
  }, [zoomTo]);

  // Mouse: drag to move around a zoomed page. Touch: one finger scrolls natively, two fingers pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const pinch = useRef<{ dist: number; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const overflows = natural ? rw * scale > area.w - 2 * PAD + 1 || rh * scale > area.h - 2 * PAD + 1 : false;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scroller.current;
    if (!el) return;
    if (e.pointerType === "mouse") {
      if (e.button !== 0 || !overflows) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
      setDragging(true);
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale: scaleRef.current };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scroller.current;
    if (!el) return;
    if (drag.current) {
      el.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
      el.scrollTop = drag.current.top - (e.clientY - drag.current.y);
      return;
    }
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo((pinch.current.scale * dist) / pinch.current.dist, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    setDragging(false);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const percent = Math.round(scale * 100);
  const imageSrc = attempt ? `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}` : src;

  // The image can finish loading before React is ready (it is in the server-rendered HTML), so onLoad never
  // fires: pick up an image that is already complete.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth) setNatural({ w: el.naturalWidth, h: el.naturalHeight });
  }, [imageSrc]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <div
        role="toolbar"
        aria-label="Document view"
        className="flex h-11 shrink-0 items-center gap-1 border-b border-line bg-panel px-2"
      >
        <IconButton label="Zoom out" onClick={() => zoomTo(scale / STEP)} disabled={!natural || scale <= MIN}>
          <Minus className="h-4 w-4" />
        </IconButton>
        <output aria-live="polite" aria-label="Zoom level" className="w-12 text-center text-data tabular-nums text-ink-2">
          {natural ? `${percent}%` : "–"}
        </output>
        <IconButton label="Zoom in" onClick={() => zoomTo(scale * STEP)} disabled={!natural || scale >= MAX}>
          <Plus className="h-4 w-4" />
        </IconButton>
        <span aria-hidden className="mx-1 h-5 w-px bg-line" />
        <Button
          variant="ghost"
          onClick={() => setFit("page")}
          disabled={!natural}
          aria-pressed={fit === "page"}
          className={cn("h-8 px-2", fit === "page" && "bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent")}
        >
          Fit page
        </Button>
        <Button
          variant="ghost"
          onClick={() => setFit("width")}
          disabled={!natural}
          aria-pressed={fit === "width"}
          className={cn("h-8 px-2", fit === "width" && "bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent")}
        >
          Fit width
        </Button>
        <span aria-hidden className="mx-1 h-5 w-px bg-line" />
        <IconButton label="Rotate 90° clockwise" onClick={() => setRotate((r) => (r + 90) % 360)} disabled={!natural}>
          <RotateCw className="h-4 w-4" />
        </IconButton>
        <div className="ml-auto flex items-center gap-1">{toolbarEnd}</div>
      </div>

      <div
        ref={scroller}
        tabIndex={0}
        aria-label={`${alt}. Use Ctrl or Command with the scroll wheel, or pinch, to zoom.`}
        className={cn(
          "relative min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:-outline-offset-2",
          overflows && (dragging ? "cursor-grabbing" : "cursor-grab"),
        )}
        style={{ touchAction: "pan-x pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        {failed ? (
          <div className="absolute inset-0 grid place-items-center">
            <div className="space-y-3 text-center text-body text-ink-2">
              <p>The document image couldn&apos;t be loaded.</p>
              <Button
                onClick={() => {
                  setFailed(false);
                  setNatural(null);
                  setAttempt((n) => n + 1);
                }}
              >
                Try again
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-full w-max min-w-full items-center justify-center" style={{ padding: PAD }}>
            {!natural && <p className="text-body text-ink-2">Loading the document image…</p>}
            <div
              ref={box}
              className={cn("relative shrink-0 bg-panel outline outline-1 outline-line", !natural && "hidden")}
              style={natural ? { width: rw * scale, height: rh * scale } : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own API, no optimisation wanted */}
              <img
                ref={img}
                key={imageSrc}
                src={imageSrc}
                alt={alt}
                draggable={false}
                onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                onError={() => setFailed(true)}
                className="absolute top-1/2 left-1/2 max-w-none select-none"
                style={
                  natural
                    ? {
                        width: natural.w * scale,
                        height: natural.h * scale,
                        transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
                      }
                    : undefined
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));
