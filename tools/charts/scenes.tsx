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

type Scene = {
  id: string;
  title: string;
  actions: Action[];
  setup?: Action[];
  firstStep?: number;
};

const supportDiagnosis = [
  d("فقدان السنّين 14 و34", [14, 34], [2]),
  d("زرعتان مع دعامتين في موضعي 13 و36", [13, 36], [11, 13]),
];
const supportTreatments = [
  t("علاج عصب السنّين 16 و33", [16, 33], "root-canal-treatment"),
  t("وتد داخل كلّ سنّ معالج", [16, 33], "root-canal-treatment", "other", "post-composite"),
  t("تاج فوق كلّ وتد", [16, 33], "crown"),
  t("جسر علوي يعوّض السنّ 14", [16, 15, 14, 13], "bridge"),
  t("جسر سفلي يعوّض السنّ 34", [33, 34, 35, 36], "bridge"),
  t("تاجان منفصلان على الوتد 16 والزرعة 36", [16, 36], "crown"),
];

// The same recorded treatments were viewed against two different diagnosis snapshots.
const upperLeft = [21, 22, 23, 24, 25, 26, 27, 28];
const lowerRight = [48, 47, 46, 45, 44, 43, 42, 41];
const postAfterCrown = [18, 17, 12, 11, 31, 32, 37, 38];
const matrix = [
  ...supportDiagnosis,
  d(
    "علاج عصب سابق على الفكّين",
    [18, 17, 12, 11, ...upperLeft, ...lowerRight, 31, 32, 37, 38],
    [201],
  ),
  d("أوتاد قبل التيجان", [...upperLeft, ...lowerRight], [7]),
  d("تيجان مع أوتاد وبدونها", [...postAfterCrown, ...upperLeft], [9]),
  d("إضافة أوتاد تحت تيجان قائمة", postAfterCrown, [7]),
  d("جسر علوي ممتدّ عبر خط المنتصف", [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26], [15]),
  d("جسر سفلي ممتدّ عبر خط المنتصف", [42, 41, 31, 32, 33, 34, 35, 36], [15]),
  d("إضافة وتدين في موضعي 15 و35", [15, 35], [7]),
  d("جسران خلفيان بجوار الجسرين القائمين", [27, 28, 37, 38], [15]),
  d("زرعات مع أغطية التئام", [18, 28, 43, 44, 45, 46, 47, 48], [11, 12]),
  d("تاجان على زرعتَي 45 و46", [45, 46], [9]),
  d("جسر على زرعتَي 43 و44", [43, 44], [15]),
];
const overlay = [
  ...supportTreatments,
  t(
    "تحضير مواضع الأوتاد",
    [17, 22, 31, 37],
    "root-canal-treatment",
    "other",
    "step-post-preparation",
  ),
  t(
    "أوتاد إضافية على الفكّين",
    [15, 35, 25, 42, 18, 38],
    "root-canal-treatment",
    "other",
    "post-composite",
  ),
  t("تيجان على الأسنان المحضّرة", [17, 22, 31, 37], "crown"),
  t("جسر علوي من 23 إلى 25", [23, 24, 25], "bridge"),
  t("جسر علوي مستقل من 26 إلى 28", [26, 27, 28], "bridge"),
];

