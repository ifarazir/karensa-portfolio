import { FormSkeleton, PanelSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton crumbs={3}>
      <FormSkeleton />
    </PanelSkeleton>
  );
}
