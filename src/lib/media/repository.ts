import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import { previewOf, type Preview } from "./preview";
import { downloadName, fileProblem, hashOf, sniff, typeOf } from "./rules";
import type { MediaFile, MediaItem, MediaKind, MediaOrigin } from "./types";

const BUCKET = "media-library";
const LINK_SECONDS = 60 * 60;

function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}
const files = () => db().storage.from(BUCKET);

/** The table arrives with migration 0015. Until it is applied, the page says so. */
function fail(error: { code?: string; message?: string }, message: string): never {
  if (error.code === "42P01" || error.code === "PGRST205") throw new Error("The media library needs a database update before it can be used.");
  if (error.message?.includes("MEDIA_FULL")) throw new Error("Your library is full. Delete files you no longer need, then try again.");
  throw new Error(message);
}

function toMedia(row: object): MediaFile {
  const m = fromRow<MediaFile>(row);
  return { ...m, sizeBytes: Number(m.sizeBytes), seconds: m.seconds === null ? null : Number(m.seconds) };
}

/** Supabase accepts a limited number of paths at a time. */
async function withThumbs(list: MediaFile[]): Promise<MediaItem[]> {
  const paths = list.flatMap((m) => (m.thumbPath ? [m.thumbPath] : []));
  const links = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 200) {
    const { data } = await files().createSignedUrls(paths.slice(i, i + 200), LINK_SECONDS);
    data?.forEach((d) => d.path && d.signedUrl && links.set(d.path, d.signedUrl));
  }
  return list.map((m) => ({ ...m, thumbUrl: (m.thumbPath && links.get(m.thumbPath)) || null }));
}

const PAGE = 1000;
export async function listMedia(): Promise<MediaItem[]> {
  const rows: MediaFile[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db().from("media_files").select("*").order("created_at", { ascending: false }).order("id").range(from, from + PAGE - 1);
    if (error) fail(error, "Could not load your media.");
    rows.push(...data.map(toMedia));
    if (data.length < PAGE) return withThumbs(rows);
  }
}

export interface UploadOptions { folder?: string; productId?: string | null; origin?: MediaOrigin }
export type UploadResult = { item: MediaItem; duplicate: boolean };

/** Checks the file, looks for the same one, then stores it with a small preview. Nothing is left behind if a step fails. */
export async function uploadMedia(file: File, options: UploadOptions = {}, preview: (file: Blob, kind: MediaKind) => Promise<Preview> = previewOf): Promise<UploadResult> {
  const mime = sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  const problem = fileProblem(file, mime);
  if (problem) throw new Error(problem);
  const hash = await hashOf(await file.arrayBuffer());
  const same = async () => {
    const { data, error } = await db().from("media_files").select("*").eq("hash", hash).limit(1);
    if (error) fail(error, `${file.name}: could not be checked.`);
    return data.length ? { item: (await withThumbs([toMedia(data[0])]))[0], duplicate: true } : null;
  };
  const existing = await same();
  if (existing) return existing;

  const { kind, extension } = typeOf(mime!)!;
  const small = await preview(file, kind).catch(() => { throw new Error(`${file.name}: this file is damaged or not a real ${kind}.`); });
  const { data: { user } } = await db().auth.getUser();
  if (!user) throw new Error("Your session has ended. Please sign in again.");
  const id = crypto.randomUUID();
  const path = `${user.id}/${id}.${extension}`;
  const thumbPath = small.blob ? `${user.id}/${id}-small.${small.blob.type === "image/webp" ? "webp" : "png"}` : null;
  const put = async (to: string, blob: Blob, contentType: string) => {
    const { error } = await files().upload(to, blob, { contentType, cacheControl: "31536000" });
    if (error) throw new Error(`${file.name}: upload failed. Check your connection and try again.`);
  };
  try {
    await put(path, file, mime!);
    if (thumbPath) await put(thumbPath, small.blob!, small.blob!.type);
    const { data, error } = await db().from("media_files").insert(toRow({
      id, name: file.name.slice(0, 160) || "file", kind, origin: options.origin ?? "upload", folder: options.folder ?? "", productId: options.productId ?? null,
      path, thumbPath, mime, sizeBytes: file.size, width: small.width, height: small.height, seconds: small.seconds, hash,
    })).select("*").single();
    if (!error) return { item: (await withThumbs([toMedia(data)]))[0], duplicate: false };
    if (error.code === "23505") { // the same file, added at the same moment from somewhere else
      const other = await same();
      if (other) { await files().remove(thumbPath ? [path, thumbPath] : [path]); return other; }
    }
    fail(error, `${file.name}: could not be saved.`);
  } catch (e) {
    await files().remove(thumbPath ? [path, thumbPath] : [path]);
    throw e;
  }
}

export async function updateMedia(id: string, patch: Partial<Pick<MediaFile, "name" | "folder" | "productId">>) {
  const { data, error } = await db().from("media_files").update(toRow(patch)).eq("id", id).select("id");
  if (error || !data.length) fail(error ?? {}, "Could not save the change.");
}

/** The record goes first: a leftover file is only wasted space, a record without its file is a broken picture. */
export async function deleteMedia(m: MediaFile) {
  const { error } = await db().from("media_files").delete().eq("id", m.id);
  if (error) fail(error, "Could not delete the file.");
  await files().remove(m.thumbPath ? [m.path, m.thumbPath] : [m.path]);
}

async function link(m: MediaFile, download?: string) {
  const { data, error } = await files().createSignedUrls([m.path], LINK_SECONDS, download ? { download } : undefined);
  const url = data?.[0]?.signedUrl;
  if (error || !url) throw new Error("Could not open the file. Try again.");
  return url;
}
export const mediaUrl = (m: MediaFile) => link(m);
export const downloadUrl = (m: MediaFile) => link(m, downloadName(m));

/** The full file, for a tool that makes its own copy of it. */
export async function readMedia(m: MediaFile): Promise<File> {
  const res = await fetch(await link(m));
  if (!res.ok) throw new Error(`${m.name}: could not be read.`);
  return new File([await res.blob()], downloadName(m), { type: m.mime });
}
