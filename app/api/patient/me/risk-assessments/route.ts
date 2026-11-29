import { NextResponse } from "next/server";
import { requirePatient, patientAuthStatus } from "@/lib/line/patient-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateThaiCVRisk, ramathibodiRiskMultiple, RISK_MODEL_STATUS, THAI_CV_MODEL, validateRiskAssessment } from "@/lib/risk-assessment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const patient = await requirePatient();
  if (!patient.ok) return NextResponse.json({ ok: false, error: patient.reason }, { status: patientAuthStatus(patient.reason) });
  const parsed = validateRiskAssessment(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: 422 });

  const input = parsed.data;
  const score = process.env.THAI_CV_RISK_APPROVED === "true" ? calculateThaiCVRisk(input) : null;
  const modelStatus = score === null ? RISK_MODEL_STATUS : "calculated";
  const supabase = createAdminClient();
  const assessment = {
    age: input.age,
    sex: input.sex,
    smoker: input.smoker,
    diabetes: input.diabetes,
    sbp: input.sbp,
    assessment_mode: input.mode,
    waist_cm: input.mode === "nonlab" ? input.waist : null,
    height_cm: input.mode === "nonlab" ? input.height : null,
    total_cholesterol_mg_dl: input.mode === "lab" ? input.totalCholesterol : null,
    score,
    model_version: score === null ? null : THAI_CV_MODEL[input.mode],
    model_status: modelStatus,
    consent: true
  };
  const { data: id, error } = await supabase.rpc("replace_risk_assessment", {
    p_patient_id: patient.identity.patientId,
    p_assessment: assessment,
    p_baseline_perception: input.baselinePerception
  });
  if (error || typeof id !== "string") return NextResponse.json({ ok: false, error: "insert_failed" }, { status: 500 });

  await supabase.from("audit_logs").insert({
    actor_role: null,
    action: "risk_assessment_inputs_recorded",
    entity_type: "risk_assessment",
    entity_id: id,
    after_data: { model_status: modelStatus, assessment_mode: input.mode }
  });
  const riskMultiple = score === null ? null : ramathibodiRiskMultiple(input, score);
  return NextResponse.json({ ok: true, id, modelStatus, score, riskMultiple }, { status: score === null ? 202 : 201 });
}
