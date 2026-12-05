import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect, router } from "expo-router";
import { supabase } from "../lib/supabase";

type Report = { id:string; reporter_id:string; reported_user_id:string; reason:string; details:string; status:"open"|"reviewing"|"actioned"|"dismissed"; created_at:string; moderator_note:string; reporter?:string; reported?:string; };

export default function ModerationScreen() {
  const [reports,setReports]=useState<Report[]>([]);
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const load=useCallback(async()=>{
    try {
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError) throw authError;
      if(user?.app_metadata?.role!=="moderator"){Alert.alert("Staff access only","This area is available to authorised FLUIXX moderators.");router.back();return;}
      const {data,error}=await supabase.from("user_reports").select("id,reporter_id,reported_user_id,reason,details,status,created_at,moderator_note").order("created_at",{ascending:false}).limit(100);
      if(error) throw error;
      const ids=[...new Set((data??[]).flatMap(row=>[row.reporter_id,row.reported_user_id]))];
      const {data:profiles,error:profileError}=ids.length?await supabase.from("profiles").select("id,username").in("id",ids):{data:[],error:null};
      if(profileError) throw profileError;
      const names=new Map((profiles??[]).map(row=>[row.id,row.username]));
      setReports((data??[]).map(row=>({...row,reporter:names.get(row.reporter_id)??"unknown",reported:names.get(row.reported_user_id)??"unknown"})) as Report[]);
      setNotes(Object.fromEntries((data??[]).map(row=>[row.id,row.moderator_note??""])));
    } catch(error){Alert.alert("Moderation queue unavailable",error instanceof Error?error.message:"Please try again.");}
    finally{setLoading(false);setRefreshing(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));
  async function updateReport(report:Report,status:Report["status"]){
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError) throw authError;
      if(!user||user.app_metadata?.role!=="moderator") throw new Error("Moderator access required.");
      const {error}=await supabase.from("user_reports").update({status,moderator_note:(notes[report.id]??"").trim().slice(0,1000),reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",report.id);
      if(error) throw error;
      await load();
    }catch(error){Alert.alert("Could not update report",error instanceof Error?error.message:"Please try again.");}
  }
  if(loading)return <View style={s.center}><ActivityIndicator color="#A78BFA"/><Text style={s.muted}>Loading moderation queue…</Text></View>;
  return <View style={s.screen}>
    <Text style={s.title}>Moderation queue</Text><Text style={s.subtitle}>Private reports • review decisions are audited</Text>
    <FlatList data={reports} keyExtractor={item=>item.id} refreshControl={<RefreshControl refreshing={refreshing} tintColor="#A78BFA" onRefresh={()=>{setRefreshing(true);void load();}}/>}
      ListEmptyComponent={<Text style={s.empty}>No reports to review.</Text>}
      renderItem={({item})=><View style={s.card}>
        <View style={s.top}><Text style={s.reason}>{item.reason.replaceAll("_"," ")}</Text><Text style={s.status}>{item.status.toUpperCase()}</Text></View>
        <Text style={s.copy}>Reported account: @{item.reported} • Reporter: @{item.reporter}</Text>
        {item.details?<Text style={s.details}>{item.details}</Text>:null}
        <TextInput value={notes[item.id]??""} onChangeText={value=>setNotes(old=>({...old,[item.id]:value}))} placeholder="Private moderator note" placeholderTextColor="#778098" multiline maxLength={1000} style={s.input}/>
        <View style={s.actions}>
          <Pressable style={s.secondary} onPress={()=>void updateReport(item,"reviewing")}><Text style={s.actionText}>Reviewing</Text></Pressable>
          <Pressable style={s.action} onPress={()=>void updateReport(item,"actioned")}><Text style={s.actionText}>Action taken</Text></Pressable>
          <Pressable style={s.dismiss} onPress={()=>void updateReport(item,"dismissed")}><Text style={s.actionText}>Dismiss</Text></Pressable>
        </View>
      </View>}/>
  </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14",padding:18,paddingTop:28},center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:10},
 title:{color:"#fff",fontSize:24,fontWeight:"900"},subtitle:{color:"#929CB2",fontSize:11,marginTop:5,marginBottom:18},
 card:{backgroundColor:"#111827",borderWidth:1,borderColor:"#303A50",borderRadius:14,padding:14,marginBottom:12},top:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
 reason:{color:"#fff",fontSize:14,fontWeight:"800",textTransform:"capitalize"},status:{color:"#C4B5FD",fontSize:9,fontWeight:"900"},
 copy:{color:"#AAB3C6",fontSize:10,marginTop:8},details:{color:"#E5E7EB",fontSize:12,lineHeight:18,marginTop:10},
 input:{backgroundColor:"#080B14",borderColor:"#303A50",borderWidth:1,borderRadius:10,color:"#fff",padding:10,minHeight:55,marginTop:12,textAlignVertical:"top",fontSize:11},
 actions:{flexDirection:"row",gap:6,marginTop:10},secondary:{flex:1,backgroundColor:"#303A50",padding:9,borderRadius:8,alignItems:"center"},
 action:{flex:1,backgroundColor:"#51418A",padding:9,borderRadius:8,alignItems:"center"},dismiss:{flex:1,backgroundColor:"#7F1D1D",padding:9,borderRadius:8,alignItems:"center"},
 actionText:{color:"#fff",fontSize:10,fontWeight:"800"},muted:{color:"#929CB2",fontSize:12},empty:{color:"#929CB2",textAlign:"center",marginTop:70,fontSize:13}
});
