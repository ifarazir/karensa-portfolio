"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SubmitButton({
  children,
  variant = "primary",
  className,
  confirm,
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: "primary" | "outline" | "danger";
  className?: string;
  /** Ask before submitting. */
  confirm?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const base = variant === "primary" ? "p-btn" : variant === "danger" ? "p-btn-danger" : "p-btn-outline";
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-busy={pending}
      className={cn(base, className)}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
