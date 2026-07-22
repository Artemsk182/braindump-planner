// Реальний час у дорозі між локаціями: OSRM (публічний, безкоштовний) з фолбеком на
// геометричну оцінку (haversine + середня швидкість), якщо OSRM недоступний або тайм-аутить.

export interface LatLng { lat: number; lng: number }
export type TravelMode = 'driving' | 'foot';

const AVG_SPEED_KMH: Record<TravelMode, number> = { driving: 25, foot: 4.5 };
const PARKING_MIN = 8;

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(h));
}

export function estimateMinutes(km: number, mode: TravelMode): number {
  const minutes = (km / AVG_SPEED_KMH[mode]) * 60;
  return Math.ceil(mode === 'driving' ? minutes + PARKING_MIN : minutes);
}

// Реальний час маршруту через публічний OSRM. При будь-якій помилці (мережа, тайм-аут,
// відсутній маршрут) — тихо падає назад на геометричну оцінку, план не має ламатись через це.
export async function routeMinutes(from: LatLng, to: LatLng, mode: TravelMode): Promise<number> {
  try {
    const profile = mode === 'driving' ? 'driving' : 'foot';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`osrm ${r.status}`);
    const data = await r.json() as { routes?: { duration: number }[] };
    const durationSec = data.routes?.[0]?.duration;
    if (typeof durationSec !== 'number') throw new Error('no route');
    const minutes = durationSec / 60;
    return Math.ceil(mode === 'driving' ? minutes + PARKING_MIN : minutes);
  } catch {
    return estimateMinutes(haversineKm(from, to), mode);
  }
}

// Попарний час у дорозі між усіма локаціями (до 5 шт) — текстовий блок для промпту планувальника.
// Симетрична пара рахується один раз, але виводиться в обидва боки (A→B і B→A).
export async function buildTravelMatrix(
  locs: { name: string; lat: number; lng: number }[],
  mode: TravelMode,
): Promise<string> {
  const list = locs.slice(0, 5);
  if (list.length < 2) return '';
  const lines: string[] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      // eslint-disable-next-line no-await-in-loop -- послідовно, щоб не спамити публічний OSRM паралельно
      const minutes = await routeMinutes(a, b, mode);
      lines.push(`${a.name} → ${b.name}: ${minutes} хв`);
      lines.push(`${b.name} → ${a.name}: ${minutes} хв`);
    }
  }
  return lines.join('\n');
}
