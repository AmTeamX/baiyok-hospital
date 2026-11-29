import { NextResponse } from "next/server";
import { patientAuthStatus, requirePatient } from "@/lib/line/patient-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requirePatient();
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: patientAuthStatus(auth.reason) });
  const db = createAdminClient();
  const { data: patient, error: patientError } = await db.from("patients")
    .select("service_unit_id").eq("id", auth.identity.patientId).single();
  if (patientError) return NextResponse.json({ error: "โหลดหน่วยบริการไม่สำเร็จ" }, { status: 500 });
  if (!patient?.service_unit_id) return NextResponse.json({ slots: [] });
  const { data, error } = await db.from("reschedule_slots").select("appointment_at")
    .eq("service_unit_id", patient.service_unit_id).gt("appointment_at", new Date().toISOString())
    .order("appointment_at");
  if (error) return NextResponse.json({ error: "โหลดวันนัดไม่สำเร็จ" }, { status: 500 });
  return NextResponse.json({ slots: data.map((slot) => slot.appointment_at) });
}
