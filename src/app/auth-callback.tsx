import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { supabase } from "../lib/supabase";

function tokensFromUrl(rawUrl: string) {
  const url = new URL(rawUrl);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  return {
    access_token: hash.get("access_token") ?? url.searchParams.get("access_token"),
    refresh_token: hash.get("refresh_token") ?? url.searchParams.get("refresh_token"),
    type: hash.get("type") ?? url.searchParams.get("type"),
    error_description: hash.get("error_description") ?? url.searchParams.get("error_description"),
  };
}

export default function AuthCallbackScreen() {
  const [working, setWorking] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function handleUrl(rawUrl: string | null) {
      if (!rawUrl || !active) { if (active) setWorking(false); return; }
      try {
        const tokens = tokensFromUrl(rawUrl);
        if (tokens.error_description) throw new Error(decodeURIComponent(tokens.error_description));
        if (!tokens.access_token || !tokens.refresh_token) throw new Error("This link is incomplete or expired. Request a new email from FLUIXX.");
        const { error } = await supabase.auth.setSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token });
        if (error) throw error;
        if (!active) return;
        if (tokens.type === "recovery") setRecovery(true);
        else {
          Alert.alert("Email confirmed", "Your FLUIXX account is ready. Complete your profile next.");
          router.replace("/profile");
        }
      } catch (error) {
        Alert.alert("Link could not be verified", error instanceof Error ? error.message : "Request a new link and try again.");
        router.replace("/auth");
      } finally { if (active) setWorking(false); }
    }
    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleUrl(url); });
    return () => { active = false; subscription.remove(); };
  }, []);

  async function updatePassword() {
    if (password.length < 8) { Alert.alert("Password too short", "Use at least 8 characters."); return; }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      Alert.alert("Password updated", "Your password has been changed.");
      router.replace("/profile");
    } catch (error) {
      Alert.alert("Could not update password", error instanceof Error ? error.message : "Request another reset link.");
    } finally { setSaving(false); }
  }

  if (working) return <View style={s.center}><ActivityIndicator color="#A78BFA" /><Text style={s.copy}>Verifying your secure FLUIXX link…</Text></View>;
  if (recovery) return (
    <View style={s.screen}>
      <Text style={s.brand}>FLUIXX</Text>
      <Text style={s.title}>Choose a new password</Text>
      <TextInput value={password} onChangeText={setPassword} placeholder="New password (8+ characters)" placeholderTextColor="#778098" secureTextEntry style={s.input} />
      <Pressable disabled={saving} onPress={() => void updatePassword()} style={s.button}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Update password</Text>}
      </Pressable>
    </View>
  );
  return <View style={s.center}><Text style={s.title}>Link processed</Text><Text style={s.copy}>Return to FLUIXX and sign in if needed.</Text><Pressable onPress={() => router.replace("/auth")} style={s.button}><Text style={s.buttonText}>Continue to sign in</Text></Pressable></View>;
}

const s = StyleSheet.create({
  center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",padding:24,gap:14},
  screen:{flex:1,backgroundColor:"#080B14",justifyContent:"center",padding:24},
  brand:{color:"white",fontSize:30,fontWeight:"900",letterSpacing:4,marginBottom:24},
  title:{color:"white",fontSize:22,fontWeight:"900",marginBottom:12},
  copy:{color:"#9099B0",fontSize:13,textAlign:"center",lineHeight:20},
  input:{backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"white",padding:15,marginTop:15,marginBottom:12},
  button:{backgroundColor:"#6D4AFF",padding:15,borderRadius:13,alignItems:"center",marginTop:8},
  buttonText:{color:"white",fontWeight:"800",fontSize:13}
});
