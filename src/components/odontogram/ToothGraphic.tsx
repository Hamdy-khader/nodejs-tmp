import type { Spot, ToothVisual } from "@/lib/dental/tooth-visual";
import { VIEW_H, VIEW_W, toothGeometry, type Point } from "./tooth-geometry";

export const ODONTOGRAM_COLORS = {
  outline: "#595A5C",
  root: "#E1F4FD",
  canal: "#D4EFFC",
  enamel: "#FFFFFF",
  prosthesis: "#DDDDDD",
  metal: "#5C5C5C",
  metalLine: "#3E3E3E",
  caries: "#FF8989",
  cariesLine: "#B32424",
  cariesBack: "#F6A9A9",
  composite: "#DCDCDC",
  compositeLine: "#9E9E9E",
  planned: "#88DD88",
  plannedLine: "#426B4A",
  plannedDark: "#009E00",
  discolored: "#F9D6A3",
  temporary: "#F6D7AE",
  impacted: "#F2A1B3",
  veneerPreparation: "#C9A37C",
  gum: "#F9DADA",
  gumLine: "#E2A6A6",
} as const;

const C = ODONTOGRAM_COLORS;

// Planned work and the "white" restorations (filling, inlay, onlay) are green;
// existing caries is red, amalgam dark and old composite light grey.
function spotStyle(spot: Spot) {
  if (spot.detailed && !spot.planned) return { fill: C.caries, stroke: C.cariesLine };
  if (spot.planned || spot.kind === "inlay" || spot.kind === "onlay" || spot.kind === "filling") {
    return { fill: C.planned, stroke: C.plannedLine };
  }
  if (spot.kind === "caries") return { fill: C.caries, stroke: C.cariesLine };
  if (spot.kind === "amalgam") return { fill: C.metal, stroke: C.metalLine };
  return { fill: C.composite, stroke: C.compositeLine };
}

function SpotShape({
  spot,
  at,
  occlusal,
  edgeY,
  crownW,
}: {
  spot: Spot;
  at: Point;
  occlusal: ReturnType<typeof toothGeometry>["occlusal"];
  edgeY: number;
  crownW: number;
}) {
  const style = spotStyle(spot);
  const red = style.fill === C.caries;
  const line = red ? 1.3 : 0.45;
  if (spot.kind === "inlay" || spot.kind === "onlay") {
    const w = crownW * (spot.kind === "onlay" ? 0.7 : 0.42);
    const top = edgeY - (spot.kind === "onlay" ? 9 : 8);
    return (
      <path
        d={`M${at.x - w / 2} ${edgeY - 0.6} Q${at.x - w / 2} ${top} ${at.x} ${top} Q${at.x + w / 2} ${top} ${at.x + w / 2} ${edgeY - 0.6} Z`}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={0.8}
      />
    );
  }
  if (spot.surface === "B" || spot.surface === "L") {
    const lingual = spot.surface === "L";
    return (
      <circle
        cx={at.x}
        cy={at.y}
        r={4.3}
        fill={lingual && red ? C.cariesBack : style.fill}
        fillOpacity={lingual ? 0.75 : 1}
        stroke={lingual ? "none" : style.stroke}
        strokeWidth={line}
      />
    );
  }
  if (spot.surface === "O") {
    const { rx, ry, angle } = occlusal;
    return (
      <path
        d={`M${-rx} 0 C${-rx} ${-ry * 0.75} ${-rx * 0.6} ${-ry} 0 ${-ry}
          S${rx} ${-ry * 0.75} ${rx} 0 Q0 1.2 ${-rx} 0Z`}
        transform={`translate(${at.x} ${at.y}) rotate(${angle})`}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={line}
        strokeLinejoin="round"
      />
    );
  }
  const side = spot.surface === "M" ? 1 : -1;
  return (
    <path
      d="M2.6 -5.1 C-5.3 -5.1 -5.3 5.1 2.6 5.1 Q3.7 0 2.6 -5.1Z"
      transform={`translate(${at.x} ${at.y}) scale(${side} 1)`}
      fill={style.fill}
      stroke={style.stroke}
      strokeWidth={line}
      strokeLinejoin="round"
    />
  );
}

function crownFill(fill: ToothVisual["crown"]["fill"]) {
  switch (fill) {
    case "gray":
      return C.prosthesis;
    case "discolored":
      return C.discolored;
    case "planned":
      return C.planned;
    case "temporary":
      return C.temporary;
    default:
      return C.enamel;
  }
}

