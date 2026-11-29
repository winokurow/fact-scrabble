import type { DeckIndex } from '../../engine/graph';
import type { LastTurnPopup } from '../../state/useGameStore';

interface FactModalProps {
  readonly popup: LastTurnPopup | null;
  readonly deckIndex: DeckIndex;
  readonly onClose: () => void;
}

export function FactModal({ popup, deckIndex, onClose }: FactModalProps) {
  if (!popup) return null;

  const placedCard = deckIndex.cardsById.get(popup.placedCardId);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Справка по ходу">
      <div className="modal-card">
        <div className="modal-header">
          <span className="modal-badge">+{popup.scoreDelta} очк.</span>
          <h3>{placedCard?.title ?? popup.placedCardId}</h3>
        </div>

        <p className="modal-combo-note">
          Образовано связей: <strong>{popup.links.length}</strong>
        </p>

        <ul className="fact-list">
          {popup.links.map((link) => {
            const neighbor = deckIndex.cardsById.get(link.neighborCardId);
            return (
              <li key={link.neighborCardId} className="fact-item">
                <div className="fact-item-header">
                  <span>↔ {neighbor?.title ?? link.neighborCardId}</span>
                  <span className="fact-weight">вес ×{link.weight.toFixed(1)}</span>
                </div>
                <p className="fact-text">{link.fact}</p>
              </li>
            );
          })}
        </ul>

        <button type="button" className="primary-btn" onClick={onClose}>
          Продолжить
        </button>
      </div>
    </div>
  );
}