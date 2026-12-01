import { createHash } from "node:crypto";

export type RichMenuKind = "default" | "patient" | "volunteer" | "multi";

export type RichMenuAction =
  | { type: "uri"; uri: string }
  | { type: "postback"; data: string };

export type RichMenuArea = {
  bounds: { x: number; y: number; width: number; height: number };
  action: RichMenuAction;
};

export type RichMenuSpec = {
  kind: RichMenuKind;
  name: string;
  chatBarText: string;
  areas: RichMenuArea[];
};

export type RichMenuDeps = {
  channelAccessToken: string;
  fetchImpl?: typeof fetch;
  contentType?: "image/png" | "image/jpeg";
};

export type ProvisionReport = {
  menus: Array<{ kind: RichMenuKind; id: string; created: boolean; reused: boolean }>;
  defaultMenuId: string | null;
};

const LINE_API = "https://api.line.me/v2/bot";

export function selectRichMenuKind(roles: Array<"patient" | "volunteer">): RichMenuKind {
  const hasPatient = roles.includes("patient");
  const hasVolunteer = roles.includes("volunteer");
  if (hasPatient && hasVolunteer) return "multi";
  if (hasVolunteer) return "volunteer";
  if (hasPatient) return "patient";
  return "default";
}

export function getRichMenuIds(): Record<RichMenuKind, string | null> {
  return {
    default: process.env.LINE_RICH_MENU_DEFAULT_ID?.trim() || null,
    patient: process.env.LINE_RICH_MENU_PATIENT_ID?.trim() || null,
    volunteer: process.env.LINE_RICH_MENU_VOLUNTEER_ID?.trim() || null,
    multi: process.env.LINE_RICH_MENU_MULTIROLE_ID?.trim() || null
  };
}

function liffUrl(destination: string) {
  const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
  if (!liffId) throw new Error("NEXT_PUBLIC_LIFF_ID is required for rich menu links");
  const query = new URLSearchParams({ destination });
  return `https://liff.line.me/${liffId}?${query.toString()}`;
}

export function buildRichMenuSpecs(): RichMenuSpec[] {
  const layouts: Record<RichMenuKind, { columns: number; destinations: string[] }> = {
    default: { columns: 1, destinations: ["link"] },
    patient: { columns: 2, destinations: ["appointments", "risk-assessment"] },
    volunteer: { columns: 2, destinations: ["volunteer", "volunteer/history"] },
    multi: { columns: 1, destinations: ["context"] }
  };
  return (Object.keys(layouts) as RichMenuKind[]).map((kind) => {
    const { columns, destinations } = layouts[kind];
    const width = 2500 / columns;
    const height = 1686 / (destinations.length / columns);
    return {
      kind,
      name: `smart-saklo-${kind}`,
      chatBarText: kind === "default" ? "เริ่มต้นใช้งาน" : "smart saklo",
      areas: destinations.map((destination, index) => ({
        bounds: { x: (index % columns) * width, y: Math.floor(index / columns) * height, width, height },
        action: { type: "uri", uri: liffUrl(destination) }
      }))
    };
  });
}

function authorized(token: string) {
  return { authorization: `Bearer ${token}`, "content-type": "application/json" };
}

/**
 * Includes the menu definition in its name so changes to actions are published,
 * while identical definitions can be safely reused.
 */
