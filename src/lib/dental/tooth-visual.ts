import type { StatusEntry } from "./diagnosis-engine";
import { GENERAL_STATE_IDS, STATE } from "./states";

export type Surface = "M" | "O" | "D" | "L" | "B";
export type SpotKind = "caries" | "amalgam" | "composite" | "filling" | "inlay" | "onlay";
export type CrownShape =
  | "natural"
  | "none"
  | "worn"
  | "fractured"
  | "filed"
  | "core"
  | "telescopic";
export type CrownFill = "white" | "gray" | "discolored" | "planned" | "temporary";

export interface Spot {
  kind: SpotKind;
  /** Undefined draws the tooth's default spot (occlusal at the back, side at the front). */
  surface?: Surface;
  planned: boolean;
  detailed?: boolean;
}

/** Everything the odontogram needs to draw one tooth. */
export interface ToothVisual {
  toothId: number;
  /** False when nothing stands in the socket: missing or extracted with no replacement. */
  present: boolean;
  /** A planned extraction draws a green cross where the tooth was. */
  extraction: boolean;
  /** Natural root visible (false for implants, missing teeth, pontics and denture teeth). */
  naturalRoot: boolean;
  implant?: { onePhase: boolean; planned: boolean; detailed?: boolean };
  abutment?: { planned: boolean };
  healingCap?: { planned: boolean; gingivaFormer?: true };
  rootCanal?: { planned: boolean; defective: boolean };
  post?: { planned: boolean };
  /** A diagnosed Filed chip stays under an existing crown or bridge. */
  existingPreparation?: true;
  pins?: { planned: boolean };
  crown: { shape: CrownShape; fill: CrownFill; detailed?: boolean };
  veneer?: { planned: boolean; detailed?: boolean };
  veneerPreparation: boolean;
  impacted: boolean;
  spots: Spot[];
  bridge?: { planned: boolean; temporary: boolean; pontic: boolean; groupIds?: string[] };
  dentures?: { planned: boolean };
  bar?: { planned: boolean };
  attachment?: { planned: boolean };
  drift?: "front" | "back";
  /** The circle around the tooth number. */
  marker: "none" | "status" | "detailed" | "planned";
}

/** A planned treatment on a tooth, in the order the steps were added. */
export interface PlannedState {
  toothId: number;
  stateId: number;
  extraDiagnosis?: string;
  bridgeGroupId?: string;
}

const SURFACE_STATES: Record<number, SpotKind> = {
  [STATE.caries]: "caries",
  [STATE.filledAmalgam]: "amalgam",
  [STATE.filledComposite]: "composite",
  [STATE.filling]: "filling",
  [STATE.goldFilling]: "amalgam",
};

const isSurface = (value: string): value is Surface => ["M", "O", "D", "L", "B"].includes(value);

function natural(toothId: number): ToothVisual {
  return {
    toothId,
    present: true,
    extraction: false,
    naturalRoot: true,
    crown: { shape: "natural", fill: "white" },
    veneerPreparation: false,
    impacted: false,
    spots: [],
    marker: "none",
  };
}

// Takes the tooth back to an empty socket: what replaces it (implant, pontic,
// denture tooth) is added by the following states.
function clearSocket(visual: ToothVisual) {
  visual.present = false;
  visual.extraction = false;
  visual.naturalRoot = false;
  visual.implant = undefined;
  visual.abutment = undefined;
  visual.healingCap = undefined;
  visual.rootCanal = undefined;
  visual.post = undefined;
  visual.existingPreparation = undefined;
  visual.pins = undefined;
  visual.crown = { shape: "none", fill: "white" };
  visual.impacted = false;
  visual.bar = undefined;
  visual.drift = undefined;
  clearCrownWork(visual);
}

// A connector or gum segment belongs to the old restoration, not its support.
// Keep the underlying implant, abutment or post when only the crown changes.
function clearCrownWork(visual: ToothVisual) {
  visual.bridge = undefined;
  visual.dentures = undefined;
  visual.attachment = undefined;
  visual.spots = [];
  visual.veneer = undefined;
  visual.veneerPreparation = false;
}

