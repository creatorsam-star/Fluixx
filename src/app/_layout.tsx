import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Tabs, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { registerGlobals } from "@livekit/react-native";
import { supabase } from "../lib/supabase";
import { pullE2EEAfterWake, stopE2EE } from "../lib/e2ee";

const E2EE_RELAY_WAKE_TASK = "FLUIXX_E2EE_RELAY_WAKE";

TaskManager.defineTask(E2EE_RELAY_WAKE_TASK, async ({ error }) => {
  if (error) return;
  try { await pullE2EEAfterWake(); } catch { /* retry on the next wake or foreground pull */ }
});
void Notifications.registerTaskAsync(E2EE_RELAY_WAKE_TASK).catch(() => undefined);

registerGlobals();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true,
  }),
});

const icons: Record<string, string> = { index: "⌂", discover: "⌕", create: "＋", inbox: "▤", profile: "◉" };

type AuthStatus = "checking" | "signed-in" | "signed-out";

function useAuthLifecycle() {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const segments = useSegments();

  useEffect(() => {
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setStatus(session ? "signed-in" : "signed-out");
      if (event === "SIGNED_OUT") void stopE2EE();
    });

    // Register the listener before reading storage so sign-in/sign-out events
    // cannot be missed while the persisted session is being restored.
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      setStatus(!error && data.session ? "signed-in" : "signed-out");
    }).catch(() => {
      if (mounted) setStatus("signed-out");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (status === "checking") return;
    const firstSegment = segments[0];
    const isAuthRoute = firstSegment === "auth";
    if (status === "signed-out" && !isAuthRoute) {
      router.replace("/auth");
    } else if (status === "signed-in" && isAuthRoute) {
      router.replace("/");
    }
  }, [status, segments]);

  return status;
}

function useNotificationRouting() {
  useEffect(() => {
    const openChat = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as { conversation_id?: string; call_id?: string };
      if (typeof data?.call_id === "string") router.push("/inbox");
      else if (typeof data?.conversation_id === "string") router.push(`/chat/${data.conversation_id}`);
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(openChat);
    void Notifications.getLastNotificationResponseAsync().then(response => { if (response) openChat(response); });
    return () => subscription.remove();
  }, []);
}

export default function RootLayout() {
  const authStatus = useAuthLifecycle();
  useNotificationRouting();

  return (
    <View style={{ flex: 1, backgroundColor: "#080B14" }}>
      <StatusBar style="light" />
      <Tabs screenOptions={({ route }) => ({
        headerShown: false, tabBarActiveTintColor: "#A78BFA", tabBarInactiveTintColor: "#778098",
        tabBarStyle: { backgroundColor: "#0D1220", borderTopColor: "#20283A", height: 68, paddingTop: 8, paddingBottom: 9 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 22 }}>{icons[route.name] ?? "•"}</Text>,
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
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#080B14", alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#A78BFA" size="large" />
          <Text style={{ color: "#929CB2", marginTop: 12, fontSize: 12 }}>Restoring your secure session…</Text>
        </View>
      )}
    </View>
  );
}
