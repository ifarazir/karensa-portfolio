import { Suspense } from "react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { FormDialog } from "@/components/portal/dialogs";
import Lightbox from "@/components/portal/Lightbox";
import ProjectFields from "@/components/portal/ProjectFields";
import AppSidebar from "@/components/portal/shell/AppSidebar";
import NavProgress from "@/components/portal/shell/NavProgress";
import Providers from "@/components/portal/shell/Providers";
import { initials } from "@/components/portal/ui";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { asLocale, requireUser } from "@/lib/portal/access";
import { createProject } from "@/lib/portal/actions/admin";
import { brandOptions, projectsFor, splitByPlatform, type ProjectRow } from "@/lib/portal/queries";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = asLocale((await params).locale);
  const user = await requireUser(locale);
  const [t, projects, jar] = await Promise.all([
    getTranslations({ locale, namespace: "portal" }),
    projectsFor(user),
    cookies(),
  ]);
  const defaultOpen = jar.get("sidebar_state")?.value !== "false";
  const isAdmin = user.role === "admin";
  const { own, platforms } = splitByPlatform(projects.filter((p) => p.status !== "archived"));
  const link = (p: ProjectRow) => ({ id: p.id, name: p.name, icon: p.icon });

  const newProject = isAdmin ? (
    <FormDialog
      trigger={{
        label: <span className="sr-only">{t("nav.newProject")}</span>,
        icon: <Plus aria-hidden />,
        variant: "ghost",
        // Same place and size as shadcn's SidebarGroupAction.
        className:
          "absolute end-3 top-3.5 size-5 rounded-md p-0 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground after:absolute after:-inset-2 group-data-[collapsible=icon]:hidden md:after:hidden",
      }}
      title={t("project.createTitle")}
      description={t("project.createLead")}
      action={createProject}
      errorNs="portal.project.errors"
      submitLabel={t("project.create")}
      cancelLabel={t("common.cancel")}
    >
      <ProjectFields locale={locale} idPrefix="qp" brands={await brandOptions()} />
    </FormDialog>
  ) : undefined;

  return (
    <Providers dir={locale === "fa" ? "rtl" : "ltr"}>
      {/* useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar
          locale={locale}
          isAdmin={isAdmin}
          user={{ name: user.name, email: user.email, initials: initials(user.name) }}
          projects={own.map(link)}
          platforms={platforms.map((g) => ({ key: g.key, name: g.name, logo: g.logo, projects: g.projects.map(link) }))}
          newProject={newProject}
          labels={{
            title: t("title"),
            dashboard: t("nav.dashboard"),
            projects: t("nav.projects"),
            admin: t("nav.admin"),
            allProjects: t("nav.allProjects"),
            brands: t("nav.brands"),
            users: t("nav.users"),
            account: t("nav.account"),
            lightMode: t("nav.lightMode"),
            darkMode: t("nav.darkMode"),
            language: t("nav.language"),
            website: t("nav.backToSite"),
            signOut: t("nav.signOut"),
            role: t(`role.${user.role}`),
          }}
        />
        <SidebarInset className="min-w-0">{children}</SidebarInset>
      </SidebarProvider>
      <Lightbox />
    </Providers>
  );
}
