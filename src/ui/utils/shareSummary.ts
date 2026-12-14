import type { DeckIndex } from '../../engine/graph';
import type { Board, GameState } from '../../engine/types';

export function buildEmojiBoardGrid(
  board: Board,
  deckIndex: DeckIndex,
): string {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let y = 0; y < board.length; y++) {
    for (let x = 0; x < board[y].length; x++) {
      if (board[y][x].cardId !== null) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minX > maxX || minY > maxY) {
    return '⬜';
  }

  const rows: string[] = [];
  for (let y = minY; y <= maxY; y++) {
    let line = '';
    for (let x = minX; x <= maxX; x++) {
      const cell = board[y][x];
      if (!cell.cardId) {
        line += '⬜';
        continue;
      }
      if (cell.bonus === 'START') {
        line += '⚛️';
        continue;
      }
      const card = deckIndex.cardsById.get(cell.cardId);
      line += card ? (deckIndex.cardTypes[card.type]?.emoji ?? '🟨') : '🟨';
    }
    rows.push(line);
  }

  return rows.join('\n');
}

export function buildShareSummary(
  game: GameState,
  deckIndex: DeckIndex,
): string {
  const dailyDate = game.seed.includes(':')
    ? game.seed.split(':')[1]
    : game.seed;
  const header =
    game.mode === 'daily'
      ? `Фактологический Скраббл — Челлендж дня (${dailyDate})`
      : `Фактологический Скраббл — ${deckIndex.deckTitle}`;

const totalLinks = game.linkHistory.length;
  const livesHearts =
    game.lives > 0 ? '♥'.repeat(game.lives) : '0 ♥';

  const grid = buildEmojiBoardGrid(game.board, deckIndex);
  const legendItems = Object.values(deckIndex.cardTypes)
    .map((cfg) => `${cfg.emoji} ${cfg.label.toLowerCase()}`)
    .join(' · ');

  return [
    header,
    `Колода: ${deckIndex.deckTitle}`,
    `Очки: ${game.score} | Ходов: ${game.turn} | Связей: ${totalLinks} | Жизни: ${livesHearts}`,
    '',
    grid,
    '',
    `⚛️ старт · ${legendItems}`,
  ].join('\n');
}