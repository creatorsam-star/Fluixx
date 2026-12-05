import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";

// This is the FLUIXX project's public API configuration.
// Publishable keys are designed for client apps; never put a service-role/secret key here.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://vgvgszpcptmfziwnmlye.supabase.co";
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_Tx2qn2kJmBYS3aGJ8K_q7w_g7Z1ZQ9f";

export const isSupabaseConfigured = Boolean(url && publishableKey);

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
