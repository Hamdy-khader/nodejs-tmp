// Parametric tooth anatomy for the odontogram. Every tooth is drawn in a
// 40 × 80 box with the crown at the bottom and the roots pointing up (upper
// jaw orientation); lower teeth are flipped vertically when rendered. Shapes
// are built for the right side of the mouth, where mesial faces the midline
// on the right; the left side mirrors them horizontally.

export const VIEW_W = 40;
export const VIEW_H = 80;

interface ToothSpec {
  /** Small mesial shift in the illustrated arch, mirrored with the tooth. */
  offset?: number;
  /** Curvature of the neck on an incisor. */
  cervicalRise?: number;
  /** Widest point of the crown. */
  crownW: number;
  /** Crown width where it meets the root. */
  neckW: number;
  crownH: number;
  /** Cusp count on the biting edge; 0 is a flat incisal edge, 1 a canine tip. */
  cusps: number;
  roots: { from: number; to: number; apexX: number; length: number }[];
}

// Root spans are fractions of the neck width (0 = distal edge, 1 = mesial edge).
const UPPER: Record<number, ToothSpec> = {
  1: {
    crownW: 24.5,
    neckW: 19,
    crownH: 30,
    cusps: 0,
    roots: [{ from: 0, to: 0.97, apexX: 0.47, length: 42 }],
  },
  2: {
    crownW: 21,
    neckW: 15,
    crownH: 27,
    cusps: 0,
    roots: [{ from: 0, to: 1, apexX: 0.31, length: 34 }],
  },
  3: {
    crownW: 25,
    neckW: 18,
    crownH: 29,
    cusps: 1,
    roots: [{ from: 0, to: 0.93, apexX: 0.13, length: 46 }],
  },
  4: {
    crownW: 24,
    neckW: 18,
    crownH: 25.5,
    cusps: 2,
    roots: [
      { from: 0, to: 0.57, apexX: 0.25, length: 41 },
      { from: 0.46, to: 0.97, apexX: 0.65, length: 39 },
    ],
  },
  5: {
    crownW: 22.5,
    neckW: 17,
    crownH: 24.5,
    cusps: 2,
    roots: [{ from: 0.12, to: 1, apexX: 0.45, length: 41 }],
  },
  6: {
    crownW: 31.5,
    neckW: 25,
    crownH: 23.5,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.36, apexX: -0.08, length: 30 },
      { from: 0.34, to: 0.66, apexX: 0.5, length: 34 },
      { from: 0.64, to: 1.0, apexX: 1.06, length: 30 },
    ],
  },
  7: {
    crownW: 30.5,
    neckW: 23,
    crownH: 24,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.37, apexX: 0.0, length: 28 },
      { from: 0.34, to: 0.66, apexX: 0.5, length: 31 },
      { from: 0.63, to: 1.0, apexX: 1.0, length: 28 },
    ],
  },
  8: {
    crownW: 33,
    neckW: 26,
    crownH: 25,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.4, apexX: 0.14, length: 22 },
      { from: 0.36, to: 0.64, apexX: 0.5, length: 24 },
      { from: 0.6, to: 1.0, apexX: 0.86, length: 22 },
    ],
  },
};

const LOWER: Record<number, ToothSpec> = {
  1: {
    crownW: 18.5,
    neckW: 14.5,
    crownH: 23,
    cusps: 0,
    roots: [{ from: 0, to: 0.95, apexX: 0.39, length: 35 }],
  },
  2: {
    offset: 1.5,
    cervicalRise: 8,
    crownW: 19.5,
    neckW: 15,
    crownH: 26,
    cusps: 0,
    roots: [{ from: 0, to: 1, apexX: 0.25, length: 40 }],
  },
  3: {
    crownW: 23,
    neckW: 17,
    crownH: 27,
    cusps: 1,
    roots: [{ from: 0, to: 1, apexX: 0.67, length: 45 }],
  },
  4: {
    crownW: 23,
    neckW: 17,
    crownH: 22,
    cusps: 2,
    roots: [{ from: 0, to: 1, apexX: 0.46, length: 39 }],
  },
  5: {
    crownW: 24,
    neckW: 18,
    crownH: 23,
    cusps: 2,
    roots: [{ from: 0.04, to: 1, apexX: 0.52, length: 37 }],
  },
  6: {
    crownW: 35,
    neckW: 29.5,
    crownH: 20.5,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.44, apexX: 0.13, length: 33 },
      { from: 0.56, to: 1.0, apexX: 0.65, length: 38 },
    ],
  },
  7: {
    crownW: 30,
    neckW: 25,
    crownH: 20.5,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.45, apexX: 0.26, length: 31 },
      { from: 0.55, to: 1.0, apexX: 0.65, length: 36 },
    ],
  },
  8: {
    crownW: 34,
    neckW: 27,
    crownH: 25,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.46, apexX: 0.28, length: 25 },
      { from: 0.54, to: 1.0, apexX: 0.74, length: 25 },
    ],
  },
};

