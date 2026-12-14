import { BOARD_CENTER, BOARD_SIZE } from '../../engine/board';
import type { DeckIndex } from '../../engine/graph';
import type { GameState } from '../../engine/types';

const EMPTY_CELL_EMOJI = '⬜';
const START_CENTER_EMOJI = '⚛️';

/**
 * Crops the 11x11 board to the minimal bounding box of placed cards
 * so the emoji grid does not wrap awkwardly on mobile messengers.
 */
export function buildEmojiBoardGrid(
  game: GameState,
  deckIndex: DeckIndex,
): string {
  const card = deckIndex.cardsById.get(cardId);
  rowStr += card ? (deckIndex.cardTypes[card.type]?.emoji ?? '🟨') : '🟨';
  let minX = BOARD_SIZE;
  let maxX = -1;
  let minY = BOARD_SIZE;
  let maxY = -1;

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (game.board[y][x].cardId !== null) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return START_CENTER_EMOJI;
  }

  const rows: string[] = [];
  for (let y = minY; y <= maxY; y++) {
    let rowStr = '';
    for (let x = minX; x <= maxX; x++) {
      const cardId = game.board[y][x].cardId;
      if (cardId === null) {
        rowStr += EMPTY_CELL_EMOJI;
      } else if (x === BOARD_CENTER.x && y === BOARD_CENTER.y) {
        rowStr += START_CENTER_EMOJI;
      } else {
        const card = deckIndex.cardsById.get(cardId);
        rowStr += card ? TYPE_EMOJI[card.type] : '🟨';
      }
    }
    rows.push(rowStr);
  }

  return rows.join('\n');
}

/**
 * Builds a Wordle-style shareable text summary for a finished solo game.
 */
export function buildShareSummary(
  game: GameState,
  deckIndex: DeckIndex,
): string {
  const legendItems = Object.values(deckIndex.cardTypes)
  .map((cfg) => `${cfg.emoji} ${cfg.label.toLowerCase()}`)
  .join(' · ');
  const modeLabel =
    game.mode === 'daily'
      ? `Челлендж дня (${game.seed.split(':')[1] ?? 'UTC'})`
      : 'Обычная партия';

  const statusEmoji = game.status === 'VICTORY' ? '🏆' : '💥';
  const hearts =
    '♥'.repeat(Math.max(0, game.lives)) +
    '♡'.repeat(Math.max(0, 3 - game.lives));

  const totalLinks = game.linkHistory.reduce(
    (sum, entry) => sum + entry.links.length,
    0,
  );

  const emojiGrid = buildEmojiBoardGrid(game, deckIndex);

  return [
    `Фактологический Скраббл — ${modeLabel} ${statusEmoji}`,
    `Очки: ${game.score} | Ходов: ${game.turn} | Связей: ${totalLinks} | Жизни: ${hearts}`,
    '',
    emojiGrid,
    '',
    `⚛️ старт · ${legendItems}`
  ].join('\n');
}