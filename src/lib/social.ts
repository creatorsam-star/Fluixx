import { supabase } from "./supabase";

export type ProfileSearchResult = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  is_private: boolean;
};

export async function searchProfiles(term: string): Promise<ProfileSearchResult[]> {
  const query = term.trim().replace(/^@/, "");
  if (query.length < 2) return [];
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to discover FLUIXX accounts.");

  const { data: blockRows, error: blockError } = await supabase.from("user_blocks").select("blocked_id");
  if (blockError) throw blockError;
  const blockedIds = new Set((blockRows ?? []).map(row => row.blocked_id));
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, is_private")
    .ilike("username", `%${query}%`)
    .neq("id", user.id)
    .limit(20);
  if (error) throw error;
  return ((data ?? []) as ProfileSearchResult[]).filter(profile => !blockedIds.has(profile.id));
}

export async function getMyFollowStatus(targetUserId: string): Promise<"none" | "pending" | "accepted"> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) return "none";
  const { data, error } = await supabase
    .from("user_follows")
    .select("status")
    .eq("follower_id", user.id)
    .eq("following_id", targetUserId)
    .maybeSingle();
  if (error) throw error;
  return (data?.status as "pending" | "accepted" | undefined) ?? "none";
}

export async function followUser(targetUserId: string): Promise<"pending" | "accepted"> {
  const { data, error } = await supabase.rpc("follow_user", { target_user_id: targetUserId });
  if (error) throw error;
  return data as "pending" | "accepted";
}

export async function unfollowUser(targetUserId: string): Promise<void> {
  const { error } = await supabase.rpc("unfollow_user", { target_user_id: targetUserId });
  if (error) throw error;
}

export type FollowRequest = { follower_id: string; created_at: string; username: string; display_name: string };

export async function listFollowRequests(): Promise<FollowRequest[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to view requests.");
  const { data, error } = await supabase
    .from("user_follows")
    .select("follower_id, created_at, profiles!user_follows_follower_id_fkey(username, display_name)")
    .eq("following_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    follower_id: row.follower_id,
    created_at: row.created_at,
    username: row.profiles?.username ?? "unknown",
    display_name: row.profiles?.display_name ?? "FLUIXX user",
  }));
}

export async function respondToFollowRequest(requesterId: string, approve: boolean): Promise<void> {
  const { error } = await supabase.rpc("respond_to_follow_request", {
    requester_id: requesterId,
    approve,
  });
  if (error) throw error;
}

export async function getMyFollowCounts(): Promise<{ followers: number; following: number }> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) return { followers: 0, following: 0 };
  const [followers, following] = await Promise.all([
    supabase.from("user_follows").select("*", { count: "exact", head: true }).eq("following_id", user.id).eq("status", "accepted"),
    supabase.from("user_follows").select("*", { count: "exact", head: true }).eq("follower_id", user.id).eq("status", "accepted"),
  ]);
  if (followers.error) throw followers.error;
  if (following.error) throw following.error;
  return { followers: followers.count ?? 0, following: following.count ?? 0 };
}

export async function blockUser(targetUserId: string): Promise<void> {
  const { error } = await supabase.rpc("block_user", { target_user_id: targetUserId });
  if (error) throw error;
}

export async function unblockUser(targetUserId: string): Promise<void> {
  const { error } = await supabase.rpc("unblock_user", { target_user_id: targetUserId });
  if (error) throw error;
}

export async function listMyBlockedUsers(): Promise<string[]> {
  const { data, error } = await supabase.from("user_blocks").select("blocked_id");
  if (error) throw error;
  return (data ?? []).map(row => row.blocked_id);
}

export type ConnectionProfile = { id: string; username: string; display_name: string };

export async function listConnections(kind: "followers" | "following"): Promise<ConnectionProfile[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to view connections.");
  const query = kind === "following"
    ? supabase.from("user_follows").select("following_id, profiles!user_follows_following_id_fkey(id, username, display_name)").eq("follower_id", user.id).eq("status", "accepted")
    : supabase.from("user_follows").select("follower_id, profiles!user_follows_follower_id_fkey(id, username, display_name)").eq("following_id", user.id).eq("status", "accepted");
  const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: kind === "following" ? row.following_id : row.follower_id,
    username: row.profiles?.username ?? "unknown",
    display_name: row.profiles?.display_name ?? "FLUIXX user",
  }));
}

export type UserReportReason = "spam" | "harassment" | "impersonation" | "inappropriate_content" | "other";

export async function reportUser(targetUserId: string, reason: UserReportReason): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Sign in to report an account.");
  if (user.id === targetUserId) throw new Error("You cannot report your own account.");
  const { error } = await supabase.from("user_reports").insert({
    reporter_id: user.id,
    reported_user_id: targetUserId,
    reason,
  });
  if (error) throw error;
}

export async function listMyCloseFriends(): Promise<ConnectionProfile[]> {
  const user = await supabase.auth.getUser();
  if (user.error) throw user.error;
  if (!user.data.user) throw new Error("Sign in to manage close friends.");
  const { data, error } = await supabase.from("user_close_friends")
    .select("friend_id").eq("owner_id", user.data.user.id).order("created_at", { ascending: false });
  if (error) throw error;
  const ids = (data ?? []).map((row: any) => row.friend_id);
  if (!ids.length) return [];
  const { data: profiles, error: profileError } = await supabase.from("profiles").select("id,username,display_name").in("id", ids);
  if (profileError) throw profileError;
  const map = new Map((profiles ?? []).map((profile: any) => [profile.id, profile]));
  return ids.map((id: string) => ({ id, username: map.get(id)?.username ?? "unknown", display_name: map.get(id)?.display_name ?? "FLUIXX user" }));
}

export async function addCloseFriend(friendId: string): Promise<void> {
  const user = await supabase.auth.getUser();
  if (user.error) throw user.error;
  if (!user.data.user) throw new Error("Sign in to manage close friends.");
  const { error } = await supabase.from("user_close_friends").insert({ owner_id: user.data.user.id, friend_id: friendId });
  if (error) throw error;
}

export async function removeCloseFriend(friendId: string): Promise<void> {
  const user = await supabase.auth.getUser();
  if (user.error) throw user.error;
  if (!user.data.user) throw new Error("Sign in to manage close friends.");
  const { error } = await supabase.from("user_close_friends").delete().eq("owner_id", user.data.user.id).eq("friend_id", friendId);
  if (error) throw error;
}
