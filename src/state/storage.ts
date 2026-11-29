import type { ComputedLinkType, ExplicitLinkType, GameMode } from '../engine/types';

const STORAGE_KEY = 'fact_scrabble_progress_v1';

export interface DiscoveredFactRecord {
  readonly pairKey: string;
  readonly cardAId: string;
  readonly cardBId: string;
  readonly linkType: ExplicitLinkType | ComputedLinkType;
  readonly source: 'explicit' | 'computed';
  readonly fact: string;
  readonly discoveredAt: string;
}

export interface DailyCompletionRecord {
  readonly dateUtc: string; // YYYY-MM-DD
  readonly score: number;
  readonly won: boolean;
  readonly turns: number;
}

export interface PlayerProgress {
  readonly highScoreStandard: number;
  readonly highScoreDaily: number;
  readonly currentDailyStreak: number;
  readonly bestDailyStreak: number;
  readonly lastDailyDateUtc: string | null;
  readonly dailyHistory: Readonly<Record<string, DailyCompletionRecord>>;
  readonly discoveredFacts: Readonly<Record<string, DiscoveredFactRecord>>;
}

const EMPTY_PROGRESS: PlayerProgress = {
  highScoreStandard: 0,
  highScoreDaily: 0,
  currentDailyStreak: 0,
  bestDailyStreak: 0,
  lastDailyDateUtc: null,
  dailyHistory: {},
  discoveredFacts: {},
};

export function makeFactPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

export function getUtcDateString(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousUtcDateString(dateUtc: string): string {
  const [y, m, d] = dateUtc.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getUtcDateString(dt);
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return EMPTY_PROGRESS;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...EMPTY_PROGRESS,
      ...parsed,
      dailyHistory: parsed.dailyHistory ?? {},
      discoveredFacts: parsed.discoveredFacts ?? {},
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function recordDiscoveredFacts(
  progress: PlayerProgress,
  placedCardId: string,
  links: ReadonlyArray<{
    readonly neighborCardId: string;
    readonly linkType: ExplicitLinkType | ComputedLinkType;
    readonly source: 'explicit' | 'computed';
    readonly fact: string;
  }>,
  nowIso: string = new Date().toISOString(),
): PlayerProgress {
  if (links.length === 0) return progress;

  let changed = false;
  const nextFacts: Record<string, DiscoveredFactRecord> = {
    ...progress.discoveredFacts,
  };

  for (const link of links) {
    const pairKey = makeFactPairKey(placedCardId, link.neighborCardId);
    const existing = nextFacts[pairKey];
    // Upgrade computed fact to explicit if discovered later, or add new entry
    if (!existing || (existing.source === 'computed' && link.source === 'explicit')) {
      nextFacts[pairKey] = {
        pairKey,
        cardAId: placedCardId,
        cardBId: link.neighborCardId,
        linkType: link.linkType,
        source: link.source,
        fact: link.fact,
        discoveredAt: nowIso,
      };
      changed = true;
    }
  }

  if (!changed) return progress;
  const updated: PlayerProgress = {
    ...progress,
    discoveredFacts: nextFacts,
  };
  saveProgress(updated);
  return updated;
}

export function recordGameCompletion(
  progress: PlayerProgress,
  params: {
    readonly mode: GameMode;
    readonly seed: string;
    readonly score: number;
    readonly won: boolean;
    readonly turns: number;
  },
): PlayerProgress {
  const { mode, seed, score, won, turns } = params;

  if (mode === 'standard') {
    const nextHigh = Math.max(progress.highScoreStandard, score);
    if (nextHigh === progress.highScoreStandard) return progress;
    const updated: PlayerProgress = {
      ...progress,
      highScoreStandard: nextHigh,
    };
    saveProgress(updated);
    return updated;
  }

  // Extract YYYY-MM-DD from seed ("deckId:YYYY-MM-DD")
  const dateUtc = seed.split(':')[1] ?? getUtcDateString();
  const prevRecord = progress.dailyHistory[dateUtc];
  const bestForDay = prevRecord ? Math.max(prevRecord.score, score) : score;

  const nextDailyHistory: Record<string, DailyCompletionRecord> = {
    ...progress.dailyHistory,
    [dateUtc]: {
      dateUtc,
      score: bestForDay,
      won: Boolean(prevRecord?.won || won),
      turns: prevRecord ? Math.max(prevRecord.turns, turns) : turns,
    },
  };

  let nextStreak = progress.currentDailyStreak;
  let nextLastDate = progress.lastDailyDateUtc;

  if (progress.lastDailyDateUtc !== dateUtc) {
    const yesterdayUtc = getPreviousUtcDateString(dateUtc);
    nextStreak =
      progress.lastDailyDateUtc === yesterdayUtc
        ? progress.currentDailyStreak + 1
        : 1;
    nextLastDate = dateUtc;
  }

  const updated: PlayerProgress = {
    ...progress,
    highScoreDaily: Math.max(progress.highScoreDaily, score),
    currentDailyStreak: nextStreak,
    bestDailyStreak: Math.max(progress.bestDailyStreak, nextStreak),
    lastDailyDateUtc: nextLastDate,
    dailyHistory: nextDailyHistory,
  };

  saveProgress(updated);
  return updated;
}