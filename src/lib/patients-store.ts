import { toast } from "sonner";
import { isTotalAdjustment } from "./treatment-pricing";
import { moveTreatment, type TreatmentPosition, type Placement } from "./treatment-order";
import { useEffect, useSyncExternalStore } from "react";
import { ApiError, clinicApi } from "@/lib/admin/api";
import type { StatusEntry } from "@/lib/dental/diagnosis-engine";
import { entriesFromApi, entriesToApi, isStructuredDiagnosis } from "@/lib/dental/plan-diagnosis";

export type ToothStatus =
  | "intact"
  | "missing"
  | "caries"
  | "filled"
  | "crown"
  | "root-treated"
  | "implant"
  | "bridge";

export interface ToothState {
  number: number;
  /** Summary for reports and older screens, derived from `statuses` when present. */
  status: ToothStatus;
  note?: string;
  /** Detail labels of plans saved before diagnoses could stack. */
  diagnosis?: string[];
  /** Stacked diagnosis chips, in chart order. */
  statuses?: StatusEntry[];
}

export type TreatmentPriceMode = "unit" | "package" | "free" | "in-package";

export interface TreatmentItem {
  id: string;
  name: string;
  catalogSectionKey?: string;
  catalogGroupKey?: string;
  catalogItemId?: string;
  catalogItemKey?: string;
  /** Teeth placed as a single bridge share this identifier across saves. */
  bridgeGroupId?: string;
  toothNumber?: number;
  amount: number;
  unitPrice: number;
  priceMode?: TreatmentPriceMode;
  priceSource?: "catalog";
  manualPriceOverride?: boolean;
}

export type TreatmentRow =
  | { id: string; kind: "visit"; label?: string; note?: string; items: TreatmentItem[] }
  | { id: string; kind: "healing"; label?: string; note?: string; days?: number }
  | { id: string; kind: "discount"; note?: string; mode: "amount" | "percent"; value: number };

export interface XrayImage {
  id: string;
  url: string;
  sortOrder: number;
}

export interface TreatmentPlan {
  id: string;
  patientId: string;
  name: string;
  notes: string;
  teeth: Record<number, ToothState>;
  xrays?: XrayImage[];
  generalStatuses?: string[];
  treatments?: TreatmentRow[];
  treatmentNote?: string;
  pdfImport?: { filename: string; currency_symbol: string; total: number; warnings: string[] };
  billingMode?: "insurance" | "payment";
  insurance?: { unusedMax: number; deductible: number };
  paymentPlan?: { amount: number; term: number; interest: number };
  createdAt: number;
  updatedAt: number;
}

export interface Patient {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  language?: string;
  currency?: string;
  createdAt: number;
}

export interface PatientInput {
  name: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
}

interface StoreData {
  patients: Patient[];
  plans: TreatmentPlan[];
}

const FDI_NUMBERS = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
];

export const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

const TOOTH_STATUS_SET = new Set<ToothStatus>([
  "intact",
  "missing",
  "caries",
  "filled",
  "crown",
  "root-treated",
  "implant",
  "bridge",
]);

function normalizeToothStatus(value: unknown): ToothStatus {
  const raw = String(value ?? "intact").trim().toLowerCase();
  if (TOOTH_STATUS_SET.has(raw as ToothStatus)) return raw as ToothStatus;

  switch (raw) {
    case "root_treated":
    case "root-canal-treated":
    case "root treated":
    case "roottreated":
      return "root-treated";
    default:
      return "intact";
  }
}

export function defaultTeeth(): Record<number, ToothState> {
  const out: Record<number, ToothState> = {};
  for (const n of FDI_NUMBERS) out[n] = { number: n, status: "intact" };
  return out;
}

let state: StoreData = { patients: [], plans: [] };
const listeners = new Set<() => void>();
let patientsLoaded = false;
const plansLoadedFor = new Set<string>();
const planLoaded = new Set<string>();
let patientsInflight: Promise<void> | null = null;
const plansInflight = new Map<string, Promise<void>>();
const EMPTY_PLANS: TreatmentPlan[] = [];
const plansSnapshotCache = new Map<
  string,
  { plansRef: TreatmentPlan[]; result: TreatmentPlan[] }
