import type {
  Card,
  CardTypeConfig,
  ComputedLinkRule,
  Deck,
  Edge,
  MatchedLink,
} from './types';

export const DEFAULT_CARD_TYPES: Readonly<Record<string, CardTypeConfig>> = {
  person: { label: 'Лауреат', color: '#1d4ed8', emoji: '🟦' },
  discovery: { label: 'Открытие', color: '#047857', emoji: '🟩' },
  bridge: { label: 'Мост', color: '#b45309', emoji: '🟧' },
};

export const DEFAULT_LINK_TYPES: Readonly<Record<string, string>> = {
  discovery: 'Открытие',
  mentor_student: 'Учитель и ученик',
  co_laureate: 'Совместная премия',
  institution: 'Общий институт / событие',
  influence: 'Научное влияние',
};

export const DEFAULT_COMPUTED_RULES: readonly ComputedLinkRule[] = [
  {
    id: 'same_year',
    attribute: 'year',
    weight: 1.5,
    label: 'Один год',
    factTemplate: 'Связаны одним годом: {value}.',
  },
  {
    id: 'same_country',
    attribute: 'countries',
    weight: 1.2,
    label: 'Общая страна',
    factTemplate: 'Общая страна: {value}.',
    allowedTypePairs: [
      ['person', 'person'],
      ['person', 'bridge'],
      ['bridge', 'bridge'],
    ],
  },
  {
    id: 'same_field',
    attribute: 'fields',
    weight: 1.0,
    label: 'Общая область',
    factTemplate: 'Общая область: {value}.',
  },
];

export interface DeckIndex {
  readonly deckId: string;
  readonly deckTitle: string;
  readonly cardsById: ReadonlyMap<string, Card>;
  readonly explicitEdgesByPair: ReadonlyMap<string, Edge>;
  readonly adjacency: ReadonlyMap<string, ReadonlySet<string>>;
  readonly cardTypes: Readonly<Record<string, CardTypeConfig>>;
  readonly linkTypes: Readonly<Record<string, string>>;
  readonly computedRules: readonly ComputedLinkRule[];
}

export function makePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

function isPairAllowed(
  typeA: string,
  typeB: string,
  allowedPairs?: ReadonlyArray<readonly [string, string]>,
): boolean {
  if (!allowedPairs || allowedPairs.length === 0) return true;
  return allowedPairs.some(
    ([t1, t2]) =>
      (typeA === t1 && typeB === t2) || (typeA === t2 && typeB === t1),
  );
}

function findSharedValue(
  a: Card,
  b: Card,
  attribute: string,
): string | null {
  const valA = a.attributes[attribute];
  const valB = b.attributes[attribute];
  if (valA == null || valB == null) return null;

  if (Array.isArray(valA) && Array.isArray(valB)) {
    const setA = new Set(valA);
    const shared = valB.find((item) => setA.has(item));
    return shared !== undefined ? String(shared) : null;
  }

  if (!Array.isArray(valA) && !Array.isArray(valB) && valA === valB) {
    return String(valA);
  }

  return null;
}

export type CardLinkMatch = Omit<MatchedLink, 'neighborCardId' | 'neighborPos'>;

export function evaluateComputedLink(
  cardA: Card,
  cardB: Card,
  rules: readonly ComputedLinkRule[],
): CardLinkMatch | null {
  let bestMatch: CardLinkMatch | null = null;

  for (const rule of rules) {
    if (!isPairAllowed(cardA.type, cardB.type, rule.allowedTypePairs)) {
      continue;
    }
    const shared = findSharedValue(cardA, cardB, rule.attribute);
    if (shared === null) continue;

    if (!bestMatch || rule.weight > bestMatch.weight) {
      bestMatch = {
        linkType: rule.id,
        weight: rule.weight,
        source: 'computed',
        fact: rule.factTemplate.replace('{value}', shared),
      };
    }
  }

  return bestMatch;
}

export function findLinkBetweenCards(
  index: DeckIndex,
  cardIdA: string,
  cardIdB: string,
): Omit<MatchedLink, 'neighborPos'> | null {
  if (cardIdA === cardIdB) return null;

  const explicit = index.explicitEdgesByPair.get(makePairKey(cardIdA, cardIdB));
  if (explicit) {
    return {
      neighborCardId: cardIdB,
      linkType: explicit.type,
      weight: explicit.weight,
      source: 'explicit',
      fact: explicit.fact,
    };
  }

  const cardA = index.cardsById.get(cardIdA);
  const cardB = index.cardsById.get(cardIdB);
  if (!cardA || !cardB) return null;

  const computed = evaluateComputedLink(cardA, cardB, index.computedRules);
  if (!computed) return null;

  return {
    neighborCardId: cardIdB,
    ...computed,
  };
}

export function buildDeckIndex(deck: Deck): DeckIndex {
  const cardsById = new Map<string, Card>();
  const adj = new Map<string, Set<string>>();
  const explicitEdgesByPair = new Map<string, Edge>();

  const cardTypes = deck.meta.cardTypes ?? DEFAULT_CARD_TYPES;
  const linkTypes = deck.meta.linkTypes ?? DEFAULT_LINK_TYPES;
  const computedRules = deck.meta.computedRules ?? DEFAULT_COMPUTED_RULES;

  for (const card of deck.cards) {
    cardsById.set(card.id, card);
    adj.set(card.id, new Set());
  }

  for (const edge of deck.edges) {
    if (edge.source === edge.target) continue;
    if (!cardsById.has(edge.source) || !cardsById.has(edge.target)) continue;
    const key = makePairKey(edge.source, edge.target);
    if (!explicitEdgesByPair.has(key)) {
      explicitEdgesByPair.set(key, edge);
    }
  }

  const cards = Array.from(cardsById.values());
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i];
      const b = cards[j];
      const hasExplicit = explicitEdgesByPair.has(makePairKey(a.id, b.id));
      const hasComputed =
        !hasExplicit && evaluateComputedLink(a, b, computedRules) !== null;

      if (hasExplicit || hasComputed) {
        adj.get(a.id)?.add(b.id);
        adj.get(b.id)?.add(a.id);
      }
    }
  }

  return {
    deckId: deck.meta.id,
    deckTitle: deck.meta.title,
    cardsById,
    explicitEdgesByPair,
    adjacency: adj,
    cardTypes,
    linkTypes,
    computedRules,
  };
}