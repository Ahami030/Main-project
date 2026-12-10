import { put, del } from "@vercel/blob";
import { writeFile, mkdir, readFile, unlink } from "fs/promises";
import path from "path";

// One place for file I/O. NEXT_PUBLIC_LOCAL_UPLOADS=1 (.env.local only, never on Vercel)
// writes to ./uploads; otherwise Vercel Blob. Reads/deletes go by the stored path itself,
// so "/uploads/..." and blob URLs both keep working whichever mode is on.
export const LOCAL = process.env.NEXT_PUBLIC_LOCAL_UPLOADS === "1";

const ROOT = path.join(process.cwd(), "uploads");

const MIME: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  gif: "image/gif", webp: "image/webp", heic: "image/heic",
};

// "/uploads/a/b.pdf" → absolute path, or null if it escapes ROOT ("../.env.local")
function localPath(url: string) {
  if (!url.startsWith("/uploads/")) return null;
  const abs = path.resolve(ROOT, url.slice("/uploads/".length));
  return abs.startsWith(ROOT + path.sep) ? abs : null;
}

// Only real Blob hosts get the token — never send it to an arbitrary URL
function isBlobUrl(url: string) {
  try { return new URL(url).hostname.endsWith(".blob.vercel-storage.com"); } catch { return false; }
}

export async function saveFile(name: string, file: Blob): Promise<string> {
  if (!LOCAL) return (await put(name, file, { access: "private" })).url;
  const abs = localPath(`/uploads/${name}`);
  if (!abs) throw new Error("bad file name");
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}

export async function openFile(url: string): Promise<Response | null> {
  if (isBlobUrl(url)) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN ?? ""}` } });
    return res.ok ? res : null;
  }
  const abs = localPath(url);
  if (!abs) return null;
  try {
    const buf = await readFile(abs);
    const ext = abs.split(".").pop()?.toLowerCase() ?? "";
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": MIME[ext] ?? "application/octet-stream" } });
  } catch {
    return null;
  }
}

export async function removeFile(url?: string | null) {
  if (!url) return;
  try {
    if (isBlobUrl(url)) await del(url);
    else { const abs = localPath(url); if (abs) await unlink(abs); }
  } catch {}
}
