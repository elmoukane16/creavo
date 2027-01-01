/** The media library: file rules, then storing and sharing on the real migrations. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

const { downloadName, fileProblem, filterMedia, folderName, foldersOf, hashOf, MAX_IMAGE, MAX_VIDEO, noFilter, sizeText, sniff } = await import("../src/lib/media/rules.ts");
const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const PNG = (extra = "") => bytes([0x89], "PNG\r\n\x1a\n", extra);
const MP4 = bytes([0, 0, 0, 24], "ftypisom0000");

test("a file is what its first bytes say", () => {
  assert.equal(sniff(bytes([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(sniff(PNG()), "image/png");
  assert.equal(sniff(bytes("RIFF", [1, 2, 3, 4], "WEBP")), "image/webp");
  assert.equal(sniff(MP4), "video/mp4");
  assert.equal(sniff(bytes([0, 0, 0, 24], "ftypqt  ")), "video/quicktime");
  assert.equal(sniff(bytes([0x1a, 0x45, 0xdf, 0xa3])), "video/webm");
  for (const other of [bytes("<svg onload=x>"), bytes("<html>"), bytes([0, 0, 0, 24], "ftypheic"), bytes([0, 0, 0, 24], "ftypavif"), new Uint8Array()]) assert.equal(sniff(other), null);
});

test("size and type limits", () => {
  const f = (size: number) => ({ name: "a", size });
  assert.equal(fileProblem(f(MAX_IMAGE), "image/png"), null);
  assert.match(fileProblem(f(MAX_IMAGE + 1), "image/png")!, /8 MB/);
  assert.equal(fileProblem(f(MAX_VIDEO), "video/mp4"), null);
  assert.match(fileProblem(f(MAX_VIDEO + 1), "video/mp4")!, /25 MB/);
  assert.match(fileProblem(f(5), null)!, /use JPG/);
  assert.match(fileProblem(f(0), "image/png")!, /empty/);
  assert.deepEqual([sizeText(500), sizeText(2_621_440)], ["1 KB", "2.5 MB"]);
});

test("folders, names and filters", () => {
  assert.equal(folderName("  ads ", ["Ads"]), "Ads");
  assert.equal(folderName("New   one", ["Ads"]), "New one");
  assert.equal(downloadName({ name: "a/b: photo.JPEG", mime: "image/webp" }), "a-b- photo.webp");
  const base = { kind: "image", origin: "upload", folder: "", productId: null, name: "Red" } as never as Parameters<typeof filterMedia>[0][number];
  const list = [base, { ...base, name: "Blue", folder: "Ads", productId: "p1", kind: "video" as const }];
  const names = (f: object) => filterMedia(list, { ...noFilter, ...f }, () => "Lampe").map((m) => m.name);
  assert.deepEqual(foldersOf(list), ["Ads"]);
  assert.deepEqual([names({ q: "lamp" }), names({ folder: "-" }), names({ folder: "Ads" }), names({ kind: "image" }), names({ productId: "p1" }), names({ origin: "generated" })], [["Blue"], ["Red"], ["Blue"], ["Red"], ["Blue"], []]);
});

test("the library", async (t) => {
  const local = await startLocalSupabase();
  t.after(() => local.stop());
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const signIn = async (email: string) => {
    const client = createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    assert.equal((await client.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null);
    return client;
  };
  const owner = await signIn(OWNER.email);
  const other = await signIn(MERCHANT.email);
  useClient(owner);
  const repo = await import("../src/lib/media/repository.ts");
  const preview = async () => ({ blob: new Blob(["small"], { type: "image/webp" }), width: 10, height: 10, seconds: null });
  const file = (name: string, data: Uint8Array<ArrayBuffer>) => new File([data], name);
  const stored = async () => (await local.db.query<{ name: string }>("select name from storage.objects where bucket_id = 'media-library'")).rows.length;

  const first = (await repo.uploadMedia(file("lamp.png", PNG("1")), { folder: "Ads" }, preview)).item;

  await t.test("keeps the file, its real type and a small preview", async () => {
    const [m] = await repo.listMedia();
    assert.deepEqual([m.name, m.kind, m.mime, m.folder, m.origin, m.width], ["lamp.png", "image", "image/png", "Ads", "upload", 10]);
    assert.ok(m.thumbUrl);
    const copy = await repo.readMedia(m);
    assert.equal(await hashOf(await copy.arrayBuffer()), m.hash);
    assert.match(await repo.downloadUrl(m), /download=lamp\.png/);
    assert.equal(await stored(), 2);
  });

  await t.test("the same file under another name is not stored again", async () => {
    const again = await repo.uploadMedia(file("other.png", PNG("1")), {}, preview);
    assert.deepEqual([again.duplicate, again.item.id], [true, first.id]);
    assert.equal(await stored(), 2);
  });

  await t.test("a file that is not what it claims, or is damaged, leaves nothing behind", async () => {
    await assert.rejects(repo.uploadMedia(file("x.png", bytes("<svg/onload=alert(1)>")), {}, preview), /use JPG/);
    await assert.rejects(repo.uploadMedia(file("x.png", PNG("2")), {}, async () => { throw new Error("no"); }), /damaged/);
    local.failing.add("POST media_files");
    await assert.rejects(repo.uploadMedia(file("x.png", PNG("2")), {}, preview), /could not be saved/);
    local.failing.delete("POST media_files");
    assert.deepEqual([await stored(), (await repo.listMedia()).length], [2, 1]);
  });

  await t.test("a full library refuses more", async () => {
    const row = (n: number) => `('${OWNER.id}', 'big', 'video', '${OWNER.id}/b${n}.mp4', 'video/mp4', 26214400, '${String(n).padStart(64, "0")}')`;
    await local.db.exec(`insert into public.media_files (owner_id, name, kind, path, mime, size_bytes, hash) values ${Array.from({ length: 11 }, (_, n) => row(n)).join(",")}`);
    await assert.rejects(local.db.exec(`insert into public.media_files (owner_id, name, kind, path, mime, size_bytes, hash) values ${row(12)}`), /MEDIA_FULL/);
    await local.db.exec("delete from public.media_files where name = 'big'");
  });

  await t.test("another merchant sees nothing and cannot point at these files", async () => {
    assert.deepEqual((await other.from("media_files").select("id")).data, []);
    const { id: _i, ownerId: _o, thumbUrl: _t, ...m } = { ...first, ownerId: "" };
    const stolen = { name: m.name, kind: m.kind, path: m.path, mime: m.mime, size_bytes: m.sizeBytes, hash: m.hash };
    assert.ok((await other.from("media_files").insert(stolen)).error);
  });

  await t.test("belongs to a product until that product is deleted, and stays afterwards", async () => {
    const { data } = await owner.from("products").insert({ name: "Lampe", slug: "lampe", price: 10, category: "Other", target_country: "Chad", target_language: "French", target_audience: "", currency: "XAF" }).select("id").single();
    await repo.updateMedia(first.id, { productId: data!.id, name: "New name", folder: "" });
    let [m] = await repo.listMedia();
    assert.deepEqual([m.productId, m.name, m.folder], [data!.id, "New name", ""]);
    await owner.from("products").delete().eq("id", data!.id);
    [m] = await repo.listMedia();
    assert.equal(m.productId, null);
  });

  await t.test("deleting removes the record and both files", async () => {
    await repo.deleteMedia(first);
    assert.deepEqual([await repo.listMedia(), await stored()], [[], 0]);
  });

  await t.test("the migration can be run again", async () => {
    await local.db.exec(readFileSync("supabase/migrations/0015_media_library.sql", "utf8"));
  });
});
