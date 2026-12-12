"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isBlockedFile } from "@/lib/portal/files";

type Labels = { add: string; remove: string; hint: string };

function fmtSize(bytes: number, locale: string) {
  const nf = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", { maximumFractionDigits: 1 });
  if (bytes < 1024 * 1024) return `${nf.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
  return `${nf.format(bytes / 1024 / 1024)} MB`;
}

/**
 * File field with translated button text (a bare <input type="file"> shows the
 * browser's own language). The real input stays in the form, so server
 * actions receive the files as before; picking again adds to the list.
 * Files the server would refuse (blocked type, over `maxBytes`) are turned
 * away here with a message, before anything is uploaded.
 */
export default function FilePicker({
  id,
  name,
  required,
  locale,
  labels,
  ariaLabel,
  maxBytes,
}: {
  id: string;
  name: string;
  required?: boolean;
  locale: string;
  labels: Labels;
  ariaLabel?: string;
  maxBytes?: number;
}) {
  const t = useTranslations("portal.common");
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);

  // A form reset (e.g. after a comment is sent) empties the input; clear the list with it.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const clear = () => {
      setFiles([]);
      setRejected([]);
    };
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);

  const sync = (next: File[]) => {
    const dt = new DataTransfer();
    next.forEach((f) => dt.items.add(f));
    if (input.current) input.current.files = dt.files;
    setFiles(next);
  };

  return (
    <div className="grid gap-2">
      <input
        ref={input}
        id={id}
        name={name}
        type="file"
        multiple
        required={required && files.length === 0}
        aria-label={ariaLabel}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          // Keep earlier picks: a second pick replaces the input's list otherwise.
          const merged = [...files];
          const refused: string[] = [];
          for (const f of picked) {
            if (isBlockedFile(f.name)) {
              refused.push(t("fileBlocked", { name: f.name }));
            } else if (maxBytes && f.size > maxBytes) {
              const mb = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(Math.round(maxBytes / 1024 / 1024));
              refused.push(t("fileTooLarge", { name: f.name, mb }));
            } else if (!merged.some((m) => m.name === f.name && m.size === f.size && m.lastModified === f.lastModified)) {
              merged.push(f);
            }
          }
          setRejected(refused);
          sync(merged);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <Paperclip aria-hidden />
          {labels.add}
        </Button>
        <span className="text-xs text-muted-foreground">{labels.hint}</span>
      </div>
      {rejected.length > 0 && (
        <ul role="alert" className="grid gap-1 text-xs leading-5 text-destructive">
          {rejected.map((msg) => (
            <li key={msg} dir="auto">{msg}</li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${f.size}-${f.lastModified}`}
              className="inline-flex h-8 max-w-[18rem] items-center gap-2 rounded-md border bg-background pe-1 ps-2.5 text-xs shadow-sm"
            >
              <span className="truncate" dir="auto">{f.name}</span>
              <span className="shrink-0 text-muted-foreground">{fmtSize(f.size, locale)}</span>
              <button
                type="button"
                onClick={() => sync(files.filter((_, j) => j !== i))}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={`${labels.remove}: ${f.name}`}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
