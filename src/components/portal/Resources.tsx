import { getTranslations } from "next-intl/server";
import {
  BookOpen,
  FileText,
  Figma,
  FolderGit2,
  GitBranch,
  Github,
  Gitlab,
  Globe,
  KeyRound,
  Link2,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { ActionButton, FormDialog } from "@/components/portal/dialogs";
import FileInput from "@/components/portal/FileInput";
import OnePasswordOpen from "@/components/portal/OnePasswordOpen";
import OnePasswordPicker from "@/components/portal/OnePasswordPicker";
import { Badge, Field } from "@/components/portal/ui";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentUser, type Locale } from "@/lib/portal/access";
import { deleteResource, saveResource } from "@/lib/portal/actions/resources";
import { db, schema } from "@/lib/portal/db";
import { RESOURCE_KINDS, type Resource, type ResourceKind } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum, fmtSize } from "@/lib/portal/format";
import { onePasswordConfigured } from "@/lib/portal/onepassword";
import { displayUrl, providerName, providerOf, type Provider } from "@/lib/portal/resources";
import { eq } from "drizzle-orm";

export type ResourceOwner = { projectId: string } | { brandId: string };

const KIND_ICON: Record<ResourceKind, LucideIcon> = {
  repo: FolderGit2,
  site: Globe,
  design: Figma,
  docs: BookOpen,
  access: KeyRound,
  file: FileText,
  other: Link2,
};

const PROVIDER_ICON: Record<Provider, LucideIcon> = {
  github: Github,
  gitlab: Gitlab,
  hamgit: GitBranch,
  bitbucket: GitBranch,
  figma: Figma,
};

function fileHref(r: Pick<Resource, "id">) {
  return `/api/portal/resources/${r.id}/file`;
}

/** "Add resource" button and dialog, plus "From 1Password" for admins when a service account is set up. */
export async function AddResource({ owner, locale }: { owner: ResourceOwner; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const link = (
    <FormDialog
      trigger={{ label: t("resource.add"), icon: <Plus aria-hidden /> }}
      title={t("resource.addTitle")}
      description={t("resource.addLead")}
      action={saveResource}
      errorNs="portal.resource.errors"
      successTexts={{ added: t("resource.added") }}
      submitLabel={t("common.add")}
      cancelLabel={t("common.cancel")}
      wide
    >
      <ResourceFields locale={locale} owner={owner} idPrefix="rn" />
    </FormDialog>
  );
  if (!onePasswordConfigured() || (await getCurrentUser())?.role !== "admin") return link;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FormDialog
        trigger={{ label: t("resource.op.add"), icon: <KeyRound aria-hidden />, variant: "outline" }}
        title={t("resource.op.addTitle")}
        description={t("resource.op.addLead")}
        action={saveResource}
        errorNs="portal.resource.errors"
        successTexts={{ added: t("resource.added") }}
        submitLabel={t("common.add")}
        cancelLabel={t("common.cancel")}
        wide
      >
        <input type="hidden" name="source" value="1password" />
        <OnePasswordPicker />
        <ResourceFields locale={locale} owner={owner} idPrefix="rop" onePassword />
      </FormDialog>
      {link}
    </div>
  );
}

