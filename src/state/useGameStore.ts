import { create } from 'zustand';
import { getAdjacentEmptyCells } from '../engine/board';
import { getDeckIndexById, getDefaultDeckIndex } from '../data/deckLoader';
import {
  finishGame,
  initGame,
  placeCard,
  swapCard,
  useHint,
} from '../engine/game';
import type { DeckIndex } from '../engine/graph';
import { formatDailySeed } from '../engine/prng';
import type {
  GameMode,
  GameState,
  MatchedLink,
  PlaceCardRejectReason,
  Position,
} from '../engine/types';
import {
  loadProgress,
  recordDiscoveredFacts,
  recordGameCompletion,
  type PlayerProgress,
} from './storage';
import {
  clearChallengeParamsFromUrl,
  parseChallengeParams,
} from '../ui/utils/challengeUrl';

export interface LastTurnPopup {
  readonly turn: number;
  readonly placedCardId: string;
  readonly scoreDelta: number;
  readonly links: readonly MatchedLink[];
}

export interface FeedbackBanner {
  readonly type: 'error' | 'info';
  readonly message: string;
}

interface GameStoreState {
  readonly deckIndex: DeckIndex;
  readonly game: GameState;
  readonly progress: PlayerProgress;
  readonly selectedCardId: string | null;
  readonly validPlacementCells: readonly Position[];
  readonly hintPos: Position | null;
  readonly lastTurnPopup: LastTurnPopup | null;
  readonly feedback: FeedbackBanner | null;
  readonly isEncyclopediaOpen: boolean;
  readonly inspectedCardId: string | null;
  readonly awaitingHandoff: boolean;

  confirmHandoff: () => void;
  inspectCard: (cardId: string | null) => void;
  startNewGame: (mode?: GameMode) => void;
  selectCard: (cardId: string | null) => void;
  placeSelectedCard: (pos: Position) => void;
  swapSelectedCard: () => void;
  requestHint: () => void;
  voluntaryFinish: () => void;
  dismissTurnPopup: () => void;
  clearFeedback: () => void;
  setEncyclopediaOpen: (open: boolean) => void;
  selectDeck: (deckId: string) => void;
}

function createRandomSeed(): string {
  const code = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString(36).slice(-2);
  return `challenge-${code}${suffix}`;
}

function didHotseatPlayerSwitch(prev: GameState, next: GameState): boolean {
  return Boolean(
    prev.hotseat &&
      next.hotseat &&
      next.status === 'IN_PROGRESS' &&
      prev.hotseat.activePlayerIndex !== next.hotseat.activePlayerIndex,
  );
}

