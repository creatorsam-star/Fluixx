import { supabase } from "./supabase";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

export async function exportMyAccountData(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("account-data", { body: { action: "export" } });
  if (error) throw error;
  if (!data || typeof data !== "object") throw new Error("The export response was empty.");
  const json = JSON.stringify(data, null, 2);
  if (!FileSystem.documentDirectory) throw new Error("Local file storage is unavailable on this device.");
  const uri = FileSystem.documentDirectory + "fluixx-account-export-" + new Date().toISOString().slice(0,10) + ".json";
  await FileSystem.writeAsStringAsync(uri, json, { encoding: FileSystem.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) throw new Error("The export was saved in app storage, but this device cannot open the share sheet.");
  await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: "Save or share your FLUIXX data export" });
}

export async function deleteMyAccountPermanently(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("account-data", {
    body: { action: "delete", confirm: "DELETE_MY_FLUIXX_ACCOUNT" },
  });
  if (error) throw error;
  if (!data?.deleted) throw new Error(data?.error ?? "Account deletion was not confirmed.");
  await supabase.auth.signOut().catch(() => undefined);
}
