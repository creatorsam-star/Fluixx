import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  const authHeader = req.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!jwt) return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: cors });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return new Response(JSON.stringify({ error: "Server configuration incomplete" }), { status: 500, headers: cors });

  const authClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: authError } = await authClient.auth.getUser(jwt);
  if (authError || !userData.user) return new Response(JSON.stringify({ error: "Invalid session" }), { status: 401, headers: cors });

  const body = await req.json().catch(() => ({}));
  const messageId = typeof body.message_id === "string" ? body.message_id : "";
  if (!messageId) return new Response(JSON.stringify({ error: "message_id is required" }), { status: 400, headers: cors });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: message, error: messageError } = await admin.from("messages")
    .select("id,conversation_id,sender_id,message_type")
    .eq("id", messageId).maybeSingle();
  if (messageError || !message || message.sender_id !== userData.user.id) {
    return new Response(JSON.stringify({ error: "Message not found or not owned by caller" }), { status: 403, headers: cors });
  }

  const { data: memberships, error: membersError } = await admin.from("conversation_members")
    .select("user_id").eq("conversation_id", message.conversation_id);
  if (membersError || !(memberships ?? []).some((m) => m.user_id === userData.user.id)) {
    return new Response(JSON.stringify({ error: "Conversation access denied" }), { status: 403, headers: cors });
  }

  const recipientIds = (memberships ?? []).map((m) => m.user_id).filter((id) => id !== userData.user.id);
  if (!recipientIds.length) return new Response(JSON.stringify({ sent: 0 }), { headers: cors });

  // A block may be created after the message was inserted but before this
  // best-effort push request arrives. Re-check both block directions here so
  // a delayed notification cannot bypass a newly applied block.
  const [outgoingBlocks, incomingBlocks] = await Promise.all([
    admin.from("user_blocks").select("blocked_id").eq("blocker_id", userData.user.id).in("blocked_id", recipientIds),
    admin.from("user_blocks").select("blocker_id").eq("blocked_id", userData.user.id).in("blocker_id", recipientIds),
  ]);
  if (outgoingBlocks.error || incomingBlocks.error) {
    return new Response(JSON.stringify({ error: "Could not verify recipient safety settings" }), { status: 500, headers: cors });
  }
  const blockedIds = new Set([
    ...(outgoingBlocks.data ?? []).map((row) => row.blocked_id),
    ...(incomingBlocks.data ?? []).map((row) => row.blocker_id),
  ]);
  const safeRecipientIds = recipientIds.filter((id) => !blockedIds.has(id));
  if (!safeRecipientIds.length) return new Response(JSON.stringify({ sent: 0, reason: "No eligible recipients" }), { headers: cors });

  const { data: tokens, error: tokenError } = await admin.from("device_push_tokens")
    .select("id,expo_push_token,user_id").in("user_id", safeRecipientIds).eq("enabled", true);
  if (tokenError) return new Response(JSON.stringify({ error: "Could not load recipients" }), { status: 500, headers: cors });

  const valid = (tokens ?? []).filter((t) => typeof t.expo_push_token === "string" && t.expo_push_token.startsWith("ExponentPushToken["));
  if (!valid.length) return new Response(JSON.stringify({ sent: 0, reason: "No registered recipient devices" }), { headers: cors });

  // Claim each message/recipient pair once. Multiple devices for the same
  // recipient share one claim, while repeated function calls cannot spam them.
  const eligibleRecipientIds = [...new Set(valid.map((t) => t.user_id))];
  const { data: claims, error: claimError } = await admin.schema("private")
    .from("chat_push_delivery_claims")
    .upsert(
      eligibleRecipientIds.map((recipient_id) => ({ message_id: message.id, recipient_id })),
      { onConflict: "message_id,recipient_id", ignoreDuplicates: true },
    )
    .select("recipient_id");
  if (claimError) return new Response(JSON.stringify({ error: "Could not reserve notification delivery" }), { status: 500, headers: cors });
  const claimedIds = new Set((claims ?? []).map((claim) => claim.recipient_id));
  const newlyClaimedTokens = valid.filter((token) => claimedIds.has(token.user_id));
  if (!newlyClaimedTokens.length) return new Response(JSON.stringify({ sent: 0, reason: "Already notified for this message" }), { headers: cors });

  const payloads = newlyClaimedTokens.map((t) => ({
    to: t.expo_push_token,
    sound: "default",
    title: "New FLUIXX message",
    body: message.message_type === "text" ? "You received a message." : "You received an attachment.",
    data: { conversation_id: message.conversation_id, message_id: message.id },
    priority: "high",
    channelId: "default",
  }));

  const results = [];
  const deliveredRecipientIds = new Set<string>();
  const explicitlyFailedRecipientIds = new Set<string>();
  for (let i = 0; i < payloads.length; i += 100) {
    const batch = payloads.slice(i, i + 100);
    const batchRecipientIds = [...new Set(newlyClaimedTokens.slice(i, i + 100).map((token) => token.user_id))];
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(batch),
    });
    if (!response.ok) {
      // Release claims for recipients whose notifications were not accepted in
      // any earlier batch, including recipients in batches not sent yet.
      const notDelivered = [...claimedIds].filter((id) => !deliveredRecipientIds.has(id));
      if (notDelivered.length) await admin.schema("private").from("chat_push_delivery_claims")
        .delete().eq("message_id", message.id).in("recipient_id", notDelivered);
      return new Response(JSON.stringify({ error: "Expo push service rejected delivery", status: response.status }), { status: 502, headers: cors });
    }
    const result = await response.json();
    results.push(result);
    // Expo can return HTTP 200 while individual device tickets fail. Release a
    // recipient claim only when every ticket for that recipient explicitly failed.
    const tickets = Array.isArray(result?.data) ? result.data : null;
    if (tickets && tickets.length === batch.length) {
      const statusByRecipient = new Map<string, { success: boolean; failure: boolean }>();
      batch.forEach((payload, index) => {
        const recipientId = newlyClaimedTokens[i + index]?.user_id;
        if (!recipientId) return;
        const state = statusByRecipient.get(recipientId) ?? { success: false, failure: false };
        if (tickets[index]?.status === "ok") state.success = true;
        else if (tickets[index]?.status === "error") state.failure = true;
        statusByRecipient.set(recipientId, state);
      });
      for (const [recipientId, state] of statusByRecipient) {
        if (state.success) deliveredRecipientIds.add(recipientId);
        else if (state.failure) explicitlyFailedRecipientIds.add(recipientId);
      }
    }
  }
  const retryableIds = [...explicitlyFailedRecipientIds].filter((id) => !deliveredRecipientIds.has(id));
  if (retryableIds.length) await admin.schema("private").from("chat_push_delivery_claims")
    .delete().eq("message_id", message.id).in("recipient_id", retryableIds);
  return new Response(JSON.stringify({ sent: newlyClaimedTokens.length, results }), { headers: cors });
});
