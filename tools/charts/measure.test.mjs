import { describe, expect, it } from "vitest";
import { width, height, measure, regressions } from "./measure.mjs";

const fdi = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
];
const blank = Buffer.alloc(width * height * 3, 255);
describe("reference comparison", () => {
  it("localizes even a single changed pixel to the correct side of the midline", () => {
    const edited = Buffer.from(blank);
    for (const [x, y] of [
      [335, 83],
      [336, 84],
      [671, 167],
    ])
      edited[(y * width + x) * 3] = 0;
    const { measurements } = measure(edited, blank, fdi);
    expect(measurements.filter((m) => m.changed).map((m) => m.tooth)).toEqual([11, 31, 38]);
    expect(measurements.filter((m) => m.error === 0)).toHaveLength(29);
  });
  it("keeps slight color differences even when the overlay suppresses them", () => {
    const edited = Buffer.from(blank);
    edited[0] = 235;
    const m = measure(edited, blank, fdi).measurements[0];
    expect(m.changed).toBe(0);
    expect(m.error).toBeGreaterThan(0);
  });
  it("rejects incomplete grids", () => {
    expect(() => measure(blank, blank.subarray(1), fdi)).toThrow();
    expect(() => measure(blank, blank, fdi.slice(1))).toThrow();
  });
});

it("flags a single worse tooth even when overall error improves", () => {
  const frame = {
    id: "bridge-02",
    source: "A",
    measurements: [
      { tooth: 15, error: 10 },
      { tooth: 16, error: 2 },
    ],
  };
  const improved = {
    ...frame,
    measurements: [
      { tooth: 15, error: 1 },
      { tooth: 16, error: 3 },
    ],
  };
  expect(regressions([frame], [improved])).toEqual(["bridge-02 FDI 16 RGB error 2 → 3"]);
  expect(regressions([frame], [frame])).toEqual([]);
  expect(regressions([frame], [])).toHaveLength(1);
  expect(regressions([frame], [{ ...frame, source: "B" }])).toHaveLength(1);
  expect(() => regressions([], [])).toThrow();
});
