import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Tabs, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { supabase } from "../lib/supabase";

const icons: Record<string, string> = {
  index: "⌂",
  discover: "⌕",
  create: "＋",
  inbox: "▤",
  profile: "◉",
};

type AuthStatus = "checking" | "signed-in" | "signed-out";

/**
 * Browser-specific root layout.
 * Native-only notification, background-task, LiveKit and SQLCipher startup
 * must not execute in Safari/Chrome. Native builds continue using _layout.tsx.
 */
export default function WebRootLayout() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const segments = useSegments();

  useEffect(() => {
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setAuthStatus(session ? "signed-in" : "signed-out");
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (mounted) setAuthStatus(!error && data.session ? "signed-in" : "signed-out");
    }).catch(() => {
      if (mounted) setAuthStatus("signed-out");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authStatus === "checking") return;
    const isAuthRoute = segments[0] === "auth";
    if (authStatus === "signed-out" && !isAuthRoute) router.replace("/auth");
    else if (authStatus === "signed-in" && isAuthRoute) router.replace("/");
  }, [authStatus, segments]);

  return (
    <View style={{ flex: 1, backgroundColor: "#080B14" }}>
      <StatusBar style="light" />
      <Tabs screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#A78BFA",
        tabBarInactiveTintColor: "#778098",
        tabBarStyle: {
          backgroundColor: "#0D1220",
          borderTopColor: "#20283A",
          height: 68,
          paddingTop: 8,
          paddingBottom: 9,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarIcon: ({ color }) => (
          <Text style={{ color, fontSize: 22 }}>{icons[route.name] ?? "•"}</Text>
        ),
      })}>
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="discover" options={{ title: "Discover" }} />
        <Tabs.Screen name="create" options={{ title: "Create" }} />
        <Tabs.Screen name="inbox" options={{ title: "Inbox" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
        <Tabs.Screen name="saved" options={{ href: null }} />
        <Tabs.Screen name="close-friends" options={{ href: null }} />
        <Tabs.Screen name="e2ee-devices" options={{ href: null }} />
        <Tabs.Screen name="settings-privacy" options={{ href: null }} />
        <Tabs.Screen name="edit-profile" options={{ href: null }} />
        <Tabs.Screen name="activity-centre" options={{ href: null }} />
        <Tabs.Screen name="chat" options={{ href: null }} />
        <Tabs.Screen name="auth" options={{ href: null }} />
        <Tabs.Screen name="auth-callback" options={{ href: null }} />
        <Tabs.Screen name="connections" options={{ href: null }} />
        <Tabs.Screen name="creator" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="moderation" options={{ href: null }} />
        <Tabs.Screen name="account-privacy" options={{ href: null }} />
        <Tabs.Screen name="premium" options={{ href: null }} />
        <Tabs.Screen name="remix/[id]" options={{ href: null }} />
        <Tabs.Screen name="go-live" options={{ href: null }} />
        <Tabs.Screen name="live" options={{ href: null }} />
        <Tabs.Screen name="lenses" options={{ href: null }} />
        <Tabs.Screen name="ai-studio" options={{ href: null }} />
        <Tabs.Screen name="livekit/[type]/[id]" options={{ href: null }} />
      </Tabs>
      {authStatus === "checking" && (
        <View style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "#080B14",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <ActivityIndicator color="#A78BFA" size="large" />
          <Text style={{ color: "#929CB2", marginTop: 12, fontSize: 12 }}>
            Restoring your secure session…
          </Text>
        </View>
      )}
    </View>
  );
}
