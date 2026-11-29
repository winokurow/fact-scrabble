import type { BonusCellType, MatchedLink } from './types';

export const LINK_WEIGHT_SCALE = 2;
export const SWAP_CARD_PENALTY = -3;
export const HINT_PENALTY = -5;

const COMBO_MULTIPLIERS: Readonly<Record<number, number>> = {
  1: 1.0,
  2: 1.5,
  3: 2.2,
  4: 3.0,
};

export interface CellModifiers {
  readonly cellLinkMultiplier: number;
  readonly cellTurnMultiplier: number;
  readonly cellFlatBonus: number;
}

/**
 * Returns combo multiplier M_combo(k) for k matched orthogonal neighbors (1..4).
 */
export function getComboMultiplier(matchedNeighborsCount: number): number {
  if (matchedNeighborsCount <= 0) return 0;
  return COMBO_MULTIPLIERS[matchedNeighborsCount] ?? 3.0;
}

/**
 * Maps a board cell bonus type to numeric score modifiers.
 */
export function getCellModifiers(bonus: BonusCellType): CellModifiers {
  switch (bonus) {
    case 'DOUBLE_LINK':
      return { cellLinkMultiplier: 2, cellTurnMultiplier: 1, cellFlatBonus: 0 };
    case 'DOUBLE_TURN':
      return { cellLinkMultiplier: 1, cellTurnMultiplier: 2, cellFlatBonus: 0 };
    case 'BONUS_POINTS':
      return { cellLinkMultiplier: 1, cellTurnMultiplier: 1, cellFlatBonus: 5 };
    case 'NORMAL':
    case 'START':
      return { cellLinkMultiplier: 1, cellTurnMultiplier: 1, cellFlatBonus: 0 };
  }
}

/**
 * Pure turn score formula per docs/01-game-design.md:
 * linksPoints = sum(link.weight * 2 for link in matchedLinks) * cellLinkMultiplier
 * turnScore = Math.round((basePoints + linksPoints) * comboMultiplier(k) * cellTurnMultiplier) + cellFlatBonus
 */
export function calculateTurnScore(
  basePoints: number,
  matchedLinks: readonly MatchedLink[],
  bonus: BonusCellType,
): number {
  const k = matchedLinks.length;
  if (k === 0) return 0;

  const { cellLinkMultiplier, cellTurnMultiplier, cellFlatBonus } =
    getCellModifiers(bonus);

  const rawLinksPoints = matchedLinks.reduce(
    (sum, link) => sum + link.weight * LINK_WEIGHT_SCALE,
    0,
  );
  const linksPoints = rawLinksPoints * cellLinkMultiplier;
  const combo = getComboMultiplier(k);

  return (
    Math.round((basePoints + linksPoints) * combo * cellTurnMultiplier) +
    cellFlatBonus
  );
}