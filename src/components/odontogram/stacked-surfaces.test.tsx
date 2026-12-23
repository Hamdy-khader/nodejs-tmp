import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildToothVisual, type PlannedState } from "@/lib/dental/tooth-visual";
import { LOWER_ROW, UPPER_ROW } from "./Odontogram";
import { ODONTOGRAM_COLORS as C, ToothGraphic } from "./ToothGraphic";
import { toothGeometry } from "./tooth-geometry";

describe.each([...UPPER_ROW, ...LOWER_ROW])("overlapping surfaces at %i", (toothId) => {
  const posterior = toothId % 10 >= 4;
  const findings = [
    { toothId, stateId: 4, extraDiagnosis: "M, D" },
    ...(posterior ? [{ toothId, stateId: 3, extraDiagnosis: "O" }] : []),
    { toothId, stateId: 5, extraDiagnosis: "L, B" },
  ];
  const draw = (...planned: PlannedState[]) => {
    const visual = buildToothVisual(toothId, findings, planned);
    const svg = renderToStaticMarkup(<ToothGraphic visual={visual} />);
    return { svg, spots: visual.spots };
  };

  it("keeps the materials distinct until the filling covers all recorded surfaces", () => {
    const before = draw();
    const after = draw({ toothId, stateId: 27 });
    expect(before.svg).toContain(C.metal);
    expect(before.svg).toContain(C.composite);
    expect(before.svg.includes(C.caries)).toBe(posterior);
    expect(after.spots.map((s) => s.surface)).toEqual(before.spots.map((s) => s.surface));
    expect(after.spots).toHaveLength(posterior ? 5 : 4);
    expect(after.svg.split(`fill="${C.planned}"`).length - 1).toBe(after.spots.length);
    for (const color of [C.metal, C.composite, C.caries]) expect(after.svg).not.toContain(color);
    expect(draw()).toEqual(before);
  });

  it("replaces only the chosen face and keeps both contacts after repeated clicks", () => {
    const step = { toothId, stateId: 27, extraDiagnosis: "M" };
    const { spots } = draw(step, step);
    expect(spots.filter((s) => s.planned)).toEqual([
      { surface: "M", kind: "filling", planned: true },
    ]);
    expect(spots.find((s) => s.surface === "D")?.kind).toBe("amalgam");
    expect(spots.find((s) => s.surface === "L")?.kind).toBe("composite");
    expect(draw(step, { toothId, stateId: 9 }).spots).toEqual([]);
    const { M, D } = toothGeometry(toothId).surface;
    expect(M.x).toBeGreaterThan(D.x);
  });
});

it("distinguishes a defective restoration from surface letters alone", () => {
  const visual = buildToothVisual(16, [
    { toothId: 16, stateId: 4, extraDiagnosis: "M, D, Leaking" },
  ]);
  const svg = renderToStaticMarkup(<ToothGraphic visual={visual} />);
  expect(svg.split(`fill="${C.caries}"`).length - 1).toBe(2);
});

it.each([
  [11, "M"],
  [16, "O"],
] as const)("covers a default caries mark at %i exactly once", (toothId, face) => {
  const visual = buildToothVisual(
    toothId,
    [{ toothId, stateId: 3 }],
    [{ toothId, stateId: 27, extraDiagnosis: face }],
  );
  const svg = renderToStaticMarkup(<ToothGraphic visual={visual} />);
  expect(visual.spots).toEqual([{ kind: "filling", surface: face, planned: true }]);
  expect(svg).not.toContain(C.caries);
  expect(svg).toContain(C.planned);
});

it("draws a general filling when the only diagnosis is occlusal on an incisor", () => {
  const visual = buildToothVisual(
    11,
    [{ toothId: 11, stateId: 3, extraDiagnosis: "O" }],
    [{ toothId: 11, stateId: 27 }],
  );
  const svg = renderToStaticMarkup(<ToothGraphic visual={visual} />);
  expect(svg).toContain(C.planned);
  expect(svg).not.toContain(C.caries);
});
