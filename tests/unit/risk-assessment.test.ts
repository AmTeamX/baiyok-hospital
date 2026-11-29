import { describe, expect, it } from "vitest";
import { calculateThaiCVRisk, ramathibodiMeasurements, ramathibodiRiskMultiple, riskLevel, validateRiskAssessment } from "@/lib/risk-assessment";

const valid = {
  age: 60,
  cvd: "no",
  rhythm: "no",
  sex: "female",
  smoker: false,
  diabetes: true,
  sbp: 142,
  mode: "nonlab",
  waist: 86,
  height: 160,
  baselinePerception: "medium",
  consent: true
};

describe("calculateThaiCVRisk", () => {
  it("matches the reported Ramathibodi website result with total cholesterol", () => {
    const parsed = validateRiskAssessment({ ...valid, mode: "lab", totalCholesterol: 200 });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const score = calculateThaiCVRisk(parsed.data);
      expect(score.toFixed(2)).toBe("22.36");
      expect(ramathibodiRiskMultiple(parsed.data, score).toFixed(1)).toBe("3.2");
    }
  });

  it("matches the Ramathibodi v2.5 source equation without a blood test", () => {
    const parsed = validateRiskAssessment(valid);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(calculateThaiCVRisk(parsed.data)).toBeCloseTo(28.92323156, 7);
  });

  it("converts and truncates measurements like the Ramathibodi form", () => {
    const measurements = ramathibodiMeasurements(34, 160);
    expect(measurements).toEqual({ waist: 85, height: 160 });
    expect(ramathibodiMeasurements(34.3, 160.9)).toEqual(measurements);
    const parsed = validateRiskAssessment({ ...valid, ...measurements });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(calculateThaiCVRisk(parsed.data).toFixed(2)).toBe("28.39");
  });
});

describe("riskLevel", () => {
  it.each([[9.99, "น้อย"], [10, "ปานกลาง"], [20, "สูง"], [30, "สูงมาก"]] as const)(
    "classifies %s%% as %s", (score, level) => expect(riskLevel(score)).toBe(level)
  );
});

describe("validateRiskAssessment", () => {
  it("accepts complete non-lab inputs", () => {
    expect(validateRiskAssessment(valid)).toMatchObject({ ok: true });
  });

  it("does not accept an age outside the tool criteria", () => {
    expect(validateRiskAssessment({ ...valid, age: 71 })).toEqual({ ok: false, error: "ineligible_age" });
  });

  it("requires the measurements for the selected mode", () => {
    expect(validateRiskAssessment({ ...valid, waist: undefined })).toEqual({ ok: false, error: "invalid_body_measurements" });
    expect(validateRiskAssessment({ ...valid, mode: "lab", totalCholesterol: undefined })).toEqual({ ok: false, error: "invalid_total_cholesterol" });
  });

  it("requires explicit consent", () => {
    expect(validateRiskAssessment({ ...valid, consent: false })).toEqual({ ok: false, error: "consent_required" });
  });

  it("rejects existing cardiovascular conditions and uncertain history", () => {
    expect(validateRiskAssessment({ ...valid, cvd: "yes" })).toEqual({ ok: false, error: "ineligible_history" });
    expect(validateRiskAssessment({ ...valid, rhythm: "unsure" })).toEqual({ ok: false, error: "ineligible_history" });
  });
});
