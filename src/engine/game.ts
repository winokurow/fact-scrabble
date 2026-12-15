import {
  createBoard,
  getAdjacentEmptyCells,
  getCell,
  getOccupiedOrthogonalNeighbors,
  isWithinBounds,
  setCellCard,
} from './board';
import { type DeckIndex, findLinkBetweenCards } from './graph';
import { createSeededRng, shuffle } from './prng';
import {
  HINT_PENALTY,
  SWAP_CARD_PENALTY,
  calculateTurnScore,
} from './scoring';
import type {
  GameMode,
  GameState,
  HotseatPlayer,
  LinkHistoryEntry,
  MatchedLink,
  PlaceCardResult,
  Position,
} from './types';

export const SESSION_CARD_LIMIT = 25;
export const HAND_SIZE = 5;
export const INITIAL_LIVES = 3;

export interface SwapCardResult {
  readonly valid: boolean;
  readonly reason?: 'GAME_OVER' | 'CARD_NOT_IN_HAND' | 'DRAW_PILE_EMPTY';
  readonly drawnCardId?: string;
  readonly scoreDelta: number;
  readonly nextState: GameState;
}

export interface HintResult {
  readonly available: boolean;
  readonly reason?:
    | 'GAME_OVER'
    | 'HINT_ALREADY_USED'
    | 'CARD_NOT_IN_HAND'
    | 'NO_VALID_MOVE';
  readonly suggestedPos?: Position;
  readonly scoreDelta: number;
  readonly nextState: GameState;
}

function syncHotseatActivePlayer(state: GameState): GameState {
  if (!state.hotseat) return state;

  const idx = state.hotseat.activePlayerIndex;
  const current = state.hotseat.players[idx];
  const updated: HotseatPlayer = {
    ...current,
    score: state.score,
    lives: state.lives,
    hand: state.hand,
    streak: state.streak,
    hintUsed: state.hintUsed,
    firstTurnShieldUsed: state.firstTurnShieldUsed,
  };

  const players: readonly [HotseatPlayer, HotseatPlayer] =
    idx === 0
      ? [updated, state.hotseat.players[1]]
      : [state.hotseat.players[0], updated];

  return {
    ...state,
    hotseat: { ...state.hotseat, players },
  };
}

function advanceHotseatTurn(state: GameState): GameState {
  const synced = syncHotseatActivePlayer(state);
  if (!synced.hotseat || synced.status !== 'IN_PROGRESS') {
    return synced;
  }

  const nextIdx: 0 | 1 = synced.hotseat.activePlayerIndex === 0 ? 1 : 0;
  const nextPlayer = synced.hotseat.players[nextIdx];

  if (nextPlayer.hand.length === 0 && synced.drawPile.length === 0) {
    return { ...synced, status: 'VICTORY' };
  }

  return {
    ...synced,
    score: nextPlayer.score,
    lives: nextPlayer.lives,
    hand: nextPlayer.hand,
    streak: nextPlayer.streak,
    hintUsed: nextPlayer.hintUsed,
    firstTurnShieldUsed: nextPlayer.firstTurnShieldUsed,
    hotseat: {
      ...synced.hotseat,
      activePlayerIndex: nextIdx,
    },
  };
}

/**
 * Selects a starting hub card from the top 20% highest-degree cards in the deck
 * to prevent turn-1 dead hands (validated via Monte Carlo in Stage 1).
 */
function pickHubStartCardId(index: DeckIndex, rng: () => number): string {
  const allCards = Array.from(index.cardsById.values());
  if (allCards.length === 0) {
    throw new Error('Cannot initialize game with an empty deck');
  }

  const sortedByDegree = [...allCards].sort(
    (a, b) =>
      (index.adjacency.get(b.id)?.size ?? 0) -
      (index.adjacency.get(a.id)?.size ?? 0),
  );

  const hubPoolSize = Math.max(1, Math.ceil(sortedByDegree.length * 0.2));
  const hubs = sortedByDegree.slice(0, hubPoolSize);
  const chosen = hubs[Math.floor(rng() * hubs.length)];
  return chosen.id;
}

/**
 * Initializes a deterministic solo or hotseat game session from a deck index and seed.
 */
