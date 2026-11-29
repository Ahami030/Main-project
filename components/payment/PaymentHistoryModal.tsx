"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { HistoryEntry } from "./PaymentHistoryTimeline";
import PaymentReceiptDocument from "./PaymentReceiptDocument";
import type { PaymentReceiptProps } from "./PaymentReceiptDocument";

interface Proof {
  _id: string;
  proofNumber: string;
  billingNumber: string;
  poNumbers: string[];
  customerName: string;
  customerEmail: string;
  status: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  bankName: string;
  referenceNumber: string;
  reviewedAt: string | null;
  rejectionReason?: string;
  installmentNumber: number;
  history: HistoryEntry[];
  createdAt: string;
}

function IconEye() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-3.5 h-3.5">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function IconPrint() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-4 h-4">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2m-12 0h12v6H6v-6z" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-6 h-6">
      <path strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" d="M5 12l5 5L20 7" />
    </svg>
  );
}

function IconReceipt() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-3.5 h-3.5">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />
    </svg>
  );
}

function IconArrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-4 h-4">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

// status chip: amber = waiting for review, green = approved, red = rejected
const STATUS: Record<string, { label: string; chip: string; dot: string }> = {
  pending:  { label: "รอตรวจสอบ",  chip: "bg-warning/15 text-base-content/80", dot: "bg-warning" },
  approved: { label: "อนุมัติแล้ว", chip: "bg-success/10 text-success",         dot: "bg-success" },
  rejected: { label: "ไม่อนุมัติ",   chip: "bg-error/10 text-error",             dot: "bg-error" },
};

// per-proof timeline — same actions PaymentHistoryTimeline knows
const ACTION_LABEL: Record<string, string> = {
  submitted: "ส่งหลักฐาน", resubmitted: "ส่งใหม่", approved: "อนุมัติ", rejected: "ไม่อนุมัติ",
};
const ACTION_DOT: Record<string, string> = {
  submitted: "bg-base-content/30", resubmitted: "bg-warning", approved: "bg-success", rejected: "bg-error",
};

interface Props {
  billingKey: string;
  isGroup:    boolean;
  label:      string;
  onClose:    () => void;
}

