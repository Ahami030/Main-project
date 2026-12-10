"use client";

// Shared look for the admin list pages — lifted from the RFQ List (app/Admin/rfq/page.tsx)
// so every page has the same header, tabs, search, table card and mobile rows.
// DaisyUI tokens only (theme picker keeps working).

import type { ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------- Icons ----------
const PATHS = {
  doc:     "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  bill:    "M7 3h10a2 2 0 012 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 012-2zM9 8h6M9 12h6M9 16h3",
  user:    "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  chat:    "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  plus:    "M12 4v16m8-8H4",
  back:    "M15 19l-7-7 7-7",
  arrow:   "M5 12h14M13 6l6 6-6 6",
  edit:    "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  trash:   "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  x:       "M6 18L18 6M6 6l12 12",
  chevron: "M19 9l-7 7-7-7",
  right:   "M9 5l7 7-7 7",
  search:  "M21 21l-4.35-4.35M17 11A6 6 0 105 11a6 6 0 0012 0z",
  clock:   "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
  check:   "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  xcircle: "M10 14l4-4m0 4l-4-4m11 2a9 9 0 11-18 0 9 9 0 0118 0z",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "w-3.5 h-3.5" }: { name: IconName; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={PATHS[name]} />
    </svg>
  );
}

// ---------- Page + header ----------
export function AdminPage({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-base-200 text-base-content p-4 md:p-6 flex flex-col gap-5">{children}</div>;
}

type BtnVariant = "outline" | "accent" | "primary" | "error";
const BTN: Record<BtnVariant, string> = {
  outline: "btn-ghost border border-base-300",
  accent:  "btn-accent",
  primary: "btn-primary",
  error:   "btn-error",
};

export function HeaderButton({ variant = "outline", icon, onClick, disabled, loading, children }: {
  variant?: BtnVariant; icon?: IconName; onClick?: () => void; disabled?: boolean; loading?: boolean; children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={cx("btn btn-sm h-9 min-h-0 rounded-xl gap-1.5 text-xs font-semibold", BTN[variant])}
      onClick={onClick}
      disabled={disabled}
    >
      {loading ? <span className="loading loading-spinner loading-xs" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, badge, actions, onBack }: {
  title: string;
  subtitle?: ReactNode;
  /** alert = red pulsing badge (like "n ค้าง"), otherwise a quiet count */
  badge?: { label: string; alert?: boolean };
  actions?: ReactNode;
  /** RFQ-List style "Back" button at the end of the actions */
  onBack?: () => void;
}) {
  return (
    <div className="flex items-center justify-between flex-wrap gap-2">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold text-base-content tracking-tight">{title}</h1>
          {badge && (
            <span className={cx("badge badge-sm text-[10px] font-bold", badge.alert ? "badge-error animate-pulse" : "badge-ghost")}>
              {badge.label}
            </span>
          )}
        </div>
        {subtitle && <div className="text-[11px] text-base-content/40 mt-0.5">{subtitle}</div>}
      </div>
      {(actions || onBack) && (
        <div className="flex items-center gap-2 flex-wrap">
          {actions}
          {onBack && <HeaderButton variant="primary" icon="back" onClick={onBack}>Back</HeaderButton>}
        </div>
      )}
    </div>
  );
}

// ---------- Tabs + search ----------
export type TabItem<K extends string> = { key: K; label: string; count?: number; alert?: boolean };

export function FilterTabs<K extends string>({ tabs, value, onChange }: { tabs: TabItem<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <div role="tablist" className="tabs tabs-boxed inline-flex flex-nowrap bg-base-100 border border-base-300 p-1 gap-1 rounded-xl">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === value}
            className={cx("tab h-7 min-h-0 text-xs font-semibold rounded-lg transition-all whitespace-nowrap", t.key === value && "tab-active")}
            onClick={() => onChange(t.key)}
          >
            {t.label}
            {t.count !== undefined && (t.alert
              ? t.count > 0 && <span className="ml-1.5 badge badge-error badge-xs text-[9px] px-1">{t.count}</span>
              : <span className="ml-1.5 text-[10px] opacity-50">({t.count})</span>)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Icon name="search" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-base-content/30 pointer-events-none" />
      <input
        type="text"
        placeholder={placeholder}
        aria-label={placeholder}
        className="input input-bordered w-full h-10 pl-10 pr-10 rounded-xl bg-base-100 border-base-300 focus:border-primary text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="ล้างคำค้น"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-base-content/30 hover:text-base-content/60 transition-colors"
          onClick={() => onChange("")}
        >
          <Icon name="x" className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// ---------- Stats strip ----------
type Tone = "neutral" | "success" | "warning" | "error" | "info";
const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-base-content", success: "text-success", warning: "text-warning", error: "text-error", info: "text-info",
};

export function StatCards({ items }: { items: { label: string; value: string; sub?: string; tone?: Tone; icon?: IconName }[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-base-200 bg-base-100 rounded-2xl border border-base-300 overflow-hidden">
      {items.map((s) => (
        <div key={s.label} className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-[10px] tracking-widest uppercase text-base-content/40 font-semibold">{s.label}</p>
            <p className={cx("text-lg font-bold tabular-nums mt-0.5", TONE_TEXT[s.tone ?? "neutral"])}>{s.value}</p>
            {s.sub && <p className="text-[11px] text-base-content/40">{s.sub}</p>}
          </div>
          {s.icon && <Icon name={s.icon} className={cx("w-6 h-6 opacity-60", TONE_TEXT[s.tone ?? "neutral"])} />}
        </div>
      ))}
    </div>
  );
}

// ---------- Table card ----------
/** With `mobile`: desktop table from md up, the RFQ-style row list below md.
 *  Without it: the table scrolls sideways on small screens. */
export function TableCard({ children, mobile, minWidth = 640 }: { children: ReactNode; mobile?: ReactNode; minWidth?: number }) {
  return (
    <div className="bg-base-100 rounded-2xl border border-base-300 overflow-hidden">
      <div className={cx("overflow-x-auto", mobile !== undefined && "hidden md:block")}>
        <table className="table table-sm w-full" style={{ minWidth }}>{children}</table>
      </div>
      {mobile !== undefined && <div className="md:hidden flex flex-col divide-y divide-base-200">{mobile}</div>}
    </div>
  );
}

type Align = "left" | "right" | "center";
const ALIGN: Record<Align, string> = { left: "text-left", right: "text-right", center: "text-center" };

export function HeadRow({ children }: { children: ReactNode }) {
  return <thead><tr className="border-b border-base-200 bg-base-200/60">{children}</tr></thead>;
}

export function Th({ children, align = "left", className }: { children?: ReactNode; align?: Align; className?: string }) {
  return (
    <th className={cx("text-[10px] tracking-widest uppercase text-base-content/40 font-semibold py-3 first:pl-5 last:pr-5", ALIGN[align], className)}>
      {children}
    </th>
  );
}

/** attention = needs handling (red tint, like the "ค้าง" rows) */
export function Tr({ children, attention, onClick }: { children: ReactNode; attention?: boolean; onClick?: () => void }) {
  return (
    <tr
      onClick={onClick}
      className={cx(
        "border-b border-base-200 last:border-0 transition-colors group",
        attention ? "bg-error/3 hover:bg-error/6" : "hover:bg-base-200/40",
        onClick && "cursor-pointer",
      )}
    >
      {children}
    </tr>
  );
}

export function Td({ children, align = "left", muted, className, onClick }: {
  children?: ReactNode; align?: Align; muted?: boolean; className?: string; onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <td onClick={onClick} className={cx("py-3.5 first:pl-5 last:pr-5", ALIGN[align], muted ? "text-sm text-base-content/60" : "text-sm", className)}>
      {children}
    </td>
  );
}

/** First column: icon tile + document number + badges + optional sub line */
export function DocCell({ icon = "doc", title, sub, badges, attention }: {
  icon?: IconName; title: ReactNode; sub?: ReactNode; badges?: ReactNode; attention?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className={cx("w-7 h-7 rounded-lg flex items-center justify-center shrink-0", attention ? "bg-error/15 text-error" : "bg-primary/10 text-primary")}>
        <Icon name={icon} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-semibold transition-colors group-hover:text-primary text-base-content whitespace-nowrap">{title}</span>
          {badges}
        </div>
        {sub && <div className="text-[11px] text-base-content/40 truncate">{sub}</div>}
      </div>
    </div>
  );
}

export function PersonCell({ name, email }: { name: string; email?: string }) {
  return (
    <div className="min-w-0 max-w-56">
      <p className="text-sm text-base-content/80 truncate">{name}</p>
      {email && <p className="text-[11px] text-base-content/40 truncate">{email}</p>}
    </div>
  );
}

const BADGE_TONE: Record<Tone, string> = {
  neutral: "badge-ghost", success: "badge-success", warning: "badge-warning", error: "badge-error", info: "badge-info",
};
export function StatusBadge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("badge badge-sm text-[10px] font-semibold whitespace-nowrap", BADGE_TONE[tone], className)}>{children}</span>;
}

export function CountPill({ n }: { n: number }) {
  return <span className={cx("badge badge-sm badge-ghost rounded-lg font-semibold tabular-nums", n === 0 && "opacity-40")}>{n}</span>;
}

export function Money({ value, tone = "success", suffix = "" }: { value?: number | null; tone?: "success" | "neutral"; suffix?: string }) {
  if (value === undefined || value === null) return <Dash />;
  return (
    <span className={cx("text-sm font-bold tabular-nums whitespace-nowrap", tone === "success" ? "text-success" : "text-base-content")}>
      {value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{suffix}
    </span>
  );
}

export const Dash = () => <span className="text-base-content/30">—</span>;

/** "ดู →" style link at the end of a row */
export function RowLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-xs rounded-lg gap-1 text-xs font-semibold group-hover:text-primary"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      {children} <Icon name="arrow" className="w-3 h-3" />
    </button>
  );
}

export function RowIconButton({ icon, label, danger, disabled, loading, onClick }: {
  icon: IconName; label: string; danger?: boolean; disabled?: boolean; loading?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      className={cx("btn btn-ghost btn-xs btn-square rounded-lg disabled:opacity-30", danger && "text-error")}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      {loading ? <span className="loading loading-spinner loading-xs" /> : <Icon name={icon} className="w-3.5 h-3.5" />}
    </button>
  );
}

// ---------- States ----------
export function LoadingCard() {
  return (
    <div className="bg-base-100 rounded-2xl border border-base-300 flex justify-center py-20">
      <span className="loading loading-spinner loading-lg text-primary" />
    </div>
  );
}

export function EmptyCard({ icon = "doc", title, hint, onClear }: { icon?: IconName; title: string; hint?: string; onClear?: () => void }) {
  return (
    <div className="bg-base-100 rounded-2xl border border-base-300 flex flex-col items-center justify-center py-20 gap-3 text-base-content/25 text-center px-4">
      <Icon name={icon} className="w-12 h-12" />
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="text-xs text-base-content/35 max-w-sm">{hint}</p>}
      {onClear && (
        <button type="button" className="btn btn-ghost btn-xs rounded-lg text-primary text-xs" onClick={onClear}>
          ล้างคำค้น
        </button>
      )}
    </div>
  );
}

