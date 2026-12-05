import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { createMyMediaUrl, deleteMyMedia, listMyMedia, uploadUserMedia, type UserMedia } from "../lib/media";
import { supabase } from "../lib/supabase";
import { publishPost, publishStory } from "../lib/content";

type MediaRow = UserMedia & { signedUrl?: string };

export default function CreateScreen() {
  const { remixOf } = useLocalSearchParams<{ remixOf?: string }>();
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MediaRow[]>([]);
  const [signedIn, setSignedIn] = useState(false);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setSignedIn(Boolean(user));
      if (!user) { setItems([]); return; }
      const rows = await listMyMedia(30);
      const withUrls = await Promise.all(rows.map(async (item) => {
        try { return { ...item, signedUrl: await createMyMediaUrl(item.storage_path) }; }
        catch { return item; }
      }));
      setItems(withUrls);
    } catch (error) {
      Alert.alert("Media unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void loadMedia(); }, [loadMedia]));

  async function chooseMedia(source: "library" | "camera") {
    if (!signedIn) {
      Alert.alert("Sign in required", "Sign in to upload media to your private FLUIXX library.");
      return;
    }
    try {
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert("Camera permission", "Allow camera access in your device settings to take a photo.");
          return;
        }
      }
      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], allowsEditing: true, aspect: [9, 16], quality: 0.85, videoMaxDuration: 60 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.85, videoMaxDuration: 60 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const mimeType = asset.mimeType ?? (asset.type === "video" ? "video/mp4" : "image/jpeg");
      const fileSizeBytes = asset.fileSize ?? (await (await fetch(asset.uri)).blob()).size;
      setBusy(true);
      await uploadUserMedia({
        uri: asset.uri,
        mimeType,
        fileSizeBytes,
        mediaType: asset.type === "video" ? "video" : "image",
        caption,
        fileName: asset.fileName ?? undefined,
      });
      setCaption("");
      Alert.alert("Upload complete", "Your media is saved privately in your FLUIXX account.");
      await loadMedia();
    } catch (error) {
      Alert.alert("Upload failed", error instanceof Error ? error.message : "Please try another file.");
    } finally { setBusy(false); }
  }

  function confirmDelete(item: UserMedia) {
    Alert.alert("Delete media?", "This permanently deletes this file from your FLUIXX storage.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await deleteMyMedia(item); await loadMedia(); }
        catch (error) { Alert.alert("Delete failed", error instanceof Error ? error.message : "Please try again."); }
      }},
    ]);
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.title}>Create</Text>
      <Text style={s.copy}>{remixOf ? "Create a response using your own media. The original creator will be credited." : "Choose a photo or video to save in your private FLUIXX media library."}</Text>
      <TextInput value={caption} onChangeText={setCaption} placeholder="Write a caption (optional)" placeholderTextColor="#778098" style={s.input} maxLength={500} multiline />
      <View style={s.row}>
        <Pressable style={[s.button, busy && s.disabled]} disabled={busy} onPress={() => void chooseMedia("library")}>
          <Text style={s.buttonText}>Choose photo / video</Text>
        </Pressable>
        <Pressable style={[s.secondary, busy && s.disabled]} disabled={busy} onPress={() => void chooseMedia("camera")}>
          <Text style={s.buttonText}>Open camera</Text>
        </Pressable>
      </View>
      {busy && <View style={s.status}><ActivityIndicator color="#C4B5FD" /><Text style={s.copy}>Uploading securely…</Text></View>}
      <View style={s.section}>
        <Text style={s.heading}>My private media</Text>
        <Text style={s.hint}>Only you can access these uploads. Maximum file size: 25 MB.</Text>
      </View>
      {!signedIn && <Text style={s.hint}>Sign in from the Profile tab to upload and view your private media.</Text>}
      {loading ? <ActivityIndicator color="#A78BFA" style={{ marginTop: 25 }} /> :
        items.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>Your library is empty</Text><Text style={s.hint}>Your uploaded photos and videos will appear here. Photos can be cropped before upload; video trimming and multi-clip editing are not available yet.</Text></View> :
        items.map(item => (
          <View key={item.id} style={s.mediaCard}>
            {item.media_type === "image" && item.signedUrl
              ? <Image source={{ uri: item.signedUrl }} style={s.preview} />
              : <View style={s.videoPreview}><Text style={s.videoMark}>▶</Text><Text style={s.videoLabel}>VIDEO</Text></View>}
            <View style={s.mediaInfo}>
              <Text style={s.mediaCaption}>{item.caption || (item.media_type === "video" ? "Video upload" : "Photo upload")}</Text>
              <Text style={s.hint}>{new Date(item.created_at).toLocaleDateString()} · {(item.file_size_bytes / (1024 * 1024)).toFixed(1)} MB</Text>
              <View style={s.publishRow}>
                <Pressable onPress={() => Alert.alert("Publish post", "Who should see this post?", [
                  { text: "Public", onPress: async () => { try { await publishPost(item.storage_path, item.media_type, item.caption, "public", remixOf ?? null); Alert.alert("Published", "Your post is now on the feed."); } catch (error) { Alert.alert("Publish failed", error instanceof Error ? error.message : "Try again."); } } },
                  { text: "Followers", onPress: async () => { try { await publishPost(item.storage_path, item.media_type, item.caption, "followers", remixOf ?? null); Alert.alert("Published", "Your followers can see this post."); } catch (error) { Alert.alert("Publish failed", error instanceof Error ? error.message : "Try again."); } } },
                  { text: "Cancel", style: "cancel" }
                ])}><Text style={s.publish}>Post</Text></Pressable>
                <Pressable onPress={() => Alert.alert("Share Story", "Choose who can view this 24-hour Story.", [
                  { text: "Followers", onPress: async () => { try { await publishStory(item.storage_path, item.media_type, item.caption, "followers"); Alert.alert("Story shared", "Your Story expires after 24 hours."); } catch (error) { Alert.alert("Story failed", error instanceof Error ? error.message : "Try again."); } } },
                  { text: "Close Friends", onPress: async () => { try { await publishStory(item.storage_path, item.media_type, item.caption, "close_friends"); Alert.alert("Close Friends Story shared", "Only people on your Close Friends list can view it."); } catch (error) { Alert.alert("Story failed", error instanceof Error ? error.message : "Add people to your Close Friends list first."); } } },
                  { text: "Cancel", style: "cancel" }
                ])}><Text style={s.publish}>Story</Text></Pressable>
                <Pressable onPress={() => confirmDelete(item)}><Text style={s.delete}>Delete</Text></Pressable>
              </View>
            </View>
          </View>
        ))
      }
      <Text style={s.footer}>This is private storage, not yet a public post or Story. Public sharing will be added after feed visibility and moderation controls are ready.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#080B14" },
  content: { padding: 22, paddingTop: 34, paddingBottom: 40 },
  title: { color: "white", fontSize: 28, fontWeight: "900" },
  copy: { color: "#9099B0", fontSize: 13, marginTop: 8, lineHeight: 19 },
  input: { marginTop: 22, backgroundColor: "#111827", borderColor: "#303A50", borderWidth: 1, borderRadius: 13, color: "white", padding: 14, minHeight: 54, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  button: { flex: 1, backgroundColor: "#6D4AFF", padding: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  secondary: { backgroundColor: "#27213F", padding: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  buttonText: { color: "white", fontWeight: "800", fontSize: 12 },
  disabled: { opacity: 0.5 },
  status: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 15 },
  section: { marginTop: 32, marginBottom: 13 },
  heading: { color: "white", fontSize: 19, fontWeight: "800" },
  hint: { color: "#828CA4", fontSize: 11, marginTop: 6, lineHeight: 17 },
  empty: { backgroundColor: "#111827", borderRadius: 16, padding: 22, marginTop: 12, alignItems: "center" },
  emptyTitle: { color: "#E9E6FF", fontWeight: "800", fontSize: 15 },
  mediaCard: { flexDirection: "row", gap: 13, backgroundColor: "#111827", borderColor: "#202A3D", borderWidth: 1, padding: 10, borderRadius: 15, marginTop: 12 },
  preview: { width: 92, height: 92, borderRadius: 10, backgroundColor: "#202940" },
  videoPreview: { width: 92, height: 92, borderRadius: 10, backgroundColor: "#211A42", alignItems: "center", justifyContent: "center" },
  videoMark: { color: "#C4B5FD", fontSize: 28 },
  videoLabel: { color: "#D4CCF7", fontSize: 9, fontWeight: "900", marginTop: 4 },
  mediaInfo: { flex: 1, justifyContent: "center" },
  mediaCaption: { color: "white", fontSize: 13, fontWeight: "700" },
  delete: { color: "#FCA5A5", fontSize: 11, fontWeight: "700" },
  publishRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10 },
  publish: { color: "#B9A8FF", fontSize: 11, fontWeight: "800" },
  footer: { color: "#69748D", fontSize: 10, lineHeight: 16, marginTop: 24, textAlign: "center" },
});
