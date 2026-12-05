import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { VideoEditor } from "@dahab-tech/react-native-media-editor/videoEditor";
import { trimVideo } from "@dahab-tech/react-native-media-editor";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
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
  const [editingVideo, setEditingVideo] = useState<{ uri: string; caption: string; fileName?: string } | null>(null);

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
      if (asset.type === "video") {
        setEditingVideo({ uri: asset.uri, caption, fileName: asset.fileName ?? undefined });
        return;
      }
      const mimeType = asset.mimeType ?? "image/jpeg";
      const fileSizeBytes = asset.fileSize ?? (await (await fetch(asset.uri)).blob()).size;
      setBusy(true);
      await uploadUserMedia({ uri: asset.uri, mimeType, fileSizeBytes, mediaType: "image", caption, fileName: asset.fileName ?? undefined });
      setCaption("");
      Alert.alert("Upload complete", "Your photo is saved privately in your FLUIXX account.");
      await loadMedia();
    } catch (error) {
      Alert.alert("Upload failed", error instanceof Error ? error.message : "Please try another file.");
    } finally { setBusy(false); }
  }

  function openVideoEditor(item: MediaRow) {
    if (!item.signedUrl) {
      Alert.alert("Video unavailable", "This video could not be opened. Refresh your library and try again.");
      return;
    }
    setEditingVideo({ uri: item.signedUrl, caption: item.caption ?? "", fileName: item.storage_path.split("/").pop() });
  }

  async function exportEditedVideo(result: { uri: string; durationMs: number }) {
    if (!editingVideo) return;
    setBusy(true);
    try {
      const compressed = await trimVideo(result.uri, { startMs: 0, endMs: result.durationMs, compression: { preset: "medium", maxDimension: 1080 } });
      const finalUri = compressed.uri;
      const response = await fetch(finalUri);
      if (!response.ok) throw new Error("The edited video could not be read.");
      const blob = await response.blob();
      const mimeType = blob.type?.startsWith("video/") ? blob.type : "video/mp4";
      if (blob.size > 25 * 1024 * 1024) throw new Error("The edited video is larger than FLUIXX’s 25 MB upload limit. Trim it shorter or lower its resolution and export again.");
      await uploadUserMedia({
        uri: finalUri,
        mimeType,
        fileSizeBytes: blob.size,
        mediaType: "video",
        caption: editingVideo.caption,
        fileName: editingVideo.fileName?.replace(/\\.[^.]+$/, "-edited.mp4") ?? "fluixx-edited.mp4",
      });
      setEditingVideo(null);
      setCaption("");
      Alert.alert("Video saved", "Your edited video has been added to your private FLUIXX media library. You can now publish it.");
      await loadMedia();
    } catch (error) {
      Alert.alert("Export failed", error instanceof Error ? error.message : "Please try exporting again.");
    } finally {
      setBusy(false);
    }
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
    <>
      <Modal visible={Boolean(editingVideo)} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setEditingVideo(null)}>
        <View style={s.editorScreen}>
          {editingVideo && <VideoEditor
            source={editingVideo.uri}
            locale="en"
            theme={{ colors: { accent: "#8B5CF6", background: "#080B14" } }}
            onCancel={() => setEditingVideo(null)}
            onExport={(result) => void exportEditedVideo(result)}
            onError={(error) => Alert.alert("Editor error", error.message || "The video could not be edited.")}
          />}
          {busy && <View style={s.editorBusy}><ActivityIndicator color="#C4B5FD" /><Text style={s.copy}>Saving edited video…</Text></View>}
        </View>
      </Modal>
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Text style={s.title}>Create</Text>
      <Pressable style={s.lensButton} onPress={() => router.push("/lenses")}><Text style={s.buttonText}>✨ Open face-tracking camera effects</Text></Pressable>
      <Pressable style={s.aiButton} onPress={() => router.push("/ai-studio")}><Text style={s.buttonText}>✦ Open private AI Creator Studio</Text></Pressable>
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
        items.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>Your library is empty</Text><Text style={s.hint}>Your uploaded photos and videos will appear here. Select a video to trim, crop, add filters, text, stickers, adjust speed and choose a cover before saving.</Text></View> :
        items.map(item => (
          <View key={item.id} style={s.mediaCard}>
            {item.media_type === "image" && item.signedUrl
              ? <Image source={{ uri: item.signedUrl }} style={s.preview} />
              : <View style={s.videoPreview}><Text style={s.videoMark}>▶</Text><Text style={s.videoLabel}>VIDEO</Text></View>}
            <View style={s.mediaInfo}>
              <Text style={s.mediaCaption}>{item.caption || (item.media_type === "video" ? "Video upload" : "Photo upload")}</Text>
              <Text style={s.hint}>{new Date(item.created_at).toLocaleDateString()} · {(item.file_size_bytes / (1024 * 1024)).toFixed(1)} MB</Text>
              <View style={s.publishRow}>
                {item.media_type === "video" && <Pressable onPress={() => openVideoEditor(item)}><Text style={s.publish}>Edit video</Text></Pressable>}
                <Pressable onPress={() => Alert.alert("Publish post", "Who should see this post?", [
                  { text: "Public", onPress: async () => { try { await publishPost(item.storage_path, item.media_type, item.caption, "public", remixOf ?? null); Alert.alert("Published", "Your post is now on the feed."); } catch (error) { Alert.alert("Publish failed", error instanceof Error ? error.message : "Try again."); } } },
                  { text: "Followers", onPress: async () => { try { await publishPost(item.storage_path, item.media_type, item.caption, "followers", remixOf ?? null); Alert.alert("Published", "Your followers can see this post."); } catch (error) { Alert.alert("Publish failed", error instanceof Error ? error.message : "Try again."); } } },
                  { text: "Cancel", style: "cancel" }
                ])}><Text style={s.publish}>Post</Text></Pressable>
                <Pressable onPress={() => Alert.alert("Share Story", "Choose who can view this 24-hour Story.", [
                  { text: "Public", onPress: async () => { try { await publishStory(item.storage_path, item.media_type, item.caption, "public"); Alert.alert("Public Story shared", "Your active Story is available to everyone signed in, subject to your profile and block settings."); } catch (error) { Alert.alert("Story failed", error instanceof Error ? error.message : "Try again."); } } },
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
      <Text style={s.footer}>Your uploads stay private until you publish them as a post or share them as a Story. Published content follows your audience, profile privacy and block settings.</Text>
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  lensButton:{backgroundColor:"#27213F",borderColor:"#7657D8",borderWidth:1,padding:14,borderRadius:12,alignItems:"center",marginTop:14,marginBottom:8},
  aiButton:{backgroundColor:"#182C34",borderColor:"#3F8F82",borderWidth:1,padding:14,borderRadius:12,alignItems:"center",marginBottom:8},
  editorScreen:{flex:1,backgroundColor:"#080B14"},editorBusy:{position:"absolute",left:0,right:0,bottom:30,alignItems:"center",gap:8,backgroundColor:"#111827",padding:14},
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
