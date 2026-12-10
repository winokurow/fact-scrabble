import { describe, expect, it } from 'vitest';
import { finishGame, initGame, placeCard, swapCard, useHint } from '../game';
import { buildDeckIndex } from '../graph';
import type { Card, Deck } from '../types';
import { BOARD_CENTER, createBoard, getCell } from '../board';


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
    id: 'person_planck',
    title: 'Макс Планк',
    type: 'person',
    basePoints: 3,
    rarity: 'common',
    description: 'Основоположник квантовой теории.',
    attributes: { year: 1918, countries: ['Германия'], fields: ['Квантовая механика'] },
  },
  {
    id: 'person_bohr',
    title: 'Нильс Бор',
    type: 'person',
    basePoints: 3,
    rarity: 'common',
    description: 'Модель атома.',
    attributes: { year: 1922, countries: ['Дания'], fields: ['Квантовая механика'] },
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
  {
    id: 'person_isolated',
    title: 'Изолированный физик',
    type: 'person',
    basePoints: 8,
    rarity: 'rare',
    description: 'Нет связей с остальными картами.',
    attributes: { year: 2099, countries: ['Антарктида'], fields: ['Нет'] },
  },
  {
    id: 'person_spare',
    title: 'Запасной физик',
    type: 'person',
    basePoints: 3,
    rarity: 'common',
    description: 'Карта в колоде добора.',
    attributes: { year: 1932, countries: ['Германия'], fields: ['Квантовая механика'] },
  },
];

const deck: Deck = {
  meta: {
    id: 'test-physics',
    title: 'Test Physics',
    version: '1.0.0',
    language: 'ru',
  },
  cards,
  edges: [
    {
      source: 'person_einstein',
      target: 'disc_photoelectric',
      type: 'discovery',
      weight: 2.5,
      fact: 'Эйнштейн объяснил фотоэффект.',
    },
    {
      source: 'person_einstein',
      target: 'person_planck',
      type: 'influence',
      weight: 2.0,
      fact: 'Эйнштейн развил гипотезу Планка.',
    },
    {
      source: 'person_einstein',
      target: 'person_bohr',
      type: 'influence',
      weight: 2.0,
      fact: 'Дебаты Бора и Эйнштейна.',
    },
    {
      source: 'person_einstein',
      target: 'bridge_solvay',
      type: 'institution',
      weight: 1.8,
      fact: 'Участник конгресса 1927 года.',
    },
  ],
};

