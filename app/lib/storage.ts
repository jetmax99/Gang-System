export type Member = {
  id: number;
  name: string;
  nickname: string;
  role: "ตัวจริง" | "ตัวสำรอง";
  position: string;
  status: "Online" | "Offline" | "Leave";
  dailyHours: number;
  weeklyHours: number;
  monthlyHours: number;
  pinHash?: string;
  accountRole?: "Admin" | "User";
  discordId?: string;
  discordUsername?: string;
  avatarUrl?: string;
};

export type AccountSettings = {
  gangPrefix: string;
  gangHighlight: string;
  hqTitle: string;
  systemSubtitle: string;
  maxMembers: number;
  adminName: string;
  discordTag: string;
  note: string;
};

export type UserRole = "Admin" | "User";

export type UserSession = {
  role: UserRole;
  memberId?: number;
  displayName: string;
  authenticated?: boolean;
};

export type CheckInRecord = {
  id: string;
  memberId: number;
  date: string;
  session: "20.30" | "23.30";
  evidenceDataUrl?: string;
  evidenceUrl?: string;
  evidenceName?: string;
  note?: string;
  createdAt: string;
};

export type RaidLogRecord = {
  id: string;
  type: "Airdrop" | "งัดร้าน" | "งัดธนาคาร" | "งัดร้านปืน";
  date: string;
  result: "ชนะ" | "แพ้" | "ถอนตัว";
  participantIds: number[];
  lootNote: string;
  scoreboardNote?: string;
  evidenceDataUrl?: string;
  evidenceUrl?: string;
  evidenceName?: string;
  createdAt: string;
};

export type LeaveRecord = {
  id: string;
  memberId?: number;
  memberName: string;
  days: number;
  note: string;
  startDate: string;
  createdAt: string;
};

export type ResourceItem = {
  id: string;
  name: string;
  category: "อาวุธ" | "ยา" | "เงิน" | "ของฟาร์ม" | "อื่นๆ";
  quantity: number;
  unit: string;
  updatedAt: string;
};

export type ResourceImportLog = {
  id: string;
  sourceName: string;
  rawText: string;
  addedCount: number;
  createdAt: string;
};

export type ResourceWithdrawalRequest = {
  id: string;
  resourceId: string;
  resourceName: string;
  category: ResourceItem["category"];
  quantity: number;
  note?: string;
  requestedBy: string;
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
  reviewedAt?: string;
};

export type GangBackupPayload = {
  version: 2;
  exportedAt: string;
  account: AccountSettings;
  members: Member[];
  checkIns: CheckInRecord[];
  raidLogs: RaidLogRecord[];
  leaveLogs: LeaveRecord[];
  resources: ResourceItem[];
  resourceLogs: ResourceImportLog[];
  resourceRequests?: ResourceWithdrawalRequest[];
};

const ADMIN_ALLOWLIST = ["semi gardos", "hunter ghost"];

export function normalizeCityName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function resolveAccountRoleByName(name: string): UserRole {
  return ADMIN_ALLOWLIST.includes(normalizeCityName(name)) ? "Admin" : "User";
}

export async function hashPin4(pin: string, saltName: string): Promise<string> {
  const cleanPin = pin.trim();
  const input = `${normalizeCityName(saltName)}::${cleanPin}`;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

const KEYS = {
  members: "gang_dashboard_members_v1",
  account: "gang_dashboard_account_v1",
  checkIns: "gang_dashboard_checkins_v1",
  raidLogs: "gang_dashboard_raids_v1",
  leaveLogs: "gang_dashboard_leaves_v1",
  resources: "gang_dashboard_resources_v1",
  resourceLogs: "gang_dashboard_resource_logs_v1",
  resourceRequests: "gang_dashboard_resource_requests_v1",
  session: "gang_dashboard_session_v1",
};

export function loadUserSession(): UserSession {
  if (typeof window === "undefined") {
    return { role: "User", displayName: "Guest", authenticated: false };
  }
  try {
    const raw = window.localStorage.getItem(KEYS.session);
    if (!raw) return { role: "User", displayName: "Guest", authenticated: false };
    return {
      role: "User",
      displayName: "Guest",
      authenticated: false,
      ...(JSON.parse(raw) as Partial<UserSession>),
    };
  } catch {
    return { role: "User", displayName: "Guest", authenticated: false };
  }
}

export function saveUserSession(session: UserSession) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEYS.session, JSON.stringify(session));
}

