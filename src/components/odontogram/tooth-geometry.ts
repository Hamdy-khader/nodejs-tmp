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
    offset: 0.7,
    crownW: 27.5,
    neckW: 20.5,
    crownH: 21.5,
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
    offset: 1.4,
    crownW: 26.5,
    neckW: 22.5,
    crownH: 22,
    cusps: 3,
    roots: [
      { from: 0.0, to: 0.46, apexX: 0.15, length: 23 },
      { from: 0.54, to: 1.0, apexX: 0.58, length: 27 },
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
  /** Platform of the implant in the shared 40 × 80 coordinate system. */
  fixtureTop: number;
  /** Bottom of the crown (biting edge). */
  edgeY: number;
  crownW: number;
  crown: string;
  /** A natural molar follows its root trunk and leans towards the midline. */
  molarCrown?: string;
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
  /** One tapered shank on an anterior tooth, two in the outer roots of a molar. */
  post: string;
  /** Tapered telescopic coping. */
  telescopic: string;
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
function rootPath(
  cx: number,
  neckY: number,
  spec: ToothSpec,
  root: ToothSpec["roots"][number],
  exposed: boolean,
  upper: boolean,
) {
  const neckLeft = cx - spec.neckW / 2;
  const x0 = neckLeft + spec.neckW * root.from;
  const x1 = neckLeft + spec.neckW * root.to;
  const span = x1 - x0;
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length;
  const tip = Math.max(1.5, span * 0.13);
  const L = root.length;
  // On a single exposed root the neck slopes in towards the canal. Close
  // the root itself along this edge so there is no straight line behind it.
  const curved = exposed && spec.roots.length === 1;
  const end = r(neckY + (curved ? (upper ? 5 : 1) : 0.5));
  const margin = curved ? ` Q${cx} ${neckY - 7} ${r(x0)} ${end}` : "";
  return (
    `M${r(x0)} ${end}` +
    ` C${r(x0 - span * 0.04)} ${r(neckY - L * 0.32)} ${r(ax - tip - span * 0.12)} ${r(top + L * 0.38)} ${r(ax - tip)} ${r(top + 1.4)}` +
    ` Q${r(ax)} ${r(top - 1)} ${r(ax + tip)} ${r(top + 1.4)}` +
    ` C${r(ax + tip + span * 0.12)} ${r(top + L * 0.38)} ${r(x1 + span * 0.04)} ${r(neckY - L * 0.32)} ${r(x1)} ${end}${margin} Z`
  );
}

// The pulp canal: a thin band down the middle of the root, narrowing to the apex.
function canalPath(
  cx: number,
  neckY: number,
  spec: ToothSpec,
  root: ToothSpec["roots"][number],
  end: number,
) {
  const neckLeft = cx - spec.neckW / 2;
  const mid = neckLeft + spec.neckW * ((root.from + root.to) / 2);
  const half = Math.max(1, spec.neckW * (root.to - root.from) * 0.17);
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length + 2.2;
  const L = root.length;
  const bend = (mid + ax) / 2;
  return (
    `M${r(mid - half)} ${r(end)}` +
    ` C${r(mid - half)} ${r(neckY - L * 0.35)} ${r(bend - half * 0.45)} ${r(top + L * 0.25)} ${r(ax - 0.35)} ${r(top)}` +
    ` L${r(ax + 0.35)} ${r(top)}` +
    ` C${r(bend + half * 0.45)} ${r(top + L * 0.25)} ${r(mid + half)} ${r(neckY - L * 0.35)} ${r(mid + half)} ${r(end)} Z`
  );
}

function canalLine(
  cx: number,
  neckY: number,
  spec: ToothSpec,
  root: ToothSpec["roots"][number],
  exposedEnd: number | undefined,
) {
  const neckLeft = cx - spec.neckW / 2;
  const mid = neckLeft + spec.neckW * ((root.from + root.to) / 2);
  const ax = neckLeft + spec.neckW * root.apexX;
  const top = neckY - root.length + 2.2;
  const L = root.length;
  const start = exposedEnd !== undefined
    ? `M${r(mid)} ${r(exposedEnd)}`
    : `M${r(cx)} ${r(neckY + 4)} L${r(mid)} ${r(neckY)}`;
  return `${start} C${r(mid)} ${r(neckY - L * 0.35)} ${r((mid + ax) / 2)} ${r(top + L * 0.25)} ${r(ax)} ${r(top)}`;
}

// Upper molars have two curved outer roots in front of a shorter visible
// palatal root. The middle canal ends in the fork, not at the crown margin.
function upperMolar(cx: number, neck: number, position: number) {
  const depth = [36, 32, 29][position - 6];
  const half = [13.5, 12, 10][position - 6];
  const x = (fraction: number) => r(cx + fraction * half);
  const y = (fraction: number) => r(neck - fraction * depth);
  const outer = `M${x(-0.95)} ${y(-0.02)}
    C${x(-1.16)} ${y(0.54)} ${x(-0.83)} ${y(1.03)} ${x(-0.49)} ${y(1)}
    C${x(-0.26)} ${y(0.97)} ${x(-0.57)} ${y(0.37)} ${x(0.12)} ${y(0.3)}
    C${x(0.56)} ${y(0.27)} ${x(0.29)} ${y(1.03)} ${x(0.61)} ${y(0.94)}
    C${x(1.02)} ${y(0.82)} ${x(1.1)} ${y(0.38)} ${x(0.94)} ${y(-0.02)} Z`;
  const palatal = `M${x(-0.4)} ${y(0.37)} Q${x(-0.44)} ${y(0.99)} ${x(0)} ${y(0.96)}
    Q${x(0.35)} ${y(0.97)} ${x(0.54)} ${y(0.36)} L${cx} ${y(0.2)} Z`;
  const canalLines = [
    `M${x(-0.55)} ${neck} Q${x(-0.86)} ${y(0.42)} ${x(-0.5)} ${y(0.95)}`,
    `M${x(0.15)} ${y(0.31)} Q${x(-0.2)} ${y(0.64)} ${cx} ${y(0.92)}`,
    `M${x(0.57)} ${neck} Q${x(0.92)} ${y(0.46)} ${x(0.6)} ${y(0.9)}`,
  ];
  const w = [15.8, 15, 13.5][position - 6];
  const crownCentre = cx - (position === 7 ? 1.7 : 0.8);
  const left = r(crownCentre - w);
  const right = r(crownCentre + w);
  const margin = neck;
  const bitingEdge =
    position === 6
      ? `C${left + 5} 80 ${cx - 3} 76 ${cx} 77 C${cx + 6} 79 ${right} 78 ${right} 68`
      : `C${left + 6} 77 ${cx} 74 ${cx + 5} 78 C${cx + 10} 82 ${right} 75 ${right} 68`;
  const crown = `M${x(-0.96)} ${margin}
    C${left} ${margin + 6} ${left - 2} 70 ${left + 2} 73
    ${bitingEdge}
    Q${right + 1} ${margin + 7} ${x(0.94)} ${margin}
    C${x(0.26)} ${margin + 2} ${x(-0.45)} ${margin - 4} ${x(-0.96)} ${margin} Z`;
  return { roots: [palatal, outer], canalLines, crown };
}

// The post follows the roots. Its shoulder meets the neck and its narrow,
// rounded end remains visible when a crown or bridge covers the build-up.
function postGeometry(
  cx: number,
  neckY: number,
  spec: ToothSpec,
  upper: boolean,
  position: number,
) {
  const molar = position >= 6;
  const half = spec.neckW / 2;
  const end = (upper ? 71 : position === 1 ? 75 : 74) - (position === 8 ? 1 : 0);
  const shoulder = neckY + (molar ? 0 : 2.5);
  const tip = molar ? 5.6 : position === 1 ? (upper ? 4.7 : 4.2) : 3.8;
  const taper = end - (molar ? 6 : 7.5);
  const core = `M${r(cx - half)} ${r(shoulder)}
    Q${cx} ${r(neckY - (molar ? 2 : 9))} ${r(cx + half)} ${r(shoulder)}
    L${r(cx + tip)} ${taper} L${r(cx + tip - 0.5)} ${end - 1}
    Q${cx} ${end + 0.5} ${r(cx - tip + 0.5)} ${end - 1}
    L${r(cx - tip)} ${taper} Z`;
  const post = (molar ? [-1, 1] : [0])
    .map((side) => {
      const x = cx + side * half * 0.6;
      const root = side === 1 ? spec.roots.at(-1)! : spec.roots[0];
      const reach = root.length * (molar ? 0.38 : 0.31);
      const apex = molar ? x + side * 1.5 : cx + (root.apexX - 0.5) * half * 0.6;
      const radius = molar ? 2.5 : 1.9;
      return `M${r(x - radius)} ${r(neckY + 2)} L${r(apex - 0.8)} ${r(neckY - reach)}
      Q${r(apex)} ${r(neckY - reach - 1)} ${r(apex + 0.8)} ${r(neckY - reach)}
      L${r(x + radius)} ${r(neckY + 2)} Z`;
    })
    .join(" ");
  return { core, post };
}

const coveredRoots = new Map<number, ToothGeometry>();
const exposedRoots = new Map<number, ToothGeometry>();

export function toothGeometry(toothId: number, exposed = false): ToothGeometry {
  const cache = exposed ? exposedRoots : coveredRoots;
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
  const rootCentre =
    cx + (upper && position === 7 ? 2.5 : toothId === 16 ? 1 : toothId === 26 ? -0.7 : 0);
  const postCentre = upper && position === 5 ? rootCentre + 2 : rootCentre;
  const { core, post } = postGeometry(postCentre, neckY, spec, upper, position);
  const upperRoots = upper && position >= 6 ? upperMolar(rootCentre, neckY, position) : undefined;
  const inset = spec.roots.length === 1 ? (upper ? 2 : 4) : 0.5;
  const exposedEnd = exposed ? neckY - inset : undefined;
  const teleW = spec.neckW * 0.5;
  const telescopic = `M${r(cx - spec.neckW / 2)} ${r(neckY)} L${r(cx - teleW / 2)} ${r(neckY + stumpH + 2)} Q${r(cx)} ${r(neckY + stumpH + 4)} ${r(cx + teleW / 2)} ${r(neckY + stumpH + 2)} L${r(cx + spec.neckW / 2)} ${r(neckY)} Z`;

  const geometry: ToothGeometry = {
    upper,
    mirrored: quadrant === 2 || quadrant === 3,
    back: position >= 4,
    cx,
    neckY,
    // The fixture platform follows the arch. It need not coincide with
    // the natural cervical line, particularly at canines and end molars.
    fixtureTop:
      (upper ? [51, 52, 50, 49.5, 51, 52, 54.5, 57] : [52.5, 51, 49, 52, 53, 54.5, 57, 59])[
        position - 1
      ] ?? neckY - 1,
    edgeY,
    crownW: spec.crownW,
    crown: crownPath(cx, neckY, spec),
    molarCrown: upperRoots?.crown,
    roots:
      upperRoots?.roots ??
      (position >= 6
        ? [molarRoots(cx, neckY, spec)]
        : spec.roots.map((root) => rootPath(cx, neckY, spec, root, exposed, upper))),
    canals: upperRoots
      ? []
      : spec.roots.map((root) => canalPath(cx, neckY, spec, root, exposedEnd ?? neckY + 0.5)),
    canalLines:
      upperRoots?.canalLines ??
      spec.roots.map((root) => canalLine(cx, neckY, spec, root, exposedEnd)),
    worn: `${crownPath(cx, neckY, { ...spec, crownH: wornY - neckY, cusps: 0 })}`,
    fractured: fracture,
    filed,
    core,
    post,
    telescopic,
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
