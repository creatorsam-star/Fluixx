import { StyleSheet, Text, View } from "react-native";
export default function InboxScreen() {
  return <View style={s.screen}><Text style={s.title}>Inbox</Text><Text style={s.copy}>Your conversations will live here.</Text><View style={s.empty}><Text style={s.symbol}>✉</Text><Text style={s.heading}>No messages yet</Text><Text style={s.copy}>When messaging is built, your chats will appear here.</Text></View></View>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14",padding:24,paddingTop:38},title:{color:"white",fontSize:28,fontWeight:"900"},copy:{color:"#9099B0",fontSize:13,marginTop:8,lineHeight:19},empty:{flex:1,alignItems:"center",justifyContent:"center",paddingBottom:70},symbol:{fontSize:42,color:"#A78BFA"},heading:{color:"white",fontSize:18,fontWeight:"800",marginTop:16}});
