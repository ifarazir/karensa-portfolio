"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Download, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { fmtNum } from "@/lib/portal/format";
import { cn } from "@/lib/utils";

type Item = { src: string; alt: string; href: string };
type View = { scale: number; x: number; y: number };

const MIN = 1;
const MAX = 8;
const START: View = { scale: 1, x: 0, y: 0 };

/**
 * Opens a click on a page image in a zoomable lightbox. Images opt in two ways:
 * `<a data-lightbox href=…><img …></a>` (attachments) and any image in a read-only
 * `.rich-text` block. Images in the same `[data-lightbox-group]` (or the same
 * rich text block) page through together.
 */
export default function Lightbox() {
  const t = useTranslations("portal.lightbox");
  const locale = useLocale() === "en" ? "en" : "fa";
  const [items, setItems] = useState<Item[]>([]);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>(START);
  const open = items.length > 0;

  useEffect(() => {
    function onClick(e: MouseEvent) {
      // Modified clicks keep the browser's own behaviour (new tab, download).
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const img = target?.closest("img");
      const link = target?.closest<HTMLAnchorElement>("a[data-lightbox]");
      const inText = img && img.closest(".rich-text") && !img.closest(".ProseMirror");
      if (!link && !inText) return;
      // An image that is itself inside an ordinary link stays a link.
      if (!link && img?.closest("a")) return;

      const group =
        (link ?? img)!.closest("[data-lightbox-group]") ?? (inText ? img!.closest(".rich-text") : null) ?? document.body;
      const nodes = link
        ? Array.from(group.querySelectorAll<HTMLAnchorElement>("a[data-lightbox]"))
        : Array.from(group.querySelectorAll<HTMLImageElement>("img")).filter((n) => !n.closest("a"));
      const list = nodes.map(toItem);
      const at = nodes.indexOf((link ?? img) as never);
      if (at < 0) return;
      e.preventDefault();
      setItems(list);
      setIndex(at);
      setView(START);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const go = useCallback(
    (step: number) => {
      if (items.length < 2) return;
      setIndex((i) => (i + step + items.length) % items.length);
      setView(START);
    },
    [items.length],
  );

  const item = items[index];
  const rtl = locale === "fa";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && setItems([])}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/95 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col text-white outline-none"
          onKeyDown={(e) => {
            // Arrows follow the screen: the right arrow moves to the image on the right.
            if (e.key === "ArrowRight") go(rtl ? -1 : 1);
            else if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
            else if (e.key === "+" || e.key === "=") setView((v) => zoomAt(v, v.scale * 1.5, 0, 0));
            else if (e.key === "-") setView((v) => zoomAt(v, v.scale / 1.5, 0, 0));
            else if (e.key === "0") setView(START);
          }}
          aria-describedby={undefined}
          // Focus the box itself, so no toolbar button shows a focus ring on open.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          tabIndex={-1}
        >
          <DialogPrimitive.Title className="sr-only">{item?.alt || t("title")}</DialogPrimitive.Title>

          <div className="flex items-center gap-1 p-2 sm:p-3" dir={rtl ? "rtl" : "ltr"}>
            <span className="min-w-0 flex-1 truncate px-2 text-sm text-white/80" dir="auto">
              {item?.alt}
            </span>
            {items.length > 1 && (
              <span className="px-2 text-sm tabular-nums text-white/60">
                {fmtNum(index + 1, locale)} / {fmtNum(items.length, locale)}
              </span>
            )}
            <ToolButton label={t("zoomOut")} onClick={() => setView((v) => zoomAt(v, v.scale / 1.5, 0, 0))} disabled={view.scale <= MIN}>
              <ZoomOut />
            </ToolButton>
            <ToolButton label={t("zoomIn")} onClick={() => setView((v) => zoomAt(v, v.scale * 1.5, 0, 0))} disabled={view.scale >= MAX}>
              <ZoomIn />
            </ToolButton>
            <ToolButton label={t("reset")} onClick={() => setView(START)} disabled={view.scale === 1}>
              <RotateCcw />
            </ToolButton>
            {item && (
              <a
                href={item.href}
                target="_blank"
                rel="noopener"
                aria-label={t("original")}
                title={t("original")}
                className="inline-flex size-9 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white [&_svg]:size-[18px]"
              >
                <Download aria-hidden />
              </a>
            )}
            <DialogPrimitive.Close asChild>
              <ToolButton label={t("close")}>
                <X />
              </ToolButton>
            </DialogPrimitive.Close>
          </div>

          {item && (
            <Stage key={`${index}-${item.src}`} item={item} view={view} setView={setView} onSwipe={(dir) => go(rtl ? -dir : dir)} onClose={() => setItems([])} />
          )}

          {items.length > 1 && (
            <>
              <NavButton side="left" label={rtl ? t("next") : t("prev")} onClick={() => go(rtl ? 1 : -1)}>
                <ChevronLeft />
              </NavButton>
              <NavButton side="right" label={rtl ? t("prev") : t("next")} onClick={() => go(rtl ? -1 : 1)}>
                <ChevronRight />
              </NavButton>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function toItem(node: HTMLAnchorElement | HTMLImageElement): Item {
  if (node instanceof HTMLAnchorElement) {
    const img = node.querySelector("img");
    return { src: node.href, alt: node.dataset.lightbox || img?.alt || "", href: node.href };
  }
  return { src: node.currentSrc || node.src, alt: node.alt, href: node.currentSrc || node.src };
}

/** New view with `scale`, keeping the point (px, py) — relative to the stage centre — still. */
function zoomAt(v: View, scale: number, px: number, py: number): View {
  const s = Math.min(MAX, Math.max(MIN, scale));
  if (s === MIN) return START;
  const r = s / v.scale;
  return { scale: s, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
}

/** The image area: wheel and pinch zoom, drag to pan, double click to zoom, swipe to page. */
function Stage({
  item,
  view,
  setView,
  onSwipe,
  onClose,
}: {
  item: Item;
  view: View;
  setView: React.Dispatch<React.SetStateAction<View>>;
  onSwipe: (dir: 1 | -1) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; startX: number; startY: number; moved: boolean; view: View } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dragging, setDragging] = useState(false);

  /** Point relative to the stage centre. */
  const local = useCallback((x: number, y: number) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  }, []);

  // React's wheel listener is passive; this one must stop the page from scrolling.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const p = local(e.clientX, e.clientY);
      // Trackpad pinch arrives as ctrl+wheel with small deltas.
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
      setView((v) => zoomAt(v, v.scale * factor, p.x, p.y));
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [local, setView]);

  function onPointerDown(e: React.PointerEvent) {
    ref.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current = {
      dist: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      view,
    };
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    const g = gesture.current;
    if (!prev || !g) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (Math.abs(e.clientX - g.startX) + Math.abs(e.clientY - g.startY) > 6) g.moved = true;

    if (pts.length === 2 && g.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = local((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
      setView(zoomAt(g.view, g.view.scale * (dist / g.dist), mid.x, mid.y));
    } else if (pts.length === 1 && view.scale > 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const g = gesture.current;
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) {
      // One finger of a pinch lifted: carry on panning from here.
      const [p] = pointers.current.values();
      gesture.current = { dist: 0, startX: p.x, startY: p.y, moved: true, view };
      return;
    }
    setDragging(false);
    gesture.current = null;
    if (!g || !wasSingle || view.scale > 1) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1);
    else if (!g.moved && !over(imgRef.current, e.clientX, e.clientY)) onClose();
  }

  function onDoubleClick(e: React.MouseEvent) {
    const p = local(e.clientX, e.clientY);
    setView((v) => (v.scale > 1 ? START : zoomAt(v, 2.5, p.x, p.y)));
  }

  return (
    <div
      ref={ref}
      className={cn(
        "relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden px-2 pb-4 sm:px-16",
        view.scale > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
    >
      {!loaded && <div className="absolute size-8 animate-spin rounded-full border-2 border-white/20 border-t-white/80" aria-hidden />}
      {/* Served from an authenticated route, so it skips next/image optimisation. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={item.src}
        alt={item.alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
        className={cn(
          "pointer-events-none max-h-full max-w-full object-contain will-change-transform",
          !dragging && "transition-transform duration-150 ease-out",
          !loaded && "opacity-0",
        )}
        style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }}
      />
    </div>
  );
}

/** True when (x, y) falls on the image as drawn, so a tap beside it can close the box. */
function over(img: HTMLImageElement | null, x: number, y: number) {
  if (!img) return false;
  const r = img.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

function ToolButton({
  label,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[18px]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function NavButton({
  side,
  label,
  onClick,
  children,
}: {
  side: "left" | "right";
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:inline-flex [&_svg]:size-5",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      {children}
    </button>
  );
}
