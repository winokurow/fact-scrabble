# 02. Архитектура системы (Lightweight arc42 — Solo MVP)

Статус: **Заморожено (Этап 0)**

## 1. Архитектурные цели и требования к качеству (NFR)
| Критерий | Целевое значение | Способ обеспечения |
|---|---|---|
| Задержка валидации хода | < 20 мс (цель < 2 мс) | Индексация рёбер в `Map<CardId, Edge[]>` при загрузке колоды ($O(1)$ поиск соседей). |
| First Contentful Paint | < 1.5 сек | Статический бандл Vite, отсутствие тяжёлых графических движков (Canvas/WebGL). |
| Детерминизм ядра | 100% воспроизводимость | Чистые функции в `src/engine/`, seeded PRNG (Mulberry32), 0 побочных эффектов. |
| Тестируемость | > 90% покрытия `src/engine/` | Полная изоляция доменной логики от UI-фреймворка. |
| Совместимость | Chrome 88+, Safari 14+, Firefox 85+, Edge | Стандартный DOM + CSS Grid, адаптивный мобильный ввод (Tap-to-Place). |

## 2. Структура репозитория и границы модулей

```text
src/
├── engine/                 # ЧИСТОЕ ЯДРО (0 зависимостей от React/DOM/Browser)
│   ├── types.ts            # Доменные типы (Card, Edge, Board, GameState, MoveResult)
│   ├── prng.ts             # FNV-1a hash + Mulberry32 PRNG + shuffle()
│   ├── board.ts            # Генерация сетки 11×11, раскладка бонусов, поиск соседей
│   ├── graph.ts            # Построение индекса связей, поиск явных + вычисляемых связей
│   ├── scoring.ts          # Чистая формула расчёта очков
│   ├── game.ts             # Редьюсер/функции переходов состояния (initGame, placeCard, swapCard)
│   └── __tests__/          # Unit-тесты Vitest для каждого модуля ядра
├── data/                   # Статические датасеты и загрузчик
│   └── decks/
│       └── nobel-physics.json
├── state/                  # Тонкий слой адаптации состояния под UI
│   ├── useGameStore.ts     # Zustand store (вызывает чистые функции из src/engine/)
│   └── storage.ts          # Работа с localStorage (рекорды, энциклопедия фактов, daily status)
├── ui/                     # Компоненты React (только рендер и пользовательский ввод)
│   ├── components/
│   │   ├── BoardGrid.tsx   # CSS Grid 11×11 + зум/пан-контейнер
│   │   ├── BoardCell.tsx   # Ячейка сетки (бонусы, нейтральная подсветка доступных клеток)
│   │   ├── HandBar.tsx     # Рука из 5 карт
│   │   ├── CardPreview.tsx # Информация о выбранной карте (без спойлеров связей)
│   │   ├── FactModal.tsx   # Образовательный тултип/окно после успешного хода
│   │   ├── LinkLog.tsx     # Боковая панель «Журнал связей»
│   │   └── ShareModal.tsx  # Экран завершения партии и кнопка «Поделиться»
│   └── App.tsx
scripts/
└── validate-deck.ts        # CLI-скрипт: проверка JSON Schema + инварианты графа + Монте-Карло
schemas/
└── deck.schema.json        # JSON Schema (Draft 2020-12) для валидации колод
3. Правило зависимостей (Dependency Rule)
Plaintext
ui/  ──▶  state/  ──▶  engine/
                 └──▶  data/
engine/ не имеет права импортировать ничего из ui/, state/ или data/.

ui/ не содержит бизнес-логики расчёта очков или поиска связей — только вызывает экшены из state/useGameStore.ts.

4. Ключевые публичные контракты ядра (src/engine/types.ts)
TypeScript
export type CardType = 'person' | 'discovery' | 'bridge';
export type CardRarity = 'common' | 'uncommon' | 'rare';
export type BonusCellType = 'NORMAL' | 'START' | 'DOUBLE_LINK' | 'DOUBLE_TURN' | 'BONUS_POINTS';

export type ExplicitLinkType =
  | 'discovery'       // лауреат ↔ открытие
  | 'mentor_student'  // учитель ↔ ученик
  | 'co_laureate'     // совместная Нобелевская премия
  | 'institution'     // работа в одном институте / проекте (мост)
  | 'influence';      // научное влияние / развитие теории

export type ComputedLinkType =
  | 'same_country'    // одна страна
  | 'same_field'      // одна подобласть физики
  | 'same_year';      // один и тот же год

export interface MatchedLink {
  neighborCardId: string;
  neighborPos: { x: number; y: number };
  linkType: ExplicitLinkType | ComputedLinkType;
  source: 'explicit' | 'computed';
  weight: number;
  fact: string;
}

export interface PlaceCardResult {
  valid: boolean;
  reason?: 'OUT_OF_BOUNDS' | 'CELL_OCCUPIED' | 'NOT_ADJACENT' | 'NO_VALID_LINKS' | 'CARD_NOT_IN_HAND' | 'GAME_OVER';
  matchedLinks: MatchedLink[];
  scoreDelta: number;
  nextState: GameState;
}
5. Поток выполнения хода (Runtime View)
Пользователь кликает на карту в HandBar → store.selectCard(cardId).

BoardGrid подсвечивает все пустые клетки, возвращённые функцией getAdjacentEmptyCells(state.board) (чистая геометрия, без проверки связей).

Пользователь кликает на клетку (x, y) → store.placeSelectedCard(x, y).

store вызывает engine.placeCard(state, deckIndex, cardId, { x, y }):

Проверяет геометрию и наличие карты в руке.

Находит ортогональных соседей (1..4 карты).

Для каждого соседа вызывает resolveBestLink(deckIndex, cardA, cardB).

Если matchedLinks.length === 0: уменьшает lives на 1, возвращает { valid: false, reason: 'NO_VALID_LINKS', ... }.

Если matchedLinks.length >= 1: считает scoreDelta, обновляет поле, руку, колоду и linkHistory, возвращает { valid: true, ... }.

store обновляет состояние; при valid === true открывает FactModal и сохраняет открытые факты в localStorage.