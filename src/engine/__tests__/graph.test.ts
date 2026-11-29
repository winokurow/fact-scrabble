import { describe, expect, it } from 'vitest';
import {
  buildDeckIndex,
  getComputedLinks,
  resolveBestLink,
  resolveBestLinkById,
} from '../graph';
import type { Card, Deck } from '../types';

const einstein: Card = {
  id: 'person_einstein',
  title: 'Альберт Эйнштейн',
  type: 'person',
  basePoints: 2,
  rarity: 'common',
  description: 'Физик-теоретик.',
  attributes: {
    year: 1921,
    countries: ['Германия', 'Швейцария', 'США'],
    fields: ['Квантовая физика', 'Теория относительности'],
  },
};

const photoelectric: Card = {
  id: 'disc_photoelectric',
  title: 'Фотоэлектрический эффект',
  type: 'discovery',
  basePoints: 4,
  rarity: 'uncommon',
  description: 'Явление испускания электронов под действием света.',
  attributes: {
    year: 1921,
    countries: ['Германия'],
    fields: ['Квантовая физика'],
  },
};

const planck: Card = {
  id: 'person_planck',
  title: 'Макс Планк',
  type: 'person',
  basePoints: 3,
  rarity: 'common',
  description: 'Основоположник квантовой физики.',
  attributes: {
    year: 1918,
    countries: ['Германия'],
    fields: ['Термодинамика'],
  },
};

const bohr: Card = {
  id: 'person_bohr',
  title: 'Нильс Бор',
  type: 'person',
  basePoints: 3,
  rarity: 'common',
  description: 'Создатель квантовой теории атома.',
  attributes: {
    year: 1922,
    countries: ['Дания'],
    fields: ['Квантовая физика'],
  },
};

const gottingen: Card = {
  id: 'bridge_gottingen',
  title: 'Гёттингенский университет',
  type: 'bridge',
  basePoints: 5,
  rarity: 'uncommon',
  description: 'Центр теоретической физики в Германии.',
  attributes: {
    year: 1918,
    countries: ['Германия'],
    fields: ['Математика'],
  },
};

const isolated: Card = {
  id: 'person_isolated',
  title: 'Изолированный учёный',
  type: 'person',
  basePoints: 8,
  rarity: 'rare',
  description: 'Карта без общих атрибутов и явных рёбер.',
  attributes: {
    year: 1999,
    countries: ['Антарктида'],
    fields: ['Экзотическая физика'],
  },
};

const testDeck: Deck = {
  meta: {
    id: 'test-deck',
    title: 'Test Deck',
    version: '1.0.0',
    language: 'ru',
  },
  cards: [einstein, photoelectric, planck, bohr, gottingen, isolated],
  edges: [
    {
      source: 'person_einstein',
      target: 'disc_photoelectric',
      type: 'discovery',
      weight: 2.5,
      fact: 'Эйнштейн объяснил фотоэлектрический эффект в 1905 году.',
    },
    {
      source: 'person_planck',
      target: 'bridge_gottingen',
      type: 'institution',
      weight: 1.5,
      fact: 'Макс Планк был тесно связан с гёттингенской школой физики.',
    },
  ],
};

describe('graph module', () => {
  it('builds O(1) lookup maps and full adjacency sets', () => {
    const index = buildDeckIndex(testDeck);

    expect(index.cardsById.size).toBe(6);
    expect(index.explicitNeighbors.get('person_einstein')?.has('disc_photoelectric')).toBe(true);
    expect(index.explicitNeighbors.get('disc_photoelectric')?.has('person_einstein')).toBe(true);

    // Bohr and Einstein share field "Квантовая физика" (computed)
    expect(index.allNeighbors.get('person_einstein')?.has('person_bohr')).toBe(true);
    expect(index.allNeighbors.get('person_isolated')?.size).toBe(0);
  });

  it('computes same_year, same_field, and same_country links accurately', () => {
    // Einstein (1921, Квантовая физика) <-> Photoelectric (1921, Квантовая физика)
    const computedEP = getComputedLinks(einstein, photoelectric);
    expect(computedEP.map((l) => l.linkType)).toEqual(['same_year', 'same_field']);

    // Einstein (Германия) <-> Planck (Германия) -> person-person allows same_country
    const computedEPl = getComputedLinks(einstein, planck);
    expect(computedEPl).toEqual([
      {
        linkType: 'same_country',
        source: 'computed',
        weight: 1.0,
        fact: 'Связаны с одной страной: Германия.',
      },
    ]);

    // Photoelectric (discovery, Германия) <-> Gottingen (bridge, Германия) -> discovery-bridge MUST NOT produce same_country
    const computedPG = getComputedLinks(photoelectric, gottingen);
    expect(computedPG).toEqual([]);
  });

  it('prioritizes explicit links over computed links and deduplicates to a single best link', () => {
    const index = buildDeckIndex(testDeck);

    // Einstein <-> Photoelectric has explicit (2.5), same_year (1.5), and same_field (1.0)
    const best = resolveBestLink(index, einstein, photoelectric);
    expect(best).toEqual({
      linkType: 'discovery',
      source: 'explicit',
      weight: 2.5,
      fact: 'Эйнштейн объяснил фотоэлектрический эффект в 1905 году.',
    });

    // Order of arguments must not matter (undirected graph)
    expect(resolveBestLink(index, photoelectric, einstein)).toEqual(best);
  });

  it('breaks equal-weight ties using priority: explicit > same_year > same_field > same_country', () => {
    const index = buildDeckIndex(testDeck);

    // Planck <-> Gottingen has explicit institution (1.5), same_year 1918 (1.5), and same_country Германия (1.0)
    // Explicit must win on tie with weight 1.5
    const best = resolveBestLink(index, planck, gottingen);
    expect(best).toEqual({
      linkType: 'institution',
      source: 'explicit',
      weight: 1.5,
      fact: 'Макс Планк был тесно связан с гёттингенской школой физики.',
    });

    // Computed tie: same_field (1.0) vs same_country (1.0) -> same_field wins
    const cardA: Card = {
      id: 'person_a',
      title: 'A',
      type: 'person',
      basePoints: 2,
      rarity: 'common',
      description: 'Test card A.',
      attributes: { countries: ['Франция'], fields: ['Оптика'] },
    };
    const cardB: Card = {
      id: 'person_b',
      title: 'B',
      type: 'person',
      basePoints: 2,
      rarity: 'common',
      description: 'Test card B.',
      attributes: { countries: ['Франция'], fields: ['Оптика'] },
    };
    const emptyIndex = buildDeckIndex({
      meta: testDeck.meta,
      cards: [cardA, cardB],
      edges: [],
    });

    expect(resolveBestLink(emptyIndex, cardA, cardB)?.linkType).toBe('same_field');
  });

  it('resolves MatchedLink with neighbor coordinates via resolveBestLinkById', () => {
    const index = buildDeckIndex(testDeck);
    const matched = resolveBestLinkById(index, 'person_bohr', 'person_einstein', { x: 5, y: 5 });

    expect(matched).toEqual({
      neighborCardId: 'person_einstein',
      neighborPos: { x: 5, y: 5 },
      linkType: 'same_field',
      source: 'computed',
      weight: 1.0,
      fact: 'Общая область физики: Квантовая физика.',
    });

    expect(resolveBestLinkById(index, 'person_isolated', 'person_einstein', { x: 5, y: 5 })).toBeNull();
  });
});