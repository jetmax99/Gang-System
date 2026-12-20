import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type GangMemberRow = {
  id: string;
  name?: string;
  nickname?: string;
  role?: string;
  position?: string;
  is_online?: boolean;
  daily_hours?: number;
  weekly_hours?: number;
  monthly_hours?: number;
  pin_hash?: string | null;
  account_role?: string;
  updated_at?: string;
  [key: string]: unknown;
  discord_id?: string | null;
  discord_username?: string | null;
  avatar_url?: string | null;
};

let clientCache: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  if (clientCache) return clientCache;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  clientCache = createClient(url, key);
  return clientCache;
}

export async function fetchMembersFromCloud(): Promise<GangMemberRow[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("gang_members")
    .select("*")
    .order("updated_at", { ascending: true });
  if (error) {
    console.error("[membersSync] fetch error:", error.message);
    return null;
  }
  return (data ?? []) as GangMemberRow[];
}

export async function upsertMemberToCloud(row: GangMemberRow): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const payload: GangMemberRow = {
    ...row,
    id: String(row.id),
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb
    .from("gang_members")
    .upsert(payload, { onConflict: "id" });
  if (error) {
    console.error("[membersSync] upsert error:", error.message);
    return false;
  }
  return true;
}

export async function deleteMemberFromCloud(id: string | number): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) {
    console.error("[membersSync] delete error: missing supabase client");
    return false;
  }
  const targetId = String(id).trim();
  const { data, error } = await sb
    .from("gang_members")
    .delete()
    .eq("id", targetId)
    .select("id");
  if (error) {
    console.error("[membersSync] delete error:", error.message);
    return false;
  }
  if (!data || data.length === 0) {
    console.warn("[membersSync] delete matched 0 rows for id:", targetId);
    return false;
  }
  return true;
}

export function subscribeMembersLive(handlers: {
  onInsertOrUpdate: (row: GangMemberRow) => void;
  onDelete: (id: string) => void;
  onFallbackReload?: () => void;
}): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb.channel("gang-members-live-sync");
  (channel as any)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "gang_members" },
      (payload: { eventType?: string; new?: GangMemberRow; old?: { id?: string } }) => {
        if (payload.eventType === "DELETE" && payload.old?.id) {
          handlers.onDelete(String(payload.old.id));
        } else if (payload.new) {
          handlers.onInsertOrUpdate(payload.new);
        } else {
          handlers.onFallbackReload?.();
        }
      }
    )
    .subscribe((status: string) => {
      if (status === "SUBSCRIBED") {
        handlers.onFallbackReload?.();
      }
    });

  return () => {
    void sb.removeChannel(channel);
  };
}