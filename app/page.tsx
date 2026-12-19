"use client";
import { fetchMembersFromCloud, subscribeMembersLive } from "./lib/membersSync";

import React, { useEffect, useRef, useState } from "react";
import {
  Users,
  CheckSquare,
  CalendarOff,
  Package,
  Crosshair,
  BarChart3,
  UserCog,
  ChevronRight,
  Shield,
  Clock,
  Activity,
  Plus,
  Minus,
  Trash2,
  X,
  RotateCcw,
  Download,
  Upload,
  CloudUpload,
  CloudDownload,
  Database,
  LogIn,
  LogOut,
} from "lucide-react";
import {
  type AccountSettings,
  type CheckInRecord,
  type LeaveRecord,
  type Member,
  type RaidLogRecord,
  type ResourceImportLog,
  type ResourceItem,
  type UserSession,
  clearLocalData,
  downloadBackupJson,
  hashPin4,
  loadLocalData,
  loadUserSession,
  normalizeCityName,
  parseBackupJsonFile,
  resolveAccountRoleByName,
  saveLocalData,
  saveUserSession,
} from "./lib/storage";
import {
  type SupabaseConfig,
  loadSupabaseConfig,
  pullFromSupabase,
  pushToSupabase,
  saveSupabaseConfig,
} from "./lib/supabaseSync";
import {
  AttendanceSummaryDashboard,
  CheckInRoom,
  RaidEvidenceRoom,
  type MonthlyArchiveRecord,
} from "./components/EvidenceModules";
import { deleteMonthRecordsFromSupabase, fetchMonthlyArchivesFromSupabase, upsertMonthlyArchiveToSupabase } from "./lib/archiveSync";
import { LeaveRoom } from "./components/LeaveRoom";
import { ResourceRoom } from "./components/ResourceRoom";

type MemberForm = {
  name: string;
  nickname: string;
  role: "à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡" | "à¸•à¸±à¸§à¸ªà¸³à¸£à¸­à¸‡";
  position: string;
  pin: string;
};

const INITIAL_FORM: MemberForm = {
  name: "",
  nickname: "",
  role: "à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡",
  position: "",
  pin: "",
};

const DEFAULT_ACCOUNT: AccountSettings = {
  gangPrefix: "FIVEM",
  gangHighlight: "GANG",
  hqTitle: "GANG HQ",
  systemSubtitle: "FiveM Gang System v1.0",
  maxMembers: 25,
  adminName: "Boss",
  discordTag: "",
  note: "",
};

const MENU_ITEMS = [
  { id: "members", label: "à¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­", icon: Users },
  { id: "checkin", label: "à¹€à¸Šà¹‡à¸„à¸Šà¸·à¹ˆà¸­", icon: CheckSquare },
  { id: "leave", label: "à¸«à¹‰à¸­à¸‡à¹à¸ˆà¹‰à¸‡à¸¥à¸²", icon: CalendarOff },
  { id: "resources", label: "à¸—à¸£à¸±à¸žà¸¢à¸²à¸à¸£", icon: Package },
  { id: "airdrop", label: "Dashboard Airdrop & à¸‡à¸±à¸”à¸£à¹‰à¸²à¸™", icon: Crosshair },
  { id: "summary", label: "Dashboard à¸ªà¸£à¸¸à¸›", icon: BarChart3 },
  { id: "account", label: "à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸šà¸±à¸à¸Šà¸µ", icon: UserCog },
];

