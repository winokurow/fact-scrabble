import type { Board, BoardCell, BonusCellType, Position } from './types';

export const BOARD_SIZE = 11;
export const BOARD_CENTER: Position = { x: 5, y: 5 };

const ORTHOGONAL_DIRECTIONS: ReadonlyArray<Position> = [
  { x: 0, y: -1 }, // up
  { x: 1, y: 0 },  // right
  { x: 0, y: 1 },  // down
  { x: -1, y: 0 }, // left
];

function posKey(x: number, y: number): string {
  return `${x},${y}`;
}

const DOUBLE_LINK_COORDS: ReadonlyArray<Position> = [
  { x: 2, y: 2 },
  { x: 8, y: 2 },
  { x: 2, y: 8 },
  { x: 8, y: 8 },
  { x: 5, y: 1 },
  { x: 5, y: 9 },
  { x: 1, y: 5 },
  { x: 9, y: 5 },
];

const BONUS_POINTS_COORDS: ReadonlyArray<Position> = [
  { x: 3, y: 5 },
  { x: 7, y: 5 },
  { x: 5, y: 3 },
  { x: 5, y: 7 },
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 0, y: 10 },
  { x: 10, y: 10 },
];

const DOUBLE_TURN_COORDS: ReadonlyArray<Position> = [
  { x: 1, y: 1 },
  { x: 9, y: 1 },
  { x: 1, y: 9 },
  { x: 9, y: 9 },
];

const BONUS_CELL_MAP: ReadonlyMap<string, BonusCellType> = (() => {
  const map = new Map<string, BonusCellType>();
  map.set(posKey(BOARD_CENTER.x, BOARD_CENTER.y), 'START');
  for (const pos of DOUBLE_LINK_COORDS) {
    map.set(posKey(pos.x, pos.y), 'DOUBLE_LINK');
  }
  for (const pos of BONUS_POINTS_COORDS) {
    map.set(posKey(pos.x, pos.y), 'BONUS_POINTS');
  }
  for (const pos of DOUBLE_TURN_COORDS) {
    map.set(posKey(pos.x, pos.y), 'DOUBLE_TURN');
  }
  return map;
})();

/**
 * Checks whether coordinates (x, y) lie inside the 11x11 board [0..10].
 */
export function isWithinBounds(pos: Position): boolean {
  return (
    Number.isInteger(pos.x) &&
    Number.isInteger(pos.y) &&
    pos.x >= 0 &&
    pos.x < BOARD_SIZE &&
    pos.y >= 0 &&
    pos.y < BOARD_SIZE
  );
}

/**
 * Returns the bonus type for any coordinate on the 11x11 board.
 */
export function getBonusCellType(pos: Position): BonusCellType {
  return BONUS_CELL_MAP.get(posKey(pos.x, pos.y)) ?? 'NORMAL';
}

/**
 * Generates an empty 11x11 board with the canonical symmetric bonus layout.
 * Optionally places the initial starting card at the center cell (5, 5).
 */
export function createBoard(startCardId: string | null = null): Board {
  const rows: BoardCell[][] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    const row: BoardCell[] = [];
    for (let x = 0; x < BOARD_SIZE; x++) {
      const isCenter = x === BOARD_CENTER.x && y === BOARD_CENTER.y;
      row.push({
        x,
        y,
        bonus: getBonusCellType({ x, y }),
        cardId: isCenter ? startCardId : null,
      });
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Safe cell accessor. Returns null if position is out of bounds.
 */
export function getCell(board: Board, pos: Position): BoardCell | null {
  if (!isWithinBounds(pos)) return null;
  return board[pos.y][pos.x];
}

/**
 * Returns a new Board with `cardId` placed at `pos` (immutable update).
 */
export function setCellCard(board: Board, pos: Position, cardId: string): Board {
  if (!isWithinBounds(pos)) {
    throw new Error(`Position (${pos.x}, ${pos.y}) is out of bounds`);
  }
  return board.map((row, y) =>
    y === pos.y
      ? row.map((cell, x) => (x === pos.x ? { ...cell, cardId } : cell))
      : row,
  );
}

/**
 * Returns all valid orthogonal neighbor cells (up, right, down, left) within [0..10].
 * Diagonals are excluded.
 */
export function getOrthogonalNeighbors(board: Board, pos: Position): BoardCell[] {
  if (!isWithinBounds(pos)) return [];
  const neighbors: BoardCell[] = [];
  for (const dir of ORTHOGONAL_DIRECTIONS) {
    const nextPos: Position = { x: pos.x + dir.x, y: pos.y + dir.y };
    const cell = getCell(board, nextPos);
    if (cell !== null) {
      neighbors.push(cell);
    }
  }
  return neighbors;
}

/**
 * Returns occupied orthogonal neighbor cells around `pos`.
 */
export function getOccupiedOrthogonalNeighbors(
  board: Board,
  pos: Position,
): BoardCell[] {
  return getOrthogonalNeighbors(board, pos).filter((cell) => cell.cardId !== null);
}

/**
 * Returns all empty cells on the board that are orthogonally adjacent
 * to at least one occupied cell. Used for neutral UI highlighting.
 */
export function getAdjacentEmptyCells(board: Board): Position[] {
  const seen = new Set<string>();
  const result: Position[] = [];

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (board[y][x].cardId === null) continue;

      for (const neighbor of getOrthogonalNeighbors(board, { x, y })) {
        if (neighbor.cardId !== null) continue;
        const key = posKey(neighbor.x, neighbor.y);
        if (!seen.has(key)) {
          seen.add(key);
          result.push({ x: neighbor.x, y: neighbor.y });
        }
      }
    }
  }

  return result;
}