import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import "react-native-url-polyfill/auto";

// Public client configuration only. Never place a service-role key in the app.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://vgvgszpcptmfziwnmlye.supabase.co";
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_Tx2qn2kJmBYS3aGJ8K_q7w_g7Z1ZQ9f";
export const isSupabaseConfigured = Boolean(url && publishableKey);

// Resolve browser storage lazily: Expo's web build may evaluate this module
// during server-side rendering, when window/localStorage does not exist.
const browserStorage = {
  getItem: async (key: string) => {
    try { return typeof window !== "undefined" ? window.localStorage.getItem(key) : null; }
    catch { return null; }
  },
  setItem: async (key: string, value: string) => {
    try {
      if (typeof window !== "undefined") { window.localStorage.setItem(key, value); return; }
    } catch { /* use the fallback storage */ }
    await AsyncStorage.setItem(key, value);
  },
  removeItem: async (key: string) => {
    try {
      if (typeof window !== "undefined") { window.localStorage.removeItem(key); return; }
    } catch { /* use the fallback storage */ }
    await AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: Platform.OS === "web" ? browserStorage : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
