import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { supabase } from "../lib/supabase";
import { getMyProfile, saveMyProfile } from "../lib/profile";
import { getMyFollowCounts, listMyBlockedUsers, unblockUser } from "../lib/social";
import { registerPushNotifications } from "../lib/push";
import { isE2EEConfigured, registerE2EERelayPushWake } from "../lib/e2ee";

export default function ProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isModerator, setIsModerator] = useState(false);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [hasProfile, setHasProfile] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  const [blockedUsers, setBlockedUsers] = useState<Array<{id:string; username:string}>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Check the persisted session first. On a fresh install, Supabase can
      // return AuthSessionMissingError from getUser() when no one has signed in.
      // That is a normal signed-out state, not a profile-loading failure.
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        setUserId(null);
        setHasProfile(false);
        setEmail("");
        setUsername("");
        setDisplayName("");
        setBio("");
        setIsPrivate(false);
        return;
      }

      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!user) {
        setUserId(null);
        setHasProfile(false);
        return;
      }
      setUserId(user.id);
      setIsModerator(user.app_metadata?.role === "moderator");
      setEmail(user.email ?? "");
      setFollowCounts(await getMyFollowCounts());
      const blockedIds = await listMyBlockedUsers();
      if (blockedIds.length) {
        const { data: blockedRows, error: blockedError } = await supabase.from("profiles").select("id, username").in("id", blockedIds);
        if (blockedError) throw blockedError;
        setBlockedUsers((blockedRows ?? []) as Array<{id:string; username:string}>);
      } else setBlockedUsers([]);
      const profile = await getMyProfile(user.id);
      if (profile) {
        setHasProfile(true);
        setUsername(profile.username);
        setDisplayName(profile.display_name);
        setBio(profile.bio);
        setIsPrivate(profile.is_private);
      } else {
        setHasProfile(false);
        setIsPrivate(false);
        setDisplayName(String(user.user_metadata?.display_name ?? ""));
      }
    } catch (error) {
      Alert.alert("Profile unavailable", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function save() {
    if (!userId) return;
    setSaving(true);
    try {
      await saveMyProfile({ id: userId, username, display_name: displayName, bio, is_private: isPrivate });
      setHasProfile(true);
      Alert.alert("Profile saved", "Your FLUIXX profile has been updated.");
    } catch (error) {
      Alert.alert("Could not save profile", error instanceof Error ? error.message : "Please check your details.");
    } finally {
      setSaving(false);
    }
  }

  async function enableNotifications() {
    try {
      const token = await registerPushNotifications();
      if (isE2EEConfigured) await registerE2EERelayPushWake(token);
      Alert.alert("Notifications enabled", isE2EEConfigured
        ? "This device is registered for FLUIXX notifications and generic encrypted-message wake delivery."
        : "This device is registered for FLUIXX notifications. Encrypted-message wake delivery becomes available after the Relay is configured.");
    } catch (error) { Alert.alert("Notification setup", error instanceof Error ? error.message : "Please try again."); }
  }

  async function unblock(id: string) {
    try {
      await unblockUser(id);
      setBlockedUsers(old => old.filter(user => user.id !== id));
    } catch (error) {
      Alert.alert("Could not unblock account", error instanceof Error ? error.message : "Please try again.");
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Sign out failed", error.message);
    else {
      setUserId(null);
      setHasProfile(false);
      router.replace("/");
    }
  }

  if (loading) return <View style={s.center}><ActivityIndicator color="#A78BFA" /><Text style={s.note}>Loading your account…</Text></View>;

  if (!userId) return (
    <View style={s.screen}>
      <View style={s.pageHeader}>
        <Text style={s.pageHeaderTitle}>Profile</Text>
        <View style={s.pageHeaderActions}>
          <Pressable style={s.headerAction} onPress={() => router.push("/activity-centre")}><Text style={s.headerActionText}>Activity</Text></Pressable>
          <Pressable style={s.headerAction} onPress={() => router.push("/settings-privacy")}><Text style={s.headerActionText}>☰</Text></Pressable>
        </View>
      </View>
      <View style={s.avatar}><Text style={s.initial}>F</Text></View>
      <Text style={s.title}>Your FLUIXX profile</Text>
      <Text style={s.copy}>Sign in or create an account to reserve your username and connect with people.</Text>
      <Pressable style={s.button} onPress={() => router.push("/auth")}><Text style={s.buttonText}>Sign in or create account</Text></Pressable>
    </View>
  );

  return (
    <View style={s.screen}>
      <View style={s.pageHeader}>
        <Text style={s.pageHeaderTitle}>Profile</Text>
        <View style={s.pageHeaderActions}>
          <Pressable style={s.headerAction} onPress={() => router.push("/activity-centre")}><Text style={s.headerActionText}>Activity</Text></Pressable>
          <Pressable style={s.headerAction} onPress={() => router.push("/settings-privacy")}><Text style={s.headerActionText}>☰</Text></Pressable>
        </View>
      </View>
      <View style={s.avatar}><Text style={s.initial}>{(displayName || username || "F").slice(0,1).toUpperCase()}</Text></View>
      <Text style={s.title}>{hasProfile ? "Edit your profile" : "Finish your profile"}</Text>
      <Text style={s.email}>{email}</Text>
      <Pressable style={s.creatorButton} onPress={() => router.push("/creator")}><Text style={s.creatorButtonText}>Open Creator Studio ↗</Text></Pressable>
      <Pressable style={s.creatorButton} onPress={() => router.push("/saved")}><Text style={s.creatorButtonText}>Saved posts ▣</Text></Pressable>
      <Pressable style={s.creatorButton} onPress={() => router.push("/close-friends")}><Text style={s.creatorButtonText}>Manage Close Friends ◉</Text></Pressable>
      <Pressable style={s.premiumButton} onPress={() => router.push("/premium")}><Text style={s.creatorButtonText}>FLUIXX Premium ✦</Text></Pressable>
      <View style={s.actionRow}><Pressable style={s.notificationButton} onPress={() => router.push("/notifications")}><Text style={s.notificationText}>View notifications</Text></Pressable><Pressable style={s.notificationButton} onPress={() => void enableNotifications()}><Text style={s.notificationText}>Enable push</Text></Pressable></View>
      {isModerator ? <Pressable style={s.moderationButton} onPress={() => router.push("/moderation")}><Text style={s.notificationText}>Open moderation queue</Text></Pressable> : null}
      <View style={s.stats}><Pressable style={s.stat} onPress={() => router.push("/connections?type=followers")}><Text style={s.statNumber}>{followCounts.followers}</Text><Text style={s.statLabel}>Followers</Text></Pressable><Pressable style={s.stat} onPress={() => router.push("/connections?type=following")}><Text style={s.statNumber}>{followCounts.following}</Text><Text style={s.statLabel}>Following</Text></Pressable></View>
      <TextInput value={username} onChangeText={setUsername} placeholder="Username (3–20 characters)" placeholderTextColor="#778098" autoCapitalize="none" style={s.input} maxLength={20} />
      <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor="#778098" style={s.input} maxLength={40} />
      <TextInput value={bio} onChangeText={setBio} placeholder="Bio (optional, up to 160 characters)" placeholderTextColor="#778098" style={[s.input,s.bio]} multiline maxLength={160} />
      <View style={s.privacyRow}><View style={{flex:1}}><Text style={s.privacyTitle}>Private account</Text><Text style={s.privacyCopy}>New followers must be approved. Your media stays private until sharing permissions are completed.</Text></View><Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{false:"#303A50",true:"#6D4AFF"}} thumbColor="#FFFFFF" /></View>
      <View style={s.blockedSection}><Text style={s.privacyTitle}>Blocked accounts</Text>{blockedUsers.length === 0 ? <Text style={s.privacyCopy}>You have not blocked any accounts.</Text> : blockedUsers.map(user => <View key={user.id} style={s.blockedRow}><Text style={s.blockedName}>@{user.username}</Text><Pressable onPress={() => void unblock(user.id)}><Text style={s.unblock}>Unblock</Text></Pressable></View>)}</View>
      <Pressable style={[s.button,saving && s.disabled]} disabled={saving} onPress={save}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save profile</Text>}
      </Pressable>
      <Pressable style={s.notificationButton} onPress={() => router.push("/account-privacy")}><Text style={s.notificationText}>Account & privacy</Text></Pressable>
      <Pressable style={s.signout} onPress={signOut}><Text style={s.signoutText}>Sign out</Text></Pressable>
      <Text style={s.note}>Username: 3–20 lowercase letters, numbers or underscores. Private accounts require approval for new followers. Media visibility rules are still being built; uploaded media remains in your private library.</Text>
    </View>
  );
}