async function ResourceFields({
  locale,
  owner,
  resource,
  idPrefix,
  onePassword = Boolean(resource?.opItemId),
}: {
  locale: Locale;
  owner?: ResourceOwner;
  resource?: Resource;
  idPrefix: string;
  /** A 1Password item: no link, kind or file, and team-only unless unticked. */
  onePassword?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal.resource" });
  const optional = (await getTranslations({ locale, namespace: "portal.common" }))("optional");
  const suggestions = t.raw("suggestions") as string[];
  const id = (x: string) => `${idPrefix}-${x}`;
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {resource ? (
        <input type="hidden" name="resourceId" value={resource.id} />
      ) : owner && "projectId" in owner ? (
        <input type="hidden" name="projectId" value={owner.projectId} />
      ) : owner ? (
        <input type="hidden" name="brandId" value={owner.brandId} />
      ) : null}

      {onePassword ? (
        resource && (
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            <KeyRound className="size-4 shrink-0" aria-hidden />
            {t("op.linked")}
          </div>
        )
      ) : (
      <Field label={t("url")} htmlFor={id("url")} hint={t("urlHint")}>
        <Input
          id={id("url")}
          name="url"
          type="text"
          inputMode="url"
          dir="ltr"
          maxLength={2000}
          placeholder="https://github.com/…"
          defaultValue={resource?.url ?? ""}
          autoFocus={!resource}
        />
      </Field>
      )}
      <Field
        label={t("titleField")}
        htmlFor={id("title")}
        optional={optional}
        hint={onePassword ? t("op.titleHint") : t("titleHint")}
      >
        <Input id={id("title")} name="title" maxLength={160} dir="auto" defaultValue={resource?.title ?? ""} />
      </Field>
      <div className={onePassword ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}>
        {!onePassword && (
          <Field label={t("kindField")} htmlFor={id("kind")}>
            <NativeSelect id={id("kind")} name="kind" defaultValue={resource?.kind ?? ""}>
              <option value="">{t("detect")}</option>
              {RESOURCE_KINDS.filter((k) => k !== "access").map((k) => (
                <option key={k} value={k}>{t(`kind.${k}`)}</option>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field label={t("label")} htmlFor={id("label")} optional={optional} hint={t("labelHint")}>
          <Input id={id("label")} name="label" maxLength={60} list={id("labels")} dir="auto" defaultValue={resource?.label ?? ""} />
          <datalist id={id("labels")}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label={t("note")} htmlFor={id("note")} optional={optional}>
        <Textarea id={id("note")} name="note" rows={2} maxLength={1000} dir="auto" defaultValue={resource?.note ?? ""} />
      </Field>
      {!onePassword && resource?.fileName && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate" dir="auto">{resource.fileName}</span>
          </span>
          <span className="flex items-center gap-2">
            <Checkbox id={id("remove-file")} name="removeFile" />
            <Label htmlFor={id("remove-file")} className="font-normal text-muted-foreground">{t("removeFile")}</Label>
          </span>
        </div>
      )}
      {!onePassword && (
        <FileInput name="file" id={id("file")} locale={locale} label={resource?.fileName ? t("replaceFile") : t("file")} />
      )}
      <div className="grid gap-1.5">
        <div className="flex items-center gap-2">
          <Checkbox id={id("internal")} name="internal" defaultChecked={resource?.internal ?? onePassword} />
          <Label htmlFor={id("internal")} className="font-normal">{t("internal")}</Label>
        </div>
        {onePassword && <p className="ps-6 text-xs leading-5 text-muted-foreground">{t("op.internalHint")}</p>}
      </div>
    </>
  );
}

/**
 * Resources grouped by kind. With `manage`, each one has edit and delete
 * buttons; without it the list is read-only.
 */
export async function ResourceList({
  resources,
  locale,
  manage = false,
  narrow = false,
}: {
  resources: Resource[];
  locale: Locale;
  manage?: boolean;
  /** In a narrow column: two columns only on wide screens. */
  narrow?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const groups = RESOURCE_KINDS.map((kind) => ({ kind, items: resources.filter((r) => r.kind === kind) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ kind, items }) => {
        const KindIcon = KIND_ICON[kind];
        return (
          <section key={kind} className="flex flex-col gap-3" aria-labelledby={`res-${kind}`}>
            <h3 id={`res-${kind}`} className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <KindIcon className="size-4" aria-hidden />
              {t(`resource.group.${kind}`)}
              <span className="tabular-nums">({fmtNum(items.length, locale)})</span>
            </h3>
            <ul className={narrow ? "grid grid-cols-1 gap-3 xl:grid-cols-2" : "grid grid-cols-1 gap-3 md:grid-cols-2"}>
              {items.map((r) => (
                <ResourceItem key={r.id} r={r} locale={locale} manage={manage} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

async function ResourceItem({ r, locale, manage }: { r: Resource; locale: Locale; manage: boolean }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const provider = providerOf(r.url);
  const Icon = provider ? PROVIDER_ICON[provider] : KIND_ICON[r.kind];
  const href = r.url ?? fileHref(r);
  const op = Boolean(r.opItemId);
  const opCategory = r.opCategory && t.has(`resource.op.category.${r.opCategory}`) ? r.opCategory : "other";
  const sub = op
    ? `1Password · ${t(`resource.op.category.${opCategory}`)}`
    : r.url
      ? [provider ? providerName(provider) : null, displayUrl(r.url)].filter(Boolean).join(" · ")
      : r.fileSize != null
        ? fmtSize(r.fileSize, locale)
        : null;
  // The team sees who last took a link; clients see what clicking does.
  const [sharedBy] =
    op && manage && r.opSharedById
      ? await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, r.opSharedById))
      : [];
  // 1Password resources are edited by admins only (see saveResource).
  const canEdit = !op || (await getCurrentUser())?.role === "admin";
  const mainClass =
    "res-main min-w-0 truncate text-start text-sm font-medium after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";

  return (
    <li className="relative flex min-w-0 items-start gap-3 rounded-lg border bg-card p-3 shadow-sm transition-colors has-[.res-main:hover]:bg-accent/40">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-muted/50">
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {op ? (
            <OnePasswordOpen resourceId={r.id} className={mainClass}>
              <span dir="auto">{r.title}</span>
            </OnePasswordOpen>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer" className={mainClass} dir="auto">
              {r.title}
            </a>
          )}
          {r.label && <Badge tone="blue">{r.label}</Badge>}
          {r.internal && (
            <Badge tone="amber" className="gap-1">
              <Lock className="size-3" aria-hidden />
              {t("resource.internalBadge")}
            </Badge>
          )}
        </div>
        {sub && (
          <p className="mt-0.5 truncate text-xs text-muted-foreground rtl:text-end" dir="ltr">
            {sub}
          </p>
        )}
        {r.note && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground" dir="auto">
            {r.note}
          </p>
        )}
        {op && (
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            {r.opSharedAt && manage
              ? t("resource.op.lastShared", { name: sharedBy?.name ?? "—", date: fmtDate(r.opSharedAt, locale, true) })
              : t("resource.op.hint")}
          </p>
        )}
        {r.url && r.fileName && (
          <a
            href={fileHref(r)}
            target="_blank"
            rel="noopener"
            className="relative z-10 mt-2 inline-flex h-7 max-w-full items-center gap-1.5 rounded-md border bg-background px-2 text-xs shadow-sm hover:bg-accent"
          >
            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate" dir="auto">{r.fileName}</span>
          </a>
        )}
      </div>
      {manage && (
        <div className="relative z-10 -my-1 -me-1 flex shrink-0 items-center">
          {canEdit && (
          <FormDialog
            trigger={{
              label: <span className="sr-only">{t("resource.edit", { title: r.title })}</span>,
              icon: <Pencil aria-hidden />,
              variant: "ghost",
              size: "icon",
              className: "size-8 text-muted-foreground",
            }}
            title={t("resource.editTitle")}
            action={saveResource}
            errorNs="portal.resource.errors"
            successTexts={{ saved: t("resource.saved") }}
            submitLabel={t("common.save")}
            cancelLabel={t("common.cancel")}
            wide
          >
            <ResourceFields locale={locale} resource={r} idPrefix={`re-${r.id.slice(0, 8)}`} />
          </FormDialog>
          )}
          <ActionButton
            action={deleteResource}
            fields={{ locale, resourceId: r.id }}
            successText={t("resource.deleted")}
            trigger={{
              label: <span className="sr-only">{t("resource.delete", { title: r.title })}</span>,
              icon: <Trash2 aria-hidden />,
              variant: "ghost",
              size: "icon",
              className: "size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
            }}
            confirm={{
              title: t("resource.deleteConfirm", { title: r.title }),
              description: r.fileName ? t("resource.deleteLeadFile") : t("resource.deleteLead"),
              confirmLabel: t("common.remove"),
              cancelLabel: t("common.cancel"),
              destructive: true,
            }}
          />
        </div>
      )}
    </li>
  );
}
