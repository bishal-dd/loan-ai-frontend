"use client";

import { Maximize, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/src/lib/cn";

type View = { scale: number; x: number; y: number; rotate: number };
const FIT: View = { scale: 1, x: 0, y: 0, rotate: 0 };
const MIN = 0.5;
const MAX = 8;

/** The original document image: scroll to zoom (towards the cursor), drag to pan, rotate, fit. */
export function ImageViewer({ src, alt, scanning = false }: { src: string; alt: string; scanning?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(FIT);
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Wheel zoom needs a non-passive listener so the page itself doesn't scroll.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      // Cursor position relative to the centre of the box (the transform origin).
      const cx = e.clientX - r.left - r.width / 2;
      const cy = e.clientY - r.top - r.height / 2;
      setView((v) => {
        const scale = clamp(v.scale * Math.exp(-e.deltaY * 0.0015), MIN, MAX);
        const k = scale / v.scale;
        // Keep the point under the cursor in place.
        return { ...v, scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = (f: number) =>
    setView((v) => {
      const scale = clamp(v.scale * f, MIN, MAX);
      const k = scale / v.scale;
      return { ...v, scale, x: v.x * k, y: v.y * k };
    });

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg bg-viewer">
      <div className="flex items-center gap-1 border-b border-white/10 px-2 py-1.5 text-sm text-white/85">
        <ToolButton onClick={() => zoomBy(1 / 1.25)} label="Zoom out">
          <ZoomOut className="h-4 w-4" />
        </ToolButton>
        <span className="w-12 text-center tabular-nums">{Math.round(view.scale * 100)}%</span>
        <ToolButton onClick={() => zoomBy(1.25)} label="Zoom in">
          <ZoomIn className="h-4 w-4" />
        </ToolButton>
        <ToolButton onClick={() => setView((v) => ({ ...v, rotate: (v.rotate + 90) % 360 }))} label="Rotate">
          <RotateCw className="h-4 w-4" />
        </ToolButton>
        <ToolButton onClick={() => setView(FIT)} label="Fit to screen">
          <Maximize className="h-4 w-4" />
        </ToolButton>
        <span className="ml-auto text-xs text-white/50">Scroll to zoom, drag to move</span>
      </div>
      <div
        ref={box}
        className={cn("relative flex-1 touch-none select-none overflow-hidden", dragging ? "cursor-grabbing" : "cursor-grab", scanning && "scanning")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX - view.x, y: e.clientY - view.y };
          setDragging(true);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setView((v) => ({ ...v, x: e.clientX - d.x, y: e.clientY - d.y }));
        }}
        onPointerUp={() => {
          drag.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onDoubleClick={() => setView(FIT)}
      >
        {failed ? (
          <p className="absolute inset-0 grid place-items-center text-sm text-white/60">The image could not be loaded.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own API, no optimisation wanted
          <img
            src={src}
            alt={alt}
            draggable={false}
            onError={() => setFailed(true)}
            className="absolute inset-0 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] shadow-2xl"
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale}) rotate(${view.rotate}deg)`,
            }}
          />
        )}
      </div>
    </div>
  );
}

function ToolButton({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="grid h-7 w-7 place-items-center rounded hover:bg-white/10">
      {children}
    </button>
  );
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
