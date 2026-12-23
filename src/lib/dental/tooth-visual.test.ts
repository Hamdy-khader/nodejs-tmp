import { describe, expect, it } from "vitest";
import type { StatusEntry } from "@/lib/dental/diagnosis-engine";
import { importedBridgeEntries } from "@/test/fixtures/imported-bridge-chart";
import { entriesFromApi, entriesToApi } from "./plan-diagnosis";
import { treatmentState } from "./treatment-engine";
import {
  bridgeConnectors,
  buildMouthVisuals,
  buildToothVisual,
  dentureRuns,
  type PlannedState,
} from "@/lib/dental/tooth-visual";

const at = (toothId: number, stateId: number, extraDiagnosis?: string): StatusEntry => ({
  toothId,
  stateId,
  extraDiagnosis,
});
const plan = (toothId: number, ...stateIds: number[]): PlannedState[] =>
  stateIds.map((stateId) => ({ toothId, stateId }));

describe("diagnosis drawings", () => {
  it("leaves an explicitly unspecified source cell blank, including after save/reload", () => {
    const entries = importedBridgeEntries().filter((entry) => entry.toothId === 22);
    const reloaded = entriesFromApi(22, entriesToApi(entries));
    expect(buildToothVisual(22, reloaded)).toMatchObject({
      present: false,
      naturalRoot: false,
      crown: { shape: "none" },
      marker: "none",
    });
    expect(buildToothVisual(22, reloaded, plan(22, 11, 13, 9))).toMatchObject({
      present: true,
      implant: { planned: true },
      abutment: { planned: true },
      crown: { fill: "planned" },
      marker: "planned",
    });
    expect(buildToothVisual(22, [...reloaded, at(22, 1)])).toMatchObject({
      present: true,
      naturalRoot: true,
      marker: "none",
    });
  });

  it("does not hide natural teeth for ordinary custom findings", () => {
    expect(
      buildToothVisual(22, [{ toothId: 22, stateId: 208, title: "Review mobility" }]),
    ).toMatchObject({ present: true, naturalRoot: true, marker: "status" });
  });

  it("retains every support, pontic and bridge connection in the imported full-mouth case", () => {
    const visuals = buildMouthVisuals(importedBridgeEntries());
    for (const tooth of [11, 13, 14, 17, 31, 33, 41, 43]) {
      expect(visuals[tooth]).toMatchObject({
        naturalRoot: false,
        implant: { planned: false },
        abutment: { planned: false },
        bridge: { pontic: false },
      });
    }
    for (const tooth of [12, 15, 16, 32, 42]) {
      expect(visuals[tooth]).toMatchObject({ naturalRoot: false, bridge: { pontic: true } });
      expect(visuals[tooth].implant).toBeUndefined();
    }
    expect(
      bridgeConnectors([18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], visuals),
    ).toHaveLength(6);
    expect(
      bridgeConnectors([48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38], visuals),
    ).toHaveLength(5);
  });
  it("hides a missing tooth and leaves its number plain", () => {
    expect(buildToothVisual(16, [at(16, 2)])).toMatchObject({ present: false, marker: "none" });
  });

  it("draws one caries spot per picked surface", () => {
    const visual = buildToothVisual(16, [at(16, 3, "M,O")]);
    expect(visual.spots).toEqual([
      { kind: "caries", surface: "M", planned: false, detailed: true },
      { kind: "caries", surface: "O", planned: false, detailed: true },
    ]);
    expect(visual.marker).toBe("detailed");
  });

  it("draws the default spot when no surface was picked", () => {
    expect(buildToothVisual(16, [at(16, 4)]).spots).toEqual([
      { kind: "amalgam", surface: undefined, planned: false },
    ]);
  });

  it("replaces the crown with a core under a post", () => {
    const visual = buildToothVisual(16, [at(16, 201), at(16, 7)]);
    expect(visual).toMatchObject({ rootCanal: { planned: false }, post: { planned: false } });
    expect(visual.crown).toEqual({ shape: "core", fill: "gray" });
  });

  it("covers the filing with a grey crown", () => {
    expect(buildToothVisual(16, [at(16, 19), at(16, 9)]).crown).toEqual({
      shape: "natural",
      fill: "gray",
    });
  });

  it("draws a pontic for a bridge over a missing tooth", () => {
    const visual = buildToothVisual(15, [at(15, 2), at(15, 15)]);
    expect(visual).toMatchObject({ present: true, naturalRoot: false, bridge: { pontic: true } });
  });

  it("draws an implant with its abutment and no crown", () => {
    const visual = buildToothVisual(16, [at(16, 11), at(16, 13)]);
    expect(visual).toMatchObject({
      present: true,
      naturalRoot: false,
      abutment: { planned: false },
    });
    expect(visual.crown.shape).toBe("none");
  });

  it("puts a white denture tooth on a missing socket", () => {
    const visual = buildToothVisual(33, [at(33, 2), at(33, 300)]);
    expect(visual).toMatchObject({
      present: true,
      naturalRoot: false,
      dentures: { planned: false },
    });
    expect(visual.crown.fill).toBe("white");
  });

  it("marks a whole-mouth finding on the tooth with the circle only", () => {
    const visual = buildToothVisual(11, [at(11, 1), at(11, 412)]);
    expect(visual).toMatchObject({ marker: "status", spots: [], present: true });
  });

  it("keeps the root and draws no crown for a radix", () => {
    expect(buildToothVisual(26, [at(26, 29)])).toMatchObject({
      naturalRoot: true,
      crown: { shape: "none" },
    });
  });
});

