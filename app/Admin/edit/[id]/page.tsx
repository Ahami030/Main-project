"use client";

import { useParams, useRouter } from "next/navigation";
import { memo, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { poll } from "@/lib/poll";
import ChatFileAttachment from "@/components/chat/ChatFileAttachment";
import QuotationPreviewModal from "@/components/QuotationPreviewModal";
import { PRESENCE_HEARTBEAT_MS, type Editor } from "@/lib/presence";

// memo wrapper — ป้องกัน iframe reload ตอน chat polling trigger parent re-render
const StableIframe = memo(({ src }: { src: string }) => (
  <iframe src={src} className="w-full h-full" />
));

// top-level component (ไม่อยู่ใน EditPage) — ป้องกัน unmount/remount ทุก re-render
const PdfPanel = memo(({ filename, className = "" }: { filename: string; className?: string }) => (
  <div className={`bg-base-100 rounded-2xl border border-base-300 flex flex-col gap-3 p-4 ${className}`}>
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">Original Document</span>
      <div className="flex items-center gap-1.5 px-2.5 py-1 bg-error/10 rounded-lg">
        <div className="w-1.5 h-1.5 rounded-full bg-error" />
        <span className="text-[10px] font-semibold text-error">PDF</span>
      </div>
    </div>
    <div className="flex items-center gap-2 px-3 py-2 bg-base-200 rounded-xl border border-base-300">
      <svg className="w-3.5 h-3.5 text-base-content/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      <span className="text-xs text-base-content/60 truncate">{filename || "ไม่มีไฟล์ PDF"}</span>
    </div>
    <div className="flex-1 rounded-xl overflow-hidden border border-base-300 bg-base-200 min-h-0">
      {filename ? (
        <StableIframe src={`/api/pdf/view?filename=${encodeURIComponent(filename)}`} />
      ) : (
        <div className="flex flex-col items-center justify-center h-full gap-2 text-base-content/30">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-xs">ไม่มีไฟล์ PDF</span>
        </div>
      )}
    </div>
  </div>
));

// ── Chat types ──────────────────────────────────────────────
type ChatMsg = {
  _id: string;
  senderRole: "user" | "admin";
  message: string;
  fileUrl?: string;
  fileType?: string;
  fileName?: string;
  isDeleted?: boolean;
  createdAt: string;
};
type ChatUser = {
  userId: string;
  user: { name: string; email: string } | null;
  latestMessage: string;
  latestMessageTime: string;
};

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });

type ChatPanelProps = {
  className?: string;
  selectedUserId: string | null;
  chatUsers: ChatUser[];
  setSelectedUserId: (id: string) => void;
  chats: ChatMsg[];
  chatContainerRef: React.RefObject<HTMLDivElement | null>;
  handleChatScroll: () => void;
  showNewMsgBtn: boolean;
  scrollToBottom: () => void;
  chatMessage: string;
  setChatMessage: (v: string) => void;
  sendChatMessage: () => void;
  onPasteImage?: (file: File) => void;
  onFileClick?: (url: string, type: string, name: string) => void;
};

function ChatPanel({
  className = "",
  selectedUserId,
  chatUsers,
  setSelectedUserId,
  chats,
  chatContainerRef,
  handleChatScroll,
  showNewMsgBtn,
  scrollToBottom,
  chatMessage,
  setChatMessage,
  sendChatMessage,
  onPasteImage,
  onFileClick,
}: ChatPanelProps) {
  return (
    <div className={`bg-base-100 rounded-2xl border border-base-300 flex flex-col overflow-hidden ${className}`}>

      {/* Header + user selector */}
      <div className="flex flex-col gap-2 px-4 pt-4 pb-3 border-b border-base-200 shrink-0">
        {/* Top row: label + live badge */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">Messages</span>
          {selectedUserId && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-success/10 rounded-md">
              <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
              <span className="text-[10px] text-success font-medium">Live</span>
            </div>
          )}
        </div>

        {/* User pill — derived from RFQ's USER_ID */}
        {selectedUserId && (() => {
          const linked = chatUsers.find((u) => u.userId === selectedUserId);
          const displayName = linked?.user?.name || linked?.user?.email || selectedUserId;
          return (
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-primary/8 border border-primary/20 rounded-xl">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                <svg className="w-3 h-3 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <span className="text-xs font-semibold text-primary truncate flex-1">{displayName}</span>
              {chatUsers.length > 1 && (
                <select
                  className="select select-xs h-6 min-h-0 rounded-lg border-0 bg-transparent text-primary text-[10px] font-medium pr-5 pl-0 w-auto cursor-pointer focus:outline-none"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  title="Switch user"
                >
                  {chatUsers.map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {u.user?.name || u.user?.email || u.userId}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })()}
      </div>

      {/* Messages area */}
      {!selectedUserId ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-base-content/25">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="text-xs">Select a user to chat</span>
        </div>
      ) : (
        <>
          {/* Messages */}
          <div
            ref={chatContainerRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2 min-h-0"
          >
            {chats.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-base-content/25 py-8">
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span className="text-xs">No messages yet</span>
              </div>
            ) : (
              chats.map((chat) => {
                const isAdmin = chat.senderRole === "admin";
                if (chat.isDeleted) {
                  return (
                    <div key={chat._id} className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}>
                      <span className="text-xs italic text-base-content/30 px-2 py-1">ข้อความถูกลบแล้ว</span>
                    </div>
                  );
                }
                return (
                  <div key={chat._id} className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[82%] flex flex-col gap-0.5 ${isAdmin ? "items-end" : "items-start"}`}>
                      <div className={`px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                        isAdmin
                          ? "bg-primary text-primary-content rounded-tr-sm"
                          : "bg-base-200 text-base-content/80 rounded-tl-sm"
                      }`}>
                        {chat.fileUrl
                          ? <ChatFileAttachment
                              fileUrl={chat.fileUrl}
                              fileType={chat.fileType!}
                              fileName={chat.fileName ?? "ไฟล์"}
                              isAdmin={isAdmin}
                              onPdfClick={chat.fileType === "pdf" ? () => onFileClick?.(chat.fileUrl!, chat.fileType!, chat.fileName ?? "ไฟล์") : undefined}
                            />
                          : chat.message}
                      </div>
                      <span className="text-[10px] text-base-content/30 px-1">{fmtTime(chat.createdAt)}</span>
                    </div>
                  </div>
                );
              })
            )}

            {/* New message button */}
            {showNewMsgBtn && (
              <div className="sticky bottom-2 flex justify-center">
                <button
                  onClick={scrollToBottom}
                  className="btn btn-primary btn-xs h-7 min-h-0 rounded-full shadow-lg gap-1 text-xs px-3"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                  New message
                </button>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="flex items-center gap-2 px-4 py-3 border-t border-base-200 shrink-0">
            <input
              type="text"
              placeholder="พิมพ์ข้อความ... (Enter ส่ง)"
              className="input input-bordered input-sm h-8 flex-1 rounded-xl text-xs bg-base-200 border-transparent focus:border-primary focus:bg-base-100 transition-colors"
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
              onPaste={(e) => {
                const file = e.clipboardData?.files?.[0];
                if (file?.type.startsWith("image/") && onPasteImage) {
                  e.preventDefault();
                  onPasteImage(file); // ponytail: sends immediately, no preview bar — add one if misfires become a problem
                }
              }}
            />
            <button
              className="btn btn-primary btn-sm h-8 min-h-0 rounded-xl px-3"
              onClick={sendChatMessage}
              disabled={!chatMessage.trim()}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function EditPage() {
  const { id } = useParams();
  const router = useRouter();
  const pdfRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledRef = useRef(false);

  // ── RFQ state ──────────────────────────────────────────────
  const [form, setForm] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // ── Confirm modal ──────────────────────────────────────────
  const [showConfirm, setShowConfirm] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const { data: session } = useSession();

  // ── Debug state ────────────────────────────────────────────
  const [quotationDebug, setQuotationDebug] = useState<{ id: string; status: string } | null>(null);
  const [debugUpdating, setDebugUpdating] = useState(false);
  const [focusedLineField, setFocusedLineField] = useState<string>("");
  const [mobileTab, setMobileTab] = useState<"pdf" | "edit" | "chat">("pdf");
  const [summaryOpen, setSummaryOpen] = useState(false);

  // ── Viewer state ───────────────────────────────────────────
  const [viewerFile, setViewerFile] = useState<{ url: string; type: string; name: string } | null>(null);

  // ── Chat state ─────────────────────────────────────────────
  const [chatMessage, setChatMessage] = useState("");
  const [chats, setChats] = useState<ChatMsg[]>([]);
  const [chatUsers, setChatUsers] = useState<ChatUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [, setLoadingUsers] = useState(true);
  const [showNewMsgBtn, setShowNewMsgBtn] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const justSwitchedUser = useRef(false);
  const switchTimeRef = useRef<number>(0);
  const autoScrollUntilRef = useRef(0); // ignore handleChatScroll during our own smooth animation
  // Refs avoid stale-closure bugs inside interval callbacks
  const shouldAutoScrollRef = useRef(true);
  const prevChatsLengthRef = useRef(0);

  // ── Presence: claim this RFQ until I leave the page, learn who else holds it (warning only) ──
  // Hidden tab → one "away" signal, then silence (no CPU); the claim stays. Rules: lib/presence.ts
  const [otherEditors, setOtherEditors] = useState<Editor[]>([]);
  useEffect(() => {
    if (!id) return;
    const url = `/api/rfq/${id}/presence`;
    const signal = (away: boolean) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ away }),
        keepalive: away, // "away" may be the tab's last request before it's backgrounded/closed
      })
        .then((r) => (r.ok ? r.json() : { others: [] }))
        .then((d) => setOtherEditors(d.others ?? []))
        .catch(() => {});
    // keepalive lets the DELETE survive the tab closing; if it's lost the entry expires anyway
    const leave = () => { fetch(url, { method: "DELETE", keepalive: true }).catch(() => {}); };
    // back on the tab → re-claim at once and see who came in while I was away
    const onVisibility = () => signal(document.hidden);
    signal(false);
    const iv = setInterval(() => !document.hidden && signal(false), PRESENCE_HEARTBEAT_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [id]);

  // ── Fetch RFQ ──────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/rfq/${id}`);
        if (!res.ok) throw new Error("Failed to fetch RFQ");
        const data = await res.json();
        if (!data.line_items) data.line_items = [];
        setForm(data);
        if (data.USER_ID) {
          setSelectedUserId(data.USER_ID);
          try {
            const qRes = await fetch("/api/quotation/all");
            const qData = await qRes.json();
            // same RFQ number = same job (a customer can have several); pre-rfqNumber
            // quotations fall back to matching the customer
            const list: any[] = qData.quotations ?? [];
            const found =
              (data.rfq_number && list.find((q) => q.rfqNumber === data.rfq_number)) ||
              list.find((q) => q.userId === data.USER_ID && !q.rfqNumber);
            if (found) setQuotationDebug({ id: found._id, status: found.status });
          } catch {}
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id]);

  useEffect(() => {
    if (!form || hasScrolledRef.current) return;
    hasScrolledRef.current = true;
    setTimeout(() => {
      pdfRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  }, [form]);

  // ── Fetch chat users (poll 3s) ─────────────────────────────
  useEffect(() => {
    // keep the previous array when nothing changed — a fresh array every 3s would
    // re-render the whole page (and the edit form) for no reason
    const applyUsers = (incoming: ChatUser[]) =>
      setChatUsers((prev) =>
        JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming
      );
    const load = async () => {
      try {
        const res = await fetch("/api/chat/users", { cache: "no-store" });
        const data = await res.json();
        applyUsers(data.users ?? data);
      } catch {}
      finally { setLoadingUsers(false); }
    };
    load();
    return poll(() => load(), 3000);
  }, []);

  // Reset on user switch
  useEffect(() => {
    shouldAutoScrollRef.current = true;
    prevChatsLengthRef.current = 0;
    setShowNewMsgBtn(false);
    setChats([]);
    justSwitchedUser.current = true;
    switchTimeRef.current = Date.now();
  }, [selectedUserId]);

  // ── Fetch chat messages (poll 2s) ──────────────────────────
  // Returns `prev` unchanged when nothing new arrived → React skips re-render → no jitter
  const loadChats = async () => {
    if (!selectedUserId) return;
    try {
      const res = await fetch(`/api/chat/${selectedUserId}`, { cache: "no-store" });
      const data: ChatMsg[] = await res.json();
      setChats((prev) => {
        const lastIdSame = data[data.length - 1]?._id === prev[prev.length - 1]?._id;
        if (data.length === prev.length && lastIdSame) return prev; // identical — skip re-render
        if (data.length > prev.length && !shouldAutoScrollRef.current) setShowNewMsgBtn(true);
        return data;
      });
    } catch {}
  };

  useEffect(() => {
    if (!selectedUserId) return;
    loadChats();
    return poll(() => loadChats(), 2000);
  }, [selectedUserId]);

  // Auto-scroll — only fires when message count actually increases
  useEffect(() => {
    const newCount = chats.length;
    const isNewMessages = newCount > prevChatsLengthRef.current;
    prevChatsLengthRef.current = newCount;

    if (!isNewMessages && !justSwitchedUser.current) return;
    if (!shouldAutoScrollRef.current) return;

    const el = chatContainerRef.current;
    if (!el) return;
    const timeSince = Date.now() - switchTimeRef.current;
    const useInstant = justSwitchedUser.current || timeSince < 500;
    if (!useInstant) autoScrollUntilRef.current = Date.now() + 700;
    el.scrollTo({ top: el.scrollHeight, behavior: useInstant ? "instant" : "smooth" });
    justSwitchedUser.current = false;
  }, [chats]);

  const handleChatScroll = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    // scroll events from our own smooth animation would otherwise read as
    // "user scrolled up" and un-pin mid-flight (the stuck-at-top bug)
    if (Date.now() < autoScrollUntilRef.current) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 50;
    shouldAutoScrollRef.current = atBottom; // update ref only — no re-render
    if (atBottom) setShowNewMsgBtn(false);
  };

  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      autoScrollUntilRef.current = Date.now() + 700;
      chatContainerRef.current.scrollTo({ top: chatContainerRef.current.scrollHeight, behavior: "smooth" });
    }
    setShowNewMsgBtn(false);
    shouldAutoScrollRef.current = true;
  };

  const sendChatMessage = async () => {
    if (!chatMessage.trim() || !selectedUserId) return;
    try {
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId, senderRole: "admin", message: chatMessage }),
      });
      setChatMessage("");
      shouldAutoScrollRef.current = true;
      setShowNewMsgBtn(false);
      loadChats();
    } catch {}
  };

  // Win+Shift+S paste → upload to blob then send as a file message
  const pasteChatImage = async (file: File) => {
    if (!selectedUserId) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/chat/upload", { method: "POST", body: fd });
      if (!up.ok) return;
      const { fileUrl, fileType, fileName } = await up.json();
      if (!fileUrl) return;
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId, senderRole: "admin", message: "", fileUrl, fileType, fileName }),
      });
      shouldAutoScrollRef.current = true;
      setShowNewMsgBtn(false);
      loadChats();
    } catch {}
  };

  // ── Loading / error ────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-base-200">
        <span className="loading loading-spinner loading-md text-primary" />
        <span className="text-xs tracking-widest uppercase text-base-content/40">Loading document...</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="alert alert-error max-w-sm shadow-sm"><span className="text-sm">{error}</span></div>
      </div>
    );
  }
  if (!form) {
    return <div className="min-h-screen flex items-center justify-center text-base-content/40 text-sm">ไม่พบข้อมูล</div>;
  }

  // ── Helpers ────────────────────────────────────────────────
  const calcItemTotal = (q: number, p: number) => (Number(q) || 0) * (Number(p) || 0);
  const calcGrandTotal = (items: any[]) => items.reduce((s, i) => s + calcItemTotal(i.quantity, i.unit_price), 0);
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);
  const fmtCurrency = (v: number) => (v == null ? "" : fmt(v));
  const parseCurrency = (v: string) => { const n = parseFloat(v.replace(/,/g, "")); return isNaN(n) ? 0 : n; };

  const handleChange = (field: string, value: any) => setForm({ ...form, [field]: value });
  const handleLineChange = (i: number, field: string, value: string) => {
    const updated = [...form.line_items];
    updated[i][field] = field === "description" || field === "unit" ? value : parseCurrency(value);
    setForm({ ...form, line_items: updated });
  };
  const addItem = () => setForm({ ...form, line_items: [...form.line_items, { item_number: form.line_items.length + 1, description: "", quantity: 1, unit: "", unit_price: 0 }] });
  const removeItem = (i: number) => setForm({ ...form, line_items: form.line_items.filter((_: any, j: number) => j !== i).map((item: any, j: number) => ({ ...item, item_number: j + 1 })) });

  const debugSetStatus = async (status: string) => {
    if (!quotationDebug) return;
    setDebugUpdating(true);
    try {
      const res = await fetch(`/api/quotation/${quotationDebug.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) setQuotationDebug({ ...quotationDebug, status });
    } finally {
      setDebugUpdating(false);
    }
  };

  const handleSubmit = async () => {
    setShowConfirm(false);
    try {
      setSaving(true);
      const res = await fetch(`/api/rfq/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) throw new Error("Failed to save");
      // stay put — staff usually wants to preview/download the quotation right after saving
      // (to send over LINE) instead of bouncing back to the list
      setSavedOk(true);
    } catch (err: any) { alert(err.message); }
    finally { setSaving(false); }
  };

  const grandTotal = calcGrandTotal(form.line_items || []);
  // ── Panels ─────────────────────────────────────────────────


  // A render function, NOT a component: declaring a component inside EditPage gives it a
  // new identity on every render, so React unmounts/remounts the whole panel — which wiped
  // the line-items table's horizontal scroll (and input focus) every time a chat poll landed.
  // Called inline, the JSX joins EditPage's own tree and the DOM is reused.
  const renderEditPanel = (className = "") => (
    <div className={`bg-base-100 rounded-2xl border border-base-300 flex flex-col gap-4 p-4 overflow-hidden min-h-0 ${className}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">RFQ Data</span>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs border border-base-300" onClick={() => setShowPreview(true)} title="ดูใบเสนอราคา / ดาวน์โหลด PDF">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
            ใบเสนอราคา
          </button>
          <button className="btn btn-outline btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs" onClick={() => router.push("/Admin/rfq")}>Cancel</button>
          <button className="btn btn-primary btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs" onClick={() => setShowConfirm(true)} disabled={saving}>
            {saving ? <><span className="loading loading-spinner loading-xs" />Saving...</> : <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Save</>}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">RFQ Number</label>
          <input type="text" className="input input-bordered input-sm h-9 rounded-xl text-sm bg-base-200 border-base-300 focus:border-primary focus:bg-base-100 transition-colors" value={form.rfq_number || ""} onChange={(e) => handleChange("rfq_number", e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">Buyer Company</label>
          <input type="text" className="input input-bordered input-sm h-9 rounded-xl text-sm bg-base-200 border-base-300 focus:border-primary focus:bg-base-100 transition-colors" value={form.buyer_company_name || ""} onChange={(e) => handleChange("buyer_company_name", e.target.value)} />
        </div>
      </div>

      {/* Debug Panel (mobile only) */}
      {quotationDebug && (
        <div className="lg:hidden border border-warning/40 bg-warning/5 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold tracking-widest uppercase text-warning">🔧 DEBUG</span>
            <span className="text-[10px] text-base-content/40">Quotation State</span>
            <span className={`badge badge-sm ml-auto ${
              quotationDebug.status === "bargaining" ? "badge-accent" :
              quotationDebug.status === "completed"  ? "badge-primary" :
              quotationDebug.status === "reviewing"  ? "badge-warning" : "badge-success"
            }`}>{quotationDebug.status}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["sent", "reviewing", "completed", "bargaining"] as const).map((s) => (
              <button
                key={s}
                disabled={debugUpdating || quotationDebug.status === s}
                onClick={() => debugSetStatus(s)}
                className={`btn btn-xs h-6 min-h-0 rounded-lg text-[10px] font-medium ${
                  quotationDebug.status === s ? "btn-neutral opacity-60 cursor-default" : "btn-outline"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Summary dropdown (mobile only) */}
      <div className="lg:hidden">
        <button className="w-full flex items-center justify-between px-3 py-2.5 bg-base-200 rounded-xl border border-base-300 hover:border-primary transition-colors" onClick={() => setSummaryOpen((v) => !v)}>
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-base-content/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" /></svg>
            <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">Summary</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-success tabular-nums">{fmt(grandTotal)}</span>
            <svg className={`w-3.5 h-3.5 text-base-content/40 transition-transform duration-200 ${summaryOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </button>
        <div className={`overflow-hidden transition-all duration-300 ${summaryOpen ? "max-h-80 mt-2" : "max-h-0"}`}>
          <div className="bg-base-100 rounded-xl border border-base-300 px-3 py-2 flex flex-col divide-y divide-base-200">
            {[{ key: "RFQ Number", val: form.rfq_number || "—" }, { key: "Buyer", val: form.buyer_company_name || "—" }, { key: "Vendor", val: form.vendor_company_name || "—" }, { key: "Items", val: `${form.line_items?.length || 0} รายการ` }].map((row) => (
              <div key={row.key} className="flex justify-between items-center py-2">
                <span className="text-xs text-base-content/40">{row.key}</span>
                <span className="text-xs font-medium text-right max-w-[55%] truncate">{row.val}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 pb-1">
              <span className="text-xs font-semibold text-success/70">Grand Total</span>
              <span className="text-sm font-bold text-success tabular-nums">{fmt(grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Line items */}
      <div className="flex flex-col gap-2 flex-1 min-h-0">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">
            Line Items<span className="ml-2 px-1.5 py-0.5 bg-base-200 rounded-md text-base-content/50 normal-case tracking-normal">{form.line_items?.length || 0}</span>
          </span>
          <button className="btn btn-ghost btn-xs h-7 min-h-0 rounded-lg gap-1 text-primary text-xs font-medium hover:bg-primary/10" onClick={addItem}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            เพิ่มรายการ
          </button>
        </div>
        <div className="rounded-xl border border-base-300 overflow-hidden flex-1 min-h-0 flex flex-col">
          <div className="overflow-auto flex-1 min-h-0">
            <table className="table table-sm w-full min-w-205">
              <thead className="sticky top-0 bg-base-200 z-10">
                <tr className="border-b border-base-300">
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 w-8">#</th>
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5">Description</th>
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-center w-20">Qty</th>
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 w-20">Unit</th>
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-right w-28">Unit Price</th>
                  <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-right w-28">Total</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {form.line_items?.length > 0 ? (
                  form.line_items.map((item: any, i: number) => {
                    const total = calcItemTotal(item.quantity, item.unit_price);
                    return (
                      <tr key={i} className="border-b border-base-200 hover:bg-base-50 transition-colors group">
                        <td className="text-xs font-semibold text-base-content/40 py-1.5">{i + 1}</td>
                        <td className="py-1.5"><input type="text" value={item.description || ""} onChange={(e) => handleLineChange(i, "description", e.target.value)} placeholder="รายละเอียด..." className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs" /></td>
                        <td className="py-1.5"><input type="text" inputMode="decimal" value={focusedLineField === `${i}-qty` ? String(item.quantity || "") : fmtCurrency(item.quantity || 0)} onFocus={() => setFocusedLineField(`${i}-qty`)} onBlur={() => setFocusedLineField("")} onChange={(e) => handleLineChange(i, "quantity", e.target.value)} className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs text-center" /></td>
                        <td className="py-1.5"><input type="text" value={item.unit || ""} onChange={(e) => handleLineChange(i, "unit", e.target.value)} placeholder="unit" className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs" /></td>
                        <td className="py-1.5"><input type="text" inputMode="decimal" value={focusedLineField === `${i}-price` ? String(item.unit_price || "") : fmtCurrency(item.unit_price || 0)} onFocus={() => setFocusedLineField(`${i}-price`)} onBlur={() => setFocusedLineField("")} onChange={(e) => handleLineChange(i, "unit_price", e.target.value)} className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs text-right" /></td>
                        <td className="text-right text-xs font-semibold text-primary py-1.5 tabular-nums">{fmt(total)}</td>
                        <td className="py-1.5">
                          <button className="btn btn-ghost btn-xs h-7 min-h-0 w-7 rounded-lg p-0 text-base-content/30 hover:text-error hover:bg-error/10 opacity-60 md:opacity-0 md:group-hover:opacity-100 transition-all" onClick={() => removeItem(i)}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan={7} className="py-10 text-center"><div className="flex flex-col items-center gap-2 text-base-content/25"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg><span className="text-xs">ไม่มีรายการสินค้า</span></div></td></tr>
                )}
              </tbody>
              <tfoot className="sticky bottom-0 bg-base-200 border-t border-base-300">
                <tr>
                  <td colSpan={5} className="text-right text-[10px] font-semibold tracking-widest uppercase text-base-content/40 py-2.5">Grand Total</td>
                  <td className="text-right py-2.5"><span className="text-sm font-bold text-success tabular-nums">{fmt(grandTotal)}</span></td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Tab config ─────────────────────────────────────────────
  const tabs = [
    { key: "pdf" as const, label: "PDF", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg> },
    { key: "edit" as const, label: "แก้ไข", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg> },
    { key: "chat" as const, label: "Chat", icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg> },
  ];

  // ── UI ─────────────────────────────────────────────────────
  return (
    <>
      {otherEditors.length > 0 && (
        <div className="toast toast-top toast-center z-50 mt-16">
          <div role="status" className="alert alert-warning py-2 text-sm shadow-lg">
            ⚠️ {otherEditors.map((e) => {
              const who = e.name || "พนักงานอีกคน";
              if (!e.away) return `${who} กำลังแก้ไขเอกสารนี้อยู่`;
              const since = new Date(e.at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
              return `${who} เปิดเอกสารนี้ค้างไว้ (สลับไปหน้าอื่นตั้งแต่ ${since})`;
            }).join(", ")} — ระวังทำงานซ้ำกัน
          </div>
        </div>
      )}
      {/* ─── MOBILE (< lg) ─── */}
      <div className="lg:hidden flex flex-col h-[calc(100dvh-4rem)] bg-base-200 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2.5 bg-base-100 border-b border-base-300 shrink-0">
          <button className="btn btn-ghost btn-xs h-7 min-h-0 gap-1 rounded-lg text-xs text-base-content/60" onClick={() => router.push("/Admin/rfq")}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            กลับ
          </button>
          <span className="text-xs font-semibold text-base-content/70 truncate max-w-35">{form.rfq_number || "RFQ"}</span>
          <button className="btn btn-primary btn-xs h-7 min-h-0 rounded-lg gap-1 text-xs" onClick={() => setShowConfirm(true)} disabled={saving}>
            {saving ? <span className="loading loading-spinner loading-xs" /> : <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>}
            Save
          </button>
        </div>

        <div className="flex bg-base-100 border-b border-base-300 shrink-0">
          {tabs.map((tab) => (
            <button key={tab.key} className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold tracking-wider uppercase transition-colors ${mobileTab === tab.key ? "text-primary border-b-2 border-primary" : "text-base-content/40 border-b-2 border-transparent hover:text-base-content/60"}`} onClick={() => setMobileTab(tab.key)}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-hidden p-3">
          {mobileTab === "pdf" && <PdfPanel filename={form.filename} className="h-full" />}
          {mobileTab === "edit" && <div className="h-full overflow-auto">{renderEditPanel("min-h-full")}</div>}
          {mobileTab === "chat" && (
            <ChatPanel
              className="h-full"
              selectedUserId={selectedUserId}
              chatUsers={chatUsers}
              setSelectedUserId={setSelectedUserId}
              chats={chats}
              chatContainerRef={chatContainerRef}
              handleChatScroll={handleChatScroll}
              showNewMsgBtn={showNewMsgBtn}
              scrollToBottom={scrollToBottom}
              chatMessage={chatMessage}
              setChatMessage={setChatMessage}
              sendChatMessage={sendChatMessage}
              onPasteImage={pasteChatImage}
            />
          )}
        </div>
      </div>

      {/* ─── DESKTOP (≥ lg) ─── */}
      <div className="hidden lg:grid h-[calc(100dvh-4rem)] bg-base-200 p-4 gap-4 grid-cols-[42%_1fr] grid-rows-[1fr_380px] overflow-hidden">

        {/* LEFT: PDF / Chat file viewer (full height) */}
        <div ref={pdfRef} className="bg-base-100 rounded-2xl border border-base-300 flex flex-col gap-3 p-4 row-span-2 overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">
              {viewerFile ? viewerFile.name : "Original Document"}
            </span>
            <div className="flex items-center gap-2">
              {viewerFile && (
                <button
                  onClick={() => setViewerFile(null)}
                  className="flex items-center gap-1 text-[10px] font-semibold text-base-content/60 hover:text-base-content transition-colors px-2 py-1 rounded-lg hover:bg-base-200"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  กลับ PDF
                </button>
              )}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${viewerFile ? "bg-accent/10" : "bg-error/10"}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${viewerFile ? "bg-accent" : "bg-error"}`} />
                <span className={`text-[10px] font-semibold ${viewerFile ? "text-accent" : "text-error"}`}>
                  {viewerFile ? (viewerFile.type === "image" ? "IMG" : "PDF") : "PDF"}
                </span>
              </div>
            </div>
          </div>
          {!viewerFile && (
            <div className="flex items-center gap-2 px-3 py-2 bg-base-200 rounded-xl border border-base-300">
              <svg className="w-3.5 h-3.5 text-base-content/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              <span className="text-xs text-base-content/60 truncate">{form.filename || "ไม่มีไฟล์ PDF"}</span>
            </div>
          )}
          <div className="flex-1 rounded-xl overflow-hidden border border-base-300 bg-base-200 min-h-0">
            {viewerFile ? (
              viewerFile.type === "image" ? (
                <div className="w-full h-full flex items-center justify-center p-4 overflow-auto">
                  <img
                    src={`/api/chat/file?url=${encodeURIComponent(viewerFile.url)}`}
                    alt={viewerFile.name}
                    className="max-w-full max-h-full object-contain rounded-xl"
                  />
                </div>
              ) : (
                <StableIframe src={`/api/chat/file?url=${encodeURIComponent(viewerFile.url)}`} />
              )
            ) : form.filename ? (
              <StableIframe src={`/api/pdf/view?filename=${encodeURIComponent(form.filename)}`} />
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-2 text-base-content/30">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                <span className="text-xs">ไม่มีไฟล์ PDF</span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT TOP: RFQ Data */}
        <div className="bg-base-100 rounded-2xl border border-base-300 flex flex-col gap-4 p-4 overflow-hidden min-h-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">RFQ Data</span>
            <div className="flex items-center gap-2">
              <button className="btn btn-ghost btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs border border-base-300" onClick={() => setShowPreview(true)} title="ดูใบเสนอราคา / ดาวน์โหลด PDF">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
            ใบเสนอราคา
          </button>
          <button className="btn btn-outline btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs" onClick={() => router.push("/Admin/rfq")}>Cancel</button>
              <button className="btn btn-primary btn-sm gap-1.5 h-8 min-h-0 rounded-xl text-xs" onClick={() => setShowConfirm(true)} disabled={saving}>
                {saving ? <><span className="loading loading-spinner loading-xs" />Saving...</> : <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Save</>}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">RFQ Number</label>
              <input type="text" className="input input-bordered input-sm h-9 rounded-xl text-sm bg-base-200 border-base-300 focus:border-primary focus:bg-base-100 transition-colors" value={form.rfq_number || ""} onChange={(e) => handleChange("rfq_number", e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">Buyer Company</label>
              <input type="text" className="input input-bordered input-sm h-9 rounded-xl text-sm bg-base-200 border-base-300 focus:border-primary focus:bg-base-100 transition-colors" value={form.buyer_company_name || ""} onChange={(e) => handleChange("buyer_company_name", e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-2 flex-1 min-h-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-base-content/40 pl-1">
                Line Items<span className="ml-2 px-1.5 py-0.5 bg-base-200 rounded-md text-base-content/50 normal-case tracking-normal">{form.line_items?.length || 0}</span>
              </span>
              <button className="btn btn-ghost btn-xs h-7 min-h-0 rounded-lg gap-1 text-primary text-xs font-medium hover:bg-primary/10" onClick={addItem}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                เพิ่มรายการ
              </button>
            </div>
            <div className="rounded-xl border border-base-300 overflow-hidden flex-1 min-h-0 flex flex-col">
              <div className="overflow-auto flex-1 min-h-0">
                <table className="table table-sm w-full min-w-205">
                  <thead className="sticky top-0 bg-base-200 z-10">
                    <tr className="border-b border-base-300">
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 w-8">#</th>
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5">Description</th>
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-center w-20">Qty</th>
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 w-20">Unit</th>
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-right w-28">Unit Price</th>
                      <th className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-2.5 text-right w-28">Total</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {form.line_items?.length > 0 ? (
                      form.line_items.map((item: any, i: number) => {
                        const total = calcItemTotal(item.quantity, item.unit_price);
                        return (
                          <tr key={i} className="border-b border-base-200 hover:bg-base-50 transition-colors group">
                            <td className="text-xs font-semibold text-base-content/40 py-1.5">{i + 1}</td>
                            <td className="py-1.5"><input type="text" value={item.description || ""} onChange={(e) => handleLineChange(i, "description", e.target.value)} placeholder="รายละเอียด..." className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs" /></td>
                            <td className="py-1.5"><input type="text" inputMode="decimal" value={focusedLineField === `${i}-qty` ? String(item.quantity || "") : fmtCurrency(item.quantity || 0)} onFocus={() => setFocusedLineField(`${i}-qty`)} onBlur={() => setFocusedLineField("")} onChange={(e) => handleLineChange(i, "quantity", e.target.value)} className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs text-center" /></td>
                            <td className="py-1.5"><input type="text" value={item.unit || ""} onChange={(e) => handleLineChange(i, "unit", e.target.value)} placeholder="unit" className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs" /></td>
                            <td className="py-1.5"><input type="text" inputMode="decimal" value={focusedLineField === `${i}-price` ? String(item.unit_price || "") : fmtCurrency(item.unit_price || 0)} onFocus={() => setFocusedLineField(`${i}-price`)} onBlur={() => setFocusedLineField("")} onChange={(e) => handleLineChange(i, "unit_price", e.target.value)} className="input input-sm h-8 w-full rounded-lg bg-transparent border-transparent hover:border-base-300 focus:border-primary focus:bg-base-100 transition-all text-xs text-right" /></td>
                            <td className="text-right text-xs font-semibold text-primary py-1.5 tabular-nums">{fmt(total)}</td>
                            <td className="py-1.5">
                              <button className="btn btn-ghost btn-xs h-7 min-h-0 w-7 rounded-lg p-0 text-base-content/30 hover:text-error hover:bg-error/10 opacity-60 md:opacity-0 md:group-hover:opacity-100 transition-all" onClick={() => removeItem(i)}>
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr><td colSpan={7} className="py-10 text-center"><div className="flex flex-col items-center gap-2 text-base-content/25"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg><span className="text-xs">ไม่มีรายการสินค้า</span></div></td></tr>
                    )}
                  </tbody>
                  <tfoot className="sticky bottom-0 bg-base-200 border-t border-base-300">
                    <tr>
                      <td colSpan={5} className="text-right text-[10px] font-semibold tracking-widest uppercase text-base-content/40 py-2.5">Grand Total</td>
                      <td className="text-right py-2.5"><span className="text-sm font-bold text-success tabular-nums">{fmt(grandTotal)}</span></td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT BOTTOM: Summary + Live Chat */}
        <div className="grid grid-cols-2 gap-4 overflow-hidden min-h-0">

          {/* Summary */}
          <div className="bg-base-100 rounded-2xl border border-base-300 p-4 flex flex-col gap-3 overflow-hidden">
            <span className="text-[10px] font-semibold tracking-[0.15em] uppercase text-base-content/40">Summary</span>
            <div className="flex flex-col divide-y divide-base-200 flex-1">
              {[
                { key: "RFQ Number", val: form.rfq_number || "—" },
                { key: "Buyer", val: form.buyer_company_name || "—" },
                { key: "Vendor", val: form.vendor_company_name || "—" },
                { key: "Items", val: `${form.line_items?.length || 0} รายการ` },
              ].map((row) => (
                <div key={row.key} className="flex justify-between items-center py-2">
                  <span className="text-xs text-base-content/40">{row.key}</span>
                  <span className="text-xs font-medium text-right max-w-[55%] truncate">{row.val}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 bg-success/8 border border-success/20 rounded-xl">
              <span className="text-xs font-semibold text-success/70">Grand Total</span>
              <span className="text-sm font-bold text-success tabular-nums">{fmt(grandTotal)}</span>
            </div>

            {/* ── DEBUG Panel ── */}
            {quotationDebug && (
              <div className="border border-warning/40 bg-warning/5 rounded-xl p-3 flex flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold tracking-widest uppercase text-warning">🔧 DEBUG</span>
                  <span className="text-[10px] text-base-content/40">Quotation State</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-base-content/40 truncate max-w-[55%]">{quotationDebug.id}</span>
                  <span className={`badge badge-sm ${
                    quotationDebug.status === "bargaining" ? "badge-accent" :
                    quotationDebug.status === "completed"  ? "badge-primary" :
                    quotationDebug.status === "reviewing"  ? "badge-warning" : "badge-success"
                  }`}>{quotationDebug.status}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(["sent", "reviewing", "completed", "bargaining"] as const).map((s) => (
                    <button
                      key={s}
                      disabled={debugUpdating || quotationDebug.status === s}
                      onClick={() => debugSetStatus(s)}
                      className={`btn btn-xs h-6 min-h-0 rounded-lg text-[10px] font-medium ${
                        quotationDebug.status === s ? "btn-neutral opacity-60 cursor-default" : "btn-outline"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Chat */}
          <ChatPanel
            className="min-h-0"
            selectedUserId={selectedUserId}
            chatUsers={chatUsers}
            setSelectedUserId={setSelectedUserId}
            chats={chats}
            chatContainerRef={chatContainerRef}
            handleChatScroll={handleChatScroll}
            showNewMsgBtn={showNewMsgBtn}
            scrollToBottom={scrollToBottom}
            chatMessage={chatMessage}
            setChatMessage={setChatMessage}
            sendChatMessage={sendChatMessage}
            onPasteImage={pasteChatImage}
            onFileClick={(url, type, name) => setViewerFile({ url, type, name })}
          />
        </div>
      </div>

      {/* ── Confirm Save Modal ── */}
      {showConfirm && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-sm rounded-2xl p-6 flex flex-col gap-5">

            {/* Icon + Title */}
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-12 h-12 rounded-2xl bg-warning/15 flex items-center justify-center">
                <svg className="w-6 h-6 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-base-content">ยืนยันการบันทึก?</h3>
                <p className="text-xs text-base-content/50 mt-1">การบันทึกจะอัปเดตเอกสารและเพิ่ม version ให้ลูกค้าเห็น</p>
              </div>
            </div>

            {/* Summary */}
            <div className="bg-base-200 rounded-xl px-4 py-3 flex flex-col divide-y divide-base-content/5 text-xs">
              {[
                { label: "RFQ Number", value: form.rfq_number || "—" },
                { label: "Buyer", value: form.buyer_company_name || "—" },
                { label: "จำนวนรายการ", value: `${form.line_items?.length || 0} รายการ` },
                { label: "มูลค่ารวม", value: `${fmt(grandTotal)} ฿` },
              ].map((row) => (
                <div key={row.label} className="flex justify-between items-center py-1.5">
                  <span className="text-base-content/40">{row.label}</span>
                  <span className="font-medium text-base-content">{row.value}</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                className="flex-1 btn btn-ghost btn-sm rounded-xl text-xs h-9 min-h-0"
                onClick={() => setShowConfirm(false)}
                disabled={saving}
              >
                ยกเลิก
              </button>
              <button
                className="flex-1 btn btn-primary btn-sm rounded-xl text-xs h-9 min-h-0 gap-1.5"
                onClick={handleSubmit}
                disabled={saving}
              >
                {saving ? (
                  <><span className="loading loading-spinner loading-xs" />กำลังบันทึก...</>
                ) : (
                  <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>ยืนยันบันทึก</>
                )}
              </button>
            </div>
          </div>
          <div className="modal-backdrop bg-black/40" onClick={() => !saving && setShowConfirm(false)} />
        </dialog>
      )}

      {/* Saved — offer the quotation right here instead of bouncing to the list */}
      {savedOk && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-md print:hidden">
          <div className="bg-base-100 border border-success/30 rounded-2xl shadow-mc p-3.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-success/15 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <span className="text-sm font-medium flex-1">บันทึกแล้ว</span>
            <button className="btn btn-primary btn-xs rounded-lg" onClick={() => setShowPreview(true)}>
              ดูใบเสนอราคา
            </button>
            <button className="btn btn-ghost btn-xs rounded-lg" onClick={() => router.push("/Admin/rfq")}>
              กลับ
            </button>
            <button className="btn btn-ghost btn-xs btn-square rounded-lg" onClick={() => setSavedOk(false)} aria-label="ปิด">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {showPreview && form && (
        <QuotationPreviewModal
          // not saved yet → preview with the logged-in staff name (PUT stores it on first save)
          rfq={{ ...form, prepared_by: form.prepared_by || session?.user?.name || "" }}
          confirmed={quotationDebug?.status === "confirmed"}
          onClose={() => setShowPreview(false)}
        />
      )}
    </>
  );
}