function formatRejectMessage(
  reason?: PlaceCardRejectReason,
  neighborTitles: readonly string[] = [],
  firstTurnProtected = false,
): string {
  switch (reason) {
    case 'NO_VALID_LINKS': {
      const neighborsPart =
        neighborTitles.length > 0
          ? `Нет общих связей с соседями: ${neighborTitles.join(', ')}.`
          : 'Связь не найдена.';
      if (firstTurnProtected) {
        return `Щит новичка: ${neighborsPart} Карта возвращена в руку, жизнь сохранена — попробуйте другую карту или посмотрите «? Правила».`;
      }
      return `${neighborsPart} Карта возвращена в руку, потеряна 1 жизнь.`;
    }
    case 'NOT_ADJACENT':
      return 'Карту можно выложить только рядом с уже выложенной картой.';
    case 'CELL_OCCUPIED':
      return 'Эта клетка уже занята.';
    case 'OUT_OF_BOUNDS':
      return 'Координаты за пределами поля.';
    case 'CARD_NOT_IN_HAND':
      return 'Сначала выберите карту из руки.';
    case 'GAME_OVER':
      return 'Партия уже завершена.';
    default:
      return 'Недопустимый ход.';
  }
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const challenge = parseChallengeParams();
  const deckIndex = challenge
    ? getDeckIndexById(challenge.deckId)
    : getDefaultDeckIndex();
  const initialSeed = challenge ? challenge.seed : createRandomSeed();
  const initialGame = initGame(deckIndex, initialSeed, 'standard');

  return {
    deckIndex,
    game: initialGame,
    progress: loadProgress(),
    selectedCardId: null,
    inspectedCardId: null,
    validPlacementCells: [],
    hintPos: null,
    lastTurnPopup: null,
    feedback: challenge
      ? {
          type: 'info',
          message: `Вызов принят! Колода «${deckIndex.deckTitle}», расклад ${challenge.seed}.`,
        }
      : null,
    isEncyclopediaOpen: false,
    awaitingHandoff: false,

    confirmHandoff: () => set({ awaitingHandoff: false }),

    startNewGame: (mode = 'standard') => {
      clearChallengeParamsFromUrl();
      const { deckIndex: idx } = get();
      const seed =
        mode === 'daily'
          ? formatDailySeed(idx.deckId)
          : createRandomSeed();
      const nextGame = initGame(idx, seed, mode);
      set({
        game: nextGame,
        selectedCardId: null,
        inspectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        lastTurnPopup: null,
        feedback: null,
        awaitingHandoff: false,
      });
    },

    selectDeck: (deckId) => {
      const { deckIndex: currentIdx, game } = get();
      if (deckId === currentIdx.deckId) return;

      if (
        game.status === 'IN_PROGRESS' &&
        game.turn > 0 &&
        !window.confirm('Текущая партия будет сброшена. Переключить колоду?')
      ) {
        return;
      }

      clearChallengeParamsFromUrl();
      const nextIdx = getDeckIndexById(deckId);
      const seed =
        game.mode === 'daily'
          ? formatDailySeed(nextIdx.deckId)
          : createRandomSeed();
      const nextGame = initGame(nextIdx, seed, game.mode);

      set({
        deckIndex: nextIdx,
        game: nextGame,
        selectedCardId: null,
        inspectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        lastTurnPopup: null,
        feedback: null,
        awaitingHandoff: false,
      });
    },

    selectCard: (cardId) => {
      const { game, selectedCardId, awaitingHandoff } = get();
      if (game.status !== 'IN_PROGRESS' || awaitingHandoff) return;

      const nextSelected = cardId === selectedCardId ? null : cardId;
      const cells =
        nextSelected !== null ? getAdjacentEmptyCells(game.board) : [];

      set({
        selectedCardId: nextSelected,
        inspectedCardId: null,
        validPlacementCells: cells,
        hintPos: null,
        feedback: null,
      });
    },

    placeSelectedCard: (pos) => {
      const { game, deckIndex: idx, selectedCardId, progress, awaitingHandoff } =
        get();
      if (awaitingHandoff) return;

      if (!selectedCardId) {
        set({
          feedback: {
            type: 'info',
            message:
              'Выберите карту в руке, затем нажмите на свободную соседнюю клетку.',
          },
        });
        return;
      }

      const result = placeCard(game, idx, selectedCardId, pos);
      const playerSwitched = didHotseatPlayerSwitch(game, result.nextState);

      if (!result.valid) {
        const isDefeat = result.nextState.status === 'DEFEAT';
        const isShielded = Boolean(result.firstTurnProtected);
        const neighborTitles = (result.checkedNeighborIds ?? []).map(
          (id) => idx.cardsById.get(id)?.title ?? id,
        );
        const nextProgress =
          isDefeat && result.nextState.mode !== 'hotseat'
            ? recordGameCompletion(progress, {
                mode: result.nextState.mode,
                seed: result.nextState.seed,
                score: result.nextState.score,
                won: false,
                turns: result.nextState.turn,
              })
            : progress;

        const clearSelection = isDefeat || playerSwitched;

        set({
          game: result.nextState,
          progress: nextProgress,
          selectedCardId: clearSelection ? null : selectedCardId,
          inspectedCardId: null,
          validPlacementCells: clearSelection
            ? []
            : getAdjacentEmptyCells(result.nextState.board),
          awaitingHandoff: playerSwitched,
          feedback: {
            type: 'error',
            message: formatRejectMessage(
              result.reason,
              neighborTitles,
              isShielded,
            ),
          },
        });
        return;
      }

      let nextProgress = recordDiscoveredFacts(
        progress,
        selectedCardId,
        result.matchedLinks,
      );

      if (
        result.nextState.status === 'VICTORY' &&
        result.nextState.mode !== 'hotseat'
      ) {
        nextProgress = recordGameCompletion(nextProgress, {
          mode: result.nextState.mode,
          seed: result.nextState.seed,
          score: result.nextState.score,
          won: true,
          turns: result.nextState.turn,
        });
      }

      set({
        game: result.nextState,
        progress: nextProgress,
        selectedCardId: null,
        inspectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        feedback: null,
        awaitingHandoff: playerSwitched,
        lastTurnPopup: {
          turn: result.nextState.turn,
          placedCardId: selectedCardId,
          scoreDelta: result.scoreDelta,
          links: result.matchedLinks,
        },
      });
    },

    swapSelectedCard: () => {
      const { game, selectedCardId, awaitingHandoff } = get();
      if (awaitingHandoff) return;

      if (!selectedCardId) {
        set({
          feedback: {
            type: 'info',
            message: 'Выберите карту в руке для обмена (−3 очка).',
          },
        });
        return;
      }

      const res = swapCard(game, selectedCardId);
      if (!res.valid) {
        set({
          feedback: {
            type: 'error',
            message:
              res.reason === 'DRAW_PILE_EMPTY'
                ? 'Колода добора пуста — обмен невозможен.'
                : 'Не удалось обменять карту.',
          },
        });
        return;
      }

      const playerSwitched = didHotseatPlayerSwitch(game, res.nextState);

      set({
        game: res.nextState,
        selectedCardId: null,
        inspectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        awaitingHandoff: playerSwitched,
        feedback: {
          type: 'info',
          message: 'Карта заменена (−3 очка).',
        },
      });
    },

    requestHint: () => {
      const { game, deckIndex: idx, selectedCardId, awaitingHandoff } = get();
      if (awaitingHandoff) return;

      if (!selectedCardId) {
        set({
          feedback: {
            type: 'info',
            message:
              'Сначала выберите карту в руке, чтобы получить подсказку (−5 очков).',
          },
        });
        return;
      }

      const res = useHint(game, idx, selectedCardId);
      if (!res.available || !res.suggestedPos) {
        const msg =
          res.reason === 'HINT_ALREADY_USED'
            ? 'Подсказка уже использована в этой партии.'
            : res.reason === 'NO_VALID_MOVE'
              ? 'Для этой карты сейчас нет подходящих клеток — используйте обмен (−3 очка).'
              : 'Подсказка недоступна.';
        set({ feedback: { type: 'error', message: msg } });
        return;
      }

      set({
        game: res.nextState,
        hintPos: res.suggestedPos,
        feedback: {
          type: 'info',
          message: 'Подсказка: подходящая клетка отмечена маркером (−5 очков).',
        },
      });
    },

    voluntaryFinish: () => {
      const { game, progress } = get();
      const finished = finishGame(game);
      const nextProgress =
        finished.status === 'VICTORY' && finished.mode !== 'hotseat'
          ? recordGameCompletion(progress, {
              mode: finished.mode,
              seed: finished.seed,
              score: finished.score,
              won: true,
              turns: finished.turn,
            })
          : progress;

      set({
        game: finished,
        progress: nextProgress,
        selectedCardId: null,
        inspectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        awaitingHandoff: false,
      });
    },

    inspectCard: (cardId) => {
      const { inspectedCardId } = get();
      const nextInspected = cardId === inspectedCardId ? null : cardId;
      set({
        inspectedCardId: nextInspected,
        selectedCardId: null,
        validPlacementCells: [],
        hintPos: null,
        feedback: null,
      });
    },

    dismissTurnPopup: () => set({ lastTurnPopup: null }),
    clearFeedback: () => set({ feedback: null }),
    setEncyclopediaOpen: (open) => set({ isEncyclopediaOpen: open }),
  };
});