describe("treatment drawings", () => {
  it("replaces an extracted tooth with a green cross", () => {
    const visual = buildToothVisual(18, [at(18, 1)], plan(18, 33));
    expect(visual).toMatchObject({ present: false, extraction: true, marker: "planned" });
  });

  it("builds extraction, implant, abutment and crown on one tooth", () => {
    const visual = buildToothVisual(24, [at(24, 1)], plan(24, 33, 11, 13, 9));
    expect(visual).toMatchObject({
      present: true,
      extraction: false,
      implant: { planned: true },
      abutment: { planned: true },
      crown: { shape: "natural", fill: "planned" },
    });
  });

  it("shows root canal and post under a planned crown", () => {
    const visual = buildToothVisual(26, [at(26, 1)], plan(26, 201, 6, 9));
    expect(visual).toMatchObject({
      rootCanal: { planned: true },
      post: { planned: true },
      crown: { shape: "natural", fill: "planned" },
    });
  });

  it("replays the planned core after the root beneath an existing crown changes", () => {
    const fixture = [at(18, 11), at(18, 12)];
    const overlay = buildToothVisual(18, [...fixture, at(18, 9)], plan(18, 6));
    expect(overlay.implant).toBeDefined();
    expect(overlay.crown).toEqual({ shape: "core", fill: "planned" });
    expect(overlay.post).toBeUndefined();
    expect(overlay.healingCap).toBeUndefined();
    expect(buildToothVisual(18, fixture, plan(18, 6))).toEqual(
      expect.objectContaining({ crown: { shape: "none", fill: "white" } }),
    );
  });

  it("reveals the underlying support when removing a bridge", () => {
    const existing = [at(15, 201), at(15, 7), at(15, 15)];
    const stripped = buildToothVisual(15, existing, plan(15, 200));
    expect(stripped.crown).toEqual({ shape: "core", fill: "gray" });
    expect(stripped.bridge).toBeUndefined();
    expect(stripped.rootCanal).toEqual({ planned: false, defective: false });
    expect(buildToothVisual(15, [at(15, 19), at(15, 15)], plan(15, 200)).crown).toEqual({
      shape: "filed",
      fill: "gray",
    });
  });

  it("applies repeated post preparation at its position in the plan", () => {
    const existing = [at(11, 201), at(11, 7), at(11, 15)];
    const sequence = [200, 315, 15, 200, 8, 6, 9];
    expect(buildToothVisual(11, existing, plan(11, ...sequence)).post).toEqual({ planned: true });
    const prepared = buildToothVisual(11, existing, plan(11, ...sequence, 8));
    expect(prepared.crown.shape).toBe("none");
    expect(prepared.post).toBeUndefined();
    const newBridge = buildToothVisual(11, existing, plan(11, ...sequence, 8, 15));
    expect(newBridge.bridge?.planned).toBe(true);
    expect(newBridge.post).toBeUndefined();
    expect(newBridge.rootCanal?.planned).toBe(false);
  });

  it("clears the existing post during post preparation, even under a later crown", () => {
    const existing = [at(16, 201), at(16, 7), at(16, 9)];
    const prepared = buildToothVisual(16, existing, plan(16, 8));
    expect(prepared.post).toBeUndefined();
    expect(prepared.crown.shape).toBe("none");
    const crowned = buildToothVisual(16, existing, plan(16, 8, 9));
    expect(crowned.post).toBeUndefined();
    expect(crowned.rootCanal).toMatchObject({ planned: false });
    expect(crowned.crown.fill).toBe("planned");
    expect(buildToothVisual(16, existing, plan(16, 8, 6, 9)).post).toEqual({ planned: true });
  });

  it("keeps the crown over a filing whose row comes after it", () => {
    for (const steps of [plan(16, 9, 19), plan(16, 19, 9)]) {
      expect(buildToothVisual(16, [at(16, 1)], steps).crown).toEqual({
        shape: "natural",
        fill: "planned",
      });
    }
    expect(buildToothVisual(16, [at(16, 1)], plan(16, 19)).crown.shape).toBe("filed");
  });

  it("keeps an untreated caries red next to planned work elsewhere", () => {
    const visual = buildToothVisual(22, [at(22, 3)], plan(21, 27));
    expect(visual.spots).toEqual([{ kind: "caries", surface: undefined, planned: false }]);
    expect(visual.marker).toBe("status");
  });

  it("turns the number green for treatments that draw nothing", () => {
    expect(buildToothVisual(28, [at(28, 1)], plan(28, 14)).marker).toBe("planned");
  });

  it("draws a temporary bridge in beige", () => {
    const visual = buildToothVisual(32, [at(32, 1)], plan(32, 315));
    expect(visual.crown.fill).toBe("temporary");
    expect(visual.bridge).toMatchObject({ temporary: true, planned: true });
  });

  it.each([12, 924])("shows only the latest implant fitting after a cap (%i)", (cap) => {
    const implant = [at(16, 11), at(16, 13), at(16, 15)];
    const healing = buildToothVisual(16, implant, plan(16, cap));
    expect(healing.implant).toMatchObject({ planned: false });
    expect(healing.healingCap).toEqual(
      cap === 924 ? { planned: true, gingivaFormer: true } : { planned: true },
    );
    expect(healing.abutment).toBeUndefined();
    expect(healing.bridge).toBeUndefined();
    expect(healing.crown.shape).toBe("none");

    const restored = buildToothVisual(16, implant, plan(16, cap, 13, 15));
    expect(restored.healingCap).toBeUndefined();
    expect(restored.abutment).toEqual({ planned: true });
    expect(restored.bridge).toMatchObject({ planned: true, pontic: false });
  });

  it("clears socket decorations when replacing an implant", () => {
    const entries = [at(16, 11), at(16, 13), at(16, 15), at(16, 420)];
    const visual = buildToothVisual(16, entries, plan(16, 320, 302, 11, 13, 9));
    expect(visual).toMatchObject({
      implant: { planned: true },
      abutment: { planned: true },
      crown: { fill: "planned" },
    });
    expect(visual.bar).toBeUndefined();
    expect(visual.attachment).toBeUndefined();
    expect(visual.drift).toBeUndefined();
    expect(visual.bridge).toBeUndefined();
  });
});

