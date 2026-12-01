"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Alarm } from "@/types/alarm";
import { ringsOnDay } from "@/lib/alarm-days";

const STORAGE_KEY = "reloj:alarms";
const MAX_RINGING_MS = 30 * 60_000;

function getNextAlarmDate(alarms: Alarm[], now: Date): { alarm: Alarm; date: Date } | null {
  let next: { alarm: Alarm; date: Date } | null = null;

  for (const alarm of alarms) {
    if (!alarm.enabled) continue;
    const [hours, minutes] = alarm.time.split(":").map(Number);
    // Busca la próxima ocurrencia en los siguientes 7 días (hoy incluido)
    for (let offset = 0; offset <= 7; offset++) {
      const date = new Date(now);
      date.setDate(date.getDate() + offset);
      date.setHours(hours, minutes, 0, 0);
      if (date <= now || !ringsOnDay(alarm.days, date.getDay())) continue;
      if (!next || date < next.date) next = { alarm, date };
      break;
    }
  }

  return next;
}

function loadAlarms(): Alarm[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Alarm[]) : [];
  } catch {
    return [];
  }
}

export function useAlarms(now: Date | null) {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [hydrated, setHydrated] = useState(false);
  // Repetición pospuesta en memoria: no modifica la hora guardada de la alarma
  const [snooze, setSnooze] = useState<{ alarmId: string; date: Date } | null>(null);
  const firedRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setAlarms(loadAlarms());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(alarms));
  }, [alarms, hydrated]);

  useEffect(() => {
    if (!now) return;
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const current = `${hh}:${mm}`;
    const dateKey = now.toDateString();

    for (const alarm of alarms) {
      if (!alarm.enabled || alarm.time !== current) continue;
      if (!ringsOnDay(alarm.days, now.getDay())) continue;
      if (firedRef.current.get(alarm.id) === dateKey) continue;
      firedRef.current.set(alarm.id, dateKey);
      setRingingAlarm(alarm);
    }

    if (snooze && now >= snooze.date) {
      const alarm = alarms.find((a) => a.id === snooze.alarmId);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- driven by the clock tick
      setSnooze(null);
      if (alarm?.enabled) setRingingAlarm(alarm);
    }
  }, [now, alarms, snooze]);

  // Si nadie la detiene, la alarma deja de sonar sola al llegar al máximo
  useEffect(() => {
    if (!ringingAlarm) return;
    const timeout = setTimeout(() => setRingingAlarm(null), MAX_RINGING_MS);
    return () => clearTimeout(timeout);
  }, [ringingAlarm]);

  const addAlarm = useCallback((time: string, label: string, days: number[]) => {
    setAlarms((prev) => [
      ...prev,
      { id: crypto.randomUUID(), time, label, enabled: true, days },
    ].sort((a, b) => a.time.localeCompare(b.time)));
  }, []);

  const removeAlarm = useCallback((id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const updateAlarm = useCallback(
    (id: string, time: string, label: string, days: number[]) => {
      setAlarms((prev) =>
        prev
          .map((a) => (a.id === id ? { ...a, time, label, days } : a))
          .sort((a, b) => a.time.localeCompare(b.time))
      );
    },
    []
  );

  const toggleAlarm = useCallback((id: string, enabled: boolean) => {
    setAlarms((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled } : a))
    );
  }, []);

  const dismissRingingAlarm = useCallback(() => {
    setRingingAlarm(null);
  }, []);

  const snoozeRingingAlarm = useCallback(
    (minutes: number) => {
      if (!ringingAlarm || !now) return;
      setSnooze({
        alarmId: ringingAlarm.id,
        date: new Date(now.getTime() + minutes * 60_000),
      });
      setRingingAlarm(null);
    },
    [ringingAlarm, now]
  );

  const nextAlarm = useMemo(() => {
    if (!now) return null;
    const next = getNextAlarmDate(alarms, now);
    const snoozed = snooze && alarms.find((a) => a.id === snooze.alarmId && a.enabled);
    if (snoozed && (!next || snooze.date < next.date)) {
      return { alarm: snoozed, date: snooze.date };
    }
    return next;
  }, [alarms, now, snooze]);

  return {
    alarms,
    addAlarm,
    removeAlarm,
    updateAlarm,
    toggleAlarm,
    ringingAlarm,
    dismissRingingAlarm,
    snoozeRingingAlarm,
    nextAlarm,
  };
}
