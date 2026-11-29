"use client";

import { CalendarDays, Check, Clock3, HeartPulse, Hospital } from "lucide-react";
import { useEffect, useState } from "react";

type Appointment = { id: string; appointmentAt: string; clinic: string; location?: string | null; status: string; updatedAt?: string; acknowledged?: boolean };


function parts(iso: string) {
  const date = new Date(iso);
  return {
    weekday: new Intl.DateTimeFormat("th-TH", { weekday: "long", timeZone: "Asia/Bangkok" }).format(date),
    day: new Intl.DateTimeFormat("th-TH", { day: "numeric", timeZone: "Asia/Bangkok" }).format(date),
    monthYear: new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric", timeZone: "Asia/Bangkok" }).format(date),
    time: new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(date)
  };
}

export default function LiffAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [acknowledging, setAcknowledging] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/patient/me/appointments");
        const body = await response.json();
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/liff/link?destination=appointments");
          return;
        }
        if (!response.ok) throw new Error(body.error ?? "unauthorized");
        setAppointments(body.appointments ?? []);
        setPhase("ready");
      } catch (error) {
        setPhase("error");
        setMessage(error instanceof Error ? error.message : "โหลดวันนัดไม่สำเร็จ");
      }
    })();
  }, []);

  const next = appointments[0];

  async function acknowledge(id: string) {
    setAcknowledging(true);
    try {
      const response = await fetch(`/api/patient/me/appointments/${encodeURIComponent(id)}/acknowledge`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "acknowledge_failed");
      setAppointments((current) => current.map((item) => item.id === id ? { ...item, acknowledged: true } : item));
    } catch {
      setMessage("บันทึกรับทราบนัดไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setAcknowledging(false);
    }
  }

  return (
    <div className="patient-page appointment-page">
      <header className="patient-brand"><span><HeartPulse /> รพ.สต. สระโคล่</span><small>วันนัดของฉัน</small></header>
      <main className="patient-content">
        {phase === "loading" && <p className="volunteer-hint">กำลังโหลด…</p>}

        {phase === "error" && (
          <section className="appointment-hero">
            <h2>โหลดวันนัดไม่สำเร็จ</h2>
            <p>{message}</p>
            <a className="button patient-primary" href="/liff/appointments">ลองใหม่</a>
          </section>
        )}

        {phase === "ready" && (
          <>
            {next ? (
              <>
                <section className="appointment-hero">
                  <h1>วันนัดของฉัน</h1>
                  <div className="date-block"><span>วัน{parts(next.appointmentAt).weekday.replace(/^วัน/, "")}</span><strong>{parts(next.appointmentAt).day}</strong><span>{parts(next.appointmentAt).monthYear}</span></div>
                  <div className="appointment-meta">
                    <span><Clock3 /> {parts(next.appointmentAt).time} น.</span>
                    <span><Hospital /> {next.clinic} · {next.location || "รพ.สต. สระโคล่"}</span>
                  </div>
                  <p className="appointment-status">สถานะ: นัดหมายแล้ว{next.updatedAt ? ` · อัปเดต ${new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" }).format(new Date(next.updatedAt))}` : ""}</p>
                  <button className="button patient-primary" disabled={acknowledging || next.acknowledged} onClick={() => void acknowledge(next.id)}>{next.acknowledged ? <><Check /> รับทราบวันนัดแล้ว</> : acknowledging ? "กำลังบันทึก…" : "รับทราบวันนัด"}</button>
                  {next.acknowledged && <p className="appointment-ack-note">การรับทราบนัดยังไม่ถือว่ามารับบริการแล้ว เจ้าหน้าที่จะยืนยันการมารับบริการภายหลัง</p>}
                  {message && <p className="form-error" role="alert">{message}</p>}
                  <a className="button patient-primary" href={`/api/calendar?date=${encodeURIComponent(next.appointmentAt)}`}><CalendarDays /> เพิ่มเตือนในปฏิทิน</a>
                </section>
                <div className="patient-actions"><a href={`/liff/problem?appointmentId=${encodeURIComponent(next.id)}&type=reschedule`}><span><CalendarDays /></span><div><strong>ขอเลื่อนนัด</strong><small>ส่งคำขอพร้อมนัดนี้ให้เจ้าหน้าที่</small></div><span>›</span></a><a href={`/liff/problem?appointmentId=${encodeURIComponent(next.id)}`}><span><CalendarDays /></span><div><strong>มีปัญหาเรื่องนัดนี้</strong><small>แจ้งเจ้าหน้าที่ให้ติดต่อกลับ</small></div><span>›</span></a><a href="/liff/consult"><span><HeartPulse /></span><div><strong>ปรึกษาพยาบาล</strong><small>เรื่องยาและการดูแลตัวเอง</small></div><span>›</span></a></div>
              </>
            ) : (
              <section className="appointment-hero">
                <h2>ยังไม่พบข้อมูลนัดที่ยืนยันแล้ว</h2>
                <p>ข้อความนี้ไม่ได้หมายความว่าท่านไม่จำเป็นต้องมาตรวจ หากมีข้อสงสัยกรุณาติดต่อหน่วยบริการ</p>
                <a className="button patient-primary" href="/liff/consult">ติดต่อเจ้าหน้าที่</a>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