>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function toPatient(raw: Record<string, unknown>): Patient {
  return {
    id: String(raw.id ?? ""),
    name: String(raw.name ?? ""),
    email: raw.email ? String(raw.email) : undefined,
    phone: raw.phone ? String(raw.phone) : undefined,
    dateOfBirth: raw.date_of_birth ? String(raw.date_of_birth) : undefined,
    language: raw.language ? String(raw.language) : undefined,
    currency: raw.currency ? String(raw.currency) : undefined,
    createdAt: new Date(String(raw.created_at ?? new Date().toISOString())).getTime(),
  };
}

function toTooth(raw: Record<string, unknown>): ToothState {
  const number = Number(raw.tooth_number ?? raw.number ?? 0);
  const diagnosis = raw.diagnosis;
  const structured = isStructuredDiagnosis(diagnosis);
  return {
    number,
    status: normalizeToothStatus(raw.status),
    note: raw.note ? String(raw.note) : undefined,
    diagnosis: !structured && Array.isArray(diagnosis) ? diagnosis.map(String) : undefined,
    statuses: structured ? entriesFromApi(number, diagnosis) : undefined,
  };
}

function toothPayload(tooth: ToothState) {
  return {
    tooth_number: tooth.number,
    status: tooth.status,
    note: tooth.note ?? null,
    diagnosis: tooth.statuses ? entriesToApi(tooth.statuses) : (tooth.diagnosis ?? []),
  };
}

function toTreatmentItem(raw: Record<string, unknown>): TreatmentItem {
  return {
    id: String(raw.id ?? uid()),
    name: String(raw.name ?? ""),
    catalogSectionKey: raw.catalog_section_key ? String(raw.catalog_section_key) : undefined,
    catalogGroupKey: raw.catalog_group_key ? String(raw.catalog_group_key) : undefined,
    catalogItemId: raw.catalog_item_id ? String(raw.catalog_item_id) : undefined,
    catalogItemKey: raw.catalog_item_key ? String(raw.catalog_item_key) : undefined,
    bridgeGroupId: raw.bridge_group_id ? String(raw.bridge_group_id) : undefined,
    toothNumber:
      raw.tooth_number === null || raw.tooth_number === undefined
        ? undefined
        : Number(raw.tooth_number),
    amount: Number(raw.amount ?? 1),
    unitPrice: Number(raw.unit_price ?? 0),
    priceMode: ["package", "free", "in-package"].includes(String(raw.price_mode)) ? raw.price_mode as TreatmentPriceMode : "unit",
    priceSource: raw.price_source === "catalog" ? "catalog" : undefined,
    manualPriceOverride:
      raw.manual_price_override === null || raw.manual_price_override === undefined
        ? undefined
        : Boolean(raw.manual_price_override),
  };
}

function toTreatmentRow(raw: Record<string, unknown>): TreatmentRow {
  const kind = String(raw.kind ?? "visit") as TreatmentRow["kind"];
  if (kind === "visit") {
    return {
      id: String(raw.id ?? uid()),
      kind,
      label: raw.label ? String(raw.label) : undefined,
      note: raw.note ? String(raw.note) : undefined,
      items: Array.isArray(raw.items)
        ? raw.items.map((item) => toTreatmentItem(item as Record<string, unknown>))
        : [],
    };
  }
  if (kind === "healing") {
    return {
      id: String(raw.id ?? uid()),
      kind,
      label: raw.label ? String(raw.label) : undefined,
      note: raw.note ? String(raw.note) : undefined,
      days: raw.days === null || raw.days === undefined ? undefined : Number(raw.days),
    };
  }
  return {
    id: String(raw.id ?? uid()),
    kind,
    note: raw.note ? String(raw.note) : undefined,
    mode: String(raw.mode ?? "amount") as "amount" | "percent",
    value: Number(raw.value ?? 0),
  };
}

function mergePlan(plan: TreatmentPlan) {
  const next = state.plans.filter((item) => item.id !== plan.id);
  state = { ...state, plans: [plan, ...next] };
  emit();
}