function normalizeSessionSlot(val: unknown): CheckInRecord["session"] {
  if (val === "23.30" || val === "ดึก") return "23.30";
  return "20.30";
}

function stripCheckInBase64(items: CheckInRecord[]): CheckInRecord[] {
  return items.map(({ evidenceDataUrl: _drop, ...rest }) => rest);
}

function stripRaidBase64(items: RaidLogRecord[]): RaidLogRecord[] {
  return items.map(({ evidenceDataUrl: _drop, ...rest }) => rest);
}

function normalizeCheckIns(raw: unknown): CheckInRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(r.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      memberId: Number(r.memberId ?? 0),
      date: String(r.date ?? ""),
      session: normalizeSessionSlot(r.session),
      evidenceUrl: typeof r.evidenceUrl === "string" ? r.evidenceUrl : undefined,
      evidenceName: typeof r.evidenceName === "string" ? r.evidenceName : undefined,
      note: typeof r.note === "string" ? r.note : undefined,
      createdAt: String(r.createdAt ?? new Date().toISOString()),
    };
  });
}

function normalizeRaidLogs(raw: unknown): RaidLogRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const rawType = String(r.type ?? "งัดร้าน");
    const type: RaidLogRecord["type"] =
      rawType === "Airdrop" ||
      rawType === "งัดร้าน" ||
      rawType === "งัดธนาคาร" ||
      rawType === "งัดร้านปืน"
        ? rawType
        : "งัดร้าน";
    const rawResult = String(r.result ?? "ชนะ");
    const result: RaidLogRecord["result"] =
      rawResult === "ชนะ" || rawResult === "แพ้" || rawResult === "ถอนตัว"
        ? rawResult
        : "ชนะ";
    return {
      id: String(r.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      type,
      date: String(r.date ?? ""),
      result,
      participantIds: Array.isArray(r.participantIds)
        ? r.participantIds.map((x) => Number(x)).filter((n) => !Number.isNaN(n))
        : [],
      lootNote: String(r.lootNote ?? ""),
      scoreboardNote: typeof r.scoreboardNote === "string" ? r.scoreboardNote : undefined,
      evidenceUrl: typeof r.evidenceUrl === "string" ? r.evidenceUrl : undefined,
      evidenceName: typeof r.evidenceName === "string" ? r.evidenceName : undefined,
      createdAt: String(r.createdAt ?? new Date().toISOString()),
    };
  });
}

function normalizeLeaveLogs(raw: unknown): LeaveRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(r.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      memberId: typeof r.memberId === "number" ? r.memberId : undefined,
      memberName: String(r.memberName ?? ""),
      days: Math.max(1, Number(r.days ?? 1) || 1),
      note: String(r.note ?? "-"),
      startDate: String(r.startDate ?? new Date().toISOString().slice(0, 10)),
      createdAt: String(r.createdAt ?? new Date().toISOString()),
    };
  });
}

function normalizeResources(raw: unknown): ResourceItem[] {
  if (!Array.isArray(raw)) return [];
  const validCategories: ResourceItem["category"][] = [
    "อาวุธ",
    "ยา",
    "เงิน",
    "ของฟาร์ม",
    "อื่นๆ",
  ];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const cat = validCategories.includes(r.category as ResourceItem["category"])
      ? (r.category as ResourceItem["category"])
      : "อื่นๆ";
    return {
      id: String(r.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      name: String(r.name ?? ""),
      category: cat,
      quantity: Math.max(0, Number(r.quantity ?? 0) || 0),
      unit: String(r.unit ?? "ชิ้น"),
      updatedAt: String(r.updatedAt ?? new Date().toISOString()),
    };
  });
}

