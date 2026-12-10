// app/api/admin/pending-counts/route.ts
// Dashboard badges: counted in the DB instead of shipping every PO and payment proof to the
// browser just to .filter().length them. Same auth + scoping as GET /api/po and /api/payment-proof.
import { NextResponse } from "next/server";
import { requireSession, buildUserQuery } from "@/lib/apiAuth";
import { connectMongoDB } from "@/lib/mongo";
import PurchaseOrder from "@/app/models/PurchaseOrder";
import PaymentProof from "@/app/models/PaymentProof";

export async function GET() {
  const sessionOrRes = await requireSession();
  if (sessionOrRes instanceof NextResponse) return sessionOrRes;
  const session = sessionOrRes;

  await connectMongoDB();
  const [po, payment] = await Promise.all([
    PurchaseOrder.countDocuments({ ...buildUserQuery(session), status: "pending" }),
    PaymentProof.countDocuments({ ...buildUserQuery(session, "customerId"), status: "pending" }),
  ]);
  return NextResponse.json({ po, payment });
}