function toPlan(raw: Record<string, unknown>, fallbackPatientId?: string): TreatmentPlan {
  const teeth = defaultTeeth();
  const rawTeeth = Array.isArray(raw.teeth)
    ? raw.teeth
    : Object.values((raw.teeth ?? {}) as Record<string, unknown>);
  rawTeeth.forEach((item) => {
    const tooth = toTooth(item as Record<string, unknown>);
    if (tooth.number) teeth[tooth.number] = tooth;
  });

  const xraysRaw = Array.isArray(raw.xrays) ? raw.xrays : Array.isArray(raw.xray) ? raw.xray : [];
  const generalStatusesRaw = Array.isArray(raw.general_statuses)
    ? raw.general_statuses
    : Array.isArray(raw.general_status)
      ? raw.general_status
      : [];
  const treatmentRowsRaw = Array.isArray(raw.treatment_rows)
    ? raw.treatment_rows
    : Array.isArray(raw.treatments)
      ? raw.treatments
      : Array.isArray(raw.rows)
        ? raw.rows
        : [];

  return {
    id: String(raw.id ?? uid()),
    patientId: String(raw.patient_id ?? fallbackPatientId ?? ""),
    name: String(raw.name ?? "Your suggested treatment"),
    notes: String(raw.notes ?? ""),
    teeth,
    xrays: xraysRaw
      .map((item, index): XrayImage | null => {
        if (typeof item === "string") {
          return item ? { id: item, url: item, sortOrder: index + 1 } : null;
        }
        const rec = item as Record<string, unknown>;
        const url = String(rec.file_url ?? rec.url ?? "");
        if (!url) return null;
        return {
          id: String(rec.id ?? url),
          url,
          sortOrder: Number(rec.sort_order ?? index + 1),
        };
      })
      .filter((item): item is XrayImage => item !== null)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    generalStatuses: generalStatusesRaw
      .map((item) =>
        typeof item === "string" ? item : String((item as Record<string, unknown>).label ?? ""),
      )
      .filter(Boolean),
    treatments: treatmentRowsRaw.map((item) => toTreatmentRow(item as Record<string, unknown>)),
    treatmentNote: raw.treatment_note ? String(raw.treatment_note) : undefined,
    pdfImport: raw.pdf_import as TreatmentPlan["pdfImport"],
    billingMode: raw.billing_mode
      ? (String(raw.billing_mode) as "insurance" | "payment")
      : undefined,
    insurance:
      raw.insurance && typeof raw.insurance === "object"
        ? {
            unusedMax: Number((raw.insurance as Record<string, unknown>).unused_max ?? 0),
            deductible: Number((raw.insurance as Record<string, unknown>).deductible ?? 0),
          }
        : undefined,
    paymentPlan:
      raw.payment_plan && typeof raw.payment_plan === "object"
        ? {
            amount: Number((raw.payment_plan as Record<string, unknown>).amount ?? 0),
            term: Number((raw.payment_plan as Record<string, unknown>).term ?? 0),
            interest: Number((raw.payment_plan as Record<string, unknown>).interest ?? 0),
          }
        : undefined,
    createdAt: new Date(String(raw.created_at ?? new Date().toISOString())).getTime(),
    updatedAt: new Date(
      String(raw.updated_at ?? raw.created_at ?? new Date().toISOString()),
    ).getTime(),
  };
}

function serializePlan(plan: TreatmentPlan) {
  return {
    name: plan.name,
    notes: plan.notes,
    billing_mode: plan.billingMode ?? null,
    insurance: plan.insurance
      ? {
          unused_max: plan.insurance.unusedMax,
          deductible: plan.insurance.deductible,
        }
      : null,
    payment_plan: plan.paymentPlan
      ? {
          amount: plan.paymentPlan.amount,
          term: plan.paymentPlan.term,
          interest: plan.paymentPlan.interest,
        }
      : null,
    treatment_note: plan.treatmentNote ?? null,
  };
}

const treatmentSaves = new Map<string, Promise<unknown>>();
const treatmentSaveAfter = new Map<string, number>();
const treatmentRetryAfter = new Map<string, number>();
const TREATMENT_SAVE_DELAY_MS = 500;
const MAX_TREATMENT_RATE_LIMIT_RETRIES = 2;
const treatmentRevisions = new Map<string, number>();
const unsavedTreatments = new Set<string>();
const planDetailsInflight = new Map<string, Promise<void>>();

