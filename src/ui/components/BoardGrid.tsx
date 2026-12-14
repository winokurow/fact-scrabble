import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeckIndex } from '../../engine/graph';
import type { Board, Position } from '../../engine/types';
import { BoardCell } from './BoardCell';

interface BoardGridProps {
  readonly board: Board;
  readonly deckIndex: DeckIndex;
  readonly availableCells: readonly Position[];
  readonly hintPos: Position | null;
  readonly latestPos: Position | null;
  readonly seed: string;
  readonly onCellClick: (pos: Position) => void;
}

const MIN_CELL = 46;
const MAX_CELL = 92;
const STEP_CELL = 10;

function getDefaultCellSize(): number {
  if (typeof window !== 'undefined' && window.innerWidth <= 560) {
    return 58;
  }
  return 76;
}

export function BoardGrid({
  board,
  deckIndex,
  availableCells,
  hintPos,
  latestPos,
  seed,
  onCellClick,
}: BoardGridProps) {
  const [cellSize, setCellSize] = useState<number>(getDefaultCellSize);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const centerBoard = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    const left = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
    const top = Math.max(0, (el.scrollHeight - el.clientHeight) / 2);
    el.scrollTo({ left, top, behavior });
  }, []);

  // Автоцентрирование при загрузке и старте новой партии
  useEffect(() => {
    const raf = requestAnimationFrame(() => centerBoard('auto'));
    return () => cancelAnimationFrame(raf);
  }, [seed, centerBoard]);

  const targetKeys = new Set(availableCells.map((p) => `${p.x},${p.y}`));

  const zoomOut = () => setCellSize((s) => Math.max(MIN_CELL, s - STEP_CELL));
  const zoomIn = () => setCellSize((s) => Math.min(MAX_CELL, s + STEP_CELL));

  return (
    <section className="board-wrapper" aria-label="Игровое поле 11 на 11">
      <div className="board-toolbar">
        <span className="board-hint-text">Выберите карту → нажмите на клетку</span>
        <div className="zoom-controls">
          <button type="button" onClick={() => centerBoard('smooth')} aria-label="В центр поля">
            🎯
          </button>
          <button type="button" onClick={zoomOut} aria-label="Уменьшить масштаб">
            −
          </button>
          <button type="button" onClick={zoomIn} aria-label="Увеличить масштаб">
            +
          </button>
        </div>
      </div>

      <div className="board-scroll-area" ref={scrollRef}>
        <div
          className="board-grid"
          style={{ ['--cell-size' as string]: `${cellSize}px` }}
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
                latestPos !== null && latestPos.x === cell.x && latestPos.y === cell.y;

              return (
                <BoardCell
                  key={key}
                  cell={cell}
                  card={card}
                  cardTypeConfig={card ? deckIndex.cardTypes[card.type] : undefined}
                  isAvailable={targetKeys.has(key)}
                  isHint={isHint}
                  isLatest={isLatest}
                  onClick={onCellClick}
                />
              );
            }),
          )}
        </div>
      </div>
    </section>
  );
}