export function initGame(
  index: DeckIndex,
  seed: string,
  mode: GameMode = 'standard',
): GameState {
  const rng = createSeededRng(seed);
  const startCardId = pickHubStartCardId(index, rng);

  const remainingIds = Array.from(index.cardsById.keys()).filter(
    (id) => id !== startCardId,
  );
  const shuffledRemaining = shuffle(remainingIds, rng);
  const sessionDeck = shuffledRemaining.slice(0, SESSION_CARD_LIMIT - 1);

  const hand = sessionDeck.slice(0, HAND_SIZE);
  const drawPile = sessionDeck.slice(HAND_SIZE);
  const board = createBoard(startCardId);

  const baseState: GameState = {
    mode,
    seed,
    deckId: index.deckId,
    board,
    hand,
    drawPile,
    discardPile: [],
    score: 0,
    lives: INITIAL_LIVES,
    turn: 0,
    streak: 0,
    hintUsed: false,
    firstTurnShieldUsed: false,
    status: hand.length === 0 ? 'VICTORY' : 'IN_PROGRESS',
    linkHistory: [],
  };

  if (mode === 'hotseat') {
    const p1Hand = sessionDeck.slice(0, HAND_SIZE);
    const p2Hand = sessionDeck.slice(HAND_SIZE, HAND_SIZE * 2);
    const hotseatDrawPile = sessionDeck.slice(HAND_SIZE * 2);

    const players: readonly [HotseatPlayer, HotseatPlayer] = [
      {
        id: 0,
        name: 'Игрок 1',
        score: 0,
        lives: INITIAL_LIVES,
        hand: p1Hand,
        streak: 0,
        hintUsed: false,
        firstTurnShieldUsed: false,
      },
      {
        id: 1,
        name: 'Игрок 2',
        score: 0,
        lives: INITIAL_LIVES,
        hand: p2Hand,
        streak: 0,
        hintUsed: false,
        firstTurnShieldUsed: false,
      },
    ];

    return {
      ...baseState,
      hand: p1Hand,
      drawPile: hotseatDrawPile,
      status: p1Hand.length === 0 ? 'VICTORY' : 'IN_PROGRESS',
      hotseat: { activePlayerIndex: 0, players },
    };
  }

  return baseState;
}

/**
 * Places a card from the player's hand onto `(pos.x, pos.y)`.
 * - Rejects geometrically invalid moves without changing game state.
 * - Deducts 1 life and resets streak if 0 valid links exist with orthogonal neighbors.
 * - Commits the card, calculates combo/bonus score, updates history, and draws 1 card on success.
 */
