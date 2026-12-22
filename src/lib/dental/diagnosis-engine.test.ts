import { describe, expect, it } from "vitest";
import {
  BRIDGE_PILLAR_MESSAGE,
  INLAY_TEETH_MESSAGE,
  SELECT_TOOTH_MESSAGE,
  applyDiagnosis,
  removeDiagnosis,
  setExtraDiagnosis,
  type StatusEntry,
} from "@/lib/dental/diagnosis-engine";
import { GENERAL_STATE_IDS } from "@/lib/dental/states";
import { bridgeConnectors, buildMouthVisuals } from "@/lib/dental/tooth-visual";

// Expected results below were recorded from the reference implementation by
// applying every diagnosis button to tooth 16 in a known starting state.
function tooth(toothId: number, ...stateIds: number[]): StatusEntry[] {
  return stateIds.map((stateId) => ({ toothId, stateId }));
}

function ids(entries: StatusEntry[], toothId: number) {
  return entries
    .filter((entry) => entry.toothId === toothId)
    .map((entry) => entry.stateId)
    .join(".");
}

function apply(start: StatusEntry[], teeth: number[], stateIds: number[], title?: string) {
  return applyDiagnosis(start, { teeth, stateIds, title, now: 1 });
}

const BUTTONS: [string, number[]][] = [
  ["2", [2]],
  ["1", [1]],
  ["30", [30]],
  ["16", [16]],
  ["28", [28]],
  ["415", [415]],
  ["29", [29]],
  ["419", [419]],
  ["417", [417]],
  ["418", [418]],
  ["4", [4]],
  ["5", [5]],
  ["18", [18]],
  ["3", [3]],
  ["201", [201]],
  ["7", [7]],
  ["34", [34]],
  ["11+13", [11, 13]],
  ["11+12", [11, 12]],
  ["9", [9]],
  ["26", [26]],
  ["300", [300]],
  ["401", [401]],
  ["413", [413]],
  ["412", [412]],
  ["208", [208]],
  ["31", [31]],
];

// Starting states: root treated tooth, crowned tooth, implant with healing screw.
const RECORDED: Record<string, [string, string, string]> = {
  "2": ["2", "2", "2"],
  "1": ["1", "1", "1"],
  "30": ["201.30", "30", "30"],
  "16": ["201.16", "16", "16"],
  "28": ["201.28", "28", "28"],
  "415": ["1.201.415", "19.9.415", "11.12.415"],
  "29": ["201.29", "29", "29"],
  "419": ["1.201.419", "19.9.419", "11.12.419"],
  "417": ["1.201.417", "19.9.417", "11.12.417"],
  "418": ["1.201.418", "19.9.418", "11.12.418"],
  "4": ["201.4", "4", "4"],
  "5": ["201.5", "5", "5"],
  "18": ["201.18", "18", "18"],
  "3": ["201.3", "3", "3"],
  "201": ["1.201", "201.19.9", "1.201"],
  "7": ["201.7", "7.9", "7"],
  "34": ["1.201.34", "34.19.9", "1.34"],
  "11+13": ["11.13", "11.13.9", "11.13"],
  "11+12": ["11.12", "11.12.9", "11.12"],
  "9": ["201.19.9", "19.9", "11.13.9"],
  "26": ["201.26", "26", "26"],
  "300": ["2.201.300", "2.19.9.300", "11.12.300"],
  "401": ["1.201.401", "19.9.401", "11.12.401"],
  "413": ["1.201.413", "19.9.413", "11.12.413"],
  "412": ["1.201.412", "19.9.412", "11.12.412"],
  "208": ["1.201.208", "19.9.208", "11.12.208"],
  "31": ["31", "31", "31"],
};

