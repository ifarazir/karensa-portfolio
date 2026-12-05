import { HeaderSkeleton, PanelSkeleton, TableSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton>
      <HeaderSkeleton description={false} />
      <TableSkeleton mark={false} rows={6} />
    </PanelSkeleton>
  );
}
