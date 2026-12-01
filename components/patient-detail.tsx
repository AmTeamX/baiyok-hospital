"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarPlus, CircleAlert, LoaderCircle, Pencil, RotateCcw, Save } from "lucide-react";
import { LineLinkInvite } from "@/components/line-link-invite";
import { Modal } from "@/components/modal";
import { AssigneeControl } from "@/components/assignee-control";

type Appointment = {
  id: string;
  appointmentAt: string;
  clinic: string;
  appointmentReason: string | null;
  instructions: string | null;
  note: string | null;
  status: string;
  attendedAt: string | null;
  missedMarkedAt: string | null;
  followUp: { id: string; status: string; priority: string; missedReason: string | null; assigneeName: string | null } | null;
};

type Detail = {
  patient: { id: string; hn: string; fullName: string; phone: string | null; village: string | null; birthDate: string | null; contactPreference: string; assignedVolunteerId: string | null; assigneeName: string | null };
  line: { linked: boolean; displayName: string | null };
  appointments: Appointment[];
  latestRiskAssessment?: { score: number | null; modelVersion: string | null; assessedAt: string; mode: "lab" | "nonlab" } | null;
};

const STATUS_LABEL: Record<string, string> = {
  scheduled: "นัดปกติ",
  missed: "ขาดนัด",
  attended: "มาแล้ว",
  rescheduled: "นัดใหม่",
  cancelled: "ยกเลิก"
};
const FOLLOWUP_LABEL: Record<string, string> = {
  pending: "รอติดตาม",
  assigned: "กำลังติดตาม",
  contacted: "ติดต่อแล้ว",
  rescheduled: "นัดใหม่แล้ว",
  returned: "กลับมารับบริการ",
  closed: "ปิดเคส"
};

function thaiDateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }).format(date);
}

