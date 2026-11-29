import { describe, expect, it } from 'vitest';
import {
  BOARD_CENTER,
  BOARD_SIZE,
  createBoard,
  getAdjacentEmptyCells,
  getBonusCellType,
  getCell,
  getOccupiedOrthogonalNeighbors,
  getOrthogonalNeighbors,
  isWithinBounds,
  setCellCard,
} from '../board';

describe('board module', () => {
  it('generates an 11x11 board with START at (5, 5) and symmetric bonuses', () => {
    const board = createBoard('person_einstein');

    expect(board).toHaveLength(BOARD_SIZE);
    for (const row of board) {
      expect(row).toHaveLength(BOARD_SIZE);
    }

    const center = getCell(board, BOARD_CENTER);
    expect(center?.bonus).toBe('START');
    expect(center?.cardId).toBe('person_einstein');

    // DOUBLE_LINK (8 cells)
    expect(getBonusCellType({ x: 2, y: 2 })).toBe('DOUBLE_LINK');
    expect(getBonusCellType({ x: 8, y: 8 })).toBe('DOUBLE_LINK');
    expect(getBonusCellType({ x: 5, y: 1 })).toBe('DOUBLE_LINK');
    expect(getBonusCellType({ x: 9, y: 5 })).toBe('DOUBLE_LINK');

    // BONUS_POINTS (8 cells)
    expect(getBonusCellType({ x: 0, y: 0 })).toBe('BONUS_POINTS');
    expect(getBonusCellType({ x: 10, y: 10 })).toBe('BONUS_POINTS');
    expect(getBonusCellType({ x: 3, y: 5 })).toBe('BONUS_POINTS');
    expect(getBonusCellType({ x: 5, y: 7 })).toBe('BONUS_POINTS');

    // DOUBLE_TURN (4 cells)
    expect(getBonusCellType({ x: 1, y: 1 })).toBe('DOUBLE_TURN');
    expect(getBonusCellType({ x: 9, y: 1 })).toBe('DOUBLE_TURN');
    expect(getBonusCellType({ x: 1, y: 9 })).toBe('DOUBLE_TURN');
    expect(getBonusCellType({ x: 9, y: 9 })).toBe('DOUBLE_TURN');

    // NORMAL cell
    expect(getBonusCellType({ x: 4, y: 4 })).toBe('NORMAL');
  });

  it('validates board bounds accurately', () => {
    expect(isWithinBounds({ x: 0, y: 0 })).toBe(true);
    expect(isWithinBounds({ x: 10, y: 10 })).toBe(true);
    expect(isWithinBounds({ x: -1, y: 0 })).toBe(false);
    expect(isWithinBounds({ x: 0, y: 11 })).toBe(false);
    expect(isWithinBounds({ x: 1.5, y: 2 })).toBe(false);
  });

  it('returns exact orthogonal neighbors for corner cells (0,0) and (10,10)', () => {
    const board = createBoard();

    const topLeftNeighbors = getOrthogonalNeighbors(board, { x: 0, y: 0 }).map(
      ({ x, y }) => ({ x, y }),
    );
    expect(topLeftNeighbors).toEqual([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ]);

    const bottomRightNeighbors = getOrthogonalNeighbors(board, {
      x: 10,
      y: 10,
    }).map(({ x, y }) => ({ x, y }));
    expect(bottomRightNeighbors).toEqual([
      { x: 10, y: 9 },
      { x: 9, y: 10 },
    ]);
  });

  it('computes adjacent empty cells without duplicates', () => {
    let board = createBoard('person_einstein');

    // Initial state: 4 cells around (5, 5)
    expect(getAdjacentEmptyCells(board)).toEqual([
      { x: 5, y: 4 },
      { x: 6, y: 5 },
      { x: 5, y: 6 },
      { x: 4, y: 5 },
    ]);

    // Place second card at (6, 5)
    board = setCellCard(board, { x: 6, y: 5 }, 'disc_photoelectric');
    const emptyCells = getAdjacentEmptyCells(board);

    // 4 around (5,5) minus (6,5) = 3, plus 3 new around (6,5) = 6 unique cells
    expect(emptyCells).toHaveLength(6);
    expect(emptyCells).toContainEqual({ x: 7, y: 5 });
    expect(emptyCells).toContainEqual({ x: 6, y: 4 });
    expect(emptyCells).toContainEqual({ x: 6, y: 6 });

    // Cell (6, 4) borders both (5, 5)? No, (6, 4) borders (6, 5) and (5, 4)
    expect(getOccupiedOrthogonalNeighbors(board, { x: 6, y: 4 })).toHaveLength(1);
    expect(getOccupiedOrthogonalNeighbors(board, { x: 5, y: 4 })).toHaveLength(1);
  });
});