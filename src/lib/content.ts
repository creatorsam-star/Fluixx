import { supabase } from "./supabase";

export type FeedPost = {
  id: string;
  author_id: string;
  media_path: string;
  media_type: "image" | "video";
  caption: string;
  visibility: "public" | "followers";
  created_at: string;
  author?: { username: string; display_name: string } | null;
  mediaUrl?: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
};

export type StoryItem = {
  id: string;
  author_id: string;
  media_path: string;
  media_type: "image" | "video";
  caption: string;
  audience: "public" | "followers" | "close_friends";
  expires_at: string;
  created_at: string;
  author?: { username: string; display_name: string } | null;
  mediaUrl?: string;
};

async function currentUserId() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in to use FLUIXX.");
  return user.id;
}

async function signedMedia(path: string) {
  const { data, error } = await supabase.storage.from("user-media").createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function publishPost(mediaPath: string, mediaType: "image" | "video", caption: string, visibility: "public" | "followers", remixOf?: string | null) {
  const userId = await currentUserId();
  const { data, error } = await supabase.from("posts").insert({
    author_id: userId, media_path: mediaPath, media_type: mediaType,
    caption: caption.trim().slice(0, 2200), visibility, remix_of: remixOf ?? null,
  }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function publishStory(mediaPath: string, mediaType: "image" | "video", caption: string, audience: "public" | "followers" | "close_friends" = "followers") {
  const userId = await currentUserId();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase.from("stories").insert({
    author_id: userId, media_path: mediaPath, media_type: mediaType,
    caption: caption.trim().slice(0, 500), audience, expires_at: expiresAt,
  }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function loadFeed(limit = 30): Promise<FeedPost[]> {
  const userId = await currentUserId();
  const { data, error } = await supabase.from("posts")
    .select("id, author_id, media_path, media_type, caption, visibility, created_at")
    .order("created_at", { ascending: false }).limit(Math.min(Math.max(limit, 1), 50));
  if (error) throw error;
  const rows = data ?? [];
  // Lightweight on-device For You ranking using recent first-party interaction signals.
  // The database RLS limits these signals to the signed-in viewer.
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [signalsResult, followsResult] = await Promise.all([
    supabase.from("feed_events").select("post_id,event_type,watch_ms,created_at").eq("user_id", userId).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    supabase.from("user_follows").select("following_id").eq("follower_id", userId).eq("status", "accepted").limit(1000),
  ]);
  if (signalsResult.error) throw signalsResult.error;
  if (followsResult.error) throw followsResult.error;
  const signals = signalsResult.data ?? [];
  const followedAuthors = new Set((followsResult.data ?? []).map(row => row.following_id));
  const negativePosts = new Set(signals.filter(row => row.event_type === "not_interested").map(row => row.post_id));
  const authorAffinity = new Map<string, number>();
  for (const signal of signals) {
    const post = rows.find(row => row.id === signal.post_id);
    if (!post) continue;
    const weight = signal.event_type === "complete" ? 4 : signal.event_type === "like" ? 5 : signal.event_type === "share" ? 7 : signal.event_type === "comment" ? 6 : signal.event_type === "watch" ? Math.min(3, signal.watch_ms / 10000) : 0;
    authorAffinity.set(post.author_id, (authorAffinity.get(post.author_id) ?? 0) + weight);
  }
  const rankedRows = rows.filter(row => !negativePosts.has(row.id)).sort((a, b) => {
    const score = (row: typeof a) => {
      const ageHours = Math.max(0, (Date.now() - new Date(row.created_at).getTime()) / 3600000);
      const freshness = 12 * Math.exp(-ageHours / 36);
      const followBoost = followedAuthors.has(row.author_id) ? 10 : 0;
      const affinity = Math.min(15, authorAffinity.get(row.author_id) ?? 0);
      return freshness + followBoost + affinity;
    };
    return score(b) - score(a);
  });
  // Record impressions asynchronously; a failed analytics write must not break the feed.
  if (rankedRows.length) {
    void supabase.from("feed_events").insert(rankedRows.map(row => ({ user_id: userId, post_id: row.id, event_type: "impression" }))).then(() => undefined);
  }
  const authorIds = [...new Set(rankedRows.map(row => row.author_id))];
  const { data: profiles, error: profileError } = authorIds.length ? await supabase.from("profiles").select("id,username,display_name").in("id", authorIds) : { data: [], error: null };
  if (profileError) throw profileError;
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  const ids = rows.map(row => row.id);
  const [likesResult, commentsResult] = ids.length ? await Promise.all([
    supabase.from("post_likes").select("post_id,user_id").in("post_id", ids),
    supabase.from("post_comments").select("post_id").in("post_id", ids),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (likesResult.error) throw likesResult.error;
  if (commentsResult.error) throw commentsResult.error;
  return Promise.all(rankedRows.map(async (row: any) => {
    let mediaUrl: string | undefined;
    try { mediaUrl = await signedMedia(row.media_path); } catch { /* content may have been removed */ }
    const likes = (likesResult.data ?? []).filter(item => item.post_id === row.id);
    return {
      ...row, author: profileMap.get(row.author_id) ?? null,
      mediaUrl, likeCount: likes.length, likedByMe: likes.some(item => item.user_id === userId),
      commentCount: (commentsResult.data ?? []).filter(item => item.post_id === row.id).length,
    } as FeedPost;
  }));
}

export async function togglePostLike(postId: string, liked: boolean) {
  const userId = await currentUserId();
  const result = liked
    ? await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId)
    : await supabase.from("post_likes").insert({ post_id: postId, user_id: userId });
  if (result.error) throw result.error;
}

export async function listPostComments(postId: string) {
  const { data, error } = await supabase.from("post_comments")
    .select("id,author_id,body,created_at")
    .eq("post_id", postId).order("created_at", { ascending: true }).limit(100);
  if (error) throw error;
  const authorIds = [...new Set((data ?? []).map((row: any) => row.author_id))];
  const { data: profiles, error: profileError } = authorIds.length ? await supabase.from("profiles").select("id,username,display_name").in("id", authorIds) : { data: [], error: null };
  if (profileError) throw profileError;
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  return (data ?? []).map((row: any) => ({ ...row, author: profileMap.get(row.author_id) ?? null }));
}

export async function addPostComment(postId: string, body: string) {
  const userId = await currentUserId();
  const text = body.trim();
  if (!text || text.length > 2000) throw new Error("Comments must contain 1–2,000 characters.");
  const { error } = await supabase.from("post_comments").insert({ post_id: postId, author_id: userId, body: text });
  if (error) throw error;
}

export async function loadStories(): Promise<StoryItem[]> {
  await currentUserId();
  const { data, error } = await supabase.from("stories")
    .select("id,author_id,media_path,media_type,caption,audience,expires_at,created_at")
    .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(40);
  if (error) throw error;
  const authorIds = [...new Set((data ?? []).map((row: any) => row.author_id))];
  const { data: profiles, error: profileError } = authorIds.length ? await supabase.from("profiles").select("id,username,display_name").in("id", authorIds) : { data: [], error: null };
  if (profileError) throw profileError;
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  return Promise.all((data ?? []).map(async (row: any) => {
    let mediaUrl: string | undefined;
    try { mediaUrl = await signedMedia(row.media_path); } catch { /* expired or inaccessible */ }
    return { ...row, author: profileMap.get(row.author_id) ?? null, mediaUrl } as StoryItem;
  }));
}

export async function recordStoryView(storyId: string) {
  const userId = await currentUserId();
  const { error } = await supabase.from("story_views").upsert({ story_id: storyId, viewer_id: userId }, { onConflict: "story_id,viewer_id" });
  if (error) throw error;
}

export async function saveCreatorSettings(category: string, websiteUrl: string) {
  const userId = await currentUserId();
  const { error } = await supabase.from("creator_settings").upsert({
    user_id: userId, creator_mode: true, category: category.trim().slice(0, 40),
    website_url: websiteUrl.trim() || null, updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function getCreatorSettings() {
  const userId = await currentUserId();
  const { data, error } = await supabase.from("creator_settings").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function recordFeedEvent(postId: string, eventType: "watch" | "share" | "like" | "comment" | "not_interested" | "complete", watchMs = 0) {
  const userId = await currentUserId();
  const { error } = await supabase.from("feed_events").insert({
    user_id: userId, post_id: postId, event_type: eventType,
    watch_ms: Math.max(0, Math.min(Math.floor(watchMs), 86400000)),
  });
  if (error) throw error;
}

export async function toggleSavedPost(postId: string, saved: boolean) {
  const userId = await currentUserId();
  const result = saved
    ? await supabase.from("saved_posts").delete().eq("user_id", userId).eq("post_id", postId)
    : await supabase.from("saved_posts").insert({ user_id: userId, post_id: postId });
  if (result.error) throw result.error;
}

export async function listSavedPostIds(): Promise<string[]> {
  const userId = await currentUserId();
  const { data, error } = await supabase.from("saved_posts").select("post_id").eq("user_id", userId).limit(500);
  if (error) throw error;
  return (data ?? []).map(row => row.post_id);
}

export async function loadSavedPosts(): Promise<FeedPost[]> {
  const userId = await currentUserId();
  const { data: savedRows, error: savedError } = await supabase.from("saved_posts")
    .select("post_id,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500);
  if (savedError) throw savedError;
  const savedIds = (savedRows ?? []).map(row => row.post_id);
  if (!savedIds.length) return [];
  const { data: rows, error } = await supabase.from("posts")
    .select("id,author_id,media_path,media_type,caption,visibility,created_at")
    .in("id", savedIds);
  if (error) throw error;
  const byId = new Map((rows ?? []).map(row => [row.id, row]));
  const ordered = savedIds.map(id => byId.get(id)).filter(Boolean) as any[];
  const authorIds = [...new Set(ordered.map(row => row.author_id))];
  const postIds = ordered.map(row => row.id);
  const [profilesResult, likesResult, commentsResult] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name").in("id", authorIds),
    supabase.from("post_likes").select("post_id,user_id").in("post_id", postIds),
    supabase.from("post_comments").select("post_id").in("post_id", postIds),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (likesResult.error) throw likesResult.error;
  if (commentsResult.error) throw commentsResult.error;
  const profiles = new Map((profilesResult.data ?? []).map(profile => [profile.id, profile]));
  return Promise.all(ordered.map(async row => {
    let mediaUrl: string | undefined;
    try { mediaUrl = await signedMedia(row.media_path); } catch { /* private or removed media */ }
    const likes = (likesResult.data ?? []).filter(item => item.post_id === row.id);
    return {
      ...row, author: profiles.get(row.author_id) ?? null, mediaUrl,
      likeCount: likes.length, likedByMe: likes.some(item => item.user_id === userId),
      commentCount: (commentsResult.data ?? []).filter(item => item.post_id === row.id).length,
    } as FeedPost;
  }));
}
