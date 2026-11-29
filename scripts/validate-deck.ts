import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020';

export type CardType = 'person' | 'discovery' | 'bridge';
export type CardRarity = 'common' | 'uncommon' | 'rare';
export type ExplicitLinkType =
  | 'discovery'
  | 'mentor_student'
  | 'co_laureate'
  | 'institution'
  | 'influence';

export interface CardAttributes {
  year?: number | null;
  countries?: string[];
  fields?: string[];
}

export interface Card {
  id: string;
  title: string;
  subtitle?: string;
  type: CardType;
  basePoints: number;
  rarity: CardRarity;
  description: string;
  attributes: CardAttributes;
}

export interface Edge {
  source: string;
  target: string;
  type: ExplicitLinkType;
  weight: number;
  fact: string;
}

export interface Deck {
  meta: {
    id: string;
    title: string;
    description?: string;
    version: string;
    language: 'ru' | 'en' | 'de';
  };
  cards: Card[];
  edges: Edge[];
}

export type IssueCode =
  | 'schema-invalid'
  | 'self-loop'
  | 'missing-endpoint'
  | 'duplicate-edge'
  | 'duplicate-card-id'
  | 'disconnected'
  | 'full-degree'
  | 'explicit-degree'
  | 'density'
  | 'dead-hands';

export type CheckId =
  | 'schema'
  | 'integrity'
  | 'connectivity'
  | 'degrees'
  | 'density'
  | 'monteCarlo';

export interface ValidationIssue {
  code: IssueCode;
  message: string;
  cardId?: string;
}

export interface MonteCarloStats {
  games: number;
  deadHands: number;
  deadHandRate: number;
  averageLength: number;
}

export interface CheckResult {
  id: CheckId;
  label: string;
  ok: boolean;
  issues: ValidationIssue[];
  monteCarlo?: MonteCarloStats;
}

export interface ValidationReport {
  ok: boolean;
  results: CheckResult[];
}

export interface CardDegree {
  id: string;
  explicit: number;
  full: number;
}

export interface GraphMeasurement {
  explicitEdgeCount: number;
  hybridEdgeCount: number;
  componentCount: number;
  density: number;
  degrees: CardDegree[];
}

export interface Placement {
  id: string;
  x: number;
  y: number;
}

export interface OrderedPlayResult {
  length: number;
  deadHand: boolean;
  placements: Placement[];
}

const BOARD_SIZE = 11;
const CENTER = 5;
const SESSION_SIZE = 25;
const HAND_SIZE = 5;
const MAX_SWAPS_PER_GAME = 5;