describe('game state machine', () => {
  const index = buildDeckIndex(deck);

  it('initializes deterministically with hub start card at (5,5), 5 cards in hand, and 3 lives', () => {
    const stateA = initGame(index, 'test-physics:2026-11-25', 'daily');
    const stateB = initGame(index, 'test-physics:2026-11-25', 'daily');

    expect(stateA).toEqual(stateB);
    expect(getCell(stateA.board, BOARD_CENTER)?.cardId).toBe('person_einstein');
    expect(stateA.hand).toHaveLength(5);
    expect(stateA.drawPile).toHaveLength(1);
    expect(stateA.lives).toBe(3);
    expect(stateA.status).toBe('IN_PROGRESS');
  });

  it('places a valid card, awards score, records history, and draws replacement', () => {
    let state = initGame(index, 'seed-1');
    // Force deterministic hand containing disc_photoelectric and person_isolated
    state = {
      ...state,
      board: createBoard('person_einstein'),
      hand: [
        'disc_photoelectric',
        'person_isolated',
        'person_planck',
        'person_bohr',
        'bridge_solvay',
      ],
      drawPile: ['person_spare'],
    };

    const res = placeCard(state, index, 'disc_photoelectric', { x: 6, y: 5 });

    expect(res.valid).toBe(true);
    expect(res.matchedLinks).toHaveLength(1);
    // basePoints=4, weight=2.5 -> 4 + 2.5*2 = 9
    expect(res.scoreDelta).toBe(9);
    expect(res.nextState.score).toBe(9);
    expect(res.nextState.turn).toBe(1);
    expect(res.nextState.streak).toBe(1);
    expect(getCell(res.nextState.board, { x: 6, y: 5 })?.cardId).toBe('disc_photoelectric');
    expect(res.nextState.hand).toContain('person_spare');
    expect(res.nextState.hand).not.toContain('disc_photoelectric');
    expect(res.nextState.linkHistory).toHaveLength(1);
  });

  it('protects first mistake on turn 0 with shield, then deducts lives until DEFEAT', () => {
    let state = initGame(index, 'seed-1');
    state = {
      ...state,
      board: createBoard('person_einstein'),
      hand: [
        'person_isolated',
        'person_planck',
        'person_bohr',
        'disc_photoelectric',
        'bridge_solvay',
      ],
    };

    // 0-й промах на стартовом ходу: срабатывает щит новичка, жизни сохраняются
    const shielded = placeCard(state, index, 'person_isolated', { x: 6, y: 5 });
    expect(shielded.valid).toBe(false);
    expect(shielded.reason).toBe('NO_VALID_LINKS');
    expect(shielded.firstTurnProtected).toBe(true);
    expect(shielded.checkedNeighborIds).toEqual(['person_einstein']);
    expect(shielded.nextState.lives).toBe(3);
    expect(shielded.nextState.firstTurnShieldUsed).toBe(true);

    // Повторный промах уже снимает жизнь (3 -> 2 -> 1 -> 0)
    const fail1 = placeCard(shielded.nextState, index, 'person_isolated', { x: 6, y: 5 });
    expect(fail1.firstTurnProtected).toBe(false);
    expect(fail1.nextState.lives).toBe(2);

    const fail2 = placeCard(fail1.nextState, index, 'person_isolated', { x: 6, y: 5 });
    expect(fail2.nextState.lives).toBe(1);

    const fail3 = placeCard(fail2.nextState, index, 'person_isolated', { x: 6, y: 5 });
    expect(fail3.nextState.lives).toBe(0);
    expect(fail3.nextState.status).toBe('DEFEAT');
  });
  
  it('rejects out-of-bounds, occupied, and non-adjacent cells without burning lives', () => {
    const state = initGame(index, 'seed-1');
    const cardId = state.hand[0];

    const outRes = placeCard(state, index, cardId, { x: -1, y: 5 });
    expect(outRes.reason).toBe('OUT_OF_BOUNDS');
    expect(outRes.nextState.lives).toBe(3);

    const occRes = placeCard(state, index, cardId, BOARD_CENTER);
    expect(occRes.reason).toBe('CELL_OCCUPIED');
    expect(occRes.nextState.lives).toBe(3);

    const nonAdjRes = placeCard(state, index, cardId, { x: 0, y: 0 });
    expect(nonAdjRes.reason).toBe('NOT_ADJACENT');
    expect(nonAdjRes.nextState.lives).toBe(3);
  });

  it('swaps a card for -3 points without losing lives and provides 1-time hint for -5 points', () => {
    let state = initGame(index, 'seed-1');
    state = {
      ...state,
      score: 10,
      hand: ['person_isolated', 'person_planck', 'person_bohr', 'bridge_solvay', 'disc_photoelectric'],
      drawPile: ['person_spare'],
    };

    const swapRes = swapCard(state, 'person_isolated');
    expect(swapRes.valid).toBe(true);
    expect(swapRes.scoreDelta).toBe(-3);
    expect(swapRes.nextState.score).toBe(7);
    expect(swapRes.nextState.lives).toBe(3);
    expect(swapRes.nextState.hand).toContain('person_spare');
    expect(swapRes.nextState.discardPile).toEqual(['person_isolated']);

    const hintRes = useHint(swapRes.nextState, index, 'person_planck');
    expect(hintRes.available).toBe(true);
    expect(hintRes.scoreDelta).toBe(-5);
    expect(hintRes.nextState.score).toBe(2);
    expect(hintRes.suggestedPos).toBeDefined();

    // Second hint in same game is blocked
    const secondHint = useHint(hintRes.nextState, index, 'person_planck');
    expect(secondHint.available).toBe(false);
    expect(secondHint.reason).toBe('HINT_ALREADY_USED');

    // Voluntary finish
    const finished = finishGame(hintRes.nextState);
    expect(finished.status).toBe('VICTORY');
  });
});