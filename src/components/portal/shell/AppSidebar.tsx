"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ChevronDown,
  ChevronsUpDown,
  ExternalLink,
  Folder,
  FolderKanban,
  Languages,
  LayoutDashboard,
  LogOut,
  Moon,
  Store,
  Sun,
  UserRound,
  Users,
} from "lucide-react";
import { Logomark } from "@/components/Logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useTheme } from "@/hooks/useTheme";
import { authClient } from "@/lib/portal/auth-client";
import { removeAllDrafts } from "@/lib/portal/drafts";

export type SidebarLabels = {
  title: string;
  dashboard: string;
  projects: string;
  admin: string;
  allProjects: string;
  brands: string;
  users: string;
  account: string;
  lightMode: string;
  darkMode: string;
  language: string;
  website: string;
  signOut: string;
  role: string;
};

type ProjectLink = { id: string; name: string; icon: string | null };
type Platform = { key: string; name: string; logo: string | null; projects: ProjectLink[] };

type Props = {
  locale: "fa" | "en";
  user: { name: string; email: string; initials: string };
  isAdmin: boolean;
  projects: ProjectLink[];
  /** Customers of connected platforms (MagnetFood's restaurants), one folded group each. */
  platforms: Platform[];
  /** Admin-only "new project" dialog, rendered on the server and shown as a + next to the projects heading. */
  newProject?: React.ReactNode;
  labels: SidebarLabels;
};

