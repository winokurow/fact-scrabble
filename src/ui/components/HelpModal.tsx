interface HelpModalProps {
    readonly isOpen: boolean;
    readonly onClose: () => void;
  }
  
  export function HelpModal({ isOpen, onClose }: HelpModalProps) {
    if (!isOpen) return null;
  
    return (
      <div
        className="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Правила игры"
      >
        <div className="modal-card">
          <div className="modal-header" style={{ justifyContent: 'space-between' }}>
            <h3>Как играть</h3>
            <button type="button" onClick={onClose} aria-label="Закрыть">
              ✕
            </button>
          </div>
  
          <ul className="fact-list" style={{ marginTop: '12px' }}>
            <li className="fact-item">
              <div className="fact-item-header">
                <span>1. Выкладывайте карты по смыслу</span>
              </div>
              <p className="fact-text">
                Выберите карту в руке и нажмите на свободную клетку <strong>по горизонтали или вертикали</strong> от уже выложенной (диагонали не считаются). Карта должна иметь хотя бы одну общую связь с соседом: открытие, учитель–ученик, совместная премия, институт, год, страна или область физики.
              </p>
            </li>
  
            <li className="fact-item">
              <div className="fact-item-header">
                <span>2. Три типа карт</span>
              </div>
              <p className="fact-text">
                <strong style={{ color: 'var(--person)' }}>Синие</strong> — лауреаты,{' '}
                <strong style={{ color: 'var(--discovery)' }}>зелёные</strong> — открытия и явления,{' '}
                <strong style={{ color: 'var(--bridge)' }}>оранжевые</strong> — «мосты» (лаборатории, институты и события, связывающие разных учёных).
              </p>
            </li>
  
            <li className="fact-item">
              <div className="fact-item-header">
                <span>3. Комбо и бонусы поля</span>
              </div>
              <p className="fact-text">
                Связь сразу с <strong>2–4 соседями</strong> умножает очки за ход (×1.5 / ×2.2 / ×3.0). Цветные клетки дают бонусы: <strong>×2 СВЯЗЬ</strong>, <strong>×2 ХОД</strong> или <strong>+5</strong> очков.
              </p>
            </li>
  
            <li className="fact-item">
              <div className="fact-item-header">
                <span>4. Жизни и замена карты</span>
              </div>
              <p className="fact-text">
                У вас <strong>3 жизни ♥♥♥</strong>: ошибочная выкладка возвращает карту в руку и отнимает 1 жизнь. Если карту некуда пристроить — используйте <strong>«Обменять карту (−3)»</strong> или разовую <strong>«Подсказку (−5)»</strong>.
              </p>
            </li>
          </ul>
  
          <button type="button" className="primary-btn" style={{ width: '100%' }} onClick={onClose}>
            Понятно, к игре
          </button>
        </div>
      </div>
    );
  }