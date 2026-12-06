/**
 * Web-only E2EE adapter.
 *
 * The Signal Protocol client and SQLCipher-backed local message store are
 * native-only. Keeping this adapter separate prevents Metro from bundling
 * expo-sqlite's native/web worker and WASM dependencies into the web export.
 * Web chats remain explicitly marked as transport-encrypted only; they never
 * claim end-to-end encryption and never invoke the native E2EE implementation.
 */
export const isE2EEConfigured = false;

const unavailable = async (): Promise<never> => {
  throw new Error("End-to-end encrypted messaging is currently available only in the FLUIXX Android and iOS apps.");
};

export async function startE2EE(_onConversationChanged?: (conversationId: string) => void) {
  return unavailable();
}

export function stopE2EEListener(_onConversationChanged: (conversationId: string) => void): void {}

export async function stopE2EE(): Promise<void> {}

export async function getE2EEPeerRelayId(_peerAppUserId: string): Promise<string> {
  return unavailable();
}

export async function listE2EEMessages(_conversationId: string, _ownRelayUserId: string): Promise<any[]> {
  return unavailable();
}

export async function sendE2EEReadReceipts(_conversationId: string, _peerRelayUserId: string, _ownRelayUserId: string): Promise<void> {
  return unavailable();
}

export async function sendE2EEText(_conversationId: string, _peerRelayUserId: string, _body: string): Promise<any> {
  return unavailable();
}

export async function sendE2EEAttachment(
  _conversationId: string,
  _peerRelayUserId: string,
  _uri: string,
  _mimeType: string,
  _mediaType: "image" | "video" | "voice",
  _caption?: string,
): Promise<any> {
  return unavailable();
}

export async function downloadE2EEAttachment(_messageId: string, _conversationId: string): Promise<string> {
  return unavailable();
}

export async function editE2EEText(_conversationId: string, _peerRelayUserId: string, _messageId: string, _body: string): Promise<void> {
  return unavailable();
}

export async function deleteE2EEText(_conversationId: string, _peerRelayUserId: string, _messageId: string): Promise<void> {
  return unavailable();
}

export async function joinE2EEAccount(
  _onLinkCode: (code: string) => void,
  _confirmAccount: (account: { accountAddress: string }) => boolean | Promise<boolean>,
): Promise<any> {
  return unavailable();
}

export async function approveE2EEDeviceLink(_linkCode: string): Promise<any> {
  return unavailable();
}

export async function listE2EEDevices(): Promise<any[]> {
  return unavailable();
}

export async function removeE2EEDevice(_deviceId: number): Promise<void> {
  return unavailable();
}

export async function registerE2EERelayPushWake(_token: string): Promise<void> {
  return unavailable();
}

export async function removeE2EERelayPushWake(): Promise<void> {
  return unavailable();
}

export async function pullE2EEAfterWake(): Promise<void> {
  return unavailable();
}

export async function getE2EESafetyNumber(_peerRelayUserId: string): Promise<any> {
  return unavailable();
}

export async function confirmE2EESafetyNumber(_confirmation: any): Promise<void> {
  return unavailable();
}
