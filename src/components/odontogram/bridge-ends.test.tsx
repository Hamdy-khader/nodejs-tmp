import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlannedState } from "@/lib/dental/tooth-visual";
import { STATE } from "@/lib/dental/states";
import { Odontogram } from "./Odontogram";
import { ODONTOGRAM_COLORS } from "./ToothGraphic";

function bridge(teeth: number[], id: string, stateId: number = STATE.bridge) {
  return teeth.map((toothId) => ({ toothId, stateId, bridgeGroupId: id }));
}

function draw(teeth: number[], planned: PlannedState[]) {
  const entries = teeth.map((toothId) => ({ toothId, stateId: STATE.bridge }));
  const html = renderToStaticMarkup(
    <Odontogram entries={entries} planned={planned} mode="treatments" readOnly />,
  );
  const chart = new DOMParser().parseFromString(html, "text/html");
  return {
    ends: Array.from(chart.querySelectorAll("[data-bridge-end]"), (end) => ({
      tooth: Number(end.closest("[data-tooth-number]")?.getAttribute("data-tooth-number")),
      side: end.getAttribute("data-bridge-end"),
      color: end.querySelector("path:last-child")?.getAttribute("stroke"),
      viewBox: end.getAttribute("viewBox"),
    })),
    links: Array.from(chart.querySelectorAll("[data-bridge-connector]"), (link) =>
      Number(link.closest("[data-tooth-number]")?.getAttribute("data-tooth-number")),
    ),
  };
}

describe("existing bridge ends beside new restorations", () => {
  it("leaves the two diagnostic ends facing the planned spans in overlay-08", () => {
    const result = draw(
      [16, 15, 14, 13, 12, 11, 31, 32, 33, 34, 35, 36],
      [
        ...bridge([16, 15, 14, 13], "upper"),
        ...bridge([33, 34, 35, 36], "lower"),
        { toothId: 16, stateId: STATE.crown },
        { toothId: 36, stateId: STATE.crown },
      ],
    );
    expect(result.links).toEqual([15, 14, 12, 31, 33, 34]);
    expect(result.ends).toEqual([
      { tooth: 12, side: "left", color: ODONTOGRAM_COLORS.prosthesis, viewBox: "10 0 10 6" },
      { tooth: 32, side: "right", color: ODONTOGRAM_COLORS.prosthesis, viewBox: "0 0 10 6" },
    ]);
  });

  it.each([
    [12, 11, 21, 22, 23],
    [43, 42, 41, 31, 32],
  ])("shows both ends on a remaining unit surrounded by planned work from %i", (...teeth) => {
    const bridgeWork = [
      ...bridge(teeth.slice(0, 2), "permanent"),
      ...bridge(teeth.slice(3), "temporary", STATE.temporaryProsthesis),
    ];
    const result = draw(teeth, bridgeWork);
    expect(result.links).toEqual([teeth[0], teeth[3]]);
    expect(result.ends.map(({ tooth, side }) => [tooth, side])).toEqual([
      [teeth[2], "left"],
      [teeth[2], "right"],
    ]);

    const removed = draw(teeth, [
      ...bridgeWork,
      { toothId: teeth[1], stateId: STATE.prosthesisRemoval },
      { toothId: teeth[3], stateId: STATE.crown },
    ]);
    expect(removed.ends).toEqual([]);
  });

  it("keeps separately planned groups unconnected after replacing the last grey end", () => {
    const teeth = [23, 24, 25, 26, 27, 28];
    const left = bridge(teeth.slice(0, 3), "left");
    expect(draw(teeth, left).ends).toHaveLength(1);
    expect(draw(teeth, [...left, ...bridge(teeth.slice(3), "right")])).toEqual({
      ends: [],
      links: [23, 24, 26, 27],
    });
  });
});
