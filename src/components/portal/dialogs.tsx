"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/portal/form";
import { cn } from "@/lib/utils";
import ActionForm from "./ActionForm";
import SubmitButton from "./SubmitButton";

type Trigger = {
  label: React.ReactNode;
  icon?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
};

/**
 * A button that opens a dialog holding a server-action form. The form's
 * fields come in as children (server-rendered); the dialog closes on success.
 */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  plain = false,
  errorNs,
  successText,
  successTexts,
  submitLabel,
  submitVariant = "primary",
  cancelLabel,
  wide = false,
  large = false,
  children,
}: {
  trigger: Trigger;
  title: string;
  description?: string;
  action: ((prev: FormState, form: FormData) => Promise<FormState>) | ((form: FormData) => Promise<void>);
  plain?: boolean;
  errorNs?: string;
  successText?: string;
  successTexts?: Record<string, string>;
  submitLabel: string;
  submitVariant?: "primary" | "danger";
  cancelLabel: string;
  wide?: boolean;
  /** Near full-screen, for long rich text. */
  large?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={trigger.variant} size={trigger.size} className={trigger.className}>
          {trigger.icon}
          {trigger.label}
        </Button>
      </DialogTrigger>
      <DialogContent
        className={cn(
          "max-h-[90svh] overflow-y-auto",
          large ? "sm:max-w-4xl" : wide ? "sm:max-w-xl" : "sm:max-w-md",
        )}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription className="leading-6">{description}</DialogDescription>}
        </DialogHeader>
        <ActionForm
          action={action}
          plain={plain}
          errorNs={errorNs}
          successText={successText}
          successTexts={successTexts}
          onSuccess={() => setOpen(false)}
        >
          <div className="grid gap-4">{children}</div>
          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline">{cancelLabel}</Button>
            </DialogClose>
            <SubmitButton variant={submitVariant}>{submitLabel}</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

function toForm(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

/** Runs a plain server action with fixed fields, after an optional confirm dialog. */
export function ActionButton({
  action,
  fields,
  trigger,
  confirm,
  successText,
  errorTexts,
}: {
  /** May return `{ error }` instead of throwing; the toast then comes from `errorTexts` (or its `generic`). */
  action: (form: FormData) => Promise<void | { error: string }>;
  fields: Record<string, string>;
  trigger: Trigger;
  confirm?: { title: string; description?: string; confirmLabel: string; cancelLabel: string; destructive?: boolean };
  successText?: string;
  errorTexts?: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const res = await action(toForm(fields));
      if (res?.error) {
        const text = errorTexts?.[res.error] ?? errorTexts?.generic;
        if (text) toast.error(text);
        return;
      }
      if (successText) toast.success(successText);
    });

  const button = (
    <Button
      variant={trigger.variant}
      size={trigger.size}
      className={trigger.className}
      disabled={pending}
      aria-busy={pending}
      onClick={confirm ? undefined : run}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : trigger.icon}
      {trigger.label}
    </Button>
  );

  if (!confirm) return button;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
          {confirm.description && (
            <AlertDialogDescription className="leading-6">{confirm.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{confirm.cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={run}
            className={cn(confirm.destructive && buttonVariants({ variant: "destructive" }))}
          >
            {confirm.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A select that saves as soon as it changes (e.g. the owner of a request). */
export function AutoSubmitSelect({
  action,
  fields,
  name,
  defaultValue,
  options,
  label,
  successText,
}: {
  action: (form: FormData) => Promise<void>;
  fields: Record<string, string>;
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  label: string;
  successText?: string;
}) {
  const [pending, start] = useTransition();
  const ref = useRef<HTMLSelectElement>(null);
  return (
    <div className="relative">
      <NativeSelect
        ref={ref}
        aria-label={label}
        defaultValue={defaultValue}
        disabled={pending}
        className="w-full"
        onChange={(e) => {
          const fd = toForm(fields);
          fd.set(name, e.target.value);
          start(async () => {
            await action(fd);
            if (successText) toast.success(successText);
          });
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </NativeSelect>
      {pending && (
        <Loader2 className="absolute end-8 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
      )}
    </div>
  );
}
