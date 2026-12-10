import React from "react";

export type LineItem = {
  item_number: number;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
};

export type ChangeLogEntry = {
  index: number;
  is_new: boolean;
  changed_fields: string[];
};

export type RFQData = {
  _id: string;
  rfq_number: string;
  rfq_date: string;
  due_date: string;
  buyer_company_name: string;
  vendor_company_name: string;
  /** staff member who prepared the quotation (RFQ.prepared_by) */
  prepared_by?: string;
  line_items: LineItem[];
  terms_and_conditions: Record<string, unknown>;
  version?: number;
  change_log?: ChangeLogEntry[];
};

// the seller — always this shop. rfq.vendor_company_name is whoever the customer's RFQ
// PDF was addressed to, so it is not used on the quotation.
const SHOP_NAME = "หจก.แพร่สงวนพาณิชย์";

const fmt = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function convertToThaiWords(n: number): string {
  if (n === 0) return "";
  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const positions = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  if (n >= 1_000_000) {
    const m = Math.floor(n / 1_000_000);
    const r = n % 1_000_000;
    return convertToThaiWords(m) + "ล้าน" + convertToThaiWords(r);
  }
  const s = n.toString();
  const len = s.length;
  let result = "";
  for (let i = 0; i < len; i++) {
    const d = parseInt(s[i]);
    const pos = len - 1 - i;
    if (d === 0) continue;
    if (pos === 1) {
      result += d === 1 ? "สิบ" : d === 2 ? "ยี่สิบ" : digits[d] + "สิบ";
    } else if (pos === 0) {
      const tens = len >= 2 ? parseInt(s[len - 2]) : 0;
      result += d === 1 && tens !== 0 ? "เอ็ด" : digits[d];
    } else {
      result += digits[d] + positions[pos];
    }
  }
  return result;
}

function thaiNumberToWords(amount: number): string {
  if (amount === 0) return "ศูนย์บาทถ้วน";
  const [intStr, decStr] = amount.toFixed(2).split(".");
  const dec = parseInt(decStr);
  const intWords = convertToThaiWords(parseInt(intStr));
  return dec === 0
    ? intWords + "บาทถ้วน"
    : intWords + "บาท" + convertToThaiWords(dec) + "สตางค์";
}

const ITEMS_THRESHOLD_SEPARATE_FOOTER = 8;
const CAPACITY_FIRST = 14;   // first page: big header takes space
const CAPACITY_MIDDLE = 20;  // middle pages: mini-header only
const CAPACITY_LAST = 11;    // last items page: max items ที่ footer ยังพอดี (ceiling ไม่ใช่ floor)

function Watermark() {
  return (
    <div
      aria-hidden="true"
      style={{
        pointerEvents: "none",
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <span style={{
        transform: "rotate(-45deg)",
        fontSize: "8rem",
        fontWeight: 800,
        color: "rgba(99,102,241,0.05)",
        whiteSpace: "nowrap",
        userSelect: "none",
        letterSpacing: "0.2em",
      }}>
        ตัวอย่าง
      </span>
    </div>
  );
}

function TableHead() {
  return (
    <thead>
      <tr style={{ backgroundColor: "#1e293b", color: "#ffffff" }}>
        <th style={{ padding: "10px 8px", textAlign: "center", width: "6%", fontWeight: 600, fontSize: "12px", borderRight: "1px solid #334155" }}>ที่</th>
        <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, fontSize: "12px", borderRight: "1px solid #334155" }}>รายการ</th>
        <th style={{ padding: "10px 8px", textAlign: "center", width: "16%", fontWeight: 600, fontSize: "12px", borderRight: "1px solid #334155" }}>จำนวน / หน่วย</th>
        <th style={{ padding: "10px 10px", textAlign: "right", width: "16%", fontWeight: 600, fontSize: "12px", borderRight: "1px solid #334155" }}>
          ราคามาตรฐาน<br />
          <span style={{ fontWeight: 400, fontSize: "10px", opacity: 0.7 }}>ราคากลาง</span>
        </th>
        <th style={{ padding: "10px 10px", textAlign: "right", width: "16%", fontWeight: 600, fontSize: "12px" }}>
          จำนวนเงิน<br />
          <span style={{ fontWeight: 400, fontSize: "10px", opacity: 0.7 }}>ที่ซื้อ / จ้าง</span>
        </th>
      </tr>
    </thead>
  );
}