function applyState(
  visual: ToothVisual,
  stateId: number,
  planned: boolean,
  extraDiagnosis?: string,
  bridgeGroupId?: string,
) {
  const detailed = !planned && Boolean(extraDiagnosis?.trim());
  const kind = SURFACE_STATES[stateId];
  if (kind) {
    if (visual.crown.shape === "none") return;
    const details = (extraDiagnosis ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const picked = details.filter(isSurface);
    // A surface locates an existing filling. Only a condition such as
    // "Leaking" changes the colour of the existing material to red.
    const highlight = detailed && (kind === "caries" || picked.length !== details.length);
    const posterior = visual.toothId % 10 >= 4;
    const fallback = posterior ? "O" : "M";
    const drawable = (spot: Spot) =>
      spot.kind !== "inlay" && spot.kind !== "onlay" && (posterior || spot.surface !== "O");
    // A general filling follows the findings already marked on this tooth.
    // An explicitly targeted filling replaces only the chosen surfaces.
    if (planned && kind === "filling" && !picked.length && visual.spots.some(drawable)) {
      visual.spots = visual.spots.map((spot) =>
        drawable(spot) ? { kind, surface: spot.surface, planned: true } : spot,
      );
      return;
    }
    for (const surface of picked.length ? picked : [undefined]) {
      visual.spots = visual.spots.filter((spot) =>
        drawable(spot)
          ? (spot.surface ?? fallback) !== (surface ?? fallback)
          : spot.surface !== surface,
      );
      visual.spots.push({ kind, surface, planned, ...(highlight ? { detailed: true } : {}) });
    }
    return;
  }
  switch (stateId) {
    case STATE.intact:
      return;
    case STATE.missing:
      clearSocket(visual);
      return;
    case STATE.extraction:
      clearSocket(visual);
      visual.extraction = planned;
      return;
    case STATE.radix:
      visual.crown = { shape: "none", fill: "white" };
      clearCrownWork(visual);
      return;
    case STATE.worn:
      visual.crown = { shape: "worn", fill: "gray" };
      return;
    case STATE.fractured:
      visual.crown = { shape: "fractured", fill: "gray" };
      return;
    case STATE.discolored:
      visual.crown = {
        shape: visual.crown.shape === "none" ? "natural" : visual.crown.shape,
        fill: "discolored",
      };
      return;
    case STATE.impacted:
      visual.impacted = true;
      return;
    case STATE.inlay:
      visual.spots.push({ kind: "inlay", surface: "O", planned, detailed });
      return;
    case STATE.onlay:
      visual.spots.push({ kind: "onlay", surface: "O", planned, detailed });
      return;
    case STATE.rootCanal:
    case STATE.rootCanalAlt:
      if (visual.naturalRoot) {
        visual.rootCanal = {
          planned,
          defective: detailed,
        };
      }
      return;
    case STATE.post:
    case STATE.postWhite:
      // A later diagnosis edit can replace the root beneath an existing
      // crown with a capped fixture. Replaying the planned post still
      // replaces that crown with its core, without inventing a root canal.
      if (!visual.naturalRoot) {
        if (planned && visual.implant && visual.healingCap && visual.crown.fill === "gray") {
          visual.healingCap = undefined;
          visual.crown = { shape: "core", fill: "planned" };
          clearCrownWork(visual);
        }
        return;
      }
      // The post replaces the natural crown with a build-up core; a crown
      // applied afterwards covers it again.
      visual.post = { planned };
      visual.crown = { shape: "core", fill: planned ? "planned" : "gray" };
      clearCrownWork(visual);
      return;
    case STATE.postPreparation:
    case STATE.inlayPreparation:
    case STATE.onlayPreparation:
      if (stateId === STATE.postPreparation) {
        visual.post = undefined;
        visual.existingPreparation = undefined;
        visual.crown = { shape: "none", fill: "white" };
        clearCrownWork(visual);
      }
      return;
    case STATE.parapulpalPin:
      visual.pins = { planned };
      return;
    case STATE.filed:
    case STATE.prosthesisRemoval:
      if (stateId === STATE.filed && !planned) visual.existingPreparation = true;
      if (
        stateId === STATE.prosthesisRemoval &&
        visual.existingPreparation &&
        visual.present &&
        !visual.post &&
        !visual.abutment &&
        !visual.dentures
      ) {
        // Reveal the diagnosed preparation in grey. A filed bridge unit may
        // have no natural root, so keep the underlying socket as recorded.
        visual.crown = { shape: "filed", fill: "gray" };
        clearCrownWork(visual);
        return;
      }
      if (!visual.naturalRoot && (visual.implant || visual.bridge || visual.dentures)) {
        // Removing a pontic leaves an empty space. An implant remains visible.
        visual.present = Boolean(visual.implant);
        visual.crown = { shape: "none", fill: "white" };
        clearCrownWork(visual);
        return;
      }
      if (stateId === STATE.prosthesisRemoval && visual.post) {
        // Removing the restoration exposes the original core, including
        // its colour. Only a later post preparation removes that core.
        visual.crown = { shape: "core", fill: visual.post.planned ? "planned" : "gray" };
      } else if (stateId === STATE.prosthesisRemoval && visual.bridge && !visual.bridge.planned) {
        visual.crown = { shape: "filed", fill: "gray" };
      } else {
        visual.crown = { shape: "filed", fill: planned ? "planned" : "white" };
      }
      clearCrownWork(visual);
      return;
    case STATE.crown:
    case STATE.goldCrown:
      visual.crown = {
        shape: "natural",
        fill: planned ? "planned" : "gray",
        ...(detailed ? { detailed } : {}),
      };
      clearCrownWork(visual);
      return;
    case STATE.bridge:
    case STATE.temporaryProsthesis: {
      const temporary = stateId === STATE.temporaryProsthesis;
      // A temporary unit or a denture can occupy a socket without a root.
      const pontic = !visual.naturalRoot && !visual.implant;
      // A support can belong to two overlapping spans. A change of restoration
      // (such as temporary to permanent) ends the previous memberships.
      const previous = visual.bridge;
      clearCrownWork(visual);
      visual.present = true;
      visual.extraction = false;
      visual.bridge = { planned, temporary, pontic };
      if (planned && bridgeGroupId) {
        const retained =
          previous?.planned && previous.temporary === temporary ? (previous.groupIds ?? []) : [];
        visual.bridge.groupIds = [...new Set([...retained, bridgeGroupId])];
      }
      visual.crown = {
        shape: "natural",
        fill: temporary ? "temporary" : planned ? "planned" : "gray",
        detailed,
      };
      return;
    }
    case STATE.dentures:
    case STATE.overdentures:
    case STATE.denturesFixed:
    case STATE.denturesPartialPlate:
    case STATE.partialDentures:
      // Planned Overdenture (300) sits over the existing roots and posts.
      // A missing unit must stay rootless, and diagnostic dentures keep their own base.
      if (visual.implant || (planned && stateId === STATE.dentures && visual.naturalRoot)) {
        clearCrownWork(visual);
      } else {
        clearSocket(visual);
      }
      visual.present = true;
      visual.extraction = false;
      visual.dentures = { planned };
      visual.crown = { shape: "natural", fill: planned ? "planned" : "white" };
      return;
    case STATE.veneer:
      visual.veneer = { planned, detailed };
      return;
    case STATE.veneerPreparation:
      visual.veneerPreparation = true;
      return;
    case STATE.implant:
    case STATE.implantAlt:
    case STATE.implantTilted:
    case STATE.implantMini:
    case STATE.implantOnePhase:
      clearSocket(visual);
      visual.present = true;
      visual.implant = { onePhase: stateId === STATE.implantOnePhase, planned, detailed };
      return;
    case STATE.abutment:
    case STATE.abutmentBioHpp:
      // An abutment always sits on an implant; without one the existing
      // implant is assumed and drawn grey.
      if (!visual.implant) {
        clearSocket(visual);
        visual.implant = { onePhase: false, planned: false };
      }
      visual.present = true;
      visual.abutment = { planned };
      visual.healingCap = undefined;
      return;
    case STATE.healingScrew:
    case STATE.gingivaFormer: {
      // A healing cap replaces the restoration but keeps the fixture.
      const fixture = visual.implant ?? { onePhase: false, planned: false };
      clearSocket(visual);
      visual.implant = fixture;
      visual.present = true;
      visual.healingCap =
        stateId === STATE.gingivaFormer ? { planned, gingivaFormer: true } : { planned };
      return;
    }
    case STATE.telescopicCrown:
      clearCrownWork(visual);
      visual.crown = { shape: "telescopic", fill: planned ? "planned" : "gray" };
      return;
    case STATE.abutmentBar:
      visual.bar = { planned };
      return;
    case STATE.preciVertix:
      visual.attachment = { planned };
      return;
    case STATE.driftedFront:
      visual.drift = "front";
      return;
    case STATE.driftedBack:
      visual.drift = "back";
      return;
    default:
      return;
  }
}

// These preparations lie underneath the restoration even if listed later.
// Post preparation is different: it clears whichever post and crown are
// present at that point in the plan.
const PREPARATIONS: number[] = [
  STATE.filed,
  STATE.inlayPreparation,
  STATE.onlayPreparation,
  STATE.veneerPreparation,
];

/**
 * Builds the drawing for one tooth from its diagnosis chips and, in treatment
 * mode, the planned steps that touch it. Later states win, the way a clinician
 * reads the plan: the extraction removes the tooth, the implant replaces the
 * root, the crown covers the filing.
 */
export function buildToothVisual(
  toothId: number,
  entries: StatusEntry[],
  planned: PlannedState[] = [],
): ToothVisual {
  const visual = natural(toothId);
  const own = entries.filter((entry) => entry.toothId === toothId);
  // Older imported plans store an empty source cell as this custom finding.
  // It is not an intact tooth and must not create anatomy or a status circle.
  const unspecified = (entry: StatusEntry) =>
    entry.stateId === STATE.customStatus &&
    (entry.baseTitle ?? entry.title) === "Not specified in source PDF";
  if (
    own.some(unspecified) &&
    own.every(
      (entry) => entry.stateId === STATE.customStatus || GENERAL_STATE_IDS.includes(entry.stateId),
    )
  ) {
    clearSocket(visual);
  }
  let diagnosed = false;
  for (const entry of own) {
    if (unspecified(entry)) continue;
    applyState(visual, entry.stateId, false, entry.extraDiagnosis);
    if (entry.stateId !== STATE.intact && entry.stateId !== STATE.missing) diagnosed = true;
  }
  if (own.some((entry) => !unspecified(entry) && GENERAL_STATE_IDS.includes(entry.stateId)))
    diagnosed = true;
  // A bridge on a site marked with bone loss can reveal a grey preparation
  // instead of the automatically inferred support. Keep the saved diagnosis
  // and any explicitly selected abutment intact.
  if (
    visual.bridge &&
    !visual.bridge.temporary &&
    own.some((entry) => entry.stateId === STATE.boneLoss)
  ) {
    const autoSupport =
      visual.implant &&
      own.some((entry) => entry.stateId === STATE.abutment && entry.auto) &&
      !own.some((entry) => entry.stateId === STATE.abutment && !entry.auto);
    if (
      autoSupport ||
      (visual.bridge.pontic && own.some((entry) => entry.stateId === STATE.missing))
    ) {
      visual.existingPreparation = true;
      visual.abutment = undefined;
    }
  }
  const steps = planned
    .filter((step) => step.toothId === toothId)
    .sort(
      (a, b) =>
        Number(!PREPARATIONS.includes(a.stateId)) - Number(!PREPARATIONS.includes(b.stateId)),
    );
  for (const step of steps) {
    applyState(visual, step.stateId, true, step.extraDiagnosis, step.bridgeGroupId);
  }
  // Any planned step turns the number green, even ones with nothing to draw
  // (impression, custom treatment); otherwise a finding gives a grey circle.
  visual.marker = steps.length
    ? "planned"
    : own.some((entry) => entry.extraDiagnosis?.trim())
      ? "detailed"
      : diagnosed
        ? "status"
        : "none";
  return visual;
}

export function buildMouthVisuals(entries: StatusEntry[], planned: PlannedState[] = []) {
  const out: Record<number, ToothVisual> = {};
  for (const quadrant of [1, 2, 3, 4]) {
    for (let position = 1; position <= 8; position++) {
      const toothId = quadrant * 10 + position;
      out[toothId] = buildToothVisual(toothId, entries, planned);
    }
  }
  return out;
}

/** Connector segments between neighbouring bridge units in chart order. */
export function bridgeConnectors(order: number[], visuals: Record<number, ToothVisual>) {
  const links: { from: number; to: number; planned: boolean; temporary: boolean }[] = [];
  for (let index = 0; index < order.length - 1; index++) {
    const left = visuals[order[index]]?.bridge;
    const right = visuals[order[index + 1]]?.bridge;
    if (!left || !right || left.planned !== right.planned || left.temporary !== right.temporary)
      continue;
    // Existing diagnoses connect by adjacency; planned spans must share a
    // selection. Untagged drawings retain the old adjacency convention.
    if (
      left.planned &&
      (left.groupIds || right.groupIds) &&
      !left.groupIds?.some((id) => right.groupIds?.includes(id))
    )
      continue;
    links.push({
      from: order[index],
      to: order[index + 1],
      planned: left.planned,
      temporary: left.temporary,
    });
  }
  return links;
}

/** Continuous denture bases (pink gum) in chart order. */
export function dentureRuns(order: number[], visuals: Record<number, ToothVisual>) {
  const runs: { teeth: number[]; planned: boolean }[] = [];
  for (const toothId of order) {
    const dentures = visuals[toothId]?.dentures;
    const last = runs.at(-1);
    if (!dentures) continue;
    const previous = order[order.indexOf(toothId) - 1];
    if (last && last.teeth.at(-1) === previous && last.planned === dentures.planned)
      last.teeth.push(toothId);
    else runs.push({ teeth: [toothId], planned: dentures.planned });
  }
  return runs;
}
