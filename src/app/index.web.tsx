import { useState } from "react";
import { ScrollView, StyleSheet, Text, Pressable, View } from "react-native";
import { router } from "expo-router";

/**
 * Lightweight web Home route. The native Home route loads native media and
 * feed modules; keep those out of the browser entry until web equivalents
 * have been verified. This screen proves routing/rendering and offers paths
 * into the existing account and feature routes.
 */
export default function WebHomeScreen() {
  const [notice, setNotice] = useState("Your FLUIXX space is ready.");
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={s.header}>
        <View>
          <Text style={s.brand}>FLUIXX</Text>
          <Text style={s.tagline}>Connect. Create. Share. Experience.</Text>
        </View>
        <Pressable style={s.signIn} onPress={() => router.push("/auth")}>
          <Text style={s.signInText}>Sign in</Text>
        </Pressable>
      </View>
      <View style={s.hero}>
        <Text style={s.eyebrow}>WELCOME TO FLUIXX</Text>
        <Text style={s.title}>Your people. Your creativity. Your space.</Text>
        <Text style={s.copy}>Share moments, discover creators, and connect with your community.</Text>
        <Pressable style={s.primary} onPress={() => router.push("/auth")}>
          <Text style={s.primaryText}>Get started</Text>
        </Pressable>
      </View>
      <Text style={s.section}>Explore FLUIXX</Text>
      <View style={s.grid}>
        {[
          ["Discover", "Find creators and new ideas.", "/discover"],
          ["Create", "Share photos, videos and moments.", "/create"],
          ["Inbox", "Keep up with your conversations.", "/inbox"],
          ["Profile", "Set up your creator identity.", "/profile"],
        ].map(([title, description, path]) => (
          <Pressable key={title} style={s.card} onPress={() => router.push(path as never)}>
            <Text style={s.cardTitle}>{title}</Text>
            <Text style={s.cardCopy}>{description}</Text>
            <Text style={s.open}>Open →</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.notice}>{notice}</Text>
      <Pressable onPress={() => setNotice("FLUIXX web is running. Sign in to continue.")}>
        <Text style={s.help}>Check app status</Text>
      </Pressable>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  content:{padding:20,paddingTop:30,paddingBottom:50,maxWidth:900,width:"100%",alignSelf:"center"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:35},
  brand:{color:"#FFFFFF",fontSize:29,fontWeight:"900",letterSpacing:4},
  tagline:{color:"#929CB2",fontSize:11,marginTop:4},
  signIn:{borderWidth:1,borderColor:"#8066E8",borderRadius:12,paddingVertical:10,paddingHorizontal:17},
  signInText:{color:"#D7CCFF",fontWeight:"800"},
  hero:{backgroundColor:"#141A2B",borderColor:"#30274F",borderWidth:1,borderRadius:24,padding:24,marginBottom:28},
  eyebrow:{color:"#B9A8FF",fontSize:11,fontWeight:"900",letterSpacing:2,marginBottom:14},
  title:{color:"#FFFFFF",fontSize:32,fontWeight:"900",lineHeight:39,maxWidth:600},
  copy:{color:"#AAB3C7",fontSize:14,lineHeight:22,marginTop:12,maxWidth:540},
  primary:{backgroundColor:"#704EFF",borderRadius:13,paddingVertical:14,paddingHorizontal:20,alignSelf:"flex-start",marginTop:22},
  primaryText:{color:"#FFFFFF",fontWeight:"900"},
  section:{color:"#FFFFFF",fontSize:19,fontWeight:"900",marginBottom:14},
  grid:{flexDirection:"row",flexWrap:"wrap",gap:12},
  card:{backgroundColor:"#111827",borderColor:"#252E43",borderWidth:1,borderRadius:16,padding:17,minWidth:145,flexGrow:1,flexBasis:"40%"},
  cardTitle:{color:"#FFFFFF",fontWeight:"900",fontSize:16},
  cardCopy:{color:"#9AA4BA",fontSize:12,lineHeight:18,marginTop:8},
  open:{color:"#B9A8FF",fontSize:12,fontWeight:"800",marginTop:16},
  notice:{color:"#929CB2",fontSize:12,marginTop:25},
  help:{color:"#B9A8FF",fontSize:12,fontWeight:"800",marginTop:8}
});
