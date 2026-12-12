"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Circle, Loader2, MoveUpRight, Pencil, Square, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Tool = "arrow" | "rect" | "ellipse" | "pen";
type Point = { x: number; y: number };
type Shape = { tool: Tool; color: string; points: Point[] };

const TOOLS: { id: Tool; icon: LucideIcon }[] = [
  { id: "arrow", icon: MoveUpRight },
  { id: "rect", icon: Square },
  { id: "ellipse", icon: Circle },
  { id: "pen", icon: Pencil },
];

const COLORS = [
  { id: "red", value: "#ef4444" },
  { id: "yellow", value: "#facc15" },
  { id: "green", value: "#22c55e" },
  { id: "blue", value: "#3b82f6" },
] as const;

/** Stays under the upload route's 10 MB limit; larger exports fall back to JPEG. */
const PNG_MAX_BYTES = 9 * 1024 * 1024;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Only same-origin images (our own uploads) can be exported from a canvas.
    if (new URL(src, location.href).origin !== location.origin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("load"));
    img.src = src;
  });
}

function drawShape(ctx: CanvasRenderingContext2D, s: Shape, width: number) {
  const a = s.points[0];
  const b = s.points[s.points.length - 1];
  ctx.save();
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // A soft shadow keeps the marks readable on light and dark screenshots alike.
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = width;
  ctx.beginPath();
  if (s.tool === "pen") {
    ctx.moveTo(a.x, a.y);
    for (const p of s.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  } else if (s.tool === "rect") {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    // roundRect is missing before Safari 16.
    if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, Math.min(width * 2, w / 2, h / 2));
    else ctx.rect(x, y, w, h);
    ctx.stroke();
  } else if (s.tool === "ellipse") {
    ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const head = width * 4.5;
    const spread = Math.PI / 7;
    // Stop the shaft inside the head so the tip stays sharp.
    const shaft = Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) - head * 0.8);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + Math.cos(angle) * shaft, a.y + Math.sin(angle) * shaft);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(angle - spread), b.y - head * Math.sin(angle - spread));
    ctx.lineTo(b.x - head * Math.cos(angle + spread), b.y - head * Math.sin(angle + spread));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A shape too small to mean anything (a stray click). */
function isTiny(s: Shape, width: number) {
  const a = s.points[0];
  const b = s.points[s.points.length - 1];
  if (s.tool === "pen") return s.points.length < 2;
  return Math.hypot(b.x - a.x, b.y - a.y) < width * 2;
}

/**
 * Dialog for drawing arrows, boxes, circles and free lines over an image, so
 * a client can point at the part of a screenshot they mean. `onSave` gets the
 * flattened image; the dialog stays open (and busy) until it resolves.
 */
export default function ImageAnnotator({
  src,
  open,
  onOpenChange,
  onSave,
}: {
  src: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (blob: Blob, type: string) => Promise<void>;
}) {
  const t = useTranslations("portal.editor.annotate");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [tool, setTool] = useState<Tool>("arrow");
  const [color, setColor] = useState<string>(COLORS[0].value);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [saving, setSaving] = useState(false);

  const lineWidth = img ? Math.max(4, Math.round(Math.max(img.naturalWidth, img.naturalHeight) / 160)) : 4;

  useEffect(() => {
    if (!open || !src) return;
    let live = true;
    setImg(null);
    setFailed(false);
    setShapes([]);
    setDraft(null);
    loadImage(src).then(
      (loaded) => live && setImg(loaded),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [open, src]);

  const render = useCallback(
    (list: Shape[]) => {
      const canvas = canvasRef.current;
      if (!canvas || !img) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      for (const s of list) drawShape(ctx, s, lineWidth);
    },
    [img, lineWidth],
  );

  useEffect(() => {
    render(draft ? [...shapes, draft] : shapes);
  }, [render, shapes, draft]);

  const undo = useCallback(() => setShapes((list) => list.slice(0, -1)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, undo]);

  function pointAt(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = e.currentTarget;
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.width,
      y: ((e.clientY - box.top) / box.height) * canvas.height,
    };
  }

  function finish() {
    if (draft && !isTiny(draft, lineWidth)) setShapes((list) => [...list, draft]);
    setDraft(null);
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas || !shapes.length) return;
    setSaving(true);
    try {
      render(shapes);
      const blobOf = (from: HTMLCanvasElement, type: string, quality?: number) =>
        new Promise<Blob | null>((resolve) => from.toBlob(resolve, type, quality));
      let type = "image/png";
      let blob = await blobOf(canvas, type);
      if (blob && blob.size > PNG_MAX_BYTES) {
        // JPEG has no transparency: put see-through parts on white instead of black.
        const flat = document.createElement("canvas");
        flat.width = canvas.width;
        flat.height = canvas.height;
        const ctx = flat.getContext("2d");
        if (!ctx) throw new Error("export");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, flat.width, flat.height);
        ctx.drawImage(canvas, 0, 0);
        type = "image/jpeg";
        blob = await blobOf(flat, type, 0.9);
      }
      if (!blob) throw new Error("export");
      await onSave(blob, type);
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="flex max-h-[95vh] max-w-5xl flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={t("tools")}>
          <div className="flex items-center gap-0.5 rounded-md border p-0.5">
            {TOOLS.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                title={t(`tool.${id}`)}
                aria-label={t(`tool.${id}`)}
                aria-pressed={tool === id}
                onClick={() => setTool(id)}
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                  tool === id && "bg-accent text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 rounded-md border px-2 py-1.5">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={t(`color.${c.id}`)}
                aria-label={t(`color.${c.id}`)}
                aria-pressed={color === c.value}
                onClick={() => setColor(c.value)}
                className={cn(
                  "size-5 rounded-full border border-black/10 ring-offset-2 ring-offset-background transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  color === c.value && "ring-2 ring-foreground",
                )}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
          <div className="ms-auto flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" onClick={undo} disabled={!shapes.length || saving} title={`${t("undo")} (Ctrl+Z)`}>
              <Undo2 className="size-4" aria-hidden />
              {t("undo")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShapes([])} disabled={!shapes.length || saving}>
              <Trash2 className="size-4" aria-hidden />
              {t("clear")}
            </Button>
          </div>
        </div>

        <div className="flex min-h-48 flex-1 items-center justify-center overflow-auto rounded-md border bg-muted/40 p-2">
          {failed ? (
            <p className="p-6 text-center text-sm text-destructive" role="alert">{t("failed")}</p>
          ) : img ? (
            <canvas
              ref={canvasRef}
              width={img.naturalWidth}
              height={img.naturalHeight}
              aria-label={t("canvas")}
              className="block max-h-[62vh] max-w-full cursor-crosshair touch-none select-none rounded"
              style={{ aspectRatio: `${img.naturalWidth} / ${img.naturalHeight}` }}
              onPointerDown={(e) => {
                if (saving || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraft({ tool, color, points: [pointAt(e)] });
              }}
              onPointerMove={(e) => {
                if (!draft) return;
                const p = pointAt(e);
                setDraft({ ...draft, points: draft.tool === "pen" ? [...draft.points, p] : [draft.points[0], p] });
              }}
              onPointerUp={finish}
              onPointerCancel={() => setDraft(null)}
            />
          ) : (
            <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={save} disabled={!shapes.length || saving || failed}>
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {saving ? t("saving") : t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
