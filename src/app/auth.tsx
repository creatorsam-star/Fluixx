import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!supabase) return;
    if (!email.trim() || password.length < 8) {
      Alert.alert("Check your details", "Enter a valid email and a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) throw error;
        if (data.session) router.replace("/profile");
        else Alert.alert("Check your email", "Confirm your email address, then return to FLUIXX and sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
        router.replace("/profile");
      }
    } catch (error) {
      Alert.alert("Unable to continue", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.card}>
        <Text style={s.brand}>FLUIXX</Text>
        <Text style={s.tagline}>Connect. Create. Share. Experience.</Text>
        <Text style={s.title}>{mode === "signup" ? "Create your account" : "Welcome back"}</Text>
        {!isSupabaseConfigured ? (
          <View style={s.warning}>
            <Text style={s.warningTitle}>Backend connection not set up</Text>
            <Text style={s.muted}>The account screens are ready, but registration and login will work only after a dedicated FLUIXX backend is connected. No other project's database is being used.</Text>
          </View>
        ) : null}
        {mode === "signup" ? <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor="#778098" style={s.input} maxLength={40} /> : null}
        <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#778098" style={s.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <TextInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" placeholderTextColor="#778098" style={s.input} secureTextEntry autoCapitalize="none" />
        <Pressable onPress={submit} disabled={busy || !isSupabaseConfigured} style={[s.button, (!isSupabaseConfigured || busy) && s.disabled]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{mode === "signup" ? "Create account" : "Sign in"}</Text>}
        </Pressable>
        <Pressable onPress={() => setMode(mode === "signup" ? "login" : "signup")} style={s.switch}>
          <Text style={s.switchText}>{mode === "signup" ? "Already have an account? Sign in" : "New to FLUIXX? Create an account"}</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/")} style={s.preview}><Text style={s.previewText}>Continue to app preview</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14",justifyContent:"center",padding:22},
  card:{backgroundColor:"#111827",borderColor:"#252E43",borderWidth:1,borderRadius:24,padding:22},
  brand:{color:"#fff",fontSize:30,fontWeight:"900",letterSpacing:4},
  tagline:{color:"#929CB2",fontSize:11,marginTop:4,marginBottom:28},
  title:{color:"#fff",fontSize:22,fontWeight:"800",marginBottom:18},
  input:{backgroundColor:"#0B1020",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"#fff",padding:15,marginBottom:12,fontSize:14},
  button:{backgroundColor:"#6D4AFF",padding:16,borderRadius:13,alignItems:"center",marginTop:5},
  disabled:{opacity:.45},
  buttonText:{color:"#fff",fontWeight:"800",fontSize:14},
  switch:{alignItems:"center",padding:15},
  switchText:{color:"#C4B5FD",fontSize:12,fontWeight:"600"},
  preview:{alignItems:"center",padding:9},
  previewText:{color:"#8994AC",fontSize:11},
  warning:{backgroundColor:"#29213B",borderRadius:12,padding:13,marginBottom:14},
  warningTitle:{color:"#D9CEFF",fontSize:12,fontWeight:"800",marginBottom:5},
  muted:{color:"#B1AAC8",fontSize:11,lineHeight:17}
});