describe("planned Overdenture on mixed supports", () => {
  const arch = [43, 42, 41, 31, 32, 33];
  const incisors = [42, 41, 31, 32];
  const stateFor = (catalogItemKey: string) =>
    treatmentState({ catalogSectionKey: "dentures", catalogGroupKey: "dentures", catalogItemKey });

  it("keeps four treated roots and both implants through partial removal across the midline", () => {
    // The lower arch from renewal-15 and renewal-21. The implant on 43
    // already exists, while the implant on 33 replaces a bridge support.
    const entries = [
      at(43, 11),
      at(43, 13),
      at(43, 15),
      ...incisors.flatMap((id) => [at(id, 201), at(id, 7), at(id, 15)]),
      at(33, 19),
      at(33, 15),
    ];
    const work = [
      ...incisors.flatMap((id) => plan(id, 200, 315, 9)),
      ...plan(33, 200, 315, 33, 11, 12, 13, 9, 15),
      ...arch.flatMap((id) => plan(id, stateFor("overdenture"))),
    ];
    const mouth = buildMouthVisuals(entries, work);
    expect(dentureRuns(arch, mouth)).toEqual([{ teeth: arch, planned: true }]);
    expect(bridgeConnectors(arch, mouth)).toEqual([]);
    expect(mouth[43]).toMatchObject({ implant: { planned: false }, abutment: { planned: false } });
    expect(mouth[33]).toMatchObject({ implant: { planned: true }, abutment: { planned: true } });
    for (const id of incisors) {
      expect(mouth[id]).toMatchObject({
        naturalRoot: true,
        rootCanal: { planned: false },
        post: { planned: false },
        crown: { shape: "natural", fill: "planned" },
      });
    }

    const removed = buildMouthVisuals(entries, [...work, ...plan(41, 200), ...plan(31, 200)]);
    expect(dentureRuns(arch, removed).map((run) => run.teeth)).toEqual([
      [43, 42],
      [32, 33],
    ]);
    for (const id of [41, 31]) {
      expect(removed[id]).toMatchObject({
        naturalRoot: true,
        rootCanal: { planned: false },
        post: { planned: false },
        crown: { shape: "core" },
      });
    }
    for (const id of [43, 42, 32, 33]) expect(removed[id]).toEqual(mouth[id]);
  });

  it("distinguishes the plural catalog item and keeps unsupported sockets rootless", () => {
    expect(stateFor("overdenture")).toBe(300);
    expect(stateFor("overdentures")).toBe(303);
    for (const id of [300, 303]) {
      expect(buildToothVisual(41, [at(41, 2)], plan(41, id)).naturalRoot).toBe(false);
      expect(buildToothVisual(41, [], plan(41, 33, id)).naturalRoot).toBe(false);
    }
  });
});