function normalizeResourceLogs(raw: unknown): ResourceImportLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      id: String(r.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      sourceName: String(r.sourceName ?? "OCR"),
      rawText: String(r.rawText ?? ""),
      addedCount: Math.max(0, Number(r.addedCount ?? 0) || 0),
      createdAt: String(r.createdAt ?? new Date().toISOString()),
    };
  });
}

function normalizeMembers(raw: unknown): Member[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const name = String(r.name ?? "");
    return {
      id: Number(r.id ?? Date.now()),
      name,
      nickname: String(r.nickname ?? "-"),
      role: r.role === "ตัวสำรอง" ? "ตัวสำรอง" : "ตัวจริง",
      position: String(r.position ?? "Member"),
      status:
        r.status === "Online" || r.status === "Leave" ? r.status : "Offline",
      dailyHours: Number(r.dailyHours ?? 0) || 0,
      weeklyHours: Number(r.weeklyHours ?? 0) || 0,
      monthlyHours: Number(r.monthlyHours ?? 0) || 0,
      pinHash: typeof r.pinHash === "string" ? r.pinHash : undefined,
      accountRole: resolveAccountRoleByName(name),
    };
  });
}

export function loadLocalData(defaultAccount: AccountSettings): {
  members: Member[];
  account: AccountSettings;
  checkIns: CheckInRecord[];
  raidLogs: RaidLogRecord[];
  leaveLogs: LeaveRecord[];
  resources: ResourceItem[];
  resourceLogs: ResourceImportLog[];
  resourceRequests: ResourceWithdrawalRequest[];
} {
  if (typeof window === "undefined") {
    return {
      members: [],
      account: defaultAccount,
      checkIns: [],
      raidLogs: [],
      leaveLogs: [],
      resources: [],
      resourceLogs: [],
      resourceRequests: [],
    };
  }

  try {
    const rawMembers = window.localStorage.getItem(KEYS.members);
    const rawAccount = window.localStorage.getItem(KEYS.account);
    const rawCheckIns = window.localStorage.getItem(KEYS.checkIns);
    const rawRaidLogs = window.localStorage.getItem(KEYS.raidLogs);
    const rawLeaveLogs = window.localStorage.getItem(KEYS.leaveLogs);
    const rawResources = window.localStorage.getItem(KEYS.resources);
    const rawResourceLogs = window.localStorage.getItem(KEYS.resourceLogs);
    const rawResourceRequests = window.localStorage.getItem(KEYS.resourceRequests);

    const members = rawMembers ? normalizeMembers(JSON.parse(rawMembers)) : [];
    const account = rawAccount
      ? { ...defaultAccount, ...(JSON.parse(rawAccount) as Partial<AccountSettings>) }
      : defaultAccount;
    const checkIns = rawCheckIns ? normalizeCheckIns(JSON.parse(rawCheckIns)) : [];
    const raidLogs = rawRaidLogs ? normalizeRaidLogs(JSON.parse(rawRaidLogs)) : [];
    const leaveLogs = rawLeaveLogs ? normalizeLeaveLogs(JSON.parse(rawLeaveLogs)) : [];
    const resources = rawResources ? normalizeResources(JSON.parse(rawResources)) : [];
    const resourceLogs = rawResourceLogs ? normalizeResourceLogs(JSON.parse(rawResourceLogs)) : [];
    let parsedRequests: unknown = [];
    if (rawResourceRequests) {
      try {
        parsedRequests = JSON.parse(rawResourceRequests);
      } catch {
        parsedRequests = [];
      }
    }
    const resourceRequests = Array.isArray(parsedRequests)
      ? (parsedRequests as ResourceWithdrawalRequest[])
      : [];

    return {
      members,
      account,
      checkIns,
      raidLogs,
      leaveLogs,
      resources,
      resourceLogs,
      resourceRequests,
    };
  } catch {
    return {
      members: [],
      account: defaultAccount,
      checkIns: [],
      raidLogs: [],
      leaveLogs: [],
      resources: [],
      resourceLogs: [],
      resourceRequests: [],
    };
  }
}

