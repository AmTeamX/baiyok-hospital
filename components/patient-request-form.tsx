"use client";

import { useEffect, useState } from "react";
import {
  PATIENT_REQUEST_REASONS,
  PATIENT_REQUEST_REASON_LABELS,
  PATIENT_REQUEST_TYPE_LABELS,
  type PatientRequestType
} from "@/lib/patient";

export function PatientRequestForm({ type, requestTypeLabel }: { type: PatientRequestType; requestTypeLabel?: string }) {
  const [reason, setReason] = useState(requestTypeLabel === "ขอเลื่อนนัด" ? "reschedule_appointment" : "");
  const [latestAppointment, setLatestAppointment] = useState<{ id: string; appointmentAt: string; clinic: string } | null>(null);
  const selectedAppointmentId = latestAppointment?.id;
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<"ready" | "busy" | "done" | "error">("ready");
  const [message, setMessage] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotError, setSlotError] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [requestedAppointmentAt, setRequestedAppointmentAt] = useState("");
  const rescheduling = reason === "reschedule_appointment";

  useEffect(() => {
    if (!rescheduling) return;
    setSlotsLoading(true);
    setSlotError("");
    void fetch("/api/patient/me/reschedule-slots").then(async (response) => {
      if (response.status === 401 || response.status === 403) {
        const params = new URLSearchParams(window.location.search);
        params.set("destination", "problem");
        window.location.replace(`/liff/link?${params}`);
        return;
      }
      if (!response.ok) throw new Error();
      setSlots((await response.json()).slots);
    }).catch(() => setSlotError("โหลดวันนัดไม่สำเร็จ กรุณาเปิดหน้าใหม่")).finally(() => setSlotsLoading(false));
  }, [rescheduling]);

  useEffect(() => {
    if (type !== "problem") return;
    void (async () => {
      try {
        const response = await fetch("/api/patient/me/appointments");
        const body = await response.json();
        if (response.ok) setLatestAppointment(body.appointments?.[0] ?? null);
      } catch {
        setLatestAppointment(null);
      }
    })();
  }, [type]);

  useEffect(() => {
    if (requestTypeLabel === "ขอเลื่อนนัด") setReason("reschedule_appointment");
  }, [requestTypeLabel]);

  async function submit() {
    if (!reason || (rescheduling && !requestedAppointmentAt)) return;
    if (type === "problem" && !selectedAppointmentId) return;
    setPhase("busy");
    try {
      const response = await fetch("/api/patient/me/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestType: type, reasonCode: reason, note, appointmentId: selectedAppointmentId || undefined, requestedAppointmentAt: rescheduling ? requestedAppointmentAt : undefined })
      });
      const body = await response.json();
      if (response.status === 401 || response.status === 403) {
        const params = new URLSearchParams(window.location.search);
        params.set("destination", type === "consult" ? "consult" : "problem");
        window.location.replace(`/liff/link?${params}`);
        return;
      }
      if (!response.ok) throw new Error(body.error ?? "ส่งคำขอไม่สำเร็จ");
      setPhase("done");
    } catch (error) {
      setPhase("error");
      setMessage(error instanceof Error ? error.message : "ส่งคำขอไม่สำเร็จ");
    }
  }

  return (
    <main className="patient-content volunteer-detail">
      {phase === "done" && (
        <section className="appointment-hero">
          <h2>รับเรื่องแล้ว</h2>
          <p>เจ้าหน้าที่จะติดต่อกลับ ระบบจะไม่เปลี่ยนวันนัดให้อัตโนมัติ</p>
          <a className="button patient-primary" href="/liff/appointments">กลับไปวันนัดของฉัน</a>
        </section>
      )}

      {phase === "error" && (
        <section className="appointment-hero">
          <h2>ส่งคำขอไม่สำเร็จ</h2>
          <p>{message}</p>
          <button className="button patient-primary" onClick={() => setPhase("ready")}>ลองใหม่</button>
        </section>
      )}

      {phase !== "done" && phase !== "error" && (
        <>
          <section className="appointment-hero">
            <h2>{requestTypeLabel ?? PATIENT_REQUEST_TYPE_LABELS[type]}</h2>
            <p>{selectedAppointmentId ? "คำขอนี้จะผูกกับนัดที่คุณเลือกไว้ เจ้าหน้าที่จะประสานหรือแก้ไขนัดให้หลังจากตรวจสอบแล้ว" : "เลือกนัดและเหตุผลที่ตรงกับคุณที่สุด ระบบจะส่งเรื่องให้เจ้าหน้าที่ติดต่อกลับ"}</p>
          </section>

          {type === "problem" && (
            <p>{latestAppointment
              ? <><strong>นัดปัจจุบัน</strong> {latestAppointment.clinic} · {new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date(latestAppointment.appointmentAt))}</>
              : "ยังไม่พบข้อมูลนัดถัดไป"}</p>
          )}

          <fieldset className="volunteer-result-grid">
            <legend>เหตุผล</legend>
            {PATIENT_REQUEST_REASONS[type].map((code) => (
              <label key={code}>
                <input type="radio" name="reason" value={code} checked={reason === code} onChange={() => setReason(code)} />
                <span>{PATIENT_REQUEST_REASON_LABELS[code]}</span>
              </label>
            ))}
          </fieldset>

          {rescheduling && (
            <label className="field">
              <span>วันและเวลานัดใหม่ *</span>
              <select value={requestedAppointmentAt} onChange={(event) => setRequestedAppointmentAt(event.target.value)} disabled={slotsLoading || !slots.length}>
                <option value="">{slotsLoading ? "กำลังโหลดวันนัด…" : slots.length ? "เลือกวันและเวลา" : "ยังไม่มีวันที่เปิดให้เลือก"}</option>
                {slots.filter((slot) => Date.parse(slot) !== Date.parse(latestAppointment?.appointmentAt ?? "")).map((slot) => (
                  <option value={slot} key={slot}>{new Intl.DateTimeFormat("th-TH", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date(slot))}</option>
                ))}
              </select>
              {slotError && <span role="alert">{slotError}</span>}
            </label>
          )}
          <div className="volunteer-form">
            <label className="field">
              รายละเอียดเพิ่มเติม
              <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="บอกช่วงเวลาที่สะดวกให้ติดต่อกลับ หรือรายละเอียดเพิ่มเติม (ถ้ามี)" />
            </label>
          </div>

          <div className="volunteer-save-bar">
            <p>ข้อมูลนี้จะไม่ถูกนำไปเปลี่ยนวันนัดโดยอัตโนมัติ</p>
            <button className="button primary" disabled={!reason || (rescheduling && !requestedAppointmentAt) || (type === "problem" && !selectedAppointmentId) || phase === "busy"} onClick={() => void submit()}>
              {phase === "busy" ? "กำลังส่ง…" : "ส่งเรื่องให้เจ้าหน้าที่"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
