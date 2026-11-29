export const RISK_MODEL_STATUS = "awaiting_verified_model" as const;

export type RiskAssessmentInput = {
  age: number;
  cvd: "no";
  rhythm: "no";
  sex: "female" | "male";
  smoker: boolean;
  diabetes: boolean;
  sbp: number;
  mode: "lab" | "nonlab";
  totalCholesterol?: number;
  waist?: number;
  height?: number;
  baselinePerception: "low" | "medium" | "high" | "unsure";
  consent: boolean;
};

export function validateRiskAssessment(value: unknown):
  | { ok: true; data: RiskAssessmentInput }
  | { ok: false; error: string } {
  if (!value || typeof value !== "object") return { ok: false, error: "invalid_body" };
  const body = value as Record<string, unknown>;
  if (!Number.isInteger(body.age) || Number(body.age) < 35 || Number(body.age) > 70) return { ok: false, error: "ineligible_age" };
  if (body.cvd !== "no" || body.rhythm !== "no") return { ok: false, error: "ineligible_history" };
  if (body.sex !== "female" && body.sex !== "male") return { ok: false, error: "invalid_sex" };
  if (typeof body.smoker !== "boolean" || typeof body.diabetes !== "boolean") return { ok: false, error: "invalid_risk_factors" };
  if (!Number.isInteger(body.sbp) || Number(body.sbp) < 70 || Number(body.sbp) > 250) return { ok: false, error: "invalid_sbp" };
  if (body.mode !== "lab" && body.mode !== "nonlab") return { ok: false, error: "invalid_mode" };
  if (body.mode === "lab" && (typeof body.totalCholesterol !== "number" || body.totalCholesterol < 80 || body.totalCholesterol > 500)) return { ok: false, error: "invalid_total_cholesterol" };
  if (body.mode === "nonlab" && (typeof body.waist !== "number" || body.waist < 40 || body.waist > 200 || typeof body.height !== "number" || body.height < 100 || body.height > 220)) return { ok: false, error: "invalid_body_measurements" };
  if (!["low", "medium", "high", "unsure"].includes(String(body.baselinePerception))) return { ok: false, error: "invalid_perception" };
  if (body.consent !== true) return { ok: false, error: "consent_required" };
  return { ok: true, data: body as RiskAssessmentInput };
}
