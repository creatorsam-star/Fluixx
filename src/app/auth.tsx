import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { supabase } from "../lib/supabase";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [busy, setBusy] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();

  async function submit() {
    if (!normalizedEmail || !/^\\S+@\\S+\\.\\S+$/.test(normalizedEmail) || password.length < 8) {
      Alert.alert("Check your details", "Enter a valid email and a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/");
        } else {
          setVerificationPending(true);
          setVerificationCode("");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
        router.replace("/");
      }
    } catch (error) {
      Alert.alert("Unable to continue", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifySignupCode() {
    const code = verificationCode.trim();
    if (!/^\\d{6}$/.test(code)) {
      Alert.alert("Enter your code", "Enter the 6-digit verification code sent to your Gmail inbox.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: code,
        type: "signup",
      });
      if (error) throw error;
      router.replace("/");
    } catch (error) {
      Alert.alert("Verification failed", error instanceof Error ? error.message : "Check the code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendSignupCode() {
    if (!normalizedEmail) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: normalizedEmail });
      if (error) throw error;
      Alert.alert("Code sent", "Check your Gmail inbox and Spam folder for your new FLUIXX verification code.");
    } catch (error) {
      Alert.alert("Couldn't resend code", error instanceof Error ? error.message : "Please wait a moment and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!/^\\S+@\\S+\\.\\S+$/.test(normalizedEmail)) {
      Alert.alert("Enter your email", "Type your account email above first.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (error) throw error;
      Alert.alert("Password reset requested", "If the address belongs to an account, Supabase will send password-reset instructions.");
    } catch (error) {
      Alert.alert("Unable to request reset", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.card}>
        <Text style={s.brand}>FLUIXX</Text>
        <Text style={s.tagline}>Connect. Create. Share. Experience.</Text>
        <Text style={s.title}>{verificationPending ? "Verify your email" : mode === "signup" ? "Create your account" : "Welcome back"}</Text>
        {verificationPending ? (
          <>
            <Text style={s.instruction}>We've sent a 6-digit verification code to {normalizedEmail}. Open your Gmail app and check your Inbox. If you can't find it, check Spam or Promotions.</Text>
            <TextInput
              value={verificationCode}
              onChangeText={(value) => setVerificationCode(value.replace(/\\D/g, "").slice(0, 6))}
              placeholder="Enter 6-digit code"
              placeholderTextColor="#778098"
              style={s.input}
              keyboardType="number-pad"
              maxLength={6}
              autoComplete="one-time-code"
            />
            <Pressable onPress={verifySignupCode} disabled={busy} style={[s.button, busy && s.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Verify email</Text>}
            </Pressable>
            <Pressable onPress={resendSignupCode} disabled={busy} style={s.switch}>
              <Text style={s.switchText}>Didn't receive a code? Resend code</Text>
            </Pressable>
            <Pressable onPress={() => { setVerificationPending(false); setMode("signup"); }} style={s.switch}>
              <Text style={s.switchText}>Back to sign up</Text>
            </Pressable>
          </>
        ) : (
          <>
            {mode === "signup" ? <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor="#778098" style={s.input} maxLength={40} /> : null}
            <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#778098" style={s.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" placeholderTextColor="#778098" style={s.input} secureTextEntry autoCapitalize="none" />
            <Pressable onPress={submit} disabled={busy} style={[s.button, busy && s.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{mode === "signup" ? "Create account" : "Sign in"}</Text>}
            </Pressable>
            {mode === "login" ? <Pressable onPress={resetPassword} disabled={busy} style={s.switch}><Text style={s.switchText}>Forgot password?</Text></Pressable> : null}
            <Pressable onPress={() => setMode(mode === "signup" ? "login" : "signup")} style={s.switch}>
              <Text style={s.switchText}>{mode === "signup" ? "Already have an account? Sign in" : "New to FLUIXX? Create an account"}</Text>
            </Pressable>
          </>
        )}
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
  instruction:{color:"#C5CEE0",fontSize:13,lineHeight:21,marginBottom:16},
  input:{backgroundColor:"#0B1020",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"#fff",padding:15,marginBottom:12,fontSize:14},
  button:{backgroundColor:"#6D4AFF",padding:16,borderRadius:13,alignItems:"center",marginTop:5},
  disabled:{opacity:.45},
  buttonText:{color:"#fff",fontWeight:"800",fontSize:14},
  switch:{alignItems:"center",padding:15},
  switchText:{color:"#C4B5FD",fontSize:12,fontWeight:"600"}
});
