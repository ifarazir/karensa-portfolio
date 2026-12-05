import { toRichHtml } from "@/lib/portal/richtext";
import { cn } from "@/lib/utils";

/** Read view of a description: editor HTML (sanitized) or legacy plain text. */
export default function RichText({ value, className }: { value: string | null | undefined; className?: string }) {
  const html = toRichHtml(value);
  if (!html) return null;
  return <div className={cn("rich-text", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
