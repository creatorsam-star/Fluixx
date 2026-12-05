import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { getCreatorSettings, saveCreatorSettings } from "../lib/content";
import { supabase } from "../lib/supabase";

export default function CreatorScreen() {
  const [category,setCategory]=useState("general");
  const [website,setWebsite]=useState("");
  const [posts,setPosts]=useState(0);
  const [likes,setLikes]=useState(0);
  const [comments,setComments]=useState(0);
  const [impressions,setImpressions]=useState(0);
  const [shares,setShares]=useState(0);
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(true);

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError) throw userError;
      if(!user) throw new Error("Sign in to open creator tools.");
      const [{data:ownedPosts,error:postsError},settings,p]=await Promise.all([
        supabase.from("posts").select("id").eq("author_id",user.id),
        getCreatorSettings(),
        supabase.from("posts").select("id",{count:"exact",head:true}).eq("author_id",user.id)
      ]);
      if(postsError) throw postsError;
      const ids=(ownedPosts??[]).map(x=>x.id);
      const [l,c,metricRows]=await Promise.all([
        ids.length ? supabase.from("post_likes").select("post_id",{count:"exact",head:true}).in("post_id",ids) : Promise.resolve({count:0,error:null}),
        ids.length ? supabase.from("post_comments").select("id",{count:"exact",head:true}).in("post_id",ids) : Promise.resolve({count:0,error:null}),
        supabase.from("creator_daily_metrics").select("impressions,shares,likes,comments,post_count").eq("author_id",user.id).gte("metric_date",new Date(Date.now()-29*86400000).toISOString().slice(0,10))
      ]);
      if(l.error) throw l.error;
      if(c.error) throw c.error;
      if(metricRows.error) throw metricRows.error;
      const totals=(metricRows.data??[]).reduce((a,row)=>({impressions:a.impressions+Number(row.impressions),shares:a.shares+Number(row.shares)}),{impressions:0,shares:0});
      setCategory(settings?.category??"general");setWebsite(settings?.website_url??"");
      setPosts(p.count??0);setLikes(l.count??0);setComments(c.count??0);
      setImpressions(totals.impressions);setShares(totals.shares);
    }catch(e){Alert.alert("Creator tools unavailable",e instanceof Error?e.message:"Please try again.");}
    finally{setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  async function save(){
    setSaving(true);
    try{await saveCreatorSettings(category,website);Alert.alert("Creator profile saved","Your creator settings have been updated.");}
    catch(e){Alert.alert("Could not save",e instanceof Error?e.message:"Please try again.");}
    finally{setSaving(false);}
  }

  if(loading)return <View style={s.center}><ActivityIndicator color="#A78BFA"/><Text style={s.hint}>Loading creator tools…</Text></View>;
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <Text style={s.title}>Creator Studio</Text>
    <Text style={s.subtitle}>Your early creator workspace</Text>
    <View style={s.stats}>
      <View style={s.stat}><Text style={s.number}>{posts}</Text><Text style={s.label}>Posts</Text></View>
      <View style={s.stat}><Text style={s.number}>{likes}</Text><Text style={s.label}>Likes</Text></View>
      <View style={s.stat}><Text style={s.number}>{comments}</Text><Text style={s.label}>Comments</Text></View>
      <View style={s.stat}><Text style={s.number}>{impressions}</Text><Text style={s.label}>Impressions · 30d</Text></View>
      <View style={s.stat}><Text style={s.number}>{shares}</Text><Text style={s.label}>Shares · 30d</Text></View>
    </View>
    <Text style={s.section}>Creator profile</Text>
    <Text style={s.hint}>Choose the category people should associate with your content.</Text>
    <TextInput value={category} onChangeText={setCategory} placeholder="Category (e.g. comedy, music, education)" placeholderTextColor="#778098" style={s.input} maxLength={40}/>
    <TextInput value={website} onChangeText={setWebsite} placeholder="Website URL (optional)" placeholderTextColor="#778098" style={s.input} autoCapitalize="none" keyboardType="url" maxLength={300}/>
    <Pressable style={[s.button,saving&&s.disabled]} disabled={saving} onPress={()=>void save()}><Text style={s.buttonText}>{saving?"Saving…":"Save creator profile"}</Text></Pressable>
    <View style={s.notice}><Text style={s.noticeTitle}>Creator monetisation</Text><Text style={s.hint}>Creator analytics now track post counts, likes, comments, impressions and shares. Impression and share totals cover the last 30 days. FLUIXX will not pay creators for views, likes or followers at launch. No cash-out or withdrawal feature is active.</Text></View>
  </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:22,paddingTop:34,paddingBottom:40},
 center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:12},
 title:{color:"white",fontSize:28,fontWeight:"900"},subtitle:{color:"#9099B0",fontSize:12,marginTop:5},
 stats:{flexDirection:"row",flexWrap:"wrap",rowGap:18,justifyContent:"space-between",backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:16,padding:18,marginTop:24},
 stat:{alignItems:"center",width:"33.33%"},number:{color:"white",fontSize:22,fontWeight:"900"},label:{color:"#929CB2",fontSize:10,marginTop:5},
 section:{color:"white",fontSize:17,fontWeight:"800",marginTop:28},hint:{color:"#929CB2",fontSize:11,lineHeight:17,marginTop:7},
 input:{backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"white",padding:14,marginTop:14,fontSize:13},
 button:{backgroundColor:"#6D4AFF",borderRadius:13,padding:15,alignItems:"center",marginTop:16},buttonText:{color:"white",fontWeight:"800"},disabled:{opacity:.5},
 notice:{backgroundColor:"#17152B",borderRadius:15,padding:16,marginTop:28},noticeTitle:{color:"#D6CCFF",fontWeight:"900",fontSize:13}
});