async function savePendingTreatments(planId: string): Promise<unknown> {
  let rateLimitRetries = 0;
  while (true) {
    // Edits reset the quiet period. A rate-limit cooldown always takes priority.
    const waitMs = Math.max(
      treatmentSaveAfter.get(planId) ?? 0,
      treatmentRetryAfter.get(planId) ?? 0,
    ) - Date.now();
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    const plan = getPlanById(planId);
    if (!plan) throw new Error("Plan not found");
    const revision = treatmentRevisions.get(planId);
    let response: unknown;
    try {
      response = await clinicApi.plans.setRows(planId, serializeTreatmentRows(plan.treatments ?? []));
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 429) throw error;
      // Cross-origin servers may omit/exclude Retry-After. Allow a full minute
      // in that case, and retain the deadline even if automatic retries stop.
      treatmentRetryAfter.set(planId, Date.now() + Math.max(1000, error.retryAfterMs ?? 60_000));
      if (rateLimitRetries++ >= MAX_TREATMENT_RATE_LIMIT_RETRIES) throw error;
      continue;
    }

    treatmentRetryAfter.delete(planId);
    rateLimitRetries = 0;
    if (treatmentRevisions.get(planId) !== revision) continue;

    unsavedTreatments.delete(planId);
    // An older response must never overwrite edits made while it was in flight.
    const rows = (response as { treatment_rows?: Record<string, unknown>[] } | null)?.treatment_rows;
    if (Array.isArray(rows)) updateLocalPlan(planId, { treatments: rows.map(toTreatmentRow) });
    return response;
  }
}

function serializeTreatmentRows(treatments: TreatmentRow[]) {
  return treatments.map((row, index) => ({
    id: row.id,
    kind: row.kind,
    label: "label" in row ? (row.label ?? null) : null,
    note: row.note ?? null,
    days: row.kind === "healing" ? (row.days ?? null) : null,
    mode: row.kind === "discount" ? row.mode : null,
    value: row.kind === "discount" ? row.value : null,
    sort_order: index + 1,
    items:
      row.kind === "visit"
        ? row.items.map((item, itemIndex) => ({
            id: item.id,
            catalog_section_key: item.catalogSectionKey ?? null,
            catalog_group_key: item.catalogGroupKey ?? null,
            catalog_item_id: item.catalogItemId ?? null,
            catalog_item_key: item.catalogItemKey ?? null,
            bridge_group_id: item.bridgeGroupId ?? null,
            name: item.name,
            tooth_number: item.toothNumber ?? null,
            amount: item.amount,
            unit_price: item.unitPrice,
            price_mode: item.priceMode ?? "unit",
            price_source: item.priceSource ?? (item.catalogItemId ? "catalog" : null),
            manual_price_override: item.manualPriceOverride ?? false,
            sort_order: itemIndex + 1,
          }))
        : [],
  }));
}

function serializeTeeth(teeth: Record<number, ToothState>) {
  return Object.values(teeth).map(toothPayload);
}

async function loadPatients(force = false) {
  if (!force && patientsLoaded) return;
  if (patientsInflight) return patientsInflight;
  patientsInflight = (async () => {
    try {
      const res = await clinicApi.patients.list({ limit: 200 });
      state = { ...state, patients: res.data.map((item) => toPatient(item)) };
      patientsLoaded = true;
      emit();
    } finally {
      patientsInflight = null;
    }
  })();
  return patientsInflight;
}

async function loadPlansFor(patientId: string, force = false) {
  if (!patientId) return;
  if (!force && plansLoadedFor.has(patientId)) return;
  if (plansInflight.has(patientId)) return plansInflight.get(patientId);
  const promise = (async () => {
    try {
      const res = await clinicApi.plans.list(patientId);
      const rows = Array.isArray(res) ? res : (res.data ?? []);
      const plans = rows.map((item) => toPlan(item, patientId));
      const rest = state.plans.filter((plan) => plan.patientId !== patientId);
      // preserve any plans already fetched via the detail endpoint (they have full data)
      const merged = plans.map((p) =>
        planLoaded.has(p.id) || treatmentRevisions.has(p.id)
          ? (state.plans.find((s) => s.id === p.id) ?? p) : p,
      );
      state = { ...state, plans: [...merged, ...rest] };
      plansLoadedFor.add(patientId);
      emit();
    } finally {
      plansInflight.delete(patientId);
    }
  })();
  plansInflight.set(patientId, promise);
  return promise;
}

