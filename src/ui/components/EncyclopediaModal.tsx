import type { DeckIndex } from '../../engine/graph';
import type { PlayerProgress } from '../../state/storage';

interface EncyclopediaModalProps {
  readonly isOpen: boolean;
  readonly progress: PlayerProgress;
  readonly deckIndex: DeckIndex;
  readonly onClose: () => void;
}

export function EncyclopediaModal({
  isOpen,
  progress,
  deckIndex,
  onClose,
}: EncyclopediaModalProps) {
  if (!isOpen) return null;

  const facts = Object.values(progress.discoveredFacts).sort((a, b) =>
    b.discoveredAt.localeCompare(a.discoveredAt),
  );
  const totalExplicitEdges = deckIndex.explicitEdgesByPair.size;
  const discoveredExplicitCount = facts.filter((f) => f.source === 'explicit').length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Энциклопедия открытых фактов"
    >
      <div className="modal-card encyclopedia-modal">
        <div className="modal-header" style={{ justifyContent: 'space-between' }}>
          <h3>Энциклопедия фактов</h3>
          <button type="button" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>

        <p className="modal-combo-note">
          Уникальных связей открыто:{' '}
          <strong>
            {discoveredExplicitCount} / {totalExplicitEdges}
          </strong>{' '}
          (всего записей с учётом общих тем: <strong>{facts.length}</strong>)
        </p>

        <div className="stats-summary-row">
          <span>Рекорд (обычный): <strong>{progress.highScoreStandard}</strong></span>
          <span>Рекорд (день): <strong>{progress.highScoreDaily}</strong></span>
          <span>Серия дней: <strong>{progress.currentDailyStreak} 🔥</strong></span>
        </div>

        {facts.length === 0 ? (
          <p className="muted" style={{ margin: '14px 0' }}>
            Вы ещё не открыли ни одной связи. Выкладывайте карты в партиях, чтобы пополнять коллекцию фактов.
          </p>
        ) : (
          <ul className="fact-list encyclopedia-list">
            {facts.map((item) => {
              const cardA = deckIndex.cardsById.get(item.cardAId);
              const cardB = deckIndex.cardsById.get(item.cardBId);
              return (
                <li key={item.pairKey} className="fact-item">
                  <div className="fact-item-header">
                    <span>
                      {cardA?.title ?? item.cardAId} ↔ {cardB?.title ?? item.cardBId}
                    </span>
                    <span className="fact-weight">
                      {item.source === 'explicit' ? 'Факт' : 'Атрибут'}
                    </span>
                  </div>
                  <p className="fact-text">{item.fact}</p>
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" className="primary-btn" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </div>
  );
}