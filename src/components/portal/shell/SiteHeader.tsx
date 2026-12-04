import { Fragment } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

export type Crumb = { label: React.ReactNode; href?: string };

/**
 * Sticky top bar of every panel page: sidebar toggle and breadcrumbs.
 * Pages render it themselves so the trail can name the project or request.
 */
export function SiteHeader({ crumbs, toggleLabel }: { crumbs: Crumb[]; toggleLabel: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:rounded-t-xl">
      <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
        <SidebarTrigger className="-ms-1 shrink-0" aria-label={toggleLabel} />
        <Separator orientation="vertical" className="me-2 h-4 shrink-0" />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return (
                <Fragment key={i}>
                  {/* On phones only the current page shows, so its separator hides too. */}
                  {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                  <BreadcrumbItem className={cn("min-w-0", !last && "hidden md:inline-flex")}>
                    {last || !c.href ? (
                      <BreadcrumbPage className="truncate">{c.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild className="truncate">
                        <Link href={c.href}>{c.label}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </header>
  );
}

/** Header plus the padded content column of a panel page. */
export async function PanelPage({
  locale,
  crumbs,
  children,
  className,
}: {
  locale: string;
  crumbs: Crumb[];
  children: React.ReactNode;
  className?: string;
}) {
  const t = await getTranslations({ locale, namespace: "portal.nav" });
  return (
    <>
      <SiteHeader crumbs={crumbs} toggleLabel={t("toggleSidebar")} />
      <div className={cn("flex flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8", className)}>{children}</div>
    </>
  );
}
