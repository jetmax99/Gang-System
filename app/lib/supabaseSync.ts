import type {
  AccountSettings,
  CheckInRecord,
  GangBackupPayload,
  LeaveRecord,
  Member,
  RaidLogRecord,
  ResourceImportLog,
  ResourceItem,
  ResourceWithdrawalRequest,
} from "./storage";

export type SupabaseConfig = {
  enabled: boolean;
  url: string;
  anonKey: string;
  roomId: string;
};

const CONFIG_KEY = "gang_dashboard_supabase_config_v1";

export function loadSupabaseConfig(): SupabaseConfig {
  const envUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const envAnon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const envRoom = (process.env.NEXT_PUBLIC_SUPABASE_ROOM_ID ?? "default-gang").trim() || "default-gang";
  const fallback: SupabaseConfig = {
    enabled: Boolean(envUrl && envAnon),
    url: envUrl,
    anonKey: envAnon,
    roomId: envRoom,
  };

  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<SupabaseConfig>;
    const merged: SupabaseConfig = {
      enabled: saved.enabled ?? fallback.enabled,
      url: (saved.url ?? "").trim() || fallback.url,
      anonKey: (saved.anonKey ?? "").trim() || fallback.anonKey,
      roomId: (saved.roomId ?? "").trim() || fallback.roomId,
    };
    if (merged.url && merged.anonKey && saved.enabled === undefined) {
      merged.enabled = true;
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function saveSupabaseConfig(config: SupabaseConfig) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

function buildHeaders(anonKey: string) {
  return {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=representation",
  };
}

export async function uploadEvidenceToSupabase(
  config: SupabaseConfig,
  folder: "checkin" | "raids",
  dataUrl: string,
  fileName: string
): Promise<string> {
  if (!config.url.trim() || !config.anonKey.trim()) {
    throw new Error("ต้องตั้งค่า Supabase URL และ Anon Key ก่อนจึงจะอัปโหลดรูปขึ้นหลังบ้านได้ครับ");
  }

  const baseUrl = config.url.replace(/\/+$/, "");
  const resBlob = await fetch(dataUrl);
  const blob = await resBlob.blob();
  const room = (config.roomId || "default-gang").replace(/[^a-zA-Z0-9_-]/g, "-");
  const safeName = `${folder}/${room}/${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  const endpoint = `${baseUrl}/storage/v1/object/gang-evidence/${encodeURI(safeName)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      "Content-Type": blob.type || "image/jpeg",
      "x-upsert": "true",
    },
    body: blob,
  });

  if (!res.ok) {
    throw new Error(`อัปโหลดรูปไม่สำเร็จ (${res.status}): ${await res.text()}`);
  }

  return `${baseUrl}/storage/v1/object/public/gang-evidence/${encodeURI(safeName)}`;
}

export async function pushToSupabase(
  config: SupabaseConfig,
  account: AccountSettings,
  members: Member[],
  checkIns: CheckInRecord[] = [],
  raidLogs: RaidLogRecord[] = [],
  leaveLogs: LeaveRecord[] = [],
  resources: ResourceItem[] = [],
  resourceLogs: ResourceImportLog[] = [],
  resourceRequests: ResourceWithdrawalRequest[] = []
) {
  const baseUrl = config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/gang_backups?on_conflict=room_id`;

  const cleanCheckIns = checkIns.map(({ evidenceDataUrl: _drop, ...rest }) => rest);
  const cleanRaids = raidLogs.map(({ evidenceDataUrl: _drop, ...rest }) => rest);

  const body = [
    {
      room_id: (config.roomId || "default-gang").trim().toLowerCase() || "default-gang",
      payload: {
        version: 2,
        exportedAt: new Date().toISOString(),
        account,
        members,
        checkIns: cleanCheckIns,
        raidLogs: cleanRaids,
        leaveLogs,
        resources,
        resourceLogs,
        resourceRequests
      } satisfies GangBackupPayload,
      updated_at: new Date().toISOString(),
    },
  ];

  const res = await fetch(endpoint, {
    method: "POST",
    headers: buildHeaders(config.anonKey),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Push ไม่สำเร็จ (${res.status}): ${errText}`);
  }
}

export async function pullFromSupabase(
  config: SupabaseConfig
): Promise<GangBackupPayload | null> {
  const baseUrl = config.url.replace(/\/+$/, "");
  const roomId = encodeURIComponent((config.roomId || "default-gang").trim().toLowerCase() || "default-gang");
  const endpoint = `${baseUrl}/rest/v1/gang_backups?room_id=eq.${roomId}&select=payload,updated_at`;

  const res = await fetch(endpoint, {
    method: "GET",
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Pull ไม่สำเร็จ (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{ payload?: GangBackupPayload }>;
  const raw = rows[0]?.payload;
  if (!raw) return null;

  return {
    version: 2,
    exportedAt: raw.exportedAt ?? new Date().toISOString(),
    account: raw.account,
    members: Array.isArray(raw.members) ? raw.members : [],
    checkIns: Array.isArray(raw.checkIns) ? raw.checkIns : [],
    raidLogs: Array.isArray(raw.raidLogs) ? raw.raidLogs : [],
    leaveLogs: Array.isArray(raw.leaveLogs) ? raw.leaveLogs : [],
    resources: Array.isArray(raw.resources) ? raw.resources : [],
    resourceLogs: Array.isArray(raw.resourceLogs) ? raw.resourceLogs : [],
    resourceRequests: Array.isArray(raw.resourceRequests) ? (raw.resourceRequests as ResourceWithdrawalRequest[]) : [],
  };
}