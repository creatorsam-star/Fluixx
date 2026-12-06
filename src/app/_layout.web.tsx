import { Text } from "react-native";
import { Tabs } from "expo-router";

/**
 * Minimal browser layout: avoid native startup code and asynchronous auth
 * redirects until the web navigation tree has mounted successfully.
 */
const icons: Record<string, string> = {
  index: "⌂",
  discover: "⌕",
  create: "＋",
  inbox: "▤",
  profile: "◉",
};

export default function WebRootLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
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
      })}
    >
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
  );
}
