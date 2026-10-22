// Orden de la semana para la UI: lunes a domingo (valores de Date.getDay)
export const WEEK_DAYS = [
  { value: 1, short: "L", name: "Lun" },
  { value: 2, short: "M", name: "Mar" },
  { value: 3, short: "X", name: "Mié" },
  { value: 4, short: "J", name: "Jue" },
  { value: 5, short: "V", name: "Vie" },
  { value: 6, short: "S", name: "Sáb" },
  { value: 0, short: "D", name: "Dom" },
] as const;

export function ringsOnDay(days: number[] | undefined, day: number) {
  return !days || days.length === 0 || days.includes(day);
}

export function formatAlarmDays(days: number[] | undefined) {
  if (!days || days.length === 0 || days.length === 7) return "Todos los días";
  const set = new Set(days);
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "Lunes a viernes";
  if (set.size === 2 && set.has(0) && set.has(6)) return "Fines de semana";
  return WEEK_DAYS.filter((d) => set.has(d.value))
    .map((d) => d.name)
    .join(", ");
}
