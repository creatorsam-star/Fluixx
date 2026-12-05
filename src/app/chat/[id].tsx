import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { listMessages, sendTextMessage, type ChatMessage } from "../../lib/messaging";
import { supabase } from "../../lib/supabase";

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [myId, setMyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [{ data: { user } }, rows] = await Promise.all([supabase.auth.getUser(), listMessages(id)]);
      setMyId(user?.id ?? "");
      setMessages(rows);
    } catch (error) {
      Alert.alert("Chat unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => {
    void load();
    if (!id) return;
    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${id}`,
      }, () => { void load(); })
      .subscribe();
    // Keep a slow refresh as a recovery path for dropped WebSocket connections.
    const timer = setInterval(() => { void load(); }, 30000);
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [id, load]);

  async function send() {
    if (!id || !draft.trim() || sending) return;
    setSending(true);
    try {
      await sendTextMessage(id, draft);
      setDraft("");
      await load();
    } catch (error) {
      Alert.alert("Message not sent", error instanceof Error ? error.message : "Please try again.");
    } finally { setSending(false); }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: "FLUIXX Chat", headerStyle: { backgroundColor: "#080B14" }, headerTintColor: "#fff" }} />
      {loading ? <ActivityIndicator color="#A78BFA" style={{ flex: 1 }} /> : (
        <FlatList
          style={s.list}
          contentContainerStyle={s.messages}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={({ item }) => {
            const mine = item.sender_id === myId;
            return <View style={[s.bubble, mine ? s.mine : s.theirs]}><Text style={s.body}>{item.body ?? (item.message_type === "voice" ? "Voice message" : "Attachment")}</Text><Text style={s.time}>{new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text></View>;
          }}
          ListEmptyComponent={<Text style={s.empty}>Say hello. Messages are visible only to conversation members.</Text>}
        />
      )}
      <View style={s.composer}>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Write a message..." placeholderTextColor="#778198" multiline maxLength={5000} style={s.input} />
        <Pressable onPress={() => void send()} disabled={!draft.trim() || sending} style={[s.send, (!draft.trim() || sending) && s.disabled]}><Text style={s.sendText}>{sending ? "..." : "Send"}</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  list:{flex:1},
  messages:{padding:16,gap:10,flexGrow:1,justifyContent:"flex-end"},
  bubble:{maxWidth:"82%",padding:12,borderRadius:15},
  mine:{alignSelf:"flex-end",backgroundColor:"#6545D9",borderBottomRightRadius:4},
  theirs:{alignSelf:"flex-start",backgroundColor:"#172033",borderBottomLeftRadius:4},
  body:{color:"white",fontSize:14,lineHeight:20},
  time:{color:"#C6BDF5",fontSize:9,marginTop:5,alignSelf:"flex-end"},
  empty:{color:"#929BB0",textAlign:"center",marginTop:30,lineHeight:20},
  composer:{flexDirection:"row",alignItems:"flex-end",padding:12,gap:8,borderTopWidth:1,borderTopColor:"#202A3D"},
  input:{flex:1,maxHeight:110,minHeight:44,backgroundColor:"#151E30",borderRadius:14,paddingHorizontal:14,paddingVertical:10,color:"white"},
  send:{backgroundColor:"#704CFF",paddingHorizontal:18,paddingVertical:14,borderRadius:12},
  disabled:{opacity:0.45},
  sendText:{color:"white",fontWeight:"800"}
});