const LIMITS = {
  minExplicitDegree: 2,
  minTotalDegree: 5,
  maxDensity: 0.35,
  maxDeadHandRateBefore15: 0.03,
  deadHandTurnThreshold: 15,
} as const;

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createMulberry32(seed: string | number): () => number {
  let state = (typeof seed === 'number' ? seed : fnv1aHash(seed)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function hasIntersection(a?: readonly string[], b?: readonly string[]): boolean {
  if (!a || !b || a.length === 0 || b.length === 0) return false;
  const setA = new Set(a);
  return b.some((item) => setA.has(item));
}

function hasComputedLink(a: Card, b: Card): boolean {
  const aa = a.attributes;
  const ba = b.attributes;

  if (aa.year != null && ba.year != null && aa.year === ba.year) {
    return true;
  }

  if (hasIntersection(aa.fields, ba.fields)) {
    return true;
  }

  const countryPairAllowed =
    (a.type === 'person' && (b.type === 'person' || b.type === 'bridge')) ||
    (b.type === 'person' && a.type === 'bridge');
  if (countryPairAllowed && hasIntersection(aa.countries, ba.countries)) {
    return true;
  }

  return false;
}

function buildAdjacency(deck: Deck): {
  explicitAdj: Map<string, Set<string>>;
  fullAdj: Map<string, Set<string>>;
  explicitEdgeCount: number;
  hybridEdgeCount: number;
} {
  const cardMap = new Map<string, Card>();
  const explicitAdj = new Map<string, Set<string>>();
  const fullAdj = new Map<string, Set<string>>();

  for (const card of deck.cards) {
    if (!cardMap.has(card.id)) {
      cardMap.set(card.id, card);
      explicitAdj.set(card.id, new Set());
      fullAdj.set(card.id, new Set());
    }
  }

  const seenExplicit = new Set<string>();
  for (const edge of deck.edges) {
    if (edge.source === edge.target) continue;
    if (!cardMap.has(edge.source) || !cardMap.has(edge.target)) continue;
    const key =
      edge.source < edge.target
        ? `${edge.source}::${edge.target}`
        : `${edge.target}::${edge.source}`;
    if (seenExplicit.has(key)) continue;
    seenExplicit.add(key);
    explicitAdj.get(edge.source)?.add(edge.target);
    explicitAdj.get(edge.target)?.add(edge.source);
  }

  const uniqueCards = Array.from(cardMap.values());
  let hybridEdgeCount = 0;

  for (let i = 0; i < uniqueCards.length; i++) {
    for (let j = i + 1; j < uniqueCards.length; j++) {
      const a = uniqueCards[i];
      const b = uniqueCards[j];
      const isExplicit = explicitAdj.get(a.id)?.has(b.id) ?? false;
      if (isExplicit || hasComputedLink(a, b)) {
        fullAdj.get(a.id)?.add(b.id);
        fullAdj.get(b.id)?.add(a.id);
        hybridEdgeCount++;
      }
    }
  }

  return {
    explicitAdj,
    fullAdj,
    explicitEdgeCount: seenExplicit.size,
    hybridEdgeCount,
  };
}

export function measureGraph(deck: Deck): GraphMeasurement {
  const { explicitAdj, fullAdj, explicitEdgeCount, hybridEdgeCount } =
    buildAdjacency(deck);

  const visited = new Set<string>();
  let componentCount = 0;

  for (const card of deck.cards) {
    if (visited.has(card.id)) continue;
    componentCount++;
    const queue: string[] = [card.id];
    visited.add(card.id);
    while (queue.length > 0) {
      const cur = queue.shift();
      if (!cur) break;
      for (const next of fullAdj.get(cur) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  const n = deck.cards.length;
  const maxEdges = (n * (n - 1)) / 2;
  const density = maxEdges > 0 ? hybridEdgeCount / maxEdges : 0;

  const degrees: CardDegree[] = deck.cards.map((card) => ({
    id: card.id,
    explicit: explicitAdj.get(card.id)?.size ?? 0,
    full: fullAdj.get(card.id)?.size ?? 0,
  }));

  return {
    explicitEdgeCount,
    hybridEdgeCount,
    componentCount,
    density,
    degrees,
  };
}

export function playOrdered(
  deck: Deck,
  orderedCardIds: readonly string[],
): OrderedPlayResult {
  if (orderedCardIds.length === 0) {
    return { length: 0, deadHand: false, placements: [] };
  }

  const { fullAdj } = buildAdjacency(deck);
  const board = new Map<string, string>();
  const placements: Placement[] = [];

  const startId = orderedCardIds[0];
  board.set(`${CENTER},${CENTER}`, startId);
  placements.push({ id: startId, x: CENTER, y: CENTER });

  const hand = orderedCardIds.slice(1, 1 + HAND_SIZE);
  const draw = orderedCardIds.slice(1 + HAND_SIZE);

  const dirs: ReadonlyArray<readonly [number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  let length = 0;

  while (hand.length > 0) {
    const emptySet = new Set<string>();
    for (const key of board.keys()) {
      const [xStr, yStr] = key.split(',');
      const x = Number(xStr);
      const y = Number(yStr);
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE) {
          const nKey = `${nx},${ny}`;
          if (!board.has(nKey)) {
            emptySet.add(nKey);
          }
        }
      }
    }

    const candidateCells = Array.from(emptySet)
      .map((key) => {
        const [x, y] = key.split(',').map(Number);
        return { key, x, y };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x);

    let bestMove: {
      handIdx: number;
      cardId: string;
      x: number;
      y: number;
      key: string;
      links: number;
    } | null = null;

    for (let i = 0; i < hand.length; i++) {
      const cardId = hand[i];
      const neighbors = fullAdj.get(cardId);
      if (!neighbors) continue;

      for (const cell of candidateCells) {
        let links = 0;
        for (const [dx, dy] of dirs) {
          const neighborId = board.get(`${cell.x + dx},${cell.y + dy}`);
          if (neighborId && neighbors.has(neighborId)) {
            links++;
          }
        }
        if (links > 0 && (!bestMove || links > bestMove.links)) {
          bestMove = {
            handIdx: i,
            cardId,
            x: cell.x,
            y: cell.y,
            key: cell.key,
            links,
          };
        }
      }
    }

    if (!bestMove) {
      return {
        length,
        deadHand: true,
        placements,
      };
    }

    board.set(bestMove.key, bestMove.cardId);
    placements.push({ id: bestMove.cardId, x: bestMove.x, y: bestMove.y });
    hand.splice(bestMove.handIdx, 1);
    const nextCard = draw.shift();
    if (nextCard) {
      hand.push(nextCard);
    }
    length++;
  }

  return {
    length,
    deadHand: false,
    placements,
  };
}

export function runMonteCarlo(
  deck: Deck,
  games = 1000,
  seed: string | number = 42,
): MonteCarloStats {
  const rng = createMulberry32(seed);
  if (deck.cards.length === 0) {
    return { games, deadHands: 0, deadHandRate: 0, averageLength: 0 };
  }

  const { fullAdj } = buildAdjacency(deck);
  const allIds = deck.cards.map((c) => c.id);

  // Match src/engine/game.ts: pick starting card from top 20% highest-degree hubs
  const sortedByDegree = [...allIds].sort(
    (a, b) => (fullAdj.get(b)?.size ?? 0) - (fullAdj.get(a)?.size ?? 0),
  );
  const hubCount = Math.max(1, Math.ceil(sortedByDegree.length * 0.2));
  const hubs = sortedByDegree.slice(0, hubCount);

  const dirs: ReadonlyArray<readonly [number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  let deadHands = 0;
  let totalLength = 0;

  for (let g = 0; g < games; g++) {
    const startId = hubs[Math.floor(rng() * hubs.length)];
    const rest = shuffle(
      allIds.filter((id) => id !== startId),
      rng,
    );
    const session = [startId, ...rest.slice(0, SESSION_SIZE - 1)];

    const board = new Map<string, string>();
    board.set(`${CENTER},${CENTER}`, session[0]);

    const hand = session.slice(1, 1 + HAND_SIZE);
    const draw = session.slice(1 + HAND_SIZE);

    let length = 0;
    let swapsUsed = 0;
    let isDead = false;

    while (hand.length > 0) {
      const emptySet = new Set<string>();
      for (const key of board.keys()) {
        const [xStr, yStr] = key.split(',');
        const x = Number(xStr);
        const y = Number(yStr);
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE) {
            const nKey = `${nx},${ny}`;
            if (!board.has(nKey)) {
              emptySet.add(nKey);
            }
          }
        }
      }

      let bestMove: {
        handIdx: number;
        cardId: string;
        key: string;
        links: number;
      } | null = null;

      for (let i = 0; i < hand.length; i++) {
        const cardId = hand[i];
        const neighbors = fullAdj.get(cardId);
        if (!neighbors) continue;

        for (const cellKey of emptySet) {
          const [xStr, yStr] = cellKey.split(',');
          const x = Number(xStr);
          const y = Number(yStr);
          let links = 0;

          for (const [dx, dy] of dirs) {
            const neighborId = board.get(`${x + dx},${y + dy}`);
            if (neighborId && neighbors.has(neighborId)) {
              links++;
            }
          }

          if (links > 0 && (!bestMove || links > bestMove.links)) {
            bestMove = { handIdx: i, cardId, key: cellKey, links };
          }
        }
      }

      if (!bestMove) {
        if (swapsUsed < MAX_SWAPS_PER_GAME && draw.length > 0) {
          // Swap lowest-degree card in hand (matches swapCard mechanic)
          let worstIdx = 0;
          let worstDeg = Infinity;
          for (let i = 0; i < hand.length; i++) {
            const deg = fullAdj.get(hand[i])?.size ?? 0;
            if (deg < worstDeg) {
              worstDeg = deg;
              worstIdx = i;
            }
          }
          hand.splice(worstIdx, 1);
          const nextCard = draw.shift();
          if (nextCard) hand.push(nextCard);
          swapsUsed++;
          continue;
        }

        isDead = true;
        break;
      }

      board.set(bestMove.key, bestMove.cardId);
      hand.splice(bestMove.handIdx, 1);
      const nextCard = draw.shift();
      if (nextCard) hand.push(nextCard);
      length++;
    }

    if (isDead && length < LIMITS.deadHandTurnThreshold) {
      deadHands++;
    }
    totalLength += length;
  }

  return {
    games,
    deadHands,
    deadHandRate: games > 0 ? deadHands / games : 0,
    averageLength: games > 0 ? totalLength / games : 0,
  };
}

export function validateDeck(
  rawDeck: unknown,
  schema: Record<string, unknown>,
  options: { games?: number; seed?: string | number } = {},
): ValidationReport {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);

  if (!validate(rawDeck)) {
    const schemaIssues: ValidationIssue[] = (validate.errors ?? []).map((err) => ({
      code: 'schema-invalid',
      message: `${err.instancePath || '/'} ${err.message ?? 'не соответствует схеме'}`,
    }));
    return {
      ok: false,
      results: [
        {
          id: 'schema',
          label: '1. JSON Schema',
          ok: false,
          issues: schemaIssues,
        },
      ],
    };
  }

  const deck = rawDeck as Deck;
  const results: CheckResult[] = [
    {
      id: 'schema',
      label: '1. JSON Schema',
      ok: true,
      issues: [],
    },
  ];

  // 2. Integrity
  const integrityIssues: ValidationIssue[] = [];
  const cardIds = new Set<string>();

  for (const card of deck.cards) {
    if (cardIds.has(card.id)) {
      integrityIssues.push({
        code: 'duplicate-card-id',
        cardId: card.id,
        message: `Дубликат ID карты: ${card.id}`,
      });
    }
    cardIds.add(card.id);
  }

  const seenEdges = new Set<string>();
  for (const edge of deck.edges) {
    if (edge.source === edge.target) {
      integrityIssues.push({
        code: 'self-loop',
        cardId: edge.source,
        message: `Петля запрещена: ${edge.source}`,
      });
      continue;
    }
    if (!cardIds.has(edge.source)) {
      integrityIssues.push({
        code: 'missing-endpoint',
        cardId: edge.source,
        message: `Несуществующая карта source: ${edge.source}`,
      });
      continue;
    }
    if (!cardIds.has(edge.target)) {
      integrityIssues.push({
        code: 'missing-endpoint',
        cardId: edge.target,
        message: `Несуществующая карта target: ${edge.target}`,
      });
      continue;
    }
    const pairKey =
      edge.source < edge.target
        ? `${edge.source}::${edge.target}`
        : `${edge.target}::${edge.source}`;
    if (seenEdges.has(pairKey)) {
      integrityIssues.push({
        code: 'duplicate-edge',
        message: `Дубликат ребра: ${edge.source} <-> ${edge.target}`,
      });
      continue;
    }
    seenEdges.add(pairKey);
  }

  results.push({
    id: 'integrity',
    label: '2. Целостность ссылок',
    ok: integrityIssues.length === 0,
    issues: integrityIssues,
  });

  // 3. Connectivity
  const measurement = measureGraph(deck);
  const connectivityIssues: ValidationIssue[] = [];
  if (measurement.componentCount > 1) {
    connectivityIssues.push({
      code: 'disconnected',
      message: `Граф несвязный: найдено компонент связности — ${measurement.componentCount}`,
    });
  }
  results.push({
    id: 'connectivity',
    label: '3. Связность графа',
    ok: connectivityIssues.length === 0,
    issues: connectivityIssues,
  });

  // 4. Vertex degrees
  const degreeIssues: ValidationIssue[] = [];
  for (const deg of measurement.degrees) {
    if (deg.explicit < LIMITS.minExplicitDegree) {
      degreeIssues.push({
        code: 'explicit-degree',
        cardId: deg.id,
        message: `Недостаточно явных связей у ${deg.id}: ${deg.explicit} (минимум ${LIMITS.minExplicitDegree})`,
      });
    }
    if (deg.full < LIMITS.minTotalDegree) {
      degreeIssues.push({
        code: 'full-degree',
        cardId: deg.id,
        message: `Недостаточно общих связей у ${deg.id}: ${deg.full} (минимум ${LIMITS.minTotalDegree})`,
      });
    }
  }
  results.push({
    id: 'degrees',
    label: '4. Степени вершин',
    ok: degreeIssues.length === 0,
    issues: degreeIssues,
  });

  // 5. Density
  const densityIssues: ValidationIssue[] = [];
  if (measurement.density > LIMITS.maxDensity) {
    densityIssues.push({
      code: 'density',
      message: `Плотность графа ${(measurement.density * 100).toFixed(1)}% превышает лимит ${(LIMITS.maxDensity * 100).toFixed(0)}%`,
    });
  }
  results.push({
    id: 'density',
    label: '5. Плотность графа',
    ok: densityIssues.length === 0,
    issues: densityIssues,
  });

  // 6. Monte Carlo
  const mcStats = runMonteCarlo(
    deck,
    options.games ?? 1000,
    options.seed ?? 42,
  );
  const mcIssues: ValidationIssue[] = [];
  if (mcStats.deadHandRate >= LIMITS.maxDeadHandRateBefore15) {
    mcIssues.push({
      code: 'dead-hands',
      message: `Доля мёртвых рук до 15 хода ${(mcStats.deadHandRate * 100).toFixed(1)}% (лимит < ${(LIMITS.maxDeadHandRateBefore15 * 100).toFixed(0)}%)`,
    });
  }
  results.push({
    id: 'monteCarlo',
    label: '6. Симуляция Монте-Карло',
    ok: mcIssues.length === 0,
    issues: mcIssues,
    monteCarlo: mcStats,
  });

  return {
    ok: results.every((r) => r.ok),
    results,
  };
}

export function run(
  argv: string[],
  log: (line: string) => void = console.log,
): number {
  const deckArg = argv[0] ?? 'src/data/decks/nobel-physics.json';
  const deckPath = path.resolve(process.cwd(), deckArg);
  const schemaPath = path.resolve(process.cwd(), 'schemas/deck.schema.json');

  if (!fs.existsSync(deckPath)) {
    log(`Файл колоды не найден: ${deckPath}`);
    return 1;
  }
  if (!fs.existsSync(schemaPath)) {
    log(`Файл схемы не найден: ${schemaPath}`);
    return 1;
  }

  const rawDeck: unknown = JSON.parse(fs.readFileSync(deckPath, 'utf-8'));
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8')) as Record<
    string,
    unknown
  >;

  const report = validateDeck(rawDeck, schema);

  for (const res of report.results) {
    log(`[${res.ok ? 'OK' : 'FAIL'}] ${res.label}`);
    for (const issue of res.issues) {
      log(`  - [${issue.code}] ${issue.message}`);
    }
  }

  if (!report.ok) {
    log('Колода не прошла проверку.');
    return 1;
  }

  log('Колода успешно прошла все проверки.');
  return 0;
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  process.exitCode = run(process.argv.slice(2));
}