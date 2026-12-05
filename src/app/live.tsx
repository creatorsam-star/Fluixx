import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, router, Stack } from "expo-router";
import { supabase } from "../lib/supabase";

type LiveRoom = {id:string;host_id:string;title:string;started_at:string|null;created_at:string};
export default function LiveDiscoveryScreen(){
 const [rooms,setRooms]=useState<LiveRoom[]>([]);
 const [loading,setLoading]=useState(true);
 const load=useCallback(async()=>{
  setLoading(true);
  try{
   const {data,error}=await supabase.from("live_rooms").select("id,host_id,title,started_at,created_at").eq("status","live").order("started_at",{ascending:false}).limit(50);
   if(error)throw error;
   setRooms(data??[]);
  }catch(e){Alert.alert("Live rooms unavailable",e instanceof Error?e.message:"Please try again.");}
  finally{setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{void load();const channel=supabase.channel("live-discovery").on("postgres_changes",{event:"*",schema:"public",table:"live_rooms"},()=>{void load();}).subscribe();return()=>{void supabase.removeChannel(channel);};},[load]));
 async function join(room:LiveRoom){
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||!user)throw new Error("Sign in to watch live broadcasts.");
   if(user.id!==room.host_id){
    const {error}=await supabase.from("live_room_members").upsert({room_id:room.id,user_id:user.id,role:"viewer",left_at:null},{onConflict:"room_id,user_id"});
    if(error)throw error;
   }
   router.push({pathname:"/livekit/[type]/[id]",params:{type:"live",id:room.id,media:"video"}});
  }catch(e){Alert.alert("Could not join live",e instanceof Error?e.message:"Please try again.");}
 }
 return <View style={s.screen}>
  <Stack.Screen options={{title:"Live on FLUIXX",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff",headerRight:()=> <Pressable onPress={()=>router.push("/go-live")}><Text style={s.create}>Go Live</Text></Pressable>}}/>
  <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>void load()} tintColor="#A78BFA"/>}>
   <Text style={s.title}>Live broadcasts</Text><Text style={s.copy}>Join creators who are broadcasting right now.</Text>
   {loading?<ActivityIndicator color="#A78BFA" style={{marginTop:30}}/>:rooms.length===0?<View style={s.empty}><Text style={s.emptyTitle}>Nobody is live right now</Text><Text style={s.copy}>Start your own broadcast or check back soon.</Text><Pressable style={s.button} onPress={()=>router.push("/go-live")}><Text style={s.buttonText}>Start a live</Text></Pressable></View>:rooms.map(room=><Pressable key={room.id} style={s.card} onPress={()=>void join(room)}><View style={s.liveDot}/><View style={{flex:1}}><Text style={s.roomTitle}>{room.title}</Text><Text style={s.copy}>Live now · Started {room.started_at?new Date(room.started_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}):"recently"}</Text></View><Text style={s.join}>Join ›</Text></Pressable>)}
  </ScrollView>
 </View>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14"},content:{padding:20,paddingBottom:40},title:{color:"white",fontSize:25,fontWeight:"900"},copy:{color:"#919BB1",fontSize:12,lineHeight:18,marginTop:6},create:{color:"#C4B5FD",fontWeight:"800",paddingRight:8},empty:{marginTop:28,backgroundColor:"#111827",borderRadius:16,padding:22,alignItems:"center"},emptyTitle:{color:"white",fontWeight:"900",fontSize:16},button:{backgroundColor:"#704CFF",padding:13,borderRadius:11,marginTop:18},buttonText:{color:"white",fontWeight:"800"},card:{flexDirection:"row",alignItems:"center",gap:12,padding:15,backgroundColor:"#111827",borderWidth:1,borderColor:"#253047",borderRadius:14,marginTop:12},liveDot:{width:10,height:10,borderRadius:5,backgroundColor:"#FB476A"},roomTitle:{color:"white",fontSize:14,fontWeight:"800"},join:{color:"#C4B5FD",fontWeight:"900"}});
