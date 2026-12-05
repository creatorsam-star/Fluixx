import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { listFollowRequests, respondToFollowRequest, searchProfiles, type FollowRequest, type ProfileSearchResult } from "../lib/social";
import { listConversations, startDirectConversation, type ConversationSummary } from "../lib/messaging";
import { supabase } from "../lib/supabase";

export default function InboxScreen() {
  const router = useRouter();
  const [requests, setRequests] = useState<FollowRequest[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [results, setResults] = useState<ProfileSearchResult[]>([]);
  const [term, setTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [incomingCalls, setIncomingCalls] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setSignedIn(Boolean(user));
      if (!user) { setRequests([]); setConversations([]); return; }
      const [followRows, chatRows, callRows] = await Promise.all([
        listFollowRequests(), listConversations(),
        supabase.from("call_sessions").select("id,conversation_id,caller_id,call_type,created_at").eq("callee_id", user.id).eq("status", "ringing").order("created_at", {ascending:false}).limit(10),
      ]);
      if (callRows.error) throw callRows.error;
      setRequests(followRows);
      setConversations(chatRows);
      setIncomingCalls(callRows.data ?? []);
    } catch (error) {
      Alert.alert("Inbox unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    const channel = supabase.channel("incoming-calls:" + Date.now())
      .on("postgres_changes", {event:"INSERT",schema:"public",table:"call_sessions"}, () => { void load(); })
      .on("postgres_changes", {event:"UPDATE",schema:"public",table:"call_sessions"}, () => { void load(); })
      .subscribe();
    const timer = setInterval(() => { void load(); }, 12000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [load]));

  async function answerCall(call: any) {
    try {
      const {data: claimed,error}=await supabase.from("call_sessions")
        .update({status:"accepted",accepted_at:new Date().toISOString()})
        .eq("id",call.id).eq("status","ringing").select("id").maybeSingle();
      if(error) throw error;
      if(!claimed) throw new Error("This call was already answered or is no longer available.");
      router.push({pathname:"/livekit/[type]/[id]",params:{type:"call",id:call.id,media:call.call_type}});
      void load();
    } catch(e) { Alert.alert("Could not answer",e instanceof Error?e.message:"Please try again."); }
  }
  async function declineCall(call: any) {
    try {
      const {data: claimed,error}=await supabase.from("call_sessions")
        .update({status:"declined",ended_at:new Date().toISOString()})
        .eq("id",call.id).eq("status","ringing").select("id").maybeSingle();
      if(error)throw error;
      if(!claimed) throw new Error("This call was already handled or is no longer available.");
      void load();
    }
    catch(e){Alert.alert("Could not decline",e instanceof Error?e.message:"Please try again.");}
  }

  async function respond(request: FollowRequest, approve: boolean) {
    setBusyId(request.follower_id);
    try {
      await respondToFollowRequest(request.follower_id, approve);
      setRequests(old => old.filter(row => row.follower_id !== request.follower_id));
    } catch (error) {
      Alert.alert("Could not update request", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusyId(null); }
  }

  async function findPeople(value: string) {
    setTerm(value);
    if (value.trim().replace(/^@/, "").length < 2) { setResults([]); return; }
    try { setResults(await searchProfiles(value)); }
    catch (error) { Alert.alert("Search unavailable", error instanceof Error ? error.message : "Please try again."); }
  }

  async function message(profile: ProfileSearchResult) {
    setBusyId(profile.id);
    try {
      const id = await startDirectConversation(profile.id);
      setResults([]);
      setTerm("");
      router.push({ pathname: "/chat/[id]", params: { id } });
    } catch (error) {
      Alert.alert("Could not start chat", error instanceof Error ? error.message : "Check whether either account has blocked the other.");
    } finally { setBusyId(null); }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Inbox</Text>
      <Text style={s.copy}>Your private conversations and social requests.</Text>
      {!signedIn && !loading && <Text style={s.copy}>Sign in to use your inbox.</Text>}
      <Text style={s.heading}>Start a conversation</Text>
      <TextInput value={term} onChangeText={findPeople} placeholder="Search by username..." placeholderTextColor="#778198" autoCapitalize="none" style={s.search} />
      {results.map(profile => (
        <View key={profile.id} style={s.card}>
          <View style={s.details}><Text style={s.name}>{profile.display_name}</Text><Text style={s.username}>@{profile.username}</Text></View>
          <Pressable disabled={busyId === profile.id} style={s.accept} onPress={() => void message(profile)}><Text style={s.actionText}>{busyId === profile.id ? "..." : "Message"}</Text></Pressable>
        </View>
      ))}
      {incomingCalls.length > 0 && <><Text style={s.heading}>Incoming calls</Text>{incomingCalls.map(call=><View key={call.id} style={s.card}><View style={s.details}><Text style={s.name}>{call.call_type === "video" ? "Incoming video call" : "Incoming voice call"}</Text><Text style={s.username}>Someone is calling you</Text></View><Pressable style={s.accept} onPress={()=>void answerCall(call)}><Text style={s.actionText}>Answer</Text></Pressable><Pressable style={s.reject} onPress={()=>void declineCall(call)}><Text style={s.actionText}>Decline</Text></Pressable></View>)}</>}
      <View style={s.liveRow}><Text style={s.heading}>Live now</Text><Pressable onPress={()=>router.push("/live")}><Text style={s.liveLink}>Watch ›</Text></Pressable></View>
      <Text style={s.heading}>Conversations</Text>
      {loading ? <ActivityIndicator color="#A78BFA" style={{ marginTop: 20 }} /> :
        conversations.length === 0 ? <View style={s.empty}><Text style={s.symbol}>✉</Text><Text style={s.emptyTitle}>No conversations yet</Text><Text style={s.copy}>Search for a username above to start a private chat.</Text></View> :
        conversations.map(row => (
          <Pressable key={row.id} style={s.card} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: row.id } })}>
            <View style={s.details}><Text style={s.name}>{row.label}</Text><Text style={s.username}>{row.subtitle}</Text>{row.streakCount > 0 ? <Text style={s.streak}>🔥 {row.streakCount} day streak{row.streakCompletedToday ? " · today complete" : ""}</Text> : null}</View>
            <Text style={s.open}>Open ›</Text>
          </Pressable>
        ))
      }
      <Text style={s.heading}>Follow requests</Text>
      {requests.length === 0 ? <Text style={s.copy}>No pending follow requests.</Text> :
        requests.map(request => (
          <View key={request.follower_id} style={s.card}>
            <View style={s.details}><Text style={s.name}>{request.display_name}</Text><Text style={s.username}>@{request.username}</Text><Text style={s.copy}>Wants to follow you</Text></View>
            <View style={s.actions}>
              <Pressable disabled={busyId === request.follower_id} style={s.accept} onPress={() => void respond(request, true)}><Text style={s.actionText}>Accept</Text></Pressable>
              <Pressable disabled={busyId === request.follower_id} style={s.reject} onPress={() => void respond(request, false)}><Text style={s.actionText}>Decline</Text></Pressable>
            </View>
          </View>
        ))
      }
      <Text style={s.note}>Direct-message streaks count a day only after both people send a message. Voice notes and media attachments are available. Calls require a configured LiveKit media server. Chat E2EE is not yet enabled.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  content:{padding:22,paddingTop:36,paddingBottom:40},
  title:{color:"white",fontSize:28,fontWeight:"900"},
  copy:{color:"#9099B0",fontSize:12,marginTop:7,lineHeight:18},
  heading:{color:"white",fontSize:18,fontWeight:"800",marginTop:26,marginBottom:8},
  search:{backgroundColor:"#151E30",borderRadius:12,padding:14,color:"white",marginTop:8},
  empty:{alignItems:"center",justifyContent:"center",padding:24,backgroundColor:"#111827",borderRadius:16,marginTop:12},
  symbol:{fontSize:35,color:"#A78BFA"},
  emptyTitle:{color:"white",fontSize:15,fontWeight:"800",marginTop:10},
  card:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"#111827",borderColor:"#202A3D",borderWidth:1,borderRadius:15,padding:13,marginTop:10},
  details:{flex:1},
  name:{color:"white",fontSize:13,fontWeight:"800"},
  username:{color:"#A78BFA",fontSize:11,marginTop:3},
  actions:{gap:7},
  accept:{backgroundColor:"#6D4AFF",paddingHorizontal:13,paddingVertical:9,borderRadius:9,alignItems:"center"},
  reject:{backgroundColor:"#303A50",paddingHorizontal:13,paddingVertical:9,borderRadius:9,alignItems:"center"},
  actionText:{color:"white",fontWeight:"800",fontSize:10},
  open:{color:"#A78BFA",fontWeight:"800"},
  streak:{color:"#FDBA74",fontSize:11,fontWeight:"800",marginTop:4},
  note:{color:"#758099",fontSize:11,lineHeight:17,marginTop:24},
  liveRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:24},liveLink:{color:"#B9A8FF",fontWeight:"800"}
});
