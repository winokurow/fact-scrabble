import { useEffect, useRef, useState } from 'react';
import type { DeckIndex } from '../../engine/graph';
import type { GameState } from '../../engine/types';
import { buildShareSummary } from '../utils/shareSummary';
import { buildChallengeUrl } from '../utils/challengeUrl';

interface ShareModalProps {
  readonly isOpen: boolean;
  readonly game: GameState;
  readonly deckIndex: DeckIndex;
  readonly bestScore: number;
  readonly onClose: () => void;
  readonly onPlayAgain: () => void;
}

/**
 * Copies text to clipboard using Navigator Clipboard API with a fallback
 * textarea selection for older Safari / Firefox or non-HTTPS contexts.
 */
async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy fallback
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareModal({
  isOpen,
  game,
  deckIndex,
  bestScore,
  onClose,
  onPlayAgain,
}: ShareModalProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [challengeCopied, setChallengeCopied] = useState(false);
  const challengeTimer = useRef<ReturnType<typeof window.setTimeout> | null>(null);

  useEffect(() => {
    setCopyState('idle');
    setChallengeCopied(false);
    return () => {
      if (challengeTimer.current !== null) {
        window.clearTimeout(challengeTimer.current);
        challengeTimer.current = null;
      }
    };
  }, [isOpen, game.seed, game.turn]);

  if (!isOpen) return null;

  const isVictory = game.status === 'VICTORY';
  const shareText = buildShareSummary(game, deckIndex);
  const totalLinks = game.linkHistory.reduce(
    (sum, entry) => sum + entry.links.length,
    0,
  );

  const handleCopy = async () => {
    const success = await copyTextToClipboard(shareText);
    setCopyState(success ? 'copied' : 'error');
  };

  const handleCopyChallenge = async () => {
    const url = buildChallengeUrl(deckIndex.deckId, game.seed);
    try {
      await navigator.clipboard.writeText(url);
      setChallengeCopied(true);
      if (challengeTimer.current !== null) {
        window.clearTimeout(challengeTimer.current);
      }
      challengeTimer.current = window.setTimeout(() => {
        challengeTimer.current = null;
        setChallengeCopied(false);
      }, 2500);
    } catch {
      window.prompt('Скопируйте ссылку-вызов:', url);
    }
  };
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Итоги партии"
    >
      <div className="modal-card share-modal">
        <div className="modal-header" style={{ justifyContent: 'space-between' }}>
          <h3>{isVictory ? '🏆 Партия завершена!' : '💥 Закончились жизни!'}</h3>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleCopyChallenge}
          >
            {challengeCopied ? 'Ссылка скопирована ✓' : 'Бросить вызов другу'}
          </button>
          <button type="button" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>

        <div className="share-stats-grid">
          <div className="share-stat-box">
            <span>Счёт</span>
            <strong>{game.score}</strong>
          </div>
          <div className="share-stat-box">
            <span>Рекорд</span>
            <strong>{Math.max(bestScore, game.score)}</strong>
          </div>
          <div className="share-stat-box">
            <span>Ходов</span>
            <strong>{game.turn}</strong>
          </div>
          <div className="share-stat-box">
            <span>Связей</span>
            <strong>{totalLinks}</strong>
          </div>
        </div>

        <pre className="share-preview-box" aria-label="Карточка результата">
          {shareText}
        </pre>

        <div className="share-actions">
          <button type="button" className="primary-btn" onClick={handleCopy}>
            {copyState === 'copied'
              ? 'Скопировано в буфер ✓'
              : copyState === 'error'
                ? 'Не удалось скопировать'
                : 'Поделиться результатом'}
          </button>
          <button type="button" className="secondary-btn" onClick={onPlayAgain}>
            Сыграть ещё раз
          </button>
        </div>

        {copyState === 'copied' && (
          <p className="copy-confirmation" role="status">
            Результат скопирован — вставьте его в Telegram, WhatsApp или соцсети.
          </p>
        )}
      </div>
    </div>
  );
}