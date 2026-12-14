import { describe, expect, it } from 'vitest';
import {
  buildDeckIndex,
  DEFAULT_CARD_TYPES,
  DEFAULT_COMPUTED_RULES,
  DEFAULT_LINK_TYPES,
  evaluateComputedLink,
  findLinkBetweenCards,
  makePairKey,
} from '../graph';
import type { Card, CardType, ComputedLinkRule, Deck, ExplicitLinkType } from '../types';

const physicsCards: Card[] = [
  {
    id: 'person_einstein',
    title: 'Альберт Эйнштейн',
    type: 'person',
    basePoints: 2,
    rarity: 'common',
    description: 'Физик-теоретик.',
    attributes: {
      year: 1921,
      countries: ['Германия', 'Швейцария'],
      fields: ['Квантовая механика', 'Теория относительности'],
    },
  },
  {
    id: 'disc_photoelectric',
    title: 'Фотоэффект',
    type: 'discovery',
    basePoints: 4,
    rarity: 'uncommon',
    description: 'Выбивание электронов светом.',
    attributes: {
      year: 1921,
      countries: ['Германия'],
      fields: ['Квантовая механика'],
    },
  },
  {
    id: 'person_bohr',
    title: 'Нильс Бор',
    type: 'person',
    basePoints: 2,
    rarity: 'common',
    description: 'Датский физик.',
    attributes: {
      year: 1922,
      countries: ['Дания'],
      fields: ['Квантовая механика'],
    },
  },
  {
    id: 'bridge_copenhagen',
    title: 'Институт Нильса Бора',
    type: 'bridge',
    basePoints: 5,
    rarity: 'uncommon',
    description: 'Центр теоретической физики.',
    attributes: {
      year: 1921,
      countries: ['Дания'],
      fields: ['Атомная физика'],
    },
  },
  {
    id: 'disc_atom_model',
    title: 'Модель атома Бора',
    type: 'discovery',
    basePoints: 3,
    rarity: 'common',
    description: 'Квантовая модель атома.',
    attributes: {
      year: 1913,
      countries: ['Дания'],
      fields: ['Атомная физика'],
    },
  },
];

const legacyPhysicsDeck: Deck = {
  meta: {
    id: 'nobel-physics',
    title: 'Физика: Нобель',
    version: '1.0.0',
    language: 'ru',
  },
  cards: physicsCards,
  edges: [
    {
      source: 'person_einstein',
      target: 'disc_photoelectric',
      type: 'discovery',
      weight: 2.5,
      fact: 'Объяснил законы внешнего фотоэффекта.',
    },
    {
      source: 'person_bohr',
      target: 'bridge_copenhagen',
      type: 'institution',
      weight: 2.0,
      fact: 'Основал и возглавил институт в Копенгагене.',
    },
  ],
};

