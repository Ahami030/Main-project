"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import BillingDetailModal from "@/components/admin/BillingDetailModal";
import {
  AdminPage, PageHeader, HeaderButton, FilterTabs, SearchBar, TableCard, HeadRow, Th, Tr, Td,
  DocCell, PersonCell, StatusBadge, Money, Dash, RowLink, RowIconButton, LoadingCard, EmptyCard, MobileRow, type TabItem,
} from "@/components/admin/AdminUI";

type BillingStatus = "draft" | "finalized";
type BillingType = "group" | "single";

interface Billing {
  _id: string;
  type: BillingType;
  billingNumber: string;
  status: BillingStatus;
  customerName: string;
  customerEmail: string;
  poNumbers: string[];
  taxInvoices: { amount: number }[];
  billingDate?: string;
  expiresAt?: string | null;
  createdAt: string;
}

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function ExpiryBadge({ expiresAt }: { expiresAt?: string | null }) {
  if (!expiresAt) return null;
  const days = daysUntil(expiresAt);
  if (days <= 0) return <span className="badge badge-error badge-sm text-[10px] font-semibold">หมดอายุ</span>;
  if (days <= 7) return <span className="badge badge-warning badge-sm text-[10px] font-semibold whitespace-nowrap">เหลือ {days} วัน</span>;
  return <span className="badge badge-ghost badge-sm text-[10px] text-base-content/50">{days} วัน</span>;
}

function TypeBadge({ type }: { type: BillingType }) {
  return type === "group"
    ? <span className="text-primary font-medium">รวมหลาย PO</span>
    : <span>PO เดี่ยว</span>;
}

