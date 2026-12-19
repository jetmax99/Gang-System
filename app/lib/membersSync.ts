import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type GangMemberRow = {
  id: string;
  name?: string;
  role?: string;
  position?: string;
  is_online?: boolean;
  daily_hours?: number;
  weekly_hours?: number;
  monthly_hours?: number;
  [key: string]: unknown;
};

let clientCache: SupabaseClient | null = null;

function getClient(): SupabaseClient | null {
  if (clientCache) return clientCache;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  clientCache = createClient(url, key);
  return clientCache;
}

export async function fetchMembersFromCloud(): Promise<GangMemberRow[] | null> {
  const sb = getClient();
  if (!sb) return null;
  const { data, error } = await sb.from("gang_members").select("*");
  if (error) return null;
  return (data ?? []) as GangMemberRow[];
}

export function subscribeMembersLive(handlers: {
  onInsertOrUpdate: (row: GangMemberRow) => void;
  onDelete: (id: string) => void;
  onFallbackReload?: () => void;
}): () => void {
  const sb = getClient();
  if (!sb) return () => {};

  const channel = sb.channel("gang-members-live-sync");
  // Cast as any to stay compatible across @supabase/realtime-js overload versions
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
