import { useEffect } from 'react';
import type { DeckIndex } from '../../engine/graph';

interface HelpModalProps {
  readonly isOpen: boolean;
  readonly deckIndex?: DeckIndex;
  readonly onClose: () => void;
}

export function HelpModal({ isOpen, deckIndex, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cardTypes = deckIndex ? Object.values(deckIndex.cardTypes) : [];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-card help-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="help-modal-title">Правила игры</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Закрыть правила"
          >
            ✕
          </button>
        </div>

        <div className="help-content">
          <section className="help-section">
            <h3>Цель игры</h3>
            <p>
              Выкладывайте карты из руки на поле рядом с уже открытыми картами,
              соединяя их через достоверные факты или общие признаки, и
              наберите как можно больше очков до окончания колоды или жизней.
            </p>
          </section>

          {cardTypes.length > 0 && (
            <section className="help-section">
              <h3>Типы карт в колоде «{deckIndex?.deckTitle}»</h3>
              <p>
                {cardTypes
                  .map((cfg) => `${cfg.emoji} ${cfg.label}`)
                  .join(' · ')}
              </p>
            </section>
          )}

          <section className="help-section">
            <h3>Как сделать ход</h3>
            <ol>
              <li>
                <strong>Выберите карту в руке</strong> — появится её краткое
                описание и подсветится доступная зона вокруг выложенных карт.
              </li>
              <li>
                <strong>Нажмите на соседнюю свободную клетку</strong> (по
                горизонтали или вертикали; диагональ не учитывается).
              </li>
              <li>
                <strong>Подтвердите связь</strong> — новая карта должна иметь
                общий факт или признак с <strong>каждым</strong> своим соседом.
                Стыковка сразу с несколькими картами приносит комбо-множитель.
              </li>
            </ol>
          </section>

          <section className="help-section">
            <h3>Бонусные клетки</h3>
            <ul>
              <li>
                <strong>⚛️ Старт</strong> — центральная опорная карта партии.
              </li>
              <li>
                <strong>×2 СВЯЗЬ</strong> — удваивает очки за связи,
                образованные на этой клетке.
              </li>
              <li>
                <strong>×2 ХОД</strong> — удваивает итоговые очки за весь ход.
              </li>
              <li>
                <strong>+5</strong> — добавляет 5 бонусных очков к результату
                хода.
              </li>
            </ul>
          </section>

          <section className="help-section">
            <h3>Жизни и вспомогательные действия</h3>
            <ul>
              <li>
                <strong>3 жизни (♥)</strong> — при ошибочном ходе карта
                возвращается в руку, и списывается 1 жизнь.
              </li>
              <li>
                <strong>Щит новичка</strong> — первая ошибка за партию не
                отнимает жизнь.
              </li>
              <li>
                <strong>Обмен карты (−3 очка)</strong> — заменяет выбранную
                карту в руке на новую из колоды добора.
              </li>
              <li>
                <strong>Подсказка (−5 очков)</strong> — отмечает подходящую
                клетку для выбранной карты (доступна 1 раз за партию).
              </li>
            </ul>
          </section>

          <section className="help-section">
            <h3>Режимы и прогресс</h3>
            <ul>
              <li>
                <strong>Новая партия</strong> — случайная раздача выбранной
                колоды.
              </li>
              <li>
                <strong>Челлендж дня</strong> — единый ежедневный расклад по
                выбранной теме.
              </li>
              <li>
                <strong>Завершить</strong> — досрочное окончание партии с
                сохранением текущего счёта.
              </li>
              <li>
                <strong>Энциклопедия</strong> — коллекция всех фактов и связей,
                открытых вами в партиях.
              </li>
            </ul>
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="primary-btn" onClick={onClose}>
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}