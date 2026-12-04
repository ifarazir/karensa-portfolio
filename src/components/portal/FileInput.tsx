import { getTranslations } from "next-intl/server";
import { maxUploadBytes } from "@/lib/portal/storage";
import type { Locale } from "@/lib/portal/access";
import { fmtNum } from "@/lib/portal/format";

export default async function FileInput({
  name,
  id,
  locale,
  label,
  required = false,
}: {
  name: string;
  id: string;
  locale: Locale;
  label?: string;
  required?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal.common" });
  const mb = Math.round(maxUploadBytes() / 1024 / 1024);
  return (
    <div>
      {label !== "" && (
        <label htmlFor={id} className="p-label">
          {label ?? t("attachments")}{" "}
          {!required && <span className="text-muted-foreground">({t("optional")})</span>}
        </label>
      )}
      <input
        id={id}
        name={name}
        type="file"
        multiple
        required={required}
        className="block w-full text-sm text-muted-foreground file:me-3 file:rounded-lg file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-accent"
      />
      <p className="mt-1.5 text-xs text-muted-foreground">{t("filesHint", { mb: fmtNum(mb, locale) })}</p>
    </div>
  );
}
