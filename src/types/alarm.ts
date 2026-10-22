export interface Alarm {
  id: string;
  time: string; // "HH:MM" 24h format
  label: string;
  enabled: boolean;
  days?: number[]; // 0 = domingo … 6 = sábado (Date.getDay); vacío = todos los días
}
