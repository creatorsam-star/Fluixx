import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View, ActivityIndicator } from "react-native";
import { useFocusEffect } from "expo-router";
import { claimLaunchPremium, getMyPremiumEntitlement, PremiumEntitlement } from "../lib/premium";

export default function PremiumScreen() {
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [entitlement, setEntitlement] = useState<PremiumEntitlement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setEntitlement(await getMyPremiumEntitlement()); }
    catch (error) { Alert.alert("Premium status unavailable", error instanceof Error ? error.message : "Please try again."); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function claim() {
    setClaiming(true);
    try {
      const result = await claimLaunchPremium();
      if (result.status === "claimed") {
        Alert.alert("Congratulations!", result.award === "lifetime"
          ? "You received FLUIXX Premium for life."
          : "You received one month of FLUIXX Premium.");
      } else if (result.status === "already_premium") {
        Alert.alert("Already Premium", "Your account already has an active Premium entitlement.");
      } else if (result.status === "previously_claimed") {
        Alert.alert("Promotion already claimed", "This account has already used its launch promotion.");
      } else {
        Alert.alert("Promotion", "No launch reward is available for this account.");
      }
      await load();
    } catch (error) {
      Alert.alert("Could not claim Premium", error instanceof Error ? error.message : "Check your eligibility and try again.");
    } finally { setClaiming(false); }
  }

  if (loading) return <View style={s.center}><ActivityIndicator color="#A78BFA" /><Text style={s.muted}>Checking Premium…</Text></View>;

  return (
    <View style={s.screen}>
      <Text style={s.badge}>FLUIXX PLUS</Text>
      <Text style={s.title}>Make more of FLUIXX</Text>
      <Text style={s.copy}>Premium is planned at US$2/month. Payment and billing are not active yet, so no payment will be requested here.</Text>
      <View style={s.card}>
        <Text style={s.cardTitle}>{entitlement ? "Premium is active" : "Launch rewards"}</Text>
        {entitlement ? (
          <>
            <Text style={s.copy}>Source: {entitlement.source.replace("_"," ")}</Text>
            <Text style={s.copy}>{entitlement.ends_at ? `Access until ${new Date(entitlement.ends_at).toLocaleDateString()}` : "Lifetime Premium access"}</Text>
          </>
        ) : (
          <>
            <Text style={s.copy}>• First 5 eligible users: Premium for life.</Text>
            <Text style={s.copy}>• Next 10 eligible users: Premium for one month.</Text>
            <Text style={s.copy}>To qualify: verify your email, complete your profile and perform at least one meaningful social action. The promotion opens only when FLUIXX officially launches.</Text>
            <Pressable style={[s.button,claiming && s.disabled]} disabled={claiming} onPress={() => void claim()}>
              {claiming ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Check eligibility / claim</Text>}
            </Pressable>
          </>
        )}
      </View>
      <Text style={s.section}>Planned Premium features</Text>
      <Text style={s.item}>• Advanced voice-note controls and transcription</Text>
      <Text style={s.item}>• Privacy tools and private albums</Text>
      <Text style={s.item}>• Message Rescue for your own content still retained by FLUIXX</Text>
      <Text style={s.item}>• AI assistant, captions, translation and creative tools (subject to quotas)</Text>
      <Text style={s.disclaimer}>These features are not all available yet. Screenshot alerts are best-effort and cannot guarantee detection of every capture. AI and media tools will have fair-use limits to keep the service sustainable.</Text>
    </View>
  );
}

const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14",padding:22,paddingTop:48},
  center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:10},
  badge:{color:"#C4B5FD",fontSize:11,fontWeight:"900",letterSpacing:2},
  title:{color:"#fff",fontSize:27,fontWeight:"900",marginTop:10},
  copy:{color:"#A3ADC2",fontSize:13,lineHeight:20,marginTop:9},
  muted:{color:"#A3ADC2"},
  card:{backgroundColor:"#15142A",borderWidth:1,borderColor:"#5542A0",borderRadius:18,padding:18,marginTop:22},
  cardTitle:{color:"#fff",fontSize:18,fontWeight:"900",marginBottom:5},
  button:{backgroundColor:"#6D4AFF",borderRadius:12,padding:14,alignItems:"center",marginTop:16},
  buttonText:{color:"#fff",fontSize:13,fontWeight:"900"},
  disabled:{opacity:.5},
  section:{color:"#fff",fontSize:16,fontWeight:"900",marginTop:25,marginBottom:8},
  item:{color:"#D6D9E2",fontSize:12,lineHeight:22},
  disclaimer:{color:"#737F96",fontSize:10,lineHeight:16,marginTop:18}
});