describe("links between teeth", () => {
  const order = [18, 17, 16, 15, 14, 13];

  it("still connects adjacent diagnostic bridges from separate selections", () => {
    const entries = order.map((toothId, index) => ({
      toothId,
      stateId: 15,
      ts: index < 3 ? 1 : 2,
    }));
    const visuals = buildMouthVisuals(entries);
    expect(bridgeConnectors(order, visuals).map((link) => link.from)).toEqual([18, 17, 16, 15, 14]);
  });

  it("connects neighbouring bridge units", () => {
    const entries = [at(14, 19), at(14, 15), at(15, 2), at(15, 15), at(16, 19), at(16, 15)];
    const visuals = buildMouthVisuals(entries);
    expect(bridgeConnectors(order, visuals).map(({ from, to }) => [from, to])).toEqual([
      [16, 15],
      [15, 14],
    ]);
  });

  it("joins neighbouring denture teeth on one gum base", () => {
    const entries = [at(16, 2), at(16, 300), at(15, 2), at(15, 300), at(13, 2), at(13, 300)];
    const runs = dentureRuns(order, buildMouthVisuals(entries));
    expect(runs.map((run) => run.teeth)).toEqual([[16, 15], [13]]);
  });

  it("drops only the connector to an extracted or replaced pillar", () => {
    const entries = [at(16, 19), at(16, 15), at(15, 2), at(15, 15), at(14, 19), at(14, 15)];
    for (const steps of [plan(16, 33), plan(16, 33, 11), plan(16, 9), plan(16, 300)]) {
      const visuals = buildMouthVisuals(entries, steps);
      expect(visuals[16].bridge).toBeUndefined();
      expect(bridgeConnectors(order, visuals)).toEqual([
        { from: 15, to: 14, planned: false, temporary: false },
      ]);
    }
  });

  it("removes only the treated denture unit and leaves no stump in an empty socket", () => {
    const entries = [16, 15, 14].flatMap((n) => [at(n, 2), at(n, 300)]);
    const visuals = buildMouthVisuals(entries, plan(15, 200));
    expect(dentureRuns(order, visuals).map((run) => run.teeth)).toEqual([[16], [14]]);
    expect(visuals[15]).toMatchObject({
      present: false,
      extraction: false,
      crown: { shape: "none" },
    });
  });

  it("removing a crown exposes its implant and abutment without a natural stump", () => {
    const entries = [at(16, 11), at(16, 13), at(16, 9)];
    expect(buildToothVisual(16, entries, plan(16, 200))).toMatchObject({
      present: true,
      implant: { planned: false },
      abutment: { planned: false },
      crown: { shape: "none" },
    });
  });

  it("preserves the supports when a mixed bridge is removed", () => {
    const entries = [
      at(16, 11),
      at(16, 13),
      at(16, 15),
      at(15, 2),
      at(15, 15),
      at(14, 19),
      at(14, 15),
    ];
    const visuals = buildMouthVisuals(
      entries,
      [16, 15, 14].flatMap((n) => plan(n, 200)),
    );
    expect(bridgeConnectors(order, visuals)).toEqual([]);
    expect(visuals[16]).toMatchObject({
      present: true,
      implant: { planned: false },
      abutment: { planned: false },
      crown: { shape: "none" },
    });
    expect(visuals[15]).toMatchObject({ present: false, crown: { shape: "none" } });
    expect(visuals[14]).toMatchObject({ naturalRoot: true, crown: { shape: "filed" } });
  });

  it("replaces a denture with a temporary then final bridge on implant supports", () => {
    const entries = [
      at(16, 11),
      at(16, 13),
      at(16, 300),
      at(15, 2),
      at(15, 300),
      at(14, 2),
      at(14, 300),
    ];
    const visuals = buildMouthVisuals(entries, [
      ...plan(16, 315, 15),
      ...plan(15, 315, 15),
      ...plan(14, 11, 13, 315, 15),
    ]);
    expect(dentureRuns(order, visuals)).toEqual([]);
    expect(visuals[16].abutment).toEqual({ planned: false });
    expect(visuals[15].bridge).toMatchObject({ pontic: true, temporary: false });
    expect(visuals[14].abutment).toEqual({ planned: true });
    expect(bridgeConnectors(order, visuals)).toEqual([
      { from: 16, to: 15, planned: true, temporary: false },
      { from: 15, to: 14, planned: true, temporary: false },
    ]);
  });
});
