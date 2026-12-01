"use client";

import { HeartPulse } from "lucide-react";
import { useEffect, useState } from "react";
import { getLiffIdToken, restoreLiffSession, scanLiffCode, LiffSessionError, type LiffAccountContext } from "@/lib/liff-client";

type Phase = "loading" | "entry" | "consent" | "busy" | "error" | "success" | "linked";

export default function LiffLinkPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");
  const [typedCode, setTypedCode] = useState("");
  const [menuPending, setMenuPending] = useState(false);
  const [contexts, setContexts] = useState<LiffAccountContext[]>([]);
  const [scanning, setScanning] = useState(false);

  async function scan(isActive = () => true) {
    setScanning(true);
    setMessage("");
    try {
      const value = await scanLiffCode();
      if (!isActive() || !value) return;
      const url = new URL(value);
      const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
      const isInvite = (liffId && url.origin === "https://liff.line.me" && url.pathname === `/${liffId}`)
        || (url.origin === window.location.origin && url.pathname === "/liff/link");
      const inviteCode = url.searchParams.get("code")?.trim();
      if (!isInvite || !inviteCode) throw new Error("invalid_invite");
      setCode(inviteCode);
      setPhase("consent");
    } catch {
      if (isActive()) setMessage("สแกนไม่สำเร็จ กรุณาสแกน QR จากเจ้าหน้าที่หรือกรอกรหัสเชื่อมบัญชี");
    } finally {
      if (isActive()) setScanning(false);
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const linkedContexts = await restoreLiffSession().catch((error) => {
          if (error instanceof LiffSessionError && error.code === "account_not_linked") return [];
          throw error;
        });
        if (!active) return;
        setContexts(linkedContexts);
        const params = new URLSearchParams(window.location.search);
        if (linkedContexts.length > 0) {
          const requestedDestination = params.get("destination");
          const defaultDestination = linkedContexts.length === 1 ? (linkedContexts[0].role === "volunteer" ? "volunteer" : "appointments") : "context";
          const destination = requestedDestination === "link" ? defaultDestination : requestedDestination ?? defaultDestination;
          const allowed = ["appointments", "risk-assessment", "education", "problem", "consult", "volunteer", "volunteer/history", "volunteer/contact-nurse", "context"];
          if (destination && (allowed.includes(destination) || /^volunteer\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(destination))) {
            const role = destination.startsWith("volunteer") ? "volunteer" : "patient";
            const context = linkedContexts.find((item) => item.role === role);
            if (destination !== "context" && context) {
              const response = await fetch("/api/line/me/context", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(context) });
              if (!response.ok) throw new Error("เลือกโหมดไม่สำเร็จ กรุณาลองใหม่");
            } else if (destination !== "context") {
              window.location.replace("/liff/context");
              return;
            }
            params.delete("destination"); params.delete("liff.state");
            window.location.replace(`/liff/${destination}${params.size ? `?${params}` : ""}`);
            return;
          }
          setPhase("linked");
          return;
        }
        const urlCode = params.get("code")?.trim();
        if (urlCode) { setCode(urlCode); setPhase("consent"); }
        else {
          setPhase("entry");
          if (params.get("destination") === "link") await scan(() => active);
        }
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "เปิดเมนูไม่สำเร็จ");
        setPhase("error");
      }
    })();
    return () => { active = false; };
  }, []);

  async function submitCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = typedCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (normalized.length < 4) {
      setPhase("error");
      setMessage("กรุณากรอกรหัสให้ครบถ้วน");
      return;
    }
    setCode(normalized);
    setPhase("consent");
  }

  async function confirm() {
    setPhase("busy");
    try {
      const init = await fetch("/api/line/liff/init").then((response) => response.json());
      if (!init.ok) throw new Error("ไม่สามารถเริ่มการยืนยันตัวตนได้");

      const idToken = await getLiffIdToken(init.liffId);

      const response = await fetch("/api/line/link/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken, code, nonce: init.nonce })
      });
      const body = await response.json();
      if (!response.ok) {
        const reason = body.detail ? `${body.error}: ${body.detail}` : (body.error ?? "ผูกบัญชีไม่สำเร็จ");
        throw new Error(reason);
      }

      if (body.session) {
        const params = new URLSearchParams(window.location.search);
        if (!params.has("destination") || ["context", "link"].includes(params.get("destination") ?? "")) {
          params.set("destination", body.role === "volunteer" ? "volunteer" : "appointments");
        }
        params.delete("code");
        window.location.replace(`/liff/link?${params}`);
        return;
      }
      setMenuPending(body.richMenuStatus !== "linked");
      setPhase("success");
    } catch (error) {
      setPhase("error");
      setMessage(error instanceof Error ? error.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    }
  }

  return (
    <div className="patient-page">
      <header className="patient-brand"><span><HeartPulse /> smart saklo</span><small>ผูกบัญชี LINE</small></header>
      <main className="patient-content">
        {phase === "loading" && <p>กำลังโหลด…</p>}
        {phase === "linked" && <section className="appointment-hero"><h2>เชื่อมบัญชี LINE แล้ว</h2><p>{contexts.map((context) => context.role === "volunteer" ? "อสม." : "ผู้ป่วย").join(" และ ")} · ใช้บัญชีเดิมเข้าใช้งานได้เลย</p><a className="button patient-primary" href="/liff/context">เข้าใช้งาน</a></section>}


        {phase === "entry" && (
          <section className="appointment-hero">
            <h2>กรอกรหัสเชื่อมบัญชี</h2>
            <p>รหัส 6 หลักจากเจ้าหน้าที่ (เช่น 3K7PQW)</p>
            <button className="button secondary" type="button" disabled={scanning} onClick={() => void scan()}>{scanning ? "กำลังเปิดตัวสแกน…" : "สแกน QR จากเจ้าหน้าที่"}</button>
            {message && <p role="alert">{message}</p>}
            <form onSubmit={submitCode} className="volunteer-form" style={{ marginBlockStart: "var(--space-md)" }}>
              <input
                value={typedCode}
                onChange={(event) => setTypedCode(event.target.value)}
                placeholder="กรอกรหัส"
                autoCapitalize="characters"
                autoComplete="off"
                style={{ textAlign: "center", fontSize: "var(--text-xl)", letterSpacing: "0.35em" }}
                aria-label="รหัสเชื่อมบัญชี"
              />
              <button className="button patient-primary" type="submit" disabled={scanning}>ต่อไป</button>
            </form>
          </section>
        )}

        {phase === "error" && (
          <section className="appointment-hero">
            <h2>ไม่สามารถผูกบัญชีได้</h2>
            <p>{message}</p>
            <button className="button patient-primary" onClick={() => window.location.reload()}>ลองใหม่</button>
          </section>
        )}

        {phase === "consent" && (
          <section className="appointment-hero">
            <h2>ยินยอมให้เชื่อมบัญชี LINE</h2>
            <p>ระบบจะใช้ LINE เพื่อแจ้งเตือนนัดและสื่อสุขภาพ โดยไม่ส่งข้อมูลสุขภาพละเอียดผ่านข้อความ</p>
            <button className="button patient-primary" onClick={() => void confirm()}>ยินยอมและผูกบัญชี</button>
          </section>
        )}

        {phase === "busy" && <p>กำลังยืนยันตัวตน…</p>}

        {phase === "success" && (
          <section className="appointment-hero">
            <h2>ผูกบัญชีสำเร็จ</h2>
            <p>คุณสามารถกลับไปที่แอป LINE เพื่อใช้งานเมนูได้เลย</p>
            {menuPending && <p role="status">บัญชีเชื่อมแล้ว แต่เมนู LINE ยังอัปเดตไม่สำเร็จ กรุณาแจ้งเจ้าหน้าที่</p>}
            <a className="button patient-primary" href="/liff/context">เข้าใช้งาน</a>
          </section>
        )}
      </main>
    </div>
  );
}
