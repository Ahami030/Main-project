// app/api/client/summary/route.ts
// Client dashboard poll: quotations + POs in one call (was two separate polls).
// Reuses the original handlers so the data is exactly what /api/quotation and /api/po return.
import { NextRequest, NextResponse } from "next/server";
import { GET as getQuotations } from "@/app/api/quotation/route";
import { GET as getPOs } from "@/app/api/po/route";

export async function GET(req: NextRequest) {
  const [q, p] = await Promise.all([getQuotations(), getPOs(req)]);
  if (!q.ok) return q; // 401 etc. — same as before
  if (!p.ok) return p;
  const { quotations } = await q.json();
  return NextResponse.json({ quotations, poOrders: await p.json() });
}
