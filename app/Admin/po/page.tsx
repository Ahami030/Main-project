"use client";

import { useEffect, useState } from "react";
import { poll } from "@/lib/poll";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  AdminPage, PageHeader, HeaderButton, FilterTabs, SearchBar, TableCard, HeadRow, Th, Tr, Td,
  DocCell, PersonCell, StatusBadge, RowLink, LoadingCard, EmptyCard, MobileRow, type TabItem,
} from "@/components/admin/AdminUI";

type POStatus = "pending" | "accepted" | "billed";
type FilterTab = "all" | POStatus;

interface PO {
  _id: string;
  poNumber: string;
  status: POStatus;
  userName: string;
  userEmail: string;
  fileOrigName: string;
  createdAt: string;
}

const STATUS_LABEL: Record<POStatus, string> = {
  pending:  "รอตรวจสอบ",
  accepted: "กำลังดำเนินการ",
  billed:   "วางบิลแล้ว",
};

const STATUS_TONE: Record<POStatus, "warning" | "info" | "success"> = {
  pending:  "warning",
  accepted: "info",
  billed:   "success",
};

export default function AdminPOListPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [orders, setOrders] = useState<PO[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");

  const fetchOrders = async () => {
    const res = await fetch("/api/po");
    if (res.ok) setOrders(await res.json());
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
    return poll(() => fetchOrders(), 10000);
  }, []);

  const pendingCount = orders.filter((o) => o.status === "pending").length;

  const filtered = orders.filter((o) => {
    if (activeFilter !== "all" && o.status !== activeFilter) return false;
    const q = search.toLowerCase();
    return !q || o.poNumber.toLowerCase().includes(q) || o.userName.toLowerCase().includes(q);
  });

  if (!session) return null;

  const tabs: TabItem<FilterTab>[] = [
    { key: "all",      label: "ทั้งหมด", count: orders.length },
    { key: "pending",  label: STATUS_LABEL.pending,  count: pendingCount, alert: true },
    { key: "accepted", label: STATUS_LABEL.accepted, count: orders.filter((o) => o.status === "accepted").length },
    { key: "billed",   label: STATUS_LABEL.billed,   count: orders.filter((o) => o.status === "billed").length },
  ];
  const open = (po: PO) => router.push(`/Admin/po/${po._id}`);

  return (
    <AdminPage>
      <PageHeader
        title="จัดการ PO"
        badge={pendingCount > 0 ? { label: `${pendingCount} รอตรวจ`, alert: true } : undefined}
        subtitle={`ตรวจสอบและดำเนินการใบสั่งซื้อจากลูกค้า · ${orders.length} รายการ`}
        actions={<HeaderButton icon="bill" onClick={() => router.push("/Admin/billing")}>จัดการใบวางบิล</HeaderButton>}
      />

      <FilterTabs tabs={tabs} value={activeFilter} onChange={setActiveFilter} />
      <SearchBar value={search} onChange={setSearch} placeholder="ค้นหาเลข PO หรือชื่อลูกค้า…" />

      {loading ? (
        <LoadingCard />
      ) : filtered.length === 0 ? (
        <EmptyCard icon="receipt" title="ไม่พบรายการ" onClear={search ? () => setSearch("") : undefined} />
      ) : (
        <TableCard
          minWidth={760}
          mobile={filtered.map((po) => (
            <MobileRow
              key={po._id}
              icon="receipt"
              attention={po.status === "pending"}
              title={po.poNumber}
              badges={<StatusBadge tone={STATUS_TONE[po.status]}>{STATUS_LABEL[po.status]}</StatusBadge>}
              sub={`${po.userName} · ${po.fileOrigName}`}
              onClick={() => open(po)}
            />
          ))}
        >
          <HeadRow>
            <Th>เลขที่ PO</Th><Th>ลูกค้า</Th><Th>ไฟล์</Th><Th>วันที่ส่ง</Th><Th>สถานะ</Th><Th align="right" />
          </HeadRow>
          <tbody>
            {filtered.map((po) => (
              <Tr key={po._id} attention={po.status === "pending"} onClick={() => open(po)}>
                <Td><DocCell icon="receipt" title={po.poNumber} attention={po.status === "pending"} /></Td>
                <Td><PersonCell name={po.userName} email={po.userEmail} /></Td>
                <Td muted className="max-w-48 truncate">{po.fileOrigName}</Td>
                <Td muted className="whitespace-nowrap">{new Date(po.createdAt).toLocaleDateString("th-TH")}</Td>
                <Td><StatusBadge tone={STATUS_TONE[po.status]}>{STATUS_LABEL[po.status]}</StatusBadge></Td>
                <Td align="right"><RowLink onClick={() => open(po)}>ดู</RowLink></Td>
              </Tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </AdminPage>
  );
}
