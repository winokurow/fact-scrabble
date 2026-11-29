import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDailySeed } from '../../engine/prng';
import {
  loadProgress,
  recordDiscoveredFacts,
  recordGameCompletion,
} from '../storage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('storage & daily challenge persistence', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: createMemoryStorage(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('produces identical daily seed for the same UTC date across clients', () => {
    const d1 = new Date('2026-11-26T00:05:00Z');
    const d2 = new Date('2026-11-26T23:59:59Z');
    expect(formatDailySeed('nobel-physics', d1)).toBe('nobel-physics:2026-11-26');
    expect(formatDailySeed('nobel-physics', d2)).toBe('nobel-physics:2026-11-26');
  });

  it('deduplicates discovered facts and upgrades computed facts to explicit', () => {
    let progress = loadProgress();

    progress = recordDiscoveredFacts(progress, 'person_einstein', [
      {
        neighborCardId: 'disc_photoelectric',
        linkType: 'same_year',
        source: 'computed',
        fact: '1921 год.',
      },
    ]);
    expect(Object.keys(progress.discoveredFacts)).toHaveLength(1);

    progress = recordDiscoveredFacts(progress, 'disc_photoelectric', [
      {
        neighborCardId: 'person_einstein',
        linkType: 'discovery',
        source: 'explicit',
        fact: 'Объяснение фотоэффекта.',
      },
    ]);

    const entries = Object.values(progress.discoveredFacts);
    expect(entries).toHaveLength(1);
    expect(entries[0].source).toBe('explicit');
    expect(entries[0].fact).toBe('Объяснение фотоэффекта.');
  });

  it('tracks daily challenge streaks across consecutive UTC days', () => {
    let progress = loadProgress();

    progress = recordGameCompletion(progress, {
      mode: 'daily',
      seed: 'nobel-physics:2026-11-25',
      score: 85,
      won: true,
      turns: 20,
    });
    expect(progress.currentDailyStreak).toBe(1);
    expect(progress.highScoreDaily).toBe(85);

    progress = recordGameCompletion(progress, {
      mode: 'daily',
      seed: 'nobel-physics:2026-11-26',
      score: 110,
      won: true,
      turns: 24,
    });
    expect(progress.currentDailyStreak).toBe(2);
    expect(progress.bestDailyStreak).toBe(2);
    expect(progress.highScoreDaily).toBe(110);
  });
});