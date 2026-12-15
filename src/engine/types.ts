export type CardType = string;
export type ExplicitLinkType = string;
export type ComputedLinkType = string;
export type CardRarity = 'common' | 'uncommon' | 'rare';

export type BonusCellType =
  | 'NORMAL'
  | 'START'
  | 'DOUBLE_LINK'
  | 'DOUBLE_TURN'
  | 'BONUS_POINTS';

export interface Position {
  readonly x: number;
  readonly y: number;
}

export interface BoardCell {
  readonly x: number;
  readonly y: number;
  readonly bonus: BonusCellType;
  readonly cardId: string | null;
}

/** 11x11 board indexed as board[y][x] (row-major) */
export type Board = ReadonlyArray<ReadonlyArray<BoardCell>>;

export type AttributeValue = string | number | readonly string[] | null | undefined;
export type CardAttributes = Readonly<Record<string, AttributeValue>>;

export interface CardTypeConfig {
  readonly label: string;
  readonly color: string;
  readonly emoji: string;
}

export interface ComputedLinkRule {
  readonly id: string;
  readonly attribute: string;
  readonly weight: number;
  readonly label: string;
  readonly factTemplate: string; // поддерживает плейсхолдер {value}
  readonly allowedTypePairs?: ReadonlyArray<readonly [string, string]>;
}

export interface Card {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly type: CardType;
  readonly basePoints: number;
  readonly rarity: CardRarity;
  readonly description: string;
  readonly attributes: CardAttributes;
}

export interface Edge {
  readonly source: string;
  readonly target: string;
  readonly type: ExplicitLinkType;
  readonly weight: number;
  readonly fact: string;
}

export interface DeckMeta {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly version: string;
  readonly language: 'ru' | 'en' | 'de';
  readonly cardTypes?: Readonly<Record<string, CardTypeConfig>>;
  readonly linkTypes?: Readonly<Record<string, string>>;
  readonly computedRules?: readonly ComputedLinkRule[];
}

export interface Deck {
  readonly meta: DeckMeta;
  readonly cards: readonly Card[];
  readonly edges: readonly Edge[];
}

export interface MatchedLink {
  readonly neighborCardId: string;
  readonly neighborPos: Position;
  readonly linkType: ExplicitLinkType | ComputedLinkType;
  readonly source: 'explicit' | 'computed';
  readonly weight: number;
  readonly fact: string;
}

export interface LinkHistoryEntry {
  readonly turn: number;
  readonly placedCardId: string;
  readonly placedPos: Position;
  readonly links: readonly MatchedLink[];
  readonly scoreDelta: number;
}

export type GameMode = 'standard' | 'daily' | 'hotseat';

export type GameStatus = 'IN_PROGRESS' | 'VICTORY' | 'DEFEAT';

export interface GameState {
  readonly mode: GameMode;
  readonly seed: string;
  readonly deckId: string;
  readonly board: Board;
  readonly hand: readonly string[];
  readonly drawPile: readonly string[];
  readonly discardPile: readonly string[];
  readonly score: number;
  readonly lives: number;
  readonly turn: number;
  readonly streak: number;
  readonly hintUsed: boolean;
  readonly firstTurnShieldUsed: boolean;
  readonly status: GameStatus;
  readonly linkHistory: readonly LinkHistoryEntry[];
  readonly hotseat?: HotseatState;
}

export interface HotseatPlayer {
  readonly id: 0 | 1;
  readonly name: string;
  readonly score: number;
  readonly lives: number;
  readonly hand: readonly string[];
  readonly streak: number;
  readonly hintUsed: boolean;
  readonly firstTurnShieldUsed: boolean;
}

export interface HotseatState {
  readonly activePlayerIndex: 0 | 1;
  readonly players: readonly [HotseatPlayer, HotseatPlayer];
}

export type PlaceCardRejectReason =
  | 'OUT_OF_BOUNDS'
  | 'CELL_OCCUPIED'
  | 'NOT_ADJACENT'
  | 'NO_VALID_LINKS'
  | 'CARD_NOT_IN_HAND'
  | 'GAME_OVER';

export interface PlaceCardResult {
  readonly valid: boolean;
  readonly reason?: PlaceCardRejectReason;
  readonly checkedNeighborIds?: readonly string[];
  readonly firstTurnProtected?: boolean;
  readonly matchedLinks: readonly MatchedLink[];
  readonly scoreDelta: number;
  readonly nextState: GameState;
}