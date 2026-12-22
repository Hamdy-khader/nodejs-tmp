import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOWER_ROW, Odontogram, UPPER_ROW } from "@/components/odontogram/Odontogram";
import { ODONTOGRAM_COLORS } from "@/components/odontogram/ToothGraphic";
import { toothGeometry } from "@/components/odontogram/tooth-geometry";
import { applyDiagnosis, type StatusEntry } from "./diagnosis-engine";
import { bridgeConnectors, buildMouthVisuals } from "./tooth-visual";
import { plannedStates } from "./treatment-engine";

// Both ends and the midline of each arch. Two three-unit spans share an implant.
const spans = [
  [18, 17, 16, 15, 14],
  [13, 12, 11, 21, 22],
  [24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44],
  [42, 41, 31, 32, 33],
  [34, 35, 36, 37, 38],
];

// Reproduce the two observed treatment frames using catalog items. The
// expected connections follow chart order, including the lower left quadrant.
it.each([
  { frame: "supports-07", standalone: [], links: [16, 15, 14, 33, 34, 35] },
  { frame: "supports-08", standalone: [16, 36], links: [15, 14, 33, 34] },
])(
  "$frame keeps both green posts visible and only the remaining bridge links",
  ({ standalone, links }) => {
    const missing = applyDiagnosis([], { teeth: [14, 34], stateIds: [2], now: 1 });
    const { entries } = applyDiagnosis(missing.entries, {
      teeth: [13, 36],
      stateIds: [11, 13],
      now: 2,
    });
    const itemsFor = (teeth: number[], section: string, key = section) =>
      teeth.map((toothNumber) => ({
        name: key,
        amount: 1,
        unitPrice: 0,
        toothNumber,
        catalogSectionKey: section,
        catalogGroupKey: key === "post-composite" ? "other" : section,
        catalogItemKey: key,
      }));
    const items = [
      ...itemsFor([16, 33], "root-canal-treatment"),
      ...itemsFor([16, 33], "root-canal-treatment", "post-composite"),
      ...itemsFor([16, 33], "crown"),
      ...itemsFor([16, 15, 14, 13], "bridge"),
      ...itemsFor([33, 34, 35, 36], "bridge"),
      ...itemsFor(standalone, "crown"),
    ].map((item, i) => ({ ...item, id: String(i) }));
    const planned = plannedStates([{ id: "v", kind: "visit", items }]);
    const html = renderToStaticMarkup(
      createElement(Odontogram, { entries, planned, mode: "treatments", readOnly: true }),
    );
    const chart = new DOMParser().parseFromString(html, "text/html");
    const tooth = (id: number) => chart.querySelector(`[data-tooth-number="${id}"]`)!;
    const connectors = Array.from(chart.querySelectorAll("[data-bridge-connector]"), (link) =>
      Number(link.closest("[data-tooth-number]")?.getAttribute("data-tooth-number")),
    );
    expect(connectors).toEqual(links);
    for (const id of [16, 33, 13, 36]) {
      const crown = tooth(id).querySelector("[data-crown]")!;
      expect(crown.getAttribute("fill")).toBe(ODONTOGRAM_COLORS.planned);
      if (id === 13 || id === 36) {
        expect(tooth(id).querySelector("[data-abutment]")).not.toBeNull();
        continue;
      }
      const post = tooth(id).querySelector(`g[fill="${ODONTOGRAM_COLORS.plannedDark}"]`)!;
      expect(crown.compareDocumentPosition(post) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const paths = post.querySelectorAll("path");
      expect(paths).toHaveLength(2);
      expect(paths[1].getAttribute("d")).toBe(toothGeometry(id).core);
    }
  },
);

describe.each(["post first", "crown first"])("stacked supports, %s", (order) => {
  it.each(spans)(
    "joins %i–%i–%i–%i–%i in either order, then isolates the shared crown",
    (...span) => {
      const [post, gap1, shared, gap2, natural] = span;
      const arch = UPPER_ROW.includes(post) ? UPPER_ROW : LOWER_ROW;
      let entries: StatusEntry[] = [];
      let now = 0;
      function add(teeth: number[], ...stateIds: number[]) {
        const result = applyDiagnosis(entries, { teeth, stateIds, now: ++now });
        expect(result.applied, `FDI ${teeth}, diagnosis ${stateIds}`).toBe(true);
        entries = result.entries;
      }
      const ids = (id: number) => entries.filter((e) => e.toothId === id).map((e) => e.stateId);

      // Reference §11: a post displaces filing, a crown converts the healing cap
      // to an abutment, and a missing unit keeps its missing state under a bridge.
      add([post], 201);
      add([shared], 11, 12);
      add([gap1, gap2], 2);
      if (order === "post first") add([post], 7);
      add([post, shared, natural], 9);
      if (order === "crown first") add([post], 7);
      expect(span.map(ids)).toEqual([[201, 7, 9], [2], [11, 13, 9], [2], [19, 9]]);

      const crowned = entries;
      const left = span.slice(0, 3);
      const right = span.slice(2);
      for (const [first, second] of [
        [left, right],
        [right, left],
      ]) {
        entries = crowned;
        add(first, 15);
        add(second, 15);
        expect(span.map(ids), `first bridge ${first}`).toEqual([
          [201, 7, 15],
          [2, 15],
          [11, 13, 15],
          [2, 15],
          [19, 15],
        ]);
      }

      // Structural invariants on the rendered SVG. Each support gets a single
      // crown, the support layers remain visible and both gaps are crown-only.
      const html = renderToStaticMarkup(createElement(Odontogram, { entries, readOnly: true }));
      const chart = new DOMParser().parseFromString(html, "text/html");
      const tooth = (id: number) => chart.querySelector(`[data-tooth-number="${id}"]`)!;
      expect(chart.querySelectorAll("[data-bridge-connector]")).toHaveLength(4);
      for (const id of span) expect(tooth(id).querySelectorAll("[data-crown]")).toHaveLength(1);
      const paths = Array.from(tooth(post).querySelectorAll("path"), (p) => p.getAttribute("d"));
      const geometry = toothGeometry(post);
      expect(paths).toEqual(expect.arrayContaining([...geometry.canalLines, geometry.core]));
      expect(tooth(shared).querySelectorAll("[data-implant]")).toHaveLength(1);
      expect(tooth(shared).querySelectorAll("[data-abutment]")).toHaveLength(1);
      for (const id of [gap1, gap2]) {
        expect(tooth(id).querySelectorAll("[data-tooth-graphic] path")).toHaveLength(1);
      }

      // Editing the diagnosis and previewing a treatment must break only the
      // two links incident on the shared unit, while retaining its support.
      const item = {
        id: "c",
        toothNumber: shared,
        name: "Crown",
        catalogSectionKey: "crown",
        amount: 1,
        unitPrice: 0,
      };
      const plan = plannedStates([{ id: "v", kind: "visit", items: [item] }]);
      const preview = buildMouthVisuals(entries, plan);
      add([shared], 9);
      expect(ids(shared)).toEqual([11, 13, 9]);
      const diagnosed = buildMouthVisuals(entries);
      expect(preview[shared].crown.fill).toBe("planned");
      expect(diagnosed[shared].crown.fill).toBe("gray");
      for (const mouth of [preview, diagnosed]) {
        expect(mouth[shared]).toMatchObject({
          implant: { planned: false },
          abutment: { planned: false },
        });
        expect(mouth[shared].bridge).toBeUndefined();
        expect(bridgeConnectors(arch, mouth).map(({ from, to }) => [from, to])).toEqual([
          [post, gap1],
          [gap2, natural],
        ]);
      }
    },
  );
});
