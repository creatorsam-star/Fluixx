import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { searchProfiles, followUser, blockUser, reportUser, getMyFollowStatus, type ProfileSearchResult, type UserReportReason } from "../lib/social";
import { supabase } from "../lib/supabase";

type Result = ProfileSearchResult & { followStatus: "none" | "pending" | "accepted" };

export default function DiscoverScreen() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);

  async function search() {
    if (term.trim().length < 2) { Alert.alert("Search needs more", "Enter at least two characters."); return; }
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { Alert.alert("Sign in required", "Sign in to discover and follow people."); return; }
      const profiles = await searchProfiles(term);
      const rows = await Promise.all(profiles.map(async profile => ({
        ...profile,
        followStatus: await getMyFollowStatus(profile.id),
      })));
      setResults(rows);
    } catch (error) {
      Alert.alert("Search failed", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusy(false); }
  }

  async function submitReport(profile: Result, reason: UserReportReason) {
    try {
      await reportUser(profile.id, reason);
      Alert.alert("Report submitted", "Thank you. Your report has been recorded for moderation review.");
    } catch (error) {
      Alert.alert("Could not submit report", error instanceof Error ? error.message : "Please try again.");
    }
  }

  function report(profile: Result) {
    Alert.alert("Report @" + profile.username, "Choose a reason for this report.", [
      { text: "Spam", onPress: () => void submitReport(profile, "spam") },
      { text: "Harassment", onPress: () => void submitReport(profile, "harassment") },
      { text: "More reasons", onPress: () => Alert.alert("More report reasons", "Choose a reason.", [
        { text: "Impersonation", onPress: () => void submitReport(profile, "impersonation") },
        { text: "Inappropriate content", onPress: () => void submitReport(profile, "inappropriate_content") },
        { text: "Other", onPress: () => void submitReport(profile, "other") },
      ]) },
    ]);
  }

  async function block(profile: Result) {
    Alert.alert("Block account?", `You will no longer follow or receive follow requests from @${profile.username}.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Block", style: "destructive", onPress: async () => {
        try { await blockUser(profile.id); setResults(old => old.filter(row => row.id !== profile.id)); }
        catch (error) { Alert.alert("Could not block account", error instanceof Error ? error.message : "Please try again."); }
      } },
    ]);
  }

  async function follow(profile: Result) {
    try {
      const status = await followUser(profile.id);
      setResults(old => old.map(row => row.id === profile.id ? { ...row, followStatus: status } : row));
    } catch (error) {
      Alert.alert("Could not follow account", error instanceof Error ? error.message : "Please try again.");
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.title}>Discover</Text>
      <Text style={s.copy}>Find people and creators on FLUIXX.</Text>
      <View style={s.searchRow}>
        <TextInput value={term} onChangeText={setTerm} placeholder="Search usernames" placeholderTextColor="#778098" autoCapitalize="none" style={s.input} onSubmitEditing={() => void search()} returnKeyType="search" />
        <Pressable style={s.searchButton} onPress={() => void search()} disabled={busy}><Text style={s.searchText}>Search</Text></Pressable>
      </View>
      {busy && <ActivityIndicator color="#A78BFA" style={{ marginTop: 18 }} />}
      {results.map(profile => (
        <View key={profile.id} style={s.card}>
          <View style={s.avatar}><Text style={s.avatarText}>{(profile.display_name || profile.username).slice(0,1).toUpperCase()}</Text></View>
          <View style={s.details}>
            <Text style={s.name}>{profile.display_name}</Text>
            <Text style={s.username}>@{profile.username}{profile.is_private ? " · Private" : ""}</Text>
            {!!profile.bio && <Text style={s.bio} numberOfLines={2}>{profile.bio}</Text>}
          </View>
          <View style={s.actions}><Pressable disabled={profile.followStatus !== "none"} style={[s.followButton, profile.followStatus !== "none" && s.followDisabled]} onPress={() => void follow(profile)}><Text style={s.followText}>{profile.followStatus === "accepted" ? "Following" : profile.followStatus === "pending" ? "Requested" : "Follow"}</Text></Pressable><Pressable style={s.blockButton} onPress={() => block(profile)}><Text style={s.blockText}>Block</Text></Pressable><Pressable style={s.reportButton} onPress={() => report(profile)}><Text style={s.reportText}>Report</Text></Pressable></View>
        </View>
      ))}
      {!busy && results.length === 0 && <View style={s.empty}><Text style={s.emptyTitle}>Search FLUIXX</Text><Text style={s.copy}>Enter a username to find accounts.</Text></View>}
      <Text style={s.note}>Private-account follow requests are supported in the backend. Profile privacy settings and private-content visibility controls are still being completed.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  content:{padding:22,paddingTop:36,paddingBottom:40},
  title:{color:"white",fontSize:28,fontWeight:"900"},
  copy:{color:"#9099B0",fontSize:13,marginTop:8,lineHeight:19},
  searchRow:{flexDirection:"row",gap:9,marginTop:22},
  input:{flex:1,backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:12,color:"white",padding:13},
  searchButton:{backgroundColor:"#6D4AFF",paddingHorizontal:16,borderRadius:12,justifyContent:"center"},
  searchText:{color:"white",fontSize:12,fontWeight:"800"},
  card:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:"#111827",borderColor:"#202A3D",borderWidth:1,borderRadius:15,padding:12,marginTop:12},
  avatar:{width:40,height:40,borderRadius:20,backgroundColor:"#42316E",alignItems:"center",justifyContent:"center"},
  avatarText:{color:"white",fontWeight:"900",fontSize:17},
  details:{flex:1},
  name:{color:"white",fontSize:13,fontWeight:"800"},
  username:{color:"#A78BFA",fontSize:11,marginTop:3},
  bio:{color:"#929CB2",fontSize:10,marginTop:4},
  followButton:{backgroundColor:"#6D4AFF",paddingVertical:9,paddingHorizontal:12,borderRadius:10},
  followDisabled:{backgroundColor:"#303A50"},
  followText:{color:"white",fontWeight:"800",fontSize:10},
  actions:{gap:6},
  blockButton:{paddingVertical:6,alignItems:"center"},
  blockText:{color:"#FCA5A5",fontSize:9,fontWeight:"700"},
  reportButton:{paddingVertical:4,alignItems:"center"},
  reportText:{color:"#FCD34D",fontSize:9,fontWeight:"700"},
  empty:{alignItems:"center",padding:28,marginTop:18,backgroundColor:"#111827",borderRadius:16},
  emptyTitle:{color:"white",fontSize:16,fontWeight:"800"},
  note:{color:"#69748D",fontSize:10,lineHeight:16,marginTop:22,textAlign:"center"}
});
