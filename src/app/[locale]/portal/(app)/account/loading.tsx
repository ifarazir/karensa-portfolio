import { FormSkeleton, HeaderSkeleton, PanelSkeleton } from "@/components/portal/skeletons";

export default function Loading() {
  return (
    <PanelSkeleton crumbs={1}>
      <HeaderSkeleton />
      <FormSkeleton fields={3} />
    </PanelSkeleton>
  );
}