async function loadPlan(patientId: string, id: string, force = false) {
  if (!patientId || !id) return;
  if (!force && planLoaded.has(id)) return;
  const inflight = planDetailsInflight.get(id);
  if (inflight) {
    await inflight;
    if (!force) return;
  }
  const revision = treatmentRevisions.get(id) ?? 0;
  const wasUnsaved = unsavedTreatments.has(id);
  const fetchPlan = (async () => {
    const raw = await clinicApi.plans.get(patientId, id);
    const plan = toPlan(raw, patientId);
    const current = getPlanById(id);
    // A read started before an edit must not roll back that edit, even if its
    // save has already finished by the time this older response arrives.
    if (current && (wasUnsaved || unsavedTreatments.has(id) || revision !== (treatmentRevisions.get(id) ?? 0))) {
      plan.treatments = current.treatments;
    }
    plansLoadedFor.add(patientId);
    planLoaded.add(id);
    mergePlan(plan);
  })();
  planDetailsInflight.set(id, fetchPlan);
  try {
    await fetchPlan;
  } finally {
    if (planDetailsInflight.get(id) === fetchPlan) planDetailsInflight.delete(id);
  }
}

function updateLocalPatient(id: string, patch: Partial<Patient>) {
  state = {
    ...state,
    patients: state.patients.map((patient) =>
      patient.id === id ? { ...patient, ...patch } : patient,
    ),
  };
  emit();
}

function updateLocalPlan(id: string, patch: Partial<TreatmentPlan>) {
  state = {
    ...state,
    plans: state.plans.map((plan) =>
      plan.id === id ? { ...plan, ...patch, updatedAt: Date.now() } : plan,
    ),
  };
  emit();
}

function getPlanById(id: string | undefined) {
  return state.plans.find((plan) => plan.id === id);
}

function getPlansForPatientId(patientId: string | undefined) {
  if (!patientId) return EMPTY_PLANS;

  const cached = plansSnapshotCache.get(patientId);
  if (cached && cached.plansRef === state.plans) {
    return cached.result;
  }

  const result = state.plans.filter((plan) => plan.patientId === patientId);
  plansSnapshotCache.set(patientId, { plansRef: state.plans, result });
  return result;
}

