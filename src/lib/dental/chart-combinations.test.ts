import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOWER_ROW, UPPER_ROW } from "@/components/odontogram/Odontogram";
import { ToothGraphic } from "@/components/odontogram/ToothGraphic";
import { toothGeometry } from "@/components/odontogram/tooth-geometry";
import { applyDiagnosis, setExtraDiagnosis, type StatusEntry } from "./diagnosis-engine";
import {
  bridgeConnectors,
  buildMouthVisuals,
  buildToothVisual,
  dentureRuns,
  type ToothVisual,
} from "./tooth-visual";

// The reference describes the visible layers and their order (§§11–13).
// These checks measure structural properties of the model and rendered SVG.
const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const teeth = [...upper, ...lower];

function diagnose(entries: StatusEntry[], selected: number[], ...stateIds: number[]) {
  const result = applyDiagnosis(entries, { teeth: selected, stateIds, now: entries.length + 1 });
  if (!result.applied) {
    throw new Error(`FDI ${selected}, diagnosis ${stateIds}: ${result.message}`);
  }
  return result.entries;
}

const steps = (toothId: number, ...states: number[]) =>
  states.map((stateId) => ({ toothId, stateId }));
const svg = (visual: ToothVisual) => renderToStaticMarkup(createElement(ToothGraphic, { visual }));

describe("restoration layers across 32 FDI positions", () => {
  it("draws the canals and post under a crown, then replaces them with an implant", () => {
    expect([UPPER_ROW, LOWER_ROW]).toEqual([upper, lower]);
    for (const tooth of teeth) {
      const where = `FDI ${tooth}`;
      const geometry = toothGeometry(tooth);
      expect(geometry.upper, where).toBe(upper.includes(tooth));
      expect(geometry.mirrored, where).toBe(tooth >= 21 && tooth <= 38);
      expect(geometry.surface.M.x, where).toBeGreaterThan(geometry.cx);
      expect(geometry.surface.D.x, where).toBeLessThan(geometry.cx);
      expect(geometry.defaultSurface, where).toBe(tooth % 10 >= 4 ? "O" : "M");
      const three = [16, 17, 18, 26, 27, 28];
      const two = [14, 24, 36, 37, 38, 46, 47, 48];
      expect(geometry.canalLines, where).toHaveLength(
        three.includes(tooth) ? 3 : two.includes(tooth) ? 2 : 1,
      );
      const decay = diagnose([], [tooth], 3);
      const restored = buildToothVisual(tooth, decay, steps(tooth, 201, 6, 9));
      expect(restored, where).toMatchObject({
        naturalRoot: true,
        rootCanal: { planned: true },
        post: { planned: true },
        crown: { shape: "natural", fill: "planned" },
        spots: [],
      });
      const rendered = svg(restored);
      expect(rendered, where).toContain('data-crown="natural"');
      for (const line of geometry.canalLines) expect(rendered, where).toContain(`d="${line}"`);
      expect(geometry.post.match(/M/g), where).toHaveLength(tooth % 10 >= 6 ? 2 : 1);
      expect(rendered, where).toContain(`data-post="true" d="${geometry.post}"`);
      expect(rendered.indexOf(`d="${geometry.core}"`), where).toBeGreaterThan(
        rendered.indexOf("data-crown="),
      );

      let existing = decay;
      for (const state of [201, 7, 9]) existing = diagnose(existing, [tooth], state);
      const replaced = buildToothVisual(tooth, existing, steps(tooth, 33, 11, 12, 13, 9));
      expect(replaced, where).toMatchObject({
        present: true,
        naturalRoot: false,
        extraction: false,
        implant: { planned: true },
        abutment: { planned: true },
        crown: { shape: "natural", fill: "planned" },
      });
      expect(
        [replaced.healingCap, replaced.post, replaced.rootCanal].filter(Boolean),
        where,
      ).toEqual([]);
      const layers = svg(replaced).match(/data-(implant|crown|abutment)=/g);
      expect(layers, where).toEqual(["data-implant=", "data-crown=", "data-abutment="]);
    }
  });
});

