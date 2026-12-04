"use client";

import { useState, useTransition } from "react";
import { Loader2, MoreHorizontal, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Labels = {
  menu: string;
  changeRole: string;
  activate: string;
  deactivate: string;
  confirmTitle: string;
  confirmLead: string;
  cancel: string;
  roleSaved: string;
  statusSaved: string;
};

/** Row menu on the users table: change role, (de)activate. */
export default function UserActions({
  locale,
  userId,
  role,
  active,
  roles,
  labels,
  setUserRole,
  setUserActive,
}: {
  locale: string;
  userId: string;
  role: string;
  active: boolean;
  roles: { value: string; label: string }[];
  labels: Labels;
  setUserRole: (form: FormData) => Promise<void>;
  setUserActive: (form: FormData) => Promise<void>;
}) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);

  const run = (action: (f: FormData) => Promise<void>, fields: Record<string, string>, done: string) =>
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("userId", userId);
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      await action(fd);
      toast.success(done);
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" disabled={pending} aria-label={labels.menu}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <MoreHorizontal aria-hidden />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{labels.changeRole}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={role}
            onValueChange={(v) => v !== role && run(setUserRole, { role: v }, labels.roleSaved)}
          >
            {roles.map((r) => (
              <DropdownMenuRadioItem key={r.value} value={r.value}>
                {r.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          {active ? (
            <DropdownMenuItem
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
              onSelect={() => setConfirm(true)}
            >
              <UserX aria-hidden />
              {labels.deactivate}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => run(setUserActive, { active: "true" }, labels.statusSaved)}>
              <UserCheck aria-hidden />
              {labels.activate}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{labels.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription className="leading-6">{labels.confirmLead}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{labels.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => run(setUserActive, { active: "false" }, labels.statusSaved)}
            >
              {labels.deactivate}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
