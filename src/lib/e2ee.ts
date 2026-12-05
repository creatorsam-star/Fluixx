import "react-native-get-random-values";
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";
import { AppState, Platform } from "react-native";
import {
  approveHostedSignalProtocolRelayDeviceLink,
  createHostedSignalProtocolClient,
  pullHostedSignalProtocolRelayAfterWake,
  registerHostedSignalProtocolRelayPush,
  removeHostedSignalProtocolRelayPush,
  joinHostedSignalProtocolRelayAccount,
  listHostedSignalProtocolRelayDevices,
  removeHostedSignalProtocolRelayDevice,
  type DefaultSignalProtocolClient,
  type HostedSignalProtocolRelayOwnDevice,
  type IdentityAssertionRequest,
} from "@open-e2ee/signal-protocol-sdk";
import { expoStore } from "@open-e2ee/signal-protocol-sdk/local/store/expo";
import { bindSignalProtocolRelayLifecycle } from "@open-e2ee/signal-protocol-sdk/client";
import { supabase } from "./supabase";
import type { ChatMessage } from "./messaging";

const relayUrl = process.env.EXPO_PUBLIC_OPEN_E2EE_SIGNAL_RELAY_URL?.trim();
const DB_NAME_PREFIX = "fluixx-e2ee-message-history";
const DB_KEY_NAME_PREFIX = "fluixx.e2ee.message-history-key.v1";

type E2EEAttachmentPointer = Awaited<ReturnType<DefaultSignalProtocolClient["uploadAttachment"]>>;
type WireMessage =
  | { version: 1; kind: "text"; conversationId: string; body: string; timestamp: number }
  | { version: 1; kind: "attachment"; conversationId: string; mediaType: "image" | "video" | "voice"; pointer: E2EEAttachmentPointer; caption?: string; timestamp: number }
  | { version: 1; kind: "edit"; conversationId: string; targetMessageId: string; body: string; timestamp: number }
  | { version: 1; kind: "delete"; conversationId: string; targetMessageId: string; timestamp: number }
  | { version: 1; kind: "read"; conversationId: string; messageIds: string[]; timestamp: number };

let clientPromise: Promise<DefaultSignalProtocolClient> | null = null;
let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let activeAppUserId: string | null = null;
let currentProtocolStore: Awaited<ReturnType<typeof expoStore>> | null = null;
let unbindRelayLifecycle: (() => void) | null = null;
const listeners = new Set<(conversationId: string) => void>();
const decryptedAttachmentFiles = new Set<string>();

export const isE2EEConfigured = Boolean(relayUrl);

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