export function saveLocalData(
  members: Member[],
  account: AccountSettings,
  checkIns: CheckInRecord[] = [],
  raidLogs: RaidLogRecord[] = [],
  leaveLogs: LeaveRecord[] = [],
  resources: ResourceItem[] = [],
  resourceLogs: ResourceImportLog[] = [],
  resourceRequests: ResourceWithdrawalRequest[] = []
) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEYS.members, JSON.stringify(members));
  window.localStorage.setItem(KEYS.account, JSON.stringify(account));
  window.localStorage.setItem(KEYS.checkIns, JSON.stringify(stripCheckInBase64(checkIns)));
  window.localStorage.setItem(KEYS.raidLogs, JSON.stringify(stripRaidBase64(raidLogs)));
  window.localStorage.setItem(KEYS.leaveLogs, JSON.stringify(leaveLogs));
  window.localStorage.setItem(KEYS.resources, JSON.stringify(resources));
  window.localStorage.setItem(KEYS.resourceLogs, JSON.stringify(resourceLogs));
  window.localStorage.setItem(KEYS.resourceRequests, JSON.stringify(resourceRequests));
}

export function clearLocalData() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEYS.members);
  window.localStorage.removeItem(KEYS.account);
  window.localStorage.removeItem(KEYS.checkIns);
  window.localStorage.removeItem(KEYS.raidLogs);
  window.localStorage.removeItem(KEYS.leaveLogs);
  window.localStorage.removeItem(KEYS.resources);
  window.localStorage.removeItem(KEYS.resourceLogs);
}

export function downloadBackupJson(
  account: AccountSettings,
  members: Member[],
  checkIns: CheckInRecord[] = [],
  raidLogs: RaidLogRecord[] = [],
  leaveLogs: LeaveRecord[] = [],
  resources: ResourceItem[] = [],
  resourceLogs: ResourceImportLog[] = [],
  resourceRequests: ResourceWithdrawalRequest[] = []
) {
  const payload: GangBackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    account,
    members,
    checkIns: stripCheckInBase64(checkIns),
    raidLogs: stripRaidBase64(raidLogs),
    leaveLogs,
    resources,
    resourceLogs,
    resourceRequests,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.download = `gang-backup-${dateStr}.json`;
  link.click();

  URL.revokeObjectURL(url);
}

export async function parseBackupJsonFile(file: File): Promise<GangBackupPayload> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<GangBackupPayload>;

  if (!parsed || !Array.isArray(parsed.members) || !parsed.account) {
    throw new Error("รูปแบบไฟล์สำรองไม่ถูกต้อง");
  }

  return {
    version: 2,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    account: parsed.account as AccountSettings,
    members: normalizeMembers(parsed.members),
    checkIns: normalizeCheckIns(parsed.checkIns),
    raidLogs: normalizeRaidLogs(parsed.raidLogs),
    leaveLogs: normalizeLeaveLogs(parsed.leaveLogs),
    resources: normalizeResources(parsed.resources),
    resourceLogs: normalizeResourceLogs(parsed.resourceLogs),
  };
}

export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  quality = 0.8
): Promise<{ dataUrl: string; fileName: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("อ่านไฟล์รูปไม่สำเร็จ"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("โหลดรูปไม่สำเร็จ"));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxWidth / Math.max(1, img.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl, fileName: file.name };
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return {
    dataUrl: canvas.toDataURL("image/jpeg", quality),
    fileName: file.name.replace(/\.[^.]+$/, ".jpg"),
  };
}
