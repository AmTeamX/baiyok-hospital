import { revalidatePath } from "next/cache";
import { ArrivalButton } from "@/components/arrival-button";
import { createAdminClient, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { requireClinicalStaff } from "@/lib/supabase/server";

function todayBounds() {
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok", dateStyle: "short" }).format(new Date());
  const midnight = new Date(`${date}T00:00:00+07:00`);
  return [midnight.toISOString(), new Date(midnight.getTime() + 86_400_000).toISOString()];
}

async function markArrived(id: string): Promise<string> {
  "use server";
  const staff = await requireClinicalStaff();
  if (staff?.role !== "admin" || !staff.serviceUnitId || !hasSupabaseAdmin()) return "บัญชีนี้ไม่มีสิทธิ์บันทึกการมารับบริการ";

  const db = createAdminClient();
  const [start, end] = todayBounds();
  const { data: appointment, error: readError } = await db.from("appointments")
    .select("patient_id, patients!inner(service_unit_id)").eq("id", id)
    .eq("patients.service_unit_id", staff.serviceUnitId).maybeSingle();
  if (readError || !appointment) return "ไม่สามารถตรวจสอบนัดนี้ได้";

  const { data, error } = await db.from("appointments")
    .update({ status: "attended", attended_at: new Date().toISOString(), attendance_source: "manual", missed_marked_at: null })
    .eq("id", id).eq("patient_id", appointment.patient_id)
    .gte("appointment_at", start).lt("appointment_at", end)
    .is("superseded_by_appointment_id", null).in("status", ["scheduled", "rescheduled", "missed"])
    .select("id").maybeSingle();
  if (error) return "บันทึกการมารับบริการไม่สำเร็จ กรุณาลองใหม่";
  revalidatePath("/queue");
  return data ? "" : "สถานะนัดเปลี่ยนแล้ว กรุณาตรวจสอบรายการอีกครั้ง";
}

export default async function QueuePage() {
  const staff = await requireClinicalStaff();
  const [start, end] = todayBounds();
  const result = staff?.serviceUnitId && hasSupabaseAdmin()
    ? await createAdminClient().from("appointments")
      .select("id, appointment_at, clinic, status, patients!inner(full_name, hn, service_unit_id)")
      .eq("patients.service_unit_id", staff.serviceUnitId)
      .gte("appointment_at", start).lt("appointment_at", end)
      .is("superseded_by_appointment_id", null)
      .in("status", ["scheduled", "rescheduled", "missed", "attended"]).order("appointment_at")
    : null;
  const date = new Intl.DateTimeFormat("th-TH", { dateStyle: "full", timeZone: "Asia/Bangkok" }).format(new Date(start));
  const time = new Intl.DateTimeFormat("th-TH", { timeStyle: "short", timeZone: "Asia/Bangkok" });

  return (
    <div className="page-shell">
      <div className="page-heading">
        <div>
          <h1>เช็กอินนัดวันนี้</h1>
          <p>{date}</p>
        </div>
      </div>
      <section className="panel table-panel">
        {(!result || result.error) ? <p role="alert">โหลดรายชื่อนัดของหน่วยบริการไม่สำเร็จ</p> : result.data.length === 0 ? (
          <p>วันนี้ไม่มีรายการนัด</p>
        ) : (
          <ul className="volunteer-task-list">
            {result.data.map((item) => {
              const patient = Array.isArray(item.patients) ? item.patients[0] : item.patients;
              return <li key={item.id} className="volunteer-task">
                <div className="volunteer-task-main">
                  <strong>{patient?.full_name}</strong>
                  <small>HN {patient?.hn} · {time.format(new Date(item.appointment_at))} น. · {item.clinic}</small>
                </div>
                {item.status === "attended" ? <strong className="badge status-volunteer">มาแล้ว</strong> : staff?.role === "admin" ? (
                  <ArrivalButton patientName={patient?.full_name ?? "ผู้ป่วย"} markArrived={markArrived.bind(null, item.id)} />
                ) : <span>ยังไม่เช็กอิน</span>}
              </li>;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
