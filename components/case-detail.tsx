"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleAlert, Clock3, LoaderCircle, RotateCcw, Save, UserRoundCheck } from "lucide-react";
import { type FollowUpDetail } from "@/lib/follow-up";
import { MISSED_PRIORITIES, MISSED_STATUSES, type MissedPriority, type MissedStatus } from "@/lib/missed";
import { MISSED_REASONS, NURSING_ACTIVITIES } from "@/lib/follow-ups";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import Link from "next/link";
import { Modal } from "@/components/modal";
import { AssigneeControl } from "@/components/assignee-control";

type DetailResponse = { ok: boolean; followUp?: FollowUpDetail; error?: string; mode?: "demo" | "database"; appointmentId?: string; patientId?: string };

const STATUS_LABEL: Record<MissedStatus, string> = {
  pending: "รอติดตาม",
  assigned: "กำลังติดตาม",
  contacted: "กำลังติดตาม (ติดต่อแล้ว)",
  rescheduled: "นัดใหม่แล้ว",
  returned: "กลับมารับบริการ",
  closed: "ปิดเคส"
};
const PRIORITY_LABEL: Record<MissedPriority, string> = { normal: "ปกติ", high: "สูง", urgent: "ด่วน" };

function thaiDateTime(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(date);
}
function thaiActivityType(value: string) {
  const labels: Record<string, string> = {
    phone: "โทรศัพท์ติดตาม",
    call: "โทรศัพท์ติดตาม",
    telephone: "โทรศัพท์ติดตาม",
    โทร: "โทรศัพท์ติดตาม",
    home_visit: "มอบหมาย อสม. เยี่ยมบ้าน",
    volunteer_visit: "มอบหมาย อสม. เยี่ยมบ้าน",
    medicine_counselling: "ให้คำปรึกษาเรื่องยา",
    health_material: "ให้สื่อสุขภาพ",
    reschedule_clinic: "ประสานคลินิกนัดใหม่",
    rescheduled: "สร้างนัดใหม่",
    follow_up_recorded: "บันทึกผลติดตาม"
  };
  if ((NURSING_ACTIVITIES as readonly string[]).includes(value)) return value;
  return labels[value] ?? "กิจกรรมติดตาม";
}
function daysLate(appointmentAt: string) {
  if (!appointmentAt) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(appointmentAt).getTime()) / 86400000));
}

