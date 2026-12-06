import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../lib/supabase";
import { getMyProfile, type Profile } from "../lib/profile";

type OwnPost = { id:string; media_type:"image"|"video"; mediaUrl?:string; caption:string; created_at:string };
export default function ProfileScreen(){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [posts,setPosts]=useState<OwnPost[]>([]);
 const [followers,setFollowers]=useState(0);
 const [following,setFollowing]=useState(0);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const load=useCallback(async()=>{
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError)throw userError;
   if(!user)throw new Error("Sign in to view your profile.");
   const [profileRow,postRows,followersResult,followingResult]=await Promise.all([
    getMyProfile(user.id),
    supabase.from("posts").select("id,media_path,media_type,caption,created_at").eq("author_id",user.id).order("created_at",{ascending:false}).limit(90),
    supabase.from("user_follows").select("follower_id",{count:"exact",head:true}).eq("following_id",user.id).eq("status","accepted"),
    supabase.from("user_follows").select("following_id",{count:"exact",head:true}).eq("follower_id",user.id).eq("status","accepted")
   ]);
   if(postRows.error)throw postRows.error;
   if(followersResult.error)throw followersResult.error;
   if(followingResult.error)throw followingResult.error;
   setProfile(profileRow);
   setFollowers(followersResult.count??0);
   setFollowing(followingResult.count??0);
   const mapped=await Promise.all((postRows.data??[]).map(async row=>{
    let mediaUrl:string|undefined;
    try{const {data,error}=await supabase.storage.from("user-media").createSignedUrl(row.media_path,300);if(!error)mediaUrl=data.signedUrl;}catch{}
    return {id:row.id,media_type:row.media_type as "image"|"video",mediaUrl,caption:row.caption??"",created_at:row.created_at};
   }));
   setPosts(mapped);
  }catch(e){Alert.alert("Profile unavailable",e instanceof Error?e.message:"Please try again.");}
  finally{setLoading(false);setRefreshing(false);}
 },[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 if(loading)return <View style={s.center}><ActivityIndicator color="#A78BFA"/><Text style={s.muted}>Loading your profile…</Text></View>;
 const displayName=profile?.display_name||"Your profile";
 const username=profile?.username||"username";
 return <View style={s.screen}>
  <View style={s.topBar}>
   <Text style={s.wordmark}>FLUIXX</Text>
   <View style={s.topActions}>
    <Pressable style={s.topButton} onPress={()=>router.push("/activity-centre")}><Text style={s.topButtonText}>♡</Text></Pressable>
    <Pressable style={s.topButton} onPress={()=>router.push("/settings-privacy")}><Text style={s.topButtonText}>☰</Text></Pressable>
   </View>
  </View>
  <FlatList
   data={posts}
   numColumns={3}
   keyExtractor={item=>item.id}
   contentContainerStyle={s.list}
   columnWrapperStyle={s.gridRow}
   refreshControl={<RefreshControl refreshing={refreshing} tintColor="#A78BFA" onRefresh={()=>{setRefreshing(true);void load();}}/>}
   ListHeaderComponent={<View>
    <View style={s.profileHeader}>
     {profile?.avatar_url?<Image source={{uri:profile.avatar_url}} style={s.avatar}/>:<View style={s.avatar}><Text style={s.avatarInitial}>{displayName.slice(0,1).toUpperCase()}</Text></View>}
     <View style={s.identity}><Text style={s.displayName}>{displayName}</Text><Text style={s.handle}>@{username}</Text><Text style={s.bio}>{profile?.bio||"Add a bio and let people know what you’re about."}</Text></View>
    </View>
    <View style={s.stats}>
     <View style={s.stat}><Text style={s.statNumber}>{posts.length}</Text><Text style={s.statLabel}>Posts</Text></View>
     <Pressable style={s.stat} onPress={()=>router.push("/connections?type=followers")}><Text style={s.statNumber}>{followers}</Text><Text style={s.statLabel}>Followers</Text></Pressable>
     <Pressable style={s.stat} onPress={()=>router.push("/connections?type=following")}><Text style={s.statNumber}>{following}</Text><Text style={s.statLabel}>Following</Text></Pressable>
    </View>
    <View style={s.actions}>
     <Pressable style={s.editButton} onPress={()=>router.push("/edit-profile")}><Text style={s.editText}>Edit profile</Text></Pressable>
     <Pressable style={s.secondaryButton} onPress={()=>router.push("/creator")}><Text style={s.secondaryText}>Creator Studio ↗</Text></Pressable>
    </View>
    <View style={s.quickLinks}>
     <Pressable style={s.quickLink} onPress={()=>router.push("/saved")}><Text style={s.quickIcon}>▣</Text><Text style={s.quickText}>Saved</Text></Pressable>
     <Pressable style={s.quickLink} onPress={()=>router.push("/close-friends")}><Text style={s.quickIcon}>◉</Text><Text style={s.quickText}>Close Friends</Text></Pressable>
     <Pressable style={s.quickLink} onPress={()=>router.push("/premium")}><Text style={s.quickIcon}>✦</Text><Text style={s.quickText}>Premium</Text></Pressable>
    </View>
    <View style={s.postsHeader}><Text style={s.postsTitle}>Your posts</Text><Text style={s.postsCount}>{posts.length} items</Text></View>
   </View>}
   ListEmptyComponent={<View style={s.empty}><Text style={s.emptyIcon}>▦</Text><Text style={s.emptyTitle}>Your story starts here</Text><Text style={s.emptyCopy}>Posts you publish will appear on your profile.</Text><Pressable style={s.createButton} onPress={()=>router.push("/create")}><Text style={s.createText}>Create your first post</Text></Pressable></View>}
   renderItem={({item})=><View style={s.tile}>
    {item.mediaUrl&&item.media_type==="image"?<Image source={{uri:item.mediaUrl}} style={s.tileImage} resizeMode="cover"/>:<View style={s.videoTile}><Text style={s.play}>{item.media_type==="video"?"▶":"▧"}</Text><Text style={s.videoLabel}>{item.media_type==="video"?"VIDEO":"MEDIA"}</Text></View>}
    {item.media_type==="video"?<View style={s.videoBadge}><Text style={s.videoBadgeText}>▶</Text></View>:null}
   </View>}
  />
 </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},topBar:{height:56,paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 wordmark:{color:"#FFFFFF",fontSize:19,fontWeight:"900",letterSpacing:2.5},topActions:{flexDirection:"row",gap:9},
 topButton:{width:35,height:35,borderRadius:11,backgroundColor:"#151E30",borderWidth:1,borderColor:"#28344B",alignItems:"center",justifyContent:"center"},
 topButtonText:{color:"#D6CCFF",fontSize:18,fontWeight:"800"},list:{paddingBottom:28},profileHeader:{flexDirection:"row",alignItems:"center",gap:17,paddingHorizontal:18,paddingTop:12,paddingBottom:18},
 avatar:{width:82,height:82,borderRadius:41,backgroundColor:"#35265F",borderWidth:2,borderColor:"#8B5CF6",alignItems:"center",justifyContent:"center"},
 avatarInitial:{color:"#FFFFFF",fontSize:31,fontWeight:"900"},identity:{flex:1},displayName:{color:"#FFFFFF",fontSize:18,fontWeight:"900"},handle:{color:"#A78BFA",fontSize:11,marginTop:3},
 bio:{color:"#C5CBD7",fontSize:11,lineHeight:17,marginTop:7},stats:{flexDirection:"row",justifyContent:"space-around",paddingVertical:13,borderTopWidth:1,borderBottomWidth:1,borderColor:"#1F293B",marginHorizontal:18},
 stat:{alignItems:"center",minWidth:60},statNumber:{color:"#FFFFFF",fontSize:17,fontWeight:"900"},statLabel:{color:"#929BB2",fontSize:10,marginTop:3},
 actions:{flexDirection:"row",gap:9,paddingHorizontal:18,paddingTop:14},editButton:{flex:1,backgroundColor:"#6D4AFF",borderRadius:11,paddingVertical:11,alignItems:"center"},editText:{color:"#FFFFFF",fontSize:11,fontWeight:"900"},
 secondaryButton:{flex:1,backgroundColor:"#17142A",borderColor:"#49377C",borderWidth:1,borderRadius:11,paddingVertical:11,alignItems:"center"},secondaryText:{color:"#D6CCFF",fontSize:11,fontWeight:"800"},
 quickLinks:{flexDirection:"row",gap:9,paddingHorizontal:18,paddingTop:14},quickLink:{flex:1,backgroundColor:"#111827",borderWidth:1,borderColor:"#202A3D",borderRadius:12,paddingVertical:10,alignItems:"center"},
 quickIcon:{color:"#C4B5FD",fontSize:16},quickText:{color:"#AEB7C8",fontSize:9,fontWeight:"800",marginTop:4},
 postsHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingHorizontal:18,paddingTop:23,paddingBottom:10},postsTitle:{color:"#FFFFFF",fontSize:14,fontWeight:"900"},postsCount:{color:"#77839B",fontSize:10},
 gridRow:{gap:3,paddingHorizontal:3,marginBottom:3},tile:{width:"32.9%",height:142,backgroundColor:"#151E30",borderRadius:4,overflow:"hidden"},tileImage:{width:"100%",height:"100%"},
 videoTile:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#17152D"},play:{color:"#C4B5FD",fontSize:24},videoLabel:{color:"#9A8AD4",fontSize:8,fontWeight:"900",letterSpacing:1,marginTop:4},
 videoBadge:{position:"absolute",top:6,right:6,backgroundColor:"rgba(5,7,13,.72)",borderRadius:7,paddingHorizontal:6,paddingVertical:3},videoBadgeText:{color:"#FFFFFF",fontSize:9},
 empty:{alignItems:"center",paddingHorizontal:35,paddingTop:42},emptyIcon:{color:"#A78BFA",fontSize:34},emptyTitle:{color:"#FFFFFF",fontSize:15,fontWeight:"900",marginTop:10},emptyCopy:{color:"#929BB2",fontSize:11,textAlign:"center",lineHeight:17,marginTop:5},
 createButton:{backgroundColor:"#6D4AFF",borderRadius:10,paddingHorizontal:17,paddingVertical:11,marginTop:15},createText:{color:"#FFFFFF",fontSize:11,fontWeight:"900"},
 center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:10},muted:{color:"#929BB2",fontSize:12}
});