"use client";

import { useEffect, useState, useCallback } from "react";
import { poll } from "@/lib/poll";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import PaymentStatusBadge from "@/components/payment/PaymentStatusBadge";
import {
  AdminPage, PageHeader, StatCards, FilterTabs, SearchBar, TableCard, HeadRow, Th, Tr, Td,
  DocCell, PersonCell, StatusBadge, Money, RowLink, LoadingCard, EmptyCard, MobileRow, type TabItem,
} from "@/components/admin/AdminUI";

interface PaymentProof {
  _id: string;
  proofNumber: string;
  billingNumber: string;
  billingId: string;
  customerName: string;
  customerEmail: string;
  poNumbers: string[];
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  bankName: string;
  status: string;
  installmentNumber: number;
  createdAt: string;
  reviewedAt: string | null;
}

const METHOD_LABEL: Record<string, string> = {
  bank_transfer: "โอนเงิน",
  cash:          "เงินสด",
  cheque:        "เช็ค",
};

const fmt = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });

export default function AdminPaymentsListPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const billingIdParam = searchParams.get("billingId");

  const [proofs, setProofs]   = useState<PaymentProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [search, setSearch]   = useState(billingIdParam ? "" : "");

  const isAdmin = (session?.user as { role?: string })?.role === "admin";

  const fetchProofs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/payment-proof");
      if (res.ok) setProofs(await res.json());
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProofs(); }, [fetchProofs]);
  useEffect(() => {
    return poll(() => fetchProofs(true), 10000);
  }, [fetchProofs]);

  useEffect(() => {
    if (session && !isAdmin) router.replace("/");
  }, [session, isAdmin, router]);

  const filtered = proofs.filter((p) => {
    if (billingIdParam && p.billingId !== billingIdParam) return false;
    if (filter !== "all" && p.status !== filter) return false;
    const q = search.toLowerCase();
    return !q ||
      p.proofNumber.toLowerCase().includes(q) ||
      p.customerName.toLowerCase().includes(q) ||
      p.billingNumber.toLowerCase().includes(q) ||
      p.poNumbers.some((n) => n.toLowerCase().includes(q));
  });

  // Financial summary
  const pendingTotal   = proofs.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const approvedTotal  = proofs.filter((p) => p.status === "approved").reduce((s, p) => s + p.amount, 0);
  const pendingCount   = proofs.filter((p) => p.status === "pending").length;
  const rejectedCount  = proofs.filter((p) => p.status === "rejected").length;

  if (!session) return null;
  if (!isAdmin) return null;

  const approvedCount = proofs.filter((p) => p.status === "approved").length;
  const tabs: TabItem<typeof filter>[] = [
    { key: "all",      label: "ทั้งหมด", count: proofs.length },
    { key: "pending",  label: "รอตรวจสอบ", count: pendingCount, alert: true },
    { key: "approved", label: "อนุมัติแล้ว", count: approvedCount },
    { key: "rejected", label: "ถูกปฏิเสธ", count: rejectedCount },
  ];
  const open = (proof: PaymentProof) => router.push(`/Admin/payments/${proof._id}`);
  const poText = (proof: PaymentProof) =>
    `${proof.poNumbers?.slice(0, 2).join(", ") ?? ""}${(proof.poNumbers?.length ?? 0) > 2 ? "..." : ""}`;
  const round = (proof: PaymentProof) =>
    proof.installmentNumber > 1 ? <StatusBadge>งวดที่ {proof.installmentNumber}</StatusBadge> : null;

  return (
    <AdminPage>
      <PageHeader
        title="หลักฐานการชำระเงิน"
        badge={pendingCount > 0 ? { label: `${pendingCount} รอตรวจ`, alert: true } : undefined}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            ตรวจสอบและอนุมัติหลักฐานการโอนเงินจากลูกค้า
            {billingIdParam && (
              <>
                <span className="badge badge-primary badge-xs">กรองตามใบวางบิล</span>
                <button type="button" className="link link-primary" onClick={() => router.push("/Admin/payments")}>ล้างตัวกรอง</button>
              </>
            )}
          </span>
        }
        onBack={() => router.push("/Admin")}
      />

      <StatCards items={[
        { label: "รอตรวจสอบ", value: `${pendingCount} รายการ`, sub: `${fmt(pendingTotal)} บาท`, tone: pendingCount ? "warning" : "neutral", icon: "clock" },
        { label: "อนุมัติแล้ว", value: `${fmt(approvedTotal)} ฿`, sub: `${approvedCount} รายการ`, tone: "success", icon: "check" },
        { label: "ถูกปฏิเสธ", value: `${rejectedCount} รายการ`, sub: "รอลูกค้าส่งใหม่", tone: rejectedCount ? "error" : "neutral", icon: "xcircle" },
      ]} />

      <FilterTabs tabs={tabs} value={filter} onChange={setFilter} />
      <SearchBar value={search} onChange={setSearch} placeholder="ค้นหาเลขหลักฐาน, ลูกค้า, เลขใบวางบิล หรือ PO…" />

      {loading ? (
        <LoadingCard />
      ) : filtered.length === 0 ? (
        <EmptyCard icon="receipt" title="ไม่พบรายการ" onClear={search ? () => setSearch("") : undefined} />
      ) : (
        <TableCard
          minWidth={900}
          mobile={filtered.map((proof) => (
            <MobileRow
              key={proof._id}
              icon="receipt"
              attention={proof.status === "pending"}
              title={proof.proofNumber}
              badges={<>{round(proof)}<PaymentStatusBadge status={proof.status as "pending" | "approved" | "rejected"} size="sm" /></>}
              sub={`${proof.customerName} · ${proof.billingNumber}`}
              right={<>
                <Money value={proof.amount} tone="neutral" suffix=" ฿" />
                <p className="text-[10px] text-base-content/40 mt-0.5">
                  {METHOD_LABEL[proof.paymentMethod] ?? proof.paymentMethod} · {fmtDate(proof.paymentDate)}
                </p>
              </>}
              onClick={() => open(proof)}
            />
          ))}
        >
          <HeadRow>
            <Th>เลขที่หลักฐาน</Th><Th>ลูกค้า</Th><Th>ใบวางบิล</Th><Th align="right">ยอดเงิน</Th>
            <Th>วิธีชำระ</Th><Th>วันที่โอน</Th><Th>สถานะ</Th><Th align="right" />
          </HeadRow>
          <tbody>
            {filtered.map((proof) => (
              <Tr key={proof._id} attention={proof.status === "pending"} onClick={() => open(proof)}>
                <Td><DocCell icon="receipt" title={proof.proofNumber} attention={proof.status === "pending"} badges={round(proof)} /></Td>
                <Td><PersonCell name={proof.customerName} email={proof.customerEmail} /></Td>
                <Td>
                  <p className="text-sm text-base-content/80">{proof.billingNumber}</p>
                  {poText(proof) && <p className="text-[11px] text-base-content/40">{poText(proof)}</p>}
                </Td>
                <Td align="right"><Money value={proof.amount} tone="neutral" suffix=" ฿" /></Td>
                <Td muted>{METHOD_LABEL[proof.paymentMethod] ?? proof.paymentMethod}</Td>
                <Td muted className="whitespace-nowrap">{fmtDate(proof.paymentDate)}</Td>
                <Td><PaymentStatusBadge status={proof.status as "pending" | "approved" | "rejected"} size="sm" /></Td>
                <Td align="right"><RowLink onClick={() => open(proof)}>ตรวจสอบ</RowLink></Td>
              </Tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </AdminPage>
  );
}
