import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const chunks = <T>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const token = (req.headers.get("Authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Sign in to FLUIXX first." }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Legacy-history cleanup is unavailable." }, 503);

  const auth = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user || authData.user.aud !== "authenticated") return json({ error: "Your FLUIXX session is invalid." }, 401);

  const body = await req.json().catch(() => null);
  const conversationId = body && typeof body.conversation_id === "string" ? body.conversation_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) return json({ error: "A valid conversation ID is required." }, 400);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: conversation, error: conversationError } = await admin.from("conversations")
    .select("id,kind").eq("id", conversationId).maybeSingle();
  if (conversationError) return json({ error: "Could not verify this conversation." }, 500);
  if (!conversation || conversation.kind !== "direct") return json({ error: "Legacy cleanup is currently limited to direct conversations." }, 400);

  const { data: members, error: membersError } = await admin.from("conversation_members")
    .select("user_id").eq("conversation_id", conversationId);
  if (membersError) return json({ error: "Could not verify conversation membership." }, 500);
  const memberIds = [...new Set((members ?? []).map(row => row.user_id))];
  if (memberIds.length !== 2 || !memberIds.includes(authData.user.id)) return json({ error: "You are not an eligible member of this direct conversation." }, 403);

  const { data: e2eeAccounts, error: e2eeError } = await admin.from("e2ee_accounts")
    .select("user_id").in("user_id", memberIds);
  if (e2eeError) return json({ error: "Could not verify both encrypted identities." }, 500);
  if ((e2eeAccounts ?? []).length !== 2) return json({ error: "Both participants must finish E2EE setup before legacy history can be purged." }, 409);

  // Destructive history deletion requires a separate, recent confirmation from each participant.
  const consentTime = new Date().toISOString();
  const { error: consentError } = await admin.from("e2ee_history_purge_consents").upsert(
    { conversation_id: conversationId, user_id: authData.user.id, confirmed_at: consentTime },
    { onConflict: "conversation_id,user_id" },
  );
  if (consentError) return json({ error: "Could not record your history-deletion consent." }, 500);
  const consentCutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: consents, error: consentLookupError } = await admin.from("e2ee_history_purge_consents")
    .select("user_id").eq("conversation_id", conversationId).gte("confirmed_at", consentCutoff);
  if (consentLookupError) return json({ error: "Could not verify both participants' consent." }, 500);
  const consentedUsers = new Set((consents ?? []).map(row => row.user_id));
  if (!memberIds.every(userId => consentedUsers.has(userId))) {
    return json({
      deleted: false,
      pending_consent: true,
      consents_received: memberIds.filter(userId => consentedUsers.has(userId)).length,
      consents_required: 2,
      message: "Your consent is recorded. The other participant must open this conversation and separately confirm deletion within 10 minutes. No history has been deleted.",
    }, 202);
  }

  const messageIds: string[] = [];
  const mediaPaths = new Set<string>();
  for (let offset = 0; ; offset += 500) {
    const { data: rows, error } = await admin.from("messages")
      .select("id,media_path").eq("conversation_id", conversationId)
      .order("id", { ascending: true }).range(offset, offset + 499);
    if (error) return json({ error: "Could not load legacy message history." }, 500);
    for (const row of rows ?? []) {
      messageIds.push(row.id);
      if (typeof row.media_path === "string" && row.media_path.length) mediaPaths.add(row.media_path);
    }
    if (!rows || rows.length < 500) break;
  }

  const allPaths = [...mediaPaths];
  const sharedPaths = new Set<string>();
  for (const batch of chunks(allPaths, 100)) {
    const [posts, stories, otherMessages] = await Promise.all([
      admin.from("posts").select("media_path").in("media_path", batch),
      admin.from("stories").select("media_path").in("media_path", batch),
      admin.from("messages").select("media_path").in("media_path", batch).neq("conversation_id", conversationId),
    ]);
    if (posts.error || stories.error || otherMessages.error) {
      return json({ error: "Could not verify whether legacy attachments are shared with other content. Nothing was deleted." }, 500);
    }
    for (const row of [...(posts.data ?? []), ...(stories.data ?? []), ...(otherMessages.data ?? [])]) {
      if (typeof row.media_path === "string") sharedPaths.add(row.media_path);
    }
  }

  const removablePaths = allPaths.filter(path => !sharedPaths.has(path));
  let attachmentsRemoved = 0;
  for (const batch of chunks(removablePaths, 100)) {
    if (!batch.length) continue;
    const { error } = await admin.storage.from("user-media").remove(batch);
    if (error) {
      return json({
        error: "Some legacy attachment files may already have been removed, but message rows were kept. Retry this cleanup; it will safely recheck the remaining files.",
        messages_deleted: 0,
        attachments_removed: attachmentsRemoved,
      }, 500);
    }
    attachmentsRemoved += batch.length;
  }

  for (const batch of chunks(removablePaths, 500)) {
    if (!batch.length) continue;
    const { error } = await admin.from("user_media").delete().in("storage_path", batch);
    if (error) return json({ error: "Attachment files were removed, but media metadata cleanup failed. Contact FLUIXX support.", messages_deleted: 0, attachments_removed: attachmentsRemoved }, 500);
  }

  for (const batch of chunks(messageIds, 500)) {
    if (!batch.length) continue;
    const { error: receiptsError } = await admin.from("message_receipts").delete().in("message_id", batch);
    if (receiptsError) return json({ error: "Attachment cleanup completed, but message receipt cleanup failed. Retry or contact support.", messages_deleted: 0, attachments_removed: attachmentsRemoved }, 500);
    const { error: deleteError } = await admin.from("messages").delete().in("id", batch);
    if (deleteError) return json({ error: "Some message data may remain after attachment cleanup. Retry or contact support.", messages_deleted: 0, attachments_removed: attachmentsRemoved }, 500);
  }

  await admin.from("e2ee_history_purge_consents").delete().eq("conversation_id", conversationId);

  return json({
    deleted: true,
    messages_deleted: messageIds.length,
    attachments_removed: attachmentsRemoved,
    shared_attachments_preserved: allPaths.length - removablePaths.length,
  });
});
