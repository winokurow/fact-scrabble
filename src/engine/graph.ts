import type {
    Card,
    ComputedLinkType,
    Deck,
    Edge,
    ExplicitLinkType,
    MatchedLink,
    Position,
  } from './types';
  
  export interface ResolvedLink {
    readonly linkType: ExplicitLinkType | ComputedLinkType;
    readonly source: 'explicit' | 'computed';
    readonly weight: number;
    readonly fact: string;
  }
  
  export interface DeckIndex {
    readonly deckId: string;
    readonly cardsById: ReadonlyMap<string, Card>;
    readonly explicitEdgesByPair: ReadonlyMap<string, Edge>;
    readonly explicitNeighbors: ReadonlyMap<string, ReadonlySet<string>>;
    readonly allNeighbors: ReadonlyMap<string, ReadonlySet<string>>;
  }
  
  const COMPUTED_WEIGHTS: Readonly<Record<ComputedLinkType, number>> = {
    same_year: 1.5,
    same_field: 1.0,
    same_country: 1.0,
  };
  
  const LINK_SOURCE_PRIORITY: Readonly<Record<'explicit' | ComputedLinkType, number>> = {
    explicit: 4,
    same_year: 3,
    same_field: 2,
    same_country: 1,
  };
  
  function makePairKey(idA: string, idB: string): string {
    return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
  }
  
  function findFirstIntersection(
    a?: readonly string[],
    b?: readonly string[],
  ): string | null {
    if (!a || !b || a.length === 0 || b.length === 0) return null;
    const setB = new Set(b);
    for (const item of a) {
      if (setB.has(item)) {
        return item;
      }
    }
    return null;
  }
  
  function isCountryLinkAllowed(cardA: Card, cardB: Card): boolean {
    return (
      (cardA.type === 'person' && (cardB.type === 'person' || cardB.type === 'bridge')) ||
      (cardB.type === 'person' && cardA.type === 'bridge')
    );
  }
  
  /**
   * Evaluates all attribute-based (computed) links between two distinct cards.
   */
  export function getComputedLinks(cardA: Card, cardB: Card): ResolvedLink[] {
    if (cardA.id === cardB.id) return [];
  
    const links: ResolvedLink[] = [];
    const attrA = cardA.attributes;
    const attrB = cardB.attributes;
  
    // 1. same_year
    if (attrA.year != null && attrB.year != null && attrA.year === attrB.year) {
      links.push({
        linkType: 'same_year',
        source: 'computed',
        weight: COMPUTED_WEIGHTS.same_year,
        fact: `Оба события/премии относятся к ${attrA.year} году.`,
      });
    }
  
    // 2. same_field
    const commonField = findFirstIntersection(attrA.fields, attrB.fields);
    if (commonField !== null) {
      links.push({
        linkType: 'same_field',
        source: 'computed',
        weight: COMPUTED_WEIGHTS.same_field,
        fact: `Общая область физики: ${commonField}.`,
      });
    }
  
    // 3. same_country (only person-person or person-bridge)
    if (isCountryLinkAllowed(cardA, cardB)) {
      const commonCountry = findFirstIntersection(attrA.countries, attrB.countries);
      if (commonCountry !== null) {
        links.push({
          linkType: 'same_country',
          source: 'computed',
          weight: COMPUTED_WEIGHTS.same_country,
          fact: `Связаны с одной страной: ${commonCountry}.`,
        });
      }
    }
  
    return links;
  }
  
  function getLinkPriority(link: ResolvedLink): number {
    if (link.source === 'explicit') {
      return LINK_SOURCE_PRIORITY.explicit;
    }
    return LINK_SOURCE_PRIORITY[link.linkType as ComputedLinkType];
  }
  
  function isBetterLink(candidate: ResolvedLink, current: ResolvedLink): boolean {
    if (candidate.weight !== current.weight) {
      return candidate.weight > current.weight;
    }
    return getLinkPriority(candidate) > getLinkPriority(current);
  }
  
  /**
   * Resolves the single strongest link between `cardA` and `cardB` (explicit + computed),
   * applying weight comparison and tie-breaking priority:
   * explicit > same_year > same_field > same_country.
   */
  export function resolveBestLink(
    index: DeckIndex,
    cardA: Card,
    cardB: Card,
  ): ResolvedLink | null {
    if (cardA.id === cardB.id) return null;
  
    const candidates: ResolvedLink[] = [];
  
    const explicitEdge = index.explicitEdgesByPair.get(makePairKey(cardA.id, cardB.id));
    if (explicitEdge) {
      candidates.push({
        linkType: explicitEdge.type,
        source: 'explicit',
        weight: explicitEdge.weight,
        fact: explicitEdge.fact,
      });
    }
  
    candidates.push(...getComputedLinks(cardA, cardB));
  
    if (candidates.length === 0) {
      return null;
    }
  
    let best = candidates[0];
    for (let i = 1; i < candidates.length; i++) {
      if (isBetterLink(candidates[i], best)) {
        best = candidates[i];
      }
    }
    return best;
  }
  
  /**
   * Convenience wrapper for board move resolution by card IDs and neighbor coordinates.
   */
  export function resolveBestLinkById(
    index: DeckIndex,
    placedCardId: string,
    neighborCardId: string,
    neighborPos: Position,
  ): MatchedLink | null {
    const cardA = index.cardsById.get(placedCardId);
    const cardB = index.cardsById.get(neighborCardId);
    if (!cardA || !cardB) return null;
  
    const resolved = resolveBestLink(index, cardA, cardB);
    if (!resolved) return null;
  
    return {
      neighborCardId,
      neighborPos,
      linkType: resolved.linkType,
      source: resolved.source,
      weight: resolved.weight,
      fact: resolved.fact,
    };
  }
  
  /**
   * Builds O(1) lookup structures for cards, explicit edges, and full graph adjacency.
   */
  export function buildDeckIndex(deck: Deck): DeckIndex {
    const cardsById = new Map<string, Card>();
    const explicitNeighbors = new Map<string, Set<string>>();
    const allNeighbors = new Map<string, Set<string>>();
  
    for (const card of deck.cards) {
      cardsById.set(card.id, card);
      explicitNeighbors.set(card.id, new Set<string>());
      allNeighbors.set(card.id, new Set<string>());
    }
  
    const explicitEdgesByPair = new Map<string, Edge>();
    for (const edge of deck.edges) {
      if (edge.source === edge.target) continue;
      if (!cardsById.has(edge.source) || !cardsById.has(edge.target)) continue;
  
      const key = makePairKey(edge.source, edge.target);
      explicitEdgesByPair.set(key, edge);
      explicitNeighbors.get(edge.source)?.add(edge.target);
      explicitNeighbors.get(edge.target)?.add(edge.source);
    }
  
    for (let i = 0; i < deck.cards.length; i++) {
      for (let j = i + 1; j < deck.cards.length; j++) {
        const a = deck.cards[i];
        const b = deck.cards[j];
        const isExplicit = explicitNeighbors.get(a.id)?.has(b.id) ?? false;
        if (isExplicit || getComputedLinks(a, b).length > 0) {
          allNeighbors.get(a.id)?.add(b.id);
          allNeighbors.get(b.id)?.add(a.id);
        }
      }
    }
  
    return {
      deckId: deck.meta.id,
      cardsById,
      explicitEdgesByPair,
      explicitNeighbors,
      allNeighbors,
    };
  }