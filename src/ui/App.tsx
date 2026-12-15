import './styles.css';
import { useEffect, useState } from 'react';
import { ALL_DECKS } from '../data/deckLoader';
import { useGameStore } from '../state/useGameStore';
import { BoardGrid } from './components/BoardGrid';
import { CardPreview } from './components/CardPreview';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { FactModal } from './components/FactModal';
import { HandBar } from './components/HandBar';
import { HelpModal } from './components/HelpModal';
import { LinkLog } from './components/LinkLog';
import { ShareModal } from './components/ShareModal';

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
    awaitingHandoff,
    confirmHandoff,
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

  const hotseatOutcome = (() => {
    if (!game.hotseat || !isGameOver) return null;
    const [p1, p2] = game.hotseat.players;

    let headline: string;
    if (p1.lives === 0) {
      headline = `Победил ${p2.name}! (у ${p1.name} закончились жизни)`;
    } else if (p2.lives === 0) {
      headline = `Победил ${p1.name}! (у ${p2.name} закончились жизни)`;
    } else if (p1.score > p2.score) {
      headline = `Победил ${p1.name}!`;
    } else if (p2.score > p1.score) {
      headline = `Победил ${p2.name}!`;
    } else {
      headline = 'Ничья!';
    }

    return { headline, p1, p2 };
  })();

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
          {game.hotseat ? (
            <>
              {game.hotseat.players.map((player) => {
                const isActive =
                  !isGameOver &&
                  game.hotseat?.activePlayerIndex === player.id;
                return (
                  <div
                    key={player.id}
                    className={`stat-pill player-pill ${isActive ? 'is-active-player' : ''}`}
                  >
                    <span>{player.name}</span>
                    <strong
                      aria-label={`${player.name}: ${player.score} очков, ${player.lives} жизней`}
                    >
                      {player.score} · {'♥'.repeat(player.lives)}
                      {'♡'.repeat(Math.max(0, 3 - player.lives))}
                    </strong>
                  </div>
                );
              })}
              <div className="stat-pill">
                <span>Колода</span>
                <strong>{game.drawPile.length}</strong>
              </div>
            </>
          ) : (
            <>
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
            </>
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
            onClick={() => startNewGame('hotseat')}
          >
            Вдвоём (Hotseat)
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
          {hotseatOutcome ? (
            <>
              <h2>{hotseatOutcome.headline}</h2>
              <p>
                {hotseatOutcome.p1.name}:{' '}
                <strong>{hotseatOutcome.p1.score}</strong> ·{' '}
                {hotseatOutcome.p2.name}:{' '}
                <strong>{hotseatOutcome.p2.score}</strong> · Ходов:{' '}
                <strong>{game.turn}</strong>
              </p>
            </>
          ) : (
            <>
              <h2>
                {game.status === 'VICTORY'
                  ? 'Партия завершена!'
                  : 'Закончились жизни!'}
              </h2>
              <p>
                Итоговый счёт: <strong>{game.score}</strong> · Ходов:{' '}
                <strong>{game.turn}</strong>
              </p>
            </>
          )}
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

          {awaitingHandoff && game.hotseat && !isGameOver && !lastTurnPopup ? (
            <div className="handoff-panel">
              <p>
                Передайте устройство:{' '}
                <strong>
                  {game.hotseat.players[game.hotseat.activePlayerIndex].name}
                </strong>
              </p>
              <button
                type="button"
                className="primary-btn"
                onClick={confirmHandoff}
              >
                Показать мои карты
              </button>
            </div>
          ) : (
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
          )}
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