const fmt = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function AdminBillingListPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [billings, setBillings]   = useState<Billing[]>([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState<"all" | "draft" | "finalized" | "expiring">("all");
  const [search, setSearch]       = useState("");
  const [cleaning, setCleaning]   = useState(false);
  const [cleanResult, setCleanResult] = useState<{ cleaned: number } | null>(null);
  const [busyId, setBusyId]       = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<{ _id: string; type: BillingType; billingNumber: string } | null>(null);

  const refresh = () =>
    fetch("/api/billing").then((r) => (r.ok ? r.json() : [])).then(setBillings);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const expiredCount = billings.filter((b) => b.expiresAt && daysUntil(b.expiresAt) <= 0).length;
  const draftCount   = billings.filter((b) => b.status === "draft").length;

  const filtered = billings.filter((b) => {
    if (filter === "expiring") {
      if (!b.expiresAt) return false;
      return daysUntil(b.expiresAt) <= 30;
    }
    if (filter !== "all" && b.status !== filter) return false;
    const q = search.toLowerCase();
    return !q ||
      b.billingNumber.toLowerCase().includes(q) ||
      b.customerName.toLowerCase().includes(q) ||
      b.poNumbers.some((p) => p.toLowerCase().includes(q));
  });

  const handleCleanup = async () => {
    setCleaning(true);
    setCleanResult(null);
    const res = await fetch("/api/admin/billing/cleanup", { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setCleanResult({ cleaned: data.cleaned });
      await refresh();
    }
    setCleaning(false);
  };

  const handleManage = (b: Billing) => {
    setModalItem({ _id: b._id, type: b.type, billingNumber: b.billingNumber });
  };

  // Delete a billing note:
  //  • single  → "unbill" the PO (revert to accepted; PO + invoices kept)
  //  • group   → delete the billing doc (draft only; POs released)
  const handleDelete = async (b: Billing) => {
    if (b.type === "single") {
      if (!confirm(
        `ยกเลิกใบวางบิลของ ${b.billingNumber}?\n\n• PO จะกลับไปเป็นสถานะ "กำลังดำเนินการ"\n• ข้อมูลใบกำกับภาษียังอยู่ครบ (แก้ไข/วางบิลใหม่ได้)`
      )) return;
      setBusyId(b._id);
      try {
        const res = await fetch(`/api/po/${b._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unbill" }),
        });
        if (!res.ok) { alert((await res.json().catch(() => ({})))?.message ?? "ทำรายการไม่สำเร็จ"); return; }
        await refresh();
      } finally { setBusyId(null); }
    } else {
      if (b.status === "finalized") {
        alert("ไม่สามารถลบใบวางบิลรวมที่ยืนยันแล้ว — เปิดดูรายละเอียดเพื่อจัดการ");
        return;
      }
      if (!confirm(
        `ลบใบวางบิล ${b.billingNumber}?\n\n• PO ที่รวมไว้จะถูกปลดออก (เลือกไปวางบิลใหม่ได้)`
      )) return;
      setBusyId(b._id);
      try {
        const res = await fetch(`/api/billing/${b._id}`, { method: "DELETE" });
        if (!res.ok) { alert((await res.json().catch(() => ({})))?.message ?? "ลบไม่สำเร็จ"); return; }
        await refresh();
      } finally { setBusyId(null); }
    }
  };

  if (!session) return null;

  const finalizedCount = billings.filter((b) => b.status === "finalized").length;
  const expiringCount  = billings.filter((b) => b.expiresAt && daysUntil(b.expiresAt) <= 30).length;
  const tabs: TabItem<typeof filter>[] = [
    { key: "all",       label: "ทั้งหมด",     count: billings.length },
    { key: "draft",     label: "ร่าง",        count: draftCount },
    { key: "finalized", label: "ยืนยันแล้ว",  count: finalizedCount },
    { key: "expiring",  label: "ใกล้หมดอายุ", count: expiringCount, alert: expiredCount > 0 },
  ];

  const deleteLabel = (b: Billing, lockDelete: boolean) =>
    lockDelete ? "ใบวางบิลรวมที่ยืนยันแล้ว ลบไม่ได้"
    : b.type === "single" ? "ยกเลิกใบวางบิล (คืน PO เป็นกำลังดำเนินการ)"
    : "ลบใบวางบิล";

  const rowActions = (b: Billing) => {
    const lockDelete = b.type === "group" && b.status === "finalized";
    return (
      <div className="flex items-center justify-end gap-1">
        <RowLink onClick={() => handleManage(b)}>{b.type === "single" ? "ดู PO" : "จัดการ"}</RowLink>
        <RowIconButton
          icon={b.type === "single" ? "x" : "trash"}
          label={deleteLabel(b, lockDelete)}
          danger
          disabled={lockDelete}
          loading={busyId === b._id}
          onClick={() => handleDelete(b)}
        />
      </div>
    );
  };

  return (
    <AdminPage>
      <PageHeader
        title="จัดการใบวางบิล"
        badge={expiredCount > 0 ? { label: `${expiredCount} หมดอายุ`, alert: true } : undefined}
        subtitle={`ใบวางบิลทั้งหมดในระบบ ทั้งแบบ PO เดี่ยวและแบบรวมหลาย PO · ${billings.length} รายการ`}
        actions={<>
          {expiredCount > 0 && (
            <HeaderButton variant="error" icon="trash" loading={cleaning} disabled={cleaning} onClick={handleCleanup}>
              ล้างหมดอายุ ({expiredCount})
            </HeaderButton>
          )}
          <HeaderButton variant="accent" icon="plus" onClick={() => router.push("/Admin/billing/new")}>
            สร้างใบวางบิลรวม
          </HeaderButton>
        </>}
        onBack={() => router.push("/Admin")}
      />

      {cleanResult && (
        <div className={`alert ${cleanResult.cleaned > 0 ? "alert-success" : "alert-info"} rounded-xl py-2.5 text-sm`}>
          {cleanResult.cleaned > 0
            ? `ล้างข้อมูลหมดอายุแล้ว ${cleanResult.cleaned} รายการ (สำรองไว้ใน archived_billings)`
            : "ไม่มีรายการหมดอายุ"}
        </div>
      )}

      <FilterTabs tabs={tabs} value={filter} onChange={setFilter} />
      <SearchBar value={search} onChange={setSearch} placeholder="ค้นหาเลขที่, ชื่อลูกค้า หรือเลข PO…" />

      {loading ? (
        <LoadingCard />
      ) : filtered.length === 0 ? (
        <EmptyCard
          icon="bill"
          title={search ? "ไม่พบรายการ" : "ยังไม่มีใบวางบิลในระบบ"}
          hint={search ? undefined : "ใบวางบิลจะปรากฏที่นี่อัตโนมัติเมื่อคุณวางบิล PO ในหน้า Manage PO หรือกดสร้างใบวางบิลรวมด้านบน"}
          onClear={search ? () => setSearch("") : undefined}
        />
      ) : (
        <TableCard
          minWidth={860}
          mobile={filtered.map((b) => {
            const total = b.taxInvoices.reduce((s, inv) => s + inv.amount, 0);
            const isDraft = b.status === "draft";
            return (
              <MobileRow
                key={b._id}
                icon="bill"
                attention={!!b.expiresAt && daysUntil(b.expiresAt) <= 7}
                title={b.billingNumber}
                badges={<>
                  <StatusBadge tone={isDraft ? "warning" : "success"}>{isDraft ? "ร่าง" : "ยืนยันแล้ว"}</StatusBadge>
                  <ExpiryBadge expiresAt={b.expiresAt} />
                </>}
                sub={`${b.customerName} · ${b.poNumbers.join(", ")}`}
                right={b.taxInvoices.length > 0 ? <Money value={total} /> : undefined}
                onClick={() => handleManage(b)}
                actions={rowActions(b)}
              />
            );
          })}
        >
          <HeadRow>
            <Th>เลขที่ / ประเภท</Th><Th>ลูกค้า</Th><Th>PO</Th><Th align="right">ยอดรวม</Th>
            <Th>สถานะ</Th><Th>หมดอายุ</Th><Th align="right">จัดการ</Th>
          </HeadRow>
          <tbody>
            {filtered.map((b) => {
              const total   = b.taxInvoices.reduce((s, inv) => s + inv.amount, 0);
              const isDraft = b.status === "draft";
              const soon    = !!b.expiresAt && daysUntil(b.expiresAt) <= 7;
              return (
                <Tr key={b._id} attention={soon} onClick={() => handleManage(b)}>
                  <Td><DocCell icon="bill" title={b.billingNumber} attention={soon} sub={<TypeBadge type={b.type} />} /></Td>
                  <Td><PersonCell name={b.customerName} email={b.customerEmail} /></Td>
                  <Td muted className="max-w-40 truncate">{b.poNumbers.join(", ")}</Td>
                  <Td align="right">{b.taxInvoices.length > 0 ? <Money value={total} /> : <Dash />}</Td>
                  <Td><StatusBadge tone={isDraft ? "warning" : "success"}>{isDraft ? "ร่าง" : "ยืนยันแล้ว"}</StatusBadge></Td>
                  <Td>{b.expiresAt ? <ExpiryBadge expiresAt={b.expiresAt} /> : <Dash />}</Td>
                  <Td align="right">{rowActions(b)}</Td>
                </Tr>
              );
            })}
          </tbody>
        </TableCard>
      )}

      {modalItem && (
        <BillingDetailModal
          item={modalItem}
          onClose={() => setModalItem(null)}
          onChanged={refresh}
        />
      )}
    </AdminPage>
  );
}
