import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePatient, patientAuthStatus } from "@/lib/line/patient-auth";

export const runtime = "nodejs";

export async function GET() {
  const result = await requirePatient();
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: patientAuthStatus(result.reason) });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("id, appointment_at, clinic, location, status, updated_at, appointment_events(event_type), follow_ups!follow_ups_appointment_id_fkey(status)")
    .eq("patient_id", result.identity.patientId)
    .order("appointment_at", { ascending: true })
    .limit(50);
  if (error) return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500 });

  const now = Date.now();
  const mapped = (data ?? []).map((item) => ({
    id: item.id,
    appointmentAt: item.appointment_at,
    clinic: item.clinic,
    location: item.location,
    status: item.status,
    completedFollowUp: item.follow_ups?.some((followUp) => ["closed", "returned"].includes(followUp.status)) ?? false,
    updatedAt: item.updated_at,
    acknowledged: Array.isArray(item.appointment_events) && item.appointment_events.some((event) => event.event_type === "acknowledged")
  }));
  const appointments = mapped
    .filter((item) => !item.completedFollowUp && ["scheduled", "rescheduled"].includes(item.status) && new Date(item.appointmentAt).getTime() >= now)
    .slice(0, 20);
  const history = mapped
    .filter((item) => new Date(item.appointmentAt).getTime() < now && ["scheduled", "rescheduled", "attended", "missed", "cancelled"].includes(item.status))
    .filter((item) => item.status !== "rescheduled")
    .sort((a, b) => new Date(b.appointmentAt).getTime() - new Date(a.appointmentAt).getTime())
    .slice(0, 10);

  return NextResponse.json({ ok: true, appointments, history });
}
