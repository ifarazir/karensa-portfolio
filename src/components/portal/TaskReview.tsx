"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, FlaskConical, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { approveTask, requestTaskChanges } from "@/lib/portal/actions/tasks";
import ActionForm from "./ActionForm";
import { ActionButton } from "./dialogs";
import SubmitButton from "./SubmitButton";

/**
 * Shown to the client while a task is ready for test: accept it ("Done"),
 * or open the form right here to say what needs fixing. The form's fields
 * (rich text editor, file picker) come from the server page as children.
 */
export default function TaskReview({
  locale,
  taskId,
  children,
}: {
  locale: string;
  taskId: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("portal.task");
  const [changes, setChanges] = useState(false);

  return (
    <Card className="border-violet-300/70 bg-violet-50/60 p-4 dark:border-violet-400/30 dark:bg-violet-400/5 md:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300">
            <FlaskConical className="size-5" aria-hidden />
          </span>
          <div className="grid gap-1">
            <p className="text-sm font-semibold">{t("reviewTitle")}</p>
            <p className="text-sm leading-6 text-muted-foreground">{t("reviewLead")}</p>
          </div>
        </div>
        {!changes && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <ActionButton
              action={approveTask}
              fields={{ locale, taskId }}
              trigger={{ label: t("approve"), icon: <CircleCheck aria-hidden /> }}
              confirm={{
                title: t("approveTitle"),
                description: t("approveBody"),
                confirmLabel: t("approve"),
                cancelLabel: t("cancel"),
              }}
              successText={t("approved")}
            />
            <Button variant="outline" onClick={() => setChanges(true)}>
              <Wrench aria-hidden />
              {t("needsChanges")}
            </Button>
          </div>
        )}
      </div>

      {changes && (
        <ActionForm
          action={requestTaskChanges}
          errorNs="portal.task.errors"
          successText={t("changesSent")}
          onSuccess={() => setChanges(false)}
          className="mt-4 grid gap-4 border-t pt-4"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="taskId" value={taskId} />
          {children}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setChanges(false)}>
              {t("cancel")}
            </Button>
            <SubmitButton>
              <Wrench aria-hidden />
              {t("sendChanges")}
            </SubmitButton>
          </div>
        </ActionForm>
      )}
    </Card>
  );
}
