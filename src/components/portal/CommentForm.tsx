import { getTranslations } from "next-intl/server";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
    <ActionForm
      action={addComment}
      errorNs="portal.request.errors"
      resetOnSuccess
      className="grid gap-3 rounded-lg border bg-muted/30 p-3"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="targetId" value={targetId} />
      <Label htmlFor={`comment-${targetId}`} className="sr-only">{t("timeline.comment")}</Label>
      <Textarea
        id={`comment-${targetId}`}
        name="body"
        rows={3}
        placeholder={t("timeline.commentPlaceholder")}
        className="resize-y bg-background leading-7"
        dir="auto"
      />
      <FileInput name="files" id={`comment-files-${targetId}`} locale={locale} label="" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {team ? (
          <div className="flex items-center gap-2">
            <Checkbox id={`internal-${targetId}`} name="internal" />
            <Label htmlFor={`internal-${targetId}`} className="font-normal text-muted-foreground">
              {t("timeline.internalToggle")}
            </Label>
          </div>
        ) : (
          <span />
        )}
        <SubmitButton>{t("timeline.comment")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
