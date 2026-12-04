import { ScrollView, StyleSheet, Text, View } from "react-native";

const stories = ["Your story", "mila", "tobi", "amara", "jay"];

export default function HomeScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.top}>
        <View>
          <Text style={styles.wordmark}>FLUIXX</Text>
          <Text style={styles.tagline}>Connect. Create. Share. Experience.</Text>
        </View>
        <View style={styles.avatar}><Text style={styles.avatarText}>F</Text></View>
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.heading}>Stories</Text>
        <Text style={styles.muted}>See what’s happening</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRow}>
        {stories.map((name, index) => (
          <View key={name} style={styles.story}>
            <View style={[styles.storyRing, index === 0 && styles.ownRing]}>
              <View style={styles.storyInner}><Text style={styles.storyInitial}>{index === 0 ? "+" : name[0].toUpperCase()}</Text></View>
            </View>
            <Text style={styles.storyName}>{name}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.sectionHead}>
        <Text style={styles.heading}>For you</Text>
        <Text style={styles.pill}>PREVIEW</Text>
      </View>
      <View style={styles.post}>
        <View style={styles.postHeader}>
          <View style={styles.smallAvatar}><Text style={styles.smallAvatarText}>A</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.username}>@fluixxcommunity</Text>
            <Text style={styles.muted}>Welcome to something new</Text>
          </View>
          <Text style={styles.more}>•••</Text>
        </View>
        <View style={styles.postVisual}>
          <Text style={styles.visualMark}>✦</Text>
          <Text style={styles.visualTitle}>Your world.{ "\n" }Your people.</Text>
          <Text style={styles.visualCaption}>A new way to connect is coming.</Text>
        </View>
        <View style={styles.actions}>
          <Text style={styles.action}>♡  Like</Text>
          <Text style={styles.action}>◯  Comment</Text>
          <Text style={styles.action}>↗  Share</Text>
        </View>
      </View>
      <Text style={styles.notice}>This is an early interface preview. Posts, stories, accounts and messaging are not connected to a backend yet.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#080B14" },
  content: { padding: 20, paddingTop: 24, paddingBottom: 34 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 30 },
  wordmark: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", letterSpacing: 3 },
  tagline: { color: "#9099B0", fontSize: 11, marginTop: 4 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#6D4AFF", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "white", fontSize: 19, fontWeight: "800" },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14, marginTop: 5 },
  heading: { color: "#F4F5FA", fontSize: 19, fontWeight: "800" },
  muted: { color: "#828CA4", fontSize: 11 },
  storyRow: { gap: 17, paddingBottom: 26 },
  story: { alignItems: "center", width: 58 },
  storyRing: { width: 57, height: 57, borderRadius: 29, borderWidth: 2, borderColor: "#8B5CF6", padding: 3 },
  ownRing: { borderColor: "#46516A", borderStyle: "dashed" },
  storyInner: { flex: 1, borderRadius: 25, backgroundColor: "#202940", alignItems: "center", justifyContent: "center" },
  storyInitial: { color: "#E9E6FF", fontSize: 19, fontWeight: "800" },
  storyName: { color: "#AAB2C5", fontSize: 10, marginTop: 6 },
  pill: { color: "#B9A8FF", fontSize: 9, fontWeight: "800", letterSpacing: 1, backgroundColor: "#211A3B", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 },
  post: { backgroundColor: "#111827", borderRadius: 20, borderWidth: 1, borderColor: "#202A3D", overflow: "hidden" },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  smallAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#29415B", alignItems: "center", justifyContent: "center" },
  smallAvatarText: { color: "white", fontWeight: "800" },
  username: { color: "#F3F4F8", fontSize: 12, fontWeight: "700" },
  more: { color: "#AEB7C9", fontSize: 18 },
  postVisual: { height: 265, backgroundColor: "#211A42", alignItems: "center", justifyContent: "center", padding: 20 },
  visualMark: { color: "#C4B5FD", fontSize: 34, marginBottom: 12 },
  visualTitle: { color: "white", fontSize: 31, lineHeight: 37, fontWeight: "900", textAlign: "center" },
  visualCaption: { color: "#D4CCF7", fontSize: 12, marginTop: 12 },
  actions: { flexDirection: "row", justifyContent: "space-around", padding: 15 },
  action: { color: "#BFC7D8", fontSize: 12, fontWeight: "600" },
  notice: { color: "#69748D", fontSize: 10, lineHeight: 16, marginTop: 17, textAlign: "center" },
});
