import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";

/**
 * Browser-safe placeholder for the native LiveKit media room.
 * The native route imports react-native-webrtc and native view managers,
 * which cannot run in a browser bundle. Keep those modules out of web startup.
 */
export default function WebLiveRoomScreen() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  const label = type === "call" ? "Audio and video calls" : "Live broadcasts";

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: label, headerShown: false }} />
      <Text style={styles.brand}>FLUIXX</Text>
      <Text style={styles.title}>{label}</Text>
      <Text style={styles.copy}>
        This media feature uses native camera and calling components that are
        not available in the browser version yet. You can continue using the
        rest of FLUIXX on the web.
      </Text>
      <Pressable style={styles.button} onPress={() => router.back()}>
        <Text style={styles.buttonText}>Go back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: "100%",
    backgroundColor: "#080B14",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  brand: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", letterSpacing: 5 },
  title: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", marginTop: 28, textAlign: "center" },
  copy: { color: "#9AA5BA", fontSize: 14, lineHeight: 22, marginTop: 12, maxWidth: 420, textAlign: "center" },
  button: { backgroundColor: "#704EFF", borderRadius: 12, paddingVertical: 13, paddingHorizontal: 24, marginTop: 24 },
  buttonText: { color: "#FFFFFF", fontWeight: "900" },
});
