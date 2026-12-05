import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { getCreatorSettings, saveCreatorSettings } from "../lib/content";
import { supabase } from "../lib/supabase";

type DailyMetric = { metric_date: string; impressions: number; shares: number; likes: number; comments: number; post_count: number };
const DAY = 86400000;
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const compact = (n: number) => n >= 1000000 ? (n / 1000000).toFixed(1) + "M" : n >= 1000 ? (n / 1000).toFixed(1) + "K" : String(n);

function MiniBarChart({ title, subtitle, values, color = "#9B83FF" }: { title: string; subtitle: string; values: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(1, ...values.map(x => x.value));
  return <View style={s.chartCard}>
    <Text style={s.chartTitle}>{title}</Text><Text style={s.chartSubtitle}>{subtitle}</Text>
    <View style={s.chartBars}>{values.map((item, i) => <View key={item.label + i} style={s.barColumn}>
      <Text style={s.barValue}>{item.value ? compact(item.value) : "0"}</Text>
      <View style={s.barTrack}><View style={[s.barFill, { height: Math.max(item.value ? 5 : 2, item.value / max * 112), backgroundColor: color }]} /></View>
      <Text style={s.barLabel}>{item.label}</Text>
    </View>)}</View>
  </View>;
}

export default function CreatorScreen() {
  const [category,setCategory]=useState("general");
  const [website,setWebsite]=useState("");
  const [posts,setPosts]=useState(0);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [metrics,setMetrics]=useState<DailyMetric[]>([]);
  const [followerCount,setFollowerCount]=useState(0);

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError) throw userError;
      if(!user) throw new Error("Sign in to open creator tools.");
      const [settingsResult, postsResult, metricsResult, followersResult]=await Promise.all([
        getCreatorSettings(),
        supabase.from("posts").select("id",{count:"exact",head:true}).eq("author_id",user.id),
        supabase.from("creator_daily_metrics").select("metric_date,impressions,shares,likes,comments,post_count").eq("author_id",user.id).gte("metric_date",dateKey(new Date(Date.now()-29*DAY))).order("metric_date",{ascending:true}),
        supabase.from("user_follows").select("follower_id",{count:"exact",head:true}).eq("following_id",user.id).eq("status","accepted")
      ]);
      if(postsResult.error) throw postsResult.error;
      if(metricsResult.error) throw metricsResult.error;
      if(followersResult.error) throw followersResult.error;
      setCategory(settingsResult?.category??"general");
      setWebsite(settingsResult?.website_url??"");
      setPosts(postsResult.count??0);
      setFollowerCount(followersResult.count??0);
      setMetrics((metricsResult.data??[]) as DailyMetric[]);
    }catch(e){Alert.alert("Creator tools unavailable",e instanceof Error?e.message:"Please try again.");}
    finally{setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  const analytics=useMemo(()=>{
    const today=dateKey(new Date());
    const last7=Array.from({length:7},(_,i)=>dateKey(new Date(Date.now()-(6-i)*DAY)));
    const byDate=new Map(metrics.map(row=>[row.metric_date,row]));
    const days=last7.map(key=>({key,row:byDate.get(key)}));
    const sum=(rows:DailyMetric[],field:keyof DailyMetric)=>rows.reduce((total,row)=>total+Number(row[field]??0),0);
    const rows7=metrics.filter(row=>row.metric_date>=last7[0]&&row.metric_date<=today);
    const rows30=metrics.filter(row=>row.metric_date>=dateKey(new Date(Date.now()-29*DAY))&&row.metric_date<=today);
    const totals=(rows:DailyMetric[])=>({impressions:sum(rows,"impressions"),likes:sum(rows,"likes"),comments:sum(rows,"comments"),shares:sum(rows,"shares"),posts:sum(rows,"post_count")});
    const a=totals(rows7), b=totals(rows30);
    const engagement7=a.impressions?((a.likes+a.comments+a.shares)/a.impressions)*100:0;
    const engagement30=b.impressions?((b.likes+b.comments+b.shares)/b.impressions)*100:0;
    const best=days.reduce((best,item)=>Math.max(best,Number(item.row?.impressions??0)),0);
    return {days,a,b,engagement7,engagement30,best};
  },[metrics]);

  async function save(){
    setSaving(true);
    try{await saveCreatorSettings(category,website);Alert.alert("Creator profile saved","Your creator settings have been updated.");}
    catch(e){Alert.alert("Could not save",e instanceof Error?e.message:"Please try again.");}
    finally{setSaving(false);}
  }

  if(loading)return <View style={s.center}><ActivityIndicator color="#A78BFA"/><Text style={s.hint}>Loading creator analytics…</Text></View>;
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <Text style={s.title}>Creator Studio</Text>
    <Text style={s.subtitle}>Performance overview · refreshed when this page opens</Text>
    <Text style={s.section}>Last 7 days</Text>
    <View style={s.stats}>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.a.impressions)}</Text><Text style={s.label}>Impressions</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.a.likes)}</Text><Text style={s.label}>Likes</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.a.comments)}</Text><Text style={s.label}>Comments</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.a.shares)}</Text><Text style={s.label}>Shares</Text></View>
      <View style={s.stat}><Text style={s.number}>{analytics.engagement7.toFixed(1)}%</Text><Text style={s.label}>Engagement · 7d</Text></View>
      <View style={s.stat}><Text style={s.number}>{followerCount}</Text><Text style={s.label}>Followers</Text></View>
    </View>
    <MiniBarChart title="Daily reach" subtitle="Post impressions by day · last 7 days" values={analytics.days.map(({key,row})=>({label:new Date(key+"T12:00:00").toLocaleDateString(undefined,{weekday:"short"}),value:Number(row?.impressions??0)}))}/>
    <MiniBarChart title="Daily engagement" subtitle="Likes, comments and shares · last 7 days" color="#42C6A5" values={analytics.days.map(({key,row})=>({label:new Date(key+"T12:00:00").toLocaleDateString(undefined,{weekday:"short"}),value:Number(row?.likes??0)+Number(row?.comments??0)+Number(row?.shares??0)}))}/>
    <Text style={s.section}>30-day performance</Text>
    <View style={s.stats}>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.b.impressions)}</Text><Text style={s.label}>Impressions</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.b.likes)}</Text><Text style={s.label}>Likes</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.b.comments)}</Text><Text style={s.label}>Comments</Text></View>
      <View style={s.stat}><Text style={s.number}>{compact(analytics.b.shares)}</Text><Text style={s.label}>Shares</Text></View>
      <View style={s.stat}><Text style={s.number}>{analytics.b.posts}</Text><Text style={s.label}>Posts published</Text></View>
      <View style={s.stat}><Text style={s.number}>{posts}</Text><Text style={s.label}>Total posts</Text></View>
    </View>
    <View style={s.insight}><Text style={s.insightTitle}>How to read your analytics</Text>
      <Text style={s.hint}>• Impressions count times your posts were shown in the FLUIXX feed; they are not unique viewers.{"\n"}• Engagement rate = (likes + comments + shares) ÷ impressions × 100.{"\n"}• Daily graphs use recorded database metrics. Empty days may mean no activity or no events recorded yet.{"\n"}• Video watch time, completion/retention, profile visits, audience demographics, traffic sources and per-video ranking are not yet collected, so they are not presented as measured data.</Text>
    </View>
    <Text style={s.section}>Creator profile</Text>
    <Text style={s.hint}>Choose the category people should associate with your content.</Text>
    <TextInput value={category} onChangeText={setCategory} placeholder="Category (e.g. comedy, music, education)" placeholderTextColor="#778098" style={s.input} maxLength={40}/>
    <TextInput value={website} onChangeText={setWebsite} placeholder="Website URL (optional)" placeholderTextColor="#778098" style={s.input} autoCapitalize="none" keyboardType="url" maxLength={300}/>
    <Pressable style={[s.button,saving&&s.disabled]} disabled={saving} onPress={()=>void save()}><Text style={s.buttonText}>{saving?"Saving…":"Save creator profile"}</Text></Pressable>
    <View style={s.notice}><Text style={s.noticeTitle}>Creator monetisation</Text><Text style={s.hint}>FLUIXX will not pay creators for views, likes or followers at launch. No cash-out or withdrawal feature is active.</Text></View>
  </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:20,paddingTop:32,paddingBottom:44},
 center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:12},
 title:{color:"white",fontSize:28,fontWeight:"900"},subtitle:{color:"#9099B0",fontSize:12,marginTop:5},
 section:{color:"white",fontSize:18,fontWeight:"900",marginTop:26,marginBottom:12},
 stats:{flexDirection:"row",flexWrap:"wrap",rowGap:18,justifyContent:"space-between",backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:16,padding:16},
 stat:{alignItems:"center",width:"33.33%"},number:{color:"white",fontSize:21,fontWeight:"900"},label:{color:"#929CB2",fontSize:10,marginTop:5,textAlign:"center"},
 chartCard:{backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:16,padding:16,marginTop:14},
 chartTitle:{color:"white",fontSize:15,fontWeight:"900"},chartSubtitle:{color:"#929CB2",fontSize:10,marginTop:4},
 chartBars:{height:165,flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",marginTop:16},
 barColumn:{flex:1,alignItems:"center",justifyContent:"flex-end",height:"100%"},
 barValue:{color:"#D7DCEE",fontSize:9,marginBottom:5},
 barTrack:{height:112,width:"54%",justifyContent:"flex-end",backgroundColor:"#20283A",borderRadius:6,overflow:"hidden"},
 barFill:{width:"100%",borderTopLeftRadius:6,borderTopRightRadius:6,minHeight:2},
 barLabel:{color:"#929CB2",fontSize:9,marginTop:7},
 insight:{backgroundColor:"#17152B",borderRadius:15,padding:16,marginTop:18},
 insightTitle:{color:"#D6CCFF",fontWeight:"900",fontSize:13,marginBottom:4},
 hint:{color:"#929CB2",fontSize:11,lineHeight:18,marginTop:7},
 input:{backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"white",padding:14,marginTop:14,fontSize:13},
 button:{backgroundColor:"#6D4AFF",borderRadius:13,padding:15,alignItems:"center",marginTop:16},buttonText:{color:"white",fontWeight:"800"},disabled:{opacity:.5},
 notice:{backgroundColor:"#17152B",borderRadius:15,padding:16,marginTop:28},noticeTitle:{color:"#D6CCFF",fontWeight:"900",fontSize:13}
});
