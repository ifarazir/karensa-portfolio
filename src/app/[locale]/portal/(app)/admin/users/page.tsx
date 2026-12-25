import { Fragment } from "react";
import { and, desc, gt, isNull } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { MailPlus, RotateCw, Users, X } from "lucide-react";
import { ActionButton, FormDialog } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import UserActions from "@/components/portal/UserActions";
import { Badge, Count, Empty, Field, initials, PageHeader } from "@/components/portal/ui";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { inviteUser, resendInvite, revokeInvite, setUserActive, setUserRole } from "@/lib/portal/actions/admin";
import { db, schema } from "@/lib/portal/db";
import { USER_ROLES } from "@/lib/portal/db/schema";
import { fmtDate, listSep } from "@/lib/portal/format";
import { projectsFor, splitByPlatform } from "@/lib/portal/queries";

export default async function AdminUsers({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });

  const [users, memberships, projects, invites] = await Promise.all([
    // People of a connected platform only sign what they send; they have no account to manage.
    db.select().from(schema.user).where(isNull(schema.user.externalId)).orderBy(desc(schema.user.createdAt)),
    db.select().from(schema.projectMember),
    projectsFor(admin),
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
  const { own, platforms } = splitByPlatform([...projects].sort((a, b) => a.name.localeCompare(b.name, locale)));
  const projectGroups = [{ key: "own", name: null, projects: own }, ...platforms];
  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const roles = USER_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }));

  const invite = (
    <FormDialog
      trigger={{ label: t("users.inviteButton"), icon: <MailPlus aria-hidden /> }}
      title={t("users.invite")}
      description={t("users.inviteLead")}
      action={inviteUser}
      errorNs="portal.users.errors"
      successText={t("users.inviteSent")}
      successTexts={{ added: t("users.added") }}
      submitLabel={t("users.sendInvite")}
      cancelLabel={t("common.cancel")}
    >
      <input type="hidden" name="locale" value={locale} />
      <Field label={t("users.email")} htmlFor="inv-email">
        <Input id="inv-email" name="email" type="email" required dir="ltr" />
      </Field>
      <Field label={t("users.name")} htmlFor="inv-name" optional={t("common.optional")}>
        <Input id="inv-name" name="name" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("users.role")} htmlFor="inv-role">
          <NativeSelect id="inv-role" name="role" defaultValue="client">
            {roles.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("users.language")} htmlFor="inv-locale">
          <NativeSelect id="inv-locale" name="inviteLocale" defaultValue={locale}>
            <option value="fa">فارسی</option>
            <option value="en">English</option>
          </NativeSelect>
        </Field>
      </div>
      {projects.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">
            {t("users.projects")} <span className="font-normal text-muted-foreground">({t("common.optional")})</span>
          </legend>
          <div className="max-h-44 space-y-2.5 overflow-y-auto rounded-md border p-3">
            {projectGroups.map((g) => (
              <Fragment key={g.key}>
                {g.name && <p className="pt-1 text-xs font-medium text-muted-foreground">{g.name}</p>}
                {g.projects.map((p) => (
                  <div key={p.id} className="flex items-center gap-2.5">
                    <Checkbox id={`inv-p-${p.id}`} name="projectIds" value={p.id} />
                    <Label htmlFor={`inv-p-${p.id}`} className="font-normal">{p.name}</Label>
                  </div>
                ))}
              </Fragment>
            ))}
          </div>
        </fieldset>
      )}
    </FormDialog>
  );

  return (
    <PanelPage locale={locale} crumbs={[{ label: t("nav.admin") }, { label: t("users.title") }]}>
      <PageHeader title={t("users.title")} actions={invite} />

      <Tabs defaultValue="users" className="flex flex-col gap-4">
        <TabsList className="self-start">
          <TabsTrigger value="users" className="gap-2">
            {t("users.title")} <Count n={users.length} locale={locale} />
          </TabsTrigger>
          <TabsTrigger value="invites" className="gap-2">
            {t("users.pending")} <Count n={invites.length} locale={locale} />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-0">
          {users.length === 0 ? (
            <Empty icon={Users}>{t("users.noUsers")}</Empty>
          ) : (
            <div className="overflow-hidden rounded-lg border bg-card">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="ps-4">{t("users.user")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("users.role")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("users.projects")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("users.status")}</TableHead>
                    <TableHead className="w-12 pe-4"><span className="sr-only">{t("common.actions")}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    const own = u.id === admin.id;
                    const userProjects = memberships
                      .filter((m) => m.userId === u.id)
                      .map((m) => projectName.get(m.projectId))
                      .filter(Boolean);
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="w-full max-w-0 ps-4">
                          <div className="flex items-center gap-3">
                            <Avatar className="size-8 rounded-lg">
                              <AvatarFallback className="rounded-lg text-xs font-semibold">{initials(u.name)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-medium">{u.name}</span>
                                {own && <span className="text-xs text-muted-foreground">({t("common.you")})</span>}
                              </div>
                              <div className="truncate rtl:text-end text-xs text-muted-foreground" dir="ltr">{u.email}</div>
                              <div className="mt-1 md:hidden">
                                <span className="text-xs text-muted-foreground">{t(`role.${u.role}`)}</span>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap md:table-cell">
                          <Badge tone={u.role === "admin" ? "violet" : u.role === "staff" ? "blue" : "neutral"}>
                            {t(`role.${u.role}`)}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden max-w-[16rem] truncate text-muted-foreground lg:table-cell">
                          {userProjects.length > 0 ? userProjects.join(listSep(locale)) : "—"}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge tone={u.active ? "green" : "red"}>{u.active ? t("users.active") : t("users.inactive")}</Badge>
                        </TableCell>
                        <TableCell className="pe-4 text-end">
                          {!own && (
                            <UserActions
                              locale={locale}
                              userId={u.id}
                              role={u.role}
                              active={u.active}
                              roles={roles}
                              setUserRole={setUserRole}
                              setUserActive={setUserActive}
                              labels={{
                                menu: t("users.userActions", { name: u.name }),
                                changeRole: t("users.changeRole"),
                                activate: t("users.activate"),
                                deactivate: t("users.deactivate"),
                                confirmTitle: t("users.deactivateConfirm", { name: u.name }),
                                confirmLead: t("users.deactivateLead"),
                                cancel: t("common.cancel"),
                                roleSaved: t("users.roleSaved"),
                                statusSaved: t("users.statusSaved"),
                              }}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="invites" className="mt-0">
          {invites.length === 0 ? (
            <Empty icon={MailPlus}>{t("users.noPending")}</Empty>
          ) : (
            <div className="overflow-hidden rounded-lg border bg-card">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="ps-4">{t("users.email")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("users.role")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("users.projects")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("users.expires")}</TableHead>
                    <TableHead className="pe-4"><span className="sr-only">{t("common.actions")}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites.map((inv) => {
                    const fields = { locale, inviteId: inv.id };
                    return (
                      <TableRow key={inv.id}>
                        <TableCell className="w-full max-w-0 ps-4">
                          <div className="truncate rtl:text-end font-medium" dir="ltr">{inv.email}</div>
                          {inv.name && <div className="truncate text-xs text-muted-foreground">{inv.name}</div>}
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap md:table-cell">
                          <Badge tone="muted">{t(`role.${inv.role}`)}</Badge>
                        </TableCell>
                        <TableCell className="hidden max-w-[16rem] truncate text-muted-foreground lg:table-cell">
                          {inv.projectIds.map((id) => projectName.get(id)).filter(Boolean).join(listSep(locale)) || "—"}
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                          {fmtDate(inv.expiresAt, locale)}
                        </TableCell>
                        <TableCell className="pe-4">
                          <div className="flex justify-end gap-1">
                            <ActionButton
                              action={resendInvite}
                              fields={fields}
                              successText={t("users.resent")}
                              trigger={{ label: t("users.resend"), icon: <RotateCw aria-hidden />, variant: "ghost", size: "sm" }}
                            />
                            <ActionButton
                              action={revokeInvite}
                              fields={fields}
                              successText={t("users.revoked")}
                              trigger={{
                                label: t("users.revoke"),
                                icon: <X aria-hidden />,
                                variant: "ghost",
                                size: "sm",
                                className: "text-destructive hover:bg-destructive/10 hover:text-destructive",
                              }}
                              confirm={{
                                title: t("users.revokeConfirm", { email: inv.email }),
                                description: t("users.revokeLead"),
                                confirmLabel: t("users.revoke"),
                                cancelLabel: t("common.cancel"),
                                destructive: true,
                              }}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PanelPage>
  );
}
