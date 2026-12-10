import { upload } from "@vercel/blob/client";

export type PdfUpload = { fileUrl: string; pdfId?: string; pdfPath?: string };

// Browser side of the RFQ PDF upload (customer page + admin "upload for customer").
// Local mode: plain multipart POST to /api/pdf (saved under ./uploads).
// Vercel: direct browser→Blob upload — functions reject bodies > 4.5MB
// (FUNCTION_PAYLOAD_TOO_LARGE on image-layer PDFs) — then register the URL.
export async function uploadPdf(file: File): Promise<PdfUpload> {
  if (process.env.NEXT_PUBLIC_LOCAL_UPLOADS === "1") {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/pdf", { method: "POST", body: fd });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.pdfPath) throw new Error(data?.message ?? `อัปโหลดไฟล์ไม่สำเร็จ (HTTP ${res.status})`);
    return { fileUrl: data.pdfPath, pdfId: data.pdfId, pdfPath: data.pdfPath };
  }

  // access "private" to match the store (public uploads get rejected with HTTP 400)
  const blob = await upload(`PDF/${Date.now()}-${file.name}`, file, {
    access: "private",
    handleUploadUrl: "/api/pdf/upload",
  });
  const res = await fetch("/api/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: blob.url, filename: file.name }),
  });
  const data = res.ok ? await res.json() : {};
  return { fileUrl: blob.url, pdfId: data.pdfId, pdfPath: data.pdfPath };
}
