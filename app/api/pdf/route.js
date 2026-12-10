import { NextResponse } from "next/server";
import { saveFile, removeFile } from "@/lib/storage";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongo";
import PDF from "@/app/models/PDF";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  // JSON branch: register a blob the browser already uploaded directly
  // (client upload bypasses the 4.5MB function payload limit for big PDFs)
  if ((req.headers.get("content-type") || "").includes("application/json")) {
    const { url, filename } = await req.json();
    // only Blob URLs here — a client-supplied "/uploads/..." would point at someone else's local file
    if (!url?.startsWith("https://") || !filename) {
      return NextResponse.json({ message: "url and filename required" }, { status: 400 });
    }
    await connectMongoDB();
    const pdf = await PDF.create({
      userId: session.user.id,
      filename,
      path: url,
    });
    return NextResponse.json({
      message: "Upload success",
      pdfId: pdf._id.toString(),
      pdfPath: url,
    });
  }

  const data = await req.formData();
  const file = data.get("file");

  if (!file) {
    return NextResponse.json({ message: "No file" }, { status: 400 });
  }

  if (file.type !== "application/pdf") {
    return NextResponse.json({ message: "Only PDF allowed" }, { status: 400 });
  }

  const filename = `PDF/${Date.now()}-${file.name}`;
  const fileUrl = await saveFile(filename, file);

  await connectMongoDB();

  const pdf = await PDF.create({
    userId: session.user.id,
    filename: file.name,
    path: fileUrl,
  });

  return NextResponse.json({
    message: "Upload success",
    pdfId: pdf._id.toString(),
    pdfPath: fileUrl,
  });
}

export async function DELETE(req) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const pdfId = searchParams.get("pdfId");
  if (!pdfId) {
    return NextResponse.json({ message: "pdfId required" }, { status: 400 });
  }

  await connectMongoDB();
  const record = await PDF.findByIdAndDelete(pdfId);

  await removeFile(record?.path);

  return NextResponse.json({ message: "Deleted" });
}
