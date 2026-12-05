import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack } from "expo-router";
import { supabase } from "../lib/supabase";

export default function GoLiveScreen(){
 const [title,setTitle]=useState("");
 const [busy,setBusy]=useState(false);
 async function start(){
  if(!title.trim()||busy)return;
  setBusy(true);
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||!user)throw new Error("Sign in before starting a live broadcast.");
   const {data:room,error}=await supabase.from("live_rooms").insert({host_id:user.id,title:title.trim(),status:"scheduled"}).select("id").single();
   if(error)throw error;
   const {error:updateError}=await supabase.from("live_rooms").update({status:"live",started_at:new Date().toISOString()}).eq("id",room.id);
   if(updateError)throw updateError;
   router.replace({pathname:"/livekit/[type]/[id]",params:{type:"live",id:room.id,media:"video"}});
  }catch(e){Alert.alert("Could not start live",e instanceof Error?e.message:"Please try again.");}
  finally{setBusy(false);}
 }
 return <View style={s.screen}>
  <Stack.Screen options={{title:"Start a live broadcast",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff"}}/>
  <Text style={s.title}>Go Live on FLUIXX</Text>
  <Text style={s.copy}>Start a real-time broadcast. Your camera and microphone will be shared with people who join.</Text>
  <TextInput value={title} onChangeText={setTitle} maxLength={120} placeholder="What is your live about?" placeholderTextColor="#778198" style={s.input}/>
  <Pressable onPress={()=>void start()} disabled={!title.trim()||busy} style={[s.button,(!title.trim()||busy)&&{opacity:.5}]}><Text style={s.buttonText}>{busy?"Starting…":"Start broadcast"}</Text></Pressable>
  <Text style={s.note}>Live media requires configured LiveKit server secrets. The app will show a setup error until the media server is connected.</Text>
 </View>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14",padding:22,paddingTop:36},title:{color:"white",fontSize:26,fontWeight:"900"},copy:{color:"#9AA5BA",fontSize:13,lineHeight:20,marginTop:10},input:{marginTop:24,backgroundColor:"#151E30",borderRadius:12,padding:15,color:"white"},button:{marginTop:16,backgroundColor:"#704CFF",padding:16,borderRadius:12,alignItems:"center"},buttonText:{color:"white",fontWeight:"900"},note:{color:"#7E8AA3",fontSize:11,lineHeight:17,marginTop:18}});
