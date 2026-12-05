import { supabase } from "./supabase";

export type AppNotification = {
  id: string;
  kind: "follow" | "like" | "comment" | "story_view" | "message" | "system";
  message: string;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
  actor_id: string | null;
  actor?: { username: string; display_name: string } | null;
};

export async function listNotifications(): Promise<AppNotification[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to view notifications.");
  const { data, error } = await supabase.from("notifications")
    .select("id,kind,message,entity_id,read_at,created_at,actor_id")
    .order("created_at", { ascending: false }).limit(60);
  if (error) throw error;
  const actorIds = [...new Set((data ?? []).map(row => row.actor_id).filter(Boolean))] as string[];
  const { data: profiles, error: profileError } = actorIds.length
    ? await supabase.from("profiles").select("id,username,display_name").in("id", actorIds)
    : { data: [], error: null };
  if (profileError) throw profileError;
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  return (data ?? []).map(row => ({
    ...row,
    actor: row.actor_id ? profileMap.get(row.actor_id) ?? null : null,
  })) as AppNotification[];
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase.from("notifications")
    .update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to update notifications.");
  const { error } = await supabase.from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", user.id).is("read_at", null);
  if (error) throw error;
}
