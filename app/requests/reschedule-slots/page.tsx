import Link from "next/link";
import { redirect } from "next/navigation";
import { RescheduleSlotForm } from "@/components/reschedule-slot-form";
import { createAdminClient, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { requireClinicalStaff } from "@/lib/supabase/server";

export default async function RescheduleSlotsPage() {
  const staff = await requireClinicalStaff();
  if (staff?.role !== "admin" || !staff.serviceUnitId || !hasSupabaseAdmin()) redirect("/requests");

  const { data: slots, error } = await createAdminClient().from("reschedule_slots")
    .select("appointment_at").eq("service_unit_id", staff.serviceUnitId)
    .gt("appointment_at", new Date().toISOString()).order("appointment_at");
  const formatter = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "full", timeStyle: "short", timeZone: "Asia/Bangkok"
  });

  return (
    <div className="page-shell">
      <div className="page-heading">
        <div><h1>ช่วงเวลาเลื่อนนัด</h1><p>เพิ่มวันและเวลาที่ผู้ป่วยของหน่วยบริการเลือกได้</p></div>
        <Link className="button secondary" href="/requests">กลับไปหน้าคำขอ</Link>
      </div>
      <section className="panel table-panel">
        <h2>เพิ่มช่วงเวลา</h2>
        <RescheduleSlotForm />
      </section>
      <section className="panel table-panel">
        <h2>ช่วงเวลาที่เปิดให้เลือก</h2>
        {error ? <p role="alert">โหลดช่วงเวลาไม่สำเร็จ</p> : slots.length ? (
          <ul>{slots.map(({ appointment_at }) => (
            <li key={appointment_at}><time dateTime={appointment_at}>{formatter.format(new Date(appointment_at))} น.</time></li>
          ))}</ul>
        ) : <p>ยังไม่มีช่วงเวลาที่เปิดให้เลือก</p>}
      </section>
    </div>
  );
}