// ---------- Mobile row (RFQ List style) ----------
export function MobileRow({ icon = "doc", attention, title, badges, sub, right, onClick, actions }: {
  icon?: IconName; attention?: boolean; title: ReactNode; badges?: ReactNode; sub?: ReactNode;
  right?: ReactNode; onClick?: () => void; actions?: ReactNode;
}) {
  return (
    <div
      onClick={onClick}
      className={cx(
        "flex items-center gap-3 px-4 py-3.5 transition-colors",
        onClick && "cursor-pointer",
        attention ? "bg-error/3 active:bg-error/8" : "active:bg-base-200",
      )}
    >
      <div className={cx("w-9 h-9 rounded-xl flex items-center justify-center shrink-0 relative", attention ? "bg-error/15 text-error" : "bg-primary/10 text-primary")}>
        <Icon name={icon} className="w-4 h-4" />
        {attention && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-error border-2 border-base-100" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-sm font-semibold truncate text-base-content">{title}</p>
          {badges}
        </div>
        {sub && <div className="text-xs text-base-content/50 truncate mt-0.5">{sub}</div>}
      </div>
      {right && <div className="text-right shrink-0">{right}</div>}
      {actions}
      {onClick && !actions && <Icon name="right" className="w-4 h-4 text-base-content/20 shrink-0" />}
    </div>
  );
}
