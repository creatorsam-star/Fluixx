import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { listFollowRequests, respondToFollowRequest, type FollowRequest } from "../lib/social";
import { supabase } from "../lib/supabase";

export default function InboxScreen() {
  const [requests, setRequests] = useState<FollowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setSignedIn(Boolean(user));
      if (!user) { setRequests([]); return; }
      setRequests(await listFollowRequests());
    } catch (error) {
      Alert.alert("Inbox unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function respond(request: FollowRequest, approve: boolean) {
    setBusyId(request.follower_id);
    try {
      await respondToFollowRequest(request.follower_id, approve);
      setRequests(old => old.filter(row => row.follower_id !== request.follower_id));
    } catch (error) {
      Alert.alert("Could not update request", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusyId(null); }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.title}>Inbox</Text>
      <Text style={s.copy}>Your conversations and social requests will live here.</Text>
      <Text style={s.heading}>Follow requests</Text>
      {!signedIn && !loading && <Text style={s.copy}>Sign in to view your requests.</Text>}
      {loading ? <ActivityIndicator color="#A78BFA" style={{ marginTop: 20 }} /> :
        requests.length === 0 ? <View style={s.empty}><Text style={s.symbol}>✉</Text><Text style={s.emptyTitle}>No pending requests</Text><Text style={s.copy}>New follow requests will appear here.</Text></View> :
        requests.map(request => (
          <View key={request.follower_id} style={s.card}>
            <View style={s.details}>
              <Text style={s.name}>{request.display_name}</Text>
              <Text style={s.username}>@{request.username}</Text>
              <Text style={s.copy}>Wants to follow you</Text>
            </View>
            <View style={s.actions}>
              <Pressable disabled={busyId === request.follower_id} style={s.accept} onPress={() => void respond(request, true)}><Text style={s.actionText}>Accept</Text></Pressable>
              <Pressable disabled={busyId === request.follower_id} style={s.reject} onPress={() => void respond(request, false)}><Text style={s.actionText}>Decline</Text></Pressable>
            </View>
          </View>
        ))
      }
      <View style={s.empty}><Text style={s.symbol}>▤</Text><Text style={s.emptyTitle}>Messages are coming</Text><Text style={s.copy}>Direct and group chat are planned for the messaging stage.</Text></View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  content:{padding:22,paddingTop:36,paddingBottom:40},
  title:{color:"white",fontSize:28,fontWeight:"900"},
  copy:{color:"#9099B0",fontSize:12,marginTop:7,lineHeight:18},
  heading:{color:"white",fontSize:18,fontWeight:"800",marginTop:28,marginBottom:8},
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
  actionText:{color:"white",fontWeight:"800",fontSize:10}
});
