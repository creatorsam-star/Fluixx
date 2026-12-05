import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { useVideoPlayer, VideoView } from "expo-video";
import { Stack, useLocalSearchParams, router } from "expo-router";
import { createMyMediaUrl, uploadUserMedia } from "../../lib/media";
import { publishPost } from "../../lib/content";
import { supabase } from "../../lib/supabase";

function SourcePreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, instance => { instance.loop = false; });
  return <VideoView player={player} style={styles.sourceVideo} nativeControls contentFit="contain" />;
}

export default function RemixRecordingScreen() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: "duet" | "stitch" }>();
  const camera = useRef<CameraView | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceCaption, setSourceCaption] = useState("");
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [facing, setFacing] = useState<"front" | "back">("front");

  const isStitch = mode === "stitch";

  useEffect(() => {
    let active = true;
    async function loadSource() {
      try {
        if (!id) throw new Error("The original video is missing.");
        const { data, error } = await supabase.from("posts")
          .select("id,media_path,media_type,caption")
          .eq("id", id)
          .single();
        if (error) throw error;
        if (data.media_type !== "video") throw new Error("Duets and stitches are available for video posts only.");
        const url = await createMyMediaUrl(data.media_path);
        if (active) { setSourceUrl(url); setSourceCaption(data.caption ?? ""); }
      } catch (error) {
        Alert.alert("Original video unavailable", error instanceof Error ? error.message : "This video cannot be remixed.");
        if (active) router.back();
      } finally { if (active) setLoading(false); }
    }
    void loadSource();
    return () => { active = false; };
  }, [id]);

  async function ensurePermissions() {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) throw new Error("Camera permission is required to record your response.");
    }
    if (!microphonePermission?.granted) {
      const result = await requestMicrophonePermission();
      if (!result.granted) throw new Error("Microphone permission is required to record audio.");
    }
  }

  async function startRecording() {
    if (!camera.current || recording || saving) return;
    try {
      await ensurePermissions();
      setRecording(true);
      const result = await camera.current.recordAsync({ maxDuration: 60, maxFileSize: 25 * 1024 * 1024 });
      if (!result?.uri) return;
      setSaving(true);
      const response = await fetch(result.uri);
      if (!response.ok) throw new Error("The recorded clip could not be read.");
      const blob = await response.blob();
      if (blob.size > 25 * 1024 * 1024) throw new Error("Your recording is larger than FLUIXX's 25 MB limit. Record a shorter clip.");
      const uploaded = await uploadUserMedia({
        uri: result.uri,
        mimeType: blob.type?.startsWith("video/") ? blob.type : "video/mp4",
        fileSizeBytes: blob.size,
        mediaType: "video",
        caption: caption.trim(),
        fileName: isStitch ? "fluixx-stitch-response.mp4" : "fluixx-duet-response.mp4",
      });
      await publishPost(uploaded.storage_path, "video", caption.trim(), "public", id);
      Alert.alert(isStitch ? "Stitch published" : "Duet published", "Your response is published with a link back to the original creator.");
      router.back();
    } catch (error) {
      Alert.alert("Recording failed", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setRecording(false);
      setSaving(false);
    }
  }

  function stopRecording() {
    if (recording) camera.current?.stopRecording();
  }

  if (loading || !sourceUrl) {
    return <View style={styles.center}><Stack.Screen options={{ title: isStitch ? "Stitch" : "Duet" }} /><ActivityIndicator color="#A78BFA" /><Text style={styles.muted}>Loading original video…</Text></View>;
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: isStitch ? "Stitch recording" : "Duet recording", headerStyle: { backgroundColor: "#080B14" }, headerTintColor: "white" }} />
      <Text style={styles.heading}>{isStitch ? "Stitch a response" : "Record your duet"}</Text>
      <Text style={styles.muted}>{isStitch ? "Watch the original, then record your own continuation." : "The original and your camera appear together while you record."}</Text>
      <View style={styles.stage}>
        <View style={styles.sourcePane}>
          <SourcePreview uri={sourceUrl} />
          <Text style={styles.paneLabel}>ORIGINAL · {sourceCaption || "FLUIXX creator"}</Text>
        </View>
        <View style={styles.cameraPane}>
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mode="video" videoQuality="720p" />
          <Text style={styles.paneLabel}>YOUR CAMERA</Text>
        </View>
      </View>
      <View style={styles.controls}>
        <Pressable style={styles.secondary} disabled={recording || saving} onPress={() => setFacing(value => value === "front" ? "back" : "front")}>
          <Text style={styles.buttonText}>Flip camera</Text>
        </Pressable>
        <Pressable style={[styles.record, recording && styles.stop]} onPress={recording ? stopRecording : () => void startRecording()} disabled={saving}>
          <Text style={styles.buttonText}>{saving ? "Saving…" : recording ? "Stop recording" : "● Record response"}</Text>
        </Pressable>
      </View>
      <TextInput value={caption} onChangeText={setCaption} style={styles.input} placeholder="Add a caption" placeholderTextColor="#7C8499" maxLength={2200} />
      {saving && <View style={styles.saving}><ActivityIndicator color="#C4B5FD" /><Text style={styles.muted}>Uploading and publishing…</Text></View>}
      <Text style={styles.note}>Your response is uploaded as a separate video and credits the original post. The app does not yet merge both clips into one rendered split-screen file or mix the original soundtrack into your recording.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#080B14", padding: 16, gap: 10 },
  center: { flex: 1, backgroundColor: "#080B14", alignItems: "center", justifyContent: "center", gap: 12 },
  heading: { color: "white", fontSize: 22, fontWeight: "900" },
  muted: { color: "#9AA3B8", fontSize: 12, lineHeight: 18 },
  stage: { flex: 1, gap: 8, minHeight: 300 },
  sourcePane: { flex: 1, backgroundColor: "#17172A", borderRadius: 14, overflow: "hidden" },
  cameraPane: { flex: 1, backgroundColor: "#17172A", borderRadius: 14, overflow: "hidden" },
  sourceVideo: { flex: 1, backgroundColor: "black" },
  paneLabel: { position: "absolute", bottom: 8, left: 8, color: "white", backgroundColor: "#0009", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, fontSize: 10, fontWeight: "800" },
  controls: { flexDirection: "row", gap: 10 },
  secondary: { padding: 14, borderRadius: 12, backgroundColor: "#25213D", justifyContent: "center" },
  record: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: "#6D4AFF", alignItems: "center" },
  stop: { backgroundColor: "#B42335" },
  buttonText: { color: "white", fontWeight: "800", fontSize: 12 },
  input: { color: "white", backgroundColor: "#151C2B", borderColor: "#303A50", borderWidth: 1, borderRadius: 12, padding: 13 },
  saving: { flexDirection: "row", gap: 8, alignItems: "center" },
  note: { color: "#75809A", fontSize: 10, lineHeight: 15, paddingBottom: 10 },
});