describe('graph engine (data-driven)', () => {
  it('builds symmetric pair keys and falls back to default physics rules when meta omits them', () => {
    expect(makePairKey('b', 'a')).toBe('a::b');
    expect(makePairKey('a', 'b')).toBe('a::b');

    const index = buildDeckIndex(legacyPhysicsDeck);
    expect(index.cardTypes).toEqual(DEFAULT_CARD_TYPES);
    expect(index.linkTypes).toEqual(DEFAULT_LINK_TYPES);
    expect(index.computedRules).toEqual(DEFAULT_COMPUTED_RULES);
    expect(index.adjacency.get('person_einstein')?.has('disc_photoelectric')).toBe(true);
    expect(index.adjacency.get('disc_photoelectric')?.has('person_einstein')).toBe(true);
  });

  it('prioritizes explicit edge over matching computed rules', () => {
    const index = buildDeckIndex(legacyPhysicsDeck);

    // Einstein and Photoelectric share year 1921 AND field, but explicit edge must win
    const link = findLinkBetweenCards(index, 'disc_photoelectric', 'person_einstein');
    expect(link).toEqual({
      neighborCardId: 'person_einstein',
      linkType: 'discovery',
      weight: 2.5,
      source: 'explicit',
      fact: 'Объяснил законы внешнего фотоэффекта.',
    });
  });

  it('respects allowedTypePairs on default computed rules and picks highest weight match', () => {
    const index = buildDeckIndex(legacyPhysicsDeck);

    // person_bohr (person, Дания) + disc_atom_model (discovery, Дания):
    // same_country is blocked for [person, discovery], and years/fields differ -> null
    expect(findLinkBetweenCards(index, 'person_bohr', 'disc_atom_model')).toBeNull();

    // bridge_copenhagen (bridge, Дания) + disc_atom_model (discovery, Дания):
    // same_country is blocked for [bridge, discovery], so same_field ('Атомная физика') matches
    const fieldLink = findLinkBetweenCards(index, 'bridge_copenhagen', 'disc_atom_model');
    expect(fieldLink).toEqual({
      neighborCardId: 'disc_atom_model',
      linkType: 'same_field',
      weight: 1.0,
      source: 'computed',
      fact: 'Общая область: Атомная физика.',
    });

    // person_einstein (1921, Квантовая механика) + bridge_copenhagen (1921, Атомная физика):
    // matches same_year (weight 1.5)
    const yearLink = findLinkBetweenCards(index, 'person_einstein', 'bridge_copenhagen');
    expect(yearLink).toEqual({
      neighborCardId: 'bridge_copenhagen',
      linkType: 'same_year',
      weight: 1.5,
      source: 'computed',
      fact: 'Связаны одним годом: 1921.',
    });
  });

  it('evaluates multiple computed rules and selects the highest-weight rule', () => {
    const rules: ComputedLinkRule[] = [
      {
        id: 'low_rule',
        attribute: 'region',
        weight: 1.0,
        label: 'Регион',
        factTemplate: 'Регион: {value}.',
      },
      {
        id: 'high_rule',
        attribute: 'basin',
        weight: 2.2,
        label: 'Бассейн',
        factTemplate: 'Один водный бассейн: {value}.',
      },
    ];

    const cardA: Card = {
      id: 'river_nile',
      title: 'Нил',
      type: 'water' as CardType,
      basePoints: 3,
      rarity: 'common',
      description: 'Великая река Африки.',
      attributes: { region: 'Северная Африка', basin: 'Средиземное море' },
    };
    const cardB: Card = {
      id: 'sea_med',
      title: 'Средиземное море',
      type: 'water' as CardType,
      basePoints: 3,
      rarity: 'common',
      description: 'Межматериковое море.',
      attributes: { region: 'Северная Африка', basin: 'Средиземное море' },
    };

    const match = evaluateComputedLink(cardA, cardB, rules);
    expect(match).toEqual({
      linkType: 'high_rule',
      weight: 2.2,
      source: 'computed',
      fact: 'Один водный бассейн: Средиземное море.',
    });
  });

  it('supports custom deck cardTypes, linkTypes, and computedRules (e.g. Geography)', () => {
    const geoDeck: Deck = {
      meta: {
        id: 'world-geography',
        title: 'География',
        version: '1.0.0',
        language: 'ru',
        cardTypes: {
          country: { label: 'Страна', color: '#1d4ed8', emoji: '🟦' },
          city: { label: 'Город', color: '#7c3aed', emoji: '🟪' },
          water: { label: 'Вода', color: '#0284c7', emoji: '🌊' },
        },
        linkTypes: {
          capital_of: 'Столица государства',
          flows_through: 'Протекает через',
        },
        computedRules: [
          {
            id: 'same_country',
            attribute: 'countries',
            weight: 1.4,
            label: 'Одна страна',
            factTemplate: 'Находятся в одной стране: {value}.',
            allowedTypePairs: [['city', 'water']],
          },
        ],
      },
      cards: [
        {
          id: 'country_egypt',
          title: 'Египет',
          type: 'country' as CardType,
          basePoints: 2,
          rarity: 'common',
          description: 'Государство в Северной Африке.',
          attributes: { countries: ['Египет'] },
        },
        {
          id: 'city_cairo',
          title: 'Каир',
          type: 'city' as CardType,
          basePoints: 2,
          rarity: 'common',
          description: 'Столица Египта.',
          attributes: { countries: ['Египет'] },
        },
        {
          id: 'water_nile',
          title: 'Нил',
          type: 'water' as CardType,
          basePoints: 3,
          rarity: 'common',
          description: 'Река в Африке.',
          attributes: { countries: ['Египет', 'Судан'] },
        },
      ],
      edges: [
        {
          source: 'city_cairo',
          target: 'country_egypt',
          type: 'capital_of' as ExplicitLinkType,
          weight: 2.0,
          fact: 'Каир — столица Египта.',
        },
      ],
    };

    const index = buildDeckIndex(geoDeck);

    expect(index.cardTypes.water?.emoji).toBe('🌊');
    expect(index.linkTypes.capital_of).toBe('Столица государства');

    // Explicit edge works
    const explicit = findLinkBetweenCards(index, 'city_cairo', 'country_egypt');
    expect(explicit?.linkType).toBe('capital_of');
    expect(explicit?.source).toBe('explicit');

    // Computed rule works for allowed pair [city, water]
    const computedAllowed = findLinkBetweenCards(index, 'city_cairo', 'water_nile');
    expect(computedAllowed).toEqual({
      neighborCardId: 'water_nile',
      linkType: 'same_country',
      weight: 1.4,
      source: 'computed',
      fact: 'Находятся в одной стране: Египет.',
    });

    // Computed rule is blocked for [country, water] per allowedTypePairs
    expect(findLinkBetweenCards(index, 'country_egypt', 'water_nile')).toBeNull();
  });
});