import { Skeleton } from "@/components/ui/skeleton";
import { HeaderSkeleton, PanelSkeleton, TableSkeleton, TabsSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton>
      <HeaderSkeleton mark actions={2} />
      <TabsSkeleton tabs={4} />
      <Skeleton className="h-8 w-44 rounded-md" />
      <TableSkeleton rows={6} />
    </PanelSkeleton>
  );
}
