import { useState } from 'react';
import type { Board, Position } from '../../engine/types';
import type { DeckIndex } from '../../engine/graph';
import { BoardCell } from './BoardCell';

interface BoardGridProps {
  readonly board: Board;
  readonly deckIndex: DeckIndex;
  readonly availableCells: readonly Position[];
  readonly hintPos: Position | null;
  readonly latestPos: Position | null;
  readonly onCellClick: (pos: Position) => void;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.45;
const ZOOM_STEP = 0.15;

export function BoardGrid({
  board,
  deckIndex,
  availableCells,
  hintPos,
  latestPos,
  onCellClick,
}: BoardGridProps) {
  const [zoom, setZoom] = useState<number>(1);

  const targetKeys = new Set(availableCells.map((p) => `${p.x},${p.y}`));

  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))));
  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  const zoomReset = () => setZoom(1);

  return (
    <section className="board-wrapper" aria-label="Игровое поле 11 на 11">
      <div className="board-toolbar">
        <span className="board-hint-text">
          Нажмите на карту в руке, затем на подсвеченную соседнюю клетку
        </span>
        <div className="zoom-controls">
          <button type="button" onClick={zoomOut} aria-label="Уменьшить масштаб">
            −
          </button>
          <button type="button" onClick={zoomReset} aria-label="Сбросить масштаб">
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" onClick={zoomIn} aria-label="Увеличить масштаб">
            +
          </button>
        </div>
      </div>

      <div className="board-scroll-area">
        <div
          className="board-grid"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          {board.map((row) =>
            row.map((cell) => {
              const key = `${cell.x},${cell.y}`;
              const card = cell.cardId
                ? deckIndex.cardsById.get(cell.cardId)
                : undefined;
              const isHint =
                hintPos !== null && hintPos.x === cell.x && hintPos.y === cell.y;
              const isLatest =
                latestPos !== null &&
                latestPos.x === cell.x &&
                latestPos.y === cell.y;

              return (
                <BoardCell
                  key={key}
                  cell={cell}
                  card={card}
                  isAvailableTarget={targetKeys.has(key)}
                  isHintTarget={isHint}
                  isLatestMove={isLatest}
                  onCellClick={(x, y) => onCellClick({ x, y })}
                />
              );
            }),
          )}
        </div>
      </div>
    </section>
  );
}