import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

// Fetch every page instead of silently stopping at the project's REST row limit.
async function fetchAllRows(query: any) {
  const rows: any[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) return { data: null, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return { data: rows, error: null };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") ?? "";
  const jwt = authorization.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Server configuration incomplete" }, 500);

  const auth = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(jwt);
  if (authError || !authData.user) return json({ error: "Your session is invalid. Sign in again." }, 401);
  const user = authData.user;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const body = await req.json().catch(() => ({}));
  const action = body?.action;

  if (action === "export") {
    const { data: profile, error: profileError } = await admin.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (profileError) return json({ error: "Could not export profile data." }, 500);
    const [media, posts, stories, follows, blocks, likes, comments, reports, memberships, notifications, creator, push, saved, feedEvents, storyViews, closeFriends, receipts, streaks, calls, liveRooms, liveMemberships, entitlements, creatorMetrics] = await Promise.all([
      fetchAllRows(admin.from("user_media").select("*").eq("user_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("posts").select("*").eq("author_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("stories").select("*").eq("author_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("user_follows").select("*").or("follower_id.eq." + user.id + ",following_id.eq." + user.id).order("created_at", { ascending: true }).order("follower_id", { ascending: true }).order("following_id", { ascending: true })),
      fetchAllRows(admin.from("user_blocks").select("*").or("blocker_id.eq." + user.id + ",blocked_id.eq." + user.id).order("created_at", { ascending: true }).order("blocker_id", { ascending: true }).order("blocked_id", { ascending: true })),
      fetchAllRows(admin.from("post_likes").select("*").eq("user_id", user.id).order("created_at", { ascending: true }).order("post_id", { ascending: true })),
      fetchAllRows(admin.from("post_comments").select("*").eq("author_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("user_reports").select("id,reporter_id,reported_user_id,reason,details,status,created_at").eq("reporter_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("conversation_members").select("conversation_id,joined_at,last_read_at").eq("user_id", user.id).order("joined_at", { ascending: true }).order("conversation_id", { ascending: true })),
      fetchAllRows(admin.from("notifications").select("*").eq("recipient_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      admin.from("creator_settings").select("*").eq("user_id", user.id).maybeSingle(),
      fetchAllRows(admin.from("device_push_tokens").select("platform,device_label,enabled,created_at").eq("user_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("saved_posts").select("*").eq("user_id", user.id).order("created_at", { ascending: true }).order("post_id", { ascending: true })),
      fetchAllRows(admin.from("feed_events").select("*").eq("user_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("story_views").select("*").eq("viewer_id", user.id).order("viewed_at", { ascending: true }).order("story_id", { ascending: true })),
      fetchAllRows(admin.from("user_close_friends").select("*").or("owner_id.eq." + user.id + ",friend_id.eq." + user.id).order("created_at", { ascending: true }).order("owner_id", { ascending: true }).order("friend_id", { ascending: true })),
      fetchAllRows(admin.from("message_receipts").select("*").eq("recipient_id", user.id).order("read_at", { ascending: true }).order("message_id", { ascending: true })),
      fetchAllRows(admin.from("chat_streaks").select("*").or("participant_one.eq." + user.id + ",participant_two.eq." + user.id).order("activity_date", { ascending: true }).order("conversation_id", { ascending: true })),
      fetchAllRows(admin.from("call_sessions").select("id,conversation_id,caller_id,callee_id,call_type,status,created_at,accepted_at,ended_at").or("caller_id.eq." + user.id + ",callee_id.eq." + user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("live_rooms").select("*").eq("host_id", user.id).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("live_room_members").select("*").eq("user_id", user.id).order("joined_at", { ascending: true }).order("room_id", { ascending: true })),
      fetchAllRows(admin.from("premium_entitlements").select("*").eq("user_id", user.id).order("created_at", { ascending: true }).order("tier", { ascending: true })),
      fetchAllRows(admin.from("creator_daily_metrics").select("*").eq("author_id", user.id).order("metric_date", { ascending: true })),
    ]);
    const results = [media,posts,stories,follows,blocks,likes,comments,reports,memberships,notifications,creator,push,saved,feedEvents,storyViews,closeFriends,receipts,streaks,calls,liveRooms,liveMemberships,entitlements,creatorMetrics];
    if (results.some(r => r.error)) return json({ error: "Some account data could not be exported. Please retry or contact support." }, 500);
    const conversationIds = (memberships.data ?? []).map(row => row.conversation_id);
    const [conversations, messages] = conversationIds.length ? await Promise.all([
      fetchAllRows(admin.from("conversations").select("*").in("id", conversationIds).order("created_at", { ascending: true }).order("id", { ascending: true })),
      fetchAllRows(admin.from("messages").select("*").in("conversation_id", conversationIds).order("created_at", { ascending: true }).order("id", { ascending: true })),
    ]) : [{ data: [], error: null }, { data: [], error: null }];
    if (conversations.error || messages.error) return json({ error: "Conversation data could not be exported. Please retry." }, 500);
    const ownStoryIds = (stories.data ?? []).map((row: any) => row.id);
    const sentMessageIds = (messages.data ?? []).filter((row: any) => row.sender_id === user.id).map((row: any) => row.id);
    const [viewsOnOwnStories, receiptsOnSentMessages] = await Promise.all([
      ownStoryIds.length
        ? fetchAllRows(admin.from("story_views").select("*").in("story_id", ownStoryIds).order("viewed_at", { ascending: true }).order("story_id", { ascending: true }).order("viewer_id", { ascending: true }))
        : Promise.resolve({ data: [], error: null }),
      sentMessageIds.length
        ? fetchAllRows(admin.from("message_receipts").select("*").in("message_id", sentMessageIds).order("read_at", { ascending: true }).order("message_id", { ascending: true }).order("recipient_id", { ascending: true }))
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (viewsOnOwnStories.error || receiptsOnSentMessages.error) {
      return json({ error: "Some engagement and message receipt data could not be exported. Please retry." }, 500);
    }
    return json({
      product: "FLUIXX",
      exported_at: new Date().toISOString(),
      account: { id: user.id, email: user.email ?? null, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at ?? null },
      profile,
      media: media.data,
      posts: posts.data,
      stories: stories.data,
      follows: follows.data,
      blocks: blocks.data,
      likes: likes.data,
      comments: comments.data,
      reports_submitted: reports.data,
      conversation_memberships: memberships.data,
      conversations: conversations.data,
      messages_in_your_joined_conversations: messages.data,
      notifications: notifications.data,
      creator_settings: creator.data,
      push_devices: push.data,
      saved_posts: saved.data,
      feed_activity: feedEvents.data,
      stories_viewed: storyViews.data,
      views_on_your_stories: viewsOnOwnStories.data,
      close_friends_relationships: closeFriends.data,
      message_read_receipts: receipts.data,
      read_receipts_on_messages_you_sent: receiptsOnSentMessages.data,
      chat_streaks: streaks.data,
      calls: calls.data,
      live_rooms_hosted: liveRooms.data,
      live_room_memberships: liveMemberships.data,
      premium_entitlements: entitlements.data,
      creator_daily_metrics: creatorMetrics.data,
      note: "This export contains account records and media metadata. It does not bundle original media file bytes."
    });
  }

  if (action === "delete") {
    if (body?.confirm !== "DELETE_MY_FLUIXX_ACCOUNT") return json({ error: "Explicit deletion confirmation is required." }, 400);
    // Collect every file recursively before deleting anything. Storage folders
    // are returned without an object id; actual files have ids.
    const bucket = admin.storage.from("user-media");
    const collectFiles = async (folder: string): Promise<string[]> => {
      const files: string[] = [];
      let offset = 0;
      while (true) {
        const listed = await bucket.list(folder, { limit: 500, offset, sortBy: { column: "name", order: "asc" } });
        if (listed.error) throw new Error("Could not enumerate stored media.");
        const entries = listed.data ?? [];
        for (const entry of entries) {
          if (!entry.name) continue;
          const path = folder + "/" + entry.name;
          if (entry.id) files.push(path);
          else files.push(...await collectFiles(path));
        }
        if (entries.length < 500) break;
        offset += entries.length;
      }
      return files;
    };
    let storedPaths: string[];
    try {
      storedPaths = await collectFiles(user.id);
    } catch {
      return json({ error: "Could not prepare all stored media for deletion. No account deletion was performed." }, 500);
    }
    let removedCount = 0;
    for (let start = 0; start < storedPaths.length; start += 100) {
      const batch = storedPaths.slice(start, start + 100);
      const removed = await bucket.remove(batch);
      if (removed.error) {
        return json({
          error: "Media deletion stopped before account deletion. Some files may already have been removed; retry account deletion or contact support.",
          media_files_removed: removedCount,
          media_files_found: storedPaths.length,
        }, 500);
      }
      removedCount += batch.length;
    }
    // Revoke all active sessions and refresh tokens before deleting the account.
    // Access JWTs already issued may remain cryptographically valid until expiry;
    // sensitive server operations must continue to validate the live session.
    const { error: revokeError } = await admin.auth.admin.signOut(jwt, "global");
    if (revokeError) {
      return json({
        error: "Stored media was removed, but active sessions could not be revoked, so account deletion was stopped. Contact FLUIXX support.",
        media_files_removed: removedCount,
      }, 500);
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id, false);
    if (deleteError) return json({ error: "Your media was removed and sessions were revoked, but account deletion did not complete. Contact FLUIXX support." }, 500);
    return json({ deleted: true, sessions_revoked: true, message: "Your FLUIXX account, active sessions, and associated database records have been deleted. Previously issued access JWTs may remain valid until expiry; protected operations must reject revoked sessions." });
  }

  return json({ error: "Unsupported action." }, 400);
});
