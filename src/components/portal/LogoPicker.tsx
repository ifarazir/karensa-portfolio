"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/** Logo field with a live preview; on edit it can also drop the current logo. */
export default function LogoPicker({
  current,
  labels,
}: {
  current: string | null;
  labels: { choose: string; hint: string; remove: string };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview ?? (remove ? null : current);

  return (
    <div className="flex items-start gap-4">
      <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="size-full bg-white object-contain p-1.5" />
        ) : (
          <ImagePlus className="size-5 text-muted-foreground" aria-hidden />
        )}
      </span>
      <div className="grid gap-2">
        <input
          ref={input}
          id="brand-logo"
          name="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          className="sr-only"
          tabIndex={-1}
          aria-label={labels.choose}
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <ImagePlus aria-hidden />
            {labels.choose}
          </Button>
          <span className="text-xs text-muted-foreground">{labels.hint}</span>
        </div>
        {current && !preview && (
          <div className="flex items-center gap-2">
            <Checkbox id="brand-remove-logo" name="removeLogo" checked={remove} onCheckedChange={(v) => setRemove(v === true)} />
            <Label htmlFor="brand-remove-logo" className="text-xs font-normal">
              {labels.remove}
            </Label>
          </div>
        )}
      </div>
    </div>
  );
}
