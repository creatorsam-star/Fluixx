import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { loadSavedPosts, toggleSavedPost, type FeedPost } from "../lib/content";

type Filter = "all" | "video" | "image";
function SavedVideo({ url, compact = false }: { url: string; compact?: boolean }) {
  const player = useVideoPlayer(url, instance => { instance.loop = false; });
  return <VideoView player={player} style={compact ? s.tileMedia : s.detailMedia} nativeControls={!compact} contentFit="cover" />;
}
export default function SavedScreen() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<FeedPost | null>(null);
  const load = useCallback(async () => {
    try { setPosts(await loadSavedPosts()); }
    catch (error) { Alert.alert("Saved posts unavailable", error instanceof Error ? error.message : "Please sign in and try again."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const visible = useMemo(() => posts.filter(post => filter === "all" || post.media_type === filter), [posts, filter]);
  async function remove(post: FeedPost) {
    try { await toggleSavedPost(post.id, true); setPosts(rows => rows.filter(row => row.id !== post.id)); setSelected(null); }
    catch (error) { Alert.alert("Could not remove saved post", error instanceof Error ? error.message : "Please try again."); }
  }
  return (
    <View style={s.screen}>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.eyebrow}>YOUR LIBRARY</Text><Text style={s.title}>Saved posts</Text>
          <Text style={s.subtitle}>Your private collection, all in one place.</Text>
        </View>
        <View style={s.count}><Text style={s.countNumber}>{posts.length}</Text><Text style={s.countLabel}>SAVED</Text></View>
      </View>
      <View style={s.filters}>
        {(["all", "video", "image"] as Filter[]).map(value => (
          <Pressable key={value} onPress={() => setFilter(value)} style={[s.filter, filter === value && s.filterActive]}>
            <Text style={[s.filterText, filter === value && s.filterTextActive]}>{value === "all" ? "All posts" : value === "video" ? "Videos" : "Photos"}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => { setRefreshing(true); void load(); }} style={s.refresh}><Text style={s.refreshText}>↻</Text></Pressable>
      </View>
      {loading ? <View style={s.center}><ActivityIndicator color="#A78BFA" /><Text style={s.emptySub}>Loading your collection…</Text></View> :
        visible.length === 0 ? (
          <View style={s.emptyWrap}>
            <View style={s.emptyIcon}><Text style={s.emptySymbol}>▣</Text></View>
            <Text style={s.emptyTitle}>{posts.length === 0 ? "Your collection starts here" : "Nothing in this filter yet"}</Text>
            <Text style={s.emptySub}>{posts.length === 0 ? "Save videos and photos from your feed and they’ll appear here, ready whenever you need them." : "Try another filter to see your saved posts."}</Text>
          </View>
        ) : (
          <FlatList key={filter} data={visible} numColumns={3} keyExtractor={item => item.id}
            contentContainerStyle={s.grid} columnWrapperStyle={s.gridRow}
            refreshControl={<RefreshControl refreshing={refreshing} tintColor="#A78BFA" onRefresh={() => { setRefreshing(true); void load(); }} />}
            renderItem={({ item }) => (
              <Pressable style={s.tile} onPress={() => setSelected(item)}>
                {item.mediaUrl && item.media_type === "image" ? <Image source={{ uri: item.mediaUrl }} style={s.tileMedia} resizeMode="cover" /> :
                  <View style={s.videoTile}><Text style={s.play}>{item.media_type === "video" ? "▶" : "▧"}</Text><Text style={s.videoLabel}>{item.media_type === "video" ? "VIDEO" : "MEDIA"}</Text></View>}
                <View style={s.tileShade}><Text numberOfLines={2} style={s.tileCaption}>{item.caption || ("@" + (item.author?.username ?? "member"))}</Text></View>
                {item.media_type === "video" ? <View style={s.videoBadge}><Text style={s.videoBadgeText}>▶</Text></View> : null}
              </Pressable>
            )}
          />
        )
      }
      <Modal visible={!!selected} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setSelected(null)}>
        <View style={s.detailScreen}>
          <View style={s.detailHeader}>
            <Pressable onPress={() => setSelected(null)} style={s.back}><Text style={s.backText}>‹</Text></Pressable>
            <View style={{ flex: 1 }}><Text style={s.detailTitle}>Saved post</Text><Text style={s.detailAuthor}>@{selected?.author?.username ?? "member"}</Text></View>
            <Pressable onPress={() => selected && void remove(selected)}><Text style={s.removeText}>Remove</Text></Pressable>
          </View>
          {selected?.mediaUrl ? selected.media_type === "image" ? <Image source={{ uri: selected.mediaUrl }} style={s.detailMedia} resizeMode="contain" /> : <SavedVideo url={selected.mediaUrl} /> :
            <View style={s.center}><Text style={s.emptySub}>This media is no longer available.</Text></View>}
          {!!selected?.caption && <ScrollView style={s.captionBox}><Text style={s.caption}>{selected.caption}</Text></ScrollView>}
        </View>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14",paddingTop:26},
  header:{paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  eyebrow:{color:"#A78BFA",fontSize:9,fontWeight:"900",letterSpacing:2,marginBottom:6},
  title:{color:"#FFFFFF",fontSize:27,fontWeight:"900"},subtitle:{color:"#929BB2",fontSize:11,marginTop:5},
  count:{width:55,height:55,borderRadius:16,backgroundColor:"#17142A",borderWidth:1,borderColor:"#4D3D83",alignItems:"center",justifyContent:"center"},
  countNumber:{color:"#FFFFFF",fontSize:18,fontWeight:"900"},countLabel:{color:"#B9A8FF",fontSize:7,fontWeight:"900",letterSpacing:1},
  filters:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:18,marginTop:22,marginBottom:14},
  filter:{paddingHorizontal:14,paddingVertical:9,borderRadius:20,backgroundColor:"#121A2A",borderWidth:1,borderColor:"#202A3D"},
  filterActive:{backgroundColor:"#35265F",borderColor:"#7255C9"},
  filterText:{color:"#929BB2",fontSize:11,fontWeight:"700"},filterTextActive:{color:"#FFFFFF"},
  refresh:{marginLeft:"auto",padding:7},refreshText:{color:"#C4B5FD",fontSize:22},
  grid:{paddingHorizontal:8,paddingBottom:30},gridRow:{gap:4,marginBottom:4},
  tile:{width:"32.7%",height:154,backgroundColor:"#151E30",borderRadius:7,overflow:"hidden"},
  tileMedia:{width:"100%",height:"100%",backgroundColor:"#151E30"},
  videoTile:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#17152D"},
  play:{fontSize:25,color:"#C4B5FD"},videoLabel:{color:"#9A8AD4",fontSize:8,fontWeight:"900",letterSpacing:1,marginTop:5},
  tileShade:{position:"absolute",bottom:0,left:0,right:0,padding:7,backgroundColor:"rgba(4,7,15,0.55)"},
  tileCaption:{color:"#FFFFFF",fontSize:9,fontWeight:"700"},
  videoBadge:{position:"absolute",top:7,right:7,backgroundColor:"rgba(5,7,13,.72)",borderRadius:8,paddingHorizontal:6,paddingVertical:3},
  videoBadgeText:{color:"#FFFFFF",fontSize:9},
  center:{flex:1,alignItems:"center",justifyContent:"center",gap:12},
  emptyWrap:{flex:1,alignItems:"center",justifyContent:"center",paddingHorizontal:38,paddingBottom:70},
  emptyIcon:{width:76,height:76,borderRadius:24,backgroundColor:"#17142A",borderWidth:1,borderColor:"#49377C",alignItems:"center",justifyContent:"center",marginBottom:18},
  emptySymbol:{color:"#C4B5FD",fontSize:34},emptyTitle:{color:"#FFFFFF",fontSize:17,fontWeight:"900",textAlign:"center"},
  emptySub:{color:"#929BB2",fontSize:12,lineHeight:19,textAlign:"center",marginTop:8},
  detailScreen:{flex:1,backgroundColor:"#080B14",paddingTop:42,paddingHorizontal:16,paddingBottom:20},
  detailHeader:{flexDirection:"row",alignItems:"center",gap:12,marginBottom:18},
  back:{width:38,height:38,borderRadius:12,backgroundColor:"#151E30",alignItems:"center",justifyContent:"center"},
  backText:{color:"#FFFFFF",fontSize:28,marginTop:-3},detailTitle:{color:"#FFFFFF",fontSize:16,fontWeight:"900"},
  detailAuthor:{color:"#A78BFA",fontSize:10,marginTop:3},removeText:{color:"#FCA5A5",fontSize:11,fontWeight:"800"},
  detailMedia:{width:"100%",height:"66%",backgroundColor:"#101726",borderRadius:14},
  captionBox:{maxHeight:130,marginTop:14},caption:{color:"#E5E7EB",fontSize:13,lineHeight:20}
});