const pageBase: React.CSSProperties = {
  position: "relative",
  backgroundColor: "#ffffff",
  color: "#1e293b",
  width: "210mm",
  minHeight: "297mm",
  padding: "14mm 16mm",
  fontFamily: "'Sarabun', 'Noto Sans Thai', sans-serif",
  fontSize: "13px",
  lineHeight: "1.6",
  boxSizing: "border-box",
};

interface ConditionsAndSignaturesProps {
  rfq: RFQData;
  grandTotal: number;
  deliveryTime: string;
  paymentTerms: string | undefined;
  confirmed: boolean;
}

function ConditionsAndSignatures({
  rfq, grandTotal, deliveryTime, paymentTerms, confirmed,
}: ConditionsAndSignaturesProps) {
  return (
    <>
      {/* Conditions */}
      <div
        className="rfq-conditions"
        style={{
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "6px",
          padding: "8px 12px",
          marginBottom: "12px",
          fontSize: "11.5px",
          color: "#475569",
          lineHeight: "1.6",
        }}
      >
        <p style={{ margin: "0 0 4px", textAlign: "center", color: "#1e293b", fontWeight: 500 }}>
          จำนวนเงินรวมทั้งสิ้น {fmt(grandTotal)} บาท ({thaiNumberToWords(grandTotal)})
        </p>
        <div style={{ borderTop: "1px solid #e2e8f0", marginBottom: "4px" }} />
        <p style={{ margin: "0 0 1px" }}>1. ราคานี้เป็นราคาที่รวมภาษีมูลค่าเพิ่ม รวมทั้งภาษีอากรอื่นและค่าใช้จ่ายทั้งปวงไว้ด้วยแล้ว</p>
        {paymentTerms && (
          <p style={{ margin: "0 0 1px" }}>2. เงื่อนไขการชำระเงิน: {paymentTerms}</p>
        )}
        <p style={{ margin: "0 0 1px" }}>
          {paymentTerms ? "3" : "2"}. ราคาที่ยื่นเสนอยืนอยู่ได้ภายในกำหนด 30 วัน นับตั้งแต่วันที่ได้ยื่นใบเสนอราคา
        </p>
        <p style={{ margin: "0 0 1px" }}>
          {paymentTerms ? "4" : "3"}. กำหนดส่งมอบพัสดุตามรายละเอียดรายการข้างต้นภายใน {deliveryTime} นับถัดจากวันลงนาม
        </p>
        <p style={{ textAlign: "center", marginTop: "6px", marginBottom: 0, color: "#64748b", fontSize: "10.5px" }}>
          เสนอมา ณ วันที่ {rfq.rfq_date || "......"}
        </p>
      </div>

      {/* Signatures — แสดงเฉพาะเมื่อลูกค้า confirm แล้ว */}
      {confirmed && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 4px" }}>
              ผู้ต่อรองราคา / Negotiator
            </p>
            <div style={{ height: "36px", borderBottom: "1px solid #94a3b8", marginBottom: "6px" }} />
            <p style={{ fontSize: "11px", color: "#475569", margin: "0 0 2px" }}>
              ลงชื่อ .............................................
            </p>
            <p style={{ fontSize: "11px", color: "#94a3b8", margin: "2px 0" }}>
              ( {rfq.buyer_company_name || "................................."} )
            </p>
            <p style={{ fontSize: "10px", color: "#94a3b8", margin: "4px 0 0" }}>
              วันที่ ....../....../........
            </p>
          </div>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 4px" }}>
              ผู้เสนอราคา / Authorized by
            </p>
            <div style={{ height: "36px", borderBottom: "1px solid #94a3b8", marginBottom: "6px" }} />
            <p style={{ fontSize: "11px", color: "#475569", margin: "0 0 2px" }}>
              ลงชื่อ .............................................
            </p>
            <p style={{ fontSize: "11px", color: "#94a3b8", margin: "2px 0" }}>
              ( {rfq.prepared_by || "................................."} )
            </p>
            <p style={{ fontSize: "11px", color: "#94a3b8", margin: "2px 0" }}>
              {SHOP_NAME}
            </p>
            <p style={{ fontSize: "10px", color: "#94a3b8", margin: "4px 0 0" }}>
              วันที่ ....../....../........
            </p>
          </div>
        </div>
      )}
    </>
  );
}

