import './styles.css';
import { useEffect, useState } from 'react';
import { useGameStore } from '../state/useGameStore';
import { BoardGrid } from './components/BoardGrid';
import { CardPreview } from './components/CardPreview';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { FactModal } from './components/FactModal';
import { HandBar } from './components/HandBar';
import { LinkLog } from './components/LinkLog';
import { ShareModal } from './components/ShareModal';
import { HelpModal } from './components/HelpModal';
import { ALL_DECKS } from '../data/deckLoader';

export function App() {
  const {
    deckIndex,
    game,
    progress,
    selectedCardId,
    inspectedCardId,
    validPlacementCells,
    hintPos,
    lastTurnPopup,
    feedback,
    isEncyclopediaOpen,
    startNewGame,
    selectDeck,
    selectCard,
    inspectCard,
    placeSelectedCard,
    swapSelectedCard,
    requestHint,
    voluntaryFinish,
    dismissTurnPopup,
    clearFeedback,
    setEncyclopediaOpen,
  } = useGameStore();

  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  const todayUtc = new Date().toISOString().slice(0, 10);
  const isTodayDailyDone = Boolean(progress.dailyHistory[todayUtc]);
  const bestScore =
    game.mode === 'daily' ? progress.highScoreDaily : progress.highScoreStandard;

  const latestMove =
    game.linkHistory.length > 0
      ? game.linkHistory[game.linkHistory.length - 1].placedPos
      : null;

  const isGameOver = game.status !== 'IN_PROGRESS';

  const previewCardId = selectedCardId ?? inspectedCardId;
  const previewCard = previewCardId
    ? (deckIndex.cardsById.get(previewCardId) ?? null)
    : null;

    const handleBoardCellClick = (pos: { x: number; y: number }) => {
      const cell = game.board[pos.y]?.[pos.x];
      if (cell?.cardId) {
        inspectCard(cell.cardId);
        return;
      }
      placeSelectedCard(pos);
    };

  useEffect(() => {
    if (isGameOver) {
      setIsShareOpen(true);
    } else {
      setIsShareOpen(false);
    }
  }, [isGameOver, game.seed]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
            <h1>Фактологический Скраббл</h1>
            <select
              className="deck-badge deck-select"
              aria-label="Выбор колоды"
              value={deckIndex.deckId}
              onChange={(e) => selectDeck(e.target.value)}
            >
              {ALL_DECKS.map((deck) => (
                <option key={deck.meta.id} value={deck.meta.id}>
                  {deck.meta.title} ({deck.cards.length})
                </option>
              ))}
            </select>
          </div>

        <div className="hud-stats">
          <div className="stat-pill">
            <span>Очки</span>
            <strong>{game.score}</strong>
          </div>
          <div className="stat-pill">
            <span>Жизни</span>
            <strong aria-label={`Осталось жизней: ${game.lives}`}>
              {'♥'.repeat(game.lives)}
              {'♡'.repeat(Math.max(0, 3 - game.lives))}
            </strong>
          </div>
          <div className="stat-pill">
            <span>Колода</span>
            <strong>{game.drawPile.length}</strong>
          </div>
          <div className="stat-pill">
            <span>Рекорд</span>
            <strong>{bestScore}</strong>
          </div>
          {progress.currentDailyStreak > 0 && (
            <div className="stat-pill">
              <span>Серия</span>
              <strong>{progress.currentDailyStreak}🔥</strong>
            </div>
          )}
        </div>

        <div className="mode-controls">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => startNewGame('standard')}
          >
            Новая партия
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => startNewGame('daily')}
          >
            {isTodayDailyDone ? 'Челлендж дня ✓' : 'Челлендж дня'}
          </button>
          {!isGameOver && game.turn > 0 && (
            <button
              type="button"
              className="secondary-btn"
              onClick={voluntaryFinish}
            >
              Завершить
            </button>
          )}
                    <button
            type="button"
            className="secondary-btn"
            onClick={() => setIsHelpOpen(true)}
          >
            ? Правила
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setEncyclopediaOpen(true)}
          >
            Энциклопедия ({Object.keys(progress.discoveredFacts).length})
          </button>
        </div>
      </header>

      {feedback && (
        <div className={`feedback-banner is-${feedback.type}`} role="status">
          <span>{feedback.message}</span>
          <button type="button" onClick={clearFeedback} aria-label="Закрыть">
            ✕
          </button>
        </div>
      )}

      {isGameOver && (
        <div className={`gameover-banner is-${game.status.toLowerCase()}`}>
          <h2>
            {game.status === 'VICTORY'
              ? 'Партия завершена!'
              : 'Закончились жизни!'}
          </h2>
          <p>
            Итоговый счёт: <strong>{game.score}</strong> · Ходов:{' '}
            <strong>{game.turn}</strong>
          </p>
          <div
            style={{
              display: 'flex',
              gap: '8px',
              justifyContent: 'center',
              marginTop: '10px',
            }}
          >
            <button
              type="button"
              className="primary-btn"
              onClick={() => setIsShareOpen(true)}
            >
              Поделиться результатом
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => startNewGame(game.mode)}
            >
              Сыграть ещё раз
            </button>
          </div>
        </div>
      )}

      <main className="workspace">
        <div className="play-column">
        <BoardGrid
            board={game.board}
            deckIndex={deckIndex}
            availableCells={validPlacementCells}
            hintPos={hintPos}
            latestPos={latestMove}
            seed={game.seed}
            onCellClick={handleBoardCellClick}
          />

          <CardPreview
            card={previewCard}
            cardTypeConfig={
              previewCard ? deckIndex.cardTypes[previewCard.type] : undefined
            }
          />

        <HandBar
            handIds={game.hand}
            deckIndex={deckIndex}
            selectedCardId={selectedCardId}
            lives={game.lives}
            disabled={isGameOver}
            canSwap={game.drawPile.length > 0}
            canHint={!game.hintUsed}
            onSelectCard={selectCard}
            onSwapCard={swapSelectedCard}
            onUseHint={requestHint}
          />
        </div>

        <LinkLog entries={game.linkHistory} deckIndex={deckIndex} />
      </main>

      <FactModal
        popup={lastTurnPopup}
        deckIndex={deckIndex}
        onClose={dismissTurnPopup}
      />

      <EncyclopediaModal
        isOpen={isEncyclopediaOpen}
        progress={progress}
        deckIndex={deckIndex}
        onClose={() => setEncyclopediaOpen(false)}
      />

<HelpModal
  isOpen={isHelpOpen}
  deckIndex={deckIndex}
  onClose={() => setIsHelpOpen(false)}
/>
      <ShareModal
        isOpen={isShareOpen}
        game={game}
        deckIndex={deckIndex}
        bestScore={bestScore}
        onClose={() => setIsShareOpen(false)}
        onPlayAgain={() => startNewGame(game.mode)}
      />
    </div>
  );
}