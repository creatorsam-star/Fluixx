import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from "react-native";
import { Stack } from "expo-router";
import {
  approveE2EEDeviceLink,
  joinE2EEAccount,
  listE2EEDevices,
  removeE2EEDevice,
  stopE2EE,
} from "../lib/e2ee";
import type { HostedSignalProtocolRelayOwnDevice } from "@open-e2ee/signal-protocol-sdk";

export default function E2EEDevicesScreen() {
  const [devices, setDevices] = useState<readonly HostedSignalProtocolRelayOwnDevice[]>([]);
  const [linkCode, setLinkCode] = useState("");
  const [enteredCode, setEnteredCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Manage the devices linked to your encrypted FLUIXX account.");

  const refresh = useCallback(async () => {
    try {
      const rows = await listE2EEDevices();
      setDevices(rows);
    } catch {
      // A fresh device must join before it can list account devices.
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function beginLink() {
    if (busy) return;
    setBusy(true);
    setStatus("Waiting for approval from your primary device…");
    setLinkCode("");
    try {
      const result = await joinE2EEAccount(
        code => setLinkCode(code),
        account => new Promise<boolean>(resolve => {
          Alert.alert(
            "Confirm encrypted account",
            `This device is being linked to account:\n\n${account.accountAddress}\n\nContinue only if this is your own FLUIXX account.`,
            [
              { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
              { text: "This is my account", onPress: () => resolve(true) },
            ],
            { cancelable: false },
          );
        }),
      );
      setStatus(`This phone is linked as device ${result.deviceId}. Open a direct chat to continue.`);
      setLinkCode("");
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Device linking failed.");
    } finally {
      setBusy(false);
    }
  }

  async function approveLink() {
    if (busy || !enteredCode.trim()) return;
    setBusy(true);
    try {
      const result = await approveE2EEDeviceLink(enteredCode);
      setEnteredCode("");
      setStatus(`Device ${result.deviceId} successfully linked.`);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not approve this device.");
    } finally {
      setBusy(false);
    }
  }

  function removeDevice(device: HostedSignalProtocolRelayOwnDevice) {
    if (device.isPrimary) return;
    Alert.alert("Remove encrypted device?", `Device ${device.deviceId} will lose access to this account's encrypted sessions.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove device", style: "destructive", onPress: () => {
        setBusy(true);
        void removeE2EEDevice(device.deviceId)
          .then(async () => {
            if (device.isCurrent) await stopE2EE();
            setStatus(`Device ${device.deviceId} removed.`);
            await refresh();
          })
          .catch(error => setStatus(error instanceof Error ? error.message : "Could not remove device."))
          .finally(() => setBusy(false));
      }},
    ]);
  }

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: "Encrypted devices", headerStyle: { backgroundColor: "#080B14" }, headerTintColor: "white" }} />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Your encrypted devices</Text>
        <Text style={s.copy}>Link a new phone from its own screen, then enter the short-lived code here on your primary phone. Only approve a device you control.</Text>
        <View style={s.card}>
          <Text style={s.cardTitle}>Approve another phone</Text>
          <TextInput value={enteredCode} onChangeText={setEnteredCode} placeholder="Enter link code from new phone" placeholderTextColor="#737B91" autoCapitalize="characters" autoCorrect={false} style={s.input} />
          <Pressable style={[s.button, (!enteredCode.trim() || busy) && s.disabled]} disabled={!enteredCode.trim() || busy} onPress={() => void approveLink()}>
            <Text style={s.buttonText}>Approve device link</Text>
          </Pressable>
        </View>
        <View style={s.card}>
          <Text style={s.cardTitle}>Link this phone</Text>
          <Text style={s.copy}>Use this on the new phone. A code refreshes when it expires. Enter the current code on your primary phone within 90 seconds.</Text>
          {linkCode ? <Text selectable style={s.code}>{linkCode}</Text> : null}
          <Pressable style={[s.button, busy && s.disabled]} disabled={busy} onPress={() => void beginLink()}>
            <Text style={s.buttonText}>{busy ? "Working…" : "Start linking this phone"}</Text>
          </Pressable>
        </View>
        <View style={s.card}>
          <View style={s.row}><Text style={s.cardTitle}>Linked devices</Text><Pressable onPress={() => void refresh()}><Text style={s.refresh}>Refresh</Text></Pressable></View>
          {devices.length ? devices.map(device => (
            <View key={device.deviceId} style={s.deviceRow}>
              <View style={s.deviceInfo}>
                <Text style={s.deviceName}>{device.name ?? `Device ${device.deviceId}`}{device.isCurrent ? " · This device" : ""}</Text>
                <Text style={s.deviceMeta}>ID {device.deviceId}{device.isPrimary ? " · Primary" : ""}{device.linkedAt ? ` · Linked ${device.linkedAt.toLocaleDateString()}` : ""}</Text>
              </View>
              {!device.isPrimary && <Pressable onPress={() => removeDevice(device)}><Text style={s.remove}>Remove</Text></Pressable>}
            </View>
          )) : <Text style={s.copy}>No device list available yet. Open an encrypted chat on your primary device, or link this phone first.</Text>}
        </View>
        <Text style={s.status}>{status}</Text>
        {busy && <ActivityIndicator color="#B9A7FF" />}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#080B14"},
  content:{padding:18,gap:14,paddingBottom:40},
  title:{fontSize:24,fontWeight:"900",color:"white"},
  copy:{fontSize:13,lineHeight:19,color:"#A7B0C5"},
  card:{backgroundColor:"#111827",borderColor:"#293247",borderWidth:1,borderRadius:16,padding:15,gap:12},
  cardTitle:{fontSize:16,fontWeight:"800",color:"white"},
  input:{backgroundColor:"#080B14",borderColor:"#374151",borderWidth:1,borderRadius:10,padding:13,color:"white"},
  button:{backgroundColor:"#7655E8",padding:13,borderRadius:11,alignItems:"center"},
  buttonText:{color:"white",fontWeight:"800"},
  disabled:{opacity:0.45},
  code:{backgroundColor:"#080B14",borderRadius:10,padding:16,color:"#A7F3D0",fontSize:22,fontWeight:"900",letterSpacing:3,textAlign:"center"},
  row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  refresh:{color:"#C4B5FD",fontWeight:"700"},
  deviceRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:10,borderTopColor:"#293247",borderTopWidth:1},
  deviceInfo:{flex:1,gap:3},
  deviceName:{color:"white",fontWeight:"700"},
  deviceMeta:{color:"#8993AA",fontSize:11},
  remove:{color:"#FCA5A5",fontWeight:"800",padding:8},
  status:{color:"#C4B5FD",fontSize:12,lineHeight:18},
});
