import { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import { FaceCamera, useCameraPermissions, useFaceCamera } from "@rbayuokt/expo-face-vision";
import { FaceOverlay } from "@rbayuokt/expo-face-vision/overlays";
import type { FaceFrame, Rect } from "@rbayuokt/expo-face-vision";

const effects = [
 {id:"natural",label:"Natural",tint:"transparent"},
 {id:"glasses",label:"Neon glasses",tint:"rgba(139,92,246,0.08)"},
 {id:"crown",label:"Royal crown",tint:"rgba(249,115,22,0.10)"},
 {id:"blush",label:"Blush",tint:"rgba(244,63,94,0.10)"},
 {id:"mustache",label:"Funny face",tint:"rgba(56,189,248,0.08)"},
] as const;

export default function LensesScreen(){
 const [permission,requestPermission]=useCameraPermissions();
 const camera=useFaceCamera();
 const [effect,setEffect]=useState<(typeof effects)[number]["id"]>("glasses");
 const [faceBounds,setFaceBounds]=useState<Rect|null>(null);
 const lastFrame=useRef(0);
 const selected=effects.find(item=>item.id===effect)??effects[0];
 const onFrame=(frame:FaceFrame)=>{
  const now=Date.now();
  if(now-lastFrame.current<70)return;
  lastFrame.current=now;
  setFaceBounds(frame.faces[0]?.previewBounds??null);
 };
 if(!permission?.granted){
  return <View style={s.permission}><Text style={s.title}>FLUIXX Camera Effects</Text><Text style={s.copy}>Allow camera access to use on-device face tracking. Face frames stay on your device.</Text><Pressable style={s.button} onPress={()=>void requestPermission()}><Text style={s.buttonText}>Allow camera</Text></Pressable></View>;
 }
 return <View style={s.screen}>
  <Stack.Screen options={{title:"AR Camera Effects",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff"}}/>
  <View style={s.preview}>
   <FaceCamera camera={camera} style={StyleSheet.absoluteFill} facing="front" inferenceFps={20} onFrame={onFrame} detection={{performanceMode:"fast",landmarks:true,contours:true}} tracking={{smoothing:0.65}}>
    <FaceOverlay landmarks/>
   </FaceCamera>
   {faceBounds&&effect==="glasses"&&<View pointerEvents="none" style={[s.glasses,{left:faceBounds.x+faceBounds.width*.04,top:faceBounds.y+faceBounds.height*.27,width:faceBounds.width*.92,height:faceBounds.height*.18}]}><View style={s.lens}/><View style={s.bridge}/><View style={s.lens}/></View>}
   {faceBounds&&effect==="crown"&&<Text pointerEvents="none" style={[s.sticker,{left:faceBounds.x+faceBounds.width*.32,top:faceBounds.y-faceBounds.height*.16,fontSize:faceBounds.width*.32}]}>👑</Text>}
   {faceBounds&&effect==="mustache"&&<Text pointerEvents="none" style={[s.sticker,{left:faceBounds.x+faceBounds.width*.32,top:faceBounds.y+faceBounds.height*.52,fontSize:faceBounds.width*.34}]}>🥸</Text>}
   {faceBounds&&effect==="blush"&&<><View pointerEvents="none" style={[s.blush,{left:faceBounds.x+faceBounds.width*.13,top:faceBounds.y+faceBounds.height*.57,width:faceBounds.width*.18,height:faceBounds.height*.09}]}/><View pointerEvents="none" style={[s.blush,{left:faceBounds.x+faceBounds.width*.69,top:faceBounds.y+faceBounds.height*.57,width:faceBounds.width*.18,height:faceBounds.height*.09}]}/></> }
   <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:selected.tint as string}]}/>
   <View style={s.badge}><Text style={s.badgeText}>ON-DEVICE FACE TRACKING</Text></View>
   <Text style={s.hint}>Keep your face in view and move naturally.</Text>
  </View>
  <Text style={s.section}>Camera effects</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.effects}>
   {effects.map(item=><Pressable key={item.id} onPress={()=>setEffect(item.id)} style={[s.effect,effect===item.id&&s.effectActive]}><View style={[s.swatch,{backgroundColor:item.tint==="transparent"?"#263047":item.tint}]}/><Text style={s.effectText}>{item.label}</Text></Pressable>)}
  </ScrollView>
  <Text style={s.disclaimer}>Face landmarks are detected locally; no camera frames are uploaded by the face-tracking module. These are face-anchored 2D lenses with tracked glasses, crown, mustache, blush, and color treatments. Advanced 3D face-mesh deformation, occlusion, and a lens marketplace remain future work.</Text>
 </View>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14",padding:14},glasses:{position:"absolute",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},lens:{width:"42%",height:"100%",borderWidth:3,borderColor:"#7DF9FF",backgroundColor:"#152D42AA",borderRadius:12,shadowColor:"#7DF9FF",shadowOpacity:.8,shadowRadius:8},bridge:{width:"10%",height:3,backgroundColor:"#7DF9FF"},sticker:{position:"absolute"},blush:{position:"absolute",backgroundColor:"#FF7199AA",borderRadius:999},permission:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",padding:24},preview:{flex:1,minHeight:340,borderRadius:20,overflow:"hidden",backgroundColor:"#111827"},badge:{position:"absolute",top:14,alignSelf:"center",backgroundColor:"#05070DBB",paddingHorizontal:12,paddingVertical:7,borderRadius:20},badgeText:{color:"#A7F3D0",fontSize:9,fontWeight:"900",letterSpacing:1},hint:{position:"absolute",bottom:16,alignSelf:"center",color:"white",fontSize:12,backgroundColor:"#05070DBB",padding:10,borderRadius:12},section:{color:"white",fontSize:15,fontWeight:"900",marginTop:18},effects:{gap:10,paddingVertical:14},effect:{width:90,alignItems:"center",padding:9,borderWidth:1,borderColor:"#273149",borderRadius:14,backgroundColor:"#111827"},effectActive:{borderColor:"#A78BFA",backgroundColor:"#211A3A"},swatch:{width:48,height:48,borderRadius:24,borderWidth:1,borderColor:"#586078"},effectText:{color:"#E5E7EB",fontSize:10,fontWeight:"800",marginTop:8},disclaimer:{color:"#758099",fontSize:10,lineHeight:15,paddingBottom:10},title:{color:"white",fontSize:24,fontWeight:"900"},copy:{color:"#A3AEC2",textAlign:"center",lineHeight:20,marginTop:12},button:{backgroundColor:"#704CFF",padding:15,borderRadius:12,marginTop:20},buttonText:{color:"white",fontWeight:"900"}});
