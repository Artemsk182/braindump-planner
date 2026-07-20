import { describe, it, expect } from 'vitest';
import { weatherLine, rainHours } from '../src/lib/weather.js';

const fc = {
  city: 'Kyiv',
  hours: [
    { hour: 10, temp: 22, precipProb: 10 },
    { hour: 18, temp: 19, precipProb: 80 },
  ],
};

describe('weather', () => {
  it('rainHours returns hours above threshold', () => expect(rainHours(fc)).toEqual([18]));
  it('weatherLine mentions rain window', () => {
    expect(weatherLine(fc)).toContain('18');
    expect(weatherLine(fc)).toContain('дощ');
  });
});
