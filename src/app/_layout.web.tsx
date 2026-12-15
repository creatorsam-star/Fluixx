import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Slot, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { supabase } from "../lib/supabase";

type AuthStatus = "checking" | "signed-in" | "signed-out";

export default function WebRootLayout() {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const segments = useSegments();
  const authEventVersion = useRef(0);

  useEffect(() => {
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      authEventVersion.current += 1;
      setStatus(session ? "signed-in" : "signed-out");
    });
    const versionAtReadStart = authEventVersion.current;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (mounted && authEventVersion.current === versionAtReadStart) {
        setStatus(!error && data.session ? "signed-in" : "signed-out");
      }
    }).catch(() => {
      if (mounted && authEventVersion.current === versionAtReadStart) setStatus("signed-out");
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (status === "checking") return;
    const isAuthRoute = segments[0] === "auth" || segments[0] === "auth-callback";
    if (status === "signed-out" && !isAuthRoute) router.replace("/auth");
    else if (status === "signed-in" && isAuthRoute) router.replace("/");
  }, [status, segments]);

  return (
    <View style={{ flex: 1, backgroundColor: "#080B14" }}>
      <StatusBar style="light" />
      <Slot />
      {status === "checking" && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#080B14", alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#A78BFA" size="large" />
          <Text style={{ color: "#929CB2", marginTop: 12, fontSize: 12 }}>Restoring your secure session…</Text>
        </View>
      )}
    </View>
  );
}
