import { Stack } from "expo-router";

/**
 * Keep the browser navigation tree deliberately small and predictable.
 * Native tab navigation and native startup providers are not required for
 * the first web screen; individual routes can be added as users navigate.
 */
export default function WebRootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
