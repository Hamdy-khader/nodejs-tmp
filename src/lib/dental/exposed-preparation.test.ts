import { describe, expect, it } from "vitest";
import { applyDiagnosis, type StatusEntry } from "./diagnosis-engine";
import { STATE } from "./states";
import { bridgeConnectors, buildMouthVisuals, buildToothVisual } from "./tooth-visual";

function diagnose(entries: StatusEntry[], teeth: number[], ...stateIds: number[]) {
  const result = applyDiagnosis(entries, { teeth, stateIds, now: entries.length + 1 });
  expect(result.applied).toBe(true);
  return result.entries;
}

function remove(teeth: number[]) {
  return teeth.map((toothId) => ({ toothId, stateId: STATE.prosthesisRemoval }));
}

describe("exposed preparations beneath diagnosed restorations", () => {
  it.each([
    [12, 11, 21, 22],
    [42, 41, 31, 32],
  ])("distinguishes the four supports across %i–%i–%i–%i", (...teeth) => {
    const [fixture, prepared, empty, pillar] = teeth;
    let entries = diagnose([], [prepared, empty], STATE.missing);
    entries = diagnose(entries, [fixture], STATE.implant, STATE.healingScrew);
    entries = diagnose(entries, [fixture, prepared], STATE.boneLoss);
    entries = diagnose(entries, teeth, STATE.bridge);
    const saved = structuredClone(entries);
    expect(saved).toContainEqual(
      expect.objectContaining({ toothId: fixture, stateId: STATE.abutment, auto: true }),
    );
    const before = buildMouthVisuals(entries);
    expect(bridgeConnectors(teeth, before)).toHaveLength(3);
    expect(before[fixture].abutment).toBeUndefined();
    expect(before[prepared].bridge?.pontic).toBe(true);
    expect(before[empty].bridge?.pontic).toBe(true);

    const after = buildMouthVisuals(entries, remove(teeth));
    expect(bridgeConnectors(teeth, after)).toEqual([]);
    for (const id of [fixture, prepared, pillar]) {
      expect(after[id]).toMatchObject({
        present: true,
        naturalRoot: id === pillar,
        crown: { shape: "filed", fill: "gray" },
        marker: "planned",
      });
      expect(after[id].post).toBeUndefined();
    }
    expect(entries).toEqual(saved);
    expect(after[fixture].implant).toEqual(before[fixture].implant);
    expect(after[fixture].abutment).toBeUndefined();
    expect(after[prepared].implant).toBeUndefined();
    expect(after[empty]).toMatchObject({ present: false, crown: { shape: "none" } });
  });

  it("exposes the existing grey preparation when removing a crown on either arch", () => {
    const teeth = [12, 22, 42, 32];
    const entries = diagnose([], teeth, STATE.crown);
    const mouth = buildMouthVisuals(entries, remove(teeth));
    for (const id of teeth) {
      expect(mouth[id].crown).toEqual({ shape: "filed", fill: "gray" });
    }
  });

  it("does not carry the previous preparation onto a replacement implant", () => {
    const entries = diagnose([], [16], STATE.crown);
    const work = [STATE.extraction, STATE.implant, STATE.crown, STATE.prosthesisRemoval];
    const result = buildToothVisual(
      16,
      entries,
      work.map((stateId) => ({ toothId: 16, stateId })),
    );
    expect(result.existingPreparation).toBeUndefined();
    expect(result.implant?.planned).toBe(true);
    expect(result.crown.shape).toBe("none");
  });

  it("preserves an explicit abutment and leaves plain pontics empty after removal", () => {
    const teeth = [16, 15, 14];
    let entries = diagnose([], [16], STATE.implant, STATE.abutment);
    entries = diagnose(entries, [15], STATE.missing);
    entries = diagnose(entries, [16], STATE.boneLoss);
    entries = diagnose(entries, teeth, STATE.bridge);
    const mouth = buildMouthVisuals(entries, remove(teeth));
    expect(mouth[16].abutment).toEqual({ planned: false });
    expect(mouth[16].crown.shape).toBe("none");
    expect(mouth[15].present).toBe(false);
  });
});
