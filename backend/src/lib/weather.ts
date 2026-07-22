export interface Forecast {
  city: string;
  hours: { hour: number; temp: number; precipProb: number }[];
}

export async function getForecast(city: string, date?: string): Promise<Forecast | null> {
  try {
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`)
      .then((r) => r.json());
    const loc = geo.results?.[0];
    if (!loc) return null;
    const wx = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}` +
      `&hourly=temperature_2m,precipitation_probability&forecast_days=7&timezone=auto`,
    ).then((r) => r.json());
    const times = wx.hourly.time as string[];
    // прогноз лише на потрібну дату (дефолт — перший день відповіді, тобто сьогодні)
    const target = date && times.some((t) => t.startsWith(date)) ? date : times[0].slice(0, 10);
    const hours = times
      .map((t: string, i: number) => ({ t, i }))
      .filter(({ t }) => t.startsWith(target))
      .map(({ t, i }) => ({
        hour: Number(t.slice(11, 13)),
        temp: wx.hourly.temperature_2m[i] as number,
        precipProb: wx.hourly.precipitation_probability[i] as number,
      }));
    return { city, hours };
  } catch {
    return null; // погода недоступна — план працює без неї
  }
}

export function rainHours(fc: Forecast, threshold = 50): number[] {
  return fc.hours.filter((h) => h.precipProb >= threshold).map((h) => h.hour);
}

export function weatherLine(fc: Forecast | null): string {
  if (!fc) return '';
  const rain = rainHours(fc);
  const temps = fc.hours.map((h) => h.temp);
  const base = `Погода в ${fc.city}: ${Math.min(...temps)}–${Math.max(...temps)}°C.`;
  if (!rain.length) return `${base} Опадів не очікується.`;
  return `${base} Імовірний дощ о годинах: ${rain.join(', ')}. Задачі просто неба (is_outdoor) плануй ПОЗА цими годинами; якщо неможливо — попередь у note слоту.`;
}