export interface Point {
  x: number;
  y: number;
}

export interface ToothGeometry {
  upper: boolean;
  /** True for 2x/3x: drawn mirrored so mesial faces the midline. */
  mirrored: boolean;
  back: boolean;
  cx: number;
  /** Where crown meets root. */
  neckY: number;
  /** Bottom of the crown (biting edge). */
  edgeY: number;
  crownW: number;
  crown: string;
  roots: string[];
  /** Darker inner band of every root. */
  canals: string[];
  /** Centre line of every root canal, for root canal lines and posts. */
  canalLines: string[];
  /** Crown cut flat (worn). */
  worn: string;
  /** Crown with a broken corner (fractured). */
  fractured: string;
  /** Prepared stump under a crown (filed). */
  filed: string;
  /** Build-up core on a post. */
  core: string;
  /** Tapered telescopic coping. */
  telescopic: string;
  /** Root stump left after the crown is gone (radix). */
  radixCap: string;
  /** Centre of each surface spot. */
  surface: Record<"M" | "D" | "O" | "B", Point>;
  /** Spot drawn when no surface was picked. */
  defaultSurface: "M" | "O";
}

const r = (value: number) => Math.round(value * 100) / 100;

// Incisors widen towards the biting edge, canines are widest in the middle,
// back teeth bulge just below the neck.
function crownPath(cx: number, neckY: number, spec: ToothSpec) {
  const { crownW, neckW, crownH, cusps } = spec;
  const edge = neckY + crownH;
  const half = crownW / 2;
  const neck = neckW / 2;
  const left = cx - half;
  const right = cx + half;
  const bulge = cusps === 0 ? 0.78 : cusps === 1 ? 0.62 : 0.48;
  const bulgeY = neckY + crownH * bulge;
  const corner = cusps === 0 ? 3.6 : 3;
  if (cusps === 1 || cusps === 2) {
    // The occlusal outline of a premolar tapers towards the cusp. Canines
    // have a longer shoulder and an off-centre tip. Mirror with the root.
    const tip = cx + (cusps === 1 ? 2 : 0.7);
    const shoulder = edge - (cusps === 1 ? 6 : 8);
    return `M${cx - neck} ${neckY}
      Q${cx} ${neckY - 6} ${cx + neck} ${neckY}
      C${right - 1} ${neckY + 3} ${right + 0.5} ${bulgeY} ${right - 0.5} ${shoulder}
      C${right - 0.8} ${edge - 3.5} ${tip + 3} ${edge + 2} ${tip} ${edge + 2}
      C${tip - 3.5} ${edge + 2} ${left + 1} ${edge - 3.5} ${left + 0.5} ${shoulder}
      Q${left - 0.5} ${bulgeY - 6} ${cx - neck} ${neckY} Z`;
  }
  let path = `M${r(cx - neck)} ${r(neckY)}`;
  path += ` C${r(cx - neck - 0.8)} ${r(neckY + crownH * bulge * 0.4)} ${r(left)} ${r(neckY + crownH * bulge * 0.55)} ${r(left)} ${r(bulgeY)}`;
  path += ` C${r(left)} ${r(edge - crownH * 0.12)} ${r(left + corner * 0.3)} ${r(edge)} ${r(left + crownW * 0.12 + corner)} ${r(edge)}`;
  const start = left + crownW * 0.12 + corner;
  const end = right - crownW * 0.12 - corner;
  if (cusps === 0) {
    path += ` C${r(cx - crownW * 0.15)} ${r(edge + 1.8)} ${r(cx + crownW * 0.2)} ${r(edge - 1.6)} ${r(end)} ${r(edge - 0.6)}`;
  } else {
    path += ` C${r(start + 1)} ${r(edge + 3.5)} ${r(cx - 5)} ${r(edge + 3)} ${r(cx - 2)} ${r(edge + 0.5)} Q${r(cx)} ${r(edge - 0.8)} ${r(cx + 2)} ${r(edge + 0.5)} C${r(cx + 5)} ${r(edge + 2.5)} ${r(end - 1)} ${r(edge + 3)} ${r(end)} ${r(edge - 0.5)}`;
  }
  path += ` C${r(right - corner * 0.3)} ${r(edge)} ${r(right)} ${r(edge - crownH * 0.12)} ${r(right)} ${r(bulgeY)}`;
  path += ` C${r(right)} ${r(neckY + crownH * bulge * 0.55)} ${r(cx + neck + 0.8)} ${r(neckY + crownH * bulge * 0.4)} ${r(cx + neck)} ${r(neckY)}`;
  // The broad molar margin has two lobes, unlike the rounded incisor.
  if (cusps === 0) {
    const rise = spec.cervicalRise ?? 4.5;
    path += ` Q${cx} ${r(neckY - rise)} ${r(cx - neck)} ${r(neckY)} Z`;
  } else {
    path += ` C${r(cx + neck * 0.5)} ${r(neckY - 2.8)} ${r(cx + 3)} ${r(neckY + 1.2)} ${r(cx)} ${r(neckY + 0.2)} C${r(cx - 3)} ${r(neckY - 1.8)} ${r(cx - neck * 0.65)} ${r(neckY - 2.6)} ${r(cx - neck)} ${r(neckY)} Z`;
  }
  return path;
}

