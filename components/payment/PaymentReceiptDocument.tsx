import React from "react";
import { bahtText } from "@/lib/bahtText";

export interface PaymentReceiptProps {
  receipt: {
    proofNumber: string;
    billingNumber: string;
    poNumbers: string[];
    customerName: string;
    customerEmail: string;
    amount: number;
    paymentDate: string;
    paymentMethod: string;
    bankName: string;
    referenceNumber: string;
    approvedAt: string;
    installmentNumber?: number;
  };
}

const fmt = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string | null | undefined) => {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
};

// "ชำระโดย" checkboxes — the one matching paymentMethod gets ticked
const METHODS: { key: string; label: string }[] = [
  { key: "cash",          label: "เงินสด" },
  { key: "bank_transfer", label: "โอนเงิน" },
  { key: "cheque",        label: "เช็ค" },
  { key: "credit_card",   label: "บัตรเครดิต" },
];

const MIN_ROWS = 6; // empty lines keep the A4 layout steady

// ─── Palette (fixed hex — html2canvas/print can't read theme vars) ───────────
const ORANGE = "#b9470b";
const TINT   = "#fdf1e7";
const ZEBRA  = "#f8f7f6";
const INK    = "#1f2937";
const MUTED  = "#6b7280";
const FAINT  = "#9ca3af";
const LINE   = "#e5e7eb";

const COMPANY = {
  name: "หจก.แพร่สงวนพาณิชย์",
  address: "38/10 ม.3 ต.ทุ่งกวาว อ.เมือง จ.แพร่ 54000",
  phone: "093-1625696",
  taxId: "0543543000476",
};

const cell: React.CSSProperties = { padding: "7px 10px", fontSize: "11.5px" };
const label: React.CSSProperties = { color: ORANGE, fontSize: "10px", fontWeight: 700, letterSpacing: "0.06em", margin: 0 };

