"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { FormState } from "@/lib/portal/form";
import { ACTION_BODY_LIMIT_MB } from "@/lib/portal/limits";

// Leave room for the other form fields in the request body.
const MAX_FILES_BYTES = (ACTION_BODY_LIMIT_MB - 1) * 1024 * 1024;

/**
 * A form bound to a server action that returns FormState. Shows the error
 * (translated from `errorNs`) and a success message, picked from
 * `successTexts[state.ok]` or falling back to `successText`.
 */
export default function ActionForm({
  action,
  errorNs,
  successText,
  successTexts,
  resetOnSuccess = false,
  className,
  children,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  errorNs: string;
  successText?: string;
  successTexts?: Record<string, string>;
  resetOnSuccess?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations(errorNs);
  const tFiles = useTranslations("portal.request.errors");
  const [state, formAction] = useActionState(action, undefined);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  const success = state?.ok ? (successTexts?.[state.ok] ?? successText) : undefined;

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
      {sizeError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">{sizeError}</p>
      ) : (
        state?.error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {t.has(state.error) ? t(state.error) : t("generic")}
          </p>
        )
      )}
      {success && (
        <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">
          {success}
        </p>
      )}
    </form>
  );
}
