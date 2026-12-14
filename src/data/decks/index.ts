import type { Deck } from '../../engine/types';
import nobelPhysics from './nobel-physics.json';
import periodicTable from './periodic-table.json';

export const DECKS: readonly Deck[] = [
  nobelPhysics as Deck,
  periodicTable as Deck,
];

export const DEFAULT_DECK_ID = DECKS[0].meta.id;

export function getDeckById(deckId: string): Deck {
  return DECKS.find((d) => d.meta.id === deckId) ?? DECKS[0];
}