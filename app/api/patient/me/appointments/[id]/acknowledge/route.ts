import { NextResponse } from "next/server";
import { requirePatient, patientAuthStatus } from "@/lib/line/patient-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const patient = await requirePatient();
  if (!patient.ok) return NextResponse.json({ ok: false, error: patient.reason }, { status: patientAuthStatus(patient.reason) });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ ok: false, error: "invalid_appointment" }, { status: 422 });

  const supabase = createAdminClient();
  const { data: appointment, error } = await supabase.from("appointments").select("id").eq("id", id).eq("patient_id", patient.identity.patientId).maybeSingle();
  if (error) return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500 });
  if (!appointment) return NextResponse.json({ ok: false, error: "appointment_not_found" }, { status: 404 });

  const { error: eventError } = await supabase.from("appointment_events").upsert({
    appointment_id: id,
    patient_id: patient.identity.patientId,
    event_type: "acknowledged",
    actor: "patient"
  }, { onConflict: "appointment_id,event_type,actor" });
  if (eventError) return NextResponse.json({ ok: false, error: "acknowledge_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, appointmentId: id, acknowledged: true, attendanceVerified: false });
}