describe("surface combinations", () => {
  const surfaces = ["M", "O", "D", "L", "B"];
  // Five independent choices, including the empty selection for the default spot.
  const subsets = Array.from({ length: 32 }, (_, mask) =>
    surfaces.filter((_, index) => mask & (1 << index)),
  );
  it.each([
    [3, "caries"],
    [4, "amalgam"],
    [5, "composite"],
    [27, "filling"],
  ] as const)("retains 32 surface combinations for state %i (%s) on 32 teeth", (stateId, kind) => {
    const planned = stateId === 27;
    for (const tooth of teeth) {
      const entries = planned ? [] : diagnose([], [tooth], stateId);
      for (const chosen of subsets) {
        const where = `FDI ${tooth}, state ${stateId}, surfaces ${chosen.join() || "default"}`;
        const visual = planned
          ? buildToothVisual(
              tooth,
              [],
              [{ toothId: tooth, stateId, extraDiagnosis: chosen.join() }],
            )
          : buildToothVisual(
              tooth,
              setExtraDiagnosis(entries, { stateId, teeth: [tooth] }, chosen, ""),
            );
        const expected = chosen.length ? chosen : [undefined];
        expect(
          visual.spots.map((spot) => [spot.kind, spot.surface, spot.planned]),
          where,
        ).toEqual(expected.map((surface) => [kind, surface, planned]));
        // The chart keeps O in the findings, but only posterior teeth draw it.
        if (chosen.length === 1 && chosen[0] === "O") {
          expect(svg(visual) !== svg({ ...visual, spots: [] }), where).toBe(tooth % 10 >= 4);
        }
      }
    }
  });
});

// All contiguous spans of length 2–16 per arch, shortest first for useful failure messages.
const spans = [upper, lower].flatMap((arch) => {
  const cases: { arch: number[]; span: number[] }[] = [];
  for (let width = 2; width <= arch.length; width++) {
    for (let start = 0; start + width <= arch.length; start++) {
      cases.push({ arch, span: arch.slice(start, start + width) });
    }
  }
  return cases;
});

describe("mixed supports and pontics across both arches", () => {
  it.each(["existing", "planned"])("joins the 240 possible %s bridge spans", (mode) => {
    expect(spans).toHaveLength(240);
    const planned = mode === "planned";
    for (const { arch, span } of spans) {
      const first = span[0];
      const last = span.at(-1)!;
      const middle = span.slice(1, -1);
      const where = `${mode} bridge ${first}–${last}`;
      let entries = middle.length ? diagnose([], middle, 2) : [];
      entries = diagnose(entries, [last], 11, 12);
      entries = diagnose(entries, span, 413);
      if (!planned) entries = diagnose(entries, span, 15);
      const work = planned
        ? [...steps(last, 13), ...span.flatMap((tooth) => steps(tooth, 315, 15))]
        : [];
      const mouth = buildMouthVisuals(entries, work);
      expect(mouth[first], where).toMatchObject({ naturalRoot: true, bridge: { pontic: false } });
      expect(mouth[last], where).toMatchObject({
        naturalRoot: false,
        implant: { planned: false },
        bridge: { pontic: false },
      });
      if (planned) {
        expect(mouth[last].abutment, where).toEqual({ planned: true });
        expect(mouth[last].healingCap, where).toBeUndefined();
      } else {
        expect(mouth[last].abutment, where).toBeUndefined();
        expect(mouth[last].existingPreparation, where).toBe(true);
      }
      expect(
        arch.filter((id) => mouth[id].bridge?.pontic),
        where,
      ).toEqual(middle);
      expect(bridgeConnectors(arch, mouth), where).toEqual(
        span.slice(1).map((to, i) => ({ from: span[i], to, planned, temporary: false })),
      );
    }
  });

  it("splits a denture around each of the 240 possible replacement spans", () => {
    for (const { arch, span } of spans) {
      const start = arch.indexOf(span[0]);
      const where = `denture, remove ${span[0]}–${span.at(-1)}`;
      const entries = diagnose([], arch, 300);
      const mouth = buildMouthVisuals(
        entries,
        span.flatMap((tooth) => steps(tooth, 200)),
      );
      const remaining = [arch.slice(0, start), arch.slice(start + span.length)].filter(
        (run) => run.length,
      );
      expect(dentureRuns(arch, mouth), where).toEqual(
        remaining.map((run) => ({ teeth: run, planned: false })),
      );
      expect(
        span.filter((id) => mouth[id].present),
        where,
      ).toEqual([]);
    }
  });
});

