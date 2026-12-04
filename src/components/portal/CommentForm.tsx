import { getTranslations } from "next-intl/server";
import type { Locale } from "@/lib/portal/access";
import { addComment } from "@/lib/portal/actions/comments";
import ActionForm from "./ActionForm";
import FileInput from "./FileInput";
import SubmitButton from "./SubmitButton";

export default async function CommentForm({
  kind,
  targetId,
  locale,
  team,
}: {
  kind: "request" | "task";
  targetId: string;
  locale: Locale;
  team: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <ActionForm action={addComment} errorNs="portal.request.errors" resetOnSuccess className="p-card space-y-3 p-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="targetId" value={targetId} />
      <label htmlFor={`comment-${targetId}`} className="sr-only">{t("timeline.comment")}</label>
      <textarea
        id={`comment-${targetId}`}
        name="body"
        rows={3}
        placeholder={t("timeline.commentPlaceholder")}
        className="p-input leading-7"
      />
      <FileInput name="files" id={`comment-files-${targetId}`} locale={locale} label="" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {team ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" name="internal" className="size-4 accent-amber-600" />
            {t("timeline.internalToggle")}
          </label>
        ) : (
          <span />
        )}
        <SubmitButton>{t("timeline.comment")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