// Lower molars share a broad root trunk before dividing into two curved roots.
// Drawing two separate straight cones loses that furcation and looks like fangs.
function molarRoots(cx: number, neckY: number, spec: ToothSpec) {
  const left = cx - spec.neckW / 2;
  const right = cx + spec.neckW / 2;
  const [distal, mesial] = spec.roots;
  const dx = r(left + spec.neckW * distal.apexX);
  const mx = r(left + spec.neckW * mesial.apexX);
  const dy = neckY - distal.length;
  const my = neckY - mesial.length;
  return `M${left} ${neckY + 1}
    C${left - 1} ${neckY - 8} ${left - 2} ${dy + 7} ${dx - 2} ${dy + 2}
    Q${dx} ${dy - 2} ${dx + 2} ${dy + 2}
    C${dx + 3} ${dy + 7} ${cx - 10} ${neckY - 11} ${cx - 1} ${neckY - 11}
    C${cx + 7} ${neckY - 11} ${mx - 1} ${my + 10} ${mx - 2} ${my + 4}
    Q${mx - 3} ${my - 2} ${mx + 2} ${my + 1}
    C${right} ${my + 6} ${right} ${neckY - 8} ${right} ${neckY + 1} Z`;
}

// A root tapers from its span at the neck to a narrow rounded apex. Its two
// sides bend towards the apex so multi-rooted teeth spread like real roots.
function rootPath(cx: number, neckY: number, spec: ToothSpec, root: ToothSpec["roots"][number]) {
  const neckLeft = cx - spec.neckW / 2;
  const x0 = neckLeft + spec.neckW * root.from;
  const x1 = neckLeft + spec.neckW * root.to;
  const span = x1 - x0;
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length;
  const tip = Math.max(1.5, span * 0.13);
  const L = root.length;
  return (
    `M${r(x0)} ${r(neckY + 0.5)}` +
    ` C${r(x0 - span * 0.04)} ${r(neckY - L * 0.32)} ${r(ax - tip - span * 0.12)} ${r(top + L * 0.38)} ${r(ax - tip)} ${r(top + 1.4)}` +
    ` Q${r(ax)} ${r(top - 1)} ${r(ax + tip)} ${r(top + 1.4)}` +
    ` C${r(ax + tip + span * 0.12)} ${r(top + L * 0.38)} ${r(x1 + span * 0.04)} ${r(neckY - L * 0.32)} ${r(x1)} ${r(neckY + 0.5)} Z`
  );
}

// The pulp canal: a thin band down the middle of the root, narrowing to the apex.
function canalPath(cx: number, neckY: number, spec: ToothSpec, root: ToothSpec["roots"][number]) {
  const neckLeft = cx - spec.neckW / 2;
  const mid = neckLeft + spec.neckW * ((root.from + root.to) / 2);
  const half = Math.max(1, spec.neckW * (root.to - root.from) * 0.17);
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length + 2.2;
  const L = root.length;
  const bend = (mid + ax) / 2;
  return (
    `M${r(mid - half)} ${r(neckY + 0.5)}` +
    ` C${r(mid - half)} ${r(neckY - L * 0.35)} ${r(bend - half * 0.45)} ${r(top + L * 0.25)} ${r(ax - 0.35)} ${r(top)}` +
    ` L${r(ax + 0.35)} ${r(top)}` +
    ` C${r(bend + half * 0.45)} ${r(top + L * 0.25)} ${r(mid + half)} ${r(neckY - L * 0.35)} ${r(mid + half)} ${r(neckY + 0.5)} Z`
  );
}

function canalLine(cx: number, neckY: number, spec: ToothSpec, root: ToothSpec["roots"][number]) {
  const neckLeft = cx - spec.neckW / 2;
  const mid = neckLeft + spec.neckW * ((root.from + root.to) / 2);
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length + 2.2;
  const L = root.length;
  return `M${r(cx)} ${r(neckY + 4)} L${r(mid)} ${r(neckY)} C${r(mid)} ${r(neckY - L * 0.35)} ${r((mid + ax) / 2)} ${r(top + L * 0.25)} ${r(ax)} ${r(top)}`;
}