export function CaseDetail({ id }: { id: string }) {
  const [view, setView] = useState<"overview" | "record" | "activity">("overview");
  const [detail, setDetail] = useState<FollowUpDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [caseRequired, setCaseRequired] = useState<{ appointmentId: string; patientId: string } | null>(null);

  const [status, setStatus] = useState<MissedStatus>("pending");
  const [priority, setPriority] = useState<MissedPriority>("normal");
  const [missedReason, setMissedReason] = useState("");
  const [reasonNote, setReasonNote] = useState("");
  const [counsellingNote, setCounsellingNote] = useState("");
  const [closureReason, setClosureReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [activityType, setActivityType] = useState("");
  const [activityNote, setActivityNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState("");

  const [volunteers, setVolunteers] = useState<Array<{ id: string; full_name: string; active: boolean }>>([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignMessage, setAssignMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/volunteers").then((response) => response.json()).then((body) => {
      setVolunteers((body.volunteers ?? []).filter((volunteer: { active: boolean }) => volunteer.active));
    }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCaseRequired(null);
    setConflict(false);
    try {
      const response = await fetch(`/api/follow-ups/${id}`);
      const json = (await response.json()) as DetailResponse;
      if (json.error === "case_required" && json.appointmentId && json.patientId) {
        setCaseRequired({ appointmentId: json.appointmentId, patientId: json.patientId });
        setDetail(null);
        return;
      }
      if (!response.ok || !json.followUp) {
        setError(json.error === "not_found" ? "ไม่พบเคสนี้" : json.error ?? "โหลดข้อมูลไม่สำเร็จ");
        setDetail(null);
      } else {
        setDetail(json.followUp);
        setSelectedVolunteer("");
        setStatus(json.followUp.status);
        setPriority(json.followUp.priority);
        setMissedReason(json.followUp.missedReason ?? "");
        setReasonNote(json.followUp.reasonNote ?? "");
        setCounsellingNote(json.followUp.counsellingNote ?? "");
        setClosureReason(json.followUp.closureReason ?? "");
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSaving(true);
    setSaved(false);
    setConflict(false);
    setSaveError(null);
    try {
      const response = await fetch(`/api/follow-ups/${detail.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version: detail.version, status, priority, missedReason: missedReason || null, reasonNote: reasonNote || null, counsellingNote: counsellingNote || null, closureReason: closureReason || null })
      });
      const json = (await response.json()) as { ok: boolean; version?: number; error?: string };
      if (response.status === 409) {
        setConflict(true);
        await load();
      } else if (!response.ok) {
        setSaveError(json.error ?? "บันทึกไม่สำเร็จ");
      } else {
        setSaved(true);
        await load();
      }
    } catch {
      setSaveError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  }

  async function createReplacement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || rescheduling) return;
    const value = new FormData(event.currentTarget).get("appointmentAt");
    const appointmentAt = new Date(`${value}:00+07:00`);
    if (!Number.isFinite(appointmentAt.getTime()) || appointmentAt.getTime() <= Date.now()) {
      setRescheduleError("กรุณาเลือกวันและเวลาในอนาคต");
      return;
    }
    setRescheduling(true);
    setRescheduleError("");
    try {
      const response = await fetch(`/api/follow-ups/${detail.id}/reschedule`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointment_at: appointmentAt.toISOString(), priority: detail.priority })
      });
      const result = await response.json();
      if (!response.ok || !result.new_appointment_id) {
        setRescheduleError(result.error ?? "บันทึกนัดใหม่ไม่สำเร็จ");
        return;
      }
      setRescheduleOpen(false);
      await load();
    } catch {
      setRescheduleError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setRescheduling(false);
    }
  }

  async function addActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !activityType.trim()) return;
    setAdding(true);
    setActivityError("");
    try {
      const response = await fetch(`/api/follow-ups/${detail.id}/activities`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activityType: activityType.trim(), note: activityNote.trim() || null })
      });
      if (response.ok) {
        setActivityType("");
        setActivityNote("");
        setActivityOpen(false);
        await load();
      } else setActivityError("เพิ่มกิจกรรมไม่สำเร็จ กรุณาลองใหม่");
    } catch {
      setActivityError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setAdding(false);
    }
  }

  async function assign() {
    if (!detail || !selectedVolunteer) return;
    setAssigning(true);
    setAssignMessage(null);
    try {
      const response = await fetch(`/api/follow-ups/${detail.id}/assign`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ volunteer_id: selectedVolunteer })
      });
      const body = await response.json();
      if (!response.ok) {
        setAssignMessage(body.error ?? "มอบหมายไม่สำเร็จ");
      } else {
        const deliveryLabels: Record<string, string> = { sent: "ส่งแจ้งเตือน LINE แล้ว", unlinked: "อสม. ยังไม่ผูก LINE", blocked: "ส่ง LINE ไม่ได้ กรุณาตรวจสอบการบล็อกบัญชี", failed: "ส่ง LINE ไม่สำเร็จ ระบบจะลองส่งอีกครั้ง", pending: "แจ้งเตือน LINE รอส่ง" };
        setAssignMessage(`มอบหมายแล้ว · ${deliveryLabels[body.notification_status] ?? "ตรวจสถานะข้อความในหน้าการส่งข้อความ"}`);
        await load();
      }
    } catch {
      setAssignMessage("มอบหมายไม่สำเร็จ");
    } finally {
      setAssigning(false);
    }
  }

  if (loading) {
    return <div className="page-shell"><div className="state-banner" role="status"><LoaderCircle className="spin" size={18} /><span>กำลังโหลดเคส…</span></div></div>;
  }
  if (error || !detail) {
    if (caseRequired) return <div className="page-shell"><Link className="text-link" href="/patients/missed">← กลับทะเบียนผู้ขาดนัด</Link><section className="panel case-empty"><h1>นัดนี้ยังไม่มีเคสติดตาม</h1><p>รายการที่เปิดมาคือนัดของผู้ป่วย กรุณาสร้างเคสก่อนมอบหมายงานให้ อสม.</p><Link className="button primary" href={`/cases/new?patientId=${caseRequired.patientId}&appointmentId=${caseRequired.appointmentId}`}>สร้างเคสจากนัดนี้</Link></section></div>;
    return <div className="page-shell"><div className="state-banner error" role="alert"><CircleAlert size={18} /><span>{error ?? "ไม่พบเคสนี้"}</span><button className="button secondary" onClick={() => void load()}><RotateCcw size={16} />ลองใหม่</button></div></div>;
  }

  const late = daysLate(detail.appointment.appointmentAt);

  return (
    <div className="page-shell">
      <div className="page-heading compact">
        <div>
          <p className="eyebrow">รายละเอียดเคสติดตาม</p>
          <h1>{detail.patient.fullName}</h1>
          <p>HN {detail.patient.hn} · อายุ {detail.patient.age} ปี · {detail.patient.village ?? "ไม่ระบุหมู่บ้าน"}</p>
        </div>
        <span className="late-badge large">เลยนัด {late} วัน</span>
      </div>

      {conflict && (
        <div className="state-banner warning" role="alert">
          <CircleAlert size={18} />
          <span>มีผู้แก้ไขเคสนี้ก่อนหน้านี้ ระบบได้โหลดข้อมูลล่าสุดให้แล้ว กรุณาตรวจสอบและบันทึกอีกครั้ง</span>
        </div>
      )}
      {saved && <div className="state-banner success" role="status"><UserRoundCheck size={18} /><span>บันทึกการติดตามแล้ว</span></div>}
      {saveError && <div className="state-banner error" role="alert"><CircleAlert size={18} /><span>{saveError}</span></div>}

      <Link className="text-link" href="/cases">← กลับจัดการเคส</Link>
      <WorkspaceTabs value={view} onChange={setView} label="ส่วนงานติดตาม" items={[{ value: "overview", label: "ภาพรวมเคส" }, { value: "record", label: "บันทึกผลติดตาม" }, { value: "activity", label: "ประวัติกิจกรรม" }]} />
      <div className="case-workspace" hidden={view === "activity"}>
      <div className="case-grid">
        <section className="panel case-summary" hidden={view !== "overview"}>
          <h2>ข้อมูลนัดและสาเหตุ</h2>
          <dl>
            <div><dt>วันนัดเดิม</dt><dd>{thaiDateTime(detail.appointment.appointmentAt)}</dd></div>
            {detail.newAppointmentId && <div><dt>วันนัดใหม่</dt><dd>{thaiDateTime(detail.newAppointmentAt ?? null)}</dd></div>}
            <div><dt>คลินิก</dt><dd>{detail.appointment.clinic}</dd></div>
            <div><dt>สาเหตุที่ขาดนัด</dt><dd>{detail.missedReason ?? "รอประเมิน"}</dd></div>
            <div><dt>ผู้รับผิดชอบ</dt><dd>{detail.assigneeName ?? "ยังไม่มอบหมาย"}</dd></div>
            <div><dt>ความเร่งด่วน</dt><dd>{PRIORITY_LABEL[detail.priority]}</dd></div>
            <div><dt>หลักฐานปิดเคส</dt><dd>{detail.closureReason ?? (detail.returnedConfirmedAt ? `กลับมารับบริการเมื่อ ${thaiDateTime(detail.returnedConfirmedAt)}` : "ยังไม่มี")}</dd></div>
          </dl>
          {!detail.newAppointmentId && !["returned", "closed"].includes(detail.status) && !["attended", "cancelled"].includes(detail.appointment.status) && (
            <button className="button secondary" type="button" onClick={() => { setRescheduleError(""); setRescheduleOpen(true); }}>สร้างนัดใหม่</button>
          )}
        </section>

        <section className="panel case-edit" hidden={view !== "record"}>
          <div className="record-heading"><div><p className="eyebrow">บันทึกผล</p><h2>อัปเดตผลการติดตาม</h2></div><span className={`status-badge ${status}`}>{STATUS_LABEL[status]}</span></div>
          <form onSubmit={save} className="record-form">
            <fieldset className="record-choice">
              <legend>สถานะเคส</legend>
              <div className="record-choice-grid">
                {MISSED_STATUSES.map((value) => (
                  <label key={value} className={status === value ? "selected" : ""}>
                    <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} />
                    <span>{STATUS_LABEL[value]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="record-choice">
              <legend>ความเร่งด่วน</legend>
              <div className="record-priority-grid">
                {MISSED_PRIORITIES.map((value) => (
                  <label key={value} className={priority === value ? "selected" : ""}>
                    <input type="radio" name="priority" value={value} checked={priority === value} onChange={() => setPriority(value)} />
                    <span>{PRIORITY_LABEL[value]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field"><span>สาเหตุที่ขาดนัด</span><select value={MISSED_REASONS.includes(missedReason as (typeof MISSED_REASONS)[number]) ? missedReason : ""} onChange={(event) => setMissedReason(event.target.value)}><option value="">เลือกสาเหตุหลัก</option>{MISSED_REASONS.map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select></label>
            <label className="field"><span>รายละเอียดเพิ่มเติม</span><textarea value={reasonNote} onChange={(event) => setReasonNote(event.target.value)} placeholder="สิ่งที่ผู้ป่วยเล่า หรือข้อจำกัดที่พบ" /></label>
            <label className="field"><span>บันทึกคำปรึกษา</span><textarea value={counsellingNote} onChange={(event) => setCounsellingNote(event.target.value)} placeholder="ประเด็นคำแนะนำและการตอบสนอง" /></label>
            <label className="field"><span>เหตุผลการปิดเคส <small>(กรณีปิดเคส)</small></span><input value={closureReason} onChange={(event) => setClosureReason(event.target.value)} placeholder="ระบุเมื่อปิดเคส" /></label>
            <div className="record-save-bar"><span>การเปลี่ยนแปลงจะบันทึกลงในเคสทันที</span><button className={`button primary ${saving ? "loading" : ""}`} disabled={saving}>{saving ? <><LoaderCircle className="spin" size={18} />กำลังบันทึก</> : <><Save size={18} />บันทึกผลติดตาม</>}</button></div>
          </form>
        </section>
      </div>

      <section className="panel case-summary" hidden={view !== "overview"} style={{ marginBlockStart: "var(--space-lg)" }}>
        <h2>มอบหมาย อสม.</h2>
        <AssigneeControl
          name={detail.assigneeName}
          assignedId={detail.assignedVolunteerId}
          volunteers={volunteers}
          selectedVolunteer={selectedVolunteer}
          onSelectedVolunteer={setSelectedVolunteer}
          onAssign={() => void assign()}
          assigning={assigning}
          message={assignMessage}
        />
      </section>

      <section className="panel case-summary" hidden={view !== "overview"} style={{ marginBlockStart: "var(--space-lg)" }}>
        <h2>เชื่อมบัญชี LINE</h2>
        {detail.line?.linked ? (
          <p><strong>เชื่อมแล้ว</strong>{detail.line.displayName ? ` · ${detail.line.displayName}` : ""}</p>
        ) : (
          <p><strong>ยังไม่เชื่อมบัญชี LINE</strong></p>
        )}
        <Link className="button secondary" href={`/patients/${detail.patient.id}`}>เปิดบัญชีผู้ป่วย</Link>
      </section>

      </div>
      <section className="panel timeline-panel" hidden={view !== "activity"}>
        <div className="panel-head">
          <div><h2>เส้นเวลากิจกรรม</h2><p>บันทึกแบบต่อท้าย ไม่สามารถแก้ไขหรือลบรายการเดิมได้</p></div>
          <button className="button primary" onClick={() => setActivityOpen(true)}>เพิ่มกิจกรรม</button>
        </div>
        {detail.activities.length === 0 ? (
          <div className="state-banner empty"><Clock3 size={18} /><span>ยังไม่มีกิจกรรมที่บันทึก</span></div>
        ) : (
          <ol className="timeline">
            {detail.activities.map((activity) => (
              <li key={activity.id}>
                <span className="timeline-dot" />
                <div className="timeline-content"><span className="timeline-type">{thaiActivityType(activity.activityType)}</span><small>{activity.performerName ? `บันทึกโดย ${activity.performerName}` : "บันทึกโดยระบบ"} · {thaiDateTime(activity.performedAt)}</small>{activity.note && <p>{activity.note}</p>}</div>
              </li>
            ))}
          </ol>
        )}
      </section>
      <Modal open={rescheduleOpen} onClose={() => { if (!rescheduling) setRescheduleOpen(false); }} title="สร้างนัดใหม่" description={`นัดใหม่ที่ ${detail.appointment.clinic} จะผูกกับเคสนี้`} size="sm">
        <form onSubmit={createReplacement} className="case-form">
          {rescheduleError && <p className="form-error" role="alert">{rescheduleError}</p>}
          <label className="field"><span>วันและเวลานัดใหม่ (เวลาไทย)</span><input name="appointmentAt" type="datetime-local" required autoFocus /></label>
          <div className="modal-actions">
            <button className="button secondary" type="button" disabled={rescheduling} onClick={() => setRescheduleOpen(false)}>ยกเลิก</button>
            <button className="button primary" type="submit" disabled={rescheduling}>{rescheduling ? "กำลังบันทึก…" : "บันทึกนัดใหม่"}</button>
          </div>
        </form>
      </Modal>
      <Modal open={activityOpen} onClose={() => { if (!adding) setActivityOpen(false); }} title="เพิ่มกิจกรรมติดตาม" description="บันทึกการติดต่อและสิ่งที่ได้ดำเนินการ" size="sm">
        <form onSubmit={addActivity} className="case-form">
          {activityError && <p className="form-error" role="alert">{activityError}</p>}
          <label className="field"><span>เลือกกิจกรรม</span><select value={activityType} onChange={(event) => setActivityType(event.target.value)} required><option value="">เลือกประเภทกิจกรรม</option>{NURSING_ACTIVITIES.map((activity) => <option key={activity} value={activity}>{activity}</option>)}</select></label>
          <label className="field"><span>บันทึกเพิ่มเติม</span><textarea value={activityNote} onChange={(event) => setActivityNote(event.target.value)} placeholder="รายละเอียดสิ่งที่ดำเนินการ (ไม่บังคับ)" /></label>
          <button className={`button secondary ${adding ? "loading" : ""}`} disabled={adding}>{adding ? <LoaderCircle className="spin" size={18} /> : "เพิ่มกิจกรรม"}</button>
        </form>
      </Modal>
    </div>
  );
}
