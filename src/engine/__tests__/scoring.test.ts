import { describe, expect, it } from 'vitest';
import { calculateTurnScore, getComboMultiplier } from '../scoring';
import type { MatchedLink } from '../types';

describe('scoring module', () => {
  it('reproduces the canonical example from docs/01-game-design.md (= 29 points)', () => {
    const links: MatchedLink[] = [
      {
        neighborCardId: 'disc_photoelectric',
        neighborPos: { x: 2, y: 1 },
        linkType: 'discovery',
        source: 'explicit',
        weight: 2.5,
        fact: 'Фотоэффект',
      },
      {
        neighborCardId: 'bridge_solvay_1927',
        neighborPos: { x: 1, y: 2 },
        linkType: 'institution',
        source: 'explicit',
        weight: 1.5,
        fact: 'Сольвеевский конгресс',
      },
    ];

    // basePoints = 3, DOUBLE_LINK (x2), k = 2 (combo x1.5)
    // linksPoints = (2.5*2 + 1.5*2) * 2 = 16
    // Math.round((3 + 16) * 1.5 * 1) + 0 = 29
    expect(calculateTurnScore(3, links, 'DOUBLE_LINK')).toBe(29);
  });

  it('applies DOUBLE_TURN, BONUS_POINTS, and 3x/4x combo multipliers accurately', () => {
    const singleLink: MatchedLink[] = [
      {
        neighborCardId: 'card_a',
        neighborPos: { x: 5, y: 5 },
        linkType: 'same_field',
        source: 'computed',
        weight: 1.0,
        fact: 'Физика',
      },
    ];

    // NORMAL: (4 + 2) * 1.0 = 6
    expect(calculateTurnScore(4, singleLink, 'NORMAL')).toBe(6);

    // DOUBLE_TURN: (4 + 2) * 1.0 * 2 = 12
    expect(calculateTurnScore(4, singleLink, 'DOUBLE_TURN')).toBe(12);

    // BONUS_POINTS: (4 + 2) * 1.0 + 5 = 11
    expect(calculateTurnScore(4, singleLink, 'BONUS_POINTS')).toBe(11);

    expect(getComboMultiplier(3)).toBe(2.2);
    expect(getComboMultiplier(4)).toBe(3.0);
    expect(calculateTurnScore(2, [], 'NORMAL')).toBe(0);
  });
});