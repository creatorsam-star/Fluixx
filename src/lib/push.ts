import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { supabase } from "./supabase";

export async function registerPushNotifications(): Promise<string> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in before enabling notifications.");

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    throw new Error("Push setup needs an Expo EAS project ID. The app must first be linked to a free Expo project and built as an Android development build.");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "FLUIXX notifications",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  const permission = existing.granted ? existing : await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error("Notification permission was not granted.");

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error } = await supabase.from("device_push_tokens").upsert({
    user_id: user.id,
    expo_push_token: token,
    platform: Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web",
    enabled: true,
    updated_at: new Date().toISOString(),
  }, { onConflict: "expo_push_token" });
  if (error) throw error;
  return token;
}

export async function disablePushNotifications() {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const { error } = await supabase.from("device_push_tokens").update({ enabled: false, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  if (error) throw error;
}
