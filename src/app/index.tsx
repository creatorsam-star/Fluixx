import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../lib/supabase";
import { addPostComment, listPostComments, loadFeed, loadStories, recordStoryView, recordFeedEvent, togglePostLike, toggleSavedPost, listSavedPostIds, type FeedPost, type StoryItem } from "../lib/content";

function VideoClip({ url, style, postId }: { url: string; style: any; postId?: string }) {
  if (Platform.OS === "web") {
    return (
      <View style={[style, { backgroundColor: "#111827", alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ color: "#AAB2C5", fontSize: 12 }}>Video playback is available in the FLUIXX mobile app.</Text>
      </View>
    );
  }
  return <NativeVideoClip url={url} style={style} postId={postId} />;
}

function NativeVideoClip({ url, style, postId }: { url: string; style: any; postId?: string }) {
  const { useVideoPlayer, VideoView } = require("expo-video");
  const player = useVideoPlayer(url, (instance: any) => { instance.loop = false; });
  const watchedMs = useRef(0);
  const lastTime = useRef<number | null>(null);
  const lastSent = useRef(0);
  const completed = useRef(false);

  useEffect(() => {
    player.timeUpdateEventInterval = 1;
    const timeSub = player.addListener("timeUpdate", (event: any) => {
      const current = event.currentTime;
      if (player.playing && lastTime.current !== null) {
        watchedMs.current += Math.max(0, Math.min(2, current - lastTime.current)) * 1000;
      }
      lastTime.current = current;
      if (postId && watchedMs.current - lastSent.current >= 5000) {
        const batch = Math.floor(watchedMs.current - lastSent.current);
        lastSent.current = watchedMs.current;
        void recordFeedEvent(postId, "watch", batch).catch(() => undefined);
      }
    });
    const endSub = player.addListener("playToEnd", () => {
      if (completed.current) return;
      completed.current = true;
      if (postId) void recordFeedEvent(postId, "complete").catch(() => undefined);
    });
    return () => {
      timeSub.remove();
      endSub.remove();
      const remaining = Math.floor(watchedMs.current - lastSent.current);
      if (postId && remaining > 0) void recordFeedEvent(postId, "watch", remaining).catch(() => undefined);
    };
  }, [player, postId]);

  return <VideoView player={player} style={style} nativeControls contentFit="cover" />;
}

export default function HomeScreen() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [feedMode, setFeedMode] = useState<"for_you" | "following">("for_you");
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [commentPost, setCommentPost] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedStory, setSelectedStory] = useState<StoryItem | null>(null);

  const refresh = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    try {
      // The root auth gate restores the session on launch. Check it here too
      // so the first Home render never calls feed APIs before restoration ends.
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        setPosts([]);
        setStories([]);
        setSavedPostIds([]);
        return;
      }
      const [feedRows, storyRows, savedIds] = await Promise.all([loadFeed(12, feedMode), loadStories(), listSavedPostIds()]);
      setPosts(feedRows);
      setStories(storyRows);
      setSavedPostIds(savedIds);
    } catch (error) {
      Alert.alert("Feed unavailable", error instanceof Error ? error.message : "Sign in and try again.");
    } finally { setLoading(false); setRefreshing(false); }
  }, [feedMode]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function like(post: FeedPost) {
    try {
      await togglePostLike(post.id, post.likedByMe);
      if (!post.likedByMe) void recordFeedEvent(post.id, "like").catch(() => undefined);
      setPosts(rows => rows.map(row => row.id === post.id ? { ...row, likedByMe: !row.likedByMe, likeCount: row.likeCount + (row.likedByMe ? -1 : 1) } : row));
    } catch (error) { Alert.alert("Like failed", error instanceof Error ? error.message : "Please try again."); }
  }

  async function sharePost(post: FeedPost) {
    try {
      const result = await Share.share({ message: [post.caption, post.mediaUrl].filter(Boolean).join("\\n") || "Check out this post on FLUIXX" });
      if (result.action === Share.sharedAction) void recordFeedEvent(post.id, "share").catch(() => undefined);
    } catch (error) {
      Alert.alert("Share unavailable", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function toggleSave(post: FeedPost) {
    const wasSaved = savedPostIds.includes(post.id);
    try {
      await toggleSavedPost(post.id, wasSaved);
      setSavedPostIds(ids => wasSaved ? ids.filter(id => id !== post.id) : [...ids, post.id]);
    } catch (error) {
      Alert.alert("Save failed", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function notInterested(post: FeedPost) {
    try {
      await recordFeedEvent(post.id, "not_interested");
      setPosts(rows => rows.filter(row => row.id !== post.id));
    } catch (error) {
      Alert.alert("Could not update your feed", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function openComments(post: FeedPost) {
    setCommentPost(post.id);
    try { setComments(await listPostComments(post.id)); }
    catch (error) { Alert.alert("Comments unavailable", error instanceof Error ? error.message : "Please try again."); }
  }

  async function sendComment() {
    if (!commentPost || !commentDraft.trim() || busy) return;
    setBusy(true);
    try {
      await addPostComment(commentPost, commentDraft);
      void recordFeedEvent(commentPost, "comment").catch(() => undefined);
      setCommentDraft("");
      setComments(await listPostComments(commentPost));
      setPosts(rows => rows.map(row => row.id === commentPost ? { ...row, commentCount: row.commentCount + 1 } : row));
    } catch (error) { Alert.alert("Comment not sent", error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }

  async function viewStory(story: StoryItem) {
    try { await recordStoryView(story.id); }
    catch { /* view record is best effort */ }
    setSelectedStory(story);
  }

  return (
    <>
    <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} tintColor="#A78BFA" />}>
      <View style={s.top}><View><Text style={s.wordmark}>FLUIXX</Text><Text style={s.tagline}>Connect. Create. Share. Experience.</Text></View><Pressable onPress={() => router.push("/go-live")} style={s.liveButton}><Text style={s.live}>● GO LIVE</Text></Pressable></View>
      <View style={s.sectionHead}><Text style={s.heading}>Stories</Text><Text style={s.hint}>24-hour moments</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.storyRow}>
        {stories.map(story => <Pressable key={story.id} style={s.story} onPress={() => void viewStory(story)}>
          <View style={s.storyRing}>{story.mediaUrl ? <Image source={{uri:story.mediaUrl}} style={s.storyImage}/> : <Text style={s.storyInitial}>▶</Text>}</View>
          <Text numberOfLines={1} style={s.storyName}>{story.author?.username ?? "member"}</Text>
        </Pressable>)}
        {stories.length === 0 && <Text style={s.hint}>No active stories yet. Share one from Create.</Text>}
      </ScrollView>
      <View style={s.feedTabs}>
        <Pressable onPress={() => setFeedMode("for_you")} style={[s.feedTab, feedMode === "for_you" && s.feedTabActive]}><Text style={[s.feedTabText, feedMode === "for_you" && s.feedTabTextActive]}>For You</Text></Pressable>
        <Pressable onPress={() => setFeedMode("following")} style={[s.feedTab, feedMode === "following" && s.feedTabActive]}><Text style={[s.feedTabText, feedMode === "following" && s.feedTabTextActive]}>Following</Text></Pressable>
        <Pressable onPress={() => void refresh(true)} style={s.feedRefresh}><Text style={s.refresh}>Refresh</Text></Pressable>
      </View>
      {loading ? <ActivityIndicator color="#A78BFA" style={{marginTop:30}}/> : posts.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>Your feed is getting ready</Text><Text style={s.hint}>Follow people and publish your first post from Create.</Text></View> :
        posts.map(post => <View key={post.id} style={s.card}>
          <View style={s.postHeader}><View style={s.avatar}><Text style={s.avatarText}>{(post.author?.username ?? "F")[0].toUpperCase()}</Text></View><View style={{flex:1}}><Text style={s.username}>{post.author?.display_name ?? "FLUIXX creator"}</Text><Text style={s.hint}>@{post.author?.username ?? "member"} · {new Date(post.created_at).toLocaleDateString()}</Text></View><Text style={s.visibility}>{post.visibility === "public" ? "PUBLIC" : "FOLLOWERS"}</Text></View>
          {post.mediaUrl ? post.media_type === "image" ? <Image source={{uri:post.mediaUrl}} style={s.postImage} resizeMode="cover"/> : <VideoClip url={post.mediaUrl} style={s.postImage} postId={post.id}/> : <View style={s.videoBox}><Text style={s.hint}>Media unavailable</Text></View>}
          {!!post.caption && <Text style={s.caption}>{post.caption}</Text>}
          <View style={s.actions}><Pressable onPress={() => void like(post)}><Text style={[s.action,post.likedByMe&&s.liked]}>{post.likedByMe?"♥":"♡"} {post.likeCount}</Text></Pressable><Pressable onPress={() => void openComments(post)}><Text style={s.action}>Comment {post.commentCount}</Text></Pressable><Pressable onPress={() => void sharePost(post)}><Text style={s.action}>Share</Text></Pressable><Pressable onPress={() => void toggleSave(post)}><Text style={[s.action, savedPostIds.includes(post.id) && s.liked]}>{savedPostIds.includes(post.id) ? "Saved ✓" : "Save"}</Text></Pressable>{post.media_type === "video" && <><Pressable onPress={() => router.push({ pathname: "/remix/[id]", params: { id: post.id, mode: "duet" } })}><Text style={s.action}>Duet</Text></Pressable><Pressable onPress={() => router.push({ pathname: "/remix/[id]", params: { id: post.id, mode: "stitch" } })}><Text style={s.action}>Stitch</Text></Pressable></>}<Pressable onPress={() => void notInterested(post)}><Text style={s.action}>Not interested</Text></Pressable></View>
          {commentPost === post.id && <View style={s.comments}><Text style={s.commentsTitle}>Comments</Text>{comments.map(item=><Text key={item.id} style={s.comment}><Text style={s.commentUser}>@{item.author?.username ?? "member"} </Text>{item.body}</Text>)}<View style={s.commentComposer}><TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder="Add a comment..." placeholderTextColor="#778098" style={s.commentInput}/><Pressable onPress={() => void sendComment()}><Text style={s.refresh}>{busy?"...":"Send"}</Text></Pressable></View></View>}
        </View>)
      }
      <Text style={s.footer}>FLUIXX feed · Audience rules and private media access are enforced by the database.</Text>
    </ScrollView>
    <Modal visible={Boolean(selectedStory)} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setSelectedStory(null)}>
      <View style={s.storyViewer}>
        <View style={s.viewerTop}><Text style={s.viewerUser}>@{selectedStory?.author?.username ?? "member"}</Text><Pressable onPress={() => setSelectedStory(null)}><Text style={s.viewerClose}>✕</Text></Pressable></View>
        {selectedStory?.mediaUrl ? selectedStory.media_type === "image" ? <Image source={{uri:selectedStory.mediaUrl}} style={s.viewerImage} resizeMode="contain"/> : <VideoClip url={selectedStory.mediaUrl} style={s.viewerImage}/> : <View style={s.viewerVideo}><Text style={s.hint}>Story media unavailable.</Text></View>}
        <Text style={s.viewerCaption}>{selectedStory?.caption}</Text>
        <Text style={s.viewerExpiry}>Stories disappear after 24 hours.</Text>
      </View>
    </Modal>
    </>
  );
}

const s=StyleSheet.create({
 liveButton:{backgroundColor:"#3A1830",paddingHorizontal:12,paddingVertical:8,borderRadius:10},
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:18,paddingTop:26,paddingBottom:40},
 top:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:28},
 wordmark:{color:"white",fontSize:27,fontWeight:"900",letterSpacing:3},tagline:{color:"#9099B0",fontSize:11,marginTop:4},
 live:{color:"#A7F3D0",fontSize:9,fontWeight:"800",letterSpacing:1},
 sectionHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:8,marginBottom:13},
 feedTabs:{flexDirection:"row",alignItems:"center",gap:8,marginBottom:14},feedTab:{paddingVertical:8,paddingHorizontal:14,borderRadius:20,backgroundColor:"#151C2B"},feedTabActive:{backgroundColor:"#4C348F"},feedTabText:{color:"#9AA3B8",fontSize:12,fontWeight:"700"},feedTabTextActive:{color:"white"},feedRefresh:{marginLeft:"auto",padding:8},
 heading:{color:"#F4F5FA",fontSize:19,fontWeight:"800"},hint:{color:"#828CA4",fontSize:10},
 storyRow:{gap:14,paddingBottom:22},story:{width:64,alignItems:"center"},storyRing:{width:58,height:58,borderRadius:29,borderWidth:2,borderColor:"#8B5CF6",padding:3,alignItems:"center",justifyContent:"center",backgroundColor:"#202940"},
 storyImage:{width:48,height:48,borderRadius:24},storyInitial:{color:"#E9E6FF",fontSize:20},storyName:{color:"#AAB2C5",fontSize:10,marginTop:5},
 refresh:{color:"#B9A8FF",fontSize:12,fontWeight:"800"},
 card:{backgroundColor:"#111827",borderRadius:18,borderWidth:1,borderColor:"#202A3D",overflow:"hidden",marginBottom:16},
 postHeader:{flexDirection:"row",alignItems:"center",gap:10,padding:13},avatar:{width:36,height:36,borderRadius:18,backgroundColor:"#42316F",alignItems:"center",justifyContent:"center"},avatarText:{color:"white",fontWeight:"900"},
 username:{color:"white",fontWeight:"800",fontSize:12},visibility:{color:"#B9A8FF",fontSize:8,fontWeight:"900"},
 postImage:{width:"100%",height:330,backgroundColor:"#202940"},videoBox:{height:190,alignItems:"center",justifyContent:"center",backgroundColor:"#1C2340"},play:{fontSize:32,color:"#C4B5FD",marginBottom:8},
 caption:{color:"#E5E7EB",fontSize:13,lineHeight:19,paddingHorizontal:14,paddingTop:12},
 actions:{flexDirection:"row",gap:24,padding:14},action:{color:"#CBD5E1",fontWeight:"700",fontSize:12},liked:{color:"#FB7185"},
 comments:{padding:13,borderTopWidth:1,borderTopColor:"#283248"},commentsTitle:{color:"white",fontWeight:"800",marginBottom:8},comment:{color:"#D1D5DB",fontSize:12,marginBottom:7},commentUser:{color:"#C4B5FD",fontWeight:"800"},
 commentComposer:{flexDirection:"row",alignItems:"center",gap:8},commentInput:{flex:1,color:"white",backgroundColor:"#202940",padding:10,borderRadius:10,fontSize:12},
 empty:{padding:22,backgroundColor:"#111827",borderRadius:15,alignItems:"center"},emptyTitle:{color:"white",fontWeight:"800",marginBottom:6},
 footer:{color:"#667085",fontSize:10,textAlign:"center",marginTop:18},
 storyViewer:{flex:1,backgroundColor:"#05070D",paddingTop:55,paddingHorizontal:18,paddingBottom:35},
 viewerTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},viewerUser:{color:"white",fontWeight:"800",fontSize:14},viewerClose:{color:"white",fontSize:22,padding:8},
 viewerImage:{flex:1,width:"100%",marginVertical:18},viewerVideo:{flex:1,alignItems:"center",justifyContent:"center"},viewerCaption:{color:"white",fontSize:15,lineHeight:22,marginTop:10},viewerExpiry:{color:"#929BB2",fontSize:10,marginTop:12}
});
