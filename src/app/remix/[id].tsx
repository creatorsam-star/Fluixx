import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { useVideoPlayer, VideoView } from "expo-video";
import { useLocalSearchParams, router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import { MediaToolkit } from "react-native-media-toolkit";
import MediaEngine from "@projectyoked/expo-media-engine";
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
  const [sourceStart, setSourceStart] = useState("0");
  const [sourceEnd, setSourceEnd] = useState("5");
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
      let publishUri = result.uri;
      let publishName = isStitch ? "fluixx-stitch.mp4" : "fluixx-duet-response.mp4";
      if (isStitch) {
        if (!sourceUrl) throw new Error("The original video is not available.");
        if (!FileSystem.cacheDirectory) throw new Error("Local cache storage is unavailable.");
        const sourcePath = FileSystem.cacheDirectory + `fluixx-stitch-source-${Date.now()}.mp4`;
        const sourceDownload = await FileSystem.downloadAsync(sourceUrl, sourcePath);
        const [sourceMeta, responseMeta] = await Promise.all([
          MediaToolkit.getMediaMetadata(sourceDownload.uri),
          MediaToolkit.getMediaMetadata(result.uri),
        ]);
        if (!sourceMeta.duration || !responseMeta.duration) throw new Error("The original or response video has no readable duration.");
        const sourcePortrait = sourceMeta.height >= sourceMeta.width;
        const responsePortrait = responseMeta.height >= responseMeta.width;
        if (sourcePortrait !== responsePortrait) throw new Error("For this stitch export, the original and your recording must have the same orientation. Please choose a portrait original.");
        const startMs = Math.max(0, Number(sourceStart) * 1000);
        const endMs = Math.min(Number(sourceEnd) * 1000, sourceMeta.duration);
        if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) throw new Error("Choose a valid stitch segment with an end time after the start time.");
        if (endMs - startMs > 30000) throw new Error("The selected original segment can be up to 30 seconds.");
        const sourceSegment = await MediaToolkit.trimVideo(sourceDownload.uri, { startTime: startMs, endTime: endMs });
        const [sourceReady, responseReady] = await Promise.all([
          MediaToolkit.compressVideo(sourceSegment.uri, { quality: "medium", width: 720 }),
          MediaToolkit.compressVideo(result.uri, { quality: "medium", width: 720 }),
        ]);
        const outputPath = FileSystem.cacheDirectory.replace(/^file:\/\//, "") + `fluixx-stitch-final-${Date.now()}.mp4`;
        const localPath = (uri: string) => uri.replace(/^file:\/\//, "");
        await MediaToolkit.concatVideos([localPath(sourceReady.uri), localPath(responseReady.uri)], outputPath);
        publishUri = "file://" + outputPath;
        publishName = "fluixx-stitch.mp4";
      }
      if (!isStitch) {
        if (!sourceUrl) throw new Error("The original video is not available.");
        if (!FileSystem.cacheDirectory) throw new Error("Local cache storage is unavailable.");
        if (!MediaEngine.isAvailable()) throw new Error("The native video compositor is unavailable. Install a FLUIXX development build to render duets.");
        const sourcePath = FileSystem.cacheDirectory + `fluixx-duet-source-${Date.now()}.mp4`;
        const sourceDownload = await FileSystem.downloadAsync(sourceUrl, sourcePath);
        const [sourceMeta, responseMeta] = await Promise.all([
          MediaToolkit.getMediaMetadata(sourceDownload.uri),
          MediaToolkit.getMediaMetadata(result.uri),
        ]);
        const durationMs = Math.min(sourceMeta.duration, responseMeta.duration, 60000);
        if (!durationMs) throw new Error("The original or response video has no readable duration.");
        const paneCrop = (width:number,height:number) => {
          const targetAspect = 9 / 32;
          const aspect = width / height;
          if (aspect > targetAspect) {
            const cropWidth = targetAspect / aspect;
            return { cropX:(1-cropWidth)/2, cropY:0, cropWidth, cropHeight:1 };
          }
          const cropHeight = aspect / targetAspect;
          return { cropX:0, cropY:(1-cropHeight)/2, cropWidth:1, cropHeight };
        };
        const sourceCrop = paneCrop(sourceMeta.width, sourceMeta.height);
        const responseCrop = paneCrop(responseMeta.width, responseMeta.height);
        const [leftPane, rightPane] = await Promise.all([
          MediaToolkit.processVideo(sourceDownload.uri, { startTime:0, endTime:durationMs, ...sourceCrop }),
          MediaToolkit.processVideo(result.uri, { startTime:0, endTime:durationMs, ...responseCrop }),
        ]);
        const duetOutput = FileSystem.cacheDirectory + `fluixx-duet-final-${Date.now()}.mp4`;
        await MediaEngine.composeCompositeVideo({
          outputUri: duetOutput,
          width: 1080,
          height: 1920,
          frameRate: 30,
          quality: "medium",
          tracks: [
            { type:"video", clips:[{ uri:leftPane.uri, startTime:0, duration:durationMs/1000, x:0.25, y:0.5, scale:1, resizeMode:"cover", volume:0.5 }] },
            { type:"video", clips:[{ uri:rightPane.uri, startTime:0, duration:durationMs/1000, x:0.75, y:0.5, scale:1, resizeMode:"cover", volume:0.5 }] },
          ],
        });
        publishUri = duetOutput;
        publishName = "fluixx-duet.mp4";
      }
      // Measure the actual exported file, not the raw camera recording.
      const publishResponse = await fetch(publishUri);
      if (!publishResponse.ok) throw new Error("The exported video could not be read.");
      const publishBlob = await publishResponse.blob();
      if (publishBlob.size > 25 * 1024 * 1024) throw new Error("The exported video is larger than FLUIXX's 25 MB limit. Record a shorter response.");
      const uploaded = await uploadUserMedia({
        uri: publishUri,
        mimeType: "video/mp4",
        fileSizeBytes: publishBlob.size,
        mediaType: "video",
        caption: caption.trim(),
        fileName: publishName,
      });
      await publishPost(uploaded.storage_path, "video", caption.trim(), "public", id);
      Alert.alert(isStitch ? "Stitch published" : "Duet published", isStitch
        ? "Your post contains the selected segment of the original followed by your response, with original-creator attribution."
        : "Your response is published with a link back to the original creator.");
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
    return <View style={styles.center}><ActivityIndicator color="#A78BFA" /><Text style={styles.muted}>Loading original video…</Text></View>;
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>{isStitch ? "Stitch a response" : "Record your duet"}</Text>
      <Text style={styles.muted}>{isStitch ? "Choose the original segment, then your response is appended into one video." : "The original and your camera appear together while you record."}</Text>
      {isStitch && <View style={styles.segmentRow}>
        <View style={styles.segmentField}><Text style={styles.segmentLabel}>Start (seconds)</Text><TextInput value={sourceStart} onChangeText={setSourceStart} keyboardType="decimal-pad" style={styles.segmentInput}/></View>
        <View style={styles.segmentField}><Text style={styles.segmentLabel}>End (seconds)</Text><TextInput value={sourceEnd} onChangeText={setSourceEnd} keyboardType="decimal-pad" style={styles.segmentInput}/></View>
      </View>}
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
      <Text style={styles.note}>{isStitch ? "Stitch export: your selected original segment is followed by your response. Both clips are compressed to 720px and concatenated locally; source and response must have matching orientation." : "Duet export: your camera and the original are cropped into side-by-side vertical panes and rendered into one 1080×1920 video. Their audio tracks are mixed at 50% each."}</Text>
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
  segmentRow:{flexDirection:"row",gap:10},segmentField:{flex:1},segmentLabel:{color:"#9AA3B8",fontSize:10,fontWeight:"800",marginBottom:5},segmentInput:{color:"white",backgroundColor:"#151C2B",borderColor:"#303A50",borderWidth:1,borderRadius:10,padding:10},
});
