"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { setEmailTopic } from "@/lib/portal/actions/account";
import type { EmailTopic } from "@/lib/portal/db/schema";

/** One switch per kind of notification email; each saves as soon as it's flipped. */
export default function EmailPrefs({
  topics,
  off,
  audience,
}: {
  topics: readonly EmailTopic[];
  off: EmailTopic[];
  audience: "client" | "team";
}) {
  const t = useTranslations("portal.account");
  const [muted, setMuted] = useState(() => new Set(off));
  const [busy, setBusy] = useState<EmailTopic | null>(null);
  const [, start] = useTransition();

  const toggle = (topic: EmailTopic, on: boolean) => {
    const before = new Set(muted);
    const next = new Set(muted);
    if (on) next.delete(topic);
    else next.add(topic);
    setMuted(next);
    setBusy(topic);
    start(async () => {
      const res = await setEmailTopic(topic, on).catch(() => ({ error: "generic" }));
      setBusy(null);
      if ("error" in res) {
        setMuted(before);
        toast.error(t("errors.generic"));
      } else toast.success(t(on ? "emailOn" : "emailOff"));
    });
  };

  return (
    <ul className="divide-y">
      {topics.map((topic) => {
        const id = `email-${topic}`;
        return (
          <li key={topic} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div className="grid gap-1">
              <Label htmlFor={id} className="cursor-pointer">
                {t(`emailTopics.${topic}.title`)}
              </Label>
              <p id={`${id}-hint`} className="text-sm leading-6 text-muted-foreground">
                {t(`emailTopics.${topic}.${audience}`)}
              </p>
            </div>
            <Switch
              id={id}
              aria-describedby={`${id}-hint`}
              className="mt-0.5"
              checked={!muted.has(topic)}
              disabled={busy === topic}
              onCheckedChange={(on) => toggle(topic, on)}
            />
          </li>
        );
      })}
    </ul>
  );
}
