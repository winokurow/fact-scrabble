import { buildDeckIndex, DeckIndex } from '../engine/graph';
import type { Deck } from '../engine/types';
import nobelPhysicsRaw from './decks/nobel-physics.json';

export const DEFAULT_DECK = nobelPhysicsRaw as unknown as Deck;

let cachedIndex: DeckIndex | null = null;

export function getDefaultDeckIndex(): DeckIndex {
  if (!cachedIndex) {
    cachedIndex = buildDeckIndex(DEFAULT_DECK);
  }
  return cachedIndex;
}