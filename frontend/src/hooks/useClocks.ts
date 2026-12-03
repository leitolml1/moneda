import { useEffect, useState } from 'react';

export interface Clocks {
  local: string;
  nyc: string;
  lon: string;
  tyo: string;
}

const TIME_ZONES: Record<'nyc' | 'lon' | 'tyo', string> = {
  nyc: 'America/New_York',
  lon: 'Europe/London',
  tyo: 'Asia/Tokyo',
};

function format(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: timeZone ? undefined : '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
}

export function useClocks(): Clocks {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return {
    local: format(now),
    nyc: format(now, TIME_ZONES.nyc),
    lon: format(now, TIME_ZONES.lon),
    tyo: format(now, TIME_ZONES.tyo),
  };
}
