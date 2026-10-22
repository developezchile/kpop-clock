"use client";

import { WEEK_DAYS } from "@/lib/alarm-days";
import { cn } from "@/lib/utils";

interface DaySelectorProps {
  value: number[];
  onChange: (days: number[]) => void;
}

export function DaySelector({ value, onChange }: DaySelectorProps) {
  function toggle(day: number) {
    onChange(
      value.includes(day) ? value.filter((d) => d !== day) : [...value, day]
    );
  }

  return (
    <div className="flex justify-between gap-1">
      {WEEK_DAYS.map((day) => {
        const selected = value.includes(day.value);
        return (
          <button
            key={day.value}
            type="button"
            onClick={() => toggle(day.value)}
            aria-pressed={selected}
            aria-label={day.name}
            className={cn(
              "flex size-9 items-center justify-center rounded-full border text-sm font-medium transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            {day.short}
          </button>
        );
      })}
    </div>
  );
}
