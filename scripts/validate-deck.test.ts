import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  measureGraph,
  playOrdered,
  run,
  runMonteCarlo,
  validateDeck,
  type Card,
  type Deck,
  type Edge,
  type IssueCode,
} from "./validate-deck";

const schema = JSON.parse(fs.readFileSync("schemas/deck.schema.json", "utf8")) as Record<string, unknown>;
const sample = JSON.parse(fs.readFileSync("data/sample-deck.json", "utf8")) as unknown;
const tempFiles: string[] = [];

afterEach(() => {
  for (const file of tempFiles.splice(0)) fs.unlinkSync(file);
});

function card(
  id: string,
  patch: Partial<Omit<Card, "attributes">> & { attributes?: Card["attributes"] } = {},
): Card {
  return {
    id,
    title: `Карта ${id}`,
    type: "person",
    basePoints: 2,
    rarity: "common",
    description: "Описание карты для проверки инвариантов графа.",
    ...patch,
    attributes: patch.attributes ?? {},
  };
}

function influence(source: string, target: string): Edge {
  return {
    source,
    target,
    type: "influence",
    weight: 2,
    fact: "Тестовый факт достаточной длины для схемы.",
  };
}

function deckOf(cards: Card[], edges: Edge[]): Deck {
  return {
    meta: {
      id: "invariant-fixture",
      title: "Фикстура",
      version: "0.0.1",
      language: "ru",
    },
    cards,
    edges,
  };
}

function issueCodes(deck: Deck): IssueCode[] {
  return validateDeck(deck, schema).results.flatMap((result) => result.issues.map((issue) => issue.code));
}

describe("sample deck", () => {
  it("passes the JSON schema and reports the invariant failures of the demo set", () => {
    const report = validateDeck(sample, schema);
    const byId = new Map(report.results.map((result) => [result.id, result]));

    expect(byId.get("schema")?.ok).toBe(true);
    expect(byId.get("integrity")?.ok).toBe(true);
    expect(byId.get("connectivity")?.ok).toBe(true);
    expect(byId.get("degrees")?.ok).toBe(false);
    expect(byId.get("degrees")?.issues.map((issue) => issue.cardId).sort()).toEqual([
      "discovery_photoelectric",
      "discovery_quantum_hypothesis",
    ]);
    expect(byId.get("density")?.ok).toBe(false);
    expect(byId.get("monteCarlo")?.ok).toBe(true);
    expect(byId.get("monteCarlo")?.monteCarlo).toMatchObject({
      games: 1000,
      deadHands: 0,
      deadHandRate: 0,
      averageLength: 5,
    });
    expect(report.ok).toBe(false);
  });
});

describe("graph invariants", () => {
  it("rejects a document that does not match the schema", () => {
    const report = validateDeck({ meta: {} }, schema);
    expect(report.ok).toBe(false);
    expect(report.results).toHaveLength(1);
    expect(report.results[0]?.issues[0]?.code).toBe("schema-invalid");
  });

  it("rejects a self-loop, a dangling endpoint, a duplicate edge, and a duplicate id", () => {
    expect(issueCodes(deckOf([card("card_a"), card("card_b")], [influence("card_a", "card_a")]))).toContain(
      "self-loop",
    );
    expect(issueCodes(deckOf([card("card_a"), card("card_b")], [influence("card_a", "missing_card")]))).toContain(
      "missing-endpoint",
    );
    expect(
      issueCodes(deckOf([card("card_a"), card("card_b")], [influence("card_a", "card_b"), influence("card_b", "card_a")])),
    ).toContain("duplicate-edge");
    expect(issueCodes(deckOf([card("card_a"), card("card_a")], []))).toContain("duplicate-card-id");
  });

  it("counts a shared attribute once when an explicit edge is also present", () => {
    const measurement = measureGraph(
      deckOf(
        [
          card("card_a", { attributes: { fields: ["Квантовая физика"] } }),
          card("card_b", { attributes: { fields: ["Квантовая физика"] } }),
        ],
        [influence("card_a", "card_b")],
      ),
    );
    expect(measurement.explicitEdgeCount).toBe(1);
    expect(measurement.hybridEdgeCount).toBe(1);
    expect(measurement.degrees).toEqual([
      { id: "card_a", explicit: 1, full: 1 },
      { id: "card_b", explicit: 1, full: 1 },
    ]);
  });

  it("builds computed links by year, field, and the country pair rule", () => {
    const sameYear = measureGraph(
      deckOf(
        [
          card("card_a", { type: "person", attributes: { year: 1921 } }),
          card("card_b", { type: "discovery", attributes: { year: 1921 } }),
        ],
        [],
      ),
    );
    expect(sameYear.hybridEdgeCount).toBe(1);

    const sameField = measureGraph(
      deckOf(
        [
          card("card_a", { attributes: { fields: ["Оптика"] } }),
          card("card_b", { attributes: { fields: ["Оптика", "Тепло"] } }),
        ],
        [],
      ),
    );
    expect(sameField.hybridEdgeCount).toBe(1);

    const people = measureGraph(
      deckOf(
        [
          card("card_a", { type: "person", attributes: { countries: ["Дания"] } }),
          card("card_b", { type: "person", attributes: { countries: ["Дания"] } }),
        ],
        [],
      ),
    );
    expect(people.hybridEdgeCount).toBe(1);

    const personBridge = measureGraph(
      deckOf(
        [
          card("card_a", { type: "person", attributes: { countries: ["Дания"] } }),
          card("card_b", { type: "bridge", attributes: { countries: ["Дания"] } }),
        ],
        [],
      ),
    );
    expect(personBridge.hybridEdgeCount).toBe(1);

    const personDiscovery = measureGraph(
      deckOf(
        [
          card("card_a", { type: "person", attributes: { countries: ["Дания"] } }),
          card("card_b", { type: "discovery", attributes: { countries: ["Дания"] } }),
        ],
        [],
      ),
    );
    expect(personDiscovery.hybridEdgeCount).toBe(0);
    expect(personDiscovery.componentCount).toBe(2);
  });

  it("reports a disconnected graph and a dead hand before move 15", () => {
    const report = validateDeck(deckOf([card("card_a"), card("card_b")], []), schema);
    const codes = report.results.flatMap((result) => result.issues.map((issue) => issue.code));
    expect(codes).toContain("disconnected");
    expect(codes).toContain("full-degree");
    expect(codes).toContain("explicit-degree");
    expect(codes).toContain("dead-hands");
    expect(report.results.find((result) => result.id === "density")?.ok).toBe(true);
    expect(report.results.find((result) => result.id === "monteCarlo")?.monteCarlo?.averageLength).toBe(0);
  });
});

