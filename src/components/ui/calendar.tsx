"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker as GregorianDayPicker, type DayPickerProps } from "react-day-picker"
import { DayPicker as PersianDayPicker } from "react-day-picker/persian"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type CalendarProps = DayPickerProps & {
  /** fa: Jalali (Solar Hijri) months, Persian digits, right to left. en: Gregorian. */
  calendar?: "fa" | "en"
}

/**
 * Month calendar on react-day-picker v9. The Persian variant is DayPicker's
 * own Jalali build (date-fns-jalali), which also defaults to Persian digits.
 */
function Calendar({ calendar = "fa", className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  // Persian DayPicker takes the same props (plus its own locale defaults).
  const Picker = (calendar === "fa" ? PersianDayPicker : GregorianDayPicker) as typeof GregorianDayPicker
  return (
    <Picker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex flex-col gap-3",
        nav: "absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous: cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8 aria-disabled:opacity-40"),
        button_next: cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8 aria-disabled:opacity-40"),
        month_caption: "flex h-8 items-center justify-center px-10",
        caption_label: "text-sm font-semibold",
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday: "w-9 select-none text-center text-[0.75rem] font-normal text-muted-foreground",
        week: "mt-1 flex",
        day: "size-9 p-0 text-center text-sm",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "size-9 rounded-md p-0 font-normal tabular-nums",
        ),
        today: "[&>button]:bg-accent [&>button]:font-semibold [&>button]:text-accent-foreground",
        selected:
          "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button:hover]:bg-primary [&>button:hover]:text-primary-foreground",
        outside: "text-muted-foreground/50 [&>button]:text-muted-foreground/50",
        disabled: "text-muted-foreground/40 [&>button]:pointer-events-none",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        // "left" is always the previous month; the icon mirrors in RTL so it points outward.
        Chevron: ({ orientation }) =>
          orientation === "left" ? (
            <ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden />
          ) : (
            <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden />
          ),
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