export async function provisionRichMenus(
  specs: RichMenuSpec[],
  deps: RichMenuDeps
): Promise<ProvisionReport> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const listResponse = await fetchImpl(`${LINE_API}/richmenu/list`, { headers: authorized(deps.channelAccessToken) });
  if (!listResponse.ok) throw new Error(`LINE list rich menus failed: ${listResponse.status}`);
  const list = (await listResponse.json()) as { richmenus?: Array<{ richMenuId: string; name?: string }> };
  const byName = new Map((list.richmenus ?? []).map((menu) => [menu.name, menu.richMenuId]));

  const report: ProvisionReport = { menus: [], defaultMenuId: null };

  for (const spec of specs) {
    const name = richMenuVersionName(spec);
    let id = byName.get(name);
    let created = false;
    let reused = false;
    if (id) {
      reused = true;
    } else {
      const createResponse = await fetchImpl(`${LINE_API}/richmenu`, {
        method: "POST",
        headers: authorized(deps.channelAccessToken),
        body: JSON.stringify({
          size: { width: 2500, height: 1686 },
          selected: spec.kind === "default",
          name,
          chatBarText: spec.chatBarText,
          areas: spec.areas
        })
      });
      if (!createResponse.ok) throw new Error(`LINE create rich menu failed for ${spec.kind}: ${createResponse.status}`);
      const createdMenu = (await createResponse.json()) as { richMenuId: string };
      id = createdMenu.richMenuId;
      created = true;
    }
    report.menus.push({ kind: spec.kind, id, created, reused });
    if (spec.kind === "default") report.defaultMenuId = id;
  }

  return report;
}

export function richMenuVersionName(spec: RichMenuSpec): string {
  const hash = createHash("sha256").update(JSON.stringify({ chatBarText: spec.chatBarText, areas: spec.areas })).digest("hex").slice(0, 10);
  return `${spec.name}-${hash}`;
}

export async function resolveRichMenuId(kind: RichMenuKind, deps: RichMenuDeps): Promise<string | null> {
  if (process.env.NEXT_PUBLIC_LIFF_ID?.trim()) {
    const spec = buildRichMenuSpecs().find((item) => item.kind === kind)!;
    const response = await (deps.fetchImpl ?? fetch)(`${LINE_API}/richmenu/list`, { headers: authorized(deps.channelAccessToken) });
    if (!response.ok) throw new Error(`LINE list rich menus failed: ${response.status}`);
    const body = await response.json() as { richmenus?: Array<{ richMenuId: string; name: string }> };
    const menu = body.richmenus?.find((item) => item.name === richMenuVersionName(spec));
    if (menu) return menu.richMenuId;
  }
  return getRichMenuIds()[kind];
}

export async function linkRichMenuToUser(
  userId: string,
  richMenuId: string,
  deps: RichMenuDeps
): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const response = await fetchImpl(`${LINE_API}/user/${encodeURIComponent(userId)}/richmenu/${encodeURIComponent(richMenuId)}`, {
    method: "POST",
    headers: authorized(deps.channelAccessToken)
  });
  return response.ok;
}

export async function setDefaultRichMenu(richMenuId: string, deps: RichMenuDeps): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const response = await fetchImpl(`${LINE_API}/user/all/richmenu/${encodeURIComponent(richMenuId)}`, {
    method: "POST",
    headers: authorized(deps.channelAccessToken)
  });
  return response.ok;
}

export async function uploadRichMenuImage(richMenuId: string, image: Uint8Array, deps: RichMenuDeps): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  // LINE serves binary rich-menu content from api-data.line.me, not api.line.me.
  const url = `https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { authorization: `Bearer ${deps.channelAccessToken}`, "content-type": deps.contentType ?? "image/png" },
    body: image as BodyInit
  });
  if (response.ok) return true;
  if (response.status !== 400) return false;
  // LINE refuses to overwrite an image. A previous run may have uploaded it.
  const existing = await fetchImpl(url, { headers: { authorization: `Bearer ${deps.channelAccessToken}` } });
  return existing.ok && Buffer.from(await existing.arrayBuffer()).equals(Buffer.from(image));
}

export async function unlinkRichMenuFromUser(userId: string, deps: RichMenuDeps): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const response = await fetchImpl(`${LINE_API}/user/${encodeURIComponent(userId)}/richmenu`, {
    method: "DELETE",
    headers: authorized(deps.channelAccessToken)
  });
  return response.ok;
}