export function usePatients() {
  useEffect(() => {
    void loadPatients();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state.patients,
    () => state.patients,
  );
}

export function usePatient(id: string | undefined) {
  useEffect(() => {
    void loadPatients();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => state.patients.find((patient) => patient.id === id),
    () => state.patients.find((patient) => patient.id === id),
  );
}

export function usePlansFor(patientId: string | undefined) {
  useEffect(() => {
    if (patientId) void loadPlansFor(patientId);
  }, [patientId]);
  return useSyncExternalStore(
    subscribe,
    () => getPlansForPatientId(patientId),
    () => getPlansForPatientId(patientId),
  );
}

export function usePlan(id: string | undefined, patientId?: string) {
  const plan = getPlanById(id);
  const resolvedPatientId = patientId ?? plan?.patientId;
  useEffect(() => {
    if (resolvedPatientId && id) void loadPlan(resolvedPatientId, id).catch(() => {
      toast.error("Could not load the saved plan. Please refresh before editing treatments.");
    });
  }, [resolvedPatientId, id]);
  return useSyncExternalStore(
    subscribe,
    // List responses contain summaries only. Do not expose an empty treatment
    // list for editing before the saved visits have loaded from the detail API.
    () => id && planLoaded.has(id) ? getPlanById(id) : undefined,
    () => id && planLoaded.has(id) ? getPlanById(id) : undefined,
  );
}

export const patientsStore = {
  async reload() {
    await loadPatients(true);
  },

  async createPatient(input: PatientInput) {
    const raw = await clinicApi.patients.create({
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      date_of_birth: input.dateOfBirth ?? null,
    });
    const patient = toPatient(raw);
    state = { ...state, patients: [patient, ...state.patients] };
    emit();
    return patient;
  },

  updatePatient(id: string, input: Partial<PatientInput>) {
    updateLocalPatient(id, input as Partial<Patient>);
    void clinicApi.patients.update(id, {
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      date_of_birth: input.dateOfBirth ?? null,
    });
  },

  deletePatient(id: string) {
    state = {
      patients: state.patients.filter((patient) => patient.id !== id),
      plans: state.plans.filter((plan) => plan.patientId !== id),
    };
    emit();
    void clinicApi.patients.delete(id);
  },

  async createPlan(patientId: string, name: string) {
    const raw = await clinicApi.plans.create(patientId, { name, notes: "" });
    const plan = toPlan(raw, patientId);
    mergePlan(plan);
    return plan;
  },

  async importPdf(patientId: string, file: File, name: string) {
    const raw = await clinicApi.plans.importPdf(patientId, file, false, name);
    const plan = toPlan(raw, patientId);
    mergePlan(plan);
    return plan;
  },

  async ensurePlanFor(patientId: string): Promise<TreatmentPlan> {
    await loadPlansFor(patientId);
    const existing = state.plans
      .filter((plan) => plan.patientId === patientId)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (existing) return existing;
    return this.createPlan(patientId, "Your suggested treatment");
  },

  updatePlan(id: string, input: Partial<Omit<TreatmentPlan, "id" | "patientId" | "createdAt">>) {
    const plan = getPlanById(id);
    if (!plan) return;
    const next = { ...plan, ...input, updatedAt: Date.now() };
    mergePlan(next);
    if (input.generalStatuses) {
      void clinicApi.plans.setGeneralStatuses(
        plan.id,
        input.generalStatuses.map((label) => ({ label })),
      );
    }
    if (input.teeth) {
      void clinicApi.plans.saveTeeth(plan.id, serializeTeeth(input.teeth));
    }
    void clinicApi.plans.update(plan.patientId, plan.id, serializePlan(next));
  },

  async savePlan(planId: string) {
    const plan = getPlanById(planId);
    if (!plan) throw new Error("Plan not found");

    await Promise.all([
      clinicApi.plans.update(plan.patientId, plan.id, serializePlan(plan)),
      clinicApi.plans.saveTeeth(plan.id, serializeTeeth(plan.teeth)),
      clinicApi.plans.setGeneralStatuses(
        plan.id,
        (plan.generalStatuses ?? []).map((label) => ({ label })),
      ),
      patientsStore.setTreatments(plan.id, plan.treatments ?? []),
    ]);

    await loadPlan(plan.patientId, plan.id, true);
  },

  setTooth(planId: string, tooth: ToothState) {
    const plan = getPlanById(planId);
    if (!plan) return;
    updateLocalPlan(planId, {
      teeth: { ...plan.teeth, [tooth.number]: tooth },
    });
    void clinicApi.plans.updateTooth(planId, tooth.number, toothPayload(tooth));
  },

  setTreatments(planId: string, treatments: TreatmentRow[]) {
    if (!getPlanById(planId)) return Promise.reject(new Error("Plan not found"));
    const revision = (treatmentRevisions.get(planId) ?? 0) + 1;
    treatmentRevisions.set(planId, revision);
    unsavedTreatments.add(planId);
    updateLocalPlan(planId, { treatments });
    treatmentSaveAfter.set(planId, Date.now() + TREATMENT_SAVE_DELAY_MS);
    // One worker per plan sends only the newest snapshot; every caller waits
    // until all edits made during that worker's lifetime have been saved.
    const pending = treatmentSaves.get(planId);
    if (pending) return pending;
    const save = savePendingTreatments(planId);
    treatmentSaves.set(planId, save);
    const cleanup = () => {
      if (treatmentSaves.get(planId) === save) {
        treatmentSaves.delete(planId);
        treatmentSaveAfter.delete(planId);
      }
    };
    void save.then(cleanup, cleanup);
    return save;
  },

  moveTreatment(planId: string, source: TreatmentPosition, target: TreatmentPosition, placement: Placement) {
    const plan = getPlanById(planId);
    if (!plan) return Promise.resolve();
    const rows = plan.treatments ?? [];
    const next = moveTreatment(rows, source, target, placement);
    if (next === rows) return Promise.resolve();
    return patientsStore.setTreatments(planId, next);
  },

  addTreatmentRow(planId: string, row: TreatmentRow) {
    const plan = getPlanById(planId);
    if (!plan) return;
    const next = [...(plan.treatments ?? []), row];
    void patientsStore.setTreatments(planId, next).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  updateTreatmentRow(planId: string, rowId: string, patch: Partial<TreatmentRow>) {
    const plan = getPlanById(planId);
    if (!plan) return;
    const treatments = (plan.treatments ?? []).map((row) =>
      row.id === rowId ? ({ ...row, ...patch } as TreatmentRow) : row,
    );
    void patientsStore.setTreatments(planId, treatments).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  removeTreatmentRow(planId: string, rowId: string) {
    const plan = getPlanById(planId);
    if (!plan) return;
    void patientsStore.setTreatments(planId, (plan.treatments ?? []).filter((row) => row.id !== rowId)).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  addTreatmentItemToLastVisit(planId: string, item: Omit<TreatmentItem, "id">) {
    const plan = getPlanById(planId);
    if (!plan) return;
    const rows = [...(plan.treatments ?? [])];
    let lastVisitIndex = -1;
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      if (rows[i].kind === "visit" && !isTotalAdjustment(rows[i])) {
        lastVisitIndex = i;
        break;
      }
    }
    const newItem: TreatmentItem = { ...item, id: uid() };
    if (lastVisitIndex === -1) {
      const newRow: Extract<TreatmentRow, { kind: "visit" }> = {
        id: uid(),
        kind: "visit",
        items: [newItem],
      };
      rows.push(newRow);
    } else {
      const row = rows[lastVisitIndex] as Extract<TreatmentRow, { kind: "visit" }>;
      rows[lastVisitIndex] = { ...row, items: [...row.items, newItem] };
    }
    void patientsStore.setTreatments(planId, rows).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  setTreatmentItemTeeth(planId: string, rowId: string, itemIds: string[], teeth: number[]) {
    const plan = getPlanById(planId);
    if (!plan) return Promise.reject(new Error("Plan not found."));
    const validTeeth = [...new Set(teeth)].filter(number => [...UPPER_TEETH, ...LOWER_TEETH].includes(number)).sort((a, b) => a - b);
    const rows = (plan.treatments ?? []).map(row => {
      if (row.kind !== "visit" || row.id !== rowId) return row;
      const existing = row.items.filter(item => itemIds.includes(item.id));
      if (!existing.length) return row;
      const targets = validTeeth.length ? validTeeth : [undefined];
      const oldAmount = existing.reduce((sum, item) => sum + item.amount, 0);
      const oldTeeth = new Set(existing.flatMap(item => item.toothNumber == null ? [] : [item.toothNumber]));
      const amount = oldAmount === (oldTeeth.size || 1) ? targets.length : oldAmount;
      const usedIds = new Set<string>();
      const replacements = targets.map((toothNumber, index) => {
        const match = existing.find(item => item.toothNumber === toothNumber && !usedIds.has(item.id));
        const id = match?.id ?? uid();
        usedIds.add(id);
        return { ...existing[0], id, toothNumber, amount: Math.floor(amount / targets.length) + (index < amount % targets.length ? 1 : 0) };
      });
      const first = row.items.findIndex(item => itemIds.includes(item.id));
      return { ...row, items: row.items.flatMap((item, index) => index === first ? replacements : itemIds.includes(item.id) ? [] : [item]) };
    });
    return patientsStore.setTreatments(planId, rows);
  },

  removeTreatmentItem(planId: string, rowId: string, itemId: string) {
    patientsStore.removeTreatmentItems(planId, rowId, [itemId]);
  },

  removeTreatmentItems(planId: string, rowId: string, itemIds: string[]) {
    const plan = getPlanById(planId);
    if (!plan) return;
    void patientsStore.setTreatments(planId, (plan.treatments ?? []).map((row) =>
      row.kind === "visit" && row.id === rowId
        ? { ...row, items: row.items.filter((item) => !itemIds.includes(item.id)) }
        : row,
    )).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  updateTreatmentItem(
    planId: string,
    rowId: string,
    itemId: string,
    patch: Partial<TreatmentItem>,
  ) {
    patientsStore.updateTreatmentItems(planId, rowId, { [itemId]: patch });
  },

  updateTreatmentItems(planId: string, rowId: string, patches: Record<string, Partial<TreatmentItem>>) {
    const plan = getPlanById(planId);
    if (!plan) return;
    const treatments = (plan.treatments ?? []).map((row) =>
      row.kind === "visit" && row.id === rowId
        ? {
            ...row,
            items: row.items.map((item) => {
              const patch = patches[item.id];
              if (!patch) return item;
              return { ...item, ...patch, ...(patch.unitPrice !== undefined ? { manualPriceOverride: true } : {}) };
            }),
          }
        : row,
    );
    void patientsStore.setTreatments(planId, treatments).catch(() => {
      toast.error("Could not save treatments. Please save the plan again.");
    });
  },

  deletePlan(id: string) {
    const plan = getPlanById(id);
    if (!plan) return;
    state = { ...state, plans: state.plans.filter((item) => item.id !== id) };
    emit();
    void clinicApi.plans.delete(plan.patientId, id);
  },

  async loadXrays(planId: string) {
    if (!getPlanById(planId)) return;
    try {
      const records = await clinicApi.plans.listXrays(planId);
      const xrays: XrayImage[] = (records ?? [])
        .map((record) => ({
          id: String(record.id),
          url: String(record.file_url ?? ""),
          sortOrder: Number(record.sort_order ?? 0),
        }))
        .filter((item) => item.url)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      if (getPlanById(planId)) updateLocalPlan(planId, { xrays });
    } catch {
      // keep whatever was embedded in the plan response on failure
    }
  },

  async addXrays(planId: string, files: File[]) {
    const plan = getPlanById(planId);
    if (!plan) return;
    const startOrder = plan.xrays?.length ?? 0;
    for (let index = 0; index < files.length; index += 1) {
      const record = await clinicApi.plans.addXray(planId, files[index], startOrder + index + 1);
      const current = getPlanById(planId);
      if (!current) continue;
      updateLocalPlan(planId, {
        xrays: [
          ...(current.xrays ?? []),
          {
            id: String(record.id),
            url: String(record.file_url ?? ""),
            sortOrder: Number(record.sort_order ?? startOrder + index + 1),
          },
        ],
      });
    }
  },

  async replaceXray(planId: string, xrayId: string, file: File) {
    const record = await clinicApi.plans.replaceXray(planId, xrayId, file);
    const plan = getPlanById(planId);
    if (!plan) return;
    updateLocalPlan(planId, {
      xrays: (plan.xrays ?? []).map((xray) => xray.id === xrayId ? {
        id: String(record.id),
        url: String(record.file_url),
        sortOrder: Number(record.sort_order ?? xray.sortOrder),
      } : xray),
    });
  },

  async removeXray(planId: string, xrayId: string) {
    const plan = getPlanById(planId);
    if (!plan) return;
    await clinicApi.plans.deleteXray(planId, xrayId);
    const current = getPlanById(planId);
    if (current) updateLocalPlan(planId, { xrays: (current.xrays ?? []).filter(item => item.id !== xrayId) });
  },
};

export const STATUS_META: Record<
  ToothStatus,
  { label: string; color: string; ring: string; bg: string }
> = {
  intact: { label: "Intact", color: "#C8B89A", ring: "#A09070", bg: "#F8F4ED" },
  missing: { label: "Missing", color: "#B0776A", ring: "#8A4A40", bg: "#F5E8E5" },
  caries: { label: "Caries", color: "#D4700C", ring: "#9A4408", bg: "#FEF0E4" },
  filled: { label: "Filled", color: "#4A78B8", ring: "#1E4890", bg: "#EBF1FB" },
  crown: { label: "Crown", color: "#C89020", ring: "#8A5E00", bg: "#FDF6DC" },
  "root-treated": { label: "Root treated", color: "#CC4A38", ring: "#942A1C", bg: "#FDECEA" },
  implant: { label: "Implant", color: "#4A6A98", ring: "#243A62", bg: "#EBF0F8" },
  bridge: { label: "Bridge", color: "#8040C8", ring: "#501888", bg: "#F2EAFA" },
};

export function getStatusMeta(status: unknown) {
  return STATUS_META[normalizeToothStatus(status)];
}
