import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

const groups = [
  { title:"YOUR ACCOUNT", items:[
    ["Edit profile","Update your name, username and bio.","/edit-profile","✎"],
    ["Account & privacy","Download your data or manage account deletion.","/account-privacy","⌑"],
    ["Notifications","Choose and review your FLUIXX activity.","/notifications","♧"],
  ]},
  { title:"CONTENT & COMMUNITY", items:[
    ["Saved posts","Your private collection of photos and videos.","/saved","▣"],
    ["Close Friends","Manage who can see Close Friends Stories.","/close-friends","◉"],
    ["Creator Studio","View your creator performance and profile.","/creator","▤"],
  ]},
  { title:"SECURITY", items:[
    ["Encrypted devices","Review devices registered for encrypted messaging.","/e2ee-devices","◇"],
    ["Premium","View your FLUIXX Premium status and launch rewards.","/premium","✦"],
  ]},
];
export default function SettingsPrivacyScreen(){
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <View style={s.header}>
      <Pressable onPress={()=>router.back()} style={s.back}><Text style={s.backText}>‹</Text></Pressable>
      <View style={{flex:1}}><Text style={s.title}>Settings & privacy</Text><Text style={s.subtitle}>Make FLUIXX work the way you want.</Text></View>
    </View>
    <View style={s.hero}><Text style={s.heroIcon}>⚙</Text><View style={{flex:1}}><Text style={s.heroTitle}>Your space. Your rules.</Text><Text style={s.heroCopy}>Manage your account, privacy, content and security from one place.</Text></View></View>
    {groups.map(group=><View key={group.title} style={s.group}>
      <Text style={s.groupTitle}>{group.title}</Text>
      <View style={s.card}>{group.items.map(([title,desc,path,icon],i)=><Pressable key={title} onPress={()=>router.push(path as any)} style={[s.row,i>0&&s.divider]}>
        <View style={s.iconBox}><Text style={s.icon}>{icon}</Text></View>
        <View style={{flex:1}}><Text style={s.rowTitle}>{title}</Text><Text style={s.rowCopy}>{desc}</Text></View>
        <Text style={s.chevron}>›</Text>
      </Pressable>)}</View>
    </View>)}
    <Text style={s.footer}>FLUIXX · Connect. Create. Share. Experience.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#080B14"},content:{padding:18,paddingTop:30,paddingBottom:45},
 header:{flexDirection:"row",alignItems:"center",gap:13,marginBottom:20},
 back:{width:38,height:38,borderRadius:12,backgroundColor:"#151E30",alignItems:"center",justifyContent:"center"},
 backText:{color:"#fff",fontSize:28,marginTop:-3},title:{color:"#fff",fontSize:22,fontWeight:"900"},subtitle:{color:"#929BB2",fontSize:11,marginTop:4},
 hero:{flexDirection:"row",alignItems:"center",gap:14,padding:17,backgroundColor:"#17142A",borderWidth:1,borderColor:"#49377C",borderRadius:18},
 heroIcon:{fontSize:30,color:"#C4B5FD"},heroTitle:{color:"#fff",fontSize:14,fontWeight:"900"},heroCopy:{color:"#A9A2C7",fontSize:11,lineHeight:17,marginTop:4},
 group:{marginTop:25},groupTitle:{color:"#A78BFA",fontSize:9,fontWeight:"900",letterSpacing:1.7,marginBottom:9,marginLeft:3},
 card:{backgroundColor:"#111827",borderColor:"#202A3D",borderWidth:1,borderRadius:16,paddingHorizontal:13},
 row:{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:14},
 divider:{borderTopWidth:1,borderTopColor:"#222D42"},
 iconBox:{width:36,height:36,borderRadius:11,backgroundColor:"#1B2340",alignItems:"center",justifyContent:"center"},
 icon:{color:"#C4B5FD",fontSize:17},rowTitle:{color:"#F3F4F6",fontSize:12,fontWeight:"800"},rowCopy:{color:"#8994AA",fontSize:10,lineHeight:15,marginTop:3},
 chevron:{color:"#7F8AA2",fontSize:22,paddingLeft:4},footer:{color:"#667085",fontSize:9,textAlign:"center",marginTop:30}
});