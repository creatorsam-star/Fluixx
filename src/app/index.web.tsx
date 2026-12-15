import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { loadFeed, togglePostLike, toggleSavedPost, listSavedPostIds, listPostComments, addPostComment, type FeedPost } from "../lib/content";
import { supabase } from "../lib/supabase";

type FeedMode = "for_you" | "following";
type MainTab = "home" | "friends" | "create" | "inbox" | "profile";

export default function WebHomeScreen() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [mode, setMode] = useState<FeedMode>("for_you");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [commentPost, setCommentPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsBusy, setCommentsBusy] = useState(false);
  const { height } = useWindowDimensions();

  const refresh = useCallback(async () => {
    setLoading(true);
    setNotice("");
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session) { router.replace("/auth"); return; }
      const feedRows = await loadFeed(12, mode);
      setPosts(feedRows);
      // Saved-post lookup is optional: a permissions/schema issue must not block the feed.
      try { setSavedIds(await listSavedPostIds()); } catch { setSavedIds([]); }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Your feed could not load. Pull to refresh.");
    } finally { setLoading(false); }
  }, [mode]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function like(post: FeedPost) {
    try {
      await togglePostLike(post.id, post.likedByMe);
      setPosts(old => old.map(p => p.id === post.id ? { ...p, likedByMe: !p.likedByMe, likeCount: p.likeCount + (p.likedByMe ? -1 : 1) } : p));
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not update like."); }
  }

  async function toggleSave(post: FeedPost) {
    const saved = savedIds.includes(post.id);
    try {
      await toggleSavedPost(post.id, saved);
      setSavedIds(old => saved ? old.filter(id => id !== post.id) : [...old, post.id]);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not save this post."); }
  }

  async function openComments(post: FeedPost) {
    setCommentPost(post); setCommentsBusy(true); setCommentDraft("");
    try { setComments(await listPostComments(post.id)); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Could not load comments."); }
    finally { setCommentsBusy(false); }
  }

  async function sendComment() {
    if (!commentPost || !commentDraft.trim() || commentsBusy) return;
    setCommentsBusy(true);
    try {
      await addPostComment(commentPost.id, commentDraft);
      setCommentDraft("");
      setComments(await listPostComments(commentPost.id));
      setPosts(old => old.map(p => p.id === commentPost.id ? { ...p, commentCount: p.commentCount + 1 } : p));
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not send comment."); }
    finally { setCommentsBusy(false); }
  }

  async function share(post: FeedPost) {
    try {
      const shareData = { title: "FLUIXX", text: post.caption || "Watch this on FLUIXX", url: post.mediaUrl };
      const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void>; clipboard?: Clipboard };
      if (typeof nav.share === "function") await nav.share(shareData);
      else if (post.mediaUrl && nav.clipboard) await nav.clipboard.writeText(post.mediaUrl);
      setNotice("Ready to share.");
    } catch { /* user cancelled share */ }
  }

  function navigate(tab: MainTab) {
    setActiveTab(tab);
    if (tab === "friends") router.push("/inbox");
    if (tab === "create") router.push("/create");
    if (tab === "inbox") router.push("/inbox");
    if (tab === "profile") router.push("/profile");
  }

  const videoHeight = Math.max(480, Math.min(height - 132, 820));
  return (
    <View style={s.app}>
      <View style={s.topBar}>
        <Text style={s.brand}>FLUIXX</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.topTabs}>
          {(["STEM", "Community", "Nearby", "Following", "For You"] as const).map((label) => {
            const selected = label === "For You" ? mode === "for_you" : label === "Following" ? mode === "following" : false;
            return <Pressable key={label} onPress={() => {
              if (label === "For You") setMode("for_you");
              else if (label === "Following") setMode("following");
              else setNotice(label + " discovery is coming soon.");
            }} style={s.topTab}><Text style={[s.topTabText, selected && s.topTabSelected]}>{label}</Text>{selected && <View style={s.tabUnderline}/>}</Pressable>;
          })}
        </ScrollView>
        <Pressable onPress={() => router.push("/discover")} style={s.search}><Text style={s.searchIcon}>⌕</Text></Pressable>
      </View>

      <View style={s.feedArea}>
        {loading ? <View style={s.center}><ActivityIndicator color="#fff" size="large"/><Text style={s.muted}>Loading your feed…</Text></View> :
          posts.length === 0 ? <View style={s.center}><Text style={s.emptyTitle}>Your feed starts here</Text><Text style={s.muted}>{notice || "Follow creators or share the first video with your community."}</Text><Pressable style={s.primary} onPress={() => router.push("/create")}><Text style={s.primaryText}>Create your first post</Text></Pressable><Pressable onPress={() => router.push("/discover")}><Text style={s.link}>Discover creators</Text></Pressable></View> :
          <ScrollView pagingEnabled showsVerticalScrollIndicator={false} contentContainerStyle={s.feedList}>
            {posts.map(post => <View key={post.id} style={[s.post, {height: videoHeight}]}>
              {post.media_type === "video" && post.mediaUrl
                ? React.createElement("video", { src: post.mediaUrl, controls: true, playsInline: true, loop: true, preload: "metadata", style: { position: "absolute", width: "100%", height: "100%", objectFit: "cover", backgroundColor: "#080808" } })
                : post.mediaUrl ? <Image source={{uri:post.mediaUrl}} resizeMode="cover" style={StyleSheet.absoluteFill}/> : <View style={[StyleSheet.absoluteFill,s.mediaFallback]}><Text style={s.muted}>Media unavailable</Text></View>}
              <View pointerEvents="none" style={s.shade}/>
              <View style={s.postText}>
                <Text style={s.creator}>@{post.author?.username || "fluixx_creator"}</Text>
                {!!post.caption && <Text numberOfLines={3} style={s.caption}>{post.caption}</Text>}
                <Text style={s.sound}>♫ Original sound · FLUIXX</Text>
              </View>
              <View style={s.actions}>
                <Pressable onPress={() => router.push("/profile")} style={s.avatar}><Text style={s.avatarText}>{(post.author?.username || "F").slice(0,1).toUpperCase()}</Text><Text style={s.plus}>＋</Text></Pressable>
                <Pressable onPress={() => void like(post)} style={s.action}><Text style={[s.actionIcon,post.likedByMe&&s.liked]}>♥</Text><Text style={s.actionCount}>{post.likeCount}</Text></Pressable>
                <Pressable onPress={() => void openComments(post)} style={s.action}><Text style={s.actionIcon}>●</Text><Text style={s.actionCount}>{post.commentCount}</Text></Pressable>
                <Pressable onPress={() => void toggleSave(post)} style={s.action}><Text style={[s.actionIcon, savedIds.includes(post.id) && s.liked]}>▣</Text><Text style={s.actionCount}>{savedIds.includes(post.id) ? "Saved" : "Save"}</Text></Pressable>
                <Pressable onPress={() => void share(post)} style={s.action}><Text style={s.actionIcon}>➦</Text><Text style={s.actionCount}>Share</Text></Pressable>
                <Pressable onPress={() => router.push("/create")} style={s.action}><Text style={s.actionIcon}>＋</Text><Text style={s.actionCount}>Create</Text></Pressable>
              </View>
            </View>)}
          </ScrollView>}
      </View>
      {!!notice && <Pressable onPress={() => setNotice("")} style={s.notice}><Text style={s.noticeText}>{notice}  ×</Text></Pressable>}
      {!!commentPost && <View style={s.modalShade}><View style={s.commentPanel}><View style={s.commentHeader}><Text style={s.commentTitle}>Comments · {commentPost.commentCount}</Text><Pressable onPress={() => setCommentPost(null)}><Text style={s.close}>✕</Text></Pressable></View><ScrollView style={s.commentList}>{commentsBusy && comments.length === 0 ? <Text style={s.commentBody}>Loading comments…</Text> : comments.length === 0 ? <Text style={s.commentBody}>Be the first to comment.</Text> : comments.map(row => <View key={row.id} style={s.commentRow}><Text style={s.commentAuthor}>@{row.author?.username || "user"}</Text><Text style={s.commentBody}>{row.body}</Text></View>)}</ScrollView><View style={s.commentComposer}><TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder="Add a comment…" placeholderTextColor="#8b8b8b" style={s.commentInput}/><Pressable disabled={!commentDraft.trim() || commentsBusy} onPress={() => void sendComment()} style={s.sendButton}><Text style={s.sendText}>Send</Text></Pressable></View></View></View>}
      <View style={s.bottom}>
        {([
          ["home","⌂","Home"],["friends","♧","Friends"],["create","＋",""],["inbox","✉","Inbox"],["profile","○","Profile"]
        ] as [MainTab,string,string][]).map(([tab,icon,label]) =>
          <Pressable key={tab} onPress={() => navigate(tab)} style={s.navItem}>
            <Text style={[s.navIcon,activeTab===tab&&s.navActive,tab==="create"&&s.createIcon]}>{icon}</Text>
            {!!label && <Text style={[s.navLabel,activeTab===tab&&s.navActive]}>{label}</Text>}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
 app:{flex:1,backgroundColor:"#000",alignItems:"center"},
 topBar:{height:58,width:"100%",maxWidth:680,flexDirection:"row",alignItems:"center",paddingHorizontal:12,backgroundColor:"#050505",zIndex:2},
 brand:{color:"#fff",fontWeight:"900",letterSpacing:1.5,fontSize:17,marginRight:14},
 topTabs:{alignItems:"center",gap:17,flexGrow:1},
 topTab:{height:48,justifyContent:"center",alignItems:"center"},
 topTabText:{color:"#aaa",fontSize:12,fontWeight:"700"},
 topTabSelected:{color:"#fff",fontWeight:"900"},
 tabUnderline:{height:2,width:24,backgroundColor:"#fff",position:"absolute",bottom:4,borderRadius:2},
 search:{padding:8},searchIcon:{color:"#fff",fontSize:27},
 feedArea:{flex:1,width:"100%",maxWidth:680,alignItems:"center",justifyContent:"center"},
 feedList:{width:"100%",alignItems:"center"},
 post:{width:"100%",maxWidth:480,backgroundColor:"#111",overflow:"hidden",justifyContent:"flex-end"},
 shade:{...StyleSheet.absoluteFill,backgroundColor:"rgba(0,0,0,0.12)"},
 postText:{position:"absolute",left:15,right:82,bottom:22},
 creator:{color:"#fff",fontWeight:"900",fontSize:15,marginBottom:8,textShadowColor:"#000",textShadowRadius:4},
 caption:{color:"#fff",fontSize:13,lineHeight:19,textShadowColor:"#000",textShadowRadius:4},
 sound:{color:"#fff",fontSize:11,marginTop:9,textShadowColor:"#000",textShadowRadius:4},
 actions:{position:"absolute",right:10,bottom:28,alignItems:"center",gap:17},
 avatar:{width:43,height:43,borderRadius:24,backgroundColor:"#6D4AFF",alignItems:"center",justifyContent:"center",borderWidth:2,borderColor:"#fff"},
 avatarText:{color:"#fff",fontWeight:"900",fontSize:17},plus:{position:"absolute",bottom:-9,color:"#fff",backgroundColor:"#F43F5E",fontSize:13,width:17,height:17,textAlign:"center",borderRadius:9,overflow:"hidden"},
 action:{alignItems:"center",minWidth:40},actionIcon:{color:"#fff",fontSize:29,fontWeight:"900",textShadowColor:"#000",textShadowRadius:4},liked:{color:"#ff315b"},actionCount:{color:"#fff",fontSize:10,fontWeight:"800",marginTop:2,textShadowColor:"#000",textShadowRadius:4},
 bottom:{height:65,width:"100%",maxWidth:680,backgroundColor:"#050505",borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:"#303030",flexDirection:"row",alignItems:"center",justifyContent:"space-around",paddingBottom:5},
 navItem:{flex:1,alignItems:"center",justifyContent:"center",gap:2},navIcon:{fontSize:23,color:"#9b9b9b",fontWeight:"700"},navLabel:{fontSize:10,color:"#9b9b9b"},navActive:{color:"#fff"},
 createIcon:{color:"#fff",fontSize:30,backgroundColor:"#6D4AFF",width:38,height:30,textAlign:"center",borderRadius:8,overflow:"hidden"},
 center:{alignItems:"center",justifyContent:"center",padding:30,gap:13},emptyTitle:{color:"#fff",fontSize:22,fontWeight:"900"},muted:{color:"#a0a0a0",fontSize:13,textAlign:"center",lineHeight:20},primary:{backgroundColor:"#6D4AFF",borderRadius:12,paddingHorizontal:18,paddingVertical:12,marginTop:10},primaryText:{color:"#fff",fontWeight:"900"},link:{color:"#c4b5fd",fontWeight:"800",marginTop:12},
 mediaFallback:{backgroundColor:"#191919",alignItems:"center",justifyContent:"center"},
 notice:{position:"absolute",bottom:75,left:12,right:12,backgroundColor:"#242424",padding:12,borderRadius:12,zIndex:5},noticeText:{color:"#fff",fontSize:12},
 modalShade:{...StyleSheet.absoluteFill,backgroundColor:"rgba(0,0,0,0.72)",justifyContent:"flex-end",zIndex:20},commentPanel:{height:"70%",maxHeight:620,backgroundColor:"#10131d",borderTopLeftRadius:20,borderTopRightRadius:20,padding:16},commentHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingBottom:12,borderBottomWidth:1,borderBottomColor:"#303442"},commentTitle:{color:"#fff",fontSize:16,fontWeight:"900"},close:{color:"#fff",fontSize:19,padding:5},commentList:{flex:1,paddingVertical:12},commentRow:{paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#252a38"},commentAuthor:{color:"#c4b5fd",fontWeight:"900",fontSize:12},commentBody:{color:"#fff",fontSize:13,lineHeight:19,marginTop:3},commentComposer:{flexDirection:"row",gap:8,alignItems:"center",paddingTop:10,borderTopWidth:1,borderTopColor:"#303442"},commentInput:{flex:1,backgroundColor:"#202536",borderRadius:12,padding:12,color:"#fff"},sendButton:{backgroundColor:"#704EFF",padding:12,borderRadius:12},sendText:{color:"#fff",fontWeight:"900"}
});