describe("restoration transitions", () => {
  // Each nested array is one diagnosis button. Bridge and denture actions span
  // all three positions, so removing the centre must also remove both links.
  const diagnoses = [
    [[1]],
    [[2]],
    [[15]],
    [[300]],
    [[11, 12]],
    [[2], [15]],
    [[11, 13], [9]],
    [[11, 13], [15]],
    [[201], [7], [9]],
  ];
  const actions = [33, 6, 9, 11, 12, 13, 15, 200, 201, 300, 315];
  // Exercise every ordered triple, including repeated clicks. These are
  // structural invariants, independent of the screenshot comparison.
  it.each(teeth)("checks stacked treatment triples at FDI %i", (toothId) => {
    const sequenceIds = [...actions, 8];
    const arch = upper.includes(toothId) ? upper : lower;
    const span = arch.slice(Math.max(0, arch.indexOf(toothId) - 1), arch.indexOf(toothId) + 2);
    let checked = 0;
    for (const buttons of diagnoses) {
      let entries: StatusEntry[] = [];
      for (const ids of buttons) entries = diagnose(entries, span, ...ids);
      for (const a of sequenceIds) {
        for (const b of sequenceIds) {
          for (const c of sequenceIds) {
            const tooth = buildToothVisual(toothId, entries, steps(toothId, a, b, c));
            if (
              (tooth.bridge && tooth.dentures) ||
              (tooth.abutment && (!tooth.implant || tooth.healingCap)) ||
              (tooth.healingCap && !tooth.implant) ||
              (tooth.implant && tooth.naturalRoot) ||
              (!tooth.naturalRoot && (tooth.post || tooth.rootCanal)) ||
              (tooth.extraction && tooth.present) ||
              (tooth.bridge && (!tooth.present || tooth.crown.shape !== "natural")) ||
              ((c === 15 || c === 315) && !tooth.bridge?.planned) ||
              ([33, 9, 11, 12, 200, 300].includes(c) && tooth.bridge)
            ) {
              throw Error(JSON.stringify({ toothId, buttons, sequence: [a, b, c], tooth }));
            }
            checked++;
          }
        }
      }
    }
    expect(checked).toBe(diagnoses.length * sequenceIds.length ** 3);
  });
  // Check every one-step prefix before trying pairs. A failure gives a shortest
  // reproducer, including missing + post [2] → [6] and extraction → post [33,6].
  const sequences = [
    ...actions.map((id) => [id]),
    ...actions.flatMap((first) => actions.map((second) => [first, second])),
  ];
  it.each([
    [12, 11, 21],
    [35, 36, 37],
  ])("checks 9 diagnoses × 132 ordered treatments at %i–%i–%i", (left, centre, right) => {
    const span = [left, centre, right];
    const targets = (id: number) => ([15, 300, 315].includes(id) ? span : [centre]);
    const starts = diagnoses.map((buttons) => {
      let entries: StatusEntry[] = [];
      for (const ids of buttons) entries = diagnose(entries, targets(ids[0]), ...ids);
      return { buttons, entries };
    });
    const empty = svg(buildToothVisual(centre, diagnose([], [centre], 2)));
    const cross = svg(buildToothVisual(centre, [], steps(centre, 33)));
    expect(cross).not.toBe(empty);
    for (const sequence of sequences) {
      const byAction = sequence.map((stateId) =>
        targets(stateId).map((toothId) => ({ toothId, stateId })),
      );
      const work = byAction.flat();
      const last = sequence.at(-1)!;
      for (const { buttons, entries } of starts) {
        const where = `FDI ${centre}, diagnosis ${JSON.stringify(buttons)}, plan [${sequence}]`;
        const mouth = buildMouthVisuals(entries, work);
        const tooth = mouth[centre];
        if (!tooth.naturalRoot) {
          expect(tooth.post, where).toBeUndefined();
          expect(tooth.rootCanal, where).toBeUndefined();
        }
        if (tooth.extraction) expect(tooth.present, where).toBe(false);
        if (!tooth.present) expect(svg(tooth), where).toBe(tooth.extraction ? cross : empty);

        if (last === 6 || last === 200) {
          const before = buildToothVisual(centre, entries, byAction.slice(0, -1).flat());
          if (last === 6 && !before.naturalRoot) expect(svg(tooth), where).toBe(svg(before));
          // Removing an implant-supported crown or bridge preserves the fixture.
          if (last === 200 && before.implant && before.abutment) {
            expect(tooth, where).toMatchObject({
              implant: before.implant,
              abutment: before.abutment,
              crown: { shape: "none" },
            });
          }
        }
        const links = bridgeConnectors(span, mouth);
        const runs = dentureRuns(span, mouth);
        if ([33, 9, 11, 12, 200].includes(last) || !tooth.present) {
          expect(links, where).toEqual([]);
          expect(
            runs.some((run) => run.teeth.includes(centre)),
            where,
          ).toBe(false);
        }
        if (last === 15 || last === 315) {
          expect(
            links.map(({ from, to }) => [from, to]),
            where,
          ).toEqual([
            [left, centre],
            [centre, right],
          ]);
          expect(runs, where).toEqual([]);
        }
        if (last === 300) {
          expect(runs, where).toEqual([{ teeth: span, planned: true }]);
          expect(links, where).toEqual([]);
        }
      }
    }
  });
});
