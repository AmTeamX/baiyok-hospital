"use client";

import { useActionState } from "react";

export function ArrivalButton({ patientName, markArrived }: { patientName: string; markArrived: () => Promise<string> }) {
  const [error, submit, pending] = useActionState(async () => {
    try {
      return await markArrived();
    } catch {
      return "บันทึกการมารับบริการไม่สำเร็จ กรุณาลองใหม่";
    }
  }, "");
  return <form action={submit}>
    <button className="button primary" aria-label={`บันทึกว่า ${patientName} มาแล้ว`} disabled={pending}>
      {pending ? "กำลังบันทึก…" : "มาแล้ว"}
    </button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </form>;
}
