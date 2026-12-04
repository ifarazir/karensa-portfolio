"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/portal/auth-client";

export default function SignOutButton({ locale, label }: { locale: string; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        await authClient.signOut();
        router.replace(`/${locale}/portal/login`);
        router.refresh();
      }}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      <LogOut className="size-4 rtl:-scale-x-100" aria-hidden />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
