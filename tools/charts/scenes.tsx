import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Odontogram, LOWER_ROW, UPPER_ROW } from "@/components/odontogram/Odontogram";
import { applyDiagnosis, setExtraDiagnosis, type StatusEntry } from "@/lib/dental/diagnosis-engine";
import { plannedStates } from "@/lib/dental/treatment-engine";
import type { PlannedState } from "@/lib/dental/tooth-visual";
import { importedBridgeEntries } from "@/test/fixtures/imported-bridge-chart";
import "@/styles.css";

const all = [...UPPER_ROW, ...LOWER_ROW];
const retained = [15, 14, 13, 12, 11, 21, 22, 43, 42, 41, 31, 32, 33];
const anchors = [16, 24, 26, 34, 36, 44, 46];
const back = all.filter((n) => n % 10 >= 4);

// Drive diagnosis buttons and resolve treatment catalog items through the same
// functions as the chairside chart. No patient data or HTTP client is used.
type Action = { label: string; teeth: number[] } & (
  | { diagnosis: number[]; details?: string[] }
  | { section: string; group: string; key: string }
);
const d = (label: string, teeth: number[], diagnosis: number[], details?: string[]): Action => ({
  label,
  teeth,
  diagnosis,
  details,
});
const t = (
  label: string,
  teeth: number[],
  section: string,
  group = section,
  key = group,
): Action => ({ label, teeth, section, group, key });

type Scene = { id: string; title: string; actions: Action[] };
const scenes: Scene[] = [
  {
    id: "arches",
    title: "جسور وتيجان على الفكين",
    actions: [
      d(
        "تشخيص الأسنان المفقودة",
        all.filter((n) => !retained.includes(n)),
        [2],
      ),
      t("زرع", anchors, "implant"),
      t("دعامات", anchors, "implant", "implant-abutment"),
      t("جسر علوي", [22, 23, 24, 25, 26], "bridge"),
      t("جسران سفليان", [36, 35, 34, 44, 45, 46], "bridge"),
      t("تيجان علوية", [11, 12, 13, 14, 15, 16, 21], "crown"),
    ],
  },
  {
    id: "replacement",
    title: "تبديل جسر مؤقت بجسر نهائي",
    actions: [
      d("أسنان مفقودة", [14, 15, 16], [2]),
      t("زرعتان", [14, 16], "implant"),
      t("غطاءا التئام", [14, 16], "implant", "other", "healing-screw"),
      t("دعامتان", [14, 16], "implant", "implant-abutment"),
      t("جسر مؤقت", [14, 15, 16], "dentures", "other", "temporary-bridge"),
      t("جسر نهائي", [14, 15, 16], "bridge"),
    ],
  },
  {
    id: "midline",
    title: "جسر يعبر خط المنتصف",
    actions: [
      d("فقدان الأسنان", [11, 21, 41, 31], [2]),
      d("زرعة مع غطاء", [12, 42], [11, 12]),
      d("فقدان العظم", [12, 11, 42, 41], [413]),
      d("جسر علوي", [12, 11, 21, 22], [15]),
      d("جسر سفلي", [42, 41, 31, 32], [15]),
      t("إزالة الجسر العلوي", [12, 11, 21, 22], "prosthesis-removal"),
      t("خلع إحدى الدعامات", [32], "extraction"),
    ],
  },
  {
    id: "dentures",
    title: "طقم جزئي وإزالة متدرجة",
    actions: [
      d("طقم جزئي", [43, 42, 41, 31, 32, 33], [300]),
      t("إزالة الجزء الأوسط", [41, 31], "prosthesis-removal"),
      t("إزالة الجزء المتبقي", [43, 42, 32, 33], "prosthesis-removal"),
      t("زرع", [43, 33], "implant"),
      t("دعامتان", [43, 33], "implant", "implant-abutment"),
      t("جسر سفلي", [43, 42, 41, 31, 32, 33], "bridge"),
    ],
  },
  // A single capture exercises all positions, rather than 32 separate screenshots.
  {
    id: "layers",
    title: "تراكب الطبقات على كل مواضع الأسنان",
    actions: [
      d("الأسنان السليمة", all, [1]),
      d("تسوّس", all, [3]),
      d("علاج عصب سابق", all, [201]),
      d("وتد", all, [7]),
      d("تاج", all, [9]),
      t("خلع", all, "extraction"),
      t("زرعة", all, "implant"),
      t("دعامة", all, "implant", "implant-abutment"),
      t("تاج فوق الزرعة", all, "crown"),
    ],
  },
  {
    id: "surfaces",
    title: "الأسطح واتجاه الفك",
    actions: [
      d("حشوة أملغم", all, [4], ["M", "D"]),
      d("سطح المضغ", back, [3], ["O"]),
      d("حشوة مركّبة", all, [5], ["B", "L"]),
      t("حشوة مقترحة", all, "filling"),
    ],
  },
  {
    id: "canals",
    title: "علاج العصب والوتد والتاج",
    actions: [
      d("تسوّس", all, [3]),
      t("علاج عصب", all, "root-canal-treatment"),
      t("وتد", all, "root-canal-treatment", "other", "post-composite"),
      t("تاج", all, "crown"),
    ],
  },
];

type Frame = {
  id: string;
  title: string;
  label: string;
  teeth: number[];
  entries: StatusEntry[];
  planned: PlannedState[];
};
const frames: Frame[] = [
  {
    id: "mixed-01",
    title: "جسور قائمة على زرعات",
    label: "تشخيص الفكين",
    teeth: all,
    entries: importedBridgeEntries(),
    planned: [],
  },
];
for (const scene of scenes) {
  let entries: StatusEntry[] = all.map((toothId) => ({ toothId, stateId: 1 }));
  let planned: PlannedState[] = [];
  scene.actions.forEach((action, index) => {
    const { teeth, label } = action;
    const id = scene.id + "-" + String(index + 1).padStart(2, "0");
    if ("diagnosis" in action) {
      const result = applyDiagnosis(entries, { teeth, stateIds: action.diagnosis, now: index + 1 });
      if (!result.applied || planned.length) throw new Error("Invalid diagnosis step " + id);
      entries = action.details
        ? setExtraDiagnosis(
            result.entries,
            { teeth, stateId: action.diagnosis[0], ts: result.ts },
            action.details,
            action.details.join(", "),
          )
        : result.entries;
    } else {
      const additions = plannedStates([
        {
          kind: "visit",
          id,
          items: teeth.map((toothNumber) => ({
            id: id + "-" + toothNumber,
            name: label,
            amount: 1,
            unitPrice: 0,
            toothNumber,
            catalogSectionKey: action.section,
            catalogGroupKey: action.group,
            catalogItemKey: action.key,
          })),
        },
      ]);
      if (additions.length !== teeth.length || additions.some((s) => s.stateId === 207)) {
        throw new Error("Unmapped treatment step " + id);
      }
      planned = [...planned, ...additions];
    }
    frames.push({ id, title: scene.title, label, teeth, entries, planned });
  });
}
const root = createRoot(document.getElementById("chart")!);
export const positions = all;
export const steps = frames.map(({ id, title, label, teeth, planned }) => ({
  id,
  title,
  label,
  teeth,
  mode: planned.length ? "treatments" : "diagnosis",
}));
export function draw(index: number) {
  const { entries, planned } = frames[index];
  flushSync(() =>
    root.render(
      <Odontogram
        mode={planned.length ? "treatments" : "diagnosis"}
        entries={entries}
        planned={planned}
        readOnly
      />,
    ),
  );
}
