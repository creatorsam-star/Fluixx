import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Text } from "react-native";

const icons: Record<string, string> = {
  index: "⌂",
  discover: "⌕",
  create: "＋",
  inbox: "▤",
  profile: "◉",
};

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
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
      <Tabs.Screen name="auth" options={{ href: null }} />
      <Tabs.Screen name="auth-callback" options={{ href: null }} />
      <Tabs.Screen name="connections" options={{ href: null }} />
      <Tabs.Screen name="creator" options={{ href: null }} />
      </Tabs>
    </>
  );
}
