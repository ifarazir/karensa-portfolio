"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { FormState } from "@/lib/portal/form";
import type { QuestionKind } from "@/lib/portal/db/schema";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import SubmitButton from "./SubmitButton";

const KINDS: QuestionKind[] = ["short", "long", "single", "multi", "yesno", "file"];

type Draft = { id: string; kind: QuestionKind; label: string; help: string; options: string; required: boolean };

function newDraft(id?: string): Draft {
  return {
    id: id ?? Math.random().toString(36).slice(2, 10),
    kind: "short",
    label: "",
    help: "",
    options: "",
    required: true,
  };
}

export default function RoundBuilder({
  action,
  requestId,
  locale,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  requestId: string;
  locale: string;
}) {
  const t = useTranslations("portal.request");
  const tc = useTranslations("portal.common");
  const [state, formAction] = useActionState(action, undefined);
  const [drafts, setDrafts] = useState<Draft[]>([newDraft("q1")]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (state?.ok) {
      setDrafts([newDraft()]);
      setMessage("");
    }
  }, [state]);

  const update = (i: number, patch: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const move = (i: number, dir: -1 | 1) =>
    setDrafts((ds) => {
      const next = [...ds];
      const j = i + dir;
      if (j < 0 || j >= next.length) return ds;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const payload = JSON.stringify(
    drafts.map((d) => ({
      id: d.id,
      kind: d.kind,
      label: d.label.trim(),
      help: d.help.trim() || undefined,
      required: d.required,
      options:
        d.kind === "single" || d.kind === "multi"
          ? d.options
              .split("\n")
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
    })),
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="questions" value={payload} />

      <div className="grid gap-2">
        <Label htmlFor="round-message">
          {t("builder.message")} <span className="font-normal text-muted-foreground">({tc("optional")})</span>
        </Label>
        <Textarea
          id="round-message"
          name="message"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("builder.messagePlaceholder")}
          className="leading-7"
        />
      </div>

      <ol className="space-y-3">
        {drafts.map((d, i) => (
          <li key={d.id} className="rounded-lg border bg-muted/30 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">
                {t("builder.question")} {new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(i + 1)}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-30"
                  aria-label={t("builder.moveUp")}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === drafts.length - 1}
                  className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-30"
                  aria-label={t("builder.moveDown")}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setDrafts((ds) => ds.filter((_, j) => j !== i))}
                  disabled={drafts.length === 1}
                  className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
                  aria-label={tc("remove")}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
              <div>
                <label htmlFor={`q-label-${d.id}`} className="sr-only">{t("builder.question")}</label>
                <Input
                  id={`q-label-${d.id}`}
                  value={d.label}
                  onChange={(e) => update(i, { label: e.target.value })}
                  placeholder={t("builder.question")}
                  className="bg-background"
                  dir="auto"
                  required
                />
              </div>
              <div>
                <label htmlFor={`q-kind-${d.id}`} className="sr-only">{t("builder.kind")}</label>
                <NativeSelect
                  id={`q-kind-${d.id}`}
                  value={d.kind}
                  onChange={(e) => update(i, { kind: e.target.value as QuestionKind })}
                  className="bg-background"
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>{t(`builder.kinds.${k}`)}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {(d.kind === "single" || d.kind === "multi") && (
              <div className="mt-3 grid gap-2">
                <Label htmlFor={`q-opts-${d.id}`} className="text-xs">{t("builder.options")}</Label>
                <Textarea
                  id={`q-opts-${d.id}`}
                  value={d.options}
                  onChange={(e) => update(i, { options: e.target.value })}
                  rows={3}
                  className="bg-background"
                  dir="auto"
                />
              </div>
            )}

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label htmlFor={`q-help-${d.id}`} className="sr-only">{t("builder.help")}</label>
              <Input
                id={`q-help-${d.id}`}
                value={d.help}
                onChange={(e) => update(i, { help: e.target.value })}
                placeholder={`${t("builder.help")} (${tc("optional")})`}
                className="flex-1 bg-background text-xs"
              />
              <div className="flex shrink-0 items-center gap-2">
                <Checkbox
                  id={`q-req-${d.id}`}
                  checked={d.required}
                  onCheckedChange={(v) => update(i, { required: v === true })}
                />
                <Label htmlFor={`q-req-${d.id}`} className="font-normal">{t("builder.required")}</Label>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={() => setDrafts((ds) => [...ds, newDraft()])}>
          <Plus aria-hidden />
          {t("builder.addQuestion")}
        </Button>
        <SubmitButton>{t("sendQuestions")}</SubmitButton>
      </div>

      {state?.error && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>
            {t.has(`errors.${state.error}`) ? t(`errors.${state.error}`) : t("errors.generic")}
          </AlertDescription>
        </Alert>
      )}
    </form>
  );
}
