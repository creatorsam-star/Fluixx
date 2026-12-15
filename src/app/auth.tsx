import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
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
  const [message, setMessage] = useState("");

  const normalizedEmail = email.trim().toLowerCase();
  const emailIsValid = /^\S+@\S+\.\S+$/.test(normalizedEmail);

  async function submit() {
    setMessage("");
    if (!emailIsValid || password.length < 8) {
      setMessage("Enter a valid email address and a password with at least 8 characters.");
      return;
    }
    if (mode === "signup" && !displayName.trim()) {
      setMessage("Enter the name you want people to see on FLUIXX.");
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
          setMessage("Your account request was received. Check your email for the 8-digit code.");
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
      setMessage(error instanceof Error ? error.message : "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifySignupCode() {
    setMessage("");
    const code = verificationCode.trim();
    if (!/^\d{8}$/.test(code)) {
      setMessage("Enter the 8-digit verification code sent to your email.");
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
      setMessage(error instanceof Error ? error.message : "Verification failed. Check the code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendSignupCode() {
    setMessage("");
    if (!emailIsValid) {
      setMessage("Enter a valid email address first.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: normalizedEmail });
      if (error) throw error;
      setMessage("A new code was requested. Check your inbox and Spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't resend the code. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    setMessage("");
    if (!emailIsValid) {
      setMessage("Enter your account email address above first.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (error) throw error;
      setMessage("If this email belongs to an account, password-reset instructions will be sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to request a password reset.");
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
            <Text style={s.instruction}>We've requested a 8-digit verification code for {normalizedEmail}. Check your Inbox, Spam or Promotions folder.</Text>
            <TextInput
              value={verificationCode}
              onChangeText={(value) => { setVerificationCode(value.replace(/\D/g, "").slice(0, 8)); setMessage(""); }}
              placeholder="Enter 8-digit code"
              placeholderTextColor="#778098"
              style={s.input}
              keyboardType="number-pad"
              maxLength={8}
              autoComplete="one-time-code"
            />
            <Pressable onPress={() => void verifySignupCode()} disabled={busy} style={({ pressed }) => [s.button, busy && s.disabled, pressed && !busy && s.pressed]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Verify email</Text>}
            </Pressable>
            <Pressable onPress={() => void resendSignupCode()} disabled={busy} style={s.switch}>
              <Text style={s.switchText}>Didn't receive a code? Resend code</Text>
            </Pressable>
            <Pressable onPress={() => { setVerificationPending(false); setMode("signup"); setMessage(""); }} style={s.switch}>
              <Text style={s.switchText}>Back to sign up</Text>
            </Pressable>
          </>
        ) : (
          <>
            {mode === "signup" ? <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor="#778098" style={s.input} maxLength={40} autoCapitalize="words" /> : null}
            <TextInput value={email} onChangeText={(value) => { setEmail(value); setMessage(""); }} placeholder="Email address" placeholderTextColor="#778098" style={s.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <TextInput value={password} onChangeText={(value) => { setPassword(value); setMessage(""); }} placeholder="Password (8+ characters)" placeholderTextColor="#778098" style={s.input} secureTextEntry autoCapitalize="none" />
            <Pressable onPress={() => void submit()} disabled={busy} style={({ pressed }) => [s.button, busy && s.disabled, pressed && !busy && s.pressed]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>{mode === "signup" ? "Create account" : "Sign in"}</Text>}
            </Pressable>
            {mode === "login" ? <Pressable onPress={() => void resetPassword()} disabled={busy} style={s.switch}><Text style={s.switchText}>Forgot password?</Text></Pressable> : null}
            <Pressable onPress={() => { setMode(mode === "signup" ? "login" : "signup"); setMessage(""); }} style={s.switch}>
              <Text style={s.switchText}>{mode === "signup" ? "Already have an account? Sign in" : "New to FLUIXX? Create an account"}</Text>
            </Pressable>
          </>
        )}
        {!!message && <Text accessibilityRole="alert" style={s.message}>{message}</Text>}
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
  button:{backgroundColor:"#6D4AFF",padding:16,borderRadius:13,alignItems:"center",marginTop:5,minHeight:52,justifyContent:"center"},
  disabled:{opacity:.45},
  pressed:{opacity:.8},
  buttonText:{color:"#fff",fontWeight:"800",fontSize:14},
  switch:{alignItems:"center",padding:15},
  switchText:{color:"#C4B5FD",fontSize:12,fontWeight:"600"},
  message:{color:"#FCA5A5",fontSize:12,lineHeight:18,marginTop:12,textAlign:"center"}
});