function Implant({
  g,
  planned,
  onePhase,
  abutment,
  abutmentPlanned,
  gingivaFormer,
  detailed,
  layer,
}: {
  g: ReturnType<typeof toothGeometry>;
  planned: boolean;
  onePhase: boolean;
  abutment: boolean;
  abutmentPlanned: boolean;
  gingivaFormer?: { planned: boolean };
  detailed: boolean;
  layer: "fixture" | "restoration";
}) {
  const fill = planned ? C.planned : detailed ? C.caries : C.prosthesis;
  const line = planned ? C.plannedLine : detailed ? C.cariesLine : C.outline;
  const top = g.fixtureTop;
  const bottom = top - 39.6;
  const half = 6.3;
  // The lower jaw is vertically flipped by the parent group. Threads keep
  // the same slope in each half of the chart across the two jaws.
  const slope = g.upper ? 1.2 : -1.2;
  // Lower abutments flare closer to the fixture, with the same overall height.
  const shoulder = g.upper ? 5 : 3.5;
  const threads = Array.from({ length: 6 }, (_, index) => top - 6 - index * 5.3);
  return (
    <g data-implant={layer === "fixture" ? "true" : undefined} data-implant-layer={layer}>
      {layer === "fixture" && (
        <>
          <path
            d={`M${g.cx - half} ${top} L${g.cx - 3.6} ${bottom + 1} Q${g.cx} ${bottom} ${g.cx + 3.6} ${bottom + 1} L${g.cx + half} ${top} Z`}
            fill={fill}
            stroke={line}
            strokeWidth={0.75}
          />
          {threads.map((y, i) => (
            <path
              key={y}
              d={`M${g.cx - half + 0.4 + i * 0.32} ${y + slope} L${g.cx + half - 0.6 - i * 0.32} ${y - slope}`}
              stroke={line}
              strokeWidth={0.65}
            />
          ))}
        </>
      )}
      {layer === "restoration" && (abutment || onePhase) && (
        <path
          data-abutment="true"
          transform={`translate(${g.cx} ${top})`}
          d={`M-3 0 V${shoulder} H-5.6 L-3 13.5 Q0 14 3 13.5 L5.6 ${shoulder} H3 V0 Z`}
          fill={(onePhase ? planned : abutmentPlanned) ? C.planned : C.prosthesis}
          stroke={(onePhase ? planned : abutmentPlanned) ? C.plannedLine : C.outline}
          strokeWidth={0.7}
        />
      )}
      {/* The healing screw is flush with the platform. Only a gingiva former protrudes. */}
      {layer === "restoration" && gingivaFormer && !abutment && !onePhase && (
        <rect
          x={g.cx - 5.6}
          y={top}
          width={11.2}
          height={3}
          rx={1}
          fill={gingivaFormer.planned ? C.planned : "#C9C9C9"}
          stroke={gingivaFormer.planned ? C.plannedLine : C.outline}
          strokeWidth={0.7}
        />
      )}
    </g>
  );
}

/**
 * One tooth of the odontogram. Draws the natural tooth (roots, canals, crown)
 * and layers the findings and planned work on top, in the same order a
 * dentist would picture them.
 */
