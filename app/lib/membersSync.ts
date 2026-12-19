import { createClient, type SupabaseClient } from "@supabase/supabase-js";
export type GangMember = { id: string; name: string; is_online?: boolean; last_seen?: string; [k: string]: unknown };
let sb: SupabaseClient | null = null;
const getClient = () => sb ??= (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) : null);
export async function fetchMembersFromCloud(): Promise<GangMember[] | null> {
  const c = getClient(); if (!c) return null;
  const { data, error } = await c.from("gang_members").select("*").order("name");
  return error ? null : (data ?? []) as GangMember[];
}
export function subscribeMembersLive(h: { onInsertOrUpdate: (m: GangMember) => void; onDelete: (id: string) => void; onFallbackReload?: () => void }) {
  const c = getClient(); if (!c) return () => {};
  const ch = c.channel("gang-members-live")
    .on("postgres_changes" as any, { event: "*", schema: "public", table: "gang_members" }, (p: { eventType?: string; new?: GangMember; old?: { id?: string } }) => {
      if (p.eventType === "DELETE" && p.old?.id) h.onDelete(p.old.id);
      else if (p.new) h.onInsertOrUpdate(p.new);
      else h.onFallbackReload?.();
    })
    .subscribe((s: any) => { if (s === "SUBSCRIBED") h.onFallbackReload?.(); });
  return () => { c.removeChannel(ch); };
}
