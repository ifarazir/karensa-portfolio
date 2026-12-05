import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Loading placeholders shaped like the panel's real pieces, so a page swaps
 * in without the layout jumping. Used by the loading.tsx files (whole page,
 * shown the moment a link is clicked) and by Suspense fallbacks (one section
 * of a page that streams in on its own).
 */

/** Same frame as PanelPage: the sticky header bar, then the padded content column. */
export function PanelSkeleton({ crumbs = 2, children }: { crumbs?: number; children: React.ReactNode }) {
  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
        <Skeleton className="-ms-1 size-7" />
        <div className="me-2 h-4 w-px bg-border" />
        {Array.from({ length: crumbs }, (_, i) => (
          <Skeleton key={i} className={cn("h-4", i === crumbs - 1 ? "w-32" : "hidden w-20 md:block")} />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8" aria-busy="true">
        {children}
      </div>
    </>
  );
}

/** PageHeader: optional mark, title, description line, action buttons. */
export function HeaderSkeleton({
  mark = false,
  description = true,
  actions = 1,
}: {
  mark?: boolean;
  description?: boolean;
  actions?: number;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 space-y-2.5">
        <div className="flex items-center gap-3">
          {mark && <Skeleton className="size-10 shrink-0 rounded-lg" />}
          <Skeleton className="h-8 w-56 max-w-full" />
        </div>
        {description && <Skeleton className="h-4 w-80 max-w-full" />}
      </div>
      {actions > 0 && (
        <div className="flex gap-2">
          {Array.from({ length: actions }, (_, i) => (
            <Skeleton key={i} className="h-9 w-28" />
          ))}
        </div>
      )}
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-4" />
          </div>
          <Skeleton className="h-7 w-10" />
        </div>
      ))}
    </div>
  );
}

/** The muted pill row of a tab bar (shadcn Tabs look). */
export function TabsSkeleton({ tabs = 3 }: { tabs?: number }) {
  return (
    <div className="inline-flex h-9 w-fit items-center gap-1 rounded-lg bg-muted p-1">
      {Array.from({ length: tabs }, (_, i) => (
        <Skeleton key={i} className={cn("h-7 rounded-md", i === 0 ? "w-24 bg-background" : "w-20")} />
      ))}
    </div>
  );
}

/** A bordered table: header row, then rows with a leading mark or number column. */
export function TableSkeleton({ rows = 6, mark = false }: { rows?: number; mark?: boolean }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex h-10 items-center gap-6 border-b bg-muted/50 px-4">
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="ms-auto hidden h-3.5 w-16 sm:block" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b px-4 py-3 last:border-0">
          {mark ? <Skeleton className="size-9 shrink-0 rounded-lg" /> : <Skeleton className="h-4 w-10 shrink-0" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4" style={{ width: `${55 - ((i * 13) % 25)}%` }} />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
          <Skeleton className="hidden h-4 w-20 md:block" />
        </div>
      ))}
    </div>
  );
}

/** Project cards on the dashboard. */
export function CardGridSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="rounded-xl border bg-card">
          <div className="space-y-3 p-6 pb-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="h-5 w-40" />
            </div>
            <Skeleton className="h-4 w-full" />
          </div>
          <div className="flex gap-4 border-t px-6 py-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Kanban columns of the task board. */
export function BoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="w-[17rem] shrink-0 space-y-3 rounded-xl bg-muted/50 p-3 lg:w-auto lg:min-w-[12rem] lg:flex-1">
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 3 - (i % 2) }, (_, j) => (
            <Skeleton key={j} className="h-20 rounded-lg bg-background" />
          ))}
        </div>
      ))}
    </div>
  );
}

function CardBlock({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-4 rounded-xl border bg-card p-6", className)}>
      <Skeleton className="h-5 w-32" />
      <div className="space-y-2.5">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${100 - ((i * 17) % 40)}%` }} />
        ))}
      </div>
    </div>
  );
}

/** Request or task page: main column of cards and a details side card. */
export function DetailSkeleton() {
  return (
    <>
      <HeaderSkeleton actions={2} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-6">
          <CardBlock lines={4} />
          <CardBlock lines={6} />
        </div>
        <div className="space-y-4 rounded-xl border bg-card p-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/** New request / new task form card. */
export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div className="w-full max-w-3xl space-y-6 rounded-xl border bg-card p-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className={cn("w-full", i === 1 ? "h-28" : "h-9")} />
        </div>
      ))}
      <div className="flex justify-end">
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
}

/** Members tab: two cards of people. */
export function MembersSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="space-y-4 rounded-xl border bg-card p-6">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 2 }, (_, j) => (
            <div key={j} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
