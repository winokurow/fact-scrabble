import type { Card, CardTypeConfig } from '../../engine/types';

interface CardPreviewProps {
  readonly card: Card | null;
  readonly cardTypeConfig?: CardTypeConfig;
}

export function CardPreview({ card, cardTypeConfig }: CardPreviewProps) {
  if (!card) {
    return (
      <aside className="card-preview is-empty">
        <p className="muted">Выберите карту в руке, чтобы увидеть описание.</p>
      </aside>
    );
  }

  return (
    <aside
      className="card-preview"
      style={{ ['--card-color' as string]: cardTypeConfig?.color ?? '#475569' }}
    >
      <div className="preview-top">
        <h3>{card.title}</h3>
        <span className="preview-points">
          {cardTypeConfig?.label ?? card.type} · +{card.basePoints}
        </span>
      </div>
      {card.subtitle && <div className="preview-subtitle">{card.subtitle}</div>}
      <p className="preview-description">{card.description}</p>
    </aside>
  );
}