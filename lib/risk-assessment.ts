export const RISK_MODEL_STATUS = "awaiting_verified_model" as const;
// Match the input conversion in the Ramathibodi v2.5 calculator.
export function ramathibodiMeasurements(waistInches: number, heightCm: number) {
  return { waist: Math.trunc(waistInches * 2.5), height: Math.trunc(heightCm) };
}
export const THAI_CV_MODEL = {
  lab: "Thai CV Risk Score v2.5 (Ramathibodi, total cholesterol)",
  nonlab: "Thai CV Risk Score v2.5 (Ramathibodi, waist-to-height ratio)"
} as const;

export function calculateThaiCVRisk(input: RiskAssessmentInput) {
  const { age, sbp, sex, diabetes, smoker } = input;
  const male = Number(sex === "male");
  const dm = Number(diabetes);
  const smoking = Number(smoker);
  let fullScore: number;
  let center: number;
  if (input.mode === "lab") {
    if (!input.totalCholesterol) throw new Error("invalid_total_cholesterol");
    fullScore = 0.08183 * age + 0.39499 * male + 0.02084 * sbp + 0.69974 * dm + 0.00212 * input.totalCholesterol + 0.41916 * smoking;
    center = 7.04423;
  } else {
    if (!input.waist || !input.height) throw new Error("invalid_body_measurements");
    fullScore = 0.079 * age + 0.128 * male + 0.019350987 * sbp + 0.58454 * dm + 3.512566 * (input.waist / input.height) + 0.459 * smoking;
    center = 7.712325;
  }
  return (1 - Math.pow(0.964588, Math.exp(fullScore - center))) * 100;
}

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

export function ramathibodiRiskMultiple(input: RiskAssessmentInput, score: number) {
  const male = input.sex === "male";
  const referenceScore = calculateThaiCVRisk({
    ...input,
    smoker: false,
    diabetes: false,
    sbp: male ? (input.age > 60 ? 132 : 120) : (input.age > 60 ? 130 : 115),
    totalCholesterol: 200,
    waist: male ? 0.58125 : 0.52667,
    height: 1
  });
  return score / referenceScore;
}

export function riskLevel(score: number) {
  if (score < 10) return "น้อย";
  if (score < 20) return "ปานกลาง";
  if (score < 30) return "สูง";
  return "สูงมาก";
}

export function validateRiskAssessment(value: unknown):
  | { ok: true; data: RiskAssessmentInput }
  | { ok: false; error: string } {
  if (!value || typeof value !== "object") return { ok: false, error: "invalid_body" };
  const body = value as Record<string, unknown>;
  if (!Number.isInteger(body.age) || Number(body.age) < 35 || Number(body.age) > 70) return { ok: false, error: "ineligible_age" };
  if (body.cvd !== "no" || body.rhythm !== "no") return { ok: false, error: "ineligible_history" };
  if (body.sex !== "female" && body.sex !== "male") return { ok: false, error: "invalid_sex" };
  if (typeof body.smoker !== "boolean" || typeof body.diabetes !== "boolean") return { ok: false, error: "invalid_risk_factors" };
  if (!Number.isInteger(body.sbp) || Number(body.sbp) < 70 || Number(body.sbp) > 220) return { ok: false, error: "invalid_sbp" };
  if (body.mode !== "lab" && body.mode !== "nonlab") return { ok: false, error: "invalid_mode" };
  if (body.mode === "lab" && (typeof body.totalCholesterol !== "number" || body.totalCholesterol < 80 || body.totalCholesterol > 500)) return { ok: false, error: "invalid_total_cholesterol" };
  if (body.mode === "nonlab" && (typeof body.waist !== "number" || body.waist < 40 || body.waist > 200 || typeof body.height !== "number" || body.height < 100 || body.height > 220)) return { ok: false, error: "invalid_body_measurements" };
  if (!["low", "medium", "high", "unsure"].includes(String(body.baselinePerception))) return { ok: false, error: "invalid_perception" };
  if (body.consent !== true) return { ok: false, error: "consent_required" };
  return { ok: true, data: body as RiskAssessmentInput };
}
