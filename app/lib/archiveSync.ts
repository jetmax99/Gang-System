import type { MonthlyArchiveRecord } from "../components/EvidenceModules";
import type { SupabaseConfig } from "./supabaseSync";

type ArchiveRow = {
  id: string;
  month_key: string;
  archived_at: string;
  archived_by: string;
  total_check_ins: number;
  total_raids: number;
  counts_by_type: MonthlyArchiveRecord["countsByType"];
  top3: MonthlyArchiveRecord["top3"];
};

function hasSupabaseConfig(cfg: SupabaseConfig): boolean {
  return Boolean(cfg?.url && cfg?.anonKey);
}

function buildHeaders(cfg: SupabaseConfig): HeadersInit {
  return {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=minimal",
  };
}

export async function fetchMonthlyArchivesFromSupabase(
  cfg: SupabaseConfig
): Promise<MonthlyArchiveRecord[]> {
  if (!hasSupabaseConfig(cfg)) return [];

  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/monthly_archives?select=*&order=month_key.desc,archived_at.desc`;
  const res = await fetch(endpoint, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`โหลดคลังประวัติไม่สำเร็จ (${res.status})`);
  }

  const rows = (await res.json()) as ArchiveRow[];
  return rows.map((r) => ({
    id: r.id,
    monthKey: r.month_key,
    archivedAt: r.archived_at,
    archivedBy: r.archived_by,
    totalCheckIns: r.total_check_ins,
    totalRaids: r.total_raids,
    countsByType: r.counts_by_type ?? {
      Airdrop: 0,
      งัดร้าน: 0,
      งัดธนาคาร: 0,
      งัดร้านปืน: 0,
    },
    top3: Array.isArray(r.top3) ? r.top3 : [],
  }));
}

export async function upsertMonthlyArchiveToSupabase(
  cfg: SupabaseConfig,
  archive: MonthlyArchiveRecord
): Promise<void> {
  if (!hasSupabaseConfig(cfg)) return;

  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/monthly_archives`;
  const payload: ArchiveRow = {
    id: archive.id,
    month_key: archive.monthKey,
    archived_at: archive.archivedAt,
    archived_by: archive.archivedBy,
    total_check_ins: archive.totalCheckIns,
    total_raids: archive.totalRaids,
    counts_by_type: archive.countsByType,
    top3: archive.top3,
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: buildHeaders(cfg),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`บันทึกคลังประวัติขึ้น Supabase ไม่สำเร็จ (${res.status})`);
  }
}

export async function deleteMonthlyArchiveFromSupabase(
  cfg: SupabaseConfig,
  archiveId: string
): Promise<void> {
  if (!hasSupabaseConfig(cfg)) return;

  const endpoint = `${cfg.url.replace(/\/+$/, "")}/rest/v1/monthly_archives?id=eq.${encodeURIComponent(archiveId)}`;
  const res = await fetch(endpoint, {
    method: "DELETE",
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
  });

  if (!res.ok) {
    throw new Error(`ลบคลังประวัติบน Supabase ไม่สำเร็จ (${res.status})`);
  }
}

export async function deleteMonthRecordsFromSupabase(
  cfg: SupabaseConfig,
  monthKey: string
): Promise<void> {
  if (!hasSupabaseConfig(cfg)) return;

  const base = cfg.url.replace(/\/+$/, "");
  const pattern = encodeURIComponent(`${monthKey}-*`);
  const headers = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
  };

  // ลบเฉพาะแถวที่ date ขึ้นต้นด้วย YYYY-MM (ปรับชื่อคอลัมน์/ตารางให้ตรงกับ supabaseSync.ts ถ้าต่างกัน)
  const [checkInsRes, raidsRes] = await Promise.all([
    fetch(`${base}/rest/v1/check_ins?date=like.${pattern}`, { method: "DELETE", headers }),
    fetch(`${base}/rest/v1/raid_logs?date=like.${pattern}`, { method: "DELETE", headers }),
  ]);

  if (!checkInsRes.ok || !raidsRes.ok) {
    throw new Error(
      `ลบรอบเดือนบน Supabase ไม่ครบ (check_ins: ${checkInsRes.status}, raid_logs: ${raidsRes.status})`
    );
  }
}