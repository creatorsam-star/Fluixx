import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { deleteMyAccountPermanently, exportMyAccountData } from "../lib/account";

export default function AccountPrivacyScreen() {
  const [busy, setBusy] = useState<"export"|"delete"|null>(null);
  async function exportData() {
    setBusy("export");
    try { await exportMyAccountData(); }
    catch (error) { Alert.alert("Export failed", error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(null); }
  }
  function confirmDelete() {
    Alert.alert(
      "Permanently delete FLUIXX account?",
      "This permanently deletes your account, profile, posts, Stories, messages sent by you, follows, reports and stored media. This cannot be undone. Other participants may retain copies of messages already delivered to them.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete permanently", style: "destructive", onPress: () => { void runDelete(); } },
      ]
    );
  }
  async function runDelete() {
    setBusy("delete");
    try {
      await deleteMyAccountPermanently();
      Alert.alert("Account deleted", "Your FLUIXX account has been deleted.", [{ text: "OK", onPress: () => router.replace("/") }]);
    } catch (error) {
      Alert.alert("Deletion could not be completed", error instanceof Error ? error.message : "Please contact FLUIXX support.");
    } finally { setBusy(null); }
  }
  return <View style={s.screen}>
    <Text style={s.title}>Account & privacy</Text>
    <Text style={s.copy}>You control your FLUIXX information. Download a copy of your account data or permanently delete your account.</Text>
    <View style={s.card}>
      <Text style={s.heading}>Download your data</Text>
      <Text style={s.description}>Create a JSON export containing your profile, posts, Stories, follows, messages in your conversations, reports, notifications and media metadata. Original media files are not bundled.</Text>
      <Pressable disabled={!!busy} style={s.primary} onPress={() => void exportData()}>
        {busy === "export" ? <ActivityIndicator color="#fff"/> : <Text style={s.primaryText}>Export my data</Text>}
      </Pressable>
    </View>
    <View style={s.dangerCard}>
      <Text style={s.dangerTitle}>Delete account permanently</Text>
      <Text style={s.description}>Your account and associated database records and stored media will be removed. This action cannot be reversed. Messages already delivered to other people may remain visible to them.</Text>
      <Pressable disabled={!!busy} style={s.danger} onPress={confirmDelete}>
        {busy === "delete" ? <ActivityIndicator color="#fff"/> : <Text style={s.primaryText}>Delete my account</Text>}
      </Pressable>
    </View>
  </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14",padding:20,paddingTop:30},
 title:{color:"#fff",fontSize:25,fontWeight:"900"},
 copy:{color:"#AAB3C6",fontSize:12,lineHeight:19,marginTop:9,marginBottom:20},
 card:{backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:16,padding:16,marginBottom:14},
 heading:{color:"#fff",fontSize:16,fontWeight:"800"},description:{color:"#AAB3C6",fontSize:11,lineHeight:18,marginTop:9,marginBottom:14},
 primary:{backgroundColor:"#51418A",padding:13,borderRadius:10,alignItems:"center"},primaryText:{color:"#fff",fontSize:12,fontWeight:"800"},
 dangerCard:{backgroundColor:"#211317",borderColor:"#74313D",borderWidth:1,borderRadius:16,padding:16},
 dangerTitle:{color:"#FCA5A5",fontSize:16,fontWeight:"800"},danger:{backgroundColor:"#991B1B",padding:13,borderRadius:10,alignItems:"center"}
});