export function ToothGraphic({ visual }: { visual: ToothVisual }) {
  const g = toothGeometry(visual.toothId, visual.naturalRoot && visual.crown.shape === "none");
  const flip = g.upper ? "" : `translate(0 ${VIEW_H}) scale(1 -1)`;
  const mirror = g.mirrored ? `translate(${VIEW_W} 0) scale(-1 1)` : "";
  // Move the layers together so posts and crowns stay on the tooth axis.
  const offset = visual.naturalRoot ? g.naturalOffset : undefined;
  const transform = [flip, mirror, offset].filter(Boolean).join(" ") || undefined;
  const { crown } = visual;
  const showCrown = visual.present && crown.shape !== "none";
  const outline = visual.naturalRoot && g.molarCrown ? g.molarCrown : g.crown;
  const crownPath =
    crown.shape === "worn"
      ? g.worn
      : crown.shape === "fractured"
        ? g.fractured
        : crown.shape === "filed"
          ? g.filed
          : crown.shape === "core"
            ? g.core
            : crown.shape === "telescopic"
              ? g.telescopic
              : outline;
  const crownColor = crown.detailed
    ? C.caries
    : crown.shape === "core"
      ? crown.fill === "planned"
        ? C.plannedDark
        : C.metal
      : crownFill(crown.fill);
  const crownLine =
    crown.fill === "planned" ? C.plannedLine : crown.detailed ? C.cariesLine : C.outline;
  const plannedFiled = crown.shape === "filed" && crown.fill === "planned";

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="h-full w-full"
      style={{ overflow: "visible" }}
      aria-hidden="true"
      data-tooth-graphic={visual.toothId}
    >
      <g transform={transform}>
        {visual.extraction && (
          <path
            d="M15.5 48.5 L24.5 57.5 M24.5 48.5 L15.5 57.5"
            transform={
              g.upper
                ? g.mirrored
                  ? "translate(0 0.65)"
                  : "translate(1.25 0.85)"
                : "translate(-0.65 -1.5)"
            }
            stroke={C.plannedDark}
            strokeWidth={2.1}
            strokeLinecap="round"
          />
        )}
        {visual.present &&
          visual.naturalRoot &&
          g.roots.map((root, index) => (
            <g key={index}>
              <path
                d={root}
                fill={visual.rootCanal?.defective ? C.caries : C.root}
                stroke={visual.rootCanal?.defective ? C.cariesLine : C.outline}
                strokeWidth={0.9}
                strokeLinejoin="round"
              />
            </g>
          ))}
        {visual.present &&
          visual.naturalRoot &&
          !visual.rootCanal &&
          g.canals.map((canal, index) => <path key={index} d={canal} fill={C.canal} />)}
        {visual.implant && (
          <Implant
            layer="fixture"
            g={g}
            planned={visual.implant.planned}
            detailed={!!visual.implant.detailed}
            onePhase={visual.implant.onePhase}
            abutment={!!visual.abutment}
            abutmentPlanned={!!visual.abutment?.planned}
          />
        )}
        {visual.rootCanal &&
          g.canalLines.map((line, index) => (
            <path
              key={index}
              d={line}
              fill="none"
              stroke={
                visual.rootCanal?.planned
                  ? C.plannedDark
                  : visual.rootCanal?.defective
                    ? C.cariesLine
                    : C.metal
              }
              strokeWidth={visual.rootCanal?.planned ? 2.1 : 1.5}
              strokeLinecap="round"
            />
          ))}
        {showCrown && (
          <>
            {visual.impacted && (
              <path
                d={crownPath}
                fill="none"
                stroke={C.impacted}
                strokeWidth={4.5}
                strokeLinejoin="round"
                opacity={0.85}
              />
            )}
            <path
              d={crownPath}
              fill={plannedFiled ? C.planned : crownColor}
              stroke={crownLine}
              strokeWidth={0.9}
              strokeLinejoin="round"
              data-crown={crown.shape}
            />
            {visual.spots.map((spot, index) => {
              const surface =
                spot.surface ??
                (spot.kind === "inlay" || spot.kind === "onlay" ? "O" : g.defaultSurface);
              if (surface === "O" && !g.back && spot.surface) return null;
              const at =
                surface === "L" ? g.surface.B : g.surface[surface as "M" | "D" | "O" | "B"];
              return (
                <SpotShape
                  key={index}
                  spot={{ ...spot, surface: surface as Spot["surface"] }}
                  at={at}
                  occlusal={g.occlusal}
                  edgeY={g.edgeY}
                  crownW={g.crownW}
                />
              );
            })}
            {visual.pins &&
              (visual.toothId % 10 >= 6 ? [-4.5, 4.5] : [0]).map((dx) => (
                <path
                  key={dx}
                  d={`M${g.cx + dx} ${g.neckY - 3} L${g.cx + dx} ${g.neckY + 10}`}
                  stroke={visual.pins?.planned ? C.plannedLine : C.metalLine}
                  strokeWidth={1.1}
                />
              ))}
            {visual.veneer && (
              <path
                d={outline}
                fill="none"
                stroke={
                  visual.veneer.planned
                    ? C.plannedLine
                    : visual.veneer.detailed
                      ? C.cariesLine
                      : "#6CB86C"
                }
                strokeWidth={2.2}
                transform={`translate(${g.cx} ${g.edgeY}) scale(0.86) translate(${-g.cx} ${-g.edgeY})`}
              />
            )}
            {visual.veneerPreparation && (
              <path
                d={outline}
                fill="none"
                stroke={C.veneerPreparation}
                strokeWidth={2}
                transform={`translate(${g.cx} ${g.edgeY}) scale(0.86) translate(${-g.cx} ${-g.edgeY})`}
              />
            )}
          </>
        )}
        {/* Abutments stay visible inside an overlying crown/bridge, just as posts do. */}
        {visual.implant && (
          <Implant
            layer="restoration"
            g={g}
            planned={visual.implant.planned}
            detailed={!!visual.implant.detailed}
            onePhase={visual.implant.onePhase}
            abutment={!!visual.abutment}
            abutmentPlanned={!!visual.abutment?.planned}
            gingivaFormer={
              visual.healingCap?.gingivaFormer && !showCrown ? visual.healingCap : undefined
            }
          />
        )}
        {/* The post and its core stay visible through a crown placed over them. */}
        {visual.post && (
          <g fill={visual.post.planned ? C.plannedDark : C.metal}>
            <path data-post="true" d={g.post} />
            {crown.shape !== "core" && showCrown && <path d={g.core} />}
          </g>
        )}
        {visual.bar && (
          <rect
            x={-2}
            y={g.neckY + 1}
            width={VIEW_W + 4}
            height={4}
            fill={visual.bar.planned ? C.planned : "#C9C9C9"}
            stroke={visual.bar.planned ? C.plannedLine : C.outline}
            strokeWidth={0.7}
          />
        )}
        {visual.attachment && (
          <rect
            x={VIEW_W - 6}
            y={g.neckY + 6}
            width={7}
            height={6}
            fill="#fff"
            stroke={visual.attachment.planned ? C.plannedLine : C.outline}
            strokeDasharray="1.4 1"
            strokeWidth={0.8}
          />
        )}
      </g>
    </svg>
  );
}
