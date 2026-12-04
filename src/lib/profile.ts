import { supabase } from "./supabase";

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  is_private: boolean;
};

export async function getMyProfile(userId: string) {
  if (!supabase) throw new Error("FLUIXX backend is not configured yet.");
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, is_private")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function saveMyProfile(profile: Pick<Profile, "id" | "username" | "display_name" | "bio" | "is_private">) {
  if (!supabase) throw new Error("FLUIXX backend is not configured yet.");
  const username = profile.username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new Error("Username must be 3–20 characters and use only letters, numbers, or underscores.");
  }
  if (profile.display_name.trim().length < 1 || profile.display_name.trim().length > 40) {
    throw new Error("Display name must be between 1 and 40 characters.");
  }
  if (profile.bio.length > 160) throw new Error("Bio must be 160 characters or fewer.");

  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      ...profile,
      username,
      display_name: profile.display_name.trim(),
      bio: profile.bio.trim(),
      updated_at: new Date().toISOString(),
    })
    .select("id, username, display_name, bio, avatar_url, is_private")
    .single();
  if (error) throw error;
  return data as Profile;
}
