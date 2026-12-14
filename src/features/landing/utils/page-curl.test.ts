import { describe, expect, it } from 'vitest';

import { castShadow, easeTurn, relativeAngles, SOFT_PAGE, stripAngles } from './page-curl';

describe('page curl', () => {
  it('lies flat at both ends of a turn', () => {
    expect(stripAngles(0, SOFT_PAGE).every((angle) => angle === 0)).toBe(true);
    expect(stripAngles(1, SOFT_PAGE).every((angle) => Math.abs(angle - 180) < 1e-9)).toBe(true);
  });

  it('lets the free edge lead while lifting and trail while falling', () => {
    const lifting = stripAngles(0.25, SOFT_PAGE);
    const falling = stripAngles(0.75, SOFT_PAGE);
    expect(lifting.at(-1)).toBeGreaterThan(lifting[0] ?? 0);
    expect(falling.at(-1)).toBeLessThan(falling[0] ?? 0);
  });

  it('never leaves the 0–180° range and keeps the spine on the base rotation', () => {
    for (let step = 0; step <= 20; step += 1) {
      const angles = stripAngles(step / 20, SOFT_PAGE);
      expect(angles).toHaveLength(SOFT_PAGE.strips);
      for (const angle of angles) {
        expect(angle).toBeGreaterThanOrEqual(0);
        expect(angle).toBeLessThanOrEqual(180);
      }
      expect(angles[0]).toBeCloseTo(9 * step, 5);
    }
  });

  it('turns a rigid board as one piece', () => {
    const board = stripAngles(0.4, { strips: 4, lift: 0, bow: 0 });
    expect(new Set(board).size).toBe(1);
  });

  it('nests relative angles back into the absolute shape', () => {
    const absolute = stripAngles(0.6, SOFT_PAGE);
    const relative = relativeAngles(absolute);
    let sum = 0;
    relative.forEach((delta, index) => {
      sum += delta;
      expect(sum).toBeCloseTo(absolute[index] ?? Number.NaN, 9);
    });
  });

  it('casts no shadow on a flat leaf and eases from rest to rest', () => {
    expect(castShadow(0)).toBe(0);
    expect(castShadow(1)).toBeCloseTo(0, 9);
    expect(easeTurn(0)).toBe(0);
    expect(easeTurn(1)).toBe(1);
    expect(easeTurn(0.5)).toBeCloseTo(0.5, 9);
  });
});
