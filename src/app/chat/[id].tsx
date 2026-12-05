import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { deleteTextMessage, editTextMessage, listMessages, sendMediaMessage, sendTextMessage, type ChatMessage } from "../../lib/messaging";
import { confirmE2EESafetyNumber, deleteE2EEText, downloadE2EEAttachment, editE2EEText, getE2EEPeerRelayId, getE2EESafetyNumber, isE2EEConfigured, listE2EEMessages, sendE2EEAttachment, sendE2EEReadReceipts, sendE2EEText, startE2EE, stopE2EEListener } from "../../lib/e2ee";
import { supabase } from "../../lib/supabase";

function ChatVideo({ url }: { url: string }) {
  const player = useVideoPlayer(url, instance => { instance.loop = false; });
  return <VideoView player={player} style={s.attachmentVideo} nativeControls contentFit="contain" />;
}

function VoiceBubble({ url }: { url: string }) {
  const player = useAudioPlayer(url);
  return <Pressable style={s.voice} onPress={() => player.play()}><Text style={s.voiceIcon}>▶</Text><Text style={s.voiceText}>Play voice note</Text></Pressable>;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [e2eeActive, setE2eeActive] = useState(false);
  const [myRelayId, setMyRelayId] = useState("");
  const [peerRelayId, setPeerRelayId] = useState("");
  const relayIdRef = useRef("");
  const peerRelayIdRef = useRef("");
  const [myId, setMyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [pendingVoice, setPendingVoice] = useState<string | null>(null);
  const [typingUser, setTypingUser] = useState(false);
  const channelRef = useRef<any>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const e2eeListener = useCallback((conversationId: string) => {
    if (conversationId !== id || !relayIdRef.current) return;
    void (async () => {
      if (peerRelayIdRef.current) {
        await sendE2EEReadReceipts(conversationId, peerRelayIdRef.current, relayIdRef.current).catch(() => undefined);
      }
      setMessages(await listE2EEMessages(conversationId, relayIdRef.current));
    })().catch(() => undefined);
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw userError ?? new Error("Sign in to open this chat.");
      setMyId(user.id);
      if (isE2EEConfigured) {
        const { relayUserId } = await startE2EE(e2eeListener);
        relayIdRef.current = relayUserId;
        setMyRelayId(relayUserId);
        setPeerRelayId("");
        peerRelayIdRef.current = "";
        const { data: members, error: memberError } = await supabase.from("conversation_members").select("user_id").eq("conversation_id", id);
        if (memberError) throw memberError;
        if ((members ?? []).length !== 2) throw new Error("End-to-end encryption is currently available only in direct one-to-one chats. Group chat sending remains blocked; no plaintext fallback is allowed.");
        const peer = (members ?? []).find(row => row.user_id !== user.id);
        if (!peer) throw new Error("A direct-message recipient was not found.");
        const peerId = await getE2EEPeerRelayId(peer.user_id);
        setPeerRelayId(peerId);
        peerRelayIdRef.current = peerId;
        await sendE2EEReadReceipts(id, peerId, relayUserId);
        setMessages(await listE2EEMessages(id, relayUserId));
        setE2eeActive(true);
      } else {
        const rows = await listMessages(id);
        setMessages(rows);
      }
    } catch (error) {
      if (isE2EEConfigured) setE2eeActive(false);
      const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code) : "";
      if (code === "DEVICE_LINK_REQUIRED") {
        Alert.alert("Link this phone", "This FLUIXX account already has an encrypted device. Link this phone from your primary device before opening encrypted chats.", [
          { text: "Later", style: "cancel" },
          { text: "Open device linking", onPress: () => router.push("/e2ee-devices") },
        ]);
      } else {
        Alert.alert("Chat unavailable", error instanceof Error ? error.message : "Please try again.");
      }
    } finally { setLoading(false); }
  }, [id, e2eeListener]);

  useEffect(() => {
    void load();
    if (!id) return;
    const channel = supabase.channel(`chat:${id}`, { config: { private: true, broadcast: { self: false } } })
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}`,
      }, () => { void load(); })
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${id}`,
      }, () => { void load(); })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        setTypingUser(Boolean(payload?.typing));
      }).subscribe();
    channelRef.current = channel;
    const timer = setInterval(() => { void load(); }, 30000);
    return () => {
      clearInterval(timer);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      stopE2EEListener(e2eeListener);
      if (!isE2EEConfigured) void channel.send({ type: "broadcast", event: "typing", payload: { user_id: myId, typing: false } });
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [id, load, myId, e2eeListener]);

  function updateDraft(value: string) {
    setDraft(value);
    if (!isE2EEConfigured && channelRef.current && myId) {
      void channelRef.current.send({ type: "broadcast", event: "typing", payload: { user_id: myId, typing: Boolean(value.trim()) } });
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      if (!isE2EEConfigured && channelRef.current && myId) void channelRef.current.send({ type: "broadcast", event: "typing", payload: { user_id: myId, typing: false } });
    }, 1400);
  }

  async function startCall(kind: "audio" | "video") {
    if (!id || !myId) return;
    try {
      const { data: members, error: membersError } = await supabase
        .from("conversation_members").select("user_id").eq("conversation_id", id);
      if (membersError) throw membersError;
      const other = (members ?? []).find(row => row.user_id !== myId);
      if (!other) throw new Error("A direct conversation participant was not found.");
      const { data: call, error } = await supabase.from("call_sessions").insert({
        conversation_id: id, caller_id: myId, callee_id: other.user_id, call_type: kind, status: "ringing",
      }).select("id").single();
      if (error) throw error;
      void supabase.functions.invoke("send-call-push", { body: { call_id: call.id } }).catch(() => undefined);
      router.push({ pathname: "/livekit/[type]/[id]", params: { type: "call", id: call.id, media: kind } });
    } catch (error) {
      Alert.alert("Could not start call", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function send() {
    if (!id || !draft.trim() || sending) return;
    setSending(true);
    try {
      if (isE2EEConfigured) {
        if (!e2eeActive || !peerRelayId) throw new Error("End-to-end encryption is not ready for this conversation. No plaintext fallback is allowed.");
        if (editingId) { await editE2EEText(id, peerRelayId, editingId, draft); setEditingId(null); }
        else await sendE2EEText(id, peerRelayId, draft);
      } else if (editingId) { await editTextMessage(editingId, draft); setEditingId(null); }
      else await sendTextMessage(id, draft);
      setDraft(""); await load();
    } catch (error) { Alert.alert(editingId ? "Message not updated" : "Message not sent", error instanceof Error ? error.message : "Please try again."); }
    finally { setSending(false); }
  }

  function beginEdit(item: ChatMessage) {
    if (item.sender_id !== (e2eeActive ? myRelayId : myId) || item.message_type !== "text" || !item.body || item.deleted_at) return;
    if (Date.now() - new Date(item.created_at).getTime() > 15 * 60 * 1000) {
      Alert.alert("Edit window closed", "Text messages can only be edited for 15 minutes after sending."); return;
    }
    setEditingId(item.id); setDraft(item.body);
  }

  function confirmDelete(item: ChatMessage) {
    if (item.sender_id !== (e2eeActive ? myRelayId : myId) || item.message_type !== "text" || item.deleted_at) return;
    Alert.alert("Delete message?", "This removes the message text for everyone in this conversation.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => {
        const deletion = isE2EEConfigured
          ? (e2eeActive && peerRelayId
              ? deleteE2EEText(id!, peerRelayId, item.id)
              : Promise.reject(new Error("Encrypted messaging is not ready. No plaintext fallback is allowed.")))
          : deleteTextMessage(item.id);
        void deletion.then(load).catch(error => Alert.alert("Could not delete", error instanceof Error ? error.message : "Please try again."));
      }},
    ]);
  }

  function showMessageActions(item: ChatMessage) {
    if (item.sender_id !== (e2eeActive ? myRelayId : myId) || item.message_type !== "text" || item.deleted_at) return;
    const canEdit = Date.now() - new Date(item.created_at).getTime() <= 15 * 60 * 1000;
    Alert.alert("Message options", "Choose an action.", [
      ...(canEdit ? [{ text: "Edit", onPress: () => beginEdit(item) }] : []),
      { text: "Delete for everyone", style: "destructive", onPress: () => confirmDelete(item) },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function chooseAttachment() {
    if (!id || sending) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.85, videoMaxDuration: 60 });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const mime = asset.mimeType ?? (asset.type === "video" ? "video/mp4" : "image/jpeg");
    setSending(true);
    try {
      if (isE2EEConfigured) {
        if (!e2eeActive || !peerRelayId) throw new Error("Encrypted messaging is not ready. No plaintext fallback is allowed.");
        await sendE2EEAttachment(id, peerRelayId, asset.uri, mime, asset.type === "video" ? "video" : "image");
      } else {
        await sendMediaMessage(id, asset.uri, mime, asset.type === "video" ? "video" : "image");
      }
      await load();
    } catch (error) { Alert.alert("Attachment not sent", error instanceof Error ? error.message : "Please try again."); }
    finally { setSending(false); }
  }

  async function startVoice() {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) { Alert.alert("Microphone permission", "Allow microphone access to record a voice note."); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) { Alert.alert("Recording unavailable", error instanceof Error ? error.message : "Please try again."); }
  }

  async function stopVoice() {
    try { await recorder.stop(); if (recorder.uri) setPendingVoice(recorder.uri); }
    catch (error) { Alert.alert("Could not finish recording", error instanceof Error ? error.message : "Please try again."); }
  }

  async function sendVoice() {
    if (!id || !pendingVoice || sending) return;
    setSending(true);
    try {
      if (isE2EEConfigured) {
        if (!e2eeActive || !peerRelayId) throw new Error("Encrypted messaging is not ready. No plaintext fallback is allowed.");
        await sendE2EEAttachment(id, peerRelayId, pendingVoice, "audio/mp4", "voice");
      } else {
        await sendMediaMessage(id, pendingVoice, "audio/mp4", "voice");
      }
      setPendingVoice(null);
      await load();
    } catch (error) { Alert.alert("Voice note not sent", error instanceof Error ? error.message : "Please try again."); }
    finally { setSending(false); }
  }

  async function downloadAttachment(item: ChatMessage) {
    if (!e2eeActive || !id) return;
    setSending(true);
    try { await downloadE2EEAttachment(item.id, id); await load(); }
    catch (error) { Alert.alert("Could not download encrypted attachment", error instanceof Error ? error.message : "Please try again."); }
    finally { setSending(false); }
  }

  function purgeLegacyHistory() {
    if (!id || !e2eeActive) return;
    Alert.alert(
      "Delete old unencrypted history?",
      "This permanently deletes legacy plaintext messages and unshared chat attachments for BOTH participants. Both people must have enabled E2EE. Files still used by posts or Stories are preserved.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete old history", style: "destructive", onPress: () => {
          setSending(true);
          void supabase.functions.invoke("e2ee-purge-legacy", { body: { conversation_id: id } })
            .then(({ data, error }) => {
              if (error) throw error;
              if (data?.pending_consent) {
                Alert.alert("Waiting for the other participant", data.message ?? "Your consent is recorded. The other participant must separately confirm within 10 minutes. Nothing has been deleted yet.");
                return;
              }
              if (!data?.deleted) throw new Error(data?.error ?? "Legacy history cleanup failed.");
              Alert.alert("Legacy history deleted", `${data.messages_deleted} old messages deleted. ${data.attachments_removed} unshared attachments removed. ${data.shared_attachments_preserved} attachments still used elsewhere were preserved.`);
              return load();
            })
            .catch(error => Alert.alert("Cleanup incomplete", error instanceof Error ? error.message : "Please retry or contact FLUIXX support."))
            .finally(() => setSending(false));
        }},
      ],
    );
  }

  async function verifyPeer() {
    if (!peerRelayId) return;
    try {
      const safety = await getE2EESafetyNumber(peerRelayId);
      Alert.alert("Verify this contact", "Compare this 60-digit safety number with the other person through a separate trusted channel. Only confirm if every digit matches.\n\n" + safety.numeric, [
        { text: "Not yet", style: "cancel" },
        { text: "I compared and it matches", onPress: () => {
          void confirmE2EESafetyNumber(safety.confirmation).then(() => Alert.alert("Identity verified", "This contact's current encryption identity is now marked verified on this device.")).catch(error => Alert.alert("Verification failed", error instanceof Error ? error.message : "Please try again."));
        }},
      ]);
    } catch (error) { Alert.alert("Could not verify", error instanceof Error ? error.message : "Please try again."); }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: "FLUIXX Chat", headerStyle: { backgroundColor: "#080B14" }, headerTintColor: "#fff",
        headerRight: () => <View style={{flexDirection:"row",gap:14}}>{isE2EEConfigured && <Pressable onPress={()=>router.push("/e2ee-devices")}><Text style={{color:"#C4B5FD",fontWeight:"800"}}>Devices</Text></Pressable>}{e2eeActive && <Pressable onPress={()=>void verifyPeer()}><Text style={{color:"#86EFAC",fontWeight:"800"}}>Verify</Text></Pressable>}<Pressable onPress={()=>void startCall("audio")}><Text style={{color:"#C4B5FD",fontWeight:"800"}}>☎</Text></Pressable><Pressable onPress={()=>void startCall("video")}><Text style={{color:"#C4B5FD",fontWeight:"800"}}>▣</Text></Pressable></View>
      }} />
      <View style={[s.securityNotice, e2eeActive && { backgroundColor: "#123526", borderColor: "#277A50" }]}>
        <Text style={s.securityTitle}>{e2eeActive ? "🔒 End-to-end encrypted text chat" : isE2EEConfigured ? "🔒 E2EE setup incomplete — sending is blocked" : "🔒 Transport encryption only — not end-to-end encrypted"}</Text>
        <Text style={s.securityCopy}>{e2eeActive ? "Text and attachments are encrypted on this device and decrypted on the recipient's device. The Relay cannot read them. Typing indicators are disabled in encrypted chats to reduce activity metadata. Verify the contact's safety number." : isE2EEConfigured ? "FLUIXX will not fall back to plaintext. Check the Relay configuration and device build." : "Chat text and attachments are not yet protected by device-to-device encryption. Do not send passwords, financial details, or highly sensitive information here."}</Text>
        {e2eeActive && <Pressable onPress={purgeLegacyHistory} disabled={sending}><Text style={s.purgeLink}>Delete old unencrypted history</Text></Pressable>}
      </View>
      {loading ? <ActivityIndicator color="#A78BFA" style={{ flex: 1 }} /> : (
        <FlatList style={s.list} contentContainerStyle={s.messages} data={messages} keyExtractor={item => item.id}
          ListHeaderComponent={typingUser ? <Text style={s.typing}>Someone is typing…</Text> : null}
          renderItem={({ item }) => {
            const mine = item.sender_id === (e2eeActive ? myRelayId : myId);
            return <Pressable onLongPress={() => showMessageActions(item)} delayLongPress={450} style={[s.bubble, mine ? s.mine : s.theirs]}>
              {item.deleted_at ? <Text style={s.deleted}>Message deleted</Text>
                : item.message_type === "text" ? <Text style={s.body}>{item.body}</Text>
                : item.message_type === "voice" && item.media_url ? <VoiceBubble url={item.media_url}/>
                : item.message_type === "image" && item.media_url ? <Image source={{uri:item.media_url}} style={s.attachmentImage}/>
                : item.message_type === "video" && item.media_url ? <ChatVideo url={item.media_url}/>
                : ["image", "video", "voice"].includes(item.message_type) ? <Pressable onPress={() => void downloadAttachment(item)}><Text style={s.body}>{sending ? "Downloading…" : "↓ Download encrypted attachment"}</Text></Pressable>
                : <Text style={s.body}>Attachment unavailable</Text>}
              <Text style={s.time}>{new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{item.edited_at ? " · Edited" : ""}{mine && item.readByRecipient ? " · Seen" : ""}</Text>
            </Pressable>;
          }}
          ListEmptyComponent={<Text style={s.empty}>Say hello. Messages are visible only to conversation members.</Text>}
        />
      )}
      {pendingVoice && <View style={s.pending}><Text style={s.pendingText}>Voice note ready to send</Text><Pressable onPress={()=>setPendingVoice(null)}><Text style={s.cancel}>Discard</Text></Pressable><Pressable disabled={sending} onPress={()=>void sendVoice()}><Text style={s.sendText}>Send voice</Text></Pressable></View>}
      {editingId && <View style={s.editingBar}><Text style={s.editingLabel}>Editing message</Text><Pressable onPress={() => { setEditingId(null); setDraft(""); }}><Text style={s.cancel}>Cancel</Text></Pressable></View>}
      <View style={s.composer}>
        {!editingId && <Pressable style={s.attach} onPress={()=>void chooseAttachment()} disabled={sending}><Text style={s.attachText}>＋</Text></Pressable>}
        <TextInput value={draft} onChangeText={updateDraft} placeholder="Write a message..." placeholderTextColor="#778198" multiline maxLength={5000} style={s.input} />
        {!editingId && (recorderState.isRecording
          ? <Pressable style={s.recording} onPress={()=>void stopVoice()}><Text style={s.sendText}>Stop</Text></Pressable>
          : <Pressable style={s.mic} onPress={()=>void startVoice()} disabled={sending || Boolean(pendingVoice)}><Text style={s.sendText}>🎙</Text></Pressable>)}
        <Pressable onPress={() => void send()} disabled={!draft.trim() || sending} style={[s.send, (!draft.trim() || sending) && s.disabled]}><Text style={s.sendText}>{sending ? "..." : editingId ? "Save" : "Send"}</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},securityNotice:{marginHorizontal:12,marginTop:8,padding:10,borderRadius:10,backgroundColor:"#39251D",borderWidth:1,borderColor:"#9A5B32"},securityTitle:{color:"#FCD3A5",fontSize:11,fontWeight:"900"},securityCopy:{color:"#F4C9A5",fontSize:10,lineHeight:14,marginTop:4},purgeLink:{color:"#FCA5A5",fontSize:11,fontWeight:"800",marginTop:7},list:{flex:1},messages:{padding:16,gap:10,flexGrow:1,justifyContent:"flex-end"},
 bubble:{maxWidth:"82%",padding:12,borderRadius:15},mine:{alignSelf:"flex-end",backgroundColor:"#6545D9",borderBottomRightRadius:4},theirs:{alignSelf:"flex-start",backgroundColor:"#172033",borderBottomLeftRadius:4},
 body:{color:"white",fontSize:14,lineHeight:20},deleted:{color:"#B8C0D2",fontSize:13,fontStyle:"italic"},time:{color:"#C6BDF5",fontSize:9,marginTop:5,alignSelf:"flex-end"},empty:{color:"#929BB0",textAlign:"center",marginTop:30,lineHeight:20},
 composer:{flexDirection:"row",alignItems:"flex-end",padding:10,gap:6,borderTopWidth:1,borderTopColor:"#202A3D"},
 input:{flex:1,maxHeight:110,minHeight:44,backgroundColor:"#151E30",borderRadius:14,paddingHorizontal:12,paddingVertical:10,color:"white",fontSize:13},
 send:{backgroundColor:"#704CFF",paddingHorizontal:13,paddingVertical:14,borderRadius:12},disabled:{opacity:.45},sendText:{color:"white",fontWeight:"800",fontSize:11},
 attach:{backgroundColor:"#27213F",width:42,height:44,borderRadius:12,alignItems:"center",justifyContent:"center"},attachText:{color:"#D6CCFF",fontSize:23},
 mic:{backgroundColor:"#27213F",width:42,height:44,borderRadius:12,alignItems:"center",justifyContent:"center"},recording:{backgroundColor:"#9F1239",paddingHorizontal:12,paddingVertical:14,borderRadius:12},
 typing:{color:"#B9A7FF",fontSize:11,paddingHorizontal:16,paddingTop:10,fontStyle:"italic"},editingBar:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:14,paddingVertical:8,backgroundColor:"#201A3A"},editingLabel:{color:"#D8CCFF",fontSize:11,fontWeight:"800"},
 voice:{flexDirection:"row",alignItems:"center",gap:10,minWidth:145},voiceIcon:{color:"white",fontSize:17},voiceText:{color:"white",fontWeight:"700",fontSize:12},
 attachmentImage:{width:200,height:180,borderRadius:10},attachmentVideo:{width:240,height:220,borderRadius:10,backgroundColor:"#05070D"},pending:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:10,backgroundColor:"#201A3A"},pendingText:{color:"white",fontSize:11},cancel:{color:"#FDA4AF",fontSize:11,fontWeight:"800"}
});