export function placeCard(
  state: GameState,
  index: DeckIndex,
  cardId: string,
  pos: Position,
): PlaceCardResult {
  if (state.status !== 'IN_PROGRESS') {
    return {
      valid: false,
      reason: 'GAME_OVER',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  if (!state.hand.includes(cardId)) {
    return {
      valid: false,
      reason: 'CARD_NOT_IN_HAND',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  if (!isWithinBounds(pos)) {
    return {
      valid: false,
      reason: 'OUT_OF_BOUNDS',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  const targetCell = getCell(state.board, pos);
  if (!targetCell || targetCell.cardId !== null) {
    return {
      valid: false,
      reason: 'CELL_OCCUPIED',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  const occupiedNeighbors = getOccupiedOrthogonalNeighbors(state.board, pos);
  if (occupiedNeighbors.length === 0) {
    return {
      valid: false,
      reason: 'NOT_ADJACENT',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  const matchedLinks: MatchedLink[] = [];
  for (const neighborCell of occupiedNeighbors) {
    if (neighborCell.cardId === null) continue;
    const link = findLinkBetweenCards(index, cardId, neighborCell.cardId);
    if (link) {
      matchedLinks.push({
        ...link,
        neighborPos: { x: neighborCell.x, y: neighborCell.y },
      });
    }
  }

  // Failed knowledge check: return card to hand, burn 1 life, reset streak
  if (matchedLinks.length === 0) {
    const checkedNeighborIds = occupiedNeighbors
      .map((cell) => cell.cardId)
      .filter((id): id is string => id !== null);

    const isFirstTurnForPlayer = state.hotseat
      ? state.turn < 2
      : state.turn === 0;
    const isShieldTriggered =
      isFirstTurnForPlayer && !state.firstTurnShieldUsed;
    const nextLives = isShieldTriggered
      ? state.lives
      : Math.max(0, state.lives - 1);

    const rawNextState: GameState = {
      ...state,
      lives: nextLives,
      streak: 0,
      firstTurnShieldUsed: state.firstTurnShieldUsed || isShieldTriggered,
      status: nextLives === 0 ? 'DEFEAT' : 'IN_PROGRESS',
    };

    const nextState = isShieldTriggered
      ? syncHotseatActivePlayer(rawNextState)
      : advanceHotseatTurn(rawNextState);

    return {
      valid: false,
      reason: 'NO_VALID_LINKS',
      checkedNeighborIds,
      firstTurnProtected: isShieldTriggered,
      matchedLinks: [],
      scoreDelta: 0,
      nextState,
    };
  }

  const card = index.cardsById.get(cardId);
  if (!card) {
    return {
      valid: false,
      reason: 'CARD_NOT_IN_HAND',
      matchedLinks: [],
      scoreDelta: 0,
      nextState: state,
    };
  }

  const scoreDelta = calculateTurnScore(
    card.basePoints,
    matchedLinks,
    targetCell.bonus,
  );
  const nextBoard = setCellCard(state.board, pos, cardId);
  const nextTurn = state.turn + 1;

  // Remove placed card and draw 1 replacement if available
  const remainingHand = state.hand.filter((id) => id !== cardId);
  const [drawnCard, ...nextDrawPile] = state.drawPile;
  const nextHand = drawnCard ? [...remainingHand, drawnCard] : remainingHand;

  const historyEntry: LinkHistoryEntry = {
    turn: nextTurn,
    placedCardId: cardId,
    placedPos: pos,
    links: matchedLinks,
    scoreDelta,
  };

  const isBoardFull = getAdjacentEmptyCells(nextBoard).length === 0;
  const isVictory = nextHand.length === 0 || isBoardFull;

  const rawNextState: GameState = {
    ...state,
    board: nextBoard,
    hand: nextHand,
    drawPile: nextDrawPile,
    score: state.score + scoreDelta,
    turn: nextTurn,
    streak: state.streak + 1,
    status: isVictory ? 'VICTORY' : 'IN_PROGRESS',
    linkHistory: [...state.linkHistory, historyEntry],
  };

  return {
    valid: true,
    matchedLinks,
    scoreDelta,
    nextState: advanceHotseatTurn(rawNextState),
  };
}

/**
 * Discards 1 selected card from hand and draws 1 replacement from drawPile for -3 points.
 * Does not consume a life. In hotseat mode, passes the turn to the next player.
 */
export function swapCard(state: GameState, cardId: string): SwapCardResult {
  if (state.status !== 'IN_PROGRESS') {
    return { valid: false, reason: 'GAME_OVER', scoreDelta: 0, nextState: state };
  }

  if (!state.hand.includes(cardId)) {
    return {
      valid: false,
      reason: 'CARD_NOT_IN_HAND',
      scoreDelta: 0,
      nextState: state,
    };
  }

  if (state.drawPile.length === 0) {
    return {
      valid: false,
      reason: 'DRAW_PILE_EMPTY',
      scoreDelta: 0,
      nextState: state,
    };
  }

  const [drawnCardId, ...nextDrawPile] = state.drawPile;
  const nextHand = state.hand.map((id) => (id === cardId ? drawnCardId : id));

  const rawNextState: GameState = {
    ...state,
    hand: nextHand,
    drawPile: nextDrawPile,
    discardPile: [...state.discardPile, cardId],
    score: state.score + SWAP_CARD_PENALTY,
  };

  return {
    valid: true,
    drawnCardId,
    scoreDelta: SWAP_CARD_PENALTY,
    nextState: advanceHotseatTurn(rawNextState),
  };
}

/**
 * Finds a valid board position for the selected card (1 use per game) for -5 points.
 */
export function useHint(
  state: GameState,
  index: DeckIndex,
  cardId: string,
): HintResult {
  if (state.status !== 'IN_PROGRESS') {
    return { available: false, reason: 'GAME_OVER', scoreDelta: 0, nextState: state };
  }

  if (state.hintUsed) {
    return {
      available: false,
      reason: 'HINT_ALREADY_USED',
      scoreDelta: 0,
      nextState: state,
    };
  }

  if (!state.hand.includes(cardId)) {
    return {
      available: false,
      reason: 'CARD_NOT_IN_HAND',
      scoreDelta: 0,
      nextState: state,
    };
  }

  const candidateCells = getAdjacentEmptyCells(state.board);
  let bestCell: Position | null = null;
  let bestLinksCount = 0;

  for (const cellPos of candidateCells) {
    const neighbors = getOccupiedOrthogonalNeighbors(state.board, cellPos);
    let linksCount = 0;
    for (const nb of neighbors) {
      if (nb.cardId && findLinkBetweenCards(index, cardId, nb.cardId)) {
        linksCount++;
      }
    }
    if (linksCount > bestLinksCount) {
      bestLinksCount = linksCount;
      bestCell = cellPos;
    }
  }

  if (!bestCell) {
    return {
      available: false,
      reason: 'NO_VALID_MOVE',
      scoreDelta: 0,
      nextState: state,
    };
  }

  const rawNextState: GameState = {
    ...state,
    score: state.score + HINT_PENALTY,
    hintUsed: true,
  };

  return {
    available: true,
    suggestedPos: bestCell,
    scoreDelta: HINT_PENALTY,
    nextState: syncHotseatActivePlayer(rawNextState),
  };
}

/**
 * Allows the player to voluntarily finish an in-progress session and lock in their score.
 */
export function finishGame(state: GameState): GameState {
  if (state.status !== 'IN_PROGRESS') return state;
  return syncHotseatActivePlayer({
    ...state,
    status: 'VICTORY',
  });
}