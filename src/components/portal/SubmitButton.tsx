"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

const VARIANT = { primary: "default", outline: "outline", danger: "destructive", ghost: "ghost" } as const;

export default function SubmitButton({
  children,
  variant = "primary",
  size,
  className,
  confirm,
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: keyof typeof VARIANT;
  size?: ButtonProps["size"];
  className?: string;
  /** Ask before submitting. */
  confirm?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      name={name}
      value={value}
      variant={VARIANT[variant]}
      size={size}
      disabled={pending}
      aria-busy={pending}
      className={className}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}