export default function AppSidebar({ locale, user, isAdmin, projects, platforms, newProject, labels }: Props) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const base = `/${locale}/portal`;
  // Close the mobile drawer after picking a page.
  const close = () => isMobile && setOpenMobile(false);
  // Creating a project from the sidebar redirects to it; close the drawer then too.
  useEffect(() => {
    if (isMobile) setOpenMobile(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Sidebar collapsible="icon" variant="inset" side={locale === "fa" ? "right" : "left"}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={base} onClick={close}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Logomark
                    invert
                    filled
                    className="size-5 [&_rect]:fill-sidebar-primary-foreground [&_use]:stroke-sidebar-primary-foreground"
                  />
                </div>
                <div className="grid flex-1 text-start text-sm leading-tight">
                  <span className="truncate font-bold">{locale === "fa" ? "کارنسا" : "Karensa"}</span>
                  <span className="truncate text-xs text-muted-foreground">{labels.title}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip={labels.dashboard} isActive={isActive(base, true)}>
                <Link href={base} onClick={close}>
                  <LayoutDashboard />
                  <span>{labels.dashboard}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>

        {(projects.length > 0 || newProject) && (
          <SidebarGroup>
            <SidebarGroupLabel>{labels.projects}</SidebarGroupLabel>
            {/* Keyed on the path so the dialog closes after it redirects to the new project. */}
            {newProject && <Fragment key={pathname}>{newProject}</Fragment>}
            <SidebarMenu>
              {projects.map((p) => {
                const href = `${base}/projects/${p.id}`;
                return (
                  <SidebarMenuItem key={p.id}>
                    <SidebarMenuButton asChild tooltip={p.name} isActive={isActive(href)}>
                      <Link href={href} onClick={close}>
                        {p.icon ? (
                          // Served from an authenticated route, so it skips next/image optimisation.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.icon} alt="" className="size-4 shrink-0 rounded-[3px] object-contain" />
                        ) : (
                          <Folder />
                        )}
                        <span>{p.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        )}

        {platforms.length > 0 && (
          <SidebarGroup>
            <SidebarMenu>
              {platforms.map((g) => (
                <PlatformGroup key={g.key} platform={g} base={base} pathname={pathname} onPick={close} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}

        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>{labels.admin}</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip={labels.allProjects}
                  isActive={isActive(`${base}/admin/projects`)}
                >
                  <Link href={`${base}/admin/projects`} onClick={close}>
                    <FolderKanban />
                    <span>{labels.allProjects}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip={labels.brands} isActive={isActive(`${base}/admin/brands`)}>
                  <Link href={`${base}/admin/brands`} onClick={close}>
                    <Building2 />
                    <span>{labels.brands}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip={labels.users} isActive={isActive(`${base}/admin/users`)}>
                  <Link href={`${base}/admin/users`} onClick={close}>
                    <Users />
                    <span>{labels.users}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <NavUser locale={locale} user={user} labels={labels} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** A platform's customers, folded away until opened or until one of them is the current page. */
function PlatformGroup({
  platform,
  base,
  pathname,
  onPick,
}: {
  platform: Platform;
  base: string;
  pathname: string;
  onPick: () => void;
}) {
  const { state, isMobile, setOpen: setSidebarOpen } = useSidebar();
  const inside = platform.projects.some((p) => pathname === `${base}/projects/${p.id}`);
  const [open, setOpen] = useState(inside);
  useEffect(() => {
    if (inside) setOpen(true);
  }, [inside]);
  const iconOnly = state === "collapsed" && !isMobile;
  const listId = `platform-${platform.key}`;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={platform.name}
        aria-expanded={open && !iconOnly}
        aria-controls={listId}
        isActive={inside && (iconOnly || !open)}
        onClick={() => {
          // The icon-only sidebar has no room for the list, so widen it first.
          if (iconOnly) {
            setSidebarOpen(true);
            setOpen(true);
          } else setOpen(!open);
        }}
      >
        {platform.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={platform.logo} alt="" className="size-4 shrink-0 rounded-[3px] object-contain" />
        ) : (
          <Store />
        )}
        <span className="flex-1 truncate">{platform.name}</span>
        <ChevronDown className={open ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden />
      </SidebarMenuButton>
      <SidebarMenuSub id={listId} hidden={!open} className={open ? undefined : "hidden"}>
        {platform.projects.map((p) => {
          const href = `${base}/projects/${p.id}`;
          return (
            <SidebarMenuSubItem key={p.id}>
              <SidebarMenuSubButton asChild isActive={pathname === href}>
                <Link href={href} onClick={onPick}>
                  <span dir="auto">{p.name}</span>
                </Link>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          );
        })}
      </SidebarMenuSub>
    </SidebarMenuItem>
  );
}

function NavUser({ locale, user, labels }: Pick<Props, "locale" | "user" | "labels">) {
  const { isMobile } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const other = locale === "fa" ? "en" : "fa";

  const avatar = (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback className="rounded-lg bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
        {user.initials}
      </AvatarFallback>
    </Avatar>
  );
  const who = (
    <div className="grid flex-1 text-start text-sm leading-tight">
      <span className="truncate font-semibold">{user.name}</span>
      <span className="truncate rtl:text-end text-xs text-muted-foreground" dir="ltr">{user.email}</span>
    </div>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu dir={locale === "fa" ? "rtl" : "ltr"}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              {avatar}
              {who}
              <ChevronsUpDown className="ms-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            side={isMobile ? "bottom" : locale === "fa" ? "left" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-start text-sm">
                {avatar}
                <div className="grid flex-1 leading-tight">
                  <span className="truncate font-semibold">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{labels.role}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href={`/${locale}/portal/account`}>
                  <UserRound />
                  {labels.account}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggleTheme()}>
                {theme === "dark" ? <Sun /> : <Moon />}
                {theme === "dark" ? labels.lightMode : labels.darkMode}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  const path = pathname.replace(/^\/(fa|en)(?=\/|$)/, `/${other}`);
                  router.push(path + window.location.search);
                }}
              >
                <Languages />
                <span lang={other}>{labels.language}</span>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`/${locale}`} target="_blank" rel="noopener">
                  <ExternalLink />
                  {labels.website}
                </a>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={async () => {
                await authClient.signOut();
                removeAllDrafts();
                router.replace(`/${locale}/portal/login`);
                router.refresh();
              }}
            >
              <LogOut className="rtl:-scale-x-100" />
              {labels.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
