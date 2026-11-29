import { describe, expect, it } from 'vitest';
import {
  createMulberry32,
  createSeededRng,
  fnv1aHash,
  formatDailySeed,
  shuffle,
} from '../prng';

describe('prng module', () => {
  it('computes deterministic FNV-1a hashes', () => {
    expect(fnv1aHash('')).toBe(0x811c9dc5);
    expect(fnv1aHash('nobel-physics:2026-11-24')).toBe(
      fnv1aHash('nobel-physics:2026-11-24'),
    );
    expect(fnv1aHash('nobel-physics:2026-11-24')).not.toBe(
      fnv1aHash('nobel-physics:2026-11-25'),
    );
  });

  it('produces identical sequences for the same seed', () => {
    const rngA = createSeededRng('nobel-physics:2026-11-24');
    const rngB = createSeededRng('nobel-physics:2026-11-24');

    const seqA = Array.from({ length: 20 }, () => rngA());
    const seqB = Array.from({ length: 20 }, () => rngB());

    expect(seqA).toEqual(seqB);
    for (const val of seqA) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('produces different sequences for different seeds', () => {
    const rngA = createMulberry32(1);
    const rngB = createMulberry32(2);

    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());

    expect(seqA).not.toEqual(seqB);
  });

  it('shuffles deterministically without mutating input', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const snapshot = [...source];

    const shuffled1 = shuffle(source, createSeededRng('seed-alpha'));
    const shuffled2 = shuffle(source, createSeededRng('seed-alpha'));

    expect(source).toEqual(snapshot);
    expect(shuffled1).toEqual(shuffled2);
    expect([...shuffled1].sort((a, b) => a - b)).toEqual(source);
  });

  it('formats daily challenge seed strictly in UTC', () => {
    const date = new Date(Date.UTC(2026, 10, 24, 23, 30, 0));
    expect(formatDailySeed('nobel-physics', date)).toBe('nobel-physics:2026-11-24');
  });
});