describe("applyDiagnosis on a tooth that already has findings", () => {
  const starts: [string, StatusEntry[]][] = [
    ["root treated", tooth(16, 1, 201)],
    ["crowned", tooth(16, 19, 9)],
    ["implant with healing screw", tooth(16, 11, 12)],
  ];
  for (const [label, stateIds] of BUTTONS) {
    starts.forEach(([startName, start], index) => {
      it(`${label} on a ${startName} tooth gives ${RECORDED[label][index]}`, () => {
        const result = apply(start, [16], stateIds, label === "208" ? "Cyst" : undefined);
        expect(result.applied).toBe(true);
        expect(ids(result.entries, 16)).toBe(RECORDED[label][index]);
      });
    });
  }
});

describe("applyDiagnosis on intact and simple teeth", () => {
  const cases: [string, StatusEntry[], number[], string][] = [
    ["caries on an intact tooth", tooth(16, 1), [3], "3"],
    ["root treatment keeps the natural tooth", tooth(16, 1), [201], "1.201"],
    ["crown files the tooth", tooth(16, 1), [9], "19.9"],
    ["dentures mark a natural tooth missing", tooth(16, 1), [300], "2.300"],
    ["root treatment on a missing tooth restores it", tooth(16, 2), [201], "1.201"],
    ["a pin on a missing tooth restores it", tooth(16, 2), [34], "1.34"],
    ["crown on a missing tooth", tooth(16, 2), [9], "19.9"],
    ["dentures over a missing tooth", tooth(16, 2), [300], "2.300"],
    ["amalgam next to a discoloration", tooth(16, 30), [4], "30.4"],
    ["caries next to a discoloration", tooth(16, 30), [3], "30.3"],
    ["root treatment goes before a crown finding", tooth(16, 30), [201], "201.30"],
    ["dentures over a discolored tooth", tooth(16, 30), [300], "2.30.300"],
    ["radix keeps a root finding first", tooth(16, 1, 415), [29], "415.29"],
    ["missing keeps a root finding", tooth(16, 1, 415), [2], "2.415"],
    ["a pin keeps the root finding last", tooth(16, 1, 415), [34], "1.34.415"],
  ];
  for (const [name, start, stateIds, expected] of cases) {
    it(name, () => expect(ids(apply(start, [16], stateIds).entries, 16)).toBe(expected));
  }
});

describe("bridges", () => {
  it.each([
    { span: [16, 15, 14, 13], support: 15 },
    { span: [33, 34, 35, 36], support: 35 },
  ])("keeps the bridge when a post replaces the filing at $support", ({ span, support }) => {
    for (const treated of [false, true]) {
      const start = span.flatMap((id) => tooth(id, 1));
      const before = treated ? apply(start, [support], [201]).entries : start;
      const bridge = apply(before, span, [15]).entries;
      expect(ids(bridge, support)).toBe(treated ? "201.19.15" : "19.15");
      const after = apply(bridge, [support], [7]).entries;
      expect(ids(after, support)).toBe(treated ? "201.7.15" : "7.15");
      const mouth = buildMouthVisuals(after);
      expect(mouth[support]).toMatchObject({
        post: { planned: false },
        crown: { shape: "natural", fill: "gray" },
        bridge: { planned: false, pontic: false },
      });
      expect(bridgeConnectors(span, mouth)).toHaveLength(3);
    }
  });

  it("files every pillar and keeps the missing tooth as a pontic", () => {
    const start = [...tooth(14, 1), ...tooth(15, 2), ...tooth(16, 1)];
    const result = apply(start, [14, 15, 16], [15]);
    expect([14, 15, 16].map((t) => ids(result.entries, t))).toEqual(["19.15", "2.15", "19.15"]);
    expect(result.message).toBeUndefined();
  });

  it("rests on an implant with its abutment", () => {
    const start = [...tooth(14, 1), ...tooth(15, 2), ...tooth(16, 11, 13)];
    const result = apply(start, [14, 15, 16], [15]);
    expect(ids(result.entries, 16)).toBe("11.13.15");
  });

  it("files only the natural pillar when all three teeth have a bone loss finding", () => {
    const span = [14, 15, 16];
    let entries = span.flatMap((id) => tooth(id, 1));
    entries = apply(entries, [15], [2]).entries;
    entries = apply(entries, [16], [11, 12]).entries;
    entries = apply(entries, span, [413]).entries;
    entries = apply(entries, span, [15]).entries;
    expect(span.map((id) => ids(entries, id))).toEqual(["19.15.413", "2.15.413", "11.13.15.413"]);
    expect(entries.find((entry) => entry.stateId === 13)).toMatchObject({
      toothId: 16,
      auto: true,
    });

    const reapplied = apply(entries, span, [15]).entries;
    expect(reapplied).toEqual(entries);
    const pillar = reapplied.find((entry) => entry.toothId === 14 && entry.stateId === 15)!;
    const removed = removeDiagnosis(reapplied, pillar);
    expect(span.map((id) => ids(removed, id))).toEqual(["413", "2.15.413", "11.13.15.413"]);
  });

  it("replaces a crown, a radix and dentures", () => {
    const start = [...tooth(14, 2, 300), ...tooth(15, 29), ...tooth(16, 19, 9)];
    const result = apply(start, [14, 15, 16], [15]);
    expect([14, 15, 16].map((t) => ids(result.entries, t))).toEqual(["2.15", "19.15", "19.15"]);
  });

  it("warns but still applies without two pillars", () => {
    const start = [...tooth(14, 2), ...tooth(15, 2), ...tooth(16, 1)];
    const result = apply(start, [14, 15, 16], [15]);
    expect(result.applied).toBe(true);
    expect(result.message).toBe(BRIDGE_PILLAR_MESSAGE);
  });
});

