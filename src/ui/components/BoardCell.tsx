import type { BoardCell as BoardCellModel, BonusCellType, Card } from '../../engine/types';

interface BoardCellProps {
  readonly cell: BoardCellModel;
  readonly card: Card | undefined;
  readonly isAvailableTarget: boolean;
  readonly isHintTarget: boolean;
  readonly isLatestMove: boolean;
  readonly onCellClick: (x: number, y: number) => void;
}

const BONUS_LABELS: Readonly<Record<BonusCellType, string>> = {
  NORMAL: '',
  START: 'СТАРТ',
  DOUBLE_LINK: '×2 СВЯЗЬ',
  DOUBLE_TURN: '×2 ХОД',
  BONUS_POINTS: '+5',
};

const TYPE_BADGES: Readonly<Record<Card['type'], string>> = {
  person: 'Лауреат',
  discovery: 'Открытие',
  bridge: 'Мост',
};

export function BoardCell({
  cell,
  card,
  isAvailableTarget,
  isHintTarget,
  isLatestMove,
  onCellClick,
}: BoardCellProps) {
  const classNames = [
    'board-cell',
    `bonus-${cell.bonus.toLowerCase()}`,
    card ? 'is-occupied' : 'is-empty',
    isAvailableTarget ? 'is-target' : '',
    isHintTarget ? 'is-hint' : '',
    isLatestMove ? 'is-latest' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classNames}
      onClick={() => onCellClick(cell.x, cell.y)}
      aria-label={
        card
          ? `Клетка (${cell.x + 1}, ${cell.y + 1}): ${card.title}`
          : `Пустая клетка (${cell.x + 1}, ${cell.y + 1})`
      }
    >
      {card ? (
        <div className={`placed-card type-${card.type}`}>
          <span className="placed-card-badge">{TYPE_BADGES[card.type]}</span>
          <span className="placed-card-title">{card.title}</span>
          <span className="placed-card-points">{card.basePoints}</span>
        </div>
      ) : (
        <span className="cell-bonus-label">
          {isHintTarget ? '★' : BONUS_LABELS[cell.bonus]}
        </span>
      )}
    </button>
  );
}