export function PatientDetail({ id }: { id: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // edit form
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [village, setVillage] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [saving, setSaving] = useState(false);

  // add appointment form
  const [showAdd, setShowAdd] = useState(false);
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("08:00");
  const [apptClinic, setApptClinic] = useState("คลินิกความดัน");
  const [apptReason, setApptReason] = useState("");
  const [apptInstructions, setApptInstructions] = useState("");
  const [apptNote, setApptNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [volunteers, setVolunteers] = useState<Array<{ id: string; full_name: string; active: boolean }>>([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignMessage, setAssignMessage] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/patients/${id}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "ไม่พบผู้ป่วย");
      setDetail(body);
      setFullName(body.patient.fullName ?? "");
      setPhone(body.patient.phone ?? "");
      setVillage(body.patient.village ?? "");
      setBirthDate(body.patient.birthDate ?? "");
      setSelectedVolunteer("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    fetch("/api/volunteers").then((response) => response.json()).then((body) => {
      setVolunteers((body.volunteers ?? []).filter((volunteer: { active: boolean }) => volunteer.active));
    }).catch(() => {});
  }, []);

  async function assign() {
    if (!detail || !selectedVolunteer) return;
    setAssigning(true);
    setAssignMessage(null);
    try {
      const response = await fetch(`/api/patients/${id}/assign`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ volunteerId: selectedVolunteer })
      });
      const body = await response.json();
      if (!response.ok) {
        setAssignMessage(body.error ?? "มอบหมายไม่สำเร็จ");
      } else {
        const assignedCount = Number(body.assigned_follow_ups ?? 0);
        setAssignMessage(assignedCount === 0
          ? "ตั้ง อสม. ผู้รับผิดชอบแล้ว · ยังไม่มีเคสติดตามใหม่ให้มอบหมาย จึงยังไม่มีข้อความแจ้งงาน"
          : `มอบหมาย ${assignedCount} เคสแล้ว · ${body.delivery?.sent ? `ส่ง LINE แล้ว ${body.delivery.sent} ข้อความ` : "ตรวจสถานะข้อความในหน้าการส่งข้อความ"}`);
        await load();
      }
    } catch {
      setAssignMessage("มอบหมายไม่สำเร็จ");
    } finally {
      setAssigning(false);
    }
  }

  async function revoke() {
    if (!detail) return;
    setRevoking(true);
    try {
      const response = await fetch(`/api/patients/${id}/revoke`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "ถอนการผูกไม่สำเร็จ");
      await load();
    } catch (revokeError) {
      setFormError(revokeError instanceof Error ? revokeError.message : "ถอนการผูกไม่สำเร็จ");
    } finally {
      setRevoking(false);
    }
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/patients/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fullName, phone, village, birthDate })
      });
      if (!response.ok) throw new Error("บันทึกไม่สำเร็จ");
      setEditing(false);
      await load();
    } catch {
      setFormError("บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function addAppointment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdding(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/patients/${id}/appointments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentDate: apptDate,
          appointmentTime: apptTime,
          clinic: apptClinic,
          appointmentReason: apptReason,
          instructions: apptInstructions,
          note: apptNote
        })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "เพิ่มนัดไม่สำเร็จ");
      setShowAdd(false);
      setApptReason("");
      setApptInstructions("");
      setApptNote("");
      await load();
    } catch (addError) {
      setFormError(addError instanceof Error ? addError.message : "เพิ่มนัดไม่สำเร็จ");
    } finally {
      setAdding(false);
    }
  }

  if (loading) {
    return <div className="page-shell"><div className="state-banner" role="status"><LoaderCircle className="spin" size={18} /><span>กำลังโหลดผู้ป่วย…</span></div></div>;
  }
  if (error || !detail) {
    return <div className="page-shell"><div className="state-banner error" role="alert"><CircleAlert size={18} /><span>{error ?? "ไม่พบผู้ป่วย"}</span><button className="button secondary" onClick={() => void load()}><RotateCcw size={16} />ลองใหม่</button></div></div>;
  }

  const visibleAppointments = detail.appointments.filter(({ status, followUp }) =>
    status !== "attended" && status !== "cancelled" && followUp?.status !== "closed" && followUp?.status !== "returned"
  );

  return (
    <div className="page-shell">
      <div className="page-heading compact">
        <div className="patient-detail-title">
          <span className="patient-detail-avatar" aria-hidden="true">{detail.patient.fullName.slice(0, 1)}</span>
          <div>
          <p className="eyebrow">ผู้ป่วย</p>
          <h1>{detail.patient.fullName}</h1>
          <p>HN {detail.patient.hn} · {detail.patient.village ?? "ไม่ระบุหมู่บ้าน"}{detail.patient.phone ? ` · ${detail.patient.phone}` : ""}</p>
          </div>
        </div>
        <div className="patient-detail-actions">
          <Link className="button secondary" href="/patients"><ArrowLeft size={16} /> ทะเบียนผู้ป่วย</Link>
          <button className="button secondary" onClick={() => setEditing(true)}><Pencil size={16} /> แก้ไขข้อมูล</button>
        </div>
      </div>

      <Modal open={editing} onClose={() => { if (!saving) setEditing(false); }} title="แก้ไขข้อมูลผู้ป่วย" description={`HN ${detail.patient.hn}`}>
          <form onSubmit={saveEdit} className="case-form">
            {formError && <div className="state-banner error" role="alert"><span>{formError}</span></div>}
            <div className="two-fields">
              <label className="field"><span>ชื่อ-นามสกุล</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} required autoFocus /></label>
              <label className="field"><span>เบอร์โทร</span><input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            </div>
            <div className="two-fields">
              <label className="field"><span>หมู่บ้าน</span><input value={village} onChange={(event) => setVillage(event.target.value)} /></label>
              <label className="field"><span>วันเกิด</span><input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></label>
            </div>
            <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setEditing(false)} disabled={saving}>ยกเลิก</button><button className="button primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} บันทึก</button></div>
          </form>
      </Modal>

      <div className="patient-detail-grid">
        <aside className="patient-side-stack">
        <section className="panel case-summary">
          <h2>อสม. รับผิดชอบ</h2>
          <AssigneeControl
            name={detail.patient.assigneeName}
            assignedId={detail.patient.assignedVolunteerId}
            volunteers={volunteers}
            selectedVolunteer={selectedVolunteer}
            onSelectedVolunteer={setSelectedVolunteer}
            onAssign={() => void assign()}
            assigning={assigning}
            message={assignMessage}
            compact
          />
        </section>

        <section className="panel case-summary">
          <h2>เชื่อมบัญชี LINE</h2>
          <p>{detail.line.linked ? `เชื่อมแล้ว${detail.line.displayName ? ` (${detail.line.displayName})` : ""}` : "ยังไม่ผูกบัญชี LINE"}</p>
          <div className="link-invite-actions" style={{ flexWrap: "wrap" }}>
            {!detail.line.linked && <LineLinkInvite targetType="patient" targetId={detail.patient.id} role="patient" label="สร้างรหัสเชื่อม LINE" />}
            {detail.line.linked && (
              <button className="button secondary" disabled={revoking} onClick={() => void revoke()}>
                {revoking ? <LoaderCircle className="spin" size={15} /> : null}ถอนการผูก
              </button>
            )}
          </div>
        </section>
        <section className="panel case-summary">
          <h2>ผลประเมินความเสี่ยงหัวใจล่าสุด</h2>
          {detail.latestRiskAssessment ? (
            <>
              {detail.latestRiskAssessment.score === null
                ? <p>บันทึกแบบประเมินแล้ว · ยังไม่มีคะแนน</p>
                : <p>ความเสี่ยงใน 10 ปี <strong>{detail.latestRiskAssessment.score.toFixed(2)}%</strong></p>}
              <p>{thaiDateTime(detail.latestRiskAssessment.assessedAt)} · {detail.latestRiskAssessment.mode === "lab" ? "ใช้ผลเลือด" : "ใช้รอบเอวและส่วนสูง"}</p>
              {detail.latestRiskAssessment.modelVersion && <small>{detail.latestRiskAssessment.modelVersion}</small>}
            </>
          ) : <p>ยังไม่มีแบบประเมิน</p>}
        </section>
        </aside>

        <section className="panel case-summary patient-appointments">
          <div className="panel-head">
            <div><h2>รายการนัด</h2><p>นัด {visibleAppointments.length} รายการ</p></div>
            <button className="button secondary" onClick={() => setShowAdd(true)}><CalendarPlus size={16} /> เพิ่มนัด</button>
          </div>
          {visibleAppointments.length > 0 && visibleAppointments.every((appointment) => !appointment.followUp) && <div className="state-banner" role="status"><span>ยังไม่มีเคสติดตามสำหรับผู้ป่วยรายนี้ การตั้ง อสม. เป็นการระบุผู้รับผิดชอบสำหรับงานที่จะเกิดขึ้น</span><Link className="button secondary" href={`/cases/new?patientId=${detail.patient.id}`}>สร้างเคสติดตาม</Link></div>}

          {visibleAppointments.length === 0 ? (
            <div className="state-banner empty"><span>ยังไม่มีนัด</span></div>
          ) : (
            <ol className="timeline">
              {visibleAppointments.map((appointment) => (
                <li key={appointment.id}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>{appointment.clinic} · {thaiDateTime(appointment.appointmentAt)}</strong>
                    <small>{STATUS_LABEL[appointment.status] ?? appointment.status}</small>
                    {appointment.followUp && (
                      <p>ติดตาม: {FOLLOWUP_LABEL[appointment.followUp.status] ?? appointment.followUp.status}
                        {appointment.followUp.assigneeName ? ` · อสม. ${appointment.followUp.assigneeName}` : ""}
                        {appointment.followUp.missedReason ? ` · ${appointment.followUp.missedReason}` : ""}
                        <Link className="text-link" href={`/follow-up/${appointment.followUp.id}`}> เปิดเคสติดตาม ›</Link>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <Modal open={showAdd} onClose={() => { if (!adding) setShowAdd(false); }} title="เพิ่มนัดใหม่" description={`ผู้ป่วย ${detail.patient.fullName} · HN ${detail.patient.hn}`} size="sm">
        <form onSubmit={addAppointment} className="case-form">
          {formError && <div className="state-banner error" role="alert"><span>{formError}</span></div>}
          <div className="two-fields">
            <label className="field"><span>วันที่นัด</span><input type="date" value={apptDate} onChange={(event) => setApptDate(event.target.value)} required autoFocus /></label>
            <label className="field"><span>เวลานัด</span><input type="time" value={apptTime} onChange={(event) => setApptTime(event.target.value)} required /></label>
          </div>
          <label className="field"><span>คลินิก</span><input value={apptClinic} onChange={(event) => setApptClinic(event.target.value)} required /></label>
          <label className="field"><span>เหตุที่นัด</span><input value={apptReason} onChange={(event) => setApptReason(event.target.value)} placeholder="เช่น พบแพทย์ / รับยา / เจาะเลือดปลายนิ้ว" /></label>
          <label className="field"><span>การปฏิบัติตัว</span><textarea value={apptInstructions} onChange={(event) => setApptInstructions(event.target.value)} rows={3} placeholder="คำแนะนำก่อนมาตามนัด" /></label>
          <label className="field"><span>หมายเหตุ</span><textarea value={apptNote} onChange={(event) => setApptNote(event.target.value)} rows={3} placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)" /></label>
          <div className="modal-callout"><CircleAlert size={18} /><p>ถ้านัดอยู่ก่อนเวลาปัจจุบัน ระบบจะบันทึกเป็นขาดนัดและสร้างรายการติดตามทันที</p></div>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowAdd(false)} disabled={adding}>ยกเลิก</button><button className="button primary" disabled={adding}>{adding ? <><LoaderCircle className="spin" size={16} />กำลังเพิ่ม</> : "เพิ่มนัด"}</button></div>
        </form>
      </Modal>
    </div>
  );
}
