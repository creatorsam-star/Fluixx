import { StyleSheet, Text, View } from "react-native";
export default function DiscoverScreen() {
  return <View style={s.screen}><Text style={s.title}>Discover</Text><Text style={s.copy}>Find creators, topics and videos you love.</Text><View style={s.box}><Text style={s.boxTitle}>Discovery is coming</Text><Text style={s.copy}>Search and recommendations will be connected in a later stage.</Text></View></View>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14",padding:24,paddingTop:38},title:{color:"white",fontSize:28,fontWeight:"900"},copy:{color:"#9099B0",fontSize:13,marginTop:8},box:{marginTop:30,padding:22,backgroundColor:"#111827",borderRadius:18,borderWidth:1,borderColor:"#202A3D"},boxTitle:{color:"#C4B5FD",fontSize:17,fontWeight:"800",marginBottom:8}});
