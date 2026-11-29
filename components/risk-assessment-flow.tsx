"use client";

import { AlertTriangle, ArrowLeft, CalendarDays, Check, HeartPulse, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { ramathibodiMeasurements, riskLevel } from "@/lib/risk-assessment";

type Step = "intro" | "eligibility" | "unsupported" | "perception" | "health" | "mode" | "review" | "result" | "reflection";
type FormState = {
  age: string; cvd: "" | "no" | "yes" | "unsure"; rhythm: "" | "no" | "yes" | "unsure";
  baseline: "" | "low" | "medium" | "high" | "unsure"; sex: "" | "female" | "male";
  smoker: "" | "yes" | "no"; diabetes: "" | "yes" | "no"; sbp: string;
  mode: "" | "lab" | "nonlab"; totalCholesterol: string; waist: string; height: string;
  consent: boolean; reflection: "" | "continue" | "stop" | "unsure"; intent: "" | "attend" | "consult" | "barrier";
};

const initial: FormState = { age: "", cvd: "", rhythm: "", baseline: "", sex: "", smoker: "", diabetes: "", sbp: "", mode: "", totalCholesterol: "", waist: "", height: "", consent: false, reflection: "", intent: "" };

const riskAdvice = {
  lower: {
    initial: "เพื่อป้องกันการเกิดโรคหลอดเลือดในอนาคต ควรออกกำลังกายอย่างสม่ำเสมอตามความเหมาะสม รับประทานผักผลไม้เป็นประจำ เลิกสูบบุหรี่หากสูบอยู่ ควบคุมระดับความดันโลหิตให้ดี และลดน้ำหนักให้อยู่ในเกณฑ์เหมาะสม ควรได้รับการตรวจสุขภาพประจำปีอย่างสม่ำเสมอ",
    treatment: "สำหรับผู้ป่วยโรคความดันโลหิตสูง แม้ไม่มีอาการผิดปกติ ควรรับประทานยาตามแผนการรักษาและมาตรวจตามนัดอย่างต่อเนื่อง",
    followUp: "ควรได้รับการประเมินความเสี่ยงโรคหัวใจและหลอดเลือดซ้ำอย่างน้อยปีละ 1 ครั้ง และมาตรวจรักษาตามวันนัดของแพทย์"
  },
  high: {
    initial: "ควรเข้ารับคำปรึกษาจากแพทย์ ในเบื้องต้นควรออกกำลังกายอย่างสม่ำเสมอตามความเหมาะสม รับประทานผักผลไม้เป็นประจำ เลิกสูบบุหรี่ ควบคุมระดับความดันโลหิตและระดับน้ำตาลในเลือดให้อยู่ในเกณฑ์เป้าหมาย ลดน้ำหนักให้อยู่ในเกณฑ์เหมาะสม และเข้ารับการตรวจสุขภาพอย่างสม่ำเสมอ",
    treatment: "ควรรับประทานยาตามแผนการรักษาและมาตรวจตามนัดทุกครั้ง เพื่อให้แพทย์และพยาบาลติดตามปัจจัยเสี่ยงและปรับแผนการดูแลได้อย่างเหมาะสม",
    followUp: "ควรได้รับการประเมินความเสี่ยงโรคหัวใจและหลอดเลือดซ้ำทุก 6 เดือน และมาตรวจรักษาตามวันนัดของแพทย์"
  },
  veryHigh: {
    initial: "ควรเข้ารับคำปรึกษาจากแพทย์เพื่อประเมินปัจจัยเสี่ยงและวางแผนการรักษาอย่างเหมาะสม ในเบื้องต้นควรออกกำลังกายตามคำแนะนำของบุคลากรสุขภาพ รับประทานผักผลไม้เป็นประจำ เลิกสูบบุหรี่ ควบคุมระดับความดันโลหิตและระดับน้ำตาลในเลือดให้อยู่ในเกณฑ์เป้าหมาย ลดน้ำหนักให้อยู่ในเกณฑ์เหมาะสม และเข้ารับการตรวจสุขภาพอย่างสม่ำเสมอ",
    treatment: "ควรติดต่อหน่วยบริการเพื่อรับการประเมินจากแพทย์หรือพยาบาลโดยเร็ว และไม่หยุดหรือปรับยาเอง แม้ยังไม่มีอาการผิดปกติ",
    followUp: "ควรได้รับการประเมินความเสี่ยงโรคหัวใจและหลอดเลือดซ้ำทุก 3 เดือน และเข้ารับการรักษาตามแผนของแพทย์ โดยหน่วยบริการอาจพิจารณาการประเมินก่อนรอบนัดตามความจำเป็น"
  }
};

function RiskResult({ score, riskMultiple }: { score: number; riskMultiple: number | null }) {
  const roundedMultiple = riskMultiple?.toFixed(1);
  const multiple = Number(roundedMultiple);
  const comparison = multiple > 1.1
    ? `ระดับความเสี่ยงของท่านสูงเป็น ${roundedMultiple} เท่าของ`
    : multiple < 0.9 ? `ระดับความเสี่ยงของท่านต่ำเป็น ${roundedMultiple} เท่าของ`
      : "ระดับความเสี่ยงของท่านใกล้เคียงกับ";
  const advice = score < 20 ? riskAdvice.lower : score < 30 ? riskAdvice.high : riskAdvice.veryHigh;

  return <>
    <section className="risk-card risk-card-accent risk-result-pending">
      <p><strong>ผลการประเมิน</strong></p>
      <p>ความเสี่ยงต่อการเกิดโรคเส้นเลือดหัวใจและหลอดเลือดในระยะเวลา 10 ปีของท่าน</p>
      <h2>{score > 30 ? "มากกว่า 30%" : `${score.toFixed(2)}%`}</h2>
      <p><strong>จัดอยู่ในกลุ่มเสี่ยง{riskLevel(score)}</strong></p>
      {roundedMultiple && <p>{comparison}คนไทยเพศเดียวกัน อายุเท่ากัน และปราศจากปัจจัยเสี่ยง</p>}
    </section>
    <section className="risk-card">
      <h2>ข้อแนะนำเบื้องต้น</h2>
      <p>{advice.initial}</p>
      <p>{advice.treatment}</p>
    </section>
    <section className="risk-card">
      <h2>การติดตาม</h2>
      <p>{advice.followUp}</p>
    </section>
  </>;
}

const stepNumber: Partial<Record<Step, number>> = { intro: 1, eligibility: 2, perception: 3, health: 4, mode: 5, review: 6, result: 7, reflection: 8 };
const previousStep: Partial<Record<Step, Step>> = { eligibility: "intro", perception: "eligibility", health: "perception", mode: "health", review: "mode" };

function Choice({ name, value, checked, children, onChange }: { name: string; value: string; checked: boolean; children: React.ReactNode; onChange: () => void }) {
  return <label className="risk-choice"><input type="radio" name={name} value={value} checked={checked} onChange={onChange} /><span>{children}</span></label>;
}

function Notice({ tone = "info", children }: { tone?: "info" | "safe" | "warn"; children: React.ReactNode }) {
  return <div className="risk-notice" data-tone={tone}>{tone === "warn" ? <AlertTriangle /> : <ShieldCheck />}<div>{children}</div></div>;
}

export function RiskAssessmentFlow() {
  const [step, setStep] = useState<Step>("intro");
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [riskMultiple, setRiskMultiple] = useState<number | null>(null);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const go = (next: Step) => { setError(""); setStep(next); window.scrollTo({ top: 0, behavior: "smooth" }); };

  function eligibility(event: FormEvent) {
    event.preventDefault();
    const age = Number(form.age);
    if (!form.age.trim() || !Number.isInteger(age) || !form.cvd || !form.rhythm) return setError("กรุณากรอกอายุและตอบคำถามให้ครบ");
    if (age < 35 || age > 70 || form.cvd !== "no" || form.rhythm !== "no") return go("unsupported");
    go("perception");
  }

  function health(event: FormEvent) {
    event.preventDefault();
    const sbp = Number(form.sbp);
    if (!form.sex || !form.smoker || !form.diabetes || !Number.isInteger(sbp) || sbp < 70 || sbp > 220) return setError("กรุณากรอกข้อมูลให้ครบ และตรวจค่าความดันตัวบน (70–220 mmHg)");
    go("mode");
  }

  function measurements(event: FormEvent) {
    event.preventDefault();
    if (!form.mode) return setError("กรุณาเลือกชนิดข้อมูลที่มี");
    if (form.mode === "lab" && (Number(form.totalCholesterol) < 80 || Number(form.totalCholesterol) > 500)) return setError("กรุณาตรวจค่า Total cholesterol (80–500 mg/dL)");
    const { waist: waistCm, height: heightCm } = ramathibodiMeasurements(Number(form.waist), Number(form.height));
    if (form.mode === "nonlab" && !(waistCm >= 40 && waistCm <= 200 && heightCm >= 100 && heightCm <= 220)) {
      return setError("กรุณาตรวจรอบเอว (นิ้ว) และส่วนสูง (ซม.) อีกครั้ง");
    }
    go("review");
  }

  async function submitAssessment() {
    if (!form.consent) return setError("กรุณายืนยันความยินยอมก่อนบันทึกข้อมูล");
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/patient/me/risk-assessments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        age: Number(form.age), cvd: form.cvd, rhythm: form.rhythm, sex: form.sex, smoker: form.smoker === "yes", diabetes: form.diabetes === "yes", sbp: Number(form.sbp), mode: form.mode,
        totalCholesterol: form.mode === "lab" ? Number(form.totalCholesterol) : undefined,
        ...(form.mode === "nonlab" ? ramathibodiMeasurements(Number(form.waist), Number(form.height)) : {}),
        baselinePerception: form.baseline, consent: true
      }) });
      const body = await response.json();
      if (response.status === 401 || response.status === 403) { window.location.replace("/liff/link?destination=risk-assessment"); return; }
      if (!response.ok) throw new Error(body.error ?? "save_failed");
      setAssessmentId(body.id);
      setScore(typeof body.score === "number" ? body.score : null);
      setRiskMultiple(typeof body.riskMultiple === "number" ? body.riskMultiple : null);
      go("result");
    } catch { setError("บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้งหรือติดต่อเจ้าหน้าที่"); }
    finally { setSaving(false); }
  }

  async function saveReflection() {
    if (!assessmentId || !form.reflection || !form.intent) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/patient/me/perception-answers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ assessmentId, reflection: form.reflection, intent: form.intent })
      });
      if (!response.ok) throw new Error("save_failed");
      window.location.assign("/liff/appointments");
    } catch {
      setError("บันทึกคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง หรือเปิดวันนัดจากเมนูด้านล่าง");
    } finally {
      setSaving(false);
    }
  }

  const header = (title: string, subtitle: string) => <><p className="risk-step">{stepNumber[step] ? `ขั้นที่ ${stepNumber[step]} จาก 8` : "ข้อมูลสำหรับการประเมิน"}</p><h1>{title}</h1><p className="risk-lead">{subtitle}</p></>;

  return <div className="patient-page risk-page">
    <header className="patient-brand"><span><HeartPulse /> รพ.สต. สระโคล่</span><small>ประเมินความเสี่ยงหัวใจ</small></header>
    <main className="risk-shell">
      {step === "intro" && <>{header("รู้ความเสี่ยงหัวใจของเรา", "ประเมินโอกาสเกิดโรคหัวใจและหลอดเลือดใน 10 ปีข้างหน้า")}
        <section className="risk-card risk-card-accent"><h2>เหตุใดจึงควรประเมิน?</h2><p>แม้ไม่มีอาการผิดปกติ ผู้ป่วยความดันโลหิตสูงยังควรดูแลและมาตรวจอย่างต่อเนื่อง</p></section>
        <Notice><strong>การประเมินนี้ไม่ใช่การวินิจฉัย</strong><br />ผลเป็นค่าประมาณ ไม่ใช้ประเมินอาการฉุกเฉิน และไม่ใช้ตัดสินใจหยุดหรือปรับยาเอง</Notice>
        <button className="button primary wide risk-action" onClick={() => go("eligibility")}>เริ่มประเมินความเสี่ยง</button>
        <a className="button secondary wide risk-action" href="/liff/appointments"><CalendarDays /> ข้ามไปดูวันนัดของฉัน</a></>}

      {step === "eligibility" && <form onSubmit={eligibility}>{header("ตรวจสอบก่อนประเมิน", "Thai CV Risk มีช่วงอายุและข้อจำกัดการใช้งาน")}
        <label className="risk-field"><span>อายุของท่าน</span><input inputMode="numeric" value={form.age} onChange={(e) => set("age", e.target.value)} placeholder="เช่น 60" /><small>ปี</small></label>
        <fieldset className="risk-options"><legend>เคยมีโรคหัวใจหรือโรคหลอดเลือดสมองหรือไม่?</legend>{[["no","ไม่เคย"],["yes","เคยเป็น"],["unsure","ไม่แน่ใจ"]].map(([v,l]) => <Choice key={v} name="cvd" value={v} checked={form.cvd === v} onChange={() => set("cvd", v as FormState["cvd"])}>{l}</Choice>)}</fieldset>
        <fieldset className="risk-options"><legend>แพทย์เคยบอกว่ามีโรคลิ้นหัวใจหรือหัวใจเต้นผิดจังหวะหรือไม่?</legend>{[["no","ไม่เคย"],["yes","เคยเป็น"],["unsure","ไม่แน่ใจ"]].map(([v,l]) => <Choice key={v} name="rhythm" value={v} checked={form.rhythm === v} onChange={() => set("rhythm", v as FormState["rhythm"])}>{l}</Choice>)}</fieldset>
        <Notice tone="safe">เหมาะกับคนไทยอายุ 35–70 ปี ที่ยังไม่มีโรคหัวใจและหลอดเลือดตามเกณฑ์เครื่องมือ</Notice><p className="form-error">{error}</p><button className="button primary wide risk-action">ตรวจสอบและไปต่อ</button></form>}

      {step === "unsupported" && <>{header("แบบประเมินนี้อาจไม่เหมาะกับท่าน", "เราจะไม่สร้างคะแนนจากข้อมูลที่อยู่นอกเกณฑ์")}
        <Notice tone="warn"><strong>การไม่มีคะแนนไม่ได้หมายความว่าความเสี่ยงต่ำหรือสูง</strong><br />ให้บุคลากรสุขภาพประเมินตามประวัติของท่าน แม้ไม่มีคะแนนก็ควรมาตรวจตามนัด</Notice>
        <a className="button primary wide risk-action" href="/liff/appointments"><CalendarDays /> ไปดูวันนัดของฉัน</a><button className="button secondary wide risk-action" onClick={() => go("eligibility")}><ArrowLeft /> แก้ไขข้อมูล</button></>}

      {step === "perception" && <>{header("ก่อนเห็นผล ท่านคิดอย่างไร?", "คำถามนี้ช่วยทบทวนความรู้สึกของตนเอง และไม่ใช่ส่วนของสูตรคำนวณ")}
        <fieldset className="risk-options"><legend>ท่านคิดว่าตนเองมีโอกาสเกิดโรคหัวใจหรือหลอดเลือดสมองในอนาคตมากน้อยเพียงใด?</legend>{[["low","น้อย"],["medium","ปานกลาง"],["high","มาก"],["unsure","ไม่แน่ใจ"]].map(([v,l]) => <Choice key={v} name="baseline" value={v} checked={form.baseline === v} onChange={() => set("baseline", v as FormState["baseline"])}>{l}</Choice>)}</fieldset>
        <button disabled={!form.baseline} className="button primary wide risk-action" onClick={() => go("health")}>ต่อไป กรอกข้อมูลสุขภาพ</button></>}

      {step === "health" && <form onSubmit={health}>{header("ข้อมูลสุขภาพเบื้องต้น", "ใช้ค่าตรวจล่าสุดที่เชื่อถือได้ หากไม่ทราบควรขอให้เจ้าหน้าที่ช่วย")}
        <fieldset className="risk-options"><legend>เพศที่ใช้ในสูตรประเมิน</legend><Choice name="sex" value="female" checked={form.sex === "female"} onChange={() => set("sex", "female")}>หญิง</Choice><Choice name="sex" value="male" checked={form.sex === "male"} onChange={() => set("sex", "male")}>ชาย</Choice></fieldset>
        <fieldset className="risk-options"><legend>ปัจจุบันสูบบุหรี่หรือไม่?</legend><Choice name="smoker" value="no" checked={form.smoker === "no"} onChange={() => set("smoker", "no")}>ไม่สูบ</Choice><Choice name="smoker" value="yes" checked={form.smoker === "yes"} onChange={() => set("smoker", "yes")}>สูบ</Choice></fieldset>
        <fieldset className="risk-options"><legend>เคยได้รับการวินิจฉัยว่าเป็นเบาหวานหรือไม่?</legend><Choice name="diabetes" value="no" checked={form.diabetes === "no"} onChange={() => set("diabetes", "no")}>ไม่เป็น</Choice><Choice name="diabetes" value="yes" checked={form.diabetes === "yes"} onChange={() => set("diabetes", "yes")}>เป็น</Choice></fieldset>
        <label className="risk-field"><span>ความดันตัวบนครั้งล่าสุด</span><input inputMode="numeric" value={form.sbp} onChange={(e) => set("sbp", e.target.value)} placeholder="เช่น 142" /><small>mmHg — ไม่ใช่ความดันตัวล่าง</small></label><Notice tone="warn">หากไม่แน่ใจค่าความดัน ไม่ควรเดา ควรให้พยาบาลช่วยกรอก</Notice><p className="form-error">{error}</p><button className="button primary wide risk-action">ต่อไป</button></form>}

      {step === "mode" && <form onSubmit={measurements}>{header("ท่านมีผลตรวจเลือดหรือไม่?", "เลือกข้อมูลที่มีตามวิธีประเมินของ Thai CV Risk")}
        <fieldset className="risk-options"><Choice name="mode" value="nonlab" checked={form.mode === "nonlab"} onChange={() => set("mode", "nonlab")}>ไม่มีผลเลือด ใช้รอบเอวและส่วนสูง</Choice><Choice name="mode" value="lab" checked={form.mode === "lab"} onChange={() => set("mode", "lab")}>มีผล Total cholesterol ล่าสุด</Choice></fieldset>
        {form.mode === "lab" && <label className="risk-field"><span>Total cholesterol</span><input inputMode="decimal" value={form.totalCholesterol} onChange={(e) => set("totalCholesterol", e.target.value)} /><small>mg/dL</small></label>}
        {form.mode === "nonlab" && <><label className="risk-field"><span>เส้นรอบเอว (นิ้ว)</span><input inputMode="decimal" value={form.waist} onChange={(e) => set("waist", e.target.value)} /></label><label className="risk-field"><span>ส่วนสูง</span><input inputMode="decimal" value={form.height} onChange={(e) => set("height", e.target.value)} /><small>เซนติเมตร</small></label></>}
        <p className="form-error">{error}</p><button className="button primary wide risk-action">ตรวจทานข้อมูล</button></form>}

      {step === "review" && <>{header("ตรวจทานข้อมูลก่อนประเมิน", "ข้อมูลต้องครบและถูกหน่วย จึงจะส่งให้โมดูลที่ผ่านการรับรองได้")}
        <dl className="risk-summary"><div><dt>อายุ</dt><dd>{form.age} ปี</dd></div><div><dt>เพศ</dt><dd>{form.sex === "female" ? "หญิง" : "ชาย"}</dd></div><div><dt>สูบบุหรี่</dt><dd>{form.smoker === "yes" ? "สูบ" : "ไม่สูบ"}</dd></div><div><dt>เบาหวาน</dt><dd>{form.diabetes === "yes" ? "เป็น" : "ไม่เป็น"}</dd></div><div><dt>ความดันตัวบน</dt><dd>{form.sbp} mmHg</dd></div><div><dt>ข้อมูลเพิ่มเติม</dt><dd>{form.mode === "lab" ? `Total cholesterol ${form.totalCholesterol} mg/dL` : `รอบเอว ${form.waist} นิ้ว / สูง ${form.height} ซม.`}</dd></div></dl>
        <label className="risk-consent"><input type="checkbox" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} /><span>ยินยอมให้ใช้ข้อมูลนี้เพื่อประเมินความเสี่ยงและติดตามการดูแลตามวัตถุประสงค์ที่แจ้ง</span></label><p className="form-error">{error}</p>
        <button className="button primary wide risk-action" disabled={saving} onClick={submitAssessment}>{saving ? "กำลังบันทึก…" : "ยืนยันและบันทึกข้อมูล"}</button></>}

      {step === "result" && <>{header(score === null ? "ข้อมูลได้รับการบันทึกแล้ว" : "ผลประเมินความเสี่ยงหัวใจ", score === null ? "หน่วยบริการยังไม่ได้เปิดใช้การแสดงคะแนน" : "โอกาสเกิดโรคหัวใจและหลอดเลือดใน 10 ปีข้างหน้า")}
        {score === null ? (
          <section className="risk-card risk-result-pending"><ShieldCheck /><h2>ยังไม่มีผลคะแนน</h2></section>
        ) : <RiskResult score={score} riskMultiple={riskMultiple} />}
        <Notice tone="safe"><strong>แม้วันนี้ไม่มีอาการ ก็ไม่ได้แปลว่าโรคความดันโลหิตสูงหายแล้ว และไม่ควรหยุดยาเอง</strong><br />ควรใช้ยาตามแผนและมาตรวจตามนัด</Notice>
        <button className="button primary wide risk-action" onClick={() => go("reflection")}>ไปทบทวนความเข้าใจ</button><a className="button secondary wide risk-action" href="/liff/appointments">ดูวันนัดของฉันเลย</a></>}

      {step === "reflection" && <>{header("จากความเสี่ยง สู่การดูแลตนเอง", "ทบทวนความเข้าใจเพื่อเชื่อมการประเมินกับการรักษาต่อเนื่อง")}
        <fieldset className="risk-options"><legend>หากไม่มีอาการผิดปกติ ท่านคิดว่าควรดูแลความดันอย่างไร?</legend><Choice name="reflection" value="continue" checked={form.reflection === "continue"} onChange={() => set("reflection", "continue")}>กินยาตามแผน และมาตรวจตามนัด</Choice><Choice name="reflection" value="stop" checked={form.reflection === "stop"} onChange={() => set("reflection", "stop")}>หยุดยาเองได้เมื่อรู้สึกสบาย</Choice><Choice name="reflection" value="unsure" checked={form.reflection === "unsure"} onChange={() => set("reflection", "unsure")}>ยังไม่แน่ใจ</Choice></fieldset>
        {form.reflection && <Notice tone={form.reflection === "continue" ? "safe" : "warn"}>{form.reflection === "continue" ? "ถูกต้อง การรักษาต่อเนื่องช่วยให้ทีมสุขภาพติดตามและปรับแผนได้เหมาะสม" : "การไม่มีอาการไม่เท่ากับหายจากโรค ไม่ควรหยุดยาเอง หากไม่มั่นใจควรปรึกษาพยาบาล"}</Notice>}
        <fieldset className="risk-options"><legend>สิ่งที่ท่านอยากทำต่อคืออะไร?</legend><Choice name="intent" value="attend" checked={form.intent === "attend"} onChange={() => set("intent", "attend")}>ตั้งใจมาตรวจตามนัด</Choice><Choice name="intent" value="consult" checked={form.intent === "consult"} onChange={() => set("intent", "consult")}>ยังลังเล อยากปรึกษา</Choice><Choice name="intent" value="barrier" checked={form.intent === "barrier"} onChange={() => set("intent", "barrier")}>อยากมา แต่มีอุปสรรค</Choice></fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button primary wide risk-action" disabled={saving || !form.reflection || !form.intent} onClick={() => void saveReflection()}>
          <CalendarDays /> {saving ? "กำลังบันทึก…" : "บันทึกและเปิดวันนัด"}
        </button>
      </>}
      {previousStep[step] && <button type="button" className="button secondary wide risk-action" disabled={saving} onClick={() => { const previous = previousStep[step]; if (previous) go(previous); }}><ArrowLeft size={18} /> ย้อนกลับ</button>}
    </main>
    <footer className="risk-footer"><Check /> ระบบจะไม่ใช้คำตอบความรู้สึกเป็นตัวแปรคำนวณคะแนน</footer>
  </div>;
}