export default function GangDashboard() {
  const [monthlyArchives, setMonthlyArchives] = useState<MonthlyArchiveRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("gang_monthly_archives_v1");
      return raw ? (JSON.parse(raw) as MonthlyArchiveRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("gang_monthly_archives_v1", JSON.stringify(monthlyArchives));
    } catch {}
  }, [monthlyArchives]);
  const [hasStarted, setHasStarted] = useState(false);
  const [activeTab, setActiveTab] = useState("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [raidLogs, setRaidLogs] = useState<RaidLogRecord[]>([]);
  const [leaveLogs, setLeaveLogs] = useState<LeaveRecord[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [resourceLogs, setResourceLogs] = useState<ResourceImportLog[]>([]);
  const [session, setSession] = useState<UserSession>({
    role: "User",
    displayName: "Guest",
    authenticated: false,
  });
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginName, setLoginName] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [resetTarget, setResetTarget] = useState<Member | null>(null);
  const [resetPin, setResetPin] = useState("");
  const [formData, setFormData] = useState<MemberForm>(INITIAL_FORM);
  const [account, setAccount] = useState<AccountSettings>(DEFAULT_ACCOUNT);
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>({
    enabled: false,
    url: "",
    anonKey: "",
    roomId: "default-gang",
  });
  const [isHydrated, setIsHydrated] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

useEffect(() => {
  let active = true;
  const reload = async () => {
    const cloud = await fetchMembersFromCloud();
    if (!active || !cloud) return;
    setMembers((prev) => {
      const prevMap = new Map(prev.map((m) => [String(m.id), m]));
      return cloud.map((c) => {
        const local = prevMap.get(String(c.id));
        const roleVal = (c.role === "ตัวสำรอง" ? "ตัวสำรอง" : "ตัวจริง") as "ตัวจริง" | "ตัวสำรอง";
        return local
          ? ({ ...local, name: String(c.name ?? local.name), role: roleVal, status: c.is_online ? "Online" : "Offline" } as typeof local)
          : ({
              id: Number(c.id) || Date.now(),
              name: String(c.name ?? ""),
              nickname: "-",
              role: roleVal,
              position: String((c as Record<string, unknown>).position ?? (c as Record<string, unknown>).role ?? "Member"),
              status: c.is_online ? "Online" : "Offline",
              dailyHours: Number(c.daily_hours ?? 0),
              weeklyHours: Number(c.weekly_hours ?? 0),
              monthlyHours: Number(c.monthly_hours ?? 0),
            } as any);
      });
    });
  };
  reload();
  const unsub = subscribeMembersLive({
    onInsertOrUpdate: () => { if (active) void reload(); },
    onDelete: () => { if (active) void reload(); },
    onFallbackReload: reload,
  });
  return () => { active = false; unsub(); };
}, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isAuthenticated = Boolean(session.authenticated);
  const isAdmin = isAuthenticated && session.role === "Admin";
  const canUploadEvidence = isAuthenticated;
  const canRegisterMember = isAdmin || members.length === 0;

  useEffect(() => {
    const localData = loadLocalData(DEFAULT_ACCOUNT);
    const savedSupabase = loadSupabaseConfig();
    const savedSession = loadUserSession();

    setMembers(localData.members);
    setCheckIns(localData.checkIns);
    setRaidLogs(localData.raidLogs);
    setLeaveLogs(localData.leaveLogs);
    setResources(localData.resources);
    setResourceLogs(localData.resourceLogs);
    setSession(savedSession);
    setAccount({
      ...localData.account,
      maxMembers: Math.max(
        1,
        localData.account.maxMembers || DEFAULT_ACCOUNT.maxMembers,
        localData.members.length
      ),
    });
    setSupabaseConfig(savedSupabase);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    saveLocalData(members, account, checkIns, raidLogs, leaveLogs, resources, resourceLogs);
  }, [isHydrated, members, account, checkIns, raidLogs, leaveLogs, resources, resourceLogs]);

  useEffect(() => {
    if (!isHydrated) return;
    saveSupabaseConfig(supabaseConfig);
  }, [isHydrated, supabaseConfig]);

  useEffect(() => {
    if (!isHydrated) return;
    saveUserSession(session);
  }, [isHydrated, session]);

  const mainMembers = members.filter((m) => m.role === "ตัวจริง");
  const subMembers = members.filter((m) => m.role === "ตัวสำรอง");
  const onlineCount = members.filter((m) => m.status === "Online").length;
  const currentMenuLabel = MENU_ITEMS.find((m) => m.id === activeTab)?.label;

  const handleRegisterMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRegisterMember) return;

    const cityName = formData.name.trim().replace(/\s+/g, " ");
    const pin = formData.pin.trim();
    if (!cityName) return;

    if (!/^\d{4}$/.test(pin)) {
      alert("à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸ (à¸•à¸±à¸§à¹€à¸¥à¸‚ 0-9) à¸ªà¸³à¸«à¸£à¸±à¸šà¹€à¸‚à¹‰à¸²à¸£à¸«à¸±à¸ªà¸„à¸£à¸±à¸š");
      return;
    }

    if (members.some((m) => normalizeCityName(m.name) === normalizeCityName(cityName))) {
      alert("à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡à¸™à¸µà¹‰à¸¡à¸µà¹ƒà¸™à¸£à¸°à¸šà¸šà¹à¸¥à¹‰à¸§ à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¹ƒà¸Šà¹‰à¸‹à¹‰à¸³à¹„à¸”à¹‰à¸„à¸£à¸±à¸š");
      return;
    }

    if (members.length >= account.maxMembers) {
      alert(`à¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­à¸„à¸£à¸š ${account.maxMembers} à¸„à¸™à¹à¸¥à¹‰à¸§à¸„à¸£à¸±à¸š`);
      return;
    }

    const assignedRole = resolveAccountRoleByName(cityName);
    const pinHash = await hashPin4(pin, cityName);

    const newMember: Member = {
      id: Date.now(),
      name: cityName,
      nickname: formData.nickname.trim() || "-",
      role: (String(formData.role) === "ตัวสำรอง" ? "ตัวสำรอง" : "ตัวจริง") as "ตัวจริง" | "ตัวสำรอง",
      position: formData.position.trim() || (assignedRole === "Admin" ? "Admin" : "Member"),
      status: "Offline",
      dailyHours: 0,
      weeklyHours: 0,
      monthlyHours: 0,
      pinHash,
      accountRole: assignedRole,
    };

    setMembers((prev) => [...prev, newMember]);
    setSession({
      role: assignedRole,
      memberId: newMember.id,
      displayName: newMember.name,
      authenticated: true,
    });
    setFormData(INITIAL_FORM);
    setIsAddModalOpen(false);
    setStatusMessage({
      type: "success",
      text: `à¸¥à¸‡à¸—à¸°à¹€à¸šà¸µà¸¢à¸™ ${cityName} à¸ªà¸³à¹€à¸£à¹‡à¸ˆ (à¸ªà¸´à¸—à¸˜à¸´à¹Œ: ${assignedRole})`,
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cityName = loginName.trim();
    const pin = loginPin.trim();
    const found = members.find(
      (m) => normalizeCityName(m.name) === normalizeCityName(cityName)
    );

    if (!found) {
      setStatusMessage({ type: "error", text: "à¹„à¸¡à¹ˆà¸žà¸šà¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡à¸™à¸µà¹‰à¹ƒà¸™à¸£à¸°à¸šà¸š" });
      return;
    }

    if (!found.pinHash) {
      setStatusMessage({
        type: "error",
        text: "à¸šà¸±à¸à¸Šà¸µà¸™à¸µà¹‰à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸•à¸±à¹‰à¸‡à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸ à¹ƒà¸«à¹‰ Admin à¸¥à¸‡à¸—à¸°à¹€à¸šà¸µà¸¢à¸™à¹ƒà¸«à¸¡à¹ˆà¸„à¸£à¸±à¸š",
      });
      return;
    }

    const digest = await hashPin4(pin, found.name);
    if (digest !== found.pinHash) {
      setStatusMessage({ type: "error", text: "à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸à¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡" });
      return;
    }

    const resolvedRole = resolveAccountRoleByName(found.name);
    setSession({
      role: resolvedRole,
      memberId: found.id,
      displayName: found.name,
      authenticated: true,
    });
    setLoginName("");
    setLoginPin("");
    setIsLoginModalOpen(false);
    setStatusMessage({
      type: "success",
      text: `à¹€à¸‚à¹‰à¸²à¸ªà¸¹à¹ˆà¸£à¸°à¸šà¸šà¹ƒà¸™à¸Šà¸·à¹ˆà¸­ ${found.name} (à¸ªà¸´à¸—à¸˜à¸´à¹Œ: ${resolvedRole})`,
    });
  };

  const handleLogout = () => {
    setSession({ role: "User", displayName: "Guest", authenticated: false });
    setStatusMessage({ type: "success", text: "à¸­à¸­à¸à¸ˆà¸²à¸à¸£à¸°à¸šà¸šà¹à¸¥à¹‰à¸§" });
  };

  const handleDeleteMember = (id: number) => {
    if (!isAdmin) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleResetMemberPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !resetTarget) return;

    const pin = resetPin.trim();
    if (!/^\d{4}$/.test(pin)) {
      setStatusMessage({
        type: "error",
        text: "à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™à¹ƒà¸«à¸¡à¹ˆ 4 à¸«à¸¥à¸±à¸ (à¸•à¸±à¸§à¹€à¸¥à¸‚ 0-9)",
      });
      return;
    }

    const nextHash = await hashPin4(pin, resetTarget.name);
    setMembers((prev) =>
      prev.map((m) => (m.id === resetTarget.id ? { ...m, pinHash: nextHash } : m))
    );
    setStatusMessage({
      type: "success",
      text: `à¸£à¸µà¹€à¸‹à¹‡à¸•à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸à¸‚à¸­à¸‡ ${resetTarget.name} à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§`,
    });
    setResetTarget(null);
    setResetPin("");
  };

  const handleResetAccount = () => {
    if (!isAdmin) return;
    setAccount({
      ...DEFAULT_ACCOUNT,
      maxMembers: Math.max(DEFAULT_ACCOUNT.maxMembers, members.length),
    });
    setStatusMessage({
      type: "success",
      text: "à¸£à¸µà¹€à¸‹à¹‡à¸•à¸à¸²à¸£à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸²à¸šà¸±à¸à¸Šà¸µà¸à¸¥à¸±à¸šà¹€à¸›à¹‡à¸™à¸„à¹ˆà¸²à¹€à¸£à¸´à¹ˆà¸¡à¸•à¹‰à¸™à¹à¸¥à¹‰à¸§",
    });
  };

  const handleExportJson = () => {
    downloadBackupJson(account, members, checkIns, raidLogs, leaveLogs, resources, resourceLogs);
    setStatusMessage({
      type: "success",
      text: "à¸ªà¹ˆà¸‡à¸­à¸­à¸à¹„à¸Ÿà¸¥à¹Œà¸ªà¸³à¸£à¸­à¸‡ (.json) à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§ (à¹„à¸¡à¹ˆà¸£à¸§à¸¡ base64 à¸£à¸¹à¸›)",
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const payload = await parseBackupJsonFile(file);
      const nextAccount: AccountSettings = {
        ...DEFAULT_ACCOUNT,
        ...payload.account,
        maxMembers: Math.max(
          1,
          payload.account.maxMembers || DEFAULT_ACCOUNT.maxMembers,
          payload.members.length
        ),
      };

      setMembers(payload.members);
      setCheckIns(payload.checkIns);
      setRaidLogs(payload.raidLogs);
      setLeaveLogs(payload.leaveLogs);
      setResources(payload.resources);
      setResourceLogs(payload.resourceLogs);
      setAccount(nextAccount);
      saveLocalData(
        payload.members,
        nextAccount,
        payload.checkIns,
        payload.raidLogs,
        payload.leaveLogs,
        payload.resources,
        payload.resourceLogs
      );
      setStatusMessage({
        type: "success",
        text: `à¸™à¸³à¹€à¸‚à¹‰à¸²à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¸³à¹€à¸£à¹‡à¸ˆ (${payload.members.length} à¸„à¸™, à¸—à¸£à¸±à¸žà¸¢à¸²à¸à¸£ ${payload.resources.length} à¸£à¸²à¸¢à¸à¸²à¸£)`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "à¸™à¸³à¹€à¸‚à¹‰à¸²à¹„à¸Ÿà¸¥à¹Œà¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ",
      });
    }
  };

  const handleClearAllLocal = () => {
    if (!isAdmin) return;
    const confirmed = window.confirm(
      "à¸¢à¸·à¸™à¸¢à¸±à¸™à¸¥à¹‰à¸²à¸‡à¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­ à¹€à¸Šà¹‡à¸„à¸Šà¸·à¹ˆà¸­ à¹ƒà¸šà¸¥à¸² à¸à¸´à¸ˆà¸à¸£à¸£à¸¡ à¸—à¸£à¸±à¸žà¸¢à¸²à¸à¸£ à¹à¸¥à¸°à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸šà¸±à¸à¸Šà¸µà¹ƒà¸™à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹ƒà¸Šà¹ˆà¹„à¸«à¸¡à¸„à¸£à¸±à¸š?"
    );
    if (!confirmed) return;

    clearLocalData();
    setMembers([]);
    setCheckIns([]);
    setRaidLogs([]);
    setLeaveLogs([]);
    setResources([]);
    setResourceLogs([]);
    setAccount(DEFAULT_ACCOUNT);
    setSession({ role: "User", displayName: "Guest", authenticated: false });
    setStatusMessage({
      type: "success",
      text: "à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹ƒà¸™à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§",
    });
  };

  const handlePushCloud = async () => {
    if (!isAdmin) return;
    if (!supabaseConfig.url.trim() || !supabaseConfig.anonKey.trim()) {
      setStatusMessage({
        type: "error",
        text: "à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸ Supabase Project URL à¹à¸¥à¸° Anon Key à¸à¹ˆà¸­à¸™à¸„à¸£à¸±à¸š",
      });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);
    try {
      await pushToSupabase(
        supabaseConfig,
        account,
        members,
        checkIns,
        raidLogs,
        leaveLogs,
        resources,
        resourceLogs
      );
      setStatusMessage({
        type: "success",
        text: `à¸­à¸±à¸›à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸‚à¸¶à¹‰à¸™ Supabase à¸ªà¸³à¹€à¸£à¹‡à¸ˆ (Room: ${supabaseConfig.roomId || "default-gang"})`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "à¸­à¸±à¸›à¹‚à¸«à¸¥à¸”à¸‚à¸¶à¹‰à¸™à¸„à¸¥à¸²à¸§à¸”à¹Œà¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePullCloud = async () => {
    if (!isAdmin) return;
    if (!supabaseConfig.url.trim() || !supabaseConfig.anonKey.trim()) {
      setStatusMessage({
        type: "error",
        text: "à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸ Supabase Project URL à¹à¸¥à¸° Anon Key à¸à¹ˆà¸­à¸™à¸„à¸£à¸±à¸š",
      });
      return;
    }

    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const payload = await pullFromSupabase(supabaseConfig);
      if (!payload) {
        setStatusMessage({
          type: "error",
          text: "à¹„à¸¡à¹ˆà¸žà¸šà¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¸³à¸£à¸­à¸‡à¸‚à¸­à¸‡ Room ID à¸™à¸µà¹‰à¹ƒà¸™ Supabase",
        });
        return;
      }

      const nextAccount: AccountSettings = {
        ...DEFAULT_ACCOUNT,
        ...payload.account,
        maxMembers: Math.max(
          1,
          payload.account.maxMembers || DEFAULT_ACCOUNT.maxMembers,
          payload.members.length
        ),
      };

      setMembers(payload.members);
      setCheckIns(payload.checkIns);
      setRaidLogs(payload.raidLogs);
      setLeaveLogs(payload.leaveLogs);
      setResources(payload.resources);
      setResourceLogs(payload.resourceLogs);
      setAccount(nextAccount);
      saveLocalData(
        payload.members,
        nextAccount,
        payload.checkIns,
        payload.raidLogs,
        payload.leaveLogs,
        payload.resources,
        payload.resourceLogs
      );
      setStatusMessage({
        type: "success",
        text: `à¸”à¸¶à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸²à¸ Supabase à¸ªà¸³à¹€à¸£à¹‡à¸ˆ (${payload.members.length} à¸„à¸™, à¸—à¸£à¸±à¸žà¸¢à¸²à¸à¸£ ${payload.resources.length} à¸£à¸²à¸¢à¸à¸²à¸£)`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "à¸”à¸¶à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸²à¸à¸„à¸¥à¸²à¸§à¸”à¹Œà¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-zinc-950 font-sans text-zinc-100">
      <div
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950/90 bg-gradient-to-br from-zinc-950/95 via-zinc-900/90 to-red-950/80 backdrop-blur-3xl transition-transform duration-1000 ease-in-out ${
          hasStarted ? "pointer-events-none -translate-y-full" : "translate-y-0"
        }`}
      >
        <div className="flex flex-col items-center space-y-6 px-4 text-center">
          <div className="rounded-full border border-red-500/30 bg-red-500/10 p-4 shadow-[0_0_40px_rgba(239,68,68,0.2)]">
            <Shield className="h-16 w-16 text-red-500" />
          </div>

          <div>
            <h1 className="text-5xl font-black uppercase tracking-wider text-white md:text-6xl">
              {account.gangPrefix || "FIVEM"}{" "}
              <span className="text-red-500">{account.gangHighlight || "GANG"}</span>
            </h1>
            <p className="mt-2 text-sm uppercase tracking-widest text-zinc-400">
              Management & Operations Dashboard
            </p>
          </div>

          <button
            onClick={() => setHasStarted(true)}
            className="group relative mt-8 inline-flex items-center justify-center gap-3 overflow-hidden rounded-lg bg-red-600 px-10 py-4 text-lg font-bold uppercase tracking-widest text-white shadow-[0_0_25px_rgba(220,38,38,0.5)] transition-all hover:scale-105 hover:bg-red-500 active:scale-95"
          >
            <span>START</span>
            <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>

      <div
        className={`flex min-h-screen transition-all duration-1000 ${
          hasStarted ? "scale-100 opacity-100 blur-0" : "scale-105 opacity-30 blur-2xl"
        }`}
      >
        <aside className="flex w-72 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/80 backdrop-blur-md">
          <div className="flex items-center gap-3 border-b border-zinc-800 p-6">
            <div className="rounded-lg bg-red-500/20 p-2 text-red-500">
              <Shield className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold leading-tight tracking-wide">
                {account.hqTitle || "GANG HQ"}
              </h2>
              <p className="text-xs text-zinc-400">
                à¸ªà¸¡à¸²à¸Šà¸´à¸ {members.length} / {account.maxMembers} à¸„à¸™
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-2 overflow-y-auto p-4">
            {MENU_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium transition-all ${
                    isActive
                      ? "border-red-500/30 bg-red-600/20 text-red-400 shadow-inner"
                      : "border-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="text-left">{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-zinc-800 p-4 text-center text-xs text-zinc-500">
            {account.systemSubtitle || "FiveM Gang System v1.0"}
          </div>
        </aside>

        <main className="h-screen flex-1 overflow-y-auto bg-zinc-950 p-8">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
            <div>
              <h1 className="text-3xl font-bold text-white">{currentMenuLabel}</h1>
              <p className="mt-1 text-sm text-zinc-400">
                à¸ˆà¸±à¸”à¸à¸²à¸£à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹à¸¥à¸°à¸•à¸´à¸”à¸•à¸²à¸¡à¸ªà¸–à¸´à¸•à¸´à¸‚à¸­à¸‡à¸ªà¸¡à¸²à¸Šà¸´à¸à¹à¸à¹Šà¸‡à¹à¸šà¸šà¹€à¸£à¸µà¸¢à¸¥à¹„à¸—à¸¡à¹Œ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2">
                <span className="text-xs text-zinc-400">à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰:</span>
                <span className="text-xs font-semibold text-white">
                  {isAuthenticated ? `${session.displayName} (${session.role})` : "à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸¥à¹‡à¸­à¸à¸­à¸´à¸™"}
                </span>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="ml-1 inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300 hover:bg-zinc-700"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>à¸­à¸­à¸</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginModalOpen(true)}
                    className="ml-1 inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Log in</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>
                  à¸­à¸­à¸™à¹„à¸¥à¸™à¹Œ: {onlineCount} / {members.length}
                </span>
              </div>

              {activeTab === "members" && canRegisterMember && (
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  disabled={members.length >= account.maxMembers}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 font-medium text-white transition-colors hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  <Plus className="h-4 w-4" />
                  <span>à¹€à¸žà¸´à¹ˆà¸¡à¸ªà¸¡à¸²à¸Šà¸´à¸ (Register)</span>
                </button>
              )}
            </div>
          </header>

          {statusMessage && activeTab !== "account" && (
            <div
              className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
                statusMessage.type === "success"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/40 bg-red-500/10 text-red-300"
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {activeTab === "members" && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <StatCard
                  icon={<Users className="h-6 w-6" />}
                  iconClass="bg-blue-500/10 text-blue-400"
                  label="à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡"
                  value={`${mainMembers.length} à¸„à¸™`}
                />
                <StatCard
                  icon={<Activity className="h-6 w-6" />}
                  iconClass="bg-amber-500/10 text-amber-400"
                  label="à¸•à¸±à¸§à¸ªà¸³à¸£à¸­à¸‡"
                  value={`${subMembers.length} à¸„à¸™`}
                />
                <StatCard
                  icon={<Clock className="h-6 w-6" />}
                  iconClass="bg-emerald-500/10 text-emerald-400"
                  label={`à¸£à¸§à¸¡à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸” (à¸ªà¸¹à¸‡à¸ªà¸¸à¸” ${account.maxMembers})`}
                  value={`${members.length} / ${account.maxMembers} à¸„à¸™`}
                />
              </div>

              <MemberSection
                title="à¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡"
                data={mainMembers}
                badgeColor="border-red-500/30 bg-red-500/20 text-red-400"
                canDelete={isAdmin}
                onDelete={handleDeleteMember}
                onResetPin={(member) => {
                  setResetTarget(member);
                  setResetPin("");
                }}
              />

              <MemberSection
                title="à¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­à¸•à¸±à¸§à¸ªà¸³à¸£à¸­à¸‡"
                data={subMembers}
                badgeColor="border-amber-500/30 bg-amber-500/20 text-amber-400"
                canDelete={isAdmin}
                onDelete={handleDeleteMember}
                onResetPin={(member) => {
                  setResetTarget(member);
                  setResetPin("");
                }}
              />
            </div>
          )}

          {activeTab === "checkin" && (
            <CheckInRoom
              members={members}
              checkIns={checkIns}
              setCheckIns={setCheckIns}
              supabaseConfig={supabaseConfig}
              session={session}
              canUploadEvidence={canUploadEvidence}
              onNotify={setStatusMessage}
            />
          )}

          {activeTab === "leave" && (
            <LeaveRoom
              members={members}
              setMembers={setMembers}
              leaveLogs={leaveLogs}
              setLeaveLogs={setLeaveLogs}
              session={session}
              onNotify={setStatusMessage}
            />
          )}

          {activeTab === "resources" && (
            <ResourceRoom
              resources={resources}
              setResources={setResources}
              resourceLogs={resourceLogs}
              setResourceLogs={setResourceLogs}
              session={session}
              onNotify={setStatusMessage}
            />
          )}

          {activeTab === "airdrop" && (
            <RaidEvidenceRoom
              members={members}
              raidLogs={raidLogs}
              setRaidLogs={setRaidLogs}
              supabaseConfig={supabaseConfig}
              session={session}
              canUploadEvidence={canUploadEvidence}
              onNotify={setStatusMessage}
            />
          )}

          {activeTab === "summary" && (
            <AttendanceSummaryDashboard
              members={members}
              checkIns={checkIns}
              raidLogs={raidLogs}
              setCheckIns={setCheckIns}
              setRaidLogs={setRaidLogs}
              archives={monthlyArchives}
              setArchives={setMonthlyArchives}
              session={session}
              onNotify={(msg) => {
                if (typeof setStatusMessage === "function") {
                  try {
                    (setStatusMessage as (v: unknown) => void)(msg);
                  } catch {}
                }
              }}
              onAfterArchiveReset={async ({ monthKey, archive }) => {
                try {
                  await upsertMonthlyArchiveToSupabase(supabaseConfig, archive);
                  await deleteMonthRecordsFromSupabase(supabaseConfig, monthKey);
                } catch (err) {
                  if (typeof setStatusMessage === "function") {
                    try {
                      (setStatusMessage as (v: unknown) => void)({
                        type: "error",
                        text: err instanceof Error ? err.message : "à¸‹à¸´à¸‡à¸à¹Œà¸à¸²à¸£à¸£à¸µà¹€à¸‹à¹‡à¸•à¸‚à¸¶à¹‰à¸™ Supabase à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ",
                      });
                    } catch {}
                  }
                }
              }}
            />
          )}

          {activeTab === "account" && (
            <div className="max-w-3xl space-y-6">
              {statusMessage && (
                <div
                  className={`rounded-lg border px-4 py-3 text-sm ${
                    statusMessage.type === "success"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-red-500/40 bg-red-500/10 text-red-300"
                  }`}
                >
                  {statusMessage.text}
                </div>
              )}

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-sm text-zinc-300">
                <h3 className="text-lg font-bold text-white">à¸ªà¸–à¸²à¸™à¸°à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸›à¸±à¸ˆà¸ˆà¸¸à¸šà¸±à¸™</h3>
                <p className="mt-1 text-zinc-400">
                  à¸ªà¸´à¸—à¸˜à¸´à¹Œ Admin à¸–à¸¹à¸à¸à¸³à¸«à¸™à¸”à¸•à¸²à¸¢à¸•à¸±à¸§à¹€à¸‰à¸žà¸²à¸° <strong>Semi Gardos</strong> à¹à¸¥à¸°{" "}
                  <strong>Hunter Ghost</strong> à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ (à¸•à¸±à¸”à¸ªà¸´à¸™à¸•à¸­à¸™ Register/Login à¸”à¹‰à¸§à¸¢à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡ + PIN 4 à¸«à¸¥à¸±à¸)
                </p>
              </div>

              <AccountPanel
                account={account}
                setAccount={setAccount}
                minMembers={Math.max(1, members.length)}
                isAdmin={isAdmin}
                onReset={handleResetAccount}
              />

              <BackupPanel
                fileInputRef={fileInputRef}
                isAdmin={isAdmin}
                onExport={handleExportJson}
                onImport={handleImportJson}
                onClearLocal={handleClearAllLocal}
              />

              <SupabasePanel
                config={supabaseConfig}
                setConfig={setSupabaseConfig}
                isAdmin={isAdmin}
                isSyncing={isSyncing}
                onPush={handlePushCloud}
                onPull={handlePullCloud}
              />
            </div>
          )}
        </main>
      </div>

      {isAddModalOpen && canRegisterMember && (
        <AddMemberModal
          members={members}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleRegisterMember}
          onClose={() => setIsAddModalOpen(false)}
        />
      )}

      {isLoginModalOpen && (
        <LoginModal
          loginName={loginName}
          setLoginName={setLoginName}
          loginPin={loginPin}
          setLoginPin={setLoginPin}
          onSubmit={handleLogin}
          onClose={() => setIsLoginModalOpen(false)}
        />
      )}

      {isAdmin && resetTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
              <h3 className="text-lg font-bold text-white">à¸£à¸µà¹€à¸‹à¹‡à¸•à¸£à¸«à¸±à¸ª PIN 4 à¸«à¸¥à¸±à¸</h3>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setResetPin("");
                }}
                className="text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleResetMemberPin} className="space-y-4 p-6">
              <p className="text-sm text-zinc-300">
                à¸ªà¸¡à¸²à¸Šà¸´à¸: <strong className="text-white">{resetTarget.name}</strong>
              </p>
              <div>
                <label className="mb-1.5 block text-sm text-zinc-400">à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™à¹ƒà¸«à¸¡à¹ˆ 4 à¸«à¸¥à¸±à¸</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  placeholder="0000"
                  value={resetPin}
                  onChange={(e) =>
                    setResetPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 tracking-widest text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(null);
                    setResetPin("");
                  }}
                  className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-700"
                >
                  à¸¢à¸à¹€à¸¥à¸´à¸
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
                >
                  à¸šà¸±à¸™à¸—à¸¶à¸à¸£à¸«à¸±à¸ªà¹ƒà¸«à¸¡à¹ˆ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountPanel({
  account,
  setAccount,
  minMembers,
  isAdmin,
  onReset,
}: {
  account: AccountSettings;
  setAccount: React.Dispatch<React.SetStateAction<AccountSettings>>;
  minMembers: number;
  isAdmin: boolean;
  onReset: () => void;
}) {
  const handleDecreaseMax = () => {
    if (!isAdmin) return;
    setAccount((prev) => ({
      ...prev,
      maxMembers: Math.max(minMembers, prev.maxMembers - 1),
    }));
  };

  const handleIncreaseMax = () => {
    if (!isAdmin) return;
    setAccount((prev) => ({
      ...prev,
      maxMembers: prev.maxMembers + 1,
    }));
  };

  const handleMaxInputChange = (value: string) => {
    if (!isAdmin) return;
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed)) return;
    setAccount((prev) => ({
      ...prev,
      maxMembers: Math.max(minMembers, parsed),
    }));
  };

  return (
    <div className="space-y-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
        <div>
          <label className="block text-sm font-medium text-white">
            à¸ˆà¸³à¸™à¸§à¸™à¸ªà¸¡à¸²à¸Šà¸´à¸à¸ªà¸¹à¸‡à¸ªà¸¸à¸”à¹ƒà¸™à¹à¸à¹Šà¸‡
          </label>
          <p className="mt-0.5 text-xs text-zinc-400">
            à¸›à¸£à¸±à¸šà¹€à¸žà¸´à¹ˆà¸¡-à¸¥à¸”à¹„à¸”à¹‰à¸—à¸±à¸™à¸—à¸µ (à¸‚à¸±à¹‰à¸™à¸•à¹ˆà¸³à¸•à¸²à¸¡à¸ˆà¸³à¸™à¸§à¸™à¸ªà¸¡à¸²à¸Šà¸´à¸à¸›à¸±à¸ˆà¸ˆà¸¸à¸šà¸±à¸™ {minMembers} à¸„à¸™)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDecreaseMax}
            disabled={!isAdmin || account.maxMembers <= minMembers}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>

          <input
            type="number"
            min={minMembers}
            disabled={!isAdmin}
            value={account.maxMembers}
            onChange={(e) => handleMaxInputChange(e.target.value)}
            className="h-10 w-20 rounded-lg border border-zinc-800 bg-zinc-950 text-center text-base font-bold text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            onClick={handleIncreaseMax}
            disabled={!isAdmin}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-white transition-colors hover:bg-zinc-800 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¹à¸à¹Šà¸‡ (à¸„à¸³à¸™à¸³à¸«à¸™à¹‰à¸²)</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={account.gangPrefix}
            onChange={(e) => setAccount({ ...account, gangPrefix: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¹à¸à¹Šà¸‡ (à¸„à¸³à¹€à¸™à¹‰à¸™à¸ªà¸µà¹à¸”à¸‡)</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={account.gangHighlight}
            onChange={(e) => setAccount({ ...account, gangHighlight: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¸«à¸±à¸§à¹€à¸¡à¸™à¸¹à¸‹à¹‰à¸²à¸¢à¸¡à¸·à¸­ (HQ)</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={account.hqTitle}
            onChange={(e) => setAccount({ ...account, hqTitle: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">à¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸—à¹‰à¸²à¸¢à¹€à¸¡à¸™à¸¹à¸‹à¹‰à¸²à¸¢à¸¡à¸·à¸­</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={account.systemSubtitle}
            onChange={(e) => setAccount({ ...account, systemSubtitle: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¸œà¸¹à¹‰à¸”à¸¹à¹à¸¥à¸šà¸±à¸à¸Šà¸µ</label>
          <input
            type="text"
            disabled={!isAdmin}
            value={account.adminName}
            onChange={(e) => setAccount({ ...account, adminName: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">Discord / à¸Šà¹ˆà¸­à¸‡à¸—à¸²à¸‡à¸•à¸´à¸”à¸•à¹ˆà¸­</label>
          <input
            type="text"
            disabled={!isAdmin}
            placeholder="à¹€à¸Šà¹ˆà¸™ username"
            value={account.discordTag}
            onChange={(e) => setAccount({ ...account, discordTag: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-sm text-zinc-400">à¸«à¸¡à¸²à¸¢à¹€à¸«à¸•à¸¸</label>
        <textarea
          rows={3}
          disabled={!isAdmin}
          placeholder="à¸šà¸±à¸™à¸—à¸¶à¸à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹€à¸žà¸´à¹ˆà¸¡à¹€à¸•à¸´à¸¡à¸‚à¸­à¸‡à¸šà¸±à¸à¸Šà¸µà¸«à¸£à¸·à¸­à¹à¸à¹Šà¸‡"
          value={account.note}
          onChange={(e) => setAccount({ ...account, note: e.target.value })}
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>à¸šà¸±à¸™à¸—à¸¶à¸à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´à¸¥à¸‡ LocalStorage à¹à¸šà¸šà¹€à¸£à¸µà¸¢à¸¥à¹„à¸—à¸¡à¹Œ (à¹„à¸¡à¹ˆà¹€à¸à¹‡à¸šà¸£à¸¹à¸› base64)</span>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>à¸£à¸µà¹€à¸‹à¹‡à¸•à¸„à¹ˆà¸²à¹€à¸£à¸´à¹ˆà¸¡à¸•à¹‰à¸™</span>
          </button>
        )}
      </div>
    </div>
  );
}

function BackupPanel({
  fileInputRef,
  isAdmin,
  onExport,
  onImport,
  onClearLocal,
}: {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isAdmin: boolean;
  onExport: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearLocal: () => void;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
      <div className="flex items-center gap-2.5">
        <Database className="h-5 w-5 text-red-400" />
        <h3 className="text-lg font-bold text-white">à¸ªà¸³à¸£à¸­à¸‡à¹à¸¥à¸°à¸à¸¹à¹‰à¸„à¸·à¸™à¸‚à¹‰à¸­à¸¡à¸¹à¸¥ (JSON)</h3>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={onImport}
        className="hidden"
      />

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="button"
          onClick={onExport}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700"
        >
          <Download className="h-4 w-4" />
          <span>à¸ªà¹ˆà¸‡à¸­à¸­à¸ JSON</span>
        </button>

        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700"
            >
              <Upload className="h-4 w-4" />
              <span>à¸™à¸³à¹€à¸‚à¹‰à¸² JSON</span>
            </button>

            <button
              type="button"
              onClick={onClearLocal}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20"
            >
              <Trash2 className="h-4 w-4" />
              <span>à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹ƒà¸™à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function SupabasePanel({
  config,
  setConfig,
  isAdmin,
  isSyncing,
  onPush,
  onPull,
}: {
  config: SupabaseConfig;
  setConfig: React.Dispatch<React.SetStateAction<SupabaseConfig>>;
  isAdmin: boolean;
  isSyncing: boolean;
  onPush: () => void;
  onPull: () => void;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white">à¸‹à¸´à¸‡à¸à¹Œà¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸šà¸™à¸„à¸¥à¸²à¸§à¸”à¹Œ (Supabase)</h3>
          <p className="text-sm text-zinc-400">
            à¹ƒà¸Šà¹‰à¸•à¸²à¸£à¸²à¸‡ `gang_backups` à¹à¸¥à¸° Bucket `gang-evidence` à¸ªà¸³à¸«à¸£à¸±à¸šà¸£à¸¹à¸›à¸«à¸¥à¸±à¸à¸à¸²à¸™à¸«à¸¥à¸±à¸‡à¸šà¹‰à¸²à¸™
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-200">
          <input
            type="checkbox"
            disabled={!isAdmin}
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="h-4 w-4 accent-red-600"
          />
          <span>à¹€à¸›à¸´à¸”à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¸„à¸¥à¸²à¸§à¸”à¹Œ</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm text-zinc-400">Supabase Project URL</label>
          <input
            type="text"
            disabled={!isAdmin}
            placeholder="https://xxxx.supabase.co"
            value={config.url}
            onChange={(e) => setConfig({ ...config, url: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">Anon Public Key</label>
          <input
            type="password"
            disabled={!isAdmin}
            placeholder="eyJhbGciOi..."
            value={config.anonKey}
            onChange={(e) => setConfig({ ...config, anonKey: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm text-zinc-400">Room ID</label>
          <input
            type="text"
            disabled={!isAdmin}
            placeholder="default-gang"
            value={config.roomId}
            onChange={(e) => setConfig({ ...config, roomId: e.target.value })}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        {isAdmin && (
          <>
            <button
              type="button"
              disabled={isSyncing}
              onClick={onPush}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-50"
            >
              <CloudUpload className="h-4 w-4" />
              <span>{isSyncing ? "à¸à¸³à¸¥à¸±à¸‡à¸‹à¸´à¸‡à¸à¹Œ..." : "à¸­à¸±à¸›à¹‚à¸«à¸¥à¸”à¸‚à¸¶à¹‰à¸™à¸„à¸¥à¸²à¸§à¸”à¹Œ (Push)"}</span>
            </button>

            <button
              type="button"
              disabled={isSyncing}
              onClick={onPull}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50"
            >
              <CloudDownload className="h-4 w-4" />
              <span>{isSyncing ? "à¸à¸³à¸¥à¸±à¸‡à¸‹à¸´à¸‡à¸à¹Œ..." : "à¸”à¸¶à¸‡à¸ˆà¸²à¸à¸„à¸¥à¸²à¸§à¸”à¹Œ (Pull)"}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  iconClass,
  label,
  value,
}: {
  icon: React.ReactNode;
  iconClass: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <div className={`rounded-lg p-3 ${iconClass}`}>{icon}</div>
      <div>
        <p className="text-sm text-zinc-400">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Member["status"] }) {
  const styles = {
    Online: { wrapper: "bg-emerald-500/10 text-emerald-400", dot: "bg-emerald-400" },
    Leave: { wrapper: "bg-amber-500/10 text-amber-400", dot: "bg-amber-400" },
    Offline: { wrapper: "bg-zinc-800 text-zinc-400", dot: "bg-zinc-500" },
  }[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles.wrapper}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {status}
    </span>
  );
}

function MemberSection({
  title,
  data,
  badgeColor,
  canDelete,
  onDelete,
  onResetPin,
}: {
  title: string;
  data: Member[];
  badgeColor: string;
  canDelete: boolean;
  onDelete: (id: number) => void;
  onResetPin: (member: Member) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-6 py-4">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${badgeColor}`}>
          {data.length} à¸„à¸™
        </span>
      </div>

      <div className="overflow-x-auto">
        {data.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-zinc-500">
            à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¸«à¸¡à¸§à¸”à¸™à¸µà¹‰
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-6 py-3">#</th>
                <th className="px-6 py-3">à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡ / à¸™à¸²à¸¡à¹à¸à¸‡</th>
                <th className="px-6 py-3">à¸ªà¸´à¸—à¸˜à¸´à¹Œ</th>
                <th className="px-6 py-3">à¸•à¸³à¹à¸«à¸™à¹ˆà¸‡</th>
                <th className="px-6 py-3">à¸ªà¸–à¸²à¸™à¸°</th>
                <th className="px-6 py-3 text-right">à¸­à¸­à¸™à¸£à¸²à¸¢à¸§à¸±à¸™</th>
                <th className="px-6 py-3 text-right">à¸­à¸­à¸™à¸£à¸²à¸¢à¸­à¸²à¸—à¸´à¸•à¸¢à¹Œ</th>
                <th className="px-6 py-3 text-right">à¸­à¸­à¸™à¸£à¸²à¸¢à¹€à¸”à¸·à¸­à¸™</th>
                {canDelete && <th className="px-6 py-3 text-center">à¸ˆà¸±à¸”à¸à¸²à¸£</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {data.map((member, index) => {
                const sysRole = resolveAccountRoleByName(member.name);
                return (
                  <tr key={member.id} className="transition-colors hover:bg-zinc-800/40">
                    <td className="px-6 py-3.5 text-zinc-500">{index + 1}</td>
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-zinc-100">{member.name}</div>
                      <div className="text-xs text-zinc-500">{member.nickname}</div>
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          sysRole === "Admin"
                            ? "bg-red-500/15 text-red-300"
                            : "bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        {sysRole}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-zinc-300">{member.position}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={member.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right text-zinc-300">
                      {member.dailyHours} à¸Šà¸¡.
                    </td>
                    <td className="px-6 py-3.5 text-right text-zinc-300">
                      {member.weeklyHours} à¸Šà¸¡.
                    </td>
                    <td className="px-6 py-3.5 text-right font-medium text-white">
                      {member.monthlyHours} à¸Šà¸¡.
                    </td>
                    {canDelete && (
                      <td className="px-6 py-3.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onResetPin(member)}
                            className="rounded-md px-2 py-1 text-xs text-amber-300 transition-colors hover:bg-amber-500/10"
                            title="à¸£à¸µà¹€à¸‹à¹‡à¸•à¸£à¸«à¸±à¸ª PIN 4 à¸«à¸¥à¸±à¸"
                          >
                            à¸£à¸µà¹€à¸‹à¹‡à¸• PIN
                          </button>
                          <button
                            onClick={() => onDelete(member.id)}
                            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                            title="à¸¥à¸šà¸£à¸²à¸¢à¸Šà¸·à¹ˆà¸­"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function AddMemberModal({
  members,
  formData,
  setFormData,
  onSubmit,
  onClose,
}: {
  members: Member[];
  formData: MemberForm;
  setFormData: React.Dispatch<React.SetStateAction<MemberForm>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  const previewRole = resolveAccountRoleByName(formData.name);
  const trimmedName = formData.name.trim();
  const isDuplicateName =
    trimmedName.length > 0 &&
    members.some((m) => normalizeCityName(m.name) === normalizeCityName(trimmedName));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h3 className="text-lg font-bold text-white">à¹€à¸žà¸´à¹ˆà¸¡à¸ªà¸¡à¸²à¸Šà¸´à¸ (Register)</h3>
          <button onClick={onClose} className="text-zinc-400 transition-colors hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">
              à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡ (Username) *
            </label>
            <input
              type="text"
              required
              placeholder="à¹€à¸Šà¹ˆà¸™ Semi Gardos à¸«à¸£à¸·à¸­ Hunter Ghost"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full rounded-lg border bg-zinc-950 px-3.5 py-2.5 text-white focus:outline-none ${
                isDuplicateName
                  ? "border-red-500 focus:border-red-500"
                  : "border-zinc-800 focus:border-red-500"
              }`}
            />
            {isDuplicateName ? (
              <p className="mt-1 text-xs font-medium text-red-400">
                à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡à¸™à¸µà¹‰à¸¡à¸µà¹ƒà¸™à¸£à¸°à¸šà¸šà¹à¸¥à¹‰à¸§ à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¹ƒà¸Šà¹‰à¸‹à¹‰à¸³à¹„à¸”à¹‰
              </p>
            ) : (
              <p className="mt-1 text-xs text-zinc-500">
                à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸—à¸µà¹ˆà¸ˆà¸°à¹„à¸”à¹‰à¸£à¸±à¸š:{" "}
                <strong className={previewRole === "Admin" ? "text-red-400" : "text-zinc-300"}>
                  {previewRole}
                </strong>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">
              à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸ (à¹€à¸‚à¹‰à¸²à¸£à¸«à¸±à¸ª SHA-256) *
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              required
              placeholder="0000"
              value={formData.pin}
              onChange={(e) =>
                setFormData({ ...formData, pin: e.target.value.replace(/\D/g, "").slice(0, 4) })
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 tracking-widest text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™ / à¸™à¸²à¸¡à¹à¸à¸‡</label>
            <input
              type="text"
              placeholder="à¹€à¸Šà¹ˆà¸™ à¸Šà¸²à¸¢"
              value={formData.nickname}
              onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm text-zinc-400">à¸›à¸£à¸°à¹€à¸ à¸—</label>
              <select
                value={formData.role}
                onChange={(e) =>
                  setFormData({ ...formData, role: e.target.value as MemberForm["role"] })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"
              >
                <option value="à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡">à¸•à¸±à¸§à¸ˆà¸£à¸´à¸‡</option>
                <option value="à¸•à¸±à¸§à¸ªà¸³à¸£à¸­à¸‡">à¸•à¸±à¸§à¸ªà¸³à¸£à¸­à¸‡</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm text-zinc-400">à¸•à¸³à¹à¸«à¸™à¹ˆà¸‡</label>
              <input
                type="text"
                placeholder="à¹€à¸Šà¹ˆà¸™ Boss, Fighter"
                value={formData.position}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-700"
            >
              à¸¢à¸à¹€à¸¥à¸´à¸
            </button>
            <button
              type="submit"
              disabled={isDuplicateName}
              className="rounded-lg bg-red-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
            >
              à¸¥à¸‡à¸—à¸°à¹€à¸šà¸µà¸¢à¸™
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LoginModal({
  loginName,
  setLoginName,
  loginPin,
  setLoginPin,
  onSubmit,
  onClose,
}: {
  loginName: string;
  setLoginName: React.Dispatch<React.SetStateAction<string>>;
  loginPin: string;
  setLoginPin: React.Dispatch<React.SetStateAction<string>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h3 className="text-lg font-bold text-white">à¹€à¸‚à¹‰à¸²à¸ªà¸¹à¹ˆà¸£à¸°à¸šà¸šà¸ªà¸¡à¸²à¸Šà¸´à¸</h3>
          <button onClick={onClose} className="text-zinc-400 transition-colors hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">à¸Šà¸·à¹ˆà¸­à¹ƒà¸™à¹€à¸¡à¸·à¸­à¸‡</label>
            <input
              type="text"
              required
              placeholder="Semi Gardos"
              value={loginName}
              onChange={(e) => setLoginName(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™ 4 à¸«à¸¥à¸±à¸</label>
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              required
              placeholder="0000"
              value={loginPin}
              onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 tracking-widest text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-700"
            >
              à¸¢à¸à¹€à¸¥à¸´à¸
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-500"
            >
              à¹€à¸‚à¹‰à¸²à¸ªà¸¹à¹ˆà¸£à¸°à¸šà¸š
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}



