import type { DeckIndex } from '../../engine/graph';
import type { Card } from '../../engine/types';

interface HandBarProps {
  readonly handIds: readonly string[];
  readonly deckIndex: DeckIndex;
  readonly selectedCardId: string | null;
  readonly disabled: boolean;
  readonly canSwap: boolean;
  readonly canHint: boolean;
  readonly onSelectCard: (cardId: string) => void;
  readonly onSwapCard: () => void;
  readonly onUseHint: () => void;
}

const TYPE_LABELS: Readonly<Record<Card['type'], string>> = {
  person: 'Лауреат',
  discovery: 'Открытие',
  bridge: 'Мост',
};

export function HandBar({
  handIds,
  deckIndex,
  selectedCardId,
  disabled,
  canSwap,
  canHint,
  onSelectCard,
  onSwapCard,
  onUseHint,
}: HandBarProps) {
  return (
    <section className="hand-section" aria-label="Рука игрока">
      <div className="hand-cards">
        {handIds.map((cardId) => {
          const card = deckIndex.cardsById.get(cardId);
          if (!card) return null;
          const isSelected = selectedCardId === card.id;

          return (
            <button
              key={card.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectCard(card.id)}
              className={`hand-card type-${card.type} rarity-${card.rarity} ${
                isSelected ? 'is-selected' : ''
              }`}
              aria-pressed={isSelected}
            >
              <div className="hand-card-header">
                <span className="hand-card-type">{TYPE_LABELS[card.type]}</span>
                <span className="hand-card-points">+{card.basePoints}</span>
              </div>
              <div className="hand-card-title">{card.title}</div>
              {card.subtitle && (
                <div className="hand-card-subtitle">{card.subtitle}</div>
              )}
            </button>
          );
        })}
      </div>

      <div className="hand-actions">
        <button
          type="button"
          className="action-btn"
          disabled={disabled || !selectedCardId || !canSwap}
          onClick={onSwapCard}
        >
          Обменять карту (−3)
        </button>
        <button
          type="button"
          className="action-btn"
          disabled={disabled || !selectedCardId || !canHint}
          onClick={onUseHint}
        >
          Подсказка (−5)
        </button>
      </div>
    </section>
  );
}