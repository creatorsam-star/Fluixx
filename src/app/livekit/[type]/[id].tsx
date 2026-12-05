import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { AudioSession, LiveKitRoom, VideoTrack, isTrackReference, useTracks } from "@livekit/react-native";
import { Room, Track } from "livekit-client";
import { supabase } from "../../../lib/supabase";

type TokenPayload = { token: string; server_url: string; room: string; can_publish: boolean; expires_in: number };

function RoomControls({ room, canPublish, videoEnabled, resourceType, resourceId }: { room: Room; canPublish: boolean; videoEnabled: boolean; resourceType: string; resourceId: string }) {
  const [mic, setMic] = useState(canPublish);
  const [camera, setCamera] = useState(videoEnabled && canPublish);
  async function leave() {
    try {
      await room.disconnect();
      if (resourceType === "call") await supabase.from("call_sessions").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",resourceId).in("status",["ringing","accepted"]);
      else if (canPublish) await supabase.from("live_rooms").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",resourceId).eq("status","live");
      else await supabase.from("live_room_members").update({left_at:new Date().toISOString()}).eq("room_id",resourceId);
    } finally { router.back(); }
  }
  async function toggleMic() {
    if (!canPublish) return;
    try { await room.localParticipant.setMicrophoneEnabled(!mic); setMic(!mic); }
    catch (e) { Alert.alert("Microphone unavailable", e instanceof Error ? e.message : "Try again."); }
  }
  async function toggleCamera() {
    if (!canPublish) return;
    try { await room.localParticipant.setCameraEnabled(!camera); setCamera(!camera); }
    catch (e) { Alert.alert("Camera unavailable", e instanceof Error ? e.message : "Try again."); }
  }
  return <View style={s.controls}>
    {canPublish && <Pressable style={s.control} onPress={() => void toggleMic()}><Text style={s.controlText}>{mic ? "Mute" : "Unmute"}</Text></Pressable>}
    {videoEnabled && canPublish && <Pressable style={s.control} onPress={() => void toggleCamera()}><Text style={s.controlText}>{camera ? "Camera off" : "Camera on"}</Text></Pressable>}
    <Pressable style={s.end} onPress={() => void leave()}><Text style={s.controlText}>{resourceType === "live" && canPublish ? "End live" : "Leave"}</Text></Pressable>
  </View>;
}

function Participants() {
  const tracks = useTracks([Track.Source.Camera]);
  return <FlatList style={{flex:1}} contentContainerStyle={s.trackList} data={tracks}
    keyExtractor={(item:any,index)=>item.publication?.trackSid ?? item.participant.identity + index}
    ListEmptyComponent={<Text style={s.waiting}>Waiting for participants…</Text>}
    renderItem={({item}:any)=>isTrackReference(item)
      ? <VideoTrack trackRef={item} style={s.video}/>
      : <View style={s.placeholder}><Text style={s.waiting}>Camera off</Text></View>}/>
}

function ConnectedRoom({ token, videoEnabled, canPublish, serverUrl, resourceType, resourceId }: {token:string;videoEnabled:boolean;canPublish:boolean;serverUrl:string;resourceType:string;resourceId:string}) {
  const [room] = useState(() => new Room());
  useEffect(()=>{void AudioSession.startAudioSession();return()=>{void AudioSession.stopAudioSession();};},[]);
  return <LiveKitRoom room={room} serverUrl={serverUrl} token={token} connect={true} audio={canPublish} video={videoEnabled&&canPublish}
    options={{adaptiveStream:{pixelDensity:"screen"}}}>
    <Participants/>
    <RoomControls room={room} canPublish={canPublish} videoEnabled={videoEnabled} resourceType={resourceType} resourceId={resourceId}/>
  </LiveKitRoom>;
}

export default function LiveKitRoomScreen() {
  const { type, id, media } = useLocalSearchParams<{type:string;id:string;media?:string}>();
  const [data,setData]=useState<TokenPayload|null>(null);
  const [error,setError]=useState("");
  const videoEnabled=media!=="audio";
  useEffect(()=>{
    let active=true;
    (async()=>{
      try{
        if(!id || (type!=="call" && type!=="live")) throw new Error("Invalid room link.");
        const {data:result,error:invokeError}=await supabase.functions.invoke("livekit-token",{body:{resource_type:type,resource_id:id}});
        if(invokeError) throw invokeError;
        if(!result?.token || !result?.server_url) throw new Error(result?.error ?? "Media service did not return a room token.");
        if(active) setData(result as TokenPayload);
      }catch(e){if(active)setError(e instanceof Error?e.message:"Could not join room.");}
    })();
    return()=>{active=false;};
  },[id,type]);
  return <View style={s.screen}>
    <Stack.Screen options={{title:type==="live"?"FLUIXX Live":"FLUIXX Call",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff"}}/>
    {!data&&!error?<ActivityIndicator color="#A78BFA" style={{flex:1}}/>:error?<View style={s.errorBox}><Text style={s.errorTitle}>Could not connect</Text><Text style={s.error}>{error}</Text><Pressable style={s.end} onPress={()=>router.back()}><Text style={s.controlText}>Go back</Text></Pressable></View>
      :data?<ConnectedRoom token={data.token} serverUrl={data.server_url} canPublish={data.can_publish} videoEnabled={videoEnabled} resourceType={type} resourceId={id}/>:null}
  </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},trackList:{padding:12,gap:10},video:{height:330,width:"100%",backgroundColor:"#111827",borderRadius:16},placeholder:{height:170,backgroundColor:"#111827",borderRadius:16,alignItems:"center",justifyContent:"center"},waiting:{color:"#AAB3C7",textAlign:"center",padding:20},controls:{flexDirection:"row",justifyContent:"center",gap:12,padding:18,borderTopWidth:1,borderTopColor:"#263047"},control:{backgroundColor:"#252D42",padding:14,borderRadius:12},controlText:{color:"white",fontWeight:"800"},end:{backgroundColor:"#B42345",padding:14,borderRadius:12},errorBox:{flex:1,alignItems:"center",justifyContent:"center",padding:24,gap:12},errorTitle:{color:"white",fontSize:20,fontWeight:"900"},error:{color:"#FCA5A5",textAlign:"center"}
});
