import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

const actions=[
  {title:"Notifications",copy:"Likes, comments, follows and other updates.",path:"/notifications",icon:"♡"},
  {title:"Messages & calls",copy:"Private conversations, follow requests and calls.",path:"/inbox",icon:"✉"},
  {title:"Followers & following",copy:"See the people connected to your account.",path:"/connections",icon:"◎"},
  {title:"Creator activity",copy:"Review your content performance and insights.",path:"/creator",icon:"▥"},
];
export default function ActivityCentreScreen(){
 return <ScrollView style={s.screen} contentContainerStyle={s.content}>
  <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Text style={s.backText}>‹</Text></Pressable><View><Text style={s.title}>Activity centre</Text><Text style={s.subtitle}>Everything happening around your account.</Text></View></View>
  <View style={s.banner}><Text style={s.bannerIcon}>✦</Text><Text style={s.bannerTitle}>Stay in the loop</Text><Text style={s.bannerCopy}>Your notifications, conversations and creator updates are gathered here.</Text></View>
  {actions.map(item=><Pressable key={item.title} style={s.row} onPress={()=>router.push(item.path as any)}><View style={s.iconBox}><Text style={s.icon}>{item.icon}</Text></View><View style={{flex:1}}><Text style={s.rowTitle}>{item.title}</Text><Text style={s.rowCopy}>{item.copy}</Text></View><Text style={s.chevron}>›</Text></Pressable>)}
 </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:18,paddingTop:30,paddingBottom:40},
 header:{flexDirection:"row",alignItems:"center",gap:13,marginBottom:22},back:{width:38,height:38,borderRadius:12,backgroundColor:"#151E30",alignItems:"center",justifyContent:"center"},backText:{color:"#fff",fontSize:28,marginTop:-3},
 title:{color:"#fff",fontSize:22,fontWeight:"900"},subtitle:{color:"#929BB2",fontSize:11,marginTop:4},
 banner:{backgroundColor:"#17142A",borderColor:"#49377C",borderWidth:1,borderRadius:18,padding:18,marginBottom:20},
 bannerIcon:{color:"#C4B5FD",fontSize:25},bannerTitle:{color:"#fff",fontSize:16,fontWeight:"900",marginTop:8},bannerCopy:{color:"#A9A2C7",fontSize:11,lineHeight:17,marginTop:5},
 row:{flexDirection:"row",alignItems:"center",gap:13,backgroundColor:"#111827",borderColor:"#202A3D",borderWidth:1,borderRadius:15,padding:14,marginBottom:9},
 iconBox:{width:40,height:40,borderRadius:12,backgroundColor:"#1B2340",alignItems:"center",justifyContent:"center"},icon:{color:"#C4B5FD",fontSize:19},
 rowTitle:{color:"#F3F4F6",fontSize:13,fontWeight:"800"},rowCopy:{color:"#8994AA",fontSize:10,lineHeight:15,marginTop:4},chevron:{color:"#7F8AA2",fontSize:22}
});