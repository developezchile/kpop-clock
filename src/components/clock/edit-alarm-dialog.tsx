"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DaySelector } from "@/components/clock/day-selector";
import { formatAlarmDays } from "@/lib/alarm-days";
import type { Alarm } from "@/types/alarm";

interface EditAlarmDialogProps {
  alarm: Alarm;
  onSave: (id: string, time: string, label: string, days: number[]) => void;
}

type Period = "AM" | "PM";

function to24Hour(hour12: number, minute: number, period: Period) {
  const hour = (hour12 % 12) + (period === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function to12Hour(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  const period: Period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return { hour12, minute, period };
}

function clampHour(value: string) {
  return Math.min(12, Math.max(1, Number(value) || 1));
}

function clampMinute(value: string) {
  return Math.min(59, Math.max(0, Number(value) || 0));
}

export function EditAlarmDialog({ alarm, onSave }: EditAlarmDialogProps) {
  const initial = to12Hour(alarm.time);
  const [open, setOpen] = useState(false);
  const [hourInput, setHourInput] = useState(String(initial.hour12));
  const [minuteInput, setMinuteInput] = useState(
    String(initial.minute).padStart(2, "0")
  );
  const [period, setPeriod] = useState<Period>(initial.period);
  const [label, setLabel] = useState(alarm.label);
  const [days, setDays] = useState<number[]>(alarm.days ?? []);

  function handleOpenChange(next: boolean) {
    if (next) {
      const current = to12Hour(alarm.time);
      setHourInput(String(current.hour12));
      setMinuteInput(String(current.minute).padStart(2, "0"));
      setPeriod(current.period);
      setLabel(alarm.label);
      setDays(alarm.days ?? []);
    }
    setOpen(next);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(
      alarm.id,
      to24Hour(clampHour(hourInput), clampMinute(minuteInput), period),
      label.trim() || "Alarma",
      days
    );
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-white/40 hover:text-white"
            aria-label={`Editar alarma ${alarm.time}`}
          />
        }
      >
        <Pencil className="size-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Editar alarma</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-alarm-hour">Hora</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="edit-alarm-hour"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={hourInput}
                  onChange={(e) =>
                    setHourInput(e.target.value.replace(/\D/g, "").slice(0, 2))
                  }
                  onBlur={() => setHourInput(String(clampHour(hourInput)))}
                  required
                  className="text-lg tabular-nums"
                />
                <span className="text-lg text-muted-foreground">:</span>
                <Input
                  id="edit-alarm-minute"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={minuteInput}
                  onChange={(e) =>
                    setMinuteInput(
                      e.target.value.replace(/\D/g, "").slice(0, 2)
                    )
                  }
                  onBlur={() =>
                    setMinuteInput(
                      String(clampMinute(minuteInput)).padStart(2, "0")
                    )
                  }
                  required
                  className="text-lg tabular-nums"
                />
                <Select
                  value={period}
                  onValueChange={(value) => setPeriod(value as Period)}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AM">AM</SelectItem>
                    <SelectItem value="PM">PM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Repetir</Label>
              <DaySelector value={days} onChange={setDays} />
              <p className="text-xs text-muted-foreground">
                {formatAlarmDays(days)}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-alarm-label">Etiqueta</Label>
              <Input
                id="edit-alarm-label"
                type="text"
                placeholder="Ej. Despertar"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={40}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" className="w-full">
              Guardar cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
