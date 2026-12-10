import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/apiAuth";
import { openFile } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const sessionOrRes = await requireSession();
  if (sessionOrRes instanceof NextResponse) return sessionOrRes;

  const url = new URL(req.url).searchParams.get("url");
  if (!url) return NextResponse.json({ message: "url required" }, { status: 400 });

  const blobRes = await openFile(url);
  if (!blobRes) {
    console.error(`[chat/file] file not found: ${url}`);
    return NextResponse.json({ message: "File not found" }, { status: 404 });
  }

  const contentType = blobRes.headers.get("Content-Type") || "application/octet-stream";
  return new Response(blobRes.body, {
    headers: {
      "Content-Type": contentType,
      // Blob content is immutable (uuid filename) → cache hard so images don't re-download on remount
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
