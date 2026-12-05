import { Skeleton } from "@/components/ui/skeleton";
import { HeaderSkeleton, PanelSkeleton, TableSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton crumbs={3}>
      <HeaderSkeleton mark actions={3} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TableSkeleton mark rows={4} />
        </div>
        <div className="grid gap-6">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    </PanelSkeleton>
  );
}
