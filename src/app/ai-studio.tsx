import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import { initLlama } from "llama.rn";

const MODEL_FILE="SmolLM2-360M-Instruct-Q4_K_M.gguf";
const MODEL_URL="https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf?download=true";
const PROMPTS=[
 {label:"Write a caption",prompt:"Write 5 engaging social media captions for this idea. Keep them natural and concise: "},
 {label:"Suggest hashtags",prompt:"Suggest 12 relevant hashtags for this post, grouped by reach: "},
 {label:"Improve my caption",prompt:"Rewrite this caption to be clearer, more engaging, and natural. Give 3 versions: "},
 {label:"Video ideas",prompt:"Give me 5 original short-form video ideas with a hook and a simple shot outline for: "},
 {label:"Creator plan",prompt:"Create a practical 7-day content plan with one post idea per day for: "},
];

export default function AIStudioScreen(){
 const major=Number.parseInt(String(Platform.Version),10);
 const supported=Platform.OS==="android"?major>=23:Platform.OS==="ios"?major>=16:false;
 const [modelPath,setModelPath]=useState<string|null>(null);
 const [downloadProgress,setDownloadProgress]=useState(0);
 const [downloading,setDownloading]=useState(false);
 const [loadingModel,setLoadingModel]=useState(false);
 const [context,setContext]=useState<any>(null);
 const [input,setInput]=useState("");
 const [result,setResult]=useState("");
 const [busy,setBusy]=useState(false);
 const [mode,setMode]=useState(PROMPTS[0]);

 useEffect(()=>{
  let active=true;
  (async()=>{
   if(!FileSystem.documentDirectory)return;
   const dir=FileSystem.documentDirectory+"fluixx-models/";
   const path=dir+MODEL_FILE;
   try{
    const info=await FileSystem.getInfoAsync(path);
    if(active&&info.exists)setModelPath(path);
   }catch{}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>()=>{if(context)void context.release();},[context]);

 async function downloadModel(){
  if(downloading||!FileSystem.documentDirectory)return;
  setDownloading(true);setDownloadProgress(0);
  try{
   const dir=FileSystem.documentDirectory+"fluixx-models/";
   await FileSystem.makeDirectoryAsync(dir,{intermediates:true});
   const path=dir+MODEL_FILE;
   const info=await FileSystem.getInfoAsync(path);
   if(!info.exists){
    const task=FileSystem.createDownloadResumable(MODEL_URL,path,{},progress=>{
     if(progress.totalBytesExpectedToWrite>0)setDownloadProgress(progress.totalBytesWritten/progress.totalBytesExpectedToWrite);
    });
    const downloaded=await task.downloadAsync();
    if(!downloaded?.uri)throw new Error("Model download did not finish.");
   }
   setModelPath(path);
  }catch(e){Alert.alert("Model download failed",e instanceof Error?e.message:"Check your connection and storage, then retry.");}
  finally{setDownloading(false);}
 }

 async function loadModel(){
  if(!modelPath||loadingModel||context)return;
  setLoadingModel(true);
  try{
   const instance=await initLlama({model:modelPath,n_ctx:2048,n_batch:256,n_gpu_layers:0,use_mmap:true,use_mlock:false});
   setContext(instance);
  }catch(e){Alert.alert("Could not load local AI",e instanceof Error?e.message:"This phone may not have enough free memory.");}
  finally{setLoadingModel(false);}
 }

 async function generate(){
  if(!context||!input.trim()||busy)return;
  setBusy(true);setResult("");
  const prompt=`<|im_start|>system
You are FLUIXX Creator Assistant. Help creators write clear, original social media content. Do not invent facts. Keep answers concise and useful.<|im_end|>
<|im_start|>user
${mode.prompt}${input.trim()}<|im_end|>
<|im_start|>assistant
`;
  try{
   const response=await context.completion({prompt,n_predict:256,temperature:0.7,stop:["<|im_end|>","<|endoftext|>"]},(data:any)=>{if(typeof data?.token==="string")setResult(current=>current+data.token);});
   if(typeof response?.text==="string"&&response.text)setResult(response.text);
  }catch(e){Alert.alert("AI generation failed",e instanceof Error?e.message:"Try again.");}
  finally{setBusy(false);}
 }

 if(!supported)return <View style={s.screen}><Stack.Screen options={{title:"FLUIXX AI Studio"}}/><View style={s.unavailable}><Text style={s.title}>Device not supported</Text><Text style={s.copy}>This local model needs Android 6+ or iOS 16+ and a compatible native build. It runs on your device without a cloud AI subscription.</Text></View></View>;

 return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined}>
  <Stack.Screen options={{title:"FLUIXX AI Studio",headerStyle:{backgroundColor:"#080B14"},headerTintColor:"#fff"}}/>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <Text style={s.title}>Your private creator assistant</Text>
   <Text style={s.copy}>Offline AI runs on your phone. The first model download is about 271 MB; use Wi-Fi and keep at least 500 MB free.</Text>
   <View style={s.status}>
    {context?<Text style={s.ready}>● Local AI model loaded</Text>:loadingModel?<><ActivityIndicator color="#A78BFA"/><Text style={s.statusText}>Loading model into memory…</Text></>:modelPath?<Text style={s.statusText}>Model downloaded · ready to load</Text>:downloading?<Text style={s.statusText}>Downloading model · {Math.round(downloadProgress*100)}%</Text>:<Text style={s.statusText}>No model downloaded yet</Text>}
   </View>
   {!modelPath&&!downloading&&<Pressable style={s.button} onPress={()=>void downloadModel()}><Text style={s.buttonText}>Download local AI model (271 MB)</Text></Pressable>}
   {downloading&&<View style={s.progressTrack}><View style={[s.progressFill,{width:`${Math.max(2,downloadProgress*100)}%`}]}/></View>}
   {modelPath&&!context&&<Pressable style={s.button} onPress={()=>void loadModel()} disabled={loadingModel}><Text style={s.buttonText}>{loadingModel?"Loading…":"Load AI model"}</Text></Pressable>}
   <Text style={s.label}>Choose a tool</Text>
   <View style={s.modes}>{PROMPTS.map(item=><Pressable key={item.label} onPress={()=>setMode(item)} style={[s.mode,mode.label===item.label&&s.modeActive]}><Text style={[s.modeText,mode.label===item.label&&s.modeTextActive]}>{item.label}</Text></Pressable>)}</View>
   <Text style={s.label}>What are you creating?</Text>
   <TextInput value={input} onChangeText={setInput} multiline maxLength={4000} placeholder="Describe your post, topic, audience, or draft caption…" placeholderTextColor="#78839A" style={s.input}/>
   <Pressable onPress={()=>void generate()} disabled={!context||!input.trim()||busy} style={[s.button,(!context||!input.trim()||busy)&&s.disabled]}><Text style={s.buttonText}>{busy?"Generating…":"Generate on device"}</Text></Pressable>
   {!!result&&<View style={s.result}><Text style={s.resultTitle}>AI result</Text><Text selectable style={s.resultText}>{result}</Text><Pressable onPress={()=>{setInput(result);setResult("");}}><Text style={s.useResult}>Use result as draft</Text></Pressable></View>}
   <Text style={s.disclaimer}>Model responses are generated locally and may be inaccurate. The 360M model is lightweight, not equivalent to a large cloud AI. Delete the model from app storage by clearing app data.</Text>
  </ScrollView>
 </KeyboardAvoidingView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14"},content:{padding:20,paddingBottom:40},unavailable:{flex:1,alignItems:"center",justifyContent:"center",padding:24},title:{color:"white",fontSize:24,fontWeight:"900"},copy:{color:"#98A3B9",fontSize:12,lineHeight:19,marginTop:8},status:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:"#151C2B",borderRadius:12,padding:13,marginTop:18},ready:{color:"#86EFAC",fontWeight:"900",fontSize:12},statusText:{color:"#C4B5FD",fontSize:12,fontWeight:"700"},progressTrack:{height:7,backgroundColor:"#202B40",borderRadius:6,overflow:"hidden",marginTop:10},progressFill:{height:7,backgroundColor:"#9A7BFF"},label:{color:"white",fontWeight:"900",fontSize:13,marginTop:22,marginBottom:10},modes:{flexDirection:"row",flexWrap:"wrap",gap:8},mode:{paddingVertical:10,paddingHorizontal:12,borderRadius:10,backgroundColor:"#151C2B",borderWidth:1,borderColor:"#263148"},modeActive:{backgroundColor:"#30235B",borderColor:"#8B5CF6"},modeText:{color:"#B2BBD0",fontSize:11,fontWeight:"700"},modeTextActive:{color:"white"},input:{minHeight:120,backgroundColor:"#151C2B",borderRadius:12,borderWidth:1,borderColor:"#263148",padding:14,color:"white",textAlignVertical:"top"},button:{backgroundColor:"#704CFF",borderRadius:12,padding:15,alignItems:"center",marginTop:14},disabled:{opacity:.45},buttonText:{color:"white",fontWeight:"900"},result:{backgroundColor:"#151C2B",borderColor:"#5940A6",borderWidth:1,borderRadius:14,padding:15,marginTop:18},resultTitle:{color:"#C4B5FD",fontWeight:"900",marginBottom:10},resultText:{color:"white",fontSize:13,lineHeight:20},useResult:{color:"#A7F3D0",fontWeight:"900",fontSize:12,marginTop:14},disclaimer:{color:"#707D95",fontSize:10,lineHeight:16,marginTop:22}});
