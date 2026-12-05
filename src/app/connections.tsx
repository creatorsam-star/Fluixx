import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { listConnections, unfollowUser, type ConnectionProfile } from "../lib/social";

export default function ConnectionsScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const kind = params.type === "following" ? "following" : "followers";
  const [items, setItems] = useState<ConnectionProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listConnections(kind)); }
    catch (error) { Alert.alert("Connections unavailable", error instanceof Error ? error.message : "Please try again."); }
    finally { setLoading(false); }
  }, [kind]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function unfollow(profile: ConnectionProfile) {
    Alert.alert("Unfollow account?", "Stop following @" + profile.username + "?", [
      { text: "Cancel", style: "cancel" },
      { text: "Unfollow", style: "destructive", onPress: async () => {
        try { await unfollowUser(profile.id); setItems(old => old.filter(row => row.id !== profile.id)); }
        catch (error) { Alert.alert("Could not unfollow", error instanceof Error ? error.message : "Please try again."); }
      } },
    ]);
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.title}>{kind === "following" ? "Following" : "Followers"}</Text>
      {loading ? <ActivityIndicator color="#A78BFA" style={{marginTop:25}} /> :
        items.length === 0 ? <View style={s.empty}><Text style={s.name}>No {kind} yet</Text><Text style={s.copy}>Your {kind} will appear here.</Text></View> :
        items.map(profile => <View key={profile.id} style={s.row}><View style={s.avatar}><Text style={s.initial}>{profile.display_name.slice(0,1).toUpperCase()}</Text></View><View style={s.details}><Text style={s.name}>{profile.display_name}</Text><Text style={s.copy}>@{profile.username}</Text></View>{kind === "following" && <Pressable style={s.button} onPress={() => void unfollow(profile)}><Text style={s.buttonText}>Unfollow</Text></Pressable>}</View>)
      }
    </ScrollView>
  );
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},
 content:{padding:22,paddingTop:36,paddingBottom:40},
 title:{color:"white",fontSize:28,fontWeight:"900",marginBottom:16},
 row:{flexDirection:"row",alignItems:"center",gap:11,backgroundColor:"#111827",borderColor:"#202A3D",borderWidth:1,borderRadius:14,padding:12,marginTop:9},
 avatar:{width:40,height:40,borderRadius:20,backgroundColor:"#42316E",alignItems:"center",justifyContent:"center"},
 initial:{color:"white",fontWeight:"900",fontSize:16},
 details:{flex:1},
 name:{color:"white",fontWeight:"800",fontSize:13},
 copy:{color:"#929CB2",fontSize:11,marginTop:4},
 button:{backgroundColor:"#303A50",paddingHorizontal:12,paddingVertical:9,borderRadius:9},
 buttonText:{color:"white",fontWeight:"800",fontSize:10},
 empty:{backgroundColor:"#111827",padding:24,borderRadius:16,alignItems:"center",marginTop:20}
});
