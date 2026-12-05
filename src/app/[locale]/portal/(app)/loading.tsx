import { CardGridSkeleton, HeaderSkeleton, PanelSkeleton, StatsSkeleton, TableSkeleton, TabsSkeleton } from "@/components/portal/skeletons";

/** Dashboard placeholder; deeper pages have their own loading.tsx. */
export default function Loading() {
  return (
    <PanelSkeleton crumbs={1}>
      <HeaderSkeleton actions={0} />
      <StatsSkeleton />
      <div className="flex flex-col gap-4">
        <TabsSkeleton />
        <TableSkeleton rows={3} />
      </div>
      <CardGridSkeleton />
    </PanelSkeleton>
  );
}
