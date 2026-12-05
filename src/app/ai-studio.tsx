import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import { models, useLLMChatSession } from "react-native-executorch";

const PROMPTS = [
 {label:"Write a caption",prompt:"Write 5 engaging social media captions for this idea. Keep them natural and concise: "},
 {label:"Suggest hashtags",prompt:"Suggest 12 relevant hashtags for this post. Return only hashtags, grouped by reach: "},
 {label:"Improve my caption",prompt:"Rewrite this caption to be clearer, more engaging, and natural. Give 3 versions: "},
 {label:"Video ideas",prompt:"Give me 5 original short-form video ideas with a hook and a simple shot outline for: "},
 {label:"Creator plan",prompt:"Create a practical 7-day content plan with one post idea per day for: "},
];

export default function AIStudioScreen(){
 const major=Number.parseInt(String(Platform.Version),10);
 const supported=Platform.OS==="android"?major>=33:Platform.OS==="ios"?major>=17:false;
 return <View style={s.screen}>
  <Stack.Screen options={{title:"FLUIXX AI Studio",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff"}}/>
  {supported?<SupportedAIStudio/>:<View style={s.permission}><Text style={s.title}>On-device AI isn't supported here</Text><Text style={s.copy}>This local model currently requires Android 13+ or iOS 17+ on supported hardware. FLUIXX will not upload your prompts to a paid cloud AI service as a fallback.</Text></View>}
 </View>;
}

function SupportedAIStudio(){
 const session=useLLMChatSession(models.llm.LFM2_5_1_2B.DEFAULT);
 const [input,setInput]=useState("");
 const [result,setResult]=useState("");
 const [busy,setBusy]=useState(false);
 const [mode,setMode]=useState(PROMPTS[0]);
 async function generate(){
  if(!input.trim()||!session.isReady||!session.sendMessage||busy)return;
  setBusy(true);setResult("");
  try{
   const turn=await session.sendMessage(mode.prompt+input.trim());
   const last=turn.messages[turn.messages.length-1] as any;
   setResult(typeof last?.content==="string"?last.content:JSON.stringify(last?.content??"No response generated."));
  }catch(e){Alert.alert("AI generation failed",e instanceof Error?e.message:"Try again when the model is ready.");}
  finally{setBusy(false);}
 }
 return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <Text style={s.title}>Your private creator assistant</Text>
   <Text style={s.copy}>Generates on your device. No cloud AI key or per-request fee. The first model download is large and needs Wi-Fi and free storage.</Text>
   <View style={s.status}>{session.isReady?<Text style={s.ready}>● AI model ready</Text>:<><ActivityIndicator color="#A78BFA"/><Text style={s.statusText}>Preparing model · {Math.round(session.downloadProgress??0)}%</Text></>}</View>
   <Text style={s.label}>Choose a tool</Text>
   <View style={s.modes}>{PROMPTS.map(item=><Pressable key={item.label} onPress={()=>setMode(item)} style={[s.mode,mode.label===item.label&&s.modeActive]}><Text style={[s.modeText,mode.label===item.label&&s.modeTextActive]}>{item.label}</Text></Pressable>)}</View>
   <Text style={s.label}>What are you creating?</Text>
   <TextInput value={input} onChangeText={setInput} multiline maxLength={4000} placeholder="Describe your post, topic, audience, or draft caption…" placeholderTextColor="#78839A" style={s.input}/>
   <Pressable onPress={()=>void generate()} disabled={!session.isReady||!input.trim()||busy} style={[s.button,(!session.isReady||!input.trim()||busy)&&s.disabled]}><Text style={s.buttonText}>{busy?"Generating…":"Generate on device"}</Text></Pressable>
   {!!result&&<View style={s.result}><Text style={s.resultTitle}>AI result</Text><Text selectable style={s.resultText}>{result}</Text><Pressable onPress={()=>{setInput(result);setResult("");}}><Text style={s.useResult}>Use result as draft</Text></Pressable></View>}
   <Text style={s.disclaimer}>Model availability depends on the phone's hardware and operating system. If unsupported, the feature stays unavailable instead of sending private content to a server.</Text>
  </ScrollView>
 </KeyboardAvoidingView>;
}

const s=StyleSheet.create({permission:{flex:1,alignItems:"center",justifyContent:"center",padding:24},screen:{flex:1,backgroundColor:"#080B14"},content:{padding:20,paddingBottom:40},title:{color:"white",fontSize:24,fontWeight:"900"},copy:{color:"#98A3B9",fontSize:12,lineHeight:19,marginTop:8},status:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:"#151C2B",borderRadius:12,padding:13,marginTop:18},ready:{color:"#86EFAC",fontWeight:"900",fontSize:12},statusText:{color:"#C4B5FD",fontSize:12,fontWeight:"700"},label:{color:"white",fontWeight:"900",fontSize:13,marginTop:22,marginBottom:10},modes:{flexDirection:"row",flexWrap:"wrap",gap:8},mode:{paddingVertical:10,paddingHorizontal:12,borderRadius:10,backgroundColor:"#151C2B",borderWidth:1,borderColor:"#263148"},modeActive:{backgroundColor:"#30235B",borderColor:"#8B5CF6"},modeText:{color:"#B2BBD0",fontSize:11,fontWeight:"700"},modeTextActive:{color:"white"},input:{minHeight:120,backgroundColor:"#151C2B",borderRadius:12,borderWidth:1,borderColor:"#263148",padding:14,color:"white",textAlignVertical:"top"},button:{backgroundColor:"#704CFF",borderRadius:12,padding:15,alignItems:"center",marginTop:14},disabled:{opacity:.45},buttonText:{color:"white",fontWeight:"900"},result:{backgroundColor:"#151C2B",borderColor:"#5940A6",borderWidth:1,borderRadius:14,padding:15,marginTop:18},resultTitle:{color:"#C4B5FD",fontWeight:"900",marginBottom:10},resultText:{color:"white",fontSize:13,lineHeight:20},useResult:{color:"#A7F3D0",fontWeight:"900",fontSize:12,marginTop:14},disclaimer:{color:"#707D95",fontSize:10,lineHeight:16,marginTop:22}});
