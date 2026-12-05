"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** "yyyy-mm-dd" ↔ a local Date at midnight, so the picked day never shifts by time zone. */
function parse(value: string | undefined) {
  const m = value && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}
function serialize(d: Date | undefined) {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Date field: a Jalali calendar in Persian (Gregorian in English) that posts
 * "yyyy-mm-dd" under `name`, the same value <input type="date"> sent.
 */
export default function DatePicker({
  name,
  id,
  defaultValue,
  placeholder,
}: {
  name: string;
  id?: string;
  /** yyyy-mm-dd */
  defaultValue?: string;
  placeholder?: string;
}) {
  const locale = useLocale() === "en" ? "en" : "fa";
  const t = useTranslations("portal.datePicker");
  const [date, setDate] = useState<Date | undefined>(() => parse(defaultValue));
  const [open, setOpen] = useState(false);

  // Weekday and date are formatted apart: together, Intl scrambles the Persian order.
  const intl = locale === "fa" ? "fa-IR-u-ca-persian" : "en-GB";
  const label = date
    ? `${new Intl.DateTimeFormat(intl, { weekday: "long" }).format(date)}${locale === "fa" ? "، " : ", "}${new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", year: "numeric" }).format(date)}`
    : null;

  return (
    <div className="relative">
      <input type="hidden" name={name} value={serialize(date)} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className={cn("w-full justify-start gap-2 px-3 font-normal shadow-sm", date && "pe-9", !date && "text-muted-foreground")}
          >
            <CalendarDays className="text-muted-foreground" aria-hidden />
            <span className="truncate">{label ?? placeholder ?? t("pick")}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            calendar={locale}
            mode="single"
            selected={date}
            defaultMonth={date}
            onSelect={(d) => {
              setDate(d);
              if (d) setOpen(false);
            }}
            autoFocus
          />
          <div className="flex justify-between gap-2 border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDate(parse(serialize(new Date())));
                setOpen(false);
              }}
            >
              {t("today")}
            </Button>
            {date && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => {
                  setDate(undefined);
                  setOpen(false);
                }}
              >
                {t("clear")}
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {date && (
        <button
          type="button"
          onClick={() => setDate(undefined)}
          aria-label={t("clear")}
          title={t("clear")}
          className="absolute end-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}
