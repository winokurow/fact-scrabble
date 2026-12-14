import { buildDeckIndex, type DeckIndex } from '../engine/graph';
import type { Deck } from '../engine/types';
import nobelPhysics from './decks/nobel-physics.json';
import worldGeography from './decks/world-geography.json';
import greatInventions from './decks/great-inventions.json';
import periodicTable from './decks/periodic-table.json';

export const ALL_DECKS: readonly Deck[] = [
  nobelPhysics as Deck,
  worldGeography as Deck,
  greatInventions as Deck,
  periodicTable as Deck,
];

const indexCache = new Map<string, DeckIndex>();

export function getDeckIndexById(deckId: string): DeckIndex {
  const deck = ALL_DECKS.find((d) => d.meta.id === deckId) ?? ALL_DECKS[0];
  let cached = indexCache.get(deck.meta.id);
  if (!cached) {
    cached = buildDeckIndex(deck);
    indexCache.set(deck.meta.id, cached);
  }
  return cached;
}

export function getDefaultDeckIndex(): DeckIndex {
  return getDeckIndexById(ALL_DECKS[0].meta.id);
}