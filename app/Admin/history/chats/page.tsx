"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AdminPage, PageHeader, SearchBar, TableCard, HeadRow, Th, Tr, Td,
  DocCell, CountPill, Icon, LoadingCard, EmptyCard,
} from "@/components/admin/AdminUI";

interface Message {
  senderRole: "user" | "admin";
  message: string;
  originalCreatedAt?: string;
}

interface ArchivedChat {
  _id: string;
  userId: string;
  originalQuotationId?: string;
  archivedAt: string;
  messages: Message[];
}

const fmt = (d: string) =>
  new Date(d).toLocaleString("th-TH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

export default function ArchivedChatsPage() {
  const router = useRouter();
  const [chats, setChats] = useState<ArchivedChat[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/admin/history/chats")
      .then((r) => r.ok ? r.json() : [])
      .then(setChats)
      .finally(() => setLoading(false));
  }, []);

  const q = search.trim().toLowerCase();
  const shown = chats.filter((c) => !q || c.userId.toLowerCase().includes(q));
  const toggle = (id: string) => setExpanded(expanded === id ? null : id);

  return (
    <AdminPage>
      <PageHeader
        title="ประวัติแชท"
        badge={{ label: `${chats.length} รายการ` }}
        subtitle="บทสนทนาที่ถูก archive ทั้งหมด"
        onBack={() => router.push("/Admin")}
      />

      <SearchBar value={search} onChange={setSearch} placeholder="ค้นหาด้วย User ID…" />

      {loading ? (
        <LoadingCard />
      ) : shown.length === 0 ? (
        <EmptyCard
          icon="chat"
          title={chats.length === 0 ? "ยังไม่มีประวัติแชท" : "ไม่พบรายการ"}
          onClear={search ? () => setSearch("") : undefined}
        />
      ) : (
        <TableCard minWidth={600}>
          <HeadRow>
            <Th>ผู้ใช้</Th><Th align="center">ข้อความ</Th><Th>Archive เมื่อ</Th><Th align="right" />
          </HeadRow>
          <tbody>
            {shown.map((chat) => {
              const open = expanded === chat._id;
              return (
                <Fragment key={chat._id}>
                  <Tr onClick={() => toggle(chat._id)}>
                    <Td>
                      <DocCell
                        icon="chat"
                        title={<span className="font-mono text-xs">{chat.userId}</span>}
                        sub="User"
                      />
                    </Td>
                    <Td align="center"><CountPill n={chat.messages.length} /></Td>
                    <Td muted className="whitespace-nowrap">{fmt(chat.archivedAt)}</Td>
                    <Td align="right">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-label={open ? "ซ่อนข้อความ" : "ดูข้อความ"}
                        className="btn btn-ghost btn-xs btn-square rounded-lg"
                        onClick={(e) => { e.stopPropagation(); toggle(chat._id); }}
                      >
                        <Icon name="chevron" className={`w-4 h-4 text-base-content/40 transition-transform ${open ? "rotate-180" : ""}`} />
                      </button>
                    </Td>
                  </Tr>

                  {open && (
                    <tr className="border-b border-base-200 bg-base-200/30">
                      <td colSpan={4} className="px-5 py-4">
                        <div className="max-h-72 overflow-y-auto rounded-xl border border-base-200 bg-base-100 p-3 flex flex-col gap-2">
                          {chat.messages.length === 0 ? (
                            <p className="text-xs text-base-content/30 text-center py-4">ไม่มีข้อความ</p>
                          ) : (
                            chat.messages.map((msg, i) => (
                              <div key={i} className={`flex gap-2 ${msg.senderRole === "admin" ? "flex-row-reverse" : ""}`}>
                                <div className={`max-w-[75%] px-3 py-2 rounded-xl text-xs ${
                                  msg.senderRole === "admin"
                                    ? "bg-primary text-primary-content"
                                    : "bg-base-200 text-base-content"
                                }`}>
                                  <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                                  {msg.originalCreatedAt && (
                                    <p className="text-[10px] opacity-60 mt-1">{fmt(msg.originalCreatedAt)}</p>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </TableCard>
      )}
    </AdminPage>
  );
}
