// src/lib/types/hidrologi.ts

export type DataQuality = 'valid' | 'suspect' | 'outlier' | 'missing';
export const SENSOR_TYPES = ['ARR', 'AWLR', 'AWS', 'GWL'] as const;
export type SensorType = (typeof SENSOR_TYPES)[number];

export interface StationMetadata {
  id: string;
  name: string;
  type: SensorType;
  unit: 'mm' | 'cm' | 'm' | 'm3/s' | 'l/s' | '°C' | '°F' | 'kPa' | 'hPa' | 'Pa' | 'mbar' | 'inHg' | 'psi' | 'ft' | 'in';
}

export interface HourlyReading {
  time: string;
  value: number | null;
  quality: DataQuality;
}

export interface HidrologiItem {
  station: StationMetadata;
  readings: HourlyReading[];
}

export interface HidrologiApiResponse {
  ok: boolean;
  date: string;
  timezone: string;
  interval: 'hourly';
  items: HidrologiItem[];
}