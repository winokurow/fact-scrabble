import { describe, expect, it } from 'vitest';
import { initGame, placeCard } from '../../engine/game';
import { buildDeckIndex } from '../../engine/graph';
import type { Card, Deck } from '../../engine/types';
import { buildEmojiBoardGrid, buildShareSummary } from '../utils/shareSummary';

const cards: Card[] = [
  {
    id: 'person_einstein',
    title: 'Альберт Эйнштейн',
    type: 'person',
    basePoints: 2,
    rarity: 'common',
    description: 'Физик-теоретик.',
    attributes: { year: 1921, countries: ['Германия'], fields: ['Квантовая механика'] },
  },
  {
    id: 'disc_photoelectric',
    title: 'Фотоэффект',
    type: 'discovery',
    basePoints: 4,
    rarity: 'uncommon',
    description: 'Выбивание электронов светом.',
    attributes: { year: 1921, countries: [], fields: ['Квантовая механика'] },
  },
  {
    id: 'bridge_solvay',
    title: 'Сольвеевский конгресс',
    type: 'bridge',
    basePoints: 5,
    rarity: 'uncommon',
    description: 'Конференция 1927 года.',
    attributes: { year: 1927, countries: ['Бельгия'], fields: ['Квантовая механика'] },
  },
];

const deck: Deck = {
  meta: { id: 'nobel-physics', title: 'Физика', version: '1.0.0', language: 'ru' },
  cards,
  edges: [
    {
      source: 'person_einstein',
      target: 'disc_photoelectric',
      type: 'discovery',
      weight: 2.5,
      fact: 'Объяснение фотоэффекта.',
    },
    {
      source: 'person_einstein',
      target: 'bridge_solvay',
      type: 'institution',
      weight: 1.8,
      fact: 'Участник конгресса.',
    },
  ],
};

describe('shareSummary utility', () => {
  const index = buildDeckIndex(deck);

  it('renders cropped emoji grid with distinct emojis per card type and center atom', () => {
    let state = initGame(index, 'nobel-physics:2026-11-26', 'daily');
    state = {
      ...state,
      hand: ['disc_photoelectric', 'bridge_solvay'],
      drawPile: [],
    };

    // Place discovery to the right (6, 5) and bridge below center (5, 6)
    const r1 = placeCard(state, index, 'disc_photoelectric', { x: 6, y: 5 });
    const r2 = placeCard(r1.nextState, index, 'bridge_solvay', { x: 5, y: 6 });
    const grid = buildEmojiBoardGrid(r2.nextState.board, index);

    expect(grid).toBe('⚛️🟩\n🟧⬜');
  });

  it('formats complete Wordle-style daily summary with score, turns, links, and lives', () => {
    const state = initGame(index, 'nobel-physics:2026-11-26', 'daily');
    const summary = buildShareSummary(state, index);

    expect(summary).toContain('Фактологический Скраббл — Челлендж дня (2026-11-26)');
    expect(summary).toContain('Очки: 0 | Ходов: 0 | Связей: 0 | Жизни: ♥♥♥');
    expect(summary).toContain('⚛️');
  });
});