import type {
  BonusCellType,
  BoardCell as BoardCellModel,
  Card,
  CardTypeConfig,
  Position,
} from '../../engine/types';

interface BoardCellProps {
  readonly cell: BoardCellModel;
  readonly card?: Card;
  readonly cardTypeConfig?: CardTypeConfig;
  readonly isAvailable: boolean;
  readonly isHint: boolean;
  readonly isLatest: boolean;
  readonly onClick: (pos: Position) => void;
}

const BONUS_LABELS: Readonly<Partial<Record<BonusCellType, string>>> = {
  DOUBLE_LINK: '×2 СВЯЗЬ',
  DOUBLE_TURN: '×2 ХОД',
  BONUS_POINTS: '+5',
};

export function BoardCell({
  cell,
  card,
  cardTypeConfig,
  isAvailable,
  isHint,
  isLatest,
  onClick,
}: BoardCellProps) {
  const bonusLabel = cell.bonus ? (BONUS_LABELS[cell.bonus] ?? null) : null;
  const hasBonusClass =
    cell.bonus && cell.bonus !== 'NORMAL' && cell.bonus !== 'START';

  const classNames = [
    'board-cell',
    hasBonusClass ? `bonus-${cell.bonus.toLowerCase()}` : '',
    isAvailable ? 'is-target' : '',
    isHint ? 'is-hint' : '',
    isLatest ? 'is-latest' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classNames}
      onClick={() => onClick({ x: cell.x, y: cell.y })}
      aria-label={
        card
          ? `${card.title} (${cardTypeConfig?.label ?? card.type})`
          : bonusLabel
            ? `Бонусная клетка ${bonusLabel}`
            : `Клетка ${cell.x + 1}:${cell.y + 1}`
      }
    >
      {card ? (
        <div
          className="placed-card"
          style={{ ['--card-color' as string]: cardTypeConfig?.color ?? '#475569' }}
        >
          <span className="placed-card-badge">
            {cardTypeConfig?.label ?? card.type}
          </span>
          <span className="placed-card-title">{card.title}</span>
          <span className="placed-card-points">{card.basePoints}</span>
        </div>
      ) : (
        bonusLabel && <span className="cell-bonus-label">{bonusLabel}</span>
      )}
    </button>
  );
}