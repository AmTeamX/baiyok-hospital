import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requirePatient: vi.fn(), supabase: { from: vi.fn() } }));
vi.mock("@/lib/line/patient-auth", () => ({ requirePatient: mocks.requirePatient, patientAuthStatus: () => 401 }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => mocks.supabase) }));

import { POST } from "@/app/api/patient/me/appointments/[id]/acknowledge/route";

type Result = { data: unknown; error: unknown };
function builder(result: Result) {
  const b: Record<string, unknown> = {};
  for (const method of ["select", "eq", "maybeSingle", "upsert"]) b[method] = vi.fn(() => b);
  b.then = (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve);
  return b;
}

beforeEach(() => vi.clearAllMocks());

describe("POST appointment acknowledge", () => {
  it("records acknowledgement without claiming attendance", async () => {
    mocks.requirePatient.mockResolvedValue({ ok: true, identity: { patientId: "p1" } });
    mocks.supabase.from
      .mockReturnValueOnce(builder({ data: { id: "11111111-1111-4111-8111-111111111111" }, error: null }))
      .mockReturnValueOnce(builder({ data: null, error: null }));
    const response = await POST(new Request("http://localhost"), { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ acknowledged: true, attendanceVerified: false });
    expect(mocks.supabase.from).toHaveBeenCalledWith("appointment_events");
  });

  it("does not acknowledge an appointment belonging to someone else", async () => {
    mocks.requirePatient.mockResolvedValue({ ok: true, identity: { patientId: "p1" } });
    mocks.supabase.from.mockReturnValue(builder({ data: null, error: null }));
    const response = await POST(new Request("http://localhost"), { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) });
    expect(response.status).toBe(404);
  });
});