describe("automatic filing with stacked findings", () => {
  it.each([9, 15])("keeps restoration %i when its support changes", (restoration) => {
    const span = restoration === 15 ? [16, 15, 14] : [15];
    const start = span.flatMap((id) => tooth(id, 1));
    const restored = apply(start, span, [restoration]).entries;
    // A fixture added after the restoration retains the selected fitting.
    const capped = apply(restored, [15], [11, 12]).entries;
    expect(ids(capped, 15)).toBe(`11.12.${restoration}`);
    expect(buildMouthVisuals(capped)[15]).toMatchObject({
      implant: { planned: false },
      healingCap: { planned: false },
      crown: { shape: "natural", fill: "gray" },
    });
    const implant = apply(start, [15], [11, 13]).entries;
    const covered = apply(implant, span, [restoration]).entries;
    for (const finding of [201, 34]) {
      const { entries } = apply(covered, [15], [finding]);
      expect(ids(entries, 15)).toBe(`${finding}.${restoration}`);
    }
  });

  it("preserves an existing abutment and custom finding when crowning an implant", () => {
    const start = [...tooth(16, 11), { toothId: 16, stateId: 13, title: "Abutment" }];
    const withNote = apply(start, [16], [208], "Review").entries;
    const { entries } = apply(withNote, [16], [9]);
    expect(ids(entries, 16)).toBe("11.13.9.208");
    expect(entries).toContainEqual(start[1]);
    expect(entries).toContainEqual(withNote[2]);
  });

  // Exercise saved stacks in either order, including those loaded from reports.
  const cases: [string, number[], string][] = [
    ["natural root", [201, 3], "201.19"],
    ["post", [201, 7], "201.7"],
    ["implant with healing screw", [11, 12], "11.13"],
    ["implant with abutment", [11, 13], "11.13"],
    ["one-phase implant", [10], "10"],
    ["mini implant", [318], "318"],
    ["alternate implant", [322], "322"],
    ["missing tooth", [2], "2"],
  ];
  it.each(cases)("checks every tooth and general finding with %s", (_, base, expected) => {
    for (const quadrant of [1, 2, 3, 4]) {
      const teeth = Array.from({ length: 8 }, (_, i) => quadrant * 10 + i + 1);
      for (const [index, id] of teeth.entries()) {
        const first = Math.max(0, Math.min(index - 1, 5));
        const span = teeth.slice(first, first + 3);
        const neighbours = span.filter((t) => t !== id).flatMap((t) => tooth(t, 1));
        for (const finding of GENERAL_STATE_IDS) {
          const stackInOrder = [...base, finding];
          for (const stack of [stackInOrder, [...stackInOrder].reverse()]) {
            const start = [...neighbours, ...tooth(id, ...stack)];
            const context = `tooth ${id}, stack ${stack}`;
            const bridge = apply(start, span, [15]);
            expect(ids(bridge.entries, id), context).toBe(`${expected}.15.${finding}`);
            const crown = apply(start, [id], [9]);
            // Only a bridge retains a missing tooth as a pontic.
            const crownBase = expected === "2" ? "19" : expected;
            expect(ids(crown.entries, id), context).toBe(`${crownBase}.9.${finding}`);
          }
        }
      }
    }
  });
});