const cache = new Map<number, ToothGeometry>();

export function toothGeometry(toothId: number): ToothGeometry {
  const cached = cache.get(toothId);
  if (cached) return cached;
  const quadrant = Math.floor(toothId / 10);
  const position = toothId % 10;
  const upper = quadrant === 1 || quadrant === 2;
  const spec = (upper ? UPPER : LOWER)[position] ?? UPPER[1];
  const cx = VIEW_W / 2 + (spec.offset ?? 0);
  const neckY = VIEW_H - (spec.cusps === 0 ? 1 : 3) - spec.crownH;
  const edgeY = neckY + spec.crownH;
  const half = spec.crownW / 2;
  const crownHalfH = spec.crownH;

  const wornY = neckY + crownHalfH * 0.55;
  // The mesial-occlusal corner is broken off along a straight diagonal.
  const fracture = `M${r(cx - spec.neckW / 2)} ${r(neckY)} C${r(cx - half - 0.8)} ${r(neckY + crownHalfH * 0.22)} ${r(cx - half)} ${r(neckY + crownHalfH * 0.3)} ${r(cx - half)} ${r(neckY + crownHalfH * 0.5)} L${r(cx - half)} ${r(edgeY - 3)} Q${r(cx - half)} ${r(edgeY)} ${r(cx - half + 3)} ${r(edgeY)} L${r(cx - half * 0.15)} ${r(edgeY)} L${r(cx + half)} ${r(neckY + crownHalfH * 0.38)} C${r(cx + half)} ${r(neckY + crownHalfH * 0.2)} ${r(cx + spec.neckW / 2 + 0.8)} ${r(neckY + crownHalfH * 0.1)} ${r(cx + spec.neckW / 2)} ${r(neckY)} Q${r(cx)} ${r(neckY - 2.6)} ${r(cx - spec.neckW / 2)} ${r(neckY)} Z`;
  const stumpW = spec.neckW * 0.72;
  const stumpH = crownHalfH * 0.62;
  const filed = `M${r(cx - spec.neckW / 2)} ${r(neckY)} L${r(cx - stumpW / 2)} ${r(neckY + stumpH)} Q${r(cx)} ${r(neckY + stumpH + 2)} ${r(cx + stumpW / 2)} ${r(neckY + stumpH)} L${r(cx + spec.neckW / 2)} ${r(neckY)} Z`;
  const coreW = spec.neckW * 0.66;
  const core = `M${r(cx - spec.neckW / 2)} ${r(neckY)} L${r(cx - coreW / 2)} ${r(neckY + stumpH)} L${r(cx + coreW / 2)} ${r(neckY + stumpH)} L${r(cx + spec.neckW / 2)} ${r(neckY)} Z`;
  const teleW = spec.neckW * 0.5;
  const telescopic = `M${r(cx - spec.neckW / 2)} ${r(neckY)} L${r(cx - teleW / 2)} ${r(neckY + stumpH + 2)} Q${r(cx)} ${r(neckY + stumpH + 4)} ${r(cx + teleW / 2)} ${r(neckY + stumpH + 2)} L${r(cx + spec.neckW / 2)} ${r(neckY)} Z`;
  const radixCap = `M${r(cx - spec.neckW / 2)} ${r(neckY + 0.5)} Q${r(cx)} ${r(neckY - 2.2)} ${r(cx + spec.neckW / 2)} ${r(neckY + 0.5)}`;

  const geometry: ToothGeometry = {
    upper,
    mirrored: quadrant === 2 || quadrant === 3,
    back: position >= 4,
    cx,
    neckY,
    edgeY,
    crownW: spec.crownW,
    crown: crownPath(cx, neckY, spec),
    roots:
      !upper && position >= 6
        ? [molarRoots(cx, neckY, spec)]
        : spec.roots.map((root) => rootPath(cx, neckY, spec, root)),
    canals: spec.roots.map((root) => canalPath(cx, neckY, spec, root)),
    canalLines: spec.roots.map((root) => canalLine(cx, neckY, spec, root)),
    worn: `${crownPath(cx, neckY, { ...spec, crownH: wornY - neckY, cusps: 0 })}`,
    fractured: fracture,
    filed,
    core,
    telescopic,
    radixCap,
    surface: {
      M: { x: r(cx + half - 3.4), y: r(neckY + crownHalfH * 0.52) },
      D: { x: r(cx - half + 3.4), y: r(neckY + crownHalfH * 0.52) },
      O: { x: r(cx), y: r(edgeY - 3.6) },
      B: { x: r(cx), y: r(neckY + crownHalfH * 0.5) },
    },
    defaultSurface: position >= 4 ? "O" : "M",
  };
  cache.set(toothId, geometry);
  return geometry;
}
