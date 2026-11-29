import { NextResponse } from "next/server";
import { patientAuthStatus, requirePatient } from "@/lib/line/patient-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const patient = await requirePatient();
  if (!patient.ok) return NextResponse.json({ ok: false, error: patient.reason }, { status: patientAuthStatus(patient.reason) });

  const body = await request.json().catch(() => null);
  if (typeof body?.assessmentId !== "string" ||
      !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.assessmentId) ||
      !["continue", "stop", "unsure"].includes(body.reflection) ||
      !["attend", "consult", "barrier"].includes(body.intent)) {
    return NextResponse.json({ ok: false, error: "invalid_answers" }, { status: 422 });
  }

  const db = createAdminClient();
  const { data: assessment, error: lookupError } = await db.from("risk_assessments")
    .select("id").eq("id", body.assessmentId).eq("patient_id", patient.identity.patientId).maybeSingle();
  if (lookupError) return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500 });
  if (!assessment) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const { data, error } = await db.from("risk_perceptions").update({
    reflection_answer: body.reflection,
    intent: body.intent,
    answered_at: new Date().toISOString()
  }).eq("assessment_id", assessment.id).select("assessment_id").single();
  if (error || !data) return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
