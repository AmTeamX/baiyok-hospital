"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function RescheduleSlotForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const appointmentAt = `${fields.get("date")}T${fields.get("time")}:00+07:00`;
    setSaving(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/requests/reschedule-slots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentAt })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "เพิ่มช่วงเวลาไม่สำเร็จ");
      form.reset();
      setMessage("เปิดช่วงเวลาให้ผู้ป่วยเลือกแล้ว");
      router.refresh();
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : "เพิ่มช่วงเวลาไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return <form className="request-appointment-form" onSubmit={submit}>
    <label className="field"><span>วันที่</span><input type="date" name="date" required /></label>
    <label className="field"><span>เวลา (ประเทศไทย)</span><input type="time" name="time" required /></label>
    <div className="request-appointment-actions"><button className="button primary" disabled={saving}>{saving ? "กำลังเพิ่ม…" : "เพิ่มช่วงเวลา"}</button></div>
    {message && <p role={error ? "alert" : "status"}>{message}</p>}
  </form>;
}
