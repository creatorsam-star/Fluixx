import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { addCloseFriend, listMyCloseFriends, removeCloseFriend, searchProfiles, type ConnectionProfile, type ProfileSearchResult } from "../lib/social";

export default function CloseFriendsScreen() {
  const [friends,setFriends]=useState<ConnectionProfile[]>([]);
  const [results,setResults]=useState<ProfileSearchResult[]>([]);
  const [query,setQuery]=useState("");
  const [loading,setLoading]=useState(true);
  const [busyId,setBusyId]=useState<string|null>(null);
  const load=useCallback(async()=>{
    setLoading(true);
    try{setFriends(await listMyCloseFriends());}
    catch(e){Alert.alert("Close Friends unavailable",e instanceof Error?e.message:"Please sign in and try again.");}
    finally{setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));
  async function search(){
    try{setResults(await searchProfiles(query));}
    catch(e){Alert.alert("Search failed",e instanceof Error?e.message:"Please try again.");}
  }
  async function add(person:ProfileSearchResult){
    setBusyId(person.id);
    try{await addCloseFriend(person.id);setResults(rows=>rows.filter(row=>row.id!==person.id));await load();}
    catch(e){Alert.alert("Could not add",e instanceof Error?e.message:"You can add people you follow.");}
    finally{setBusyId(null);}
  }
  async function remove(person:ConnectionProfile){
    setBusyId(person.id);
    try{await removeCloseFriend(person.id);setFriends(rows=>rows.filter(row=>row.id!==person.id));}
    catch(e){Alert.alert("Could not remove",e instanceof Error?e.message:"Please try again.");}
    finally{setBusyId(null);}
  }
  const existing=new Set(friends.map(person=>person.id));
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <Text style={s.title}>Close Friends</Text>
    <Text style={s.note}>Only people on this list can view Stories shared with your Close Friends audience. You can add people you already follow.</Text>
    <View style={s.searchRow}><TextInput value={query} onChangeText={setQuery} placeholder="Search usernames" placeholderTextColor="#778198" autoCapitalize="none" style={s.input}/><Pressable onPress={()=>void search()} style={s.search}><Text style={s.buttonText}>Search</Text></Pressable></View>
    {results.filter(person=>!existing.has(person.id)).map(person=><View key={person.id} style={s.row}><View style={{flex:1}}><Text style={s.name}>{person.display_name}</Text><Text style={s.handle}>@{person.username}</Text></View><Pressable disabled={busyId===person.id} onPress={()=>void add(person)} style={s.add}><Text style={s.buttonText}>{busyId===person.id?"…":"Add"}</Text></Pressable></View>)}
    <Text style={s.heading}>Your list · {friends.length}</Text>
    {loading?<ActivityIndicator color="#A78BFA" style={{marginTop:20}}/>:friends.length===0?<Text style={s.note}>Your Close Friends list is empty.</Text>:friends.map(person=><View key={person.id} style={s.row}><View style={{flex:1}}><Text style={s.name}>{person.display_name}</Text><Text style={s.handle}>@{person.username}</Text></View><Pressable disabled={busyId===person.id} onPress={()=>void remove(person)} style={s.remove}><Text style={s.removeText}>{busyId===person.id?"…":"Remove"}</Text></Pressable></View>)}
  </ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#080B14"},content:{padding:20,paddingTop:30,paddingBottom:50},title:{color:"white",fontSize:26,fontWeight:"900"},note:{color:"#929BB2",fontSize:12,lineHeight:19,marginTop:8,marginBottom:18},searchRow:{flexDirection:"row",gap:8,marginBottom:14},input:{flex:1,backgroundColor:"#151E30",borderRadius:12,padding:13,color:"white",borderWidth:1,borderColor:"#303A50"},search:{backgroundColor:"#6D4AFF",paddingHorizontal:16,justifyContent:"center",borderRadius:12},buttonText:{color:"white",fontSize:12,fontWeight:"800"},row:{flexDirection:"row",alignItems:"center",padding:13,backgroundColor:"#111827",borderRadius:12,marginBottom:8,borderWidth:1,borderColor:"#202A3D"},name:{color:"white",fontWeight:"800",fontSize:13},handle:{color:"#8E98B0",fontSize:11,marginTop:3},add:{backgroundColor:"#6D4AFF",paddingHorizontal:15,paddingVertical:9,borderRadius:9},remove:{paddingHorizontal:12,paddingVertical:9,borderRadius:9,borderWidth:1,borderColor:"#854B5B"},removeText:{color:"#FDA4AF",fontWeight:"800",fontSize:11},heading:{color:"white",fontWeight:"900",fontSize:17,marginTop:22,marginBottom:12}});
