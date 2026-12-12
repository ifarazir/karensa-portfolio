"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { FormState } from "@/lib/portal/form";
import { ACTION_BODY_LIMIT_MB } from "@/lib/portal/limits";

// Leave room for the other form fields in the request body.
const MAX_FILES_BYTES = (ACTION_BODY_LIMIT_MB - 1) * 1024 * 1024;
const NETWORK_ERROR = "network";

type StateAction = (prev: FormState, form: FormData) => Promise<FormState>;
type PlainAction = (form: FormData) => Promise<void>;

/**
 * A form bound to a server action. A "stateful" action returns FormState and
 * its error is shown under the form (translated from `errorNs`); a `plain`
 * action returns nothing and counts as a success when it doesn't throw.
 * Success shows a toast (`successTexts[state.ok]`, else `successText`).
 */
export default function ActionForm({
  action,
  plain = false,
  errorNs = "portal.request.errors",
  successText,
  successTexts,
  resetOnSuccess = false,
  onSuccess,
  className,
  errorClassName = "mt-4",
  children,
}: {
  action: StateAction | PlainAction;
  plain?: boolean;
  errorNs?: string;
  successText?: string;
  successTexts?: Record<string, string>;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  className?: string;
  /** Where the error sits, e.g. inside a card's padding when the form is `contents`. */
  errorClassName?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations(errorNs);
  const tFiles = useTranslations("portal.request.errors");
  const [state, formAction] = useActionState<FormState, FormData>(async (prev, form) => {
    try {
      if (plain) {
        await (action as PlainAction)(form);
        return { ok: "done" };
      }
      return await (action as StateAction)(prev, form);
    } catch (err) {
      // fetch rejects with a TypeError when the connection drops (slow upload cut by
      // the proxy, flaky network). Show it under the form instead of the error page.
      if (err instanceof TypeError) return { error: NETWORK_ERROR };
      throw err;
    }
  }, undefined);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    const text = successTexts?.[state.ok] ?? successText;
    if (text) toast.success(text);
    onSuccess?.();
    // Only react to a new result, not to changed callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const error =
    sizeError ??
    (state?.error === NETWORK_ERROR
      ? tFiles("network")
      : state?.error
        ? t.has(state.error) ? t(state.error) : t("generic")
        : null);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        // A body over the server action limit fails before the action runs, with no useful message.
        const total = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement>('input[type="file"]'))
          .flatMap((input) => Array.from(input.files ?? []))
          .reduce((sum, f) => sum + f.size, 0);
        if (total > MAX_FILES_BYTES) {
          e.preventDefault();
          setSizeError(tFiles("total_too_large", { mb: ACTION_BODY_LIMIT_MB - 1 }));
        } else {
          setSizeError(null);
        }
      }}
    >
      {children}
      {error && (
        <Alert variant="destructive" role="alert" className={errorClassName}>
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}