describe("validation and placement", () => {
  it("refuses an inlay on a front tooth", () => {
    const start = tooth(11, 1);
    const result = apply(start, [11], [18]);
    expect(result.applied).toBe(false);
    expect(result.message).toBe(INLAY_TEETH_MESSAGE);
    expect(result.entries).toBe(start);
  });

  it("refuses the whole selection when one tooth cannot take an inlay", () => {
    expect(apply([...tooth(13, 1), ...tooth(14, 1)], [13, 14], [18]).applied).toBe(false);
  });

  it("asks for a tooth before applying a tooth state", () => {
    const result = apply(tooth(16, 1), [], [3]);
    expect(result).toMatchObject({ applied: false, message: SELECT_TOOTH_MESSAGE });
  });

  it("puts a whole-mouth finding on tooth 0 when nothing is selected", () => {
    const result = apply(tooth(16, 1), [], [401]);
    expect(ids(result.entries, 0)).toBe("401");
    expect(ids(result.entries, 16)).toBe("1");
  });

  it("attaches a whole-mouth finding to the selected teeth", () => {
    const result = apply([...tooth(16, 1), ...tooth(26, 1)], [16, 26], [401]);
    expect([ids(result.entries, 16), ids(result.entries, 26), ids(result.entries, 0)]).toEqual([
      "1.401",
      "1.401",
      "",
    ]);
  });

  it("titles a custom finding with the typed text", () => {
    const result = apply(tooth(16, 1), [16], [208], "Cyst");
    expect(result.entries.find((entry) => entry.stateId === 208)?.title).toBe("Cyst");
  });
});

describe("drifted teeth", () => {
  const mouth = () => [...tooth(15, 1), ...tooth(16, 1), ...tooth(17, 1)];

  it("moves forward and leaves the old place missing", () => {
    const result = apply(mouth(), [16], [420]);
    expect([15, 16, 17].map((t) => ids(result.entries, t))).toEqual(["1.420", "2", "1"]);
    expect(result.entries.find((entry) => entry.stateId === 420)?.title).toBe("Drifted (16 → 15)");
  });

  it("moves back", () => {
    const result = apply(mouth(), [16], [421]);
    expect([15, 16, 17].map((t) => ids(result.entries, t))).toEqual(["1", "2", "1.421"]);
  });

  it("crosses the midline", () => {
    const result = apply([...tooth(11, 1), ...tooth(21, 1)], [11], [420]);
    expect(result.entries.find((entry) => entry.stateId === 420)).toMatchObject({
      toothId: 21,
      title: "Drifted (11 → 21)",
    });
  });

  it("stays on the last tooth when drifting back", () => {
    const result = apply(tooth(18, 1), [18], [421]);
    expect(ids(result.entries, 18)).toBe("2.421");
  });
});

describe("editing chips", () => {
  it("removes the filing together with its crown", () => {
    const entries = tooth(16, 201, 19, 9);
    const crown = entries[2];
    expect(ids(removeDiagnosis(entries, crown), 16)).toBe("201");
  });

  it("stores picked details on the chip title", () => {
    const { entries, ts } = apply(tooth(16, 1), [16], [3]);
    const next = setExtraDiagnosis(entries, { ts, stateId: 3, teeth: [16] }, ["M", "O"], " - M, O");
    expect(next.find((entry) => entry.stateId === 3)).toMatchObject({
      title: "Caries - M, O",
      baseTitle: "Caries",
      extraDiagnosis: "M,O",
    });
  });
});
