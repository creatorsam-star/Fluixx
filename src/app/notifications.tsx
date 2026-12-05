import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, router } from "expo-router";
import { AppNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from "../lib/notifications";

function timeLabel(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setItems(await listNotifications()); }
    catch (error) { Alert.alert("Notifications unavailable", error instanceof Error ? error.message : "Please try again."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function readAll() {
    try {
      await markAllNotificationsRead();
      setItems(old => old.map(item => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
    } catch (error) { Alert.alert("Could not update", error instanceof Error ? error.message : "Please try again."); }
  }

  async function openItem(item: AppNotification) {
    if (!item.read_at) {
      try {
        await markNotificationRead(item.id);
        setItems(old => old.map(row => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row));
      } catch { /* the notification can still be viewed */ }
    }
    if (item.kind === "message") router.push(item.entity_id ? `/chat/${item.entity_id}` : "/inbox");
    else if (item.kind === "like" || item.kind === "comment") router.push("/");
    else if (item.kind === "follow") router.push("/connections?type=followers");
  }

  if (loading) return <View style={s.center}><ActivityIndicator color="#A78BFA" /><Text style={s.muted}>Loading notifications…</Text></View>;

  return <View style={s.screen}>
    <View style={s.header}>
      <View><Text style={s.title}>Notifications</Text><Text style={s.subtitle}>Your latest FLUIXX activity</Text></View>
      <Pressable onPress={() => void readAll()}><Text style={s.action}>Mark all read</Text></Pressable>
    </View>
    <FlatList
      data={items}
      keyExtractor={item => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor="#A78BFA" onRefresh={() => { setRefreshing(true); void load(); }} />}
      ListEmptyComponent={<Text style={s.empty}>You’re all caught up. New follows, likes and comments will appear here.</Text>}
      renderItem={({ item }) => <Pressable onPress={() => void openItem(item)} style={[s.row, !item.read_at && s.unread]}>
        <View style={s.dotWrap}><View style={[s.dot, item.read_at && s.dotRead]} /></View>
        <View style={s.body}>
          <Text style={s.message}>{item.actor?.display_name ?? (item.actor?.username ? `@${item.actor.username}` : "FLUIXX")} <Text style={s.normal}>{item.message}</Text></Text>
          <Text style={s.time}>{timeLabel(item.created_at)}</Text>
        </View>
      </Pressable>}
    />
  </View>;
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14",padding:18,paddingTop:26},
  center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:10},
  header:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:18},
  title:{color:"#fff",fontSize:24,fontWeight:"900"},
  subtitle:{color:"#929CB2",fontSize:11,marginTop:4},
  action:{color:"#C4B5FD",fontSize:11,fontWeight:"800"},
  row:{flexDirection:"row",gap:12,padding:14,borderRadius:14,backgroundColor:"#101726",marginBottom:8,borderWidth:1,borderColor:"#202B40"},
  unread:{backgroundColor:"#19162E",borderColor:"#51418A"},
  dotWrap:{width:10,paddingTop:5},
  dot:{width:8,height:8,borderRadius:4,backgroundColor:"#A78BFA"},
  dotRead:{backgroundColor:"#46516A"},
  body:{flex:1},
  message:{color:"#F3F4F6",fontSize:13,fontWeight:"800",lineHeight:19},
  normal:{fontWeight:"400",color:"#D1D5DB"},
  time:{color:"#77839B",fontSize:10,marginTop:6},
  muted:{color:"#929CB2",fontSize:12},
  empty:{color:"#929CB2",fontSize:13,textAlign:"center",marginTop:80,lineHeight:21,paddingHorizontal:20}
});
