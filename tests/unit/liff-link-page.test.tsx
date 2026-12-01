import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ restore: vi.fn(), scan: vi.fn() }));
vi.mock("@/lib/liff-client", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/liff-client")>(),
  restoreLiffSession: mocks.restore,
  scanLiffCode: mocks.scan
}));
import LiffLinkPage from "@/app/liff/link/page";
import { LiffSessionError } from "@/lib/liff-client";
beforeEach(() => { vi.clearAllMocks(); window.history.replaceState({}, "", "/liff/link"); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("linking screen", () => {
  it("automatically activates the only linked role", async () => {
    const fetchContext = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchContext);
    mocks.restore.mockResolvedValue([{ linkId: "v1", role: "volunteer" }]);
    render(<LiffLinkPage />);
    await waitFor(() => expect(fetchContext).toHaveBeenCalledWith("/api/line/me/context", expect.objectContaining({
      method: "POST", body: JSON.stringify({ linkId: "v1", role: "volunteer" })
    })));
    expect(screen.queryByRole("textbox", { name: "รหัสเชื่อมบัญชี" })).toBeNull();
    expect(screen.queryByRole("button", { name: "ยินยอมและผูกบัญชี" })).toBeNull();
  });
  it("automatically selects the patient role for the risk assessment destination", async () => {
    window.history.replaceState({}, "", "/liff/link?destination=risk-assessment");
    const fetchContext = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchContext);
    const patient = { linkId: "p1", role: "patient" };
    mocks.restore.mockResolvedValue([{ linkId: "v1", role: "volunteer" }, patient]);
    render(<LiffLinkPage />);
    await waitFor(() => expect(fetchContext).toHaveBeenCalledWith("/api/line/me/context", expect.objectContaining({
      method: "POST", body: JSON.stringify(patient)
    })));
  });
  it("shows the code entry only for an identity that has not been linked", async () => {
    mocks.restore.mockRejectedValue(new LiffSessionError("account_not_linked"));
    render(<LiffLinkPage />);
    expect(await screen.findByRole("textbox", { name: "รหัสเชื่อมบัญชี" })).toBeTruthy();
  });
  it("opens the scanner from the start menu and presents consent for the scanned invite", async () => {
    window.history.replaceState({}, "", "/liff/link?destination=link");
    mocks.restore.mockRejectedValue(new LiffSessionError("account_not_linked"));
    mocks.scan.mockResolvedValue(`${window.location.origin}/liff/link?code=3K7PQW`);
    render(<LiffLinkPage />);
    expect(await screen.findByRole("button", { name: "ยินยอมและผูกบัญชี" })).toBeTruthy();
    expect(mocks.scan).toHaveBeenCalledTimes(1);
  });
  it("keeps manual entry available when scanning fails", async () => {
    window.history.replaceState({}, "", "/liff/link?destination=link");
    mocks.restore.mockRejectedValue(new LiffSessionError("account_not_linked"));
    mocks.scan.mockRejectedValue(new Error("camera unavailable"));
    render(<LiffLinkPage />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "รหัสเชื่อมบัญชี" })).toBeTruthy();
  });
  it("does not offer linking when authentication is unavailable", async () => {
    mocks.restore.mockRejectedValue(new LiffSessionError("session_not_configured"));
    render(<LiffLinkPage />);
    await screen.findByText("ระบบยืนยันตัวตนยังไม่พร้อม กรุณาแจ้งเจ้าหน้าที่");
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
