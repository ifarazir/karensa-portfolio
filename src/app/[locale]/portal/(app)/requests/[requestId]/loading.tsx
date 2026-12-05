import { DetailSkeleton, PanelSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton crumbs={3}>
      <DetailSkeleton />
    </PanelSkeleton>
  );
}
