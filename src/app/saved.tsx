import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { listSavedPostIds, loadFeed, toggleSavedPost, type FeedPost } from "../lib/content";

function SavedVideo({ url }: { url: string }) {
  const player = useVideoPlayer(url, instance => { instance.loop = false; });
  return <VideoView player={player} style={s.media} nativeControls contentFit="cover" />;
}

export default function SavedScreen() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [feed, ids] = await Promise.all([loadFeed(50), listSavedPostIds()]);
      const saved = new Set(ids);
      setPosts(feed.filter(post => saved.has(post.id)));
    } catch (error) {
      Alert.alert("Saved posts unavailable", error instanceof Error ? error.message : "Please sign in and try again.");
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function remove(post: FeedPost) {
    try {
      await toggleSavedPost(post.id, true);
      setPosts(rows => rows.filter(row => row.id !== post.id));
    } catch (error) {
      Alert.alert("Could not remove saved post", error instanceof Error ? error.message : "Please try again.");
    }
  }
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <Text style={s.title}>Saved posts</Text>
    <Text style={s.subtitle}>Only you can see the posts you save.</Text>
    {loading ? <ActivityIndicator color="#A78BFA" style={{marginTop:30}} /> : posts.length === 0 ? <Text style={s.empty}>No saved posts yet. Save a post from your For You feed.</Text> :
      posts.map(post => <View key={post.id} style={s.card}>
        <Text style={s.author}>@{post.author?.username ?? "member"}</Text>
        {post.mediaUrl ? post.media_type === "image" ? <Image source={{uri:post.mediaUrl}} style={s.media} resizeMode="cover" /> : <SavedVideo url={post.mediaUrl} /> : <Text style={s.empty}>Media unavailable</Text>}
        {!!post.caption && <Text style={s.caption}>{post.caption}</Text>}
        <Pressable onPress={() => void remove(post)} style={s.remove}><Text style={s.removeText}>Remove from saved</Text></Pressable>
      </View>)}
  </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:18,paddingTop:30,paddingBottom:45},
 title:{color:"white",fontSize:25,fontWeight:"900"},subtitle:{color:"#929BB2",fontSize:12,marginTop:6,marginBottom:20},
 card:{backgroundColor:"#111827",borderRadius:16,borderWidth:1,borderColor:"#202A3D",overflow:"hidden",marginBottom:16},
 author:{color:"#C4B5FD",fontWeight:"800",padding:13},media:{width:"100%",height:320,backgroundColor:"#202940"},
 caption:{color:"#E5E7EB",padding:13,fontSize:13,lineHeight:19},remove:{padding:13,borderTopWidth:1,borderTopColor:"#283248"},
 removeText:{color:"#FCA5A5",fontWeight:"800",fontSize:12},empty:{color:"#929BB2",marginTop:25,textAlign:"center",lineHeight:20}
});
