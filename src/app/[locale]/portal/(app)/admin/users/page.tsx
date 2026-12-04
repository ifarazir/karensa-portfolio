import { desc, isNull, and, gt } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import SubmitButton from "@/components/portal/SubmitButton";
import { Badge, Empty, PageHeader, SectionTitle } from "@/components/portal/ui";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { inviteUser, resendInvite, revokeInvite, setUserActive, setUserRole } from "@/lib/portal/actions/admin";
import { db, schema } from "@/lib/portal/db";
import { USER_ROLES } from "@/lib/portal/db/schema";
import { fmtDate, listSep } from "@/lib/portal/format";

export default async function AdminUsers({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });

  const [users, memberships, projects, invites] = await Promise.all([
    db.select().from(schema.user).orderBy(desc(schema.user.createdAt)),
    db.select().from(schema.projectMember),
    db.select({ id: schema.project.id, name: schema.project.name }).from(schema.project).orderBy(schema.project.name),
    db
      .select()
      .from(schema.invitation)
      .where(
        and(
          isNull(schema.invitation.acceptedAt),
          isNull(schema.invitation.revokedAt),
          gt(schema.invitation.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(schema.invitation.createdAt)),
  ]);
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  return (
    <>
      <PageHeader title={t("users.title")} />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <section>
            {users.length === 0 ? (
              <Empty>{t("users.noUsers")}</Empty>
            ) : (
              <div className="p-card divide-y divide-border">
                {users.map((u) => {
                  const own = u.id === admin.id;
                  const userProjects = memberships
                    .filter((m) => m.userId === u.id)
                    .map((m) => projectName.get(m.projectId))
                    .filter(Boolean);
                  return (
                    <div key={u.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{u.name}</span>
                          <Badge tone={u.role === "client" ? "neutral" : "violet"}>{t(`role.${u.role}`)}</Badge>
                          {!u.active && <Badge tone="red">{t("users.inactive")}</Badge>}
                        </div>
                        <div className="mt-1 truncate text-xs text-muted-foreground" dir="ltr">{u.email}</div>
                        {userProjects.length > 0 && (
                          <div className="mt-1 text-xs text-muted-foreground">{userProjects.join(listSep(locale))}</div>
                        )}
                      </div>
                      {!own && (
                        <div className="flex flex-wrap items-center gap-2">
                          <form action={setUserRole} className="flex items-center gap-2">
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="userId" value={u.id} />
                            <label className="sr-only" htmlFor={`role-${u.id}`}>{t("users.changeRole")}</label>
                            <select id={`role-${u.id}`} name="role" defaultValue={u.role} className="p-input w-auto py-1.5">
                              {USER_ROLES.map((r) => (
                                <option key={r} value={r}>{t(`role.${r}`)}</option>
                              ))}
                            </select>
                            <SubmitButton variant="outline" className="px-3 py-1.5">{t("common.save")}</SubmitButton>
                          </form>
                          <form action={setUserActive}>
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="active" value={u.active ? "false" : "true"} />
                            <SubmitButton variant={u.active ? "danger" : "outline"} className="px-3 py-1.5">
                              {u.active ? t("users.deactivate") : t("users.activate")}
                            </SubmitButton>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {invites.length > 0 && (
            <section>
              <SectionTitle>{t("users.pending")}</SectionTitle>
              <div className="p-card divide-y divide-border">
                {invites.map((inv) => (
                  <div key={inv.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium" dir="ltr">{inv.email}</span>
                        <Badge tone="muted">{t(`role.${inv.role}`)}</Badge>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {t("users.expires")}: {fmtDate(inv.expiresAt, locale)}
                        {inv.projectIds.length > 0 &&
                          ` · ${inv.projectIds.map((id) => projectName.get(id)).filter(Boolean).join(listSep(locale))}`}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <form action={resendInvite}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="inviteId" value={inv.id} />
                        <SubmitButton variant="outline" className="px-3 py-1.5">{t("users.resend")}</SubmitButton>
                      </form>
                      <form action={revokeInvite}>
                        <input type="hidden" name="locale" value={locale} />
                        <input type="hidden" name="inviteId" value={inv.id} />
                        <SubmitButton variant="danger" className="px-3 py-1.5">{t("users.revoke")}</SubmitButton>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <ActionForm
            action={inviteUser}
            errorNs="portal.users.errors"
            successText={t("users.inviteSent")}
            successTexts={{ added: t("users.added") }}
            resetOnSuccess
            className="p-card space-y-4 p-5"
          >
            <div>
              <SectionTitle>{t("users.invite")}</SectionTitle>
              <p className="-mt-1 text-xs leading-6 text-muted-foreground">{t("users.inviteLead")}</p>
            </div>
            <input type="hidden" name="locale" value={locale} />
            <div>
              <label htmlFor="inv-email" className="p-label">{t("users.email")}</label>
              <input id="inv-email" name="email" type="email" required dir="ltr" className="p-input" />
            </div>
            <div>
              <label htmlFor="inv-name" className="p-label">
                {t("users.name")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </label>
              <input id="inv-name" name="name" className="p-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-role" className="p-label">{t("users.role")}</label>
                <select id="inv-role" name="role" defaultValue="client" className="p-input">
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>{t(`role.${r}`)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inv-locale" className="p-label">{t("users.language")}</label>
                <select id="inv-locale" name="inviteLocale" defaultValue={locale} className="p-input">
                  <option value="fa">فارسی</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
            {projects.length > 0 && (
              <fieldset>
                <legend className="p-label">{t("users.projects")}</legend>
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border p-3">
                  {projects.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="projectIds" value={p.id} className="size-4 accent-foreground" />
                      {p.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <SubmitButton className="w-full">{t("users.sendInvite")}</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