const side = [16, 15, 14, 13, 33, 34, 35, 36];
const upperCenter = [12, 11, 21, 22];
const lowerCenter = [42, 41, 31, 32];
const center = [...upperCenter, ...lowerCenter];
const newImplants = [16, 15, 33, 35, 24, 27];
const upperSpan = [24, 25, 26, 27];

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
  {
    id: "supports",
    title: "جسر على سنّ معالج وزرعة في كلّ فك",
    actions: [...supportDiagnosis, ...supportTreatments],
  },
  {
    id: "central",
    title: "من تيجان قائمة إلى جسرين يعبران خط المنتصف",
    actions: [
      d("فقدان القواطع المركزية في الفكّين", [11, 21, 41, 31], [2]),
      d("تيجان قائمة على القواطع الجانبية", [12, 22, 42, 32], [9]),
      t("إزالة التيجان الأربعة", [12, 22, 42, 32], "prosthesis-removal"),
      t("زرعتان على جانبين متقابلين من خط المنتصف", [11, 31], "implant"),
      t("تركيب دعامتَي الزرعتين", [11, 31], "implant", "implant-abutment"),
      t(
        "جسران مؤقتان يعوّضان السنّين 21 و41",
        [12, 11, 21, 22, 42, 41, 31, 32],
        "dentures",
        "other",
        "temporary-bridge",
      ),
      t("جسر نهائي علوي مع بقاء الجسر السفلي المؤقت", [12, 11, 21, 22], "bridge"),
      t("استبدال الجسر السفلي المؤقت بجسر نهائي", [42, 41, 31, 32], "bridge"),
    ],
  },
  {
    id: "matrix",
    title: "تداخل الأوتاد والتيجان والجسور في التشخيص",
    setup: matrix.slice(0, 1),
    firstStep: 2,
    actions: matrix.slice(1),
  },
  {
    id: "overlay",
    title: "علاج مقترح فوق الجسور القائمة",
    setup: [...matrix.slice(0, 9), ...supportTreatments.slice(0, -1)],
    firstStep: 8,
    actions: overlay.slice(supportTreatments.length - 1),
  },
  {
    id: "layered",
    title: "جسور متجاورة وتيجان فوق زرعات",
    setup: [...matrix, ...overlay.slice(0, -1)],
    firstStep: 13,
    actions: [
      ...overlay.slice(-1),
      t("جسر سفلي على زرعتَي 47 و48", [47, 48], "bridge"),
      t("تاجان على الزرعتين 46 و47", [46, 47], "crown"),
    ],
  },
  {
    id: "renewal",
    title: "تجديد الجسور والتيجان على الفكّين",
    setup: matrix,
    firstStep: 1,
    actions: [
      t("إزالة التعويضات الجانبية", side, "prosthesis-removal"),
      t("إزالة التعويضات الأمامية", center, "prosthesis-removal"),
      t("تيجان مؤقتة على القواطع", center, "dentures", "dentures", "temporary-crown"),
      t("جسران مؤقتان على الجانبين", side, "dentures", "dentures", "temporary-bridge"),
      t("جسر علوي ممتدّ من 16 إلى 22", [16, 15, 14, 13, ...upperCenter], "bridge"),
      t("تيجان على القواطع السفلية", lowerCenter, "crown"),
      t("خلع ثماني أسنان في الفكّين", [16, 15, 33, 35, ...upperSpan], "extraction"),
      t("ستّ زرعات في مواضع الخلع", newImplants, "implant"),
      t(
        "أغطية التئام على الزرعات الستّ",
        newImplants,
        "implant",
        "implant-accessories",
        "healing-screw",
      ),
      t("استبدال أربعة أغطية بدعامات", [16, 33, 24, 27], "implant", "implant-abutment"),
      t("تيجان على أربع زرعات", [16, 15, 33, 35], "crown"),
      t("جسر مؤقت بين الزرعتين 24 و27", upperSpan, "dentures", "dentures", "temporary-bridge"),
      t("جسر نهائي بين الزرعتين 24 و27", upperSpan, "bridge"),
      t("جسران نهائيان على الجانبين", side, "bridge"),
      t("طقم تغطية أمامي سفلي", [43, 42, 41, 31, 32, 33], "dentures", "dentures", "overdenture"),
      t("إزالة الجسر عن القواطع العلوية", upperCenter, "prosthesis-removal"),
      t(
        "تحضير القواطع العلوية للأوتاد",
        upperCenter,
        "root-canal-treatment",
        "other",
        "step-post-preparation",
      ),
      t(
        "أوتاد في القواطع العلوية",
        upperCenter,
        "root-canal-treatment",
        "root-canal-treatment",
        "post-composite",
      ),
      t("تيجان فوق الأوتاد الأربعة", upperCenter, "crown"),
      t(
        "إعادة تحضير موضعي 11 و21",
        [11, 21],
        "root-canal-treatment",
        "other",
        "step-post-preparation",
      ),
      t("إزالة الجزء الأوسط من الطقم السفلي", [41, 31], "prosthesis-removal"),
      t("جسر بين القواطع العلوية الأربعة", upperCenter, "bridge"),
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
  const setup = scene.setup ?? [];
  [...setup, ...scene.actions].forEach((action, index) => {
    const { teeth, label } = action;
    const step = index - setup.length + (scene.firstStep ?? 1);
    const suffix = index < setup.length ? "setup-" + index : String(step).padStart(2, "0");
    const id = scene.id + "-" + suffix;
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
    if (index >= setup.length) {
      frames.push({ id, title: scene.title, label, teeth, entries, planned });
    }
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
