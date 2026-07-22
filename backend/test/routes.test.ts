import { describe, it, expect } from 'vitest';
import { haversineKm, estimateMinutes, buildTravelMatrix } from '../src/lib/routes.js';

describe('haversineKm', () => {
  it('Kyiv center to Obolon is roughly 7-8.5 km', () => {
    const km = haversineKm({ lat: 50.4501, lng: 30.5234 }, { lat: 50.5168, lng: 30.4982 });
    expect(km).toBeGreaterThan(6);
    expect(km).toBeLessThan(10);
  });
  it('is zero for the same point', () => {
    expect(haversineKm({ lat: 50.45, lng: 30.52 }, { lat: 50.45, lng: 30.52 })).toBe(0);
  });
});

describe('estimateMinutes', () => {
  it('driving: km/25*60 + 8 minutes, rounded up', () => {
    expect(estimateMinutes(10, 'driving')).toBe(32);
  });
  it('foot: km/4.5*60 minutes, rounded up', () => {
    expect(estimateMinutes(3, 'foot')).toBe(40);
  });
});

describe('buildTravelMatrix', () => {
  it('returns empty string for 0 locations (no network call)', async () => {
    expect(await buildTravelMatrix([], 'driving')).toBe('');
  });
  it('returns empty string for 1 location (no network call)', async () => {
    expect(await buildTravelMatrix([{ name: 'Дім', lat: 50.45, lng: 30.52 }], 'foot')).toBe('');
  });
});
