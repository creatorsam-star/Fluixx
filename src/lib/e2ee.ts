import "react-native-get-random-values";
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";
import {
  createHostedSignalProtocolClient,
  type DefaultSignalProtocolClient,
  type IdentityAssertionRequest,
} from "@open-e2ee/signal-protocol-sdk";
import { expoStore } from "@open-e2ee/signal-protocol-sdk/local/store/expo";
import { bindSignalProtocolRelayLifecycle } from "@open-e2ee/signal-protocol-sdk/client";
import { supabase } from "./supabase";
import type { ChatMessage } from "./messaging";

const relayUrl = process.env.EXPO_PUBLIC_OPEN_E2EE_SIGNAL_RELAY_URL?.trim();
const DB_NAME_PREFIX = "fluixx-e2ee-message-history";
const DB_KEY_NAME_PREFIX = "fluixx.e2ee.message-history-key.v1";

type WireMessage =
  | { version: 1; kind: "text"; conversationId: string; body: string; timestamp: number }
  | { version: 1; kind: "edit"; conversationId: string; targetMessageId: string; body: string; timestamp: number }
  | { version: 1; kind: "delete"; conversationId: string; targetMessageId: string; timestamp: number };

let clientPromise: Promise<DefaultSignalProtocolClient> | null = null;
let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let activeAppUserId: string | null = null;
let currentProtocolStore: Awaited<ReturnType<typeof expoStore>> | null = null;
let unbindRelayLifecycle: (() => void) | null = null;
const listeners = new Set<(conversationId: string) => void>();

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
        created_at TEXT NOT NULL,
        edited_at TEXT,
        deleted_at TEXT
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
    if (value.kind === "edit" && typeof value.targetMessageId === "string" &&
        typeof value.body === "string" && value.body.length > 0 && value.body.length <= 5000) return value as WireMessage;
    if (value.kind === "delete" && typeof value.targetMessageId === "string") return value as WireMessage;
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
  if (!wire) return;
  const db = await openEncryptedHistory();
  if (wire.kind === "text") {
    await db.runAsync(
      "INSERT OR IGNORE INTO e2ee_messages (message_id, conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
      message.messageId, wire.conversationId, message.senderId, wire.body, new Date(wire.timestamp).toISOString(),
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
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) throw new Error("Sign in to FLUIXX before enabling encrypted messaging.");
        const response = await fetch(`${supabase.supabaseUrl}/functions/v1/signal-relay-identity`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify(request),
          cache: "no-store",
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || typeof result.assertion !== "string") {
          throw new Error(typeof result.error === "string" ? result.error : "FLUIXX could not authenticate this encrypted device.");
        }
        return result.assertion as string;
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
    })().catch(error => {
      clientPromise = null;
      throw error;
    });
  }
  const client = await clientPromise;
  const db = await openEncryptedHistory();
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
    created_at: string; edited_at: string | null; deleted_at: string | null;
  }>(
    "SELECT message_id, conversation_id, sender_id, body, created_at, edited_at, deleted_at FROM e2ee_messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 500",
    conversationId,
  );
  return rows.map(row => ({
    id: row.message_id, conversation_id: row.conversation_id, sender_id: row.sender_id,
    message_type: "text", body: row.body, created_at: row.created_at,
    edited_at: row.edited_at, deleted_at: row.deleted_at,
    readByRecipient: row.sender_id === ownRelayUserId ? false : false,
  }));
}

async function sendWire(peerRelayUserId: string, wire: WireMessage) {
  if (!clientPromise) throw new Error("Encrypted messaging is not initialized.");
  const client = await clientPromise;
  return client.send(peerRelayUserId, JSON.stringify(wire));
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