async function openEncryptedHistory(): Promise<SQLite.SQLiteDatabase> {
  if (databasePromise) return databasePromise;
  databasePromise = (async () => {
    if (!activeAppUserId) throw new Error("Sign in before opening encrypted message history.");
    const db = await SQLite.openDatabaseAsync(`${DB_NAME_PREFIX}-${activeAppUserId}.db`);
    const cipher = await db.getFirstAsync<{ cipher_version: string }>("PRAGMA cipher_version");
    if (!cipher?.cipher_version) {
      await db.closeAsync();
      throw new Error("Encrypted chat history is unavailable in this app build. Install the FLUIXX development/release build with SQLCipher; Expo Go is not supported.");
    }
    const keyName = `${DB_KEY_NAME_PREFIX}.${activeAppUserId}`;
    let key = await SecureStore.getItemAsync(keyName);
    if (!key) {
      const bytes = new Uint8Array(32);
      globalThis.crypto.getRandomValues(bytes);
      key = bytesToHex(bytes);
      await SecureStore.setItemAsync(keyName, key, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
    if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error("Encrypted chat database key is invalid.");
    await db.execAsync(`PRAGMA key = "x'${key}'"`);
    // A wrong or missing key must fail before any app data is read or written.
    await db.getFirstAsync("SELECT count(*) AS count FROM sqlite_master");
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS e2ee_messages (
        message_id TEXT PRIMARY KEY NOT NULL,
        conversation_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        body TEXT,
        media_type TEXT NOT NULL DEFAULT 'text',
        media_path TEXT,
        media_url TEXT,
        created_at TEXT NOT NULL,
        edited_at TEXT,
        deleted_at TEXT,
        read_at TEXT
      );
      CREATE INDEX IF NOT EXISTS e2ee_messages_conversation_created
        ON e2ee_messages(conversation_id, created_at);
      CREATE TABLE IF NOT EXISTS e2ee_message_mutations (
        target_message_id TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('edit', 'delete')),
        body TEXT,
        created_at TEXT NOT NULL,
        PRIMARY KEY (target_message_id, kind)
      );
    `);
    return db;
  })().catch(error => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

function parseWire(content: string): WireMessage | null {
  try {
    const value = JSON.parse(content) as Partial<WireMessage>;
    if (value.version !== 1 || typeof value.conversationId !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(value.conversationId) ||
        typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
    if (value.kind === "text" && typeof value.body === "string" && value.body.length > 0 && value.body.length <= 5000) return value as WireMessage;
    if (value.kind === "attachment" && ["image", "video", "voice"].includes(String(value.mediaType)) &&
        value.pointer && typeof value.pointer === "object") return value as WireMessage;
    if (value.kind === "edit" && typeof value.targetMessageId === "string" &&
        typeof value.body === "string" && value.body.length > 0 && value.body.length <= 5000) return value as WireMessage;
    if (value.kind === "delete" && typeof value.targetMessageId === "string") return value as WireMessage;
    if (value.kind === "read" && Array.isArray(value.messageIds) && value.messageIds.length <= 100 && value.messageIds.every(id => typeof id === "string" && id.length <= 128)) return value as WireMessage;
    return null;
  } catch { return null; }
}

async function acceptIncoming(message: {
  messageId: string;
  senderId: string;
  content: string;
  timestamp: number;
}) {
  const wire = parseWire(message.content);
  if (!wire || !activeAppUserId || !message.senderId) return;

  // Relay authentication proves who sent the ciphertext, but the app must
  // independently bind that Relay identity to a member of this FLUIXX chat.
  const { data: senderAccount, error: senderError } = await supabase
    .from("e2ee_accounts").select("user_id").eq("relay_user_id", message.senderId).maybeSingle();
  if (senderError || !senderAccount?.user_id || senderAccount.user_id === activeAppUserId) return;
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations").select("kind").eq("id", wire.conversationId).maybeSingle();
  if (conversationError || conversation?.kind !== "direct") return;
  const { data: members, error: membersError } = await supabase
    .from("conversation_members").select("user_id").eq("conversation_id", wire.conversationId)
    .in("user_id", [activeAppUserId, senderAccount.user_id]);
  const memberIds = new Set((members ?? []).map(row => row.user_id));
  if (membersError || memberIds.size !== 2 || !memberIds.has(activeAppUserId) || !memberIds.has(senderAccount.user_id)) return;

  const db = await openEncryptedHistory();
  if (wire.kind === "text" || wire.kind === "attachment") {
    await db.runAsync(
      "INSERT OR IGNORE INTO e2ee_messages (message_id, conversation_id, sender_id, body, media_type, media_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      message.messageId, wire.conversationId, message.senderId,
      wire.kind === "text" ? wire.body : (wire.caption ?? null),
      wire.kind === "text" ? "text" : wire.mediaType,
      wire.kind === "attachment" ? JSON.stringify(wire.pointer) : null,
      new Date(wire.timestamp).toISOString(),
    );
    const pending = await db.getFirstAsync<{ kind: "edit" | "delete"; sender_id: string; body: string | null; created_at: string }>(
      "SELECT kind, sender_id, body, created_at FROM e2ee_message_mutations WHERE target_message_id = ? AND conversation_id = ? ORDER BY created_at DESC LIMIT 1",
      message.messageId, wire.conversationId,
    );
    if (pending?.sender_id === message.senderId) {
      if (pending.kind === "delete") {
        await db.runAsync("UPDATE e2ee_messages SET body = NULL, deleted_at = ? WHERE message_id = ?", pending.created_at, message.messageId);
      } else if (Date.parse(pending.created_at) <= Date.parse(new Date(wire.timestamp).toISOString()) + 15 * 60 * 1000) {
        await db.runAsync("UPDATE e2ee_messages SET body = ?, edited_at = ? WHERE message_id = ?", pending.body, pending.created_at, message.messageId);
      }
      await db.runAsync("DELETE FROM e2ee_message_mutations WHERE target_message_id = ? AND conversation_id = ?", message.messageId, wire.conversationId);
    }
  } else if (wire.kind === "read") {
    const client = clientPromise ? await clientPromise : null;
    if (client && message.senderId !== client.userId) {
      const readAt = new Date(wire.timestamp).toISOString();
      for (const id of wire.messageIds) {
        await db.runAsync("UPDATE e2ee_messages SET read_at = ? WHERE message_id = ? AND conversation_id = ? AND sender_id = ? AND deleted_at IS NULL", readAt, id, wire.conversationId, client.userId);
      }
    }
  } else {
    const original = await db.getFirstAsync<{ sender_id: string; created_at: string; deleted_at: string | null }>(
      "SELECT sender_id, created_at, deleted_at FROM e2ee_messages WHERE message_id = ? AND conversation_id = ?",
      wire.targetMessageId, wire.conversationId,
    );
    const changedAt = new Date(wire.timestamp).toISOString();
    if (!original) {
      await db.runAsync(
        "INSERT OR REPLACE INTO e2ee_message_mutations (target_message_id, conversation_id, sender_id, kind, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        wire.targetMessageId, wire.conversationId, message.senderId, wire.kind, wire.kind === "edit" ? wire.body : null, changedAt,
      );
    } else if (original.sender_id === message.senderId && !original.deleted_at) {
      if (wire.kind === "delete") {
        await db.runAsync("UPDATE e2ee_messages SET body = NULL, deleted_at = ? WHERE message_id = ?", changedAt, wire.targetMessageId);
      } else if (Date.now() - Date.parse(original.created_at) <= 15 * 60 * 1000) {
        await db.runAsync("UPDATE e2ee_messages SET body = ?, edited_at = ? WHERE message_id = ?", wire.body, changedAt, wire.targetMessageId);
      }
    }
  }
  for (const listener of listeners) listener(wire.conversationId);
}

export async function startE2EE(onConversationChanged: (conversationId: string) => void) {
  if (!relayUrl) throw new Error("E2EE Relay URL is not configured.");
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw userError ?? new Error("Sign in to FLUIXX before enabling encrypted messaging.");
  if (activeAppUserId && activeAppUserId !== user.id) {
    throw new Error("Another FLUIXX account still has an active encrypted session on this device. Sign out and reopen the chat.");
  }
  activeAppUserId = user.id;
  listeners.add(onConversationChanged);
  if (!clientPromise) {
    clientPromise = (async () => {
      const storage = await expoStore({ name: `fluixx-signal-${user.id}.db` });
      currentProtocolStore = storage;
      const getIdentityAssertion = async (request: IdentityAssertionRequest) => {
        const { data, error } = await supabase.functions.invoke("signal-relay-identity", { body: request });
        if (error || typeof data?.assertion !== "string") {
          throw new Error(typeof data?.error === "string" ? data.error : error?.message ?? "FLUIXX could not authenticate this encrypted device.");
        }
        return data.assertion as string;
      };
      const client = await createHostedSignalProtocolClient({
        adapters: { storage },
        hosted: { relayUrl, getIdentityAssertion },
      });
      client.registerHook("onMessageDecrypted", async envelope => {
        await acceptIncoming(envelope);
      });
      client.startRelaySubscription();
      unbindRelayLifecycle = bindSignalProtocolRelayLifecycle(client, AppState);
      return client;
    })().catch(async error => {
      clientPromise = null;
      if (currentProtocolStore) {
        try { currentProtocolStore.close(); } catch { /* best-effort store cleanup */ }
        currentProtocolStore = null;
      }
      throw error;
    });
  }
  const client = await clientPromise;
  let db: SQLite.SQLiteDatabase;
  try { db = await openEncryptedHistory(); }
  catch (error) { await stopE2EE(); throw error; }
  const { data: existing, error: lookupError } = await supabase
    .from("e2ee_accounts").select("relay_user_id").eq("user_id", user.id).maybeSingle();
  if (lookupError) throw lookupError;
  if (existing && existing.relay_user_id !== client.userId) {
    throw new Error("This FLUIXX account is linked to a different encrypted device identity. Use device recovery/linking before replacing it.");
  }
  if (!existing) {
    const { error: insertError } = await supabase.from("e2ee_accounts").insert({
      user_id: user.id, relay_user_id: client.userId,
    });
    if (insertError) throw insertError;
  }
  return { client, relayUserId: client.userId, database: db };
}

export function stopE2EEListener(onConversationChanged: (conversationId: string) => void) {
  listeners.delete(onConversationChanged);
}

export async function stopE2EE() {
  unbindRelayLifecycle?.();
  unbindRelayLifecycle = null;
  const client = clientPromise ? await clientPromise.catch(() => null) : null;
  clientPromise = null;
  if (client) await client.stop();
  listeners.clear();
  for (const uri of decryptedAttachmentFiles) {
    try { const file = new File(uri); if (file.exists) file.delete(); } catch { /* best-effort cache cleanup */ }
  }
  decryptedAttachmentFiles.clear();
  if (databasePromise) {
    const db = await databasePromise.catch(() => null);
    databasePromise = null;
    if (db) await db.closeAsync();
  }
  if (currentProtocolStore) {
    await currentProtocolStore.close();
    currentProtocolStore = null;
  }
  activeAppUserId = null;
}

export async function getE2EEPeerRelayId(peerAppUserId: string): Promise<string> {
  const { data, error } = await supabase.from("e2ee_accounts")
    .select("relay_user_id").eq("user_id", peerAppUserId).maybeSingle();
  if (error) throw error;
  if (!data?.relay_user_id) {
    throw new Error("This person has not enabled encrypted messaging on a supported FLUIXX build yet.");
  }
  return data.relay_user_id;
}

export async function listE2EEMessages(conversationId: string, ownRelayUserId: string): Promise<ChatMessage[]> {
  const db = await openEncryptedHistory();
  const rows = await db.getAllAsync<{
    message_id: string; conversation_id: string; sender_id: string; body: string | null;
    media_type: string; media_path: string | null; media_url: string | null;
    created_at: string; edited_at: string | null; deleted_at: string | null; read_at: string | null;
  }>(
    "SELECT message_id, conversation_id, sender_id, body, media_type, media_path, media_url, created_at, edited_at, deleted_at, read_at FROM e2ee_messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 500",
    conversationId,
  );
  return rows.map(row => ({
    id: row.message_id, conversation_id: row.conversation_id, sender_id: row.sender_id,
    message_type: (["image", "video", "voice"].includes(row.media_type) ? row.media_type : "text") as ChatMessage["message_type"],
    body: row.body, media_path: row.media_path, media_url: row.media_url ?? undefined, created_at: row.created_at,
    edited_at: row.edited_at, deleted_at: row.deleted_at,
    readByRecipient: row.sender_id === ownRelayUserId && row.read_at !== null,
  }));
}

async function sendWire(peerRelayUserId: string, wire: WireMessage) {
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  return client.send(peerRelayUserId, JSON.stringify(wire));
}

export async function sendE2EEReadReceipts(conversationId: string, peerRelayUserId: string, ownRelayUserId: string) {
  if (!clientPromise || !peerRelayUserId) return;
  const db = await openEncryptedHistory();
  const unread = await db.getAllAsync<{ message_id: string }>(
    "SELECT message_id FROM e2ee_messages WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 100",
    conversationId, peerRelayUserId,
  );
  if (!unread.length) return;
  const client = await clientPromise;
  if (client.userId !== ownRelayUserId) throw new Error("Encrypted device identity changed.");
  const timestamp = Date.now();
  await client.send(peerRelayUserId, JSON.stringify({
    version: 1, kind: "read", conversationId,
    messageIds: unread.map(row => row.message_id), timestamp,
  } satisfies WireMessage));
  const readAt = new Date(timestamp).toISOString();
  for (const row of unread) {
    await db.runAsync("UPDATE e2ee_messages SET read_at = ? WHERE message_id = ? AND conversation_id = ? AND sender_id = ?", readAt, row.message_id, conversationId, peerRelayUserId);
  }
}

export async function sendE2EEText(conversationId: string, peerRelayUserId: string, body: string): Promise<ChatMessage> {
  const text = body.trim();
  if (!text || text.length > 5000) throw new Error("Messages must contain 1–5,000 characters.");
  const timestamp = Date.now();
  const result = await sendWire(peerRelayUserId, { version: 1, kind: "text", conversationId, body: text, timestamp });
  const db = await openEncryptedHistory();
  await db.runAsync(
    "INSERT OR IGNORE INTO e2ee_messages (message_id, conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
    result.messageId, conversationId, (await clientPromise)!.userId, text, new Date(result.timestamp || timestamp).toISOString(),
  );
  for (const listener of listeners) listener(conversationId);
  return {
    id: result.messageId, conversation_id: conversationId, sender_id: (await clientPromise)!.userId,
    message_type: "text", body: text, created_at: new Date(result.timestamp || timestamp).toISOString(),
  };
}


export async function sendE2EEAttachment(
  conversationId: string,
  peerRelayUserId: string,
  uri: string,
  mimeType: string,
  mediaType: "image" | "video" | "voice",
  caption?: string,
): Promise<ChatMessage> {
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime", "audio/mp4"]);
  if (!allowed.has(mimeType)) throw new Error("This attachment type is not supported for encrypted chat.");
  const response = await fetch(uri);
  if (!response.ok) throw new Error("Could not read the selected attachment.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.byteLength > 25 * 1024 * 1024) throw new Error("Encrypted attachments must be between 1 byte and 25 MB.");
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  const pointer = await client.uploadAttachment(bytes, {
    mimeType,
    fileName: `attachment.${mimeType.split("/")[1] ?? "bin"}`,
    caption: caption?.slice(0, 500),
    attachment: { policy: { maxPlaintextSizeBytes: 25 * 1024 * 1024, allowedContentTypes: [mimeType] } },
  });
  const timestamp = Date.now();
  let result: Awaited<ReturnType<DefaultSignalProtocolClient["send"]>>;
  result = await client.send(peerRelayUserId, JSON.stringify({
    version: 1, kind: "attachment", conversationId, mediaType, pointer,
    caption: caption?.slice(0, 500), timestamp,
  } satisfies WireMessage));
  const db = await openEncryptedHistory();
  const createdAt = new Date(result.timestamp || timestamp).toISOString();
  await db.runAsync(
    "INSERT OR IGNORE INTO e2ee_messages (message_id, conversation_id, sender_id, body, media_type, media_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    result.messageId, conversationId, client.userId, caption ?? null, mediaType, JSON.stringify(pointer), createdAt,
  );
  for (const listener of listeners) listener(conversationId);
  return {
    id: result.messageId, conversation_id: conversationId, sender_id: client.userId,
    message_type: mediaType, body: caption ?? null, media_path: JSON.stringify(pointer), created_at: createdAt,
  };
}

export async function downloadE2EEAttachment(messageId: string, conversationId: string): Promise<string> {
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  const db = await openEncryptedHistory();
  const row = await db.getFirstAsync<{ media_path: string | null; media_url: string | null; media_type: string }>(
    "SELECT media_path, media_url, media_type FROM e2ee_messages WHERE message_id = ? AND conversation_id = ?",
    messageId, conversationId,
  );
  if (!row?.media_path) throw new Error("Encrypted attachment metadata is unavailable.");
  if (row.media_url) {
    const cached = new File(row.media_url);
    if (cached.exists) return row.media_url;
    await db.runAsync("UPDATE e2ee_messages SET media_url = NULL WHERE message_id = ?", messageId);
  }
  const pointer = JSON.parse(row.media_path) as E2EEAttachmentPointer;
  const downloaded = await client.downloadAttachment(pointer);
  const extension = downloaded.contentType === "video/quicktime" ? "mov"
    : downloaded.contentType === "audio/mp4" ? "m4a"
    : downloaded.contentType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin";
  const safeId = messageId.replace(/[^a-zA-Z0-9_-]/g, "");
  const file = new File(Paths.cache, `fluixx-e2ee-${safeId}.${extension}`);
  if (!file.exists) file.create({ intermediates: true, overwrite: true });
  await file.write(downloaded.data);
  decryptedAttachmentFiles.add(file.uri);
  await db.runAsync("UPDATE e2ee_messages SET media_url = ? WHERE message_id = ?", file.uri, messageId);
  return file.uri;
}

export async function editE2EEText(conversationId: string, peerRelayUserId: string, messageId: string, body: string) {
  const text = body.trim();
  if (!text || text.length > 5000) throw new Error("Messages must contain 1–5,000 characters.");
  const db = await openEncryptedHistory();
  const row = await db.getFirstAsync<{ created_at: string; sender_id: string; deleted_at: string | null }>(
    "SELECT created_at, sender_id, deleted_at FROM e2ee_messages WHERE message_id = ? AND conversation_id = ?",
    messageId, conversationId,
  );
  const client = await clientPromise!;
  if (!row || row.sender_id !== client.userId || row.deleted_at || Date.now() - new Date(row.created_at).getTime() > 15 * 60 * 1000) {
    throw new Error("This message can no longer be edited.");
  }
  const timestamp = Date.now();
  await sendWire(peerRelayUserId, { version: 1, kind: "edit", conversationId, targetMessageId: messageId, body: text, timestamp });
  await db.runAsync("UPDATE e2ee_messages SET body = ?, edited_at = ? WHERE message_id = ?", text, new Date(timestamp).toISOString(), messageId);
  for (const listener of listeners) listener(conversationId);
}

export async function deleteE2EEText(conversationId: string, peerRelayUserId: string, messageId: string) {
  const db = await openEncryptedHistory();
  const row = await db.getFirstAsync<{ sender_id: string; deleted_at: string | null }>(
    "SELECT sender_id, deleted_at FROM e2ee_messages WHERE message_id = ? AND conversation_id = ?",
    messageId, conversationId,
  );
  const client = await clientPromise!;
  if (!row || row.sender_id !== client.userId || row.deleted_at) return;
  const timestamp = Date.now();
  await sendWire(peerRelayUserId, { version: 1, kind: "delete", conversationId, targetMessageId: messageId, timestamp });
  await db.runAsync("UPDATE e2ee_messages SET body = NULL, deleted_at = ? WHERE message_id = ?", new Date(timestamp).toISOString(), messageId);
  for (const listener of listeners) listener(conversationId);
}

const noOpE2EEListener = (_conversationId: string) => undefined;

export async function joinE2EEAccount(
  onLinkCode: (code: string) => void,
  confirmAccount: (account: { accountAddress: string }) => boolean | Promise<boolean>,
) {
  if (!relayUrl) throw new Error("E2EE Relay URL is not configured.");
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw error ?? new Error("Sign in to FLUIXX before linking this device.");
  if (activeAppUserId && activeAppUserId !== user.id) throw new Error("Another FLUIXX account is active on this device.");
  activeAppUserId = user.id;
  const storage = currentProtocolStore ?? await expoStore({ name: `fluixx-signal-${user.id}.db` });
  currentProtocolStore = storage;
  const joined = await joinHostedSignalProtocolRelayAccount({
    adapters: { storage },
    hosted: {
      relayUrl,
      onLinkCode,
      deviceName: "FLUIXX mobile",
      confirmAccount,
    },
  });
  const client = joined.client;
  client.registerHook("onMessageDecrypted", async envelope => { await acceptIncoming(envelope); });
  client.startRelaySubscription();
  unbindRelayLifecycle = bindSignalProtocolRelayLifecycle(client, AppState);
  clientPromise = Promise.resolve(client);
  const { data: existing, error: lookupError } = await supabase
    .from("e2ee_accounts").select("relay_user_id").eq("user_id", user.id).maybeSingle();
  if (lookupError) throw lookupError;
  if (existing && existing.relay_user_id !== client.userId) {
    throw new Error("The linked device identity does not match this FLUIXX account.");
  }
  if (!existing) {
    const { error: insertError } = await supabase.from("e2ee_accounts").insert({ user_id: user.id, relay_user_id: client.userId });
    if (insertError) throw insertError;
  }
  await openEncryptedHistory();
  return { relayUserId: client.userId, deviceId: joined.deviceId };
}

export async function approveE2EEDeviceLink(linkCode: string) {
  const code = linkCode.trim();
  if (!code || code.length > 128) throw new Error("Enter the current device-link code.");
  const { client } = await startE2EE(noOpE2EEListener);
  return approveHostedSignalProtocolRelayDeviceLink(client, code);
}

export async function listE2EEDevices(): Promise<readonly HostedSignalProtocolRelayOwnDevice[]> {
  const { client } = await startE2EE(noOpE2EEListener);
  return listHostedSignalProtocolRelayDevices(client);
}

export async function removeE2EEDevice(deviceId: number) {
  const { client } = await startE2EE(noOpE2EEListener);
  await removeHostedSignalProtocolRelayDevice(client, deviceId);
}

export async function registerE2EERelayPushWake(token: string) {
  if (!relayUrl) return;
  const { client } = await startE2EE(noOpE2EEListener);
  const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : null;
  if (!platform) return;
  await registerHostedSignalProtocolRelayPush({
    client,
    registration: { platform, provider: "expo", profile: "background-only", token },
  });
}

export async function removeE2EERelayPushWake() {
  if (!relayUrl || !clientPromise) return;
  const client = await clientPromise;
  await removeHostedSignalProtocolRelayPush({ client });
}

export async function pullE2EEAfterWake() {
  if (!relayUrl) return;
  const alreadyRunning = clientPromise !== null;
  const { client } = await startE2EE(noOpE2EEListener);
  try {
    for (let pass = 0; pass < 3; pass += 1) {
      const result = await pullHostedSignalProtocolRelayAfterWake({ client, deadlineMs: 6500 });
      if (result.retainedWork !== true) break;
    }
  } finally {
    stopE2EEListener(noOpE2EEListener);
    if (!alreadyRunning) await stopE2EE();
  }
}

export async function getE2EESafetyNumber(peerRelayUserId: string) {
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  return client.verify(peerRelayUserId);
}

export async function confirmE2EESafetyNumber(confirmation: Parameters<DefaultSignalProtocolClient["confirmSafetyNumber"]>[0]) {
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  await client.confirmSafetyNumber(confirmation);
}