describe("greedy session", () => {
  it("places a linked card on the orthogonal cell with the smallest coordinates", () => {
    const deck = deckOf(
      [
        card("card_a", { attributes: { year: 1921 } }),
        card("card_b", { attributes: { year: 1921 } }),
      ],
      [],
    );
    expect(playOrdered(deck, ["card_a", "card_b"])).toEqual({
      length: 1,
      deadHand: false,
      placements: [
        { id: "card_a", x: 5, y: 5 },
        { id: "card_b", x: 5, y: 4 },
      ],
    });
  });

  it("does not treat a shared country as a link between a person and a discovery", () => {
    const blocked = deckOf(
      [
        card("card_a", { type: "person", attributes: { countries: ["Дания"] } }),
        card("card_b", { type: "discovery", attributes: { countries: ["Дания"] } }),
      ],
      [],
    );
    expect(playOrdered(blocked, ["card_a", "card_b"]).deadHand).toBe(true);

    const allowed = deckOf(
      [
        card("card_a", { type: "person", attributes: { countries: ["Дания"] } }),
        card("card_b", { type: "bridge", attributes: { countries: ["Дания"] } }),
      ],
      [],
    );
    expect(playOrdered(allowed, ["card_a", "card_b"]).deadHand).toBe(false);
  });

  it("repeats the same Monte Carlo result for the same seed", () => {
    const deck = deckOf(
      [
        card("card_a"),
        card("card_b"),
        card("card_c"),
        card("card_d"),
        card("card_e", { attributes: { year: 1900 } }),
        card("card_f", { attributes: { year: 1900 } }),
      ],
      [influence("card_a", "card_b"), influence("card_b", "card_c")],
    );
    expect(runMonteCarlo(deck, 25, "repeat")).toEqual(runMonteCarlo(deck, 25, "repeat"));
  });
});

describe("cli", () => {
  it("fails the sample deck with explicit degree and density errors", () => {
    const lines: string[] = [];
    const code = run(["data/sample-deck.json"], (line) => lines.push(line));
    const text = lines.join("\n");
    expect(code).toBe(1);
    expect(text).toContain("[OK] 1. JSON Schema");
    expect(text).toContain("[explicit-degree]");
    expect(text).toContain("discovery_photoelectric");
    expect(text).toContain("discovery_quantum_hypothesis");
    expect(text).toContain("[density]");
    expect(text).toContain("Колода не прошла проверку.");
  });

  it("fails with a self-loop error when the deck is artificially broken", () => {
    const deck = deckOf([card("card_a"), card("card_b")], [influence("card_a", "card_a")]);
    const file = path.join(os.tmpdir(), `factchain-loop-${process.pid}.json`);
    tempFiles.push(file);
    fs.writeFileSync(file, JSON.stringify(deck));
    const lines: string[] = [];
    const code = run([file], (line) => lines.push(line));
    expect(code).toBe(1);
    expect(lines.join("\n")).toContain("[self-loop]");
    expect(lines.join("\n")).toContain("Петля запрещена: card_a");
  });
});
