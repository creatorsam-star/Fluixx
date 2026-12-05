import { supabase } from "./supabase";

export type ConversationSummary = {
  id: string;
  kind: "direct" | "group";
  title: string | null;
  created_at: string;
  updated_at: string;
  label: string;
  subtitle: string;
  streakCount: number;
  streakCompletedToday: boolean;
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: "text" | "image" | "video" | "voice";
  body: string | null;
  media_path?: string | null;
  media_url?: string | null;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  readByRecipient?: boolean;
};

async function requireUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in to use messages.");
  return user;
}

export async function listConversations(): Promise<ConversationSummary[]> {
  const user = await requireUser();
  const { data: memberships, error } = await supabase
    .from("conversation_members")
    .select("conversation_id, conversations(id, kind, title, created_at, updated_at)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const rows = (memberships ?? []).map((row: any) => row.conversations).filter(Boolean);
  if (!rows.length) return [];
  const ids = rows.map((row: any) => row.id);
  const { data: allMembers, error: memberError } = await supabase
    .from("conversation_members")
    .select("conversation_id, user_id")
    .in("conversation_id", ids);
  if (memberError) throw memberError;
  const { data: streakRows, error: streakError } = await supabase.from("chat_streaks").select("conversation_id,streak_count,completed_date").in("conversation_id", ids);
  if (streakError) throw streakError;
  const streakMap = new Map((streakRows ?? []).map((row: any) => [row.conversation_id, row]));
  const otherIds = [...new Set((allMembers ?? []).filter(row => row.user_id !== user.id).map(row => row.user_id))];
  const { data: profiles, error: profileError } = otherIds.length
    ? await supabase.from("profiles").select("id, username, display_name").in("id", otherIds)
    : { data: [], error: null };
  if (profileError) throw profileError;
  const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
  return rows.map((row: any) => {
    const others = (allMembers ?? []).filter(m => m.conversation_id === row.id && m.user_id !== user.id);
    const names = others.map(m => profileMap.get(m.user_id)?.display_name ?? "FLUIXX user");
    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      created_at: row.created_at,
      updated_at: row.updated_at,
      label: row.kind === "group" ? (row.title ?? "Group chat") : (names[0] ?? "New conversation"),
      subtitle: row.kind === "group" ? `${others.length + 1} members` : (others[0] ? `@${profileMap.get(others[0].user_id)?.username ?? "member"}` : "Conversation started"),
      streakCount: (streakMap.get(row.id) as any)?.streak_count ?? 0,
      streakCompletedToday: (streakMap.get(row.id) as any)?.completed_date === new Date().toISOString().slice(0, 10),
    };
  });
}

export async function startDirectConversation(targetUserId: string): Promise<string> {
  const user = await requireUser();
  if (targetUserId === user.id) throw new Error("You cannot message yourself.");
  const { data: existingMemberships, error: existingError } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", user.id);
  if (existingError) throw existingError;
  const ids = (existingMemberships ?? []).map(row => row.conversation_id);
  if (ids.length) {
    const { data: shared, error: sharedError } = await supabase
      .from("conversation_members")
      .select("conversation_id, conversations!inner(kind)")
      .eq("user_id", targetUserId)
      .in("conversation_id", ids);
    if (sharedError) throw sharedError;
    const direct = (shared ?? []).find((row: any) => row.conversations?.kind === "direct");
    if (direct) return direct.conversation_id;
  }
  const { data: conversation, error } = await supabase
    .from("conversations")
    .insert({ kind: "direct", created_by: user.id })
    .select("id")
    .single();
  if (error) throw error;
  const { error: memberError } = await supabase.from("conversation_members").insert([
    { conversation_id: conversation.id, user_id: user.id },
    { conversation_id: conversation.id, user_id: targetUserId },
  ]);
  if (memberError) {
    await supabase.from("conversations").delete().eq("id", conversation.id);
    throw memberError;
  }
  return conversation.id;
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, message_type, body, media_path, created_at, edited_at, deleted_at")
    .eq("conversation_id", conversationId)
    .is("deleted_at", null)
    // Fetch the newest page so active conversations do not open at their oldest messages.
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const rows = (data ?? []).reverse();
  const incoming = rows.filter((row: any) => row.sender_id !== user.id);
  if (incoming.length) {
    const { error: receiptError } = await supabase.from("message_receipts").upsert(
      incoming.map((row: any) => ({ message_id: row.id, recipient_id: user.id })),
      { onConflict: "message_id,recipient_id", ignoreDuplicates: true }
    );
    if (receiptError) throw receiptError;
  }
  const ownIds = rows.filter((row: any) => row.sender_id === user.id).map((row: any) => row.id);
  const { data: receipts, error: receiptsError } = ownIds.length
    ? await supabase.from("message_receipts").select("message_id").in("message_id", ownIds)
    : { data: [], error: null };
  if (receiptsError) throw receiptsError;
  const readIds = new Set((receipts ?? []).map((receipt: any) => receipt.message_id));
  return Promise.all(rows.map(async (row: any) => {
    let mediaUrl: string | null = null;
    if (row.media_path) {
      const { data: signedMedia, error: signedMediaError } = await supabase.storage
        .from("user-media")
        .createSignedUrl(row.media_path, 300);
      if (signedMediaError) {
        // Do not silently turn a failed/private attachment lookup into a broken message.
        // Surface the storage/RLS failure so it can be handled and investigated.
        throw new Error("Could not securely load a chat attachment. Please refresh the conversation.");
      }
      mediaUrl = signedMedia.signedUrl;
    }
    return { ...row, media_url: mediaUrl, readByRecipient: row.sender_id === user.id && readIds.has(row.id) } as ChatMessage;
  }));
}

