import { supabase } from "./supabase";

const BUCKET = "user-media";
const MAX_BYTES = 25 * 1024 * 1024;
const MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export type MediaUploadInput = {
  uri: string;
  mimeType: string;
  fileSizeBytes: number;
  mediaType: "image" | "video";
  caption?: string;
  fileName?: string;
};

export type UserMedia = {
  id: string;
  user_id: string;
  storage_path: string;
  media_type: "image" | "video";
  mime_type: string;
  file_size_bytes: number;
  caption: string;
  created_at: string;
};

function extensionFor(mimeType: string) {
  switch (mimeType) {
    case "image/jpeg": return "jpg";
    case "image/png": return "png";
    case "image/webp": return "webp";
    case "video/mp4": return "mp4";
    case "video/quicktime": return "mov";
    default: throw new Error("This file type is not supported.");
  }
}

export async function uploadUserMedia(input: MediaUploadInput): Promise<UserMedia> {
  if (!MIME_TYPES.has(input.mimeType)) throw new Error("Choose a JPG, PNG, WEBP, MP4 or MOV file.");
  if (!Number.isFinite(input.fileSizeBytes) || input.fileSizeBytes <= 0 || input.fileSizeBytes > MAX_BYTES) {
    throw new Error("Files must be 25 MB or smaller.");
  }
  if (input.mediaType === "image" && !input.mimeType.startsWith("image/")) {
    throw new Error("The selected file is not an image.");
  }
  if (input.mediaType === "video" && !input.mimeType.startsWith("video/")) {
    throw new Error("The selected file is not a video.");
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in before uploading media.");

  const extension = extensionFor(input.mimeType);
  const path = user.id + "/" + Date.now() + "-" + Math.random().toString(36).slice(2) + "." + extension;
  const response = await fetch(input.uri);
  if (!response.ok) throw new Error("Could not read the selected file.");
  const body = await response.blob();
  if (!body.size || body.size > MAX_BYTES) {
    throw new Error("The selected file must be between 1 byte and 25 MB.");
  }

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, body, {
    contentType: input.mimeType,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data, error: recordError } = await supabase
    .from("user_media")
    .insert({
      user_id: user.id,
      storage_path: path,
      media_type: input.mediaType,
      mime_type: input.mimeType,
      file_size_bytes: body.size,
      caption: (input.caption ?? "").slice(0, 500),
    })
    .select("*")
    .single();

  if (recordError) {
    const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([path]);
    if (cleanupError) {
      throw new Error(`Media metadata could not be saved, and storage cleanup also failed. The uploaded file may remain in your private storage. Please retry or contact support. Original error: ${recordError.message}`);
    }
    throw recordError;
  }
  return data as UserMedia;
}

export async function listMyMedia(limit = 30): Promise<UserMedia[]> {
  const safeLimit = Math.max(1, Math.min(Math.floor(limit), 100));
  const { data, error } = await supabase
    .from("user_media")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) throw error;
  return (data ?? []) as UserMedia[];
}

export async function createMyMediaUrl(storagePath: string, expiresInSeconds = 300): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteMyMedia(item: UserMedia): Promise<void> {
  const { error: fileError } = await supabase.storage.from(BUCKET).remove([item.storage_path]);
  if (fileError) throw fileError;
  const { error: rowError } = await supabase.from("user_media").delete().eq("id", item.id);
  if (rowError) throw rowError;
}
