"use client";













import { GhostMemberDossierModal } from "./components/GhostMemberDossierModal";






import { buildDiscordAvatarUrl, syncMemberAvatarToServer } from "./lib/memberAvatarSync";













import { GhostSplashScreen } from "./components/GhostSplashScreen";













import React, { useEffect, useRef, useState } from "react";






import { ConnectDiscordButton, type DiscordProfile } from "@/components/ConnectDiscordButton";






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






  deleteMemberFromCloud,






  fetchMembersFromCloud,






  subscribeMembersLive,






  upsertMemberToCloud,






} from "./lib/membersSync";






import { sendDiscordNotify } from "./lib/discordNotify";






import {






  type AccountSettings,






  type CheckInRecord,






  type LeaveRecord,






  type Member,






  type RaidLogRecord,






  type ResourceImportLog,






  type ResourceItem,






  type ResourceWithdrawalRequest,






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






import {






  deleteMonthRecordsFromSupabase,






  fetchMonthlyArchivesFromSupabase,






  upsertMonthlyArchiveToSupabase,






} from "./lib/archiveSync";






import { LeaveRoom } from "./components/LeaveRoom";






import { ResourceRoom } from "./components/ResourceRoom";






import {






  GhostCheckInBar,






  GhostJobQuickBar,






  GhostPodiumCard,






  type GhostJobType,






  type GhostTimelineItem,






} from "./components/GhostgangUiPack";













type MemberForm = {






  name: string;






  nickname: string;






  role: "ตัวจริง" | "ตัวสำรอง";






  position: string;






  pin: string;






};













const INITIAL_FORM: MemberForm = {






  name: "",






  nickname: "",






  role: "ตัวจริง",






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






  { id: "members", label: "รายชื่อ", icon: Users },






  { id: "checkin", label: "เช็คชื่อ", icon: CheckSquare },






  { id: "leave", label: "ห้องแจ้งลา", icon: CalendarOff },






  { id: "resources", label: "ทรัพยากร", icon: Package },






  { id: "airdrop", label: "Dashboard Airdrop & งัดร้าน", icon: Crosshair },






  { id: "summary", label: "Dashboard สรุป", icon: BarChart3 },






  { id: "account", label: "รายละเอียดบัญชี", icon: UserCog },






];













function mergeMembersByKey(localList: Member[], remoteList: Member[]): Member[] {






  const byKey = new Map<string, Member>();






  const nameToKey = new Map<string, string>();






  let fallbackSeq = 1;













  const normName = (m: Member) => String(m.name ?? "").trim().toLowerCase();






  const toNumericId = (rawId: unknown, fallback: number): number => {






    const n = Number(rawId);






    return Number.isFinite(n) && n > 0 ? n : fallback;






  };













  const upsert = (item: Member, idx: number, preferIncoming: boolean) => {






    const cleanName = String(item.name ?? "").trim();






    const nameKey = cleanName.toLowerCase();






    const rawIdNum = Number(item.id);






    const idKey = Number.isFinite(rawIdNum) && rawIdNum > 0 ? `id:${rawIdNum}` : "";






    const matchedKey = idKey || (nameKey ? nameToKey.get(nameKey) : undefined) || `idx:${idx}`;













    const existing = byKey.get(matchedKey);






    if (!existing) {






      const numericId = toNumericId(item.id, Date.now() + fallbackSeq++);






      const seeded: Member = {






        ...item,






        id: numericId,






        name: cleanName || String(numericId),






      };






      byKey.set(matchedKey, seeded);






      if (nameKey) nameToKey.set(nameKey, matchedKey);






      return;






    }













    const base = preferIncoming ? existing : item;






    const top = preferIncoming ? item : existing;






    const mergedName =






      String(top.name ?? "").trim() ||






      String(base.name ?? "").trim() ||






      existing.name;













    const merged: Member = {






      ...base,






      ...top,






      id: existing.id,






      name: mergedName,






      pinHash: top.pinHash ?? base.pinHash,






      accountRole: top.accountRole ?? base.accountRole,






      discordId: top.discordId ?? base.discordId,






      discordUsername: top.discordUsername ?? base.discordUsername,






      avatarUrl: top.avatarUrl ?? base.avatarUrl,






    };













    byKey.set(matchedKey, merged);






    const finalNameKey = String(merged.name ?? "").trim().toLowerCase();






    if (finalNameKey) nameToKey.set(finalNameKey, matchedKey);






  };













  remoteList.forEach((item, idx) => upsert(item, idx, false));






  localList.forEach((item, idx) => upsert(item, idx, true));













  return Array.from(byKey.values()).filter((m) => String(m.name ?? "").trim().length > 0);






}






export default function GangDashboard() {






  const [sharedAvatarMap, setSharedAvatarMap] = useState<Record<string, string>>({});












  useEffect(() => {





    let active = true;





    fetch("/api/members/avatar", { cache: "no-store" })





      .then((res) => (res.ok ? res.json() : null))





      .then((data) => {





        if (!active || !data?.avatars || typeof data.avatars !== "object") return;





        const clean: Record<string, string> = {};





        for (const [k, v] of Object.entries(data.avatars as Record<string, unknown>)) {





          if (typeof v !== "string") continue;





          const url = v.trim();





          if (!url.startsWith("https://") || url.includes("<") || url.includes(">")) continue;





          clean[k.trim().toLowerCase()] = url;





        }





        setSharedAvatarMap(clean);





      })





      .catch(() => {});





    return () => {





      active = false;





    };





  }, []);  const [monthlyArchives, setMonthlyArchives] = useState<MonthlyArchiveRecord[]>(() => {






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

  const syncChannelRef = React.useRef<BroadcastChannel | null>(null);

  const broadcastGangSync = React.useCallback(() => {

    try { syncChannelRef.current?.postMessage({ type: "sync", at: Date.now() }); } catch {}

  }, []);





  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);






  const [members, setMembers] = useState<Member[]>([]);






  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);






  const [raidLogs, setRaidLogs] = useState<RaidLogRecord[]>([]);






  const [leaveLogs, setLeaveLogs] = useState<LeaveRecord[]>([]);






  const [resources, setResources] = useState<ResourceItem[]>([]);






  const [resourceLogs, setResourceLogs] = useState<ResourceImportLog[]>([]);






  const [resourceRequests, setResourceRequests] = useState<ResourceWithdrawalRequest[]>([]);






  const [session, setSession] = useState<UserSession>({






    role: "User",






    displayName: "Guest",






    authenticated: false,






  });






  const [discordProfile, setDiscordProfile] = useState<DiscordProfile | null>(null);






  const [dossierAvatarUrl, setDossierAvatarUrl] = useState<string>("");






  const discordHeaderRef = useRef<HTMLDivElement | null>(null);






  const [headerDiscordAvatar, setHeaderDiscordAvatar] = useState<string>("");






  useEffect(() => {






    try {






      const saved = localStorage.getItem("ghostgang_discord_profile");






      if (saved) {






        setDiscordProfile(JSON.parse(saved) as DiscordProfile);






      }






      const params = new URLSearchParams(window.location.search);






      const discordError = params.get("discordError");






      if (discordError) {






        console.warn("[Discord OAuth Error]", discordError);






      }






      const discordLinked = params.get("discordLinked");






      const discordId = params.get("discordId");






      const discordUsername = params.get("discordUsername");






      const discordAvatar = params.get("discordAvatar") || params.get("avatarUrl") || "";






      const rawDiscord = params.get("discord_profile") || params.get("discord_user");






      let nextProfile: DiscordProfile | null = null;






      if (rawDiscord) {






        const parsed = JSON.parse(decodeURIComponent(rawDiscord)) as DiscordProfile;






        if (parsed?.id) nextProfile = parsed;






      } else if (discordLinked === "1" && discordId) {






        const fallbackAvatar =






          discordAvatar ||






          `https://cdn.discordapp.com/embed/avatars/${discordId.split("").reduce((acc, ch) => (ch >= "0" && ch <= "9" ? (acc * 10 + Number(ch)) % 5 : acc), 0)}.png`;






        nextProfile = {






          id: discordId,






          username: discordUsername || discordId,






          globalName: discordUsername || null,






          avatarUrl: fallbackAvatar,






        };






      }






      if (nextProfile) {






        setDiscordProfile(nextProfile);






        localStorage.setItem("ghostgang_discord_profile", JSON.stringify(nextProfile));






      }






      const keysToClear = [






        "discordLinked",






        "discordId",






        "discordUsername",






        "discordAvatar",






        "avatarUrl",






        "discordError",






        "discord_profile",






        "discord_user",






      ];






      let touched = false;






      for (const k of keysToClear) {






        if (params.has(k)) {






          params.delete(k);






          touched = true;






        }






      }






      if (touched) {






        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;






        window.history.replaceState({}, "", nextUrl);






      }






    } catch {






      // ข้ามถ้าข้อมูล query/storage อ่านไม่ได้






    }






  }, []);






  const [isAddModalOpen, setIsAddModalOpen] = useState(false);






  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);






  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);






  const [loginName, setLoginName] = useState("");






  const [loginPin, setLoginPin] = useState("");






  const [resetTarget, setResetTarget] = useState<Member | null>(null);






  const [resetPin, setResetPin] = useState("");






  const [formData, setFormData] = useState<MemberForm>(INITIAL_FORM);






  const [account, setAccount] = useState<AccountSettings>(DEFAULT_ACCOUNT);






  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() => loadSupabaseConfig());






  const [isHydrated, setIsHydrated] = useState(false);






  const [statusMessage, setStatusMessage] = useState<{






    type: "success" | "error";






    text: string;






  } | null>(null);






  const [isSyncing, setIsSyncing] = useState(false);













  // gang-auto-sync-effect: push changes & pull remote updates across browsers






  const lastSyncHashRef = useRef<string>("");






  const isApplyingRemoteRef = useRef<boolean>(false);






  const deletedRaidIdsRef = useRef<Set<string>>(new Set());






  const deletedRequestIdsRef = useRef<Set<string>>(new Set());
  const deletedMemberIdsRef = useRef<Set<string>>(new Set());













  useEffect(() => {






    if (!isHydrated) return;






    if (!supabaseConfig.enabled || !supabaseConfig.url || !supabaseConfig.anonKey) return;






    if (isApplyingRemoteRef.current) {






      isApplyingRemoteRef.current = false;






      return;






    }













    const snapshot = JSON.stringify({






      account,






      members,






      checkIns,






      raidLogs,






      leaveLogs,






      resources,






      resourceLogs,






      resourceRequests,






    });






    if (snapshot === lastSyncHashRef.current) return;













    const timer = window.setTimeout(async () => {






      try {






        await pushToSupabase(






          supabaseConfig,






          account,






          members,






          checkIns,






          raidLogs,






          leaveLogs,






          resources,






          resourceLogs,






          resourceRequests






        );






        lastSyncHashRef.current = snapshot;






      } catch {






        // เงียบไว้ไม่ให้กวน UI ตอนเน็ตกระตุก






      }






    }, 800);













  }, [isHydrated, supabaseConfig, account, members, checkIns, raidLogs, leaveLogs, resources, resourceLogs, resourceRequests]);













  useEffect(() => {






    if (!isHydrated) return;






    let active = true;













    const pullRemote = async () => {






      if (!supabaseConfig.enabled || !supabaseConfig.url || !supabaseConfig.anonKey) return;






      try {






        const payload = await pullFromSupabase(supabaseConfig);






        if (!active || !payload) return;













        const remoteSnap = JSON.stringify({






          account: payload.account ?? account,






          members: payload.members ?? members,






          checkIns: payload.checkIns ?? checkIns,






          raidLogs: payload.raidLogs ?? raidLogs,






          leaveLogs: payload.leaveLogs ?? leaveLogs,






          resources: payload.resources ?? resources,






          resourceLogs: payload.resourceLogs ?? resourceLogs,






          resourceRequests: payload.resourceRequests ?? resourceRequests,






        });






        if (remoteSnap === lastSyncHashRef.current) return;













        isApplyingRemoteRef.current = true;






        lastSyncHashRef.current = remoteSnap;






        if (payload.account) setAccount(payload.account);






        if (Array.isArray(payload.members) && payload.members.length > 0) setMembers((prev) => mergeMembersByKey(prev, payload.members));






        if (Array.isArray(payload.checkIns)) setCheckIns(payload.checkIns);






        if (Array.isArray(payload.raidLogs)) setRaidLogs(payload.raidLogs.filter((r) => !deletedRaidIdsRef.current.has(String(r.id))));






        if (Array.isArray(payload.leaveLogs)) setLeaveLogs(payload.leaveLogs);






        if (Array.isArray(payload.resources)) setResources(payload.resources);






        if (Array.isArray(payload.resourceLogs)) setResourceLogs(payload.resourceLogs);






        if (Array.isArray(payload.resourceRequests)) setResourceRequests((payload.resourceRequests as ResourceWithdrawalRequest[]).filter((r) => !deletedRequestIdsRef.current.has(String(r.id))));






      } catch {






        // เงียบไว้ไม่ให้กวน UI






      }






    };













    pullRemote();






    const interval = window.setInterval(pullRemote, 3000);
    const onSyncEvent = () => { void pullRemote(); };
    window.addEventListener("gang:sync-remote", onSyncEvent);

    let rtActive = true;
    let cleanupRealtime = () => {};
    const rtUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const rtKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (rtUrl && rtKey) {
      void import("@supabase/supabase-js").then(({ createClient }) => {
        if (!rtActive) return;
        const rtClient = createClient(rtUrl, rtKey);
        const channel = rtClient
          .channel("gang-dashboard-sync")
          .on("postgres_changes", { event: "*", schema: "public", table: "gang_members" }, () => {
            void pullRemote();
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "member_discord_avatars" }, () => {
            void pullRemote();
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "check_ins" }, () => {
            void pullRemote();
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "raid_logs" }, () => {
            void pullRemote();
          })
          .subscribe((status, err) => {
            if (status === "SUBSCRIBED") {
              console.info("[gang-realtime] SUBSCRIBED");
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || err) {
              console.warn("[gang-realtime] status:", status, err ?? "");
            }
          });
        cleanupRealtime = () => {
          void rtClient.removeChannel(channel);
        };
      });
    }






    const onVis = () => {






      if (document.visibilityState === "visible") pullRemote();






    };






    document.addEventListener("visibilitychange", onVis);













    return () => {






      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("gang:sync-remote", onSyncEvent);
      rtActive = false;
      cleanupRealtime();






      window.clearInterval(interval);






      document.removeEventListener("visibilitychange", onVis);






    };






  }, [isHydrated, supabaseConfig]);













  useEffect(() => {






    let active = true;






    const reload = async () => {






      const cloud = await fetchMembersFromCloud();






      if (!active || !cloud) return;






      setMembers((prev) => {






        const prevMap = new Map(prev.map((m) => [String(m.id), m]));






        return mergeMembersByKey(prev, cloud.map((c) => {






          const local = prevMap.get(String(c.id));






          const roleVal = (c.role === "ตัวสำรอง" ? "ตัวสำรอง" : "ตัวจริง") as






            | "ตัวจริง"






            | "ตัวสำรอง";






          const cloudPinHash =






            typeof c.pin_hash === "string" && c.pin_hash.length > 0 ? c.pin_hash : undefined;






          const cloudAccountRole = c.account_role === "Admin" ? "Admin" : "User";






          return local






            ? ({






                ...local,






                name: String(c.name ?? local.name),






                role: roleVal,






                status: c.is_online ? "Online" : "Offline",






                pinHash: cloudPinHash ?? local.pinHash,






                accountRole: cloudAccountRole,






              } as Member)






            : ({






                id: Number(c.id) || Date.now(),






                name: String(c.name ?? ""),






                nickname: "-",






                role: roleVal,






                position: String(






                  (c as Record<string, unknown>).position ??






                    (c as Record<string, unknown>).role ??






                    "Member"






                ),






                status: c.is_online ? "Online" : "Offline",






                dailyHours: Number(c.daily_hours ?? 0),






                pinHash: cloudPinHash,






                accountRole: cloudAccountRole,






                weeklyHours: Number(c.weekly_hours ?? 0),






                monthlyHours: Number(c.monthly_hours ?? 0),






              } as Member);






        }));






      });






    };






    reload();






    const unsub = subscribeMembersLive({






      onInsertOrUpdate: () => {






        if (active) void reload();






      },






      onDelete: () => {






        if (active) void reload();






      },






      onFallbackReload: reload,






    });






    return () => {






      active = false;






      unsub();






    };






  }, []);













  const fileInputRef = useRef<HTMLInputElement | null>(null);






  const isAuthenticated = Boolean(session.authenticated);






  const isAdmin = isAuthenticated && session.role === "Admin";






  const canUploadEvidence = isAuthenticated;






  const canRegisterMember = true;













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













  useEffect(() => {






    if (!supabaseConfig.enabled || !supabaseConfig.url || !supabaseConfig.anonKey) return;






    let active = true;






    void fetchMonthlyArchivesFromSupabase(supabaseConfig)






      .then((rows) => {






        if (active && rows.length > 0) {






          setMonthlyArchives(rows);






        }






      })






      .catch(() => {});






return () => {






      active = false;






    };






  }, [supabaseConfig]);













  const mainMembers = members.filter((m) => m.role === "ตัวจริง");






  const subMembers = members.filter((m) => m.role === "ตัวสำรอง");






  const onlineCount = members.filter((m) => m.status === "Online").length;






  const currentMenuLabel = MENU_ITEMS.find((m) => m.id === activeTab)?.label;













  const currentMember = members.find((m) => m.id === session.memberId);






  const isCurrentCheckedIn = currentMember?.status === "Online";













  const ghostTimeline: GhostTimelineItem[] = checkIns.slice(0, 5).map((item, idx) => {






    const rec = item as unknown as Record<string, unknown>;






    const rawAction = String(rec.action ?? rec.type ?? rec.status ?? "IN").toUpperCase();






    const action: "IN" | "OUT" = rawAction.includes("OUT") ? "OUT" : "IN";






    const actor = String(rec.memberName ?? rec.name ?? rec.actor ?? "Member");






    const time = String(rec.timestamp ?? rec.time ?? rec.createdAt ?? "");






    return {






      id: String(rec.id ?? "${idx}-${actor}"),






      actor,






      action,






      time,






    };






  });













  const ghostLeaderboard = [...members]






    .sort((a, b) => (b.monthlyHours ?? 0) - (a.monthlyHours ?? 0))






    .slice(0, 3)






    .map((m) => ({






      id: String(m.id),






      name: m.name,






      score: Number(m.monthlyHours ?? 0),






      steamLinked: false,






    }));













  const handleGhostToggleCheckIn = () => {






    if (!isAuthenticated || !currentMember) {






      setIsLoginModalOpen(true);






      return;






    }






    const nextStatus: Member["status"] = currentMember.status === "Online" ? "Offline" : "Online";






    setMembers((prev) =>






      prev.map((m) => (m.id === currentMember.id ? { ...m, status: nextStatus } : m))






    );






    setStatusMessage({






      type: "success",






      text:






        nextStatus === "Online"






          ? "เช็คเข้าเมืองในชื่อ " + currentMember.name + " แล้ว"






          : "เช็คออกเมืองในชื่อ " + currentMember.name + " แล้ว",






    });






  };













  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);






  const [selectedDossierName, setSelectedDossierName] = useState<string | null>(null);






  const openDossierWithAvatar = (memberName: string) => {





    const normalizedTarget = memberName.trim().toLowerCase();





    const rawUser = currentMember as unknown;






    const currentUserName = String(typeof rawUser === "string" ? rawUser : ((rawUser as { name?: string; userName?: string } | null)?.name ?? (rawUser as { name?: string; userName?: string } | null)?.userName ?? "")).trim().toLowerCase();





    const discordName = String(discordProfile?.globalName || discordProfile?.username || "")





      .trim()





      .toLowerCase();











    const isSelf =





      Boolean(normalizedTarget) &&





      ((currentUserName && normalizedTarget === currentUserName) ||





        (discordName && normalizedTarget === discordName));











    if (!isSelf) {





      setDossierAvatarUrl("");





      setSelectedDossierName(memberName);





      return;





    }











    const img = discordHeaderRef.current?.querySelector("img") as HTMLImageElement | null;





    const headerSrc = (img?.currentSrc || img?.getAttribute("src") || "").trim();





    const fallbackSrc = (discordProfile?.avatarUrl || "").trim();





    setDossierAvatarUrl(headerSrc || fallbackSrc || "");





    setSelectedDossierName(memberName);





  };






  const [activeGhostJob, setActiveGhostJob] = useState<GhostJobType>("airdrop");






  const ghostRaidContainerRef = useRef<HTMLDivElement | null>(null);






  const ghostJobCounts: Record<GhostJobType, number> = {






    airdrop: raidLogs.filter((r) =>






      String((r as Record<string, unknown>).type ?? (r as Record<string, unknown>).category ?? "")






        .toLowerCase()






        .includes("airdrop")






    ).length,






    shop: raidLogs.filter((r) =>






      String((r as Record<string, unknown>).type ?? (r as Record<string, unknown>).category ?? "")






        .includes("งัดร้าน")






    ).length,






    bank: raidLogs.filter((r) =>






      String((r as Record<string, unknown>).type ?? (r as Record<string, unknown>).category ?? "")






        .includes("ธนาคาร")






    ).length,






    gunshop: raidLogs.filter((r) =>






      String((r as Record<string, unknown>).type ?? (r as Record<string, unknown>).category ?? "")






        .includes("ร้านปืน")






    ).length,






  };






  const handleGhostSelectJob = (job: GhostJobType) => {






    const labels: Record<GhostJobType, string> = {






      airdrop: "Airdrop",






      shop: "งัดร้าน",






      bank: "งัดธนาคาร",






      gunshop: "งัดร้านปืน",






    };






    setActiveGhostJob(job);






    setActiveTab("airdrop");






    setStatusMessage({






      type: "success",






      text: "สลับประเภทงานเป็น: " + labels[job],






    });






    requestAnimationFrame(() => {






      const root = ghostRaidContainerRef.current;






      const select = root?.querySelector("select") as HTMLSelectElement | null;






      if (select) {






        const target = labels[job];






        const match = Array.from(select.options).find(






          (opt) => opt.value === target || opt.text.includes(target)






        );






        if (match && select.value !== match.value) {






          const proto = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value");






          proto?.set?.call(select, match.value);






          select.dispatchEvent(new Event("change", { bubbles: true }));






        }






        select.scrollIntoView({ behavior: "smooth", block: "center" });






      }






    });






  };













  const handleOpenRegister = () => {






    setIsLoginModalOpen(false);






    setIsAddModalOpen(true);






  };













  const handleJumpSection = (sectionId: string, tabId?: string) => {






    if (tabId) {






      setActiveTab(tabId);






    }






    setHasStarted(true);






    requestAnimationFrame(() => {






      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });






    });






  };













  const handleRegisterMember = async (e: React.FormEvent) => {






    e.preventDefault();













    const fallbackName = `Member-${String(Date.now()).slice(-4)}`;






    const cityName = formData.name.trim().replace(/\s+/g, " ") || fallbackName;






    const rawPin = formData.pin.trim();






    const pin = /^\d{4}$/.test(rawPin) ? rawPin : "0000";













    const assignedRole = resolveAccountRoleByName(cityName);






    const pinHash = await hashPin4(pin, cityName);













    const newMember: Member = {






      id: Date.now(),






      name: cityName,






      nickname: formData.nickname.trim() || "-",






      role: (String(formData.role) === "ตัวสำรอง" ? "ตัวสำรอง" : "ตัวจริง") as






        | "ตัวจริง"






        | "ตัวสำรอง",






      position: formData.position.trim() || (assignedRole === "Admin" ? "Admin" : "Member"),






      status: "Online",






      dailyHours: 0,






      weeklyHours: 0,






      monthlyHours: 0,






      pinHash,






      accountRole: assignedRole,






    };













    const nextMembers = [...members, newMember];






    void sendDiscordNotify({ title: "สมาชิกใหม่", description: newMember.name, avatarUrl: newMember.avatarUrl });






    await upsertMemberToCloud({






      id: String(newMember.id),






      name: newMember.name,






      nickname: newMember.nickname ?? "",






      role: newMember.role,






      position: newMember.position ?? "",






      is_online: newMember.status === "Online",






      daily_hours: Number(newMember.dailyHours ?? 0),






      weekly_hours: Number(newMember.weeklyHours ?? 0),






      monthly_hours: Number(newMember.monthlyHours ?? 0),






      pin_hash: newMember.pinHash ?? null,






      account_role: newMember.accountRole ?? "User",






      discord_id: newMember.discordId ?? null,






      discord_username: newMember.discordUsername ?? null,






      avatar_url: newMember.avatarUrl ?? null,






    });






    setMembers(nextMembers);






    const nextSession = {






      role: assignedRole,






      memberId: newMember.id,






      displayName: cityName,






      authenticated: true,






    };






    saveLocalData(nextMembers, account, checkIns, raidLogs, leaveLogs, resources, resourceLogs);






    saveUserSession(nextSession);













    if (supabaseConfig.url.trim() && supabaseConfig.anonKey.trim()) {






      setIsSyncing(true);






      try {






        await pushToSupabase(






          supabaseConfig,






          account,






          nextMembers,






          checkIns,






          raidLogs,






          leaveLogs,






          resources,






          resourceLogs






        );






      } catch (err) {






        console.error("[handleRegisterMember] gang_backups sync failed:", err);






        setStatusMessage({






          type: "error",






          text: "สมัครแล้ว แต่ดันขึ้น gang_backups ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",






        });






        return;






      } finally {






        setIsSyncing(false);






      }






    }






    setSession({






      role: assignedRole,






      displayName: cityName,






      authenticated: true,






    });






    setIsAddModalOpen(false);






    setIsRegisterModalOpen(false);






    setFormData({






      name: "",






      nickname: "",






      role: "ตัวจริง",






      position: "",






      pin: "",






    });













    setStatusMessage({






      type: "success",






      text: `สมัครสมาชิกและเข้าสู่ระบบในชื่อ ${cityName} เรียบร้อยแล้ว`,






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






      setStatusMessage({ type: "error", text: "ไม่พบชื่อในเมืองนี้ในระบบ" });






      return;






    }













    if (!found.pinHash) {






      setStatusMessage({






        type: "error",






        text: "บัญชีนี้ยังไม่ได้ตั้งรหัสผ่าน 4 หลัก ให้ Admin ลงทะเบียนใหม่ครับ",






      });






      return;






    }













    const digest = await hashPin4(pin, found.name);






    if (digest !== found.pinHash) {






      setStatusMessage({ type: "error", text: "รหัสผ่าน 4 หลักไม่ถูกต้อง" });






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






      text: `เข้าสู่ระบบในชื่อ ${found.name} (สิทธิ์: ${resolvedRole})`,






    });






  };













  const handleLogout = () => {






    setSession({ role: "User", displayName: "Guest", authenticated: false });






    setStatusMessage({ type: "success", text: "ออกจากระบบแล้ว" });






  };













  const handleDeleteMember = async (id: number) => {






    if (!isAdmin) return;






    const ok = await deleteMemberFromCloud(id);
    if (ok) deletedMemberIdsRef.current.add(String(id));






    if (!ok) {






      console.error("[handleDeleteMember] failed to delete from cloud:", id);






      return;






    }







    setMembers((prev) => prev.filter((m) => Number(m.id) !== Number(id)));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("gang:sync-remote"));
    }






  };













  const handleResetMemberPin = async (e: React.FormEvent) => {






    e.preventDefault();






    if (!isAdmin || !resetTarget) return;













    const pin = resetPin.trim();






    if (!/^\d{4}$/.test(pin)) {






      setStatusMessage({






        type: "error",






        text: "กรุณากรอกรหัสผ่านใหม่ 4 หลัก (ตัวเลข 0-9)",






      });






      return;






    }













    const nextHash = await hashPin4(pin, resetTarget.name);






    setMembers((prev) =>






      prev.map((m) => (m.id === resetTarget.id ? { ...m, pinHash: nextHash } : m))






    );






    await upsertMemberToCloud({






      id: String(resetTarget.id),






      name: resetTarget.name,






      nickname: resetTarget.nickname ?? "",






      role: resetTarget.role,






      position: resetTarget.position ?? "",






      is_online: resetTarget.status === "Online",






      daily_hours: Number(resetTarget.dailyHours ?? 0),






      weekly_hours: Number(resetTarget.weeklyHours ?? 0),






      monthly_hours: Number(resetTarget.monthlyHours ?? 0),






      pin_hash: nextHash,






      account_role: resetTarget.accountRole ?? "User",






    });






    setStatusMessage({






      type: "success",






      text: `รีเซ็ตรหัสผ่าน 4 หลักของ ${resetTarget.name} เรียบร้อยแล้ว`,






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






      text: "รีเซ็ตการตั้งค่าบัญชีกลับเป็นค่าเริ่มต้นแล้ว",






    });






  };













  const handleExportJson = () => {






    downloadBackupJson(account, members, checkIns, raidLogs, leaveLogs, resources, resourceLogs);






    setStatusMessage({






      type: "success",






      text: "ส่งออกไฟล์สำรอง (.json) เรียบร้อยแล้ว (ไม่รวม base64 รูป)",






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













      if (Array.isArray(payload.members) && payload.members.length > 0) setMembers((prev) => mergeMembersByKey(prev, payload.members));






      setCheckIns(payload.checkIns);






      setRaidLogs(payload.raidLogs);






      setLeaveLogs(payload.leaveLogs);






      setResources(payload.resources);






      setResourceLogs(payload.resourceLogs);






      setResourceRequests(Array.isArray(payload.resourceRequests) ? payload.resourceRequests : []);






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






        text: `นำเข้าข้อมูลสำเร็จ (${payload.members.length} คน, ทรัพยากร ${payload.resources.length} รายการ)`,






      });






    } catch (err) {






      setStatusMessage({






        type: "error",






        text: err instanceof Error ? err.message : "นำเข้าไฟล์ไม่สำเร็จ",






      });






    }






  };













  const handleClearAllLocal = () => {






    if (!isAdmin) return;






    const confirmed = window.confirm(






      "ยืนยันล้างรายชื่อ เช็คชื่อ ใบลา กิจกรรม ทรัพยากร และข้อมูลบัญชีในเครื่องทั้งหมดใช่ไหมครับ?"






    );






    if (!confirmed) return;













    clearLocalData();






    setMembers([]);






    setCheckIns([]);






    setRaidLogs([]);






    setLeaveLogs([]);






    setResources([]);






    setResourceLogs([]);






    setResourceRequests([]);






    setAccount(DEFAULT_ACCOUNT);






    setSession({ role: "User", displayName: "Guest", authenticated: false });






    setStatusMessage({






      type: "success",






      text: "ล้างข้อมูลในเครื่องเรียบร้อยแล้ว",






    });






  };













  const handlePushCloud = async () => {






    if (!isAdmin) return;






    if (!supabaseConfig.url.trim() || !supabaseConfig.anonKey.trim()) {






      setStatusMessage({






        type: "error",






        text: "กรุณากรอก Supabase Project URL และ Anon Key ก่อนครับ",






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






        text: `อัปโหลดข้อมูลขึ้น Supabase สำเร็จ (Room: ${supabaseConfig.roomId || "default-gang"})`,






      });






    } catch (err) {






      setStatusMessage({






        type: "error",






        text: err instanceof Error ? err.message : "อัปโหลดขึ้นคลาวด์ไม่สำเร็จ",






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






        text: "กรุณากรอก Supabase Project URL และ Anon Key ก่อนครับ",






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






          text: "ไม่พบข้อมูลสำรองของ Room ID นี้ใน Supabase",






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













      if (Array.isArray(payload.members) && payload.members.length > 0) setMembers((prev) => mergeMembersByKey(prev, payload.members));






      setCheckIns(payload.checkIns);






      setRaidLogs(payload.raidLogs);






      setLeaveLogs(payload.leaveLogs);






      setResources(payload.resources);






      setResourceLogs(payload.resourceLogs);






      setResourceRequests(Array.isArray(payload.resourceRequests) ? payload.resourceRequests : []);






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






        text: `ดึงข้อมูลจาก Supabase สำเร็จ (${payload.members.length} คน, ทรัพยากร ${payload.resources.length} รายการ)`,






      });






    } catch (err) {






      setStatusMessage({






        type: "error",






        text: err instanceof Error ? err.message : "ดึงข้อมูลจากคลาวด์ไม่สำเร็จ",






      });






    } finally {






      setIsSyncing(false);






    }






  };













  const ghostDossierTarget = selectedDossierName






    ? members.find((m) => normalizeCityName(m.name) === normalizeCityName(selectedDossierName)) ?? {






        id: selectedDossierName,






        name: selectedDossierName,






      }






    : null;






  const ghostDossierRank = selectedDossierName






    ? ghostLeaderboard.findIndex((x) => normalizeCityName(x.name) === normalizeCityName(selectedDossierName)) + 1






    : 0;






  const ghostDossierScore = selectedDossierName






    ? Number(ghostLeaderboard.find((x) => normalizeCityName(x.name) === normalizeCityName(selectedDossierName))?.score ?? 0)






    : 0;






  return (






    <div className="relative min-h-screen w-full overflow-x-clip aegis-canvas font-sans text-zinc-100">






      <GhostSplashScreen






        visible={!hasStarted}






        prefix="GHOST"






        highlight="GANG"






        subtitle="MANAGEMENT & OPERATIONS DASHBOARD"






        onStart={() => setHasStarted(true)}






      />













      <div






        className={`flex min-h-screen w-full overflow-x-clip transition-all duration-1000 ${






          hasStarted ? "scale-100 opacity-100 blur-0" : "scale-105 opacity-30 blur-2xl"






        }`}






      >






        {mobileNavOpen && (





          <button





            type="button"





            aria-label="ปิดเมนู"





            onClick={() => setMobileNavOpen(false)}





            className="fixed inset-0 z-40 bg-black/70 md:hidden"





          />





        )}





        <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-white/10 bg-[#0b0d12]/95 backdrop-blur-xl transition-transform duration-200 md:static md:z-auto md:translate-x-0 ${mobileNavOpen ? "translate-x-0" : "-translate-x-full"}`}>






          <div className="flex items-center gap-3 border-b border-zinc-800 p-6 flex-wrap">






            <div className="rounded-lg bg-red-500/20 p-2 text-red-500">






              <Shield className="h-6 w-6" />






            </div>






            <div className="min-w-0">






              <h2 className="truncate text-lg font-bold leading-tight tracking-wide">






                {account.hqTitle || "GANG HQ"}






              </h2>






              <p className="text-xs text-zinc-400">






                สมาชิก {members.length} / {account.maxMembers} คน






              </p>






            </div>






          </div>













          <nav className="flex-1 space-y-2 overflow-y-auto p-4">






            {MENU_ITEMS.map(({ id, label, icon: Icon }) => {






              const isActive = activeTab === id;






              return (






                <button






                  key={id}






                  type="button"






                  onClick={() => { setActiveTab(id); setMobileNavOpen(false); setIsMobileNavOpen(false); }}






                  className={`aegis-nav flex w-full items-center gap-3 border px-4 py-3 text-sm font-semibold ${






                    isActive






                      ? "border-red-500/30 bg-red-600/20 text-red-400 shadow-inner"






                      : "border-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"






                  }`}






                >






                  <Icon className="h-5 w-5 shrink-0" />






                  <span>{label}</span>






                </button>






              );






            })}






          </nav>













          <div className="border-t border-zinc-800 p-4 text-center text-xs text-zinc-500">






            {account.systemSubtitle || "FiveM Gang System v1.0"}






          </div>






        </aside>













        <main className="min-h-screen min-w-0 flex-1 overflow-x-clip overflow-y-auto bg-zinc-950 p-4 pb-24 sm:p-6 md:p-8 md:pb-8">





          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 md:hidden flex-wrap">





            <button





              type="button"





              onClick={() => setMobileNavOpen(true)}





              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100 whitespace-nowrap"





            >





              <span>☰</span>





              <span>เมนู</span>





            </button>





            <span className="truncate text-sm font-semibold text-zinc-200">{account.hqTitle || "GANG HQ"}</span>





          </div>






            




          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-900/90 px-3 py-2.5 md:hidden">




            <button




              type="button"




              onClick={() => setIsMobileNavOpen(true)}




              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100"




            >




              <span>Menu</span>




            </button>




            <span className="truncate text-sm font-semibold text-zinc-200">{currentMenuLabel}</span>




          </div>




          <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5 flex-wrap">






              <div>






                <h1 className="text-3xl font-bold text-white">{currentMenuLabel}</h1>






                <p className="mt-1 text-sm text-zinc-400">






                  จัดการข้อมูลและติดตามสถิติของสมาชิกแก๊งแบบเรียลไทม์






                </p>






              </div>













              <div className="flex flex-wrap items-center gap-3 text-sm flex-wrap">






                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 flex-wrap">






                  <span className="text-xs text-zinc-400">ผู้ใช้:</span>






                  <span className="text-xs font-semibold text-white">






                    {isAuthenticated ? `${session.displayName} (${session.role})` : "ยังไม่ได้ล็อกอิน"}






                  </span>






                  {isAuthenticated ? (






                    <button






                      type="button"






                      onClick={handleLogout}






                      className="ml-1 inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300 hover:bg-zinc-700 flex-wrap"






                    >






                      <LogOut className="h-3 w-3" />






                      <span>ออก</span>






                    </button>






                  ) : (






                    <button






                      type="button"






                      onClick={() => setIsLoginModalOpen(true)}






                      className="ml-1 inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 flex-wrap"






                    >






                      <LogIn className="h-3.5 w-3.5" />






                      <span>Log in</span>






                    </button>






                  )}






                  <button






                    type="button"






                    onClick={() => {






                      setIsLoginModalOpen(false);






                      setIsAddModalOpen(true);






                    }}






                    className="ml-1 inline-flex items-center gap-1 rounded bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500 flex-wrap"






                  >






                    <span>Register</span>






                  </button>






                </div>













                <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 flex-wrap">






                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />






                  <span>






                    ออนไลน์: {onlineCount} / {members.length}






                  </span>






                </div>













                {activeTab === "members" && (






                  <button






                    onClick={() => setIsAddModalOpen(true)}






                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 font-medium text-white transition-colors hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 flex-wrap"






                  >






                    <Plus className="h-4 w-4" />






                    <span>เพิ่มสมาชิก (Register)</span>






                  </button>






                )}






              </div>






                                    <ConnectDiscordButton






                role={session?.role}






                profile={discordProfile}






                onDisconnected={() => {






                  setDiscordProfile(null);






                  localStorage.removeItem("ghostgang_discord_profile");






                }}






              />






            </header>













          <div className="mb-6">






            <GhostCheckInBar






              checkedIn={isCurrentCheckedIn}






              steamLinked={false}






              onToggle={handleGhostToggleCheckIn}






              timeline={ghostTimeline}






            />






          </div>













            {statusMessage && activeTab !== "account" && (






              <div






                className={`mb-6 aegis-toast border px-4 py-3 font-mono text-xs ${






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






                    label="ตัวจริง"






                    value={`${mainMembers.length} คน`}






                  />






                  <StatCard






                    icon={<Activity className="h-6 w-6" />}






                    iconClass="bg-amber-500/10 text-amber-400"






                    label="ตัวสำรอง"






                    value={`${subMembers.length} คน`}






                  />






                  <StatCard






                    icon={<Clock className="h-6 w-6" />}






                    iconClass="bg-emerald-500/10 text-emerald-400"






                    label={`รวมทั้งหมด (สูงสุด ${account.maxMembers})`}






                    value={`${members.length} / ${account.maxMembers} คน`}






                  />






                </div>













                <MemberSection
                    title="รายชื่อสมาชิก"
                    data={members}
                    badgeColor="border-red-500/30 bg-red-500/10 text-red-300"
                    sections={[
                      { key: "active", title: "รายชื่อตัวจริง", items: mainMembers },
                      { key: "reserve", title: "รายชื่อตัวสำรอง", items: subMembers },
                    ]}
                    canDelete={isAdmin}
                    onDelete={handleDeleteMember}
                    onResetPin={() => {}}
                  />






              </div>






            )}






            {activeTab === "checkin" && (






              <>






                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex-wrap">






                  <span>






                    {isAdmin






                      ? "โหมด Admin: สามารถเช็คชื่อแทนสมาชิกได้ทุกคน"






                      : isAuthenticated






                        ? `ล็อคสิทธิ์เช็คชื่อเฉพาะบัญชีตัวเอง: ${session.displayName}`






                        : "กรุณาล็อกอินก่อนจึงจะเช็คชื่อได้"}






                  </span>






                  {!isAuthenticated && (






                    <button






                      type="button"






                      onClick={() => setIsLoginModalOpen(true)}






                      className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-zinc-950 hover:bg-amber-400"






                    >






                      เข้าสู่ระบบ






                    </button>






                  )}






                </div>






                <CheckInRoom






                  members={members}






                  checkIns={checkIns}






                  setCheckIns={setCheckIns}






                  supabaseConfig={supabaseConfig}






                  session={session}






                  canUploadEvidence={canUploadEvidence}






                  onNotify={setStatusMessage}






                />






              </>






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






                resourceRequests={resourceRequests}






                setResourceRequests={setResourceRequests}






                session={session}






                onNotify={setStatusMessage}






              />






            )}






            {activeTab === "airdrop" && (






              <div ref={ghostRaidContainerRef} className="space-y-6">






                <GhostJobQuickBar activeJob={activeGhostJob} counts={ghostJobCounts} onSelectJob={handleGhostSelectJob} />






              <RaidEvidenceRoom






                members={members}






                raidLogs={raidLogs}






                setRaidLogs={setRaidLogs}






                supabaseConfig={supabaseConfig}






                session={session}






                canUploadEvidence={canUploadEvidence}






                onNotify={setStatusMessage}






              />






              </div>






            )}






            {activeTab === "summary" && (






              <div className="space-y-6">






              <GhostPodiumCard items={ghostLeaderboard} onSelectLeader={(item) => openDossierWithAvatar(item.name)} />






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






                          text:






                            err instanceof Error






                              ? err.message






                              : "ซิงก์การรีเซ็ตขึ้น Supabase ไม่สำเร็จ",






                        });






                      } catch {}






                    }






                  }






                }}






              />






            </div>






            )}






            {activeTab === "account" && (






              <div className="max-w-3xl space-y-6">






                {statusMessage && (






                  <div






                    className={`aegis-toast border px-4 py-3 font-mono text-xs ${






                      statusMessage.type === "success"






                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"






                        : "border-red-500/40 bg-red-500/10 text-red-300"






                    }`}






                  >






                    {statusMessage.text}






                  </div>






                )}













                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-sm text-zinc-300">






                  <h3 className="text-lg font-bold text-white">สถานะสิทธิ์ปัจจุบัน</h3>






                  <p className="mt-1 text-zinc-400">






                    สิทธิ์ Admin ถูกกำหนดตายตัวเฉพาะ <strong>Semi Gardos</strong> และ{" "}






                    <strong>Hunter Ghost</strong> เท่านั้น (ตัดสินตอน Register/Login ด้วยชื่อในเมือง +






                    PIN 4 หลัก)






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













      {isAddModalOpen && (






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






      <GhostMemberDossierModal onAvatarUpdated={(name, url) => { const k = name.trim().toLowerCase(); if (k) setSharedAvatarMap((prev) => ({ ...prev, [k]: url })); }} discordAvatarUrl={(() => { const nameKey = String(ghostDossierTarget?.name || "").trim().toLowerCase(); const idKey = ghostDossierTarget?.id != null ? String(ghostDossierTarget.id).trim().toLowerCase() : ""; const mapped = (nameKey && sharedAvatarMap[nameKey]) || (idKey && sharedAvatarMap[idKey]) || (nameKey === "reysanot" && sharedAvatarMap["semi gardos"]) || ""; if (mapped) return mapped; const myKey = String(discordProfile?.globalName || discordProfile?.username || "").trim().toLowerCase(); return nameKey && myKey && nameKey === myKey ? dossierAvatarUrl : ""; })()}






        member={ghostDossierTarget}






        score={ghostDossierScore}






        rank={ghostDossierRank > 0 ? ghostDossierRank : undefined}






        raidLogs={raidLogs}






        checkIns={checkIns}






        onClose={() => setSelectedDossierName(null)}






      />













      {isAdmin && resetTarget && (






        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">






          <div className="w-full max-w-sm overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">






            <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">






              <h3 className="text-lg font-bold text-white">รีเซ็ตรหัส PIN 4 หลัก</h3>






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






                สมาชิก: <strong className="text-white">{resetTarget.name}</strong>






              </p>






              <div>






                <label className="mb-1.5 block text-sm text-zinc-400">รหัสผ่านใหม่ 4 หลัก</label>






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






                  ยกเลิก






                </button>






                <button






                  type="submit"






                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"






                >






                  บันทึกรหัสใหม่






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






      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 flex-wrap">






        <div>






          <label className="block text-sm font-medium text-white">จำนวนสมาชิกสูงสุดในแก๊ง</label>






          <p className="mt-0.5 text-xs text-zinc-400">






            ปรับเพิ่ม-ลดได้ทันที (ขั้นต่ำตามจำนวนสมาชิกปัจจุบัน {minMembers} คน)






          </p>






        </div>













        <div className="flex items-center gap-2 flex-wrap">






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






          <label className="mb-1.5 block text-sm text-zinc-400">ชื่อแก๊ง (คำนำหน้า)</label>






          <input






            type="text"






            disabled={!isAdmin}






            value={account.gangPrefix}






            onChange={(e) => setAccount({ ...account, gangPrefix: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>













        <div>






          <label className="mb-1.5 block text-sm text-zinc-400">ชื่อแก๊ง (คำเน้นสีแดง)</label>






          <input






            type="text"






            disabled={!isAdmin}






            value={account.gangHighlight}






            onChange={(e) => setAccount({ ...account, gangHighlight: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>













        <div>






          <label className="mb-1.5 block text-sm text-zinc-400">ชื่อหัวเมนูซ้ายมือ (HQ)</label>






          <input






            type="text"






            disabled={!isAdmin}






            value={account.hqTitle}






            onChange={(e) => setAccount({ ...account, hqTitle: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>













        <div>






          <label className="mb-1.5 block text-sm text-zinc-400">ข้อความท้ายเมนูซ้ายมือ</label>






          <input






            type="text"






            disabled={!isAdmin}






            value={account.systemSubtitle}






            onChange={(e) => setAccount({ ...account, systemSubtitle: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>













        <div>






          <label className="mb-1.5 block text-sm text-zinc-400">ชื่อผู้ดูแลบัญชี</label>






          <input






            type="text"






            disabled={!isAdmin}






            value={account.adminName}






            onChange={(e) => setAccount({ ...account, adminName: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>













        <div>






          <label className="mb-1.5 block text-sm text-zinc-400">Discord / ช่องทางติดต่อ</label>






          <input






            type="text"






            disabled={!isAdmin}






            placeholder="เช่น username"






            value={account.discordTag}






            onChange={(e) => setAccount({ ...account, discordTag: e.target.value })}






            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






          />






        </div>






      </div>













      <div>






        <label className="mb-1.5 block text-sm text-zinc-400">หมายเหตุ</label>






        <textarea






          rows={3}






          disabled={!isAdmin}






          placeholder="บันทึกข้อมูลเพิ่มเติมของบัญชีหรือแก๊ง"






          value={account.note}






          onChange={(e) => setAccount({ ...account, note: e.target.value })}






          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-60"






        />






      </div>













      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 flex-wrap">






        <div className="flex items-center gap-2 text-xs text-emerald-400 flex-wrap">






          <span className="h-2 w-2 rounded-full bg-emerald-400" />






          <span>บันทึกอัตโนมัติลง LocalStorage แบบเรียลไทม์ (ไม่เก็บรูป base64)</span>






        </div>













        {isAdmin && (






          <button






            type="button"






            onClick={onReset}






            className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-700 flex-wrap"






          >






            <RotateCcw className="h-4 w-4" />






            <span>รีเซ็ตค่าเริ่มต้น</span>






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






      <div className="flex items-center gap-2.5 flex-wrap">






        <Database className="h-5 w-5 text-red-400" />






        <h3 className="text-lg font-bold text-white">สำรองและกู้คืนข้อมูล (JSON)</h3>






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






          className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 flex-wrap"






        >






          <Download className="h-4 w-4" />






          <span>ส่งออก JSON</span>






        </button>













        {isAdmin && (






          <>






            <button






              type="button"






              onClick={() => fileInputRef.current?.click()}






              className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 flex-wrap"






            >






              <Upload className="h-4 w-4" />






              <span>นำเข้า JSON</span>






            </button>













            <button






              type="button"






              onClick={onClearLocal}






              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 flex-wrap"






            >






              <Trash2 className="h-4 w-4" />






              <span>ล้างข้อมูลในเครื่อง</span>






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






      <div className="flex flex-wrap items-center justify-between gap-3 flex-wrap">






        <div>






          <h3 className="text-lg font-bold text-white">ซิงก์ข้อมูลบนคลาวด์ (Supabase)</h3>






          <p className="text-sm text-zinc-400">






            ใช้ตาราง `gang_backups` และ Bucket `gang-evidence` สำหรับรูปหลักฐานหลังบ้าน






          </p>






        </div>













        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-200 flex-wrap">






          <input






            type="checkbox"






            disabled={!isAdmin}






            checked={config.enabled}






            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}






            className="h-4 w-4 accent-red-600"






          />






          <span>เปิดใช้งานคลาวด์</span>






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






              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-50 flex-wrap"






            >






              <CloudUpload className="h-4 w-4" />






              <span>{isSyncing ? "กำลังซิงก์..." : "อัปโหลดขึ้นคลาวด์ (Push)"}</span>






            </button>













            <button






              type="button"






              disabled={isSyncing}






              onClick={onPull}






              className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 flex-wrap"






            >






              <CloudDownload className="h-4 w-4" />






              <span>{isSyncing ? "กำลังซิงก์..." : "ดึงจากคลาวด์ (Pull)"}</span>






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






    <div className="flex items-center gap-4 aegis-surface p-5 flex-wrap">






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
  sections,
  onDelete,






  onResetPin,






}: {






  title: string;






  data: Member[];






  badgeColor: string;






  canDelete: boolean;
  sections?: Array<{ key: string; title: string; items: Member[] }>;






  onDelete: (id: number) => void;






  onResetPin: (member: Member) => void;






}) {






  return (






    <section className="aegis-surface">






      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-6 py-4">






        <h3 className="text-lg font-semibold text-white">{title}</h3>






        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${badgeColor}`}>






          {data.length} คน






        </span>






      </div>













      <div className="overflow-x-auto">






        {data.length === 0 ? (






          <div className="px-6 py-10 text-center text-sm text-zinc-500">






            ยังไม่มีรายชื่อในหมวดนี้






          </div>






        ) : (






          <table className="w-full text-left text-sm">






            <thead className="hidden md:table-header-group border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase text-zinc-400">






              <tr>






                <th className="px-6 py-3">#</th>






                <th className="px-6 py-3">ชื่อในเมือง / นามแฝง</th>






                <th className="px-6 py-3">สิทธิ์</th>






                <th className="px-6 py-3">ตำแหน่ง</th>






                <th className="px-6 py-3">สถานะ</th>






                <th className="px-6 py-3 text-right">ออนรายวัน</th>






                <th className="px-6 py-3 text-right">ออนรายอาทิตย์</th>






                <th className="px-6 py-3 text-right">ออนรายเดือน</th>






                {canDelete && <th className="px-6 py-3 text-center">จัดการ</th>}






              </tr>






            </thead>






            <tbody className="divide-y divide-zinc-800/60">






              {(sections ?? [{ key: "all", title: title ?? "รายชื่อ", items: data }]).flatMap((sec) => [
                <tr key={`sec-${sec.key}`} className="bg-zinc-900/90">
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-2 text-xs font-semibold text-red-300">
                    {sec.title} ({sec.items.length})
                  </td>
                </tr>,
                ...sec.items.map((member, index) => {






                const sysRole = member.accountRole ?? resolveAccountRoleByName(member.name);






                return (






                  <tr key={member.id} className="transition-colors hover:bg-zinc-800/40">



                  <td colSpan={99} className="px-4 py-3 md:hidden">



                    <div className="text-sm font-semibold text-zinc-100">{member.name} <span className="font-normal text-zinc-400">{String((member as { position?: string; role?: string }).position || (member as { role?: string }).role || "")}</span></div>



                    <div className="mt-0.5 text-xs text-zinc-400">{String((member as { gender?: string; sex?: string }).gender || (member as { sex?: string }).sex || "-")}</div>



                  </td>






                    <td className="hidden md:table-cell px-6 py-3.5 text-zinc-500">{index + 1}</td>






                    <td className="hidden md:table-cell px-6 py-3.5">






                      <div className="font-medium text-zinc-100">{member.name}</div>






                      <div className="text-xs text-zinc-500">{member.nickname}</div>






                    </td>






                    <td className="hidden md:table-cell px-6 py-3.5">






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






                    <td className="hidden md:table-cell px-6 py-3.5 text-zinc-300">{member.position}</td>






                    <td className="hidden md:table-cell px-6 py-3.5">






                      <StatusBadge status={member.status} />






                    </td>






                    <td className="hidden md:table-cell px-6 py-3.5 text-right text-zinc-300">






                      {member.dailyHours} ชม.






                    </td>






                    <td className="hidden md:table-cell px-6 py-3.5 text-right text-zinc-300">






                      {member.weeklyHours} ชม.






                    </td>






                    <td className="hidden md:table-cell px-6 py-3.5 text-right font-medium text-white">






                      {member.monthlyHours} ชม.






                    </td>






                    {canDelete && (






                      <td className="hidden md:table-cell px-6 py-3.5 text-center">






                        <div className="inline-flex items-center gap-1 flex-wrap">






                          <button






                            type="button"






                            onClick={() => onResetPin(member)}






                            className="rounded-md px-2 py-1 text-xs text-amber-300 transition-colors hover:bg-amber-500/10"






                            title="รีเซ็ตรหัส PIN 4 หลัก"






                          >






                            รีเซ็ต PIN






                          </button>






                          <button






                            onClick={() => onDelete(member.id)}






                            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"






                            title="ลบรายชื่อ"






                          >






                            <Trash2 className="h-4 w-4" />






                          </button>






                        </div>






                      </td>
                    )}





                  </tr>
                    );
                    }),




















                            ])}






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






          <h3 className="text-lg font-bold text-white">เพิ่มสมาชิก (Register)</h3>






          <button onClick={onClose} className="text-zinc-400 transition-colors hover:text-white">






            <X className="h-5 w-5" />






          </button>






        </div>













        <form onSubmit={onSubmit} className="space-y-4 p-6">






          <div>






            <label className="mb-1.5 block text-sm text-zinc-400">






              ชื่อในเมือง (Username) *






            </label>






            <input






              type="text"






              required






              placeholder="เช่น Semi Gardos หรือ Hunter Ghost"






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






                ชื่อในเมืองนี้มีในระบบแล้ว ไม่สามารถใช้ซ้ำได้






              </p>






            ) : (






              <p className="mt-1 text-xs text-zinc-500">






                สิทธิ์ที่จะได้รับ:{" "}






                <strong className={previewRole === "Admin" ? "text-red-400" : "text-zinc-300"}>






                  {previewRole}






                </strong>






              </p>






            )}






          </div>













          <div>






            <label className="mb-1.5 block text-sm text-zinc-400">






              รหัสผ่าน 4 หลัก (เข้ารหัส SHA-256) *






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






            <label className="mb-1.5 block text-sm text-zinc-400">ชื่อเล่น / นามแฝง</label>






            <input






              type="text"






              placeholder="เช่น ชาย"






              value={formData.nickname}






              onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}






              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"






            />






          </div>













          <div className="grid grid-cols-2 gap-4">






            <div>






              <label className="mb-1.5 block text-sm text-zinc-400">ประเภท</label>






              <select






                value={formData.role}






                onChange={(e) =>






                  setFormData({ ...formData, role: e.target.value as MemberForm["role"] })






                }






                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none"






              >






                <option value="ตัวจริง">ตัวจริง</option>






                <option value="ตัวสำรอง">ตัวสำรอง</option>






              </select>






            </div>













            <div>






              <label className="mb-1.5 block text-sm text-zinc-400">ตำแหน่ง</label>






              <input






                type="text"






                placeholder="เช่น Boss, Fighter"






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






              ยกเลิก






            </button>






            <button






              type="submit"






              disabled={isDuplicateName}






              className="rounded-lg bg-red-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"






            >






              ลงทะเบียน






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













  const provisionMemberAvatarSlot = async (memberName: string, memberId?: string | number) => {





    const cleanName = memberName.trim();





    if (!cleanName && !memberId) return;





    try {





      await fetch("/api/members/avatar", {





        method: "POST",





        headers: { "Content-Type": "application/json" },





        body: JSON.stringify({





          action: "provision",





          memberName: cleanName,





          memberId: memberId ?? null,





        }),





      });





    } catch {





      // ไม่ให้ขัดจังหวะการสมัคร





    }





  };






  return (






    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">






      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">






        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">






          <h3 className="text-lg font-bold text-white">เข้าสู่ระบบสมาชิก</h3>






          <button onClick={onClose} className="text-zinc-400 transition-colors hover:text-white">






            <X className="h-5 w-5" />






          </button>






        </div>













        <form onSubmit={onSubmit} className="space-y-4 p-6">






          <div>






            <label className="mb-1.5 block text-sm text-zinc-400">ชื่อในเมือง</label>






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






            <label className="mb-1.5 block text-sm text-zinc-400">รหัสผ่าน 4 หลัก</label>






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






              ยกเลิก






            </button>






            <button






              type="submit"






              className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-500"






            >






              เข้าสู่ระบบ






            </button>






          </div>






        </form>






      </div>













    </div>






  );






}



