export default function PaymentReceiptDocument({ receipt }: PaymentReceiptProps) {
  const poText = receipt.poNumbers.join(", ");
  const blankRows = MIN_ROWS - 1;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700;800&display=swap');
        .pr-page { font-family: 'Sarabun', 'Noto Sans Thai', sans-serif; }
        @media print {
          @page { margin: 0; size: A4; }
          html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
          body * { visibility: hidden !important; }
          #payment-receipt-print-area, #payment-receipt-print-area * { visibility: visible !important; }
          .receipt-print-dialog, .receipt-print-box {
            position: static !important;
            overflow: visible !important;
            max-height: none !important;
            height: auto !important;
            width: 100% !important;
            max-width: none !important;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
            display: block !important;
          }
          #payment-receipt-print-area {
            position: absolute !important;
            top: 0 !important; left: 0 !important;
            width: 210mm !important;
            margin: 0 !important;
          }
          #payment-receipt-print-area.pr-page { box-shadow: none !important; }
          .pr-page * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div
        id="payment-receipt-print-area"
        className="pr-page"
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
        {/* ── Header: company · title + PAID stamp ────────────────── */}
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
            <p style={{ color: ORANGE, fontSize: "30px", fontWeight: 700, margin: 0, lineHeight: 1.1 }}>ใบเสร็จรับเงิน</p>
            <p style={{ color: MUTED, fontSize: "9.5px", letterSpacing: "0.28em", margin: "4px 0 0", fontWeight: 600 }}>RECEIPT</p>
            <span style={{
              display: "inline-block", marginTop: "6px", transform: "rotate(-4deg)",
              border: `1.5px solid ${ORANGE}`, color: ORANGE, borderRadius: "3px",
              padding: "1px 10px", fontSize: "10.5px", fontWeight: 800, letterSpacing: "0.08em",
            }}>ชำระแล้ว · PAID</span>
          </div>
        </div>
        <div style={{ height: "2px", background: ORANGE, margin: "12px 0 18px" }} />

        {/* ── Received from · receipt details ─────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "12px", marginBottom: "16px" }}>
          <div style={{ border: `1px solid ${LINE}`, padding: "12px 14px" }}>
            <p style={label}>ได้รับเงินจาก / RECEIVED FROM</p>
            <p style={{ fontSize: "14px", fontWeight: 700, margin: "4px 0 0" }}>{receipt.customerName}</p>
            <p style={{ color: MUTED, fontSize: "11px", margin: "2px 0 0" }}>{receipt.customerEmail}</p>
          </div>
          <div style={{ background: TINT, padding: "12px 14px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {[
              { k: "เลขที่ใบเสร็จ", v: receipt.proofNumber },
              { k: "วันที่", v: fmtDate(receipt.approvedAt) },
              { k: "อ้างอิงใบวางบิล", v: receipt.billingNumber },
              ...(poText && poText !== receipt.billingNumber ? [{ k: "เลขที่ PO", v: poText }] : []),
            ].map(({ k, v }) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "11.5px" }}>
                <span style={{ color: MUTED, flexShrink: 0 }}>{k}</span>
                <span style={{ fontWeight: 700, textAlign: "right" }}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Line items ──────────────────────────────────────────── */}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: ORANGE, color: "#ffffff" }}>
              {[
                { t: "ลำดับ", w: "9%", a: "center" as const },
                { t: "รายการ", w: "auto", a: "left" as const },
                { t: "จำนวน", w: "11%", a: "center" as const },
                { t: "ราคา/หน่วย", w: "17%", a: "right" as const },
                { t: "จำนวนเงิน (บาท)", w: "19%", a: "right" as const },
              ].map((h) => (
                <th key={h.t} style={{ ...cell, padding: "9px 10px", textAlign: h.a, width: h.w, fontWeight: 700 }}>{h.t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: `1px solid ${LINE}` }}>
              <td style={{ ...cell, textAlign: "center", color: MUTED }}>1</td>
              <td style={cell}>
                <span style={{ fontWeight: 600 }}>ค่าสินค้า/บริการ ตามใบวางบิล {receipt.billingNumber}</span>
                {receipt.installmentNumber && receipt.installmentNumber > 1 && (
                  <span style={{ color: MUTED }}> (งวดที่ {receipt.installmentNumber})</span>
                )}
              </td>
              <td style={{ ...cell, textAlign: "center" }}>1</td>
              <td style={{ ...cell, textAlign: "right" }}>{fmt(receipt.amount)}</td>
              <td style={{ ...cell, textAlign: "right", fontWeight: 600 }}>{fmt(receipt.amount)}</td>
            </tr>
            {Array.from({ length: blankRows }, (_, j) => {
              const i = j + 1;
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
            <p style={{ margin: "3px 0 0", fontWeight: 600 }}>({bahtText(receipt.amount)})</p>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 10px", fontSize: "11.5px" }}>
              <span style={{ color: MUTED }}>รวมเป็นเงิน</span>
              <span style={{ fontWeight: 600 }}>{fmt(receipt.amount)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px", padding: "9px 12px", background: ORANGE, color: "#ffffff" }}>
              <span style={{ fontWeight: 700, fontSize: "13px" }}>รวมทั้งสิ้น</span>
              <span style={{ fontWeight: 800, fontSize: "15px" }}>{fmt(receipt.amount)}</span>
            </div>
          </div>
        </div>

        {/* ── Note ────────────────────────────────────────────────── */}
        <div style={{ marginTop: "12px" }}>
          <p style={{ fontSize: "11px", fontWeight: 700, margin: 0 }}>หมายเหตุ</p>
          <p style={{ color: MUTED, fontSize: "11px", margin: "1px 0 0" }}>
            ได้รับชำระเงินเรียบร้อยแล้ว — อนุมัติเมื่อ {fmtDate(receipt.approvedAt)} · เอกสารนี้ออกโดยระบบอัตโนมัติ
          </p>
        </div>

        {/* ── Paid by ─────────────────────────────────────────────── */}
        <div style={{ background: TINT, marginTop: "14px", padding: "10px 14px" }}>
          <p style={label}>ชำระโดย / PAYMENT METHOD</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "22px", margin: "6px 0 4px", fontSize: "11.5px" }}>
            {METHODS.map((m) => {
              const on = m.key === receipt.paymentMethod;
              return (
                <span key={m.key} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: on ? 700 : 400 }}>
                  <span style={{
                    width: "12px", height: "12px", border: `1px solid ${on ? ORANGE : FAINT}`,
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    color: ORANGE, fontSize: "10px", fontWeight: 800, lineHeight: 1,
                  }}>{on ? "✓" : ""}</span>
                  {m.label}
                </span>
              );
            })}
          </div>
          <p style={{ color: MUTED, fontSize: "11px", margin: 0 }}>
            ธนาคาร {receipt.bankName || "-"} · เลขที่เช็ค / อ้างอิงการโอน {receipt.referenceNumber || "-"} · วันที่ {fmtDate(receipt.paymentDate)}
          </p>
        </div>

        {/* ── Signatures (pinned to the bottom of the page) ───────── */}
        <div style={{ marginTop: "auto", paddingTop: "40px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "48px" }}>
          {[
            { role: "ผู้จ่ายเงิน", name: receipt.customerName },
            { role: "ผู้รับเงิน", name: COMPANY.name },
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
