export type PRNG = () => number;

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * 32-bit FNV-1a string hash.
 * Converts an arbitrary seed string (e.g. "nobel-physics:2026-11-24") into an unsigned 32-bit integer.
 */
export function fnv1aHash(input: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 deterministic PRNG returning a float in [0, 1).
 */
export function createMulberry32(seed: number): PRNG {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a deterministic PRNG from a string seed (or numeric seed).
 */
export function createSeededRng(seed: string | number): PRNG {
  const numericSeed = typeof seed === 'number' ? seed >>> 0 : fnv1aHash(seed);
  return createMulberry32(numericSeed);
}

/**
 * Formats a Daily Challenge seed string using UTC date ("deckId:YYYY-MM-DD").
 */
export function formatDailySeed(deckId: string, date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${deckId}:${year}-${month}-${day}`;
}

/**
 * Pure Fisher-Yates shuffle. Does not mutate the input array.
 */
export function shuffle<T>(items: readonly T[], rng: PRNG): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}