export default function QuotationDocument({
  rfq,
  confirmed = false,
  showHighlights = true,
}: {
  rfq: RFQData;
  confirmed?: boolean;
  showHighlights?: boolean;
}) {
  const items = rfq.line_items;
  const separateFooter = items.length > ITEMS_THRESHOLD_SEPARATE_FOOTER;

  // Three-tier chunking: first / middle / last
  // Last chunk always has ≤ CAPACITY_LAST items so footer fits inline — no null page needed
  const chunks: LineItem[][] = [];
  if (items.length === 0) {
    chunks.push([]);
  } else if (!separateFooter) {
    chunks.push(items.slice(0));
  } else {
    // จำกัด first page ให้เหลืออย่างน้อย 1 item ไว้ที่ last page เสมอ
    const firstCount = Math.min(CAPACITY_FIRST, items.length - 1);
    chunks.push(items.slice(0, firstCount));
    let rest = items.slice(firstCount); // rest.length >= 1 เสมอ

    // Greedy fill: เติม middle pages ให้เต็ม CAPACITY_MIDDLE ก่อน
    // last page ได้ remainder (1 ถึง CAPACITY_LAST items)
    while (rest.length > CAPACITY_LAST) {
      const take = Math.min(CAPACITY_MIDDLE, rest.length - 1);
      chunks.push(rest.slice(0, take));
      rest = rest.slice(take);
    }
    chunks.push(rest);
  }

  const totalPages = chunks.length;

  const grandTotal = items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const vat = (grandTotal * 7) / 107;
  const subtotal = grandTotal - vat;

  const tc = rfq.terms_and_conditions as Record<string, string>;
  const deliveryTime = tc?.delivery_time || "7 วัน";
  const paymentTerms = tc?.payment_terms;

  const version = rfq.version ?? 0;

  // Build index-keyed change_log map for O(1) lookup per row
  const changeMap = new Map<number, ChangeLogEntry>();
  if (showHighlights && rfq.change_log?.length) {
    for (const entry of rfq.change_log) changeMap.set(entry.index, entry);
  }
  const hasHighlights = changeMap.size > 0;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&display=swap');
        .rfq-page, .rfq-page *, .rfq-page *::before, .rfq-page *::after { box-sizing: border-box; }
        .rfq-page { padding: 10mm 14mm !important; }
        .rfq-header { padding: 12px 16px !important; margin-bottom: 10px !important; }
        .rfq-meta { margin-bottom: 8px !important; }
        .rfq-meta > div { padding: 7px 12px !important; }
        .rfq-intro { padding: 7px 12px !important; margin-bottom: 8px !important; line-height: 1.6 !important; }
        .rfq-table { margin-bottom: 10px !important; }
        .rfq-conditions { line-height: 1.6 !important; padding: 8px 12px !important; margin-bottom: 10px !important; }
        @media print {
          .rfq-version-bar { display: none !important; }
          .rfq-page { box-shadow: none !important; }
        }
      `}</style>

      {/* ── Version Banner ── */}
      <div
        className="rfq-version-bar"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          marginBottom: "14px",
          padding: "10px 16px",
          borderRadius: "10px",
          background: version >= 1
            ? "linear-gradient(135deg, #92400e 0%, #b45309 100%)"
            : "linear-gradient(135deg, #1e3a5f 0%, #1e40af 100%)",
          boxShadow: version >= 1
            ? "0 2px 12px rgba(180,83,9,0.35)"
            : "0 2px 12px rgba(30,64,175,0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {version >= 1 ? (
            <div style={{
              width: "30px", height: "30px", borderRadius: "8px",
              background: "rgba(255,255,255,0.15)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </div>
          ) : (
            <div style={{
              width: "30px", height: "30px", borderRadius: "8px",
              background: "rgba(255,255,255,0.15)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          )}
          <div>
            <p style={{ color: "#ffffff", fontWeight: 700, fontSize: "13px", margin: 0, letterSpacing: "0.01em" }}>
              {version >= 1 ? "เอกสารได้รับการแก้ไขแล้ว" : "เอกสารต้นฉบับ"}
            </p>
            <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "11px", margin: "2px 0 0" }}>
              {version >= 1
                ? `ทีมงานได้ปรับปรุงข้อมูล (ครั้งที่ ${version}) เพื่อตอบสนองความต้องการของคุณ`
                : "เอกสารใบเสนอราคาฉบับเริ่มต้น ยังไม่มีการแก้ไข"}
            </p>
          </div>
        </div>
        <div style={{
          flexShrink: 0,
          padding: "6px 14px",
          borderRadius: "20px",
          background: "rgba(255,255,255,0.18)",
          border: "1px solid rgba(255,255,255,0.25)",
          textAlign: "center",
        }}>
          <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "9px", letterSpacing: "0.15em", textTransform: "uppercase", margin: 0 }}>Version</p>
          <p style={{ color: "#ffffff", fontSize: "20px", fontWeight: 800, margin: 0, lineHeight: 1.1 }}>{version}</p>
        </div>
      </div>

      {chunks.map((pageItems, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === totalPages - 1;
        // คำนวณ offset ของรายการในหน้านี้จากจำนวน items ในหน้าก่อนหน้า
        const globalStart = chunks.slice(0, pageIdx).reduce((s, c) => s + c.length, 0);

        // last chunk เสมอคือ last items page — แสดง summary + footer
        const isLastItemsPage = isLast;

        return (
          <div
            key={pageIdx}
            data-pdf-page={pageIdx}
            style={{
              ...pageBase,
              marginLeft: "auto",
              marginRight: "auto",
              boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
              marginBottom: isLast ? 0 : "24px",
            }}
            className={`rfq-page${!isLast ? " break-after-page print:mb-0" : ""}`}
          >
            {!confirmed && <Watermark />}

            {/* ── หน้าแรก: Header banner + meta ── */}
            {isFirst && (
              <>
                <div className="rfq-header" style={{
                  background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
                  borderRadius: "8px",
                  padding: "16px 20px",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div style={{
                      width: "44px", height: "44px",
                      border: "2px dashed rgba(255,255,255,0.3)",
                      borderRadius: "8px",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "rgba(255,255,255,0.3)", fontSize: "9px", textAlign: "center",
                    }}>LOGO</div>
                    <div>
                      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "9px", letterSpacing: "0.15em", textTransform: "uppercase", margin: 0 }}>บริษัท / Company</p>
                      <p style={{ color: "#ffffff", fontSize: "16px", fontWeight: 700, margin: "2px 0 0" }}>{SHOP_NAME}</p>
                      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "10px", margin: "2px 0 0", lineHeight: "1.6" }}>
                        38/10 ม.3 ต.ทุ่งกวาว อ.เมือง จ.แพร่ 54000
                      </p>
                      <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "9.5px", margin: "1px 0 0", letterSpacing: "0.02em" }}>
                        โทร. 093-1625696 &nbsp;|&nbsp; เลขภาษี: 0543543000476
                      </p>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ color: "#ffffff", fontSize: "22px", fontWeight: 700, margin: 0, letterSpacing: "0.05em" }}>ใบเสนอราคา</p>
                    <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px", letterSpacing: "0.2em", margin: "2px 0 0" }}>QUOTATION</p>
                  </div>
                </div>

                <div className="rfq-meta" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", padding: "10px 14px", backgroundColor: "#f8fafc" }}>
                    <p style={{ color: "#94a3b8", fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", margin: "0 0 4px" }}>เรียน / To</p>
                    <p style={{ color: "#1e293b", fontWeight: 600, fontSize: "13px", margin: 0 }}>{rfq.buyer_company_name || "—"}</p>
                  </div>
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", padding: "10px 14px", backgroundColor: "#f8fafc", display: "flex", flexDirection: "column", gap: "3px" }}>
                    {[
                      { label: "เลขที่", value: rfq.rfq_number },
                      { label: "เสนอมา ณ วันที่", value: rfq.rfq_date },
                      { label: "ยืนยันภายใน", value: rfq.due_date },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                        <span style={{ color: "#94a3b8" }}>{label}</span>
                        <span style={{ color: "#1e293b", fontWeight: 500 }}>{value || "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rfq-intro" style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "10px 14px", marginBottom: "14px", fontSize: "12px", lineHeight: "1.8", color: "#475569" }}>
                  <p style={{ margin: "0 0 4px" }}>
                    ข้าพเจ้า{" "}
                    {rfq.prepared_by && <><strong style={{ color: "#1e293b" }}>{rfq.prepared_by}</strong> ในนาม </>}
                    <strong style={{ color: "#1e293b" }}>{SHOP_NAME}</strong>{" "}
                    ขอเสนอราคาสินค้ารวมทั้งบริการและกำหนดเวลาส่งมอบตามรายการดังต่อไปนี้
                  </p>
                  <p style={{ margin: 0, color: "#94a3b8", fontSize: "11px" }}>
                    ข้าพเจ้าขอรับรองว่าเป็นผู้มีคุณสมบัติครบถ้วนตามที่กำหนดและไม่เป็นผู้ทิ้งงานทางราชการ
                  </p>
                </div>
              </>
            )}

            {/* ── หน้าถัดไป: mini header ── */}
            {!isFirst && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px", paddingBottom: "10px", borderBottom: "2px solid #1e293b" }}>
                <p style={{ fontWeight: 700, color: "#1e293b", margin: 0 }}>{SHOP_NAME} — ใบเสนอราคา</p>
                <p style={{ color: "#94a3b8", fontSize: "11px", margin: 0 }}>
                  เลขที่ {rfq.rfq_number} | หน้า {pageIdx + 1}/{totalPages}
                </p>
              </div>
            )}

            {/* ── ตาราง ── */}
            <table className="rfq-table" style={{ width: "100%", borderCollapse: "collapse", marginBottom: "16px" }}>
              <TableHead />
              <tbody>
                  {pageItems.map((item, idx) => {
                    const globalIdx = globalStart + idx;
                    const amount = item.quantity * item.unit_price;
                    const isEven = globalIdx % 2 === 0;

                    const logEntry = hasHighlights ? changeMap.get(globalIdx) : undefined;
                    const isNewRow = logEntry?.is_new ?? false;
                    const changedFields = logEntry?.changed_fields ?? [];
                    const hasRowChange = isNewRow || changedFields.length > 0;

                    const rowStyle: React.CSSProperties = hasRowChange
                      ? isNewRow
                        ? { backgroundColor: "#f0fdf4", borderLeft: "4px solid #22c55e" }
                        : { backgroundColor: "#fffbeb", borderLeft: "4px solid #f59e0b" }
                      : { backgroundColor: isEven ? "#ffffff" : "#f8fafc" };

                    const cellHL = (field: string): React.CSSProperties =>
                      !isNewRow && changedFields.includes(field)
                        ? { backgroundColor: "#fef3c7", fontWeight: 600 }
                        : {};

                    const qtyUnitHL: React.CSSProperties =
                      !isNewRow && (changedFields.includes("quantity") || changedFields.includes("unit"))
                        ? { backgroundColor: "#fef3c7", fontWeight: 600 }
                        : {};

                    return (
                      <tr key={globalIdx} style={rowStyle}>
                        <td style={{ padding: "9px 8px", textAlign: "center", borderBottom: "1px solid #f1f5f9", borderRight: "1px solid #f1f5f9", color: "#64748b", fontSize: "12px" }}>
                          {item.item_number ?? globalIdx + 1}
                        </td>
                        <td style={{ padding: "9px 12px", borderBottom: "1px solid #f1f5f9", borderRight: "1px solid #f1f5f9", color: "#1e293b", ...cellHL("description") }}>
                          {item.description || "—"}
                        </td>
                        <td style={{ padding: "9px 8px", textAlign: "center", borderBottom: "1px solid #f1f5f9", borderRight: "1px solid #f1f5f9", color: "#475569", fontSize: "12px", ...qtyUnitHL }}>
                          {item.quantity} {item.unit || ""}
                        </td>
                        <td style={{ padding: "9px 10px", textAlign: "right", borderBottom: "1px solid #f1f5f9", borderRight: "1px solid #f1f5f9", color: "#475569", ...cellHL("unit_price") }}>
                          {fmt(item.unit_price)}
                        </td>
                        <td style={{ padding: "9px 10px", textAlign: "right", borderBottom: "1px solid #f1f5f9", color: "#1e293b", fontWeight: 500 }}>
                          {fmt(amount)}
                        </td>
                      </tr>
                    );
                  })}

                </tbody>
              </table>

            {/* ── Summary div — ใต้ตารางในหน้าสุดท้ายของรายการ ── */}
            {isLastItemsPage && (
              <div className="rfq-summary" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px", gap: "12px" }}>
                <div style={{ flex: 1, fontSize: "11px", color: "#64748b", paddingTop: "4px", fontStyle: "italic" }}>
                  ({grandTotal > 0 ? thaiNumberToWords(grandTotal) : "—"})
                </div>
                <div style={{ width: "210px", border: "1px solid #e2e8f0", borderRadius: "6px", overflow: "hidden", fontSize: "11.5px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 10px", backgroundColor: "#ffffff", borderBottom: "1px solid #e2e8f0" }}>
                    <span style={{ color: "#64748b" }}>ราคาสินค้า (ก่อน VAT)</span>
                    <span style={{ color: "#1e293b", fontWeight: 500 }}>{fmt(subtotal)} ฿</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 10px", backgroundColor: "#f8fafc", borderBottom: "1px solid #334155" }}>
                    <span style={{ color: "#64748b" }}>ภาษีมูลค่าเพิ่ม 7%</span>
                    <span style={{ color: "#1e293b", fontWeight: 500 }}>{fmt(vat)} ฿</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 10px", backgroundColor: "#1e293b" }}>
                    <span style={{ color: "#ffffff", fontWeight: 600 }}>รวมทั้งสิ้น</span>
                    <span style={{ color: "#ffffff", fontWeight: 700, fontSize: "12.5px" }}>{fmt(grandTotal)} ฿</span>
                  </div>
                </div>
              </div>
            )}

            {/* ── เงื่อนไขและลายเซ็น: อยู่กับ last page เสมอ ── */}
            {isLast && (
              <ConditionsAndSignatures
                rfq={rfq}
                grandTotal={grandTotal}
                deliveryTime={deliveryTime}
                paymentTerms={paymentTerms}
                confirmed={confirmed}
              />
            )}

            {/* ── Bottom continuation mark: ทุกหน้ายกเว้นหน้าสุดท้าย ── */}
            {!isLast && (
              <div style={{
                position: "absolute",
                bottom: "14mm",
                left: "16mm",
                right: "16mm",
                borderTop: "1px solid #e2e8f0",
                paddingTop: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}>
                <span style={{ color: "#94a3b8", fontSize: "10px", letterSpacing: "0.04em" }}>
                  {rfq.rfq_number}
                </span>
                <span style={{ color: "#94a3b8", fontSize: "10px", display: "flex", alignItems: "center", gap: "6px" }}>
                  รายการที่ {globalStart + 1}–{globalStart + pageItems.length} จาก {items.length} รายการ
                  <span style={{
                    display: "inline-flex", alignItems: "center", gap: "4px",
                    backgroundColor: "#1e293b", color: "#ffffff",
                    fontSize: "9px", fontWeight: 600,
                    padding: "2px 8px", borderRadius: "4px",
                    letterSpacing: "0.05em",
                  }}>
                    ต่อหน้า {pageIdx + 2} →
                  </span>
                </span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
