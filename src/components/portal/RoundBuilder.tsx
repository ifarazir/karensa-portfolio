"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { FormState } from "@/lib/portal/form";
import type { QuestionKind } from "@/lib/portal/db/schema";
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
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="questions" value={payload} />

      <div>
        <label htmlFor="round-message" className="p-label">
          {t("builder.message")} <span className="text-muted-foreground">({tc("optional")})</span>
        </label>
        <textarea
          id="round-message"
          name="message"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("builder.messagePlaceholder")}
          className="p-input leading-7"
        />
      </div>

      <ol className="space-y-3">
        {drafts.map((d, i) => (
          <li key={d.id} className="rounded-xl border border-border bg-background p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">
                {t("builder.question")} {new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(i + 1)}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-30"
                  aria-label={t("builder.moveUp")}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === drafts.length - 1}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-30"
                  aria-label={t("builder.moveDown")}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setDrafts((ds) => ds.filter((_, j) => j !== i))}
                  disabled={drafts.length === 1}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive disabled:opacity-30"
                  aria-label={tc("remove")}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
              <div>
                <label htmlFor={`q-label-${d.id}`} className="sr-only">{t("builder.question")}</label>
                <input
                  id={`q-label-${d.id}`}
                  value={d.label}
                  onChange={(e) => update(i, { label: e.target.value })}
                  placeholder={t("builder.question")}
                  className="p-input"
                  required
                />
              </div>
              <div>
                <label htmlFor={`q-kind-${d.id}`} className="sr-only">{t("builder.kind")}</label>
                <select
                  id={`q-kind-${d.id}`}
                  value={d.kind}
                  onChange={(e) => update(i, { kind: e.target.value as QuestionKind })}
                  className="p-input"
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>{t(`builder.kinds.${k}`)}</option>
                  ))}
                </select>
              </div>
            </div>

            {(d.kind === "single" || d.kind === "multi") && (
              <div className="mt-3">
                <label htmlFor={`q-opts-${d.id}`} className="p-label text-xs">{t("builder.options")}</label>
                <textarea
                  id={`q-opts-${d.id}`}
                  value={d.options}
                  onChange={(e) => update(i, { options: e.target.value })}
                  rows={3}
                  className="p-input"
                />
              </div>
            )}

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label htmlFor={`q-help-${d.id}`} className="sr-only">{t("builder.help")}</label>
              <input
                id={`q-help-${d.id}`}
                value={d.help}
                onChange={(e) => update(i, { help: e.target.value })}
                placeholder={`${t("builder.help")} (${tc("optional")})`}
                className="p-input flex-1 text-xs"
              />
              <label className="flex shrink-0 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={d.required}
                  onChange={(e) => update(i, { required: e.target.checked })}
                  className="size-4 accent-foreground"
                />
                {t("builder.required")}
              </label>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setDrafts((ds) => [...ds, newDraft()])} className="p-btn-outline">
          <Plus className="size-4" aria-hidden />
          {t("builder.addQuestion")}
        </button>
        <SubmitButton>{t("sendQuestions")}</SubmitButton>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {t.has(`errors.${state.error}`) ? t(`errors.${state.error}`) : t("errors.generic")}
        </p>
      )}
    </form>
  );
}
