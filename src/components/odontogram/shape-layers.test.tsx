import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildToothVisual } from "@/lib/dental/tooth-visual";
import { LOWER_ROW, UPPER_ROW } from "./Odontogram";
import { ODONTOGRAM_COLORS as C, ToothGraphic } from "./ToothGraphic";
import { toothGeometry } from "./tooth-geometry";

// Reference §13 describes layers, colors and markers independently of the SVG paths.
describe.each([...UPPER_ROW, ...LOWER_ROW])("drawing layers at FDI %i", (toothId) => {
  const posterior = toothId % 10 >= 4;
  function draw(diagnosis: number, treatment?: number) {
    const visual = buildToothVisual(
      toothId,
      [{ toothId, stateId: diagnosis }],
      treatment ? [{ toothId, stateId: treatment }] : [],
    );
    const svg = renderToStaticMarkup(<ToothGraphic visual={visual} />);
    let container: HTMLDivElement | undefined;
    const layer = (selector: string) => {
      if (!container) {
        container = document.createElement("div");
        container.innerHTML = svg;
      }
      return container.querySelector(selector);
    };
    return { visual, svg, layer };
  }

  it("distinguishes intact, altered and prepared crowns from a root alone", () => {
    const shapes = [
      [1, undefined, "natural", C.enamel],
      [16, undefined, "worn", C.prosthesis],
      [28, undefined, "fractured", C.prosthesis],
      [30, undefined, "natural", C.discolored],
      [201, 6, "core", C.plannedDark],
      [1, 19, "filed", C.planned],
      [9, 200, "filed", C.planned],
      [19, 305, "telescopic", C.planned],
      [1, 315, "natural", C.temporary],
    ] as const;
    for (const [start, step, shape, color] of shapes) {
      const { visual, layer } = draw(start, step);
      expect(visual.crown.shape).toBe(shape);
      expect(layer(`[data-crown="${shape}"]`)).toHaveAttribute("fill", color);
    }
    const radix = draw(29);
    expect(radix.svg).toContain(C.root);
    expect(radix.svg).not.toContain("data-crown");
    expect(draw(1, 8).svg).toBe(radix.svg);
    const extraction = draw(1, 33);
    expect(extraction.svg).not.toContain(C.root);
    const cross = extraction.layer(`path[stroke="${C.plannedDark}"]`);
    expect(cross?.getAttribute("d")).toMatch(/M.+L.+M.+L/);
  });

  it("stops the treated canals at the exposed root after post preparation", () => {
    const covered = toothGeometry(toothId);
    const exposed = toothGeometry(toothId, true);
    const prepared = draw(201, 8);
    expect(prepared.layer("[data-crown]")).toBeNull();
    for (const line of exposed.canalLines) {
      expect(prepared.svg).toContain(`d="${line}"`);
      const start = Number(line.split(" ")[1]);
      expect(start).toBeLessThanOrEqual(exposed.neckY);
    }
    if (toothId % 10 <= 3) {
      expect(exposed.roots).not.toEqual(covered.roots);
      expect(prepared.svg).toContain(`d="${exposed.roots[0]}"`);
    }
    // Redrawing a covered tooth must not reuse a prepared root from the cache.
    expect(draw(201, 9).svg).toContain(`d="${covered.canalLines[0]}"`);
  });

  it("renders veneers, preparation, impaction, pins and posterior restorations", () => {
    for (const [start, step, stroke] of [
      [26, undefined, "#6CB86C"],
      [1, 26, C.plannedLine],
      [1, 25, C.veneerPreparation],
      [31, undefined, C.impacted],
    ] as const) {
      const { layer } = draw(start, step);
      expect(layer("[data-crown]")).toHaveAttribute("fill", C.enamel);
      expect(layer(`path[stroke="${stroke}"]`)).toHaveAttribute("fill", "none");
    }
    for (const [drawing, stroke] of [
      [draw(34), C.metalLine],
      [draw(1, 34), C.plannedLine],
    ] as const) {
      expect(drawing.svg.split(`stroke="${stroke}"`).length - 1).toBe(toothId % 10 >= 6 ? 2 : 1);
    }
    if (posterior) {
      for (const drawing of [draw(18), draw(1, 18), draw(1, 24)]) {
        expect(drawing.visual.spots[0].surface).toBe("O");
        expect(drawing.layer(`path[fill="${C.planned}"]`)).toHaveAttribute("stroke", C.plannedLine);
      }
    }
  });

  it("distinguishes implant fittings, attachments and denture teeth", () => {
    const onePhase = draw(2, 10);
    expect(onePhase.visual.implant).toMatchObject({ onePhase: true, planned: true });
    expect(onePhase.layer("[data-abutment]")).toHaveAttribute("fill", C.planned);
    for (const cap of [12, 924]) {
      const { visual, layer } = draw(2, cap);
      expect(visual.healingCap?.planned).toBe(true);
      expect(layer("[data-implant] path")).toHaveAttribute("fill", C.prosthesis);
      if (cap === 924) expect(layer("rect")).toHaveAttribute("fill", C.planned);
      else expect(layer("rect")).toBeNull();
      expect(layer("[data-abutment]")).toBeNull();
    }
    for (const restoration of [9, 15]) {
      const covered = draw(12, restoration);
      expect(covered.layer("[data-implant]")).not.toBeNull();
      expect(covered.layer("[data-crown]")).toHaveAttribute("fill", C.planned);
      expect(covered.layer("rect")).toBeNull();
    }
    expect(draw(11, 320).layer("rect")).toHaveAttribute("fill", C.planned);
    expect(draw(9, 302).layer("rect")).toHaveAttribute("stroke-dasharray");
    for (const variant of [300, 303, 308]) {
      const { visual, svg } = draw(2, variant);
      expect(visual.dentures).toEqual({ planned: true });
      expect(svg).not.toContain(C.root);
      expect(svg).toContain(C.planned);
    }
  });

  it("keeps the fixture flush until the abutment is placed", () => {
    const steps = (...ids: number[]) => ids.map((stateId) => ({ toothId, stateId }));
    const render = (diagnosis: number[], planned: number[]) => {
      const visual = buildToothVisual(toothId, steps(...diagnosis), steps(...planned));
      return renderToStaticMarkup(<ToothGraphic visual={visual} />);
    };
    // Both the diagnosis and the proposed replacement keep the screw state,
    // but the fixture outline is unchanged from the preceding implant step.
    expect(render([11], [12])).toBe(render([11], []));
    expect(render([11, 12], [])).toBe(render([11], []));
    expect(render([2], [11, 12])).toBe(render([2], [11]));
    const geometry = toothGeometry(toothId);
    for (const restoration of [9, 15]) {
      const svg = render([2], [11, 12, 13, restoration]);
      expect(svg).toContain('data-crown="natural"');
      expect(svg).toContain('data-abutment="true"');
      expect(svg.indexOf("data-abutment")).toBeGreaterThan(svg.indexOf("data-crown"));
      expect(svg).toContain(`translate(${geometry.cx} ${geometry.fixtureTop})`);
      expect(svg).not.toContain("<rect");
    }
  });

  it("changes only the number marker for findings and steps without artwork", () => {
    const intact = draw(1);
    expect(intact.visual.marker).toBe("none");
    for (const finding of [208, ...Array.from({ length: 20 }, (_, i) => 400 + i)]) {
      const { visual, svg } = draw(finding);
      expect(visual.marker, `finding ${finding}`).toBe("status");
      expect(svg, `finding ${finding}`).toBe(intact.svg);
    }
    const decay = draw(3);
    expect(decay.svg).toContain(C.caries);
    for (const step of [14, 207, 304, ...(posterior ? [17, 23] : [])]) {
      const { visual, svg } = draw(3, step);
      expect(visual.marker, `step ${step}`).toBe("planned");
      expect(svg, `step ${step}`).toBe(decay.svg);
    }
  });
});
