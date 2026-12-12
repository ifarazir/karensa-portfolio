"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Bug, Check, CircleHelp, History, PenLine, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import RichTextEditor from "@/components/portal/RichTextEditor";
import { Field } from "@/components/portal/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DRAFT_PREFIX, DRAFT_STATUS_SLOT, readDraft, removeDraft, type RequestDraft, writeDraft } from "@/lib/portal/drafts";

const TYPE_ICON = { feature: Sparkles, bug: Bug, change: PenLine, question: CircleHelp } as const;

const SAVE_DELAY_MS = 800;
// Images inserted into the editor fire no input event; a cheap poll catches them.
const POLL_MS = 3000;

/**
 * The text fields of the new-request form. They are saved as a draft in
 * localStorage while the user types and brought back on the next visit, so a
 * long description survives a failed submit, a dropped connection or a closed
 * tab. The draft is removed only after the request was created (see ClearDraft).
 */
export default function RequestDraftFields({
  userId,
  projectId,
  types,
  priorities,
}: {
  userId: string;
  projectId: string;
  types: readonly string[];
  priorities: readonly string[];
}) {
  const t = useTranslations("portal");
  const locale = useLocale();
  const storageKey = `${DRAFT_PREFIX}request:${userId}:${projectId}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const lastSaved = useRef("");
  const draftIdRef = useRef("");
  const [draftId, setDraftId] = useState("");
  const [initial, setInitial] = useState<RequestDraft | null>(null);
  const [restored, setRestored] = useState<RequestDraft | null>(null);
  /** A draft found after the user had already started typing: offered, never forced on them. */
  const [offered, setOffered] = useState<RequestDraft | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  const snapshot = useCallback((form: HTMLFormElement | null | undefined) => {
    if (!form) return null;
    const data = new FormData(form);
    const get = (k: string) => {
      const v = data.get(k);
      return typeof v === "string" ? v : "";
    };
    return { type: get("type"), title: get("title"), description: get("description"), priority: get("priority") };
  }, []);

  // Takes the form itself: on unmount rootRef is already null, but the detached form still reads.
  const save = useCallback((form: HTMLFormElement) => {
    const snap = snapshot(form);
    if (!snap || !draftIdRef.current) return;
    const serialized = JSON.stringify(snap);
    if (serialized === lastSaved.current) return;
    lastSaved.current = serialized;
    if (!snap.title.trim() && !snap.description) {
      removeDraft(storageKey);
      setSavedAt(null);
      return;
    }
    const now = Date.now();
    if (writeDraft(storageKey, { id: draftIdRef.current, ...snap, savedAt: now })) setSavedAt(now);
  }, [snapshot, storageKey]);

  const applyDraft = useCallback((draft: RequestDraft) => {
    draftIdRef.current = draft.id;
    setDraftId(draft.id);
    lastSaved.current = JSON.stringify({
      type: draft.type,
      title: draft.title,
      description: draft.description,
      priority: draft.priority,
    });
    setInitial(draft);
    setRestored(draft);
    setOffered(null);
    setSavedAt(draft.savedAt);
    setVersion((v) => v + 1);
  }, []);

  // Restore on mount. Runs after hydration, so the fields remount with the draft's values.
  useEffect(() => {
    const draft = readDraft(storageKey);
    // On a slow phone the title can be typed into before hydration; remounting would wipe it.
    const now = snapshot(rootRef.current?.closest("form"));
    const typed = !!now && (now.title.trim() !== "" || now.description !== "");
    if (draft && !typed) {
      applyDraft(draft);
    } else {
      const id = crypto.randomUUID();
      draftIdRef.current = id;
      setDraftId(id);
      if (draft) setOffered(draft);
    }
    setSlot(document.getElementById(DRAFT_STATUS_SLOT));
  }, [storageKey, snapshot, applyDraft]);

  // Save while typing, on a slow poll, and when the tab is hidden or closed.
  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const saveForm = () => save(form);
    const onEdit = () => {
      clearTimeout(timer);
      timer = setTimeout(saveForm, SAVE_DELAY_MS);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") saveForm();
    };
    const poll = setInterval(saveForm, POLL_MS);
    form.addEventListener("input", onEdit);
    form.addEventListener("change", onEdit);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", saveForm);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      form.removeEventListener("input", onEdit);
      form.removeEventListener("change", onEdit);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", saveForm);
      // Leaving through a link (Cancel, sidebar) fires no pagehide.
      saveForm();
    };
  }, [save]);

  function discard() {
    const kept = readDraft(storageKey);
    removeDraft(storageKey);
    lastSaved.current = "";
    setInitial(null);
    setRestored(null);
    setSavedAt(null);
    setVersion((v) => v + 1);
    if (!kept) return;
    toast(t("request.draft.discarded"), {
      duration: 10_000,
      action: {
        label: t("request.draft.undo"),
        onClick: () => {
          writeDraft(storageKey, kept);
          lastSaved.current = "";
          setInitial(kept);
          setSavedAt(kept.savedAt);
          setVersion((v) => v + 1);
        },
      },
    });
  }

  const when = (ms: number) => {
    const d = new Date(ms);
    const sameDay = d.toDateString() === new Date().toDateString();
    return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
      ...(sameDay ? {} : { month: "short", day: "numeric" }),
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  };

  return (
    <div ref={rootRef} className="grid gap-6">
      <input type="hidden" name="draftId" value={draftId} />

      {offered && (
        <Alert role="status" className="bg-muted/40">
          <History className="size-4" aria-hidden />
          <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="leading-6">{t("request.draft.offer", { time: when(offered.savedAt) })}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ms-auto"
              onClick={() => {
                // The text typed meanwhile may already be saved in its place; put the draft back.
                writeDraft(storageKey, offered);
                applyDraft(offered);
              }}
            >
              <History className="size-4" aria-hidden />
              {t("request.draft.restore")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {restored && (
        <Alert role="status" className="bg-muted/40">
          <History className="size-4" aria-hidden />
          <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="grid gap-0.5 leading-6">
              <span>{t("request.draft.restored", { time: when(restored.savedAt) })}</span>
              <span className="text-muted-foreground">{t("request.draft.filesNotKept")}</span>
            </span>
            <Button type="button" variant="outline" size="sm" className="ms-auto" onClick={discard}>
              <Trash2 className="size-4" aria-hidden />
              {t("request.draft.discard")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div key={version} className="grid gap-6">
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-sm font-medium">{t("request.type")}</legend>
          <RadioGroup
            name="type"
            // Radix radios fire no input/change event on the form; raise one so the save is scheduled.
            onValueChange={() => rootRef.current?.dispatchEvent(new Event("change", { bubbles: true }))}
            defaultValue={initial && types.includes(initial.type) ? initial.type : types[0]}
            className="grid grid-cols-2 gap-3 md:grid-cols-4"
          >
            {types.map((type) => {
              const Icon = TYPE_ICON[type as keyof typeof TYPE_ICON] ?? Sparkles;
              return (
                <Label
                  key={type}
                  htmlFor={`type-${type}`}
                  className="flex cursor-pointer flex-col items-start gap-3 rounded-lg border p-3 font-normal transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon className="size-4 text-muted-foreground" aria-hidden />
                    <RadioGroupItem value={type} id={`type-${type}`} />
                  </div>
                  <span className="text-sm font-medium">{t(`requestType.${type}`)}</span>
                </Label>
              );
            })}
          </RadioGroup>
        </fieldset>

        <Field label={t("request.title")} htmlFor="title">
          <Input
            id="title"
            name="title"
            required
            maxLength={200}
            defaultValue={initial?.title ?? ""}
            placeholder={t("request.titlePlaceholder")}
            dir="auto"
          />
        </Field>

        <Field label={t("request.description")} htmlFor="description" optional={t("request.descriptionOptional")}>
          <RichTextEditor
            id="description"
            name="description"
            label={t("request.description")}
            defaultValue={initial?.description ?? ""}
            placeholder={t("request.descriptionPlaceholder")}
            minHeight={260}
            uploadUrl={`/api/portal/projects/${projectId}/images`}
          />
        </Field>

        <Field label={t("request.priority")} htmlFor="priority" className="sm:max-w-xs">
          <NativeSelect
            id="priority"
            name="priority"
            defaultValue={initial && priorities.includes(initial.priority) ? initial.priority : "normal"}
          >
            {priorities.map((p) => (
              <option key={p} value={p}>{t(`priority.${p}`)}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      {slot &&
        savedAt !== null &&
        createPortal(
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
            <Check className="size-3.5" aria-hidden />
            {t("request.draft.saved", { time: when(savedAt) })}
          </span>,
          slot,
        )}
    </div>
  );
}