const s=StyleSheet.create({
  center:{flex:1,backgroundColor:"#080B14",alignItems:"center",justifyContent:"center",gap:12},
  pageHeader:{width:"100%",flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:22},
  pageHeaderTitle:{color:"#FFFFFF",fontSize:22,fontWeight:"900"},
  pageHeaderActions:{flexDirection:"row",gap:8},
  headerAction:{backgroundColor:"#17142A",borderColor:"#49377C",borderWidth:1,borderRadius:10,paddingHorizontal:13,paddingVertical:9},
  headerActionText:{color:"#D6CCFF",fontSize:11,fontWeight:"800"},
  screen:{flex:1,backgroundColor:"#080B14",alignItems:"center",padding:22,paddingTop:36},
  avatar:{width:82,height:82,borderRadius:41,backgroundColor:"#6D4AFF",alignItems:"center",justifyContent:"center",marginBottom:12},
  initial:{color:"white",fontSize:34,fontWeight:"900"},
  title:{color:"white",fontSize:22,fontWeight:"900",marginTop:8,marginBottom:6},
  email:{color:"#929CB2",fontSize:12,marginBottom:18},
  copy:{color:"#9099B0",fontSize:13,marginTop:10,textAlign:"center",lineHeight:20},
  input:{width:"100%",backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,color:"#fff",padding:14,marginBottom:11,fontSize:14},
  bio:{minHeight:82,textAlignVertical:"top"},
  button:{backgroundColor:"#6D4AFF",borderRadius:13,paddingVertical:15,paddingHorizontal:24,marginTop:5,minWidth:190,alignItems:"center"},
  buttonText:{color:"#fff",fontWeight:"800",fontSize:13},
  disabled:{opacity:.5},
  signout:{padding:15},
  signoutText:{color:"#FCA5A5",fontWeight:"700",fontSize:12},
  note:{color:"#69748D",fontSize:10,marginTop:15,textAlign:"center",lineHeight:16},
  privacyRow:{width:"100%",flexDirection:"row",alignItems:"center",gap:14,backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,padding:14,marginTop:2,marginBottom:10},
  stats:{flexDirection:"row",gap:36,marginBottom:18},
  premiumButton:{backgroundColor:"#211A42",borderWidth:1,borderColor:"#5944A8",borderRadius:12,paddingVertical:11,paddingHorizontal:18,marginBottom:12},
  creatorButton:{backgroundColor:"#211A42",borderWidth:1,borderColor:"#5944A8",borderRadius:12,paddingVertical:11,paddingHorizontal:18,marginBottom:16},
  creatorButtonText:{color:"#D6CCFF",fontSize:12,fontWeight:"800"},
  actionRow:{flexDirection:"row",gap:8,marginBottom:15},
  notificationButton:{backgroundColor:"#111827",borderWidth:1,borderColor:"#303A50",borderRadius:12,paddingVertical:10,paddingHorizontal:14},
  moderationButton:{backgroundColor:"#302018",borderWidth:1,borderColor:"#8A5428",borderRadius:12,paddingVertical:10,paddingHorizontal:18,marginBottom:12},
  notificationText:{color:"#D1D5DB",fontSize:11,fontWeight:"700"},
  stat:{alignItems:"center"},
  statNumber:{color:"#FFFFFF",fontSize:18,fontWeight:"900"},
  statLabel:{color:"#929CB2",fontSize:10,marginTop:3},
  privacyTitle:{color:"#FFFFFF",fontSize:13,fontWeight:"800"},
  privacyCopy:{color:"#929CB2",fontSize:10,lineHeight:15,marginTop:4},
  blockedSection:{width:"100%",backgroundColor:"#111827",borderColor:"#303A50",borderWidth:1,borderRadius:13,padding:14,marginTop:4},
  blockedRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingTop:12},
  blockedName:{color:"#E5E7EB",fontSize:12},
  unblock:{color:"#C4B5FD",fontSize:11,fontWeight:"800"}
});
