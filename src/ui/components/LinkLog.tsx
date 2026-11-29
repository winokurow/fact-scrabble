import type { DeckIndex } from '../../engine/graph';
import type { LinkHistoryEntry } from '../../engine/types';

interface LinkLogProps {
  readonly entries: readonly LinkHistoryEntry[];
  readonly deckIndex: DeckIndex;
}

export function LinkLog({ entries, deckIndex }: LinkLogProps) {
  const reversed = [...entries].reverse();

  return (
    <aside className="link-log" aria-label="Журнал связей">
      <h3>Журнал связей ({entries.length})</h3>
      {reversed.length === 0 ? (
        <p className="muted">
          Выложите первую карту рядом со стартовой, чтобы открыть факт.
        </p>
      ) : (
        <ul className="link-log-list">
          {reversed.map((entry) => {
            const placed = deckIndex.cardsById.get(entry.placedCardId);
            return (
              <li key={entry.turn} className="link-log-entry">
                <div className="log-entry-head">
                  <span>
                    #{entry.turn} {placed?.title ?? entry.placedCardId}
                  </span>
                  <strong>+{entry.scoreDelta}</strong>
                </div>
                {entry.links.map((link) => {
                  const neighbor = deckIndex.cardsById.get(link.neighborCardId);
                  return (
                    <div key={link.neighborCardId} className="log-entry-fact">
                      <span className="log-neighbor">
                        ↔ {neighbor?.title ?? link.neighborCardId}:
                      </span>{' '}
                      {link.fact}
                    </div>
                  );
                })}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}