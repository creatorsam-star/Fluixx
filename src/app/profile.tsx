import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function ProfileScreen() {
  return (
    <View style={s.screen}>
      <View style={s.avatar}><Text style={s.initial}>F</Text></View>
      <Text style={s.title}>Your FLUIXX profile</Text>
      <Text style={s.handle}>Your username starts here</Text>
      <Text style={s.copy}>Create an account to reserve your username, build your profile, and connect with people.</Text>
      <Pressable style={s.button} onPress={() => router.push("/auth")}>
        <Text style={s.buttonText}>Sign in or create account</Text>
      </Pressable>
      <View style={s.stats}>
        <View><Text style={s.number}>0</Text><Text style={s.label}>Following</Text></View>
        <View><Text style={s.number}>0</Text><Text style={s.label}>Followers</Text></View>
        <View><Text style={s.number}>0</Text><Text style={s.label}>Likes</Text></View>
      </View>
      <Text style={s.note}>Accounts are not live until a dedicated FLUIXX backend is connected.</Text>
    </View>
  );
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14",alignItems:"center",padding:24,paddingTop:55},
  avatar:{width:92,height:92,borderRadius:46,backgroundColor:"#6D4AFF",alignItems:"center",justifyContent:"center"},
  initial:{color:"white",fontSize:38,fontWeight:"900"},
  title:{color:"white",fontSize:23,fontWeight:"900",marginTop:17},
  handle:{color:"#B9A8FF",fontSize:13,marginTop:5},
  copy:{color:"#9099B0",fontSize:13,marginTop:10,textAlign:"center",lineHeight:20},
  button:{backgroundColor:"#6D4AFF",borderRadius:13,paddingVertical:14,paddingHorizontal:22,marginTop:22},
  buttonText:{color:"#fff",fontWeight:"800",fontSize:13},
  stats:{flexDirection:"row",justifyContent:"space-around",width:"100%",marginTop:34,padding:20,backgroundColor:"#111827",borderRadius:18},
  number:{color:"white",fontSize:19,fontWeight:"900",textAlign:"center"},
  label:{color:"#9099B0",fontSize:10,marginTop:5},
  note:{color:"#69748D",fontSize:11,marginTop:25,textAlign:"center",lineHeight:17}
});