import { NextResponse } from "next/server";
import { requirePatient, patientAuthStatus } from "@/lib/line/patient-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { RISK_MODEL_STATUS, validateRiskAssessment } from "@/lib/risk-assessment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const patient = await requirePatient();
  if (!patient.ok) return NextResponse.json({ ok: false, error: patient.reason }, { status: patientAuthStatus(patient.reason) });
  const parsed = validateRiskAssessment(await request.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: 422 });

  const input = parsed.data;
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("risk_assessments").insert({
    patient_id: patient.identity.patientId,
    age: input.age,
    sex: input.sex,
    smoker: input.smoker,
    diabetes: input.diabetes,
    sbp: input.sbp,
    assessment_mode: input.mode,
    waist_cm: input.mode === "nonlab" ? input.waist : null,
    height_cm: input.mode === "nonlab" ? input.height : null,
    total_cholesterol_mg_dl: input.mode === "lab" ? input.totalCholesterol : null,
    model_status: RISK_MODEL_STATUS,
    consent: true
  }).select("id").single();
  if (error || !data) return NextResponse.json({ ok: false, error: "insert_failed" }, { status: 500 });

  await supabase.from("risk_perceptions").insert({ assessment_id: data.id, baseline_perception: input.baselinePerception });
  await supabase.from("audit_logs").insert({
    actor_role: null,
    action: "risk_assessment_inputs_recorded",
    entity_type: "risk_assessment",
    entity_id: data.id,
    after_data: { model_status: RISK_MODEL_STATUS, assessment_mode: input.mode }
  });
  return NextResponse.json({ ok: true, id: data.id, modelStatus: RISK_MODEL_STATUS, score: null }, { status: 202 });
}
