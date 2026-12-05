import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import AppSidebar from "@/components/portal/shell/AppSidebar";
import Providers from "@/components/portal/shell/Providers";
import { initials } from "@/components/portal/ui";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { asLocale, requireUser } from "@/lib/portal/access";
import { projectsFor } from "@/lib/portal/queries";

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

  return (
    <Providers dir={locale === "fa" ? "rtl" : "ltr"}>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar
          locale={locale}
          isAdmin={user.role === "admin"}
          user={{ name: user.name, email: user.email, initials: initials(user.name) }}
          projects={projects.filter((p) => p.status !== "archived").map((p) => ({ id: p.id, name: p.name }))}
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
    </Providers>
  );
}