export async function sendTextMessage(conversationId: string, body: string): Promise<void> {
  const user = await requireUser();
  const text = body.trim();
  if (!text) return;
  if (text.length > 5000) throw new Error("Messages must be 5,000 characters or fewer.");
  const { data, error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: user.id,
    message_type: "text",
    body: text,
  }).select("id").single();
  if (error) throw error;
  // Push is best-effort: the message remains sent even if push delivery is unavailable.
  await supabase.functions.invoke("send-chat-push", { body: { message_id: data.id } }).catch(() => undefined);
}

export async function sendMediaMessage(conversationId: string, uri: string, mimeType: string, messageType: "image" | "video" | "voice") {
  const user = await requireUser();
  const allowedTypes: Record<"image" | "video" | "voice", string[]> = {
    image: ["image/jpeg", "image/png", "image/webp"],
    video: ["video/mp4", "video/quicktime"],
    voice: ["audio/mp4", "audio/webm", "audio/aac"],
  };
  if (!allowedTypes[messageType].includes(mimeType)) {
    throw new Error("This attachment format is not supported.");
  }
  const ext = mimeType === "image/png" ? "png"
    : mimeType === "image/webp" ? "webp"
    : mimeType === "video/quicktime" ? "mov"
    : mimeType === "audio/webm" ? "webm"
    : mimeType === "audio/aac" ? "aac"
    : mimeType.startsWith("audio/") ? "m4a"
    : mimeType === "video/mp4" ? "mp4" : "jpg";
  const path = user.id + "/chat-" + Date.now() + "-" + Math.random().toString(36).slice(2) + "." + ext;
  const response = await fetch(uri);
  if (!response.ok) throw new Error("Could not read this attachment.");
  const blob = await response.blob();
  if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error("Attachments must be between 1 byte and 25 MB.");
  const { error: uploadError } = await supabase.storage.from("user-media").upload(path, blob, { contentType: mimeType, upsert: false });
  if (uploadError) throw uploadError;
  const { data, error } = await supabase.from("messages").insert({
    conversation_id: conversationId, sender_id: user.id, message_type: messageType,
    media_path: path, body: null,
  }).select("id").single();
  if (error) {
    const { error: cleanupError } = await supabase.storage.from("user-media").remove([path]);
    if (cleanupError) {
      throw new Error(`The message could not be saved, and attachment cleanup also failed. The uploaded file may remain in your private storage. Please retry or contact support. Original error: ${error.message}`);
    }
    throw error;
  }
  await supabase.functions.invoke("send-chat-push", { body: { message_id: data.id } }).catch(() => undefined);
}

export async function editTextMessage(messageId: string, body: string): Promise<void> {
  await requireUser();
  const text = body.trim();
  if (!text) throw new Error("A message cannot be empty.");
  if (text.length > 5000) throw new Error("Messages must be 5,000 characters or fewer.");
  const { error } = await supabase.from("messages")
    .update({ body: text })
    .eq("id", messageId)
    .is("deleted_at", null);
  if (error) throw error;
}

export async function deleteTextMessage(messageId: string): Promise<void> {
  await requireUser();
  const { error } = await supabase.from("messages")
    .update({ body: null, deleted_at: new Date().toISOString() })
    .eq("id", messageId)
    .is("deleted_at", null);
  if (error) throw error;
}