const fmtBaht = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString("th-TH", { year: "2-digit", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export default function PaymentHistoryModal({ billingKey, isGroup, label, onClose }: Props) {
  const router = useRouter();
  const [loading, setLoading]         = useState(true);
  const [proofs, setProofs]           = useState<Proof[]>([]);
  const [billingTotal, setBillingTotal] = useState(0);
  const [viewingProof, setViewingProof] = useState<Proof | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const param = isGroup ? `billingId=${billingKey}` : `poId=${billingKey}`;
        const [proofsRes, infoRes] = await Promise.all([
          fetch(`/api/payment-proof?${param}`),
          fetch(isGroup ? `/api/billing/${billingKey}` : `/api/po/${billingKey}`),
        ]);

        const proofsData: Proof[] = proofsRes.ok ? await proofsRes.json() : [];
        let total = 0;
        if (infoRes.ok) {
          const info = await infoRes.json();
          total = (info.taxInvoices ?? []).reduce(
            (s: number, inv: { amount: number }) => s + (inv.amount ?? 0), 0
          );
        }

        if (!cancelled) {
          setProofs(proofsData.sort((a, b) => a.installmentNumber - b.installmentNumber));
          setBillingTotal(total);
        }
      } catch {
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [billingKey, isGroup]);

  // Esc closes — the receipt viewer on top closes first
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (viewingProof) setViewingProof(null);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [viewingProof, onClose]);

  // ── amounts: only approved proofs count as paid; pending ones are already sent ──
  const totalPaid    = proofs.filter((p) => p.status === "approved").reduce((s, p) => s + p.amount, 0);
  const totalPending = proofs.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const remaining    = billingTotal > 0 ? Math.max(0, billingTotal - totalPaid) : 0;
  const toPay        = Math.max(0, remaining - totalPending); // still to transfer — never ask to pay twice
  const isFullyPaid  = billingTotal > 0 && remaining === 0;
  const paidPct      = billingTotal > 0 ? Math.min(100, (totalPaid / billingTotal) * 100) : 0;
  const pendingPct   = billingTotal > 0 ? Math.min(100 - paidPct, (totalPending / billingTotal) * 100) : 0;
  const payHref      = `/Client/payment/${billingKey}${isGroup ? "" : "?t=po"}`; // same target as the dashboard card

  return (
    <>
    {/* phone: bottom sheet · bigger screens: centred box */}
    <dialog className="modal modal-open modal-bottom sm:modal-middle" aria-labelledby="pay-history-title">
      <div className="modal-box relative flex max-h-[92vh] max-w-lg flex-col overflow-hidden p-0 sm:rounded-3xl">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5 sm:pt-6">
          <span className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-base-300 sm:hidden" />
          <div className="min-w-0">
            <h3 id="pay-history-title" className="text-lg font-medium">ประวัติการชำระเงิน</h3>
            <p className="mt-0.5 truncate text-sm text-base-content/55">{label}</p>
          </div>
          <button className="btn btn-ghost btn-circle -mr-2 shrink-0" onClick={onClose} aria-label="ปิด">
            <IconClose />
          </button>
        </div>

        {/* Body (scrolls) */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-lg text-primary" />
            </div>
          ) : proofs.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-base-300 px-4 py-8 text-center text-sm text-base-content/55">
              ยังไม่มีประวัติการชำระเงิน
            </p>
          ) : (
            <>
              {/* Summary — "what's left to pay" matters most, so it's the biggest number */}
              {billingTotal > 0 && (
                <div className="mt-3 rounded-2xl border border-base-300 bg-base-100 p-5">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-sm text-base-content/55">{isFullyPaid || toPay === 0 ? "สถานะ" : "ยอดคงเหลือ"}</p>
                      {isFullyPaid ? (
                        <p className="mt-1 flex items-center gap-2 text-2xl font-medium text-success">
                          <IconCheck /> ชำระครบแล้ว
                        </p>
                      ) : toPay === 0 ? (
                        <p className="mt-1 text-2xl font-medium text-warning">รอตรวจสอบยอดสุดท้าย</p>
                      ) : (
                        <p className="mt-1 text-[32px] font-medium leading-none tracking-tight tabular-nums">
                          {fmtBaht(toPay)} <span className="text-lg font-normal text-base-content/55">฿</span>
                        </p>
                      )}
                    </div>
                    <p className="pb-0.5 text-sm text-base-content/55 tabular-nums">{Math.round(paidPct)}%</p>
                  </div>

                  {/* progress: solid = approved, striped = waiting for review */}
                  <div
                    className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-base-200"
                    role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(paidPct)}
                  >
                    <div className="h-full bg-success transition-all duration-500" style={{ width: `${paidPct}%` }} />
                    {pendingPct > 0 && (
                      <div
                        className="h-full bg-warning/70"
                        style={{
                          width: `${pendingPct}%`,
                          backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,.5) 0 4px, transparent 4px 8px)",
                        }}
                      />
                    )}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    <dt className="text-base-content/55">ยอดรวม</dt>
                    <dd className="text-right tabular-nums">{fmtBaht(billingTotal)} ฿</dd>
                    <dt className="flex items-center gap-1.5 text-base-content/55">
                      <span className="h-2 w-2 rounded-full bg-success" /> ชำระแล้ว
                    </dt>
                    <dd className="text-right tabular-nums">{fmtBaht(totalPaid)} ฿</dd>
                    {totalPending > 0 && (
                      <>
                        <dt className="flex items-center gap-1.5 text-base-content/55">
                          <span className="h-2 w-2 rounded-full bg-warning/70" /> รอตรวจสอบ
                        </dt>
                        <dd className="text-right tabular-nums">{fmtBaht(totalPending)} ฿</dd>
                      </>
                    )}
                  </dl>
                </div>
              )}

              {/* Proofs — each carries its own timeline (replaces the separate merged timeline) */}
              <h4 className="mb-3 mt-6 text-sm font-medium">
                รายการชำระ <span className="font-normal text-base-content/40">{proofs.length}</span>
              </h4>
              <ul className="space-y-3">
                {proofs.map((proof) => {
                  const st = STATUS[proof.status] ?? STATUS.pending;
                  const history = [...(proof.history ?? [])].sort(
                    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                  );
                  const reasonShown = history.some((h) => h.action === "rejected" && h.note);
                  return (
                    <li key={proof._id} className="rounded-2xl border border-base-300 bg-base-100 p-4">
                      <div className="flex items-start gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-base-200 text-xs font-medium text-base-content/60"
                          title={`งวดที่ ${proof.installmentNumber}`}
                        >
                          {proof.installmentNumber}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="truncate text-sm font-medium">{proof.proofNumber}</p>
                            <p className="shrink-0 text-sm font-medium tabular-nums">{fmtBaht(proof.amount)} ฿</p>
                          </div>
                          <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${st.chip}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </div>
                      </div>

                      {history.length > 0 && (
                        <ol className="ml-[18px] mt-3 space-y-2 border-l border-base-300 pl-[22px] text-xs text-base-content/60">
                          {history.map((h, i) => (
                            <li key={i} className="relative">
                              <span className={`absolute -left-[26px] top-1 h-2 w-2 rounded-full ring-2 ring-base-100 ${ACTION_DOT[h.action] ?? "bg-base-300"}`} />
                              {ACTION_LABEL[h.action] ?? h.action}
                              {h.actorName && ` · ${h.actorName}`}
                              <span className="text-base-content/40"> · {fmtDateTime(h.timestamp)}</span>
                              {h.amount != null && <span className="text-base-content/40"> · {fmtBaht(h.amount)} ฿</span>}
                              {h.note && (
                                <span className={`mt-0.5 block ${h.action === "rejected" ? "text-error" : "italic text-base-content/50"}`}>
                                  {h.action === "rejected" ? `เหตุผล: ${h.note}` : h.note}
                                </span>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                      {proof.status === "rejected" && proof.rejectionReason && !reasonShown && (
                        <p className="mt-2 text-xs text-error">เหตุผล: {proof.rejectionReason}</p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={`/api/payment-proof/file?id=${proof._id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm h-9 min-h-9 rounded-full border-base-300 bg-transparent font-normal gap-1.5 shadow-none hover:bg-base-200"
                        >
                          <IconEye /> ดูหลักฐาน
                        </a>
                        {proof.status === "approved" && (
                          <button
                            type="button"
                            className="btn btn-sm h-9 min-h-9 rounded-full border-success/30 bg-success/10 text-success font-normal gap-1.5 shadow-none hover:bg-success/15"
                            onClick={() => setViewingProof(proof)}
                          >
                            <IconReceipt /> ดูใบเสร็จ
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Footer — stays at the bottom while the list scrolls */}
        {!loading && billingTotal > 0 && !isFullyPaid && (
          <div className="border-t border-base-300 bg-base-100 px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {toPay > 0 && (
              <button
                type="button"
                className="btn btn-primary h-12 w-full rounded-full font-medium gap-2"
                onClick={() => router.push(payHref)}
              >
                ชำระส่วนที่เหลือ {fmtBaht(toPay)} ฿ <IconArrow />
              </button>
            )}
            {totalPending > 0 && (
              <p className={`text-center text-xs text-base-content/55 ${toPay > 0 ? "mt-2" : ""}`}>
                ยอด {fmtBaht(totalPending)} ฿ กำลังรอตรวจสอบ ไม่ต้องชำระซ้ำ
              </p>
            )}
          </div>
        )}
      </div>

      <div className="modal-backdrop" onClick={onClose} />
    </dialog>

    {viewingProof && typeof document !== "undefined" && createPortal(
      <dialog className="modal modal-open receipt-print-dialog" style={{ zIndex: 1000 }}>
        {/* While printing the receipt, hide the entire app behind it (the
            dashboard's min-h-screen would otherwise leave a blank first page).
            The receipt dialog is portaled directly under <body>. */}
        <style>{`@media print { body > *:not(.receipt-print-dialog) { display: none !important; } }`}</style>
        <div className="modal-box receipt-print-box max-w-4xl p-0 overflow-hidden">
          <div className="print:hidden sticky top-0 z-10 bg-base-100 border-b border-base-300 px-4 py-3 flex items-center justify-between">
            <h3 className="font-semibold text-sm">ใบเสร็จรับเงิน</h3>
            <div className="flex items-center gap-2">
              <button className="btn btn-sm btn-primary gap-1.5" onClick={() => window.print()}>
                <IconPrint /> พิมพ์ / บันทึกเป็น PDF
              </button>
              <button className="btn btn-sm btn-circle btn-ghost" onClick={() => setViewingProof(null)} aria-label="ปิด">
                <IconClose />
              </button>
            </div>
          </div>
          <div className="overflow-y-auto max-h-[80vh] py-6 bg-base-200">
            <PaymentReceiptDocument
              receipt={{
                proofNumber:       viewingProof.proofNumber,
                billingNumber:     viewingProof.billingNumber,
                poNumbers:         viewingProof.poNumbers ?? [],
                customerName:      viewingProof.customerName,
                customerEmail:     viewingProof.customerEmail,
                amount:            viewingProof.amount,
                paymentDate:       viewingProof.paymentDate,
                paymentMethod:     viewingProof.paymentMethod,
                bankName:          viewingProof.bankName,
                referenceNumber:   viewingProof.referenceNumber,
                approvedAt:        viewingProof.reviewedAt ?? viewingProof.createdAt,
                installmentNumber: viewingProof.installmentNumber,
              } satisfies PaymentReceiptProps["receipt"]}
            />
          </div>
        </div>
        <div className="modal-backdrop" onClick={() => setViewingProof(null)} />
      </dialog>,
      document.body
    )}
    </>
  );
}
