import type { DeckIndex } from '../../engine/graph';
import type { Card } from '../../engine/types';

interface HandBarProps {
  readonly handIds: readonly string[];
  readonly deckIndex: DeckIndex;
  readonly selectedCardId: string | null;
  readonly lives: number;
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
  lives,
  disabled,
  canSwap,
  canHint,
  onSelectCard,
  onSwapCard,
  onUseHint,
}: HandBarProps) {
  const isLastLife = !disabled && lives === 1;
  const highlightSwap = isLastLife && canSwap;
  return (
    <section className="hand-section" aria-label="Карты в руке">
      <div className="hand-cards">
        {handIds.map((id) => {
          const card = deckIndex.cardsById.get(id);
          if (!card) return null;
          const isSelected = id === selectedCardId;

          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              className={`hand-card type-${card.type}${isSelected ? ' is-selected' : ''}`}
              onClick={() => onSelectCard(id)}
              aria-pressed={isSelected}
            >
              <div className="hand-card-header">
                <span>{TYPE_LABELS[card.type]}</span>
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

      {isLastLife && (
        <div className="hand-last-life-tip" role="status">
          Осталась <strong>1 жизнь ♥</strong> — если не уверены в связи, безопаснее обменять карту.
        </div>
      )}

      <div className="hand-actions">
        <button
          type="button"
          className={`secondary-btn${highlightSwap ? ' is-swap-recommended' : ''}`}
          disabled={disabled || !canSwap}
          onClick={onSwapCard}
        >
          Обменять карту (−3)
        </button>
        <button
          type="button"
          className="secondary-btn"
          disabled={disabled || !canHint}
          onClick={onUseHint}
        >
          Подсказка (−5)
        </button>
      </div>
    </section>
  );
}