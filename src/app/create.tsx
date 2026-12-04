import { StyleSheet, Text, View } from "react-native";
export default function CreateScreen() {
  return <View style={s.screen}><Text style={s.title}>Create</Text><Text style={s.copy}>Your next post starts here.</Text><View style={s.card}><Text style={s.plus}>＋</Text><Text style={s.cardTitle}>Create a post</Text><Text style={s.copy}>Photo and video capture and uploads will be added in the Media stage.</Text></View></View>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14",padding:24,paddingTop:38},title:{color:"white",fontSize:28,fontWeight:"900"},copy:{color:"#9099B0",fontSize:13,marginTop:8,lineHeight:19},card:{marginTop:35,minHeight:230,borderRadius:22,borderWidth:1,borderColor:"#514080",backgroundColor:"#17142A",alignItems:"center",justifyContent:"center",padding:25},plus:{color:"#C4B5FD",fontSize:45},cardTitle:{color:"white",fontWeight:"800",fontSize:18,marginTop:10}});
