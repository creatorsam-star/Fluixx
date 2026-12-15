import React, { useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { uploadUserMedia } from "../lib/media";
import { publishPost } from "../lib/content";

export default function WebCreateScreen() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file,setFile] = useState<File|null>(null);
  const [preview,setPreview] = useState("");
  const [caption,setCaption] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  function choose(event:any) {
    const selected = event?.target?.files?.[0] as File|undefined;
    if(!selected) return;
    if(!["image/jpeg","image/png","image/webp","video/mp4","video/quicktime"].includes(selected.type)) { setMessage("Choose a JPG, PNG, WEBP, MP4 or MOV file."); return; }
    if(selected.size > 25*1024*1024) { setMessage("Files must be 25 MB or smaller."); return; }
    if(preview) URL.revokeObjectURL(preview);
    setFile(selected); setPreview(URL.createObjectURL(selected)); setMessage("");
  }

  async function publish() {
    if(!file || busy) return;
    setBusy(true); setMessage("");
    try {
      const kind = file.type.startsWith("video/") ? "video" : "image";
      const media = await uploadUserMedia({uri:URL.createObjectURL(file),mimeType:file.type,fileSizeBytes:file.size,mediaType:kind,caption,fileName:file.name});
      await publishPost(media.storage_path,kind,caption,"public");
      setMessage("Published successfully. Your post is now in the FLUIXX feed.");
      setFile(null); setCaption("");
      if(preview) URL.revokeObjectURL(preview);
      setPreview("");
    } catch(e) { setMessage(e instanceof Error ? e.message : "Upload failed. Please try again."); }
    finally { setBusy(false); }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content}>
    <Text style={s.brand}>FLUIXX</Text><Text style={s.title}>Create a post</Text>
    <Text style={s.copy}>Choose a photo or video, add a caption and publish it to your community. Maximum file size: 25 MB.</Text>
    <Pressable style={s.pick} onPress={()=>inputRef.current?.click()}><Text style={s.pickText}>＋ Choose photo or video</Text></Pressable>
    {React.createElement("input",{ref:(node:HTMLInputElement|null)=>{inputRef.current=node;},type:"file",accept:"image/jpeg,image/png,image/webp,video/mp4,video/quicktime",onChange:choose,style:{display:"none"}})}
    {!!preview && <View style={s.preview}>{file?.type.startsWith("video/") ? React.createElement("video",{src:preview,controls:true,playsInline:true,style:{width:"100%",maxHeight:440,objectFit:"contain"}}) : React.createElement("img",{src:preview,alt:"Post preview",style:{width:"100%",maxHeight:440,objectFit:"contain"}})}</View>}
    <TextInput value={caption} onChangeText={setCaption} placeholder="Write a caption…" placeholderTextColor="#8891a5" style={s.input} multiline maxLength={2200}/>
    <Pressable disabled={!file||busy} style={[s.publish,(!file||busy)&&s.disabled]} onPress={()=>void publish()}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.publishText}>Publish post</Text>}</Pressable>
    {!!message&&<Text style={s.message}>{message}</Text>}
    <Pressable onPress={()=>router.replace("/")} style={s.back}><Text style={s.backText}>← Back to feed</Text></Pressable>
  </ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#080B14"},content:{width:"100%",maxWidth:620,alignSelf:"center",padding:22,paddingTop:35,paddingBottom:60},brand:{color:"#B9A8FF",fontWeight:"900",letterSpacing:4,fontSize:13},title:{color:"#fff",fontSize:29,fontWeight:"900",marginTop:18},copy:{color:"#9AA4BA",fontSize:13,lineHeight:21,marginTop:10},pick:{marginTop:24,borderWidth:1,borderColor:"#51417f",borderStyle:"dashed",borderRadius:17,padding:25,alignItems:"center",backgroundColor:"#131326"},pickText:{color:"#D8CCFF",fontWeight:"900"},preview:{marginTop:18,borderRadius:14,overflow:"hidden",backgroundColor:"#000"},input:{marginTop:18,minHeight:100,borderRadius:13,borderWidth:1,borderColor:"#30394d",backgroundColor:"#111827",padding:14,color:"#fff",textAlignVertical:"top"},publish:{marginTop:16,backgroundColor:"#704EFF",padding:15,borderRadius:13,alignItems:"center"},disabled:{opacity:.45},publishText:{color:"#fff",fontWeight:"900"},message:{color:"#D8CCFF",marginTop:14,lineHeight:20},back:{marginTop:25},backText:{color:"#B9A8FF",fontWeight:"800"}});
