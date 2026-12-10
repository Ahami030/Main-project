import React from "react";
import { bahtText } from "@/lib/bahtText";
import { BANK_ACCOUNTS } from "@/components/payment/BankInfoCard";

export interface TaxInvoice {
  _id?: string;
  ref?: string;
  invoiceNumber: string;
  invoiceDate: string;
  amount: number;
}

export interface BillingNoteProps {
  po: {
    poNumber?: string;          // single PO (old system, no group)
    poNumbers?: string[];       // multi-PO (billing group or single wrapped in array)
    billingGroupId?: string;    // billing group ID for display
    userName: string;
    userEmail: string;
    taxInvoices: TaxInvoice[];
    billedAt?: string | null;
    createdAt: string;
  };
  /** DOM id used as the print/PDF target. Pass "" to render without an id
   *  (e.g. an on-screen modal preview while a separate copy carries the id). */
  domId?: string;
}

const fmt = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string | null | undefined) => {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
};

const addDays = (d: string | null | undefined, days: number) => {
  if (!d) return null;
  const date = new Date(d);
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

const CREDIT_DAYS = 30;
const MIN_ROWS = 8; // empty lines keep the A4 layout steady with few invoices

// ─── Palette (fixed hex — html2canvas/print can't read theme vars) ───────────
const TEAL  = "#115e59";
const TINT  = "#e7f1f0";
const ZEBRA = "#f6f8f8";
const INK   = "#1f2937";
const MUTED = "#6b7280";
const FAINT = "#9ca3af";
const LINE  = "#e5e7eb";

const COMPANY = {
  name: "หจก.แพร่สงวนพาณิชย์",
  address: "38/10 ม.3 ต.ทุ่งกวาว อ.เมือง จ.แพร่ 54000",
  phone: "093-1625696",
  taxId: "0543543000476",
};

const cell: React.CSSProperties = { padding: "7px 10px", fontSize: "11.5px" };
const label: React.CSSProperties = { color: TEAL, fontSize: "10px", fontWeight: 700, letterSpacing: "0.06em", margin: 0 };

export default function BillingNoteDocument({ po, domId = "billing-note-print-area" }: BillingNoteProps) {
  const grand = po.taxInvoices.reduce((s, inv) => s + inv.amount, 0);
  const dueDate = addDays(po.billedAt, CREDIT_DAYS);

  const displayPoNumbers = po.poNumbers && po.poNumbers.length > 0
    ? po.poNumbers
    : po.poNumber
      ? [po.poNumber]
      : [];

  const billingRef = po.billingGroupId ?? displayPoNumbers[0] ?? "-";
  const blankRows = Math.max(0, MIN_ROWS - po.taxInvoices.length);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700;800&display=swap');
        .bn-page { font-family: 'Sarabun', 'Noto Sans Thai', sans-serif; }
        @media print {
          @page { margin: 0; size: A4; }
          html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
          body * { visibility: hidden !important; }
          #billing-note-print-area, #billing-note-print-area * { visibility: visible !important; }
          #billing-note-print-area {
            position: absolute !important;
            top: 0 !important; left: 0 !important;
            width: 210mm !important;
            margin: 0 !important;
          }
          #billing-note-print-area .bn-page {
            box-shadow: none !important;
            margin: 0 !important;
          }
          .bn-page * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div
        id={domId || undefined}
        className="bn-page"
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#ffffff",
          color: INK,
          width: "210mm",
          minHeight: "297mm",
          padding: "16mm 15mm 14mm",
          fontSize: "12px",
          lineHeight: "1.55",
          boxSizing: "border-box",
          margin: "0 auto",
          boxShadow: "0 4px 24px rgba(0,0,0,0.10)",
        }}
      >
        {/* ── Header: company · title ─────────────────────────────── */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" }}>
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
            <div style={{
              width: "46px", height: "46px", flexShrink: 0,
              border: `1px solid ${LINE}`, borderRadius: "4px",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: FAINT, fontSize: "8.5px", fontWeight: 600,
            }}>LOGO</div>
            <div>
              <p style={{ fontSize: "15px", fontWeight: 800, margin: 0 }}>{COMPANY.name}</p>
              <p style={{ color: MUTED, fontSize: "10.5px", margin: "2px 0 0" }}>{COMPANY.address}</p>
              <p style={{ color: MUTED, fontSize: "10.5px", margin: 0 }}>
                โทร {COMPANY.phone} · เลขประจำตัวผู้เสียภาษี {COMPANY.taxId}
              </p>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <p style={{ color: TEAL, fontSize: "30px", fontWeight: 700, margin: 0, lineHeight: 1.1 }}>ใบวางบิล</p>
            <p style={{ color: MUTED, fontSize: "9.5px", letterSpacing: "0.28em", margin: "4px 0 0", fontWeight: 600 }}>BILLING NOTE</p>
          </div>
        </div>
        <div style={{ height: "2px", background: TEAL, margin: "14px 0 18px" }} />

        {/* ── Customer · document details ─────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "12px", marginBottom: "16px" }}>
          <div style={{ border: `1px solid ${LINE}`, padding: "12px 14px" }}>
            <p style={label}>ลูกค้า / CUSTOMER</p>
            <p style={{ fontSize: "14px", fontWeight: 700, margin: "4px 0 0" }}>{po.userName}</p>
            <p style={{ color: MUTED, fontSize: "11px", margin: "2px 0 0" }}>{po.userEmail}</p>
          </div>
          <div style={{ background: TINT, padding: "12px 14px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {[
              { k: "เลขที่เอกสาร", v: billingRef },
              ...(displayPoNumbers.length > 0 && displayPoNumbers.join(", ") !== billingRef
                ? [{ k: "เลขที่ PO", v: displayPoNumbers.join(", ") }]
                : []),
              { k: "วันที่วางบิล", v: fmtDate(po.billedAt) },
              { k: "เครดิต", v: `${CREDIT_DAYS} วัน` },
              { k: "นัดชำระเงิน", v: fmtDate(dueDate) },
            ].map(({ k, v }) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "11.5px" }}>
                <span style={{ color: MUTED }}>{k}</span>
                <span style={{ fontWeight: 700, textAlign: "right" }}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Invoice table ───────────────────────────────────────── */}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: TEAL, color: "#ffffff" }}>
              {[
                { t: "ลำดับ", w: "9%", a: "center" as const },
                { t: "เลขที่ใบแจ้งหนี้ / ใบกำกับภาษี", w: "auto", a: "left" as const },
                { t: "วันที่", w: "17%", a: "center" as const },
                { t: "ครบกำหนด", w: "17%", a: "center" as const },
                { t: "จำนวนเงิน (บาท)", w: "19%", a: "right" as const },
              ].map((h) => (
                <th key={h.t} style={{ ...cell, padding: "9px 10px", textAlign: h.a, width: h.w, fontWeight: 700 }}>{h.t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {po.taxInvoices.map((inv, i) => (
              <tr key={inv._id ?? inv.ref ?? i} style={{ background: i % 2 ? ZEBRA : "#ffffff", borderBottom: `1px solid ${LINE}` }}>
                <td style={{ ...cell, textAlign: "center", color: MUTED }}>{i + 1}</td>
                <td style={{ ...cell, fontWeight: 600 }}>{inv.invoiceNumber}</td>
                <td style={{ ...cell, textAlign: "center", color: MUTED }}>{inv.invoiceDate}</td>
                <td style={{ ...cell, textAlign: "center", color: MUTED }}>{fmtDate(dueDate)}</td>
                <td style={{ ...cell, textAlign: "right", fontWeight: 600 }}>{fmt(inv.amount)}</td>
              </tr>
            ))}
            {Array.from({ length: blankRows }, (_, j) => {
              const i = po.taxInvoices.length + j;
              return (
                <tr key={`blank-${i}`} style={{ background: i % 2 ? ZEBRA : "#ffffff", borderBottom: `1px solid ${LINE}` }}>
                  <td style={{ ...cell, textAlign: "center", color: FAINT }}>{i + 1}</td>
                  <td style={cell} /><td style={cell} /><td style={cell} />
                  <td style={cell}>&nbsp;</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* ── Amount in words · totals ────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "12px", marginTop: "14px", alignItems: "start" }}>
          <div style={{ border: `1px solid ${LINE}`, padding: "10px 14px" }}>
            <p style={label}>จำนวนเงินเป็นตัวอักษร</p>
            <p style={{ margin: "3px 0 0", fontWeight: 600 }}>({bahtText(grand)})</p>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 10px", fontSize: "11.5px" }}>
              <span style={{ color: MUTED }}>รวมเป็นเงิน</span>
              <span style={{ fontWeight: 600 }}>{fmt(grand)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px", padding: "9px 12px", background: TEAL, color: "#ffffff" }}>
              <span style={{ fontWeight: 700, fontSize: "13px" }}>ยอดวางบิลสุทธิ</span>
              <span style={{ fontWeight: 800, fontSize: "15px" }}>{fmt(grand)}</span>
            </div>
          </div>
        </div>

        {/* ── Note ────────────────────────────────────────────────── */}
        <div style={{ marginTop: "12px" }}>
          <p style={{ fontSize: "11px", fontWeight: 700, margin: 0 }}>หมายเหตุ</p>
          <p style={{ color: MUTED, fontSize: "11px", margin: "1px 0 0" }}>
            กรุณาชำระเงินภายใน {CREDIT_DAYS} วัน นับจากวันที่วางบิล — ภายในวันที่ {fmtDate(dueDate)}
            {" "}และอัปโหลดหลักฐานการโอนในระบบพร้อมเลขอ้างอิงจากธนาคาร
          </p>
        </div>

        {/* ── Payment channels ────────────────────────────────────── */}
        <div style={{ background: ZEBRA, marginTop: "14px", padding: "10px 14px", display: "flex", gap: "18px" }}>
          <p style={{ ...label, flexShrink: 0, paddingTop: "1px" }}>ช่องทางชำระเงิน</p>
          <div style={{ fontSize: "11px", display: "flex", flexDirection: "column", gap: "2px" }}>
            {BANK_ACCOUNTS.map((acc) => (
              <p key={acc.bankName} style={{ margin: 0 }}>
                {acc.bankName} · {acc.branch} — ชื่อบัญชี {acc.accountName} · เลขที่บัญชี <strong>{acc.accountNumber}</strong>
              </p>
            ))}
          </div>
        </div>

        {/* ── Signatures (pinned to the bottom of the page) ───────── */}
        <div style={{ marginTop: "auto", paddingTop: "40px", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "28px" }}>
          {[
            { role: "ผู้รับวางบิล", name: po.userName },
            { role: "ผู้วางบิล", name: COMPANY.name },
            { role: "ผู้มีอำนาจอนุมัติ", name: "........................................" },
          ].map(({ role, name }) => (
            <div key={role} style={{ textAlign: "center" }}>
              <div style={{ borderTop: `1px solid ${FAINT}`, marginBottom: "6px" }} />
              <p style={{ fontSize: "11.5px", fontWeight: 700, margin: 0 }}>{role}</p>
              <p style={{ fontSize: "10.5px", color: MUTED, margin: "1px 0 0" }}>( {name} )</p>
              <p style={{ fontSize: "10.5px", color: MUTED, margin: "2px 0 0" }}>วันที่ ____/____/______</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
