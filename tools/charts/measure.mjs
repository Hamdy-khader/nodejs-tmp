// Separate the two rows of artwork from the numbers before comparison.
// Keep one coordinate system for the entire arch. Aligning individual teeth
// independently would hide misplaced teeth, missing implants and broken links.
export const pitch = 42;
export const width = 16 * pitch;
export const height = 4 * pitch;
const archHeight = height / 2;

export function measure(actual, reference, positions) {
  if (
    actual.length !== width * height * 3 ||
    reference.length !== actual.length ||
    positions.length !== 32 ||
    new Set(positions).size !== 32
  ) {
    throw Error("Expected two 672×168 RGB charts and 32 distinct FDI positions");
  }
  const diff = Buffer.alloc(actual.length);
  const cells = positions.map((tooth) => ({ tooth, changed: 0, error: 0 }));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = cells[Math.floor(y / archHeight) * 16 + Math.floor(x / pitch)];
      const at = 3 * (y * width + x);
      let peak = 0;
      for (let c = 0; c < 3; c++) {
        const delta = Math.abs(actual[at + c] - reference[at + c]);
        peak = Math.max(peak, delta);
        cell.error += delta;
      }
      // Ignore faint antialiasing only in the highlight, never in the error.
      if (peak > 35) {
        cell.changed++;
        diff.set([195, 34, 80], at);
      } else {
        const shade = Math.round(210 + (actual[at + 1] * 45) / 255);
        diff.fill(shade, at, at + 3);
      }
    }
  }
  return {
    diff,
    measurements: cells.map((cell) => ({
      ...cell,
      error: Number((cell.error / (pitch * archHeight * 3)).toFixed(5)),
    })),
  };
}

// The baseline stores errors against independent references, never a copy
// of Treatly labelled as a reference. Check each tooth rather than averaging
// improvements in one area against a regression in another.
export function regressions(baseline, report) {
  if (!baseline.length) throw Error("An empty reference baseline cannot be checked");
  const problems = [];
  for (const prior of baseline) {
    const current = report.find((frame) => frame.id === prior.id);
    if (!current?.measurements || prior.source !== current.source) {
      problems.push(prior.id + " missing or changed reference");
      continue;
    }
    for (const cell of prior.measurements) {
      const next = current.measurements.find((m) => m.tooth === cell.tooth);
      if (!next || next.error > cell.error) {
        problems.push(
          prior.id +
            " FDI " +
            cell.tooth +
            " RGB error " +
            cell.error +
            " → " +
            (next?.error ?? "missing"),
        );
      }
    }
  }
  return problems;
}
