import { NextResponse } from "next/server";
import { requireClinicalStaff } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const staff = await requireClinicalStaff();
  if (staff?.role !== "admin" || !staff.serviceUnitId) {
    return NextResponse.json({ error: "ต้องใช้บัญชีแอดมินของหน่วยบริการ" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const time = typeof body?.appointmentAt === "string" ? Date.parse(body.appointmentAt) : NaN;
  if (!Number.isFinite(time) || time <= Date.now()) {
    return NextResponse.json({ error: "กรุณาระบุวันและเวลาในอนาคต" }, { status: 422 });
  }
  const { error } = await createAdminClient().from("reschedule_slots").upsert({
    service_unit_id: staff.serviceUnitId,
    appointment_at: new Date(time).toISOString()
  }, { onConflict: "service_unit_id,appointment_at", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "เปิดวันนัดไม่สำเร็จ" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
