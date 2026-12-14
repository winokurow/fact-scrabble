import type { Card } from '../../engine/types';
import type { CardTypeConfig } from '../App';

interface CardPreviewProps {
  readonly card: Card | null;
}

const RARITY_LABELS: Readonly<Record<Card['rarity'], string>> = {
  common: 'Частая',
  uncommon: 'Редкая',
  rare: 'Уникальная',
};

export function CardPreview({ card }: CardPreviewProps) {
  if (!card) {
    return (
      <aside className="card-preview is-empty" style={{ ['--card-color' as string]: cardTypeConfig?.color ?? '#475569' }}>
        <p className="muted">
          Выберите карту в руке, чтобы посмотреть её описание и базовую ценность.
        </p>
      </aside>
    );
  }

  return (
    <aside className={`card-preview type-${card.type}`}>
      <div className="preview-top">
        <h3>{card.title}</h3>
        <span className="preview-points">
          {card.basePoints} очк. · {RARITY_LABELS[card.rarity]}
        </span>
      </div>
      {card.subtitle && <div className="preview-subtitle">{card.subtitle}</div>}
      <p className="preview-description">{card.description}</p>
    </aside>
  );
}