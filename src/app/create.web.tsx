import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

export default function WebFeatureNotice() {
  return (
    <View style={s.page}>
      <Text style={s.brand}>FLUIXX</Text>
      <Text style={s.title}>Create</Text>
      <Text style={s.copy}>Photo and video recording, trimming and publishing require native media APIs.</Text>
      <Text style={s.copy}>This feature uses native phone capabilities and is available in the FLUIXX Android app.</Text>
      <Pressable style={s.button} onPress={() => router.replace("/")}>
        <Text style={s.buttonText}>Back to FLUIXX</Text>
      </Pressable>
    </View>
  );
}
const s = StyleSheet.create({
 page:{flex:1,minHeight:"100%",backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",padding:28},
 brand:{color:"#B9A8FF",fontSize:13,fontWeight:"900",letterSpacing:4,marginBottom:24},
 title:{color:"#FFFFFF",fontSize:28,fontWeight:"900",textAlign:"center"},
 copy:{color:"#AAB3C7",fontSize:14,lineHeight:22,textAlign:"center",maxWidth:460,marginTop:14},
 button:{marginTop:28,backgroundColor:"#704EFF",paddingHorizontal:22,paddingVertical:13,borderRadius:12},
 buttonText:{color:"#FFFFFF",fontWeight:"900"}
});
