"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Headphones, MapPin, MessageSquareWarning, Package, User } from "lucide-react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { SignInForm } from "@/components/account/SignInForm";
import { PageHeading, btnOutline, btnPrimary, fieldInput, fieldLabel, textAction } from "@/components/commerce/ui";
import { ApiError, api, loadAccount, peekAccount, prefetchAccount } from "@/lib/account-api";
import { useRefreshTick } from "@/lib/use-refresh-tick";
import { cn, formatDate } from "@/lib/utils";
import { MOBILE_ERROR, indianMobile } from "@/lib/mobile";
import { useAccountStore } from "@/store/account-store";
import { KIND_LABEL, STATUS_LABEL, STATUS_TONE, reasonLabel } from "@/lib/concerns";
import type { Address, AddressInput, Concern, OrderRow } from "@/types/account";
import { OrderCard } from "@/components/account/OrderCard";
import { Loader } from "@/components/ui/Loader";

type Tab = "orders" | "concerns" | "addresses" | "profile";
const TABS: { id: Tab; label: string; icon: typeof Package }[] = [
  { id: "orders", label: "My Orders", icon: Package },
  { id: "concerns", label: "Returns & concerns", icon: MessageSquareWarning },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "profile", label: "Login & profile", icon: User },
];

/** "My Account" tiles: everything about the account in one place. */
const HUB: { title: string; note: string; href: string; icon: typeof Package }[] = [
  { title: "My Orders", note: "Track, cancel, return or buy things again", href: "/account?tab=orders", icon: Package },
  { title: "Returns & concerns", note: "Return or exchange items, raise a concern and see replies", href: "/account?tab=concerns", icon: MessageSquareWarning },
  { title: "Login & profile", note: "Edit your name and mobile number", href: "/account?tab=profile", icon: User },
  { title: "Your Addresses", note: "Edit addresses for orders and gifts", href: "/account?tab=addresses", icon: MapPin },
  { title: "Contact us", note: "Talk to us by phone, email or chat", href: "/pages/contact-us", icon: Headphones },
];

function AccountHub() {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {HUB.map(({ title, note, href, icon: Icon }) => (
        <li key={title}>
          <Link
            href={href}
            className="flex h-full items-start gap-4 rounded-xl border border-border bg-white p-5 transition hover:border-charcoal/40 hover:bg-[#fbf8f5] hover:shadow-sm"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ab3335]/10 text-[#ab3335]">
              <Icon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
            </span>
            <span>
              <span className="block text-[16px] font-semibold text-charcoal">{title}</span>
              <span className="mt-1 block text-[13px] leading-snug text-muted">{note}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AccountPageInner() {
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);
  const params = useSearchParams();
  const router = useRouter();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? null) as Tab | null;

  useEffect(() => {
    if (tab === null || tab === "orders") prefetchAccount(ordersUrl("all", "any", 1));
  }, [tab]);

  if (status === "loading") {
    return <div className="container-premium py-16 text-center text-[13px] text-muted">Loading your account…</div>;
  }

  if (status === "guest") {
    return (
      <div className="container-premium flex justify-center py-12 md:py-16">
        <SignInForm
          title="Sign in to your account"
          subtitle="See your orders and saved addresses. We'll email you a 6-digit code — no password needed."
        />
      </div>
    );
  }

  return (
    <div className="container-premium py-8 md:py-12">
      <PageHeading title={tab ? `Hello${customer?.name ? `, ${customer.name.split(" ")[0]}` : ""}` : "My Account"}>
        {customer?.email}
      </PageHeading>

      {!tab ? (
        <AccountHub />
      ) : (
      <>
      <nav aria-label="Breadcrumb" className="-mt-2 mb-6 text-[12.5px]">
        <Link href="/account" className="hover:text-terracotta hover:underline">My Account</Link>
        <span className="mx-1.5 text-muted">›</span>
        <span className="text-terracotta">{TABS.find((t) => t.id === tab)?.label}</span>
      </nav>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr] lg:gap-12">
        <nav aria-label="Account" className="flex gap-2 overflow-x-auto lg:flex-col">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => router.replace(`/account?tab=${id}`, { scroll: false })}
              aria-current={tab === id}
              className={cn(
                "flex items-center gap-2.5 whitespace-nowrap border px-4 py-3 text-left text-[11px] uppercase tracking-[0.2em] transition-colors",
                tab === id ? "border-terracotta bg-terracotta text-white" : "border-border bg-white/50 hover:border-charcoal"
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} /> {label}
            </button>
          ))}
        </nav>
        <section>
          {tab === "orders" && <OrdersTab />}
          {tab === "concerns" && <ConcernsTab />}
          {tab === "addresses" && <AddressesTab />}
          {tab === "profile" && <ProfileTab />}
        </section>
      </div>
      </>
      )}
    </div>
  );
}

function ConcernsTab() {
  const [rows, setRows] = useState<Concern[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refreshTick = useRefreshTick();

  useEffect(() => {
    api<Concern[]>("GET", "/api/account/concerns")
      .then(setRows)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your requests."));
  }, [refreshTick]);

  if (error) return <p className="text-[13px] text-terracotta">{error}</p>;
  if (!rows) return <Loader className="py-10" />;
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-white/60 p-8 text-center">
        <p className="mb-2 font-serif text-[20px] tracking-[0.04em]">No returns or concerns</p>
        <p className="text-[13px] text-muted">
          To return, exchange or report a problem, open the order in My Orders and choose what you need.
        </p>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((c) => (
        <li key={c.number}>
          <Link
            href={`/account/concerns/${c.number}`}
            className="flex flex-col gap-3 rounded-xl border border-border bg-white/60 p-4 transition-colors hover:border-terracotta/60 sm:flex-row sm:items-center"
          >
            <div className="flex -space-x-3">
              {c.items.slice(0, 3).map((item, i) =>
                item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={item.imageUrl} alt="" className="h-[60px] w-12 border-2 border-ivory bg-sand object-cover" />
                ) : null
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">
                {KIND_LABEL[c.kind]} {c.number}
                {c.unread && <span className="ml-2 rounded-full bg-terracotta px-2 py-0.5 text-[10.5px] font-semibold text-white">New reply</span>}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                Order {c.orderNumber} · {reasonLabel(c.kind, c.reason)} · {formatDate(c.createdAt)}
              </p>
            </div>
            <span className={cn("self-start rounded-full px-3 py-1 text-[11.5px] font-semibold sm:self-center", STATUS_TONE[c.status])}>
              {STATUS_LABEL[c.status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const ORDER_STATUS: { value: string; label: string }[] = [
  { value: "all", label: "All orders" },
  { value: "active", label: "In progress" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
];
const ORDERS_PER_PAGE = 3;

/** "Placed in" options: last 30 days, last 3 months, then each year back to 2025. */
function periodOptions(): { value: string; label: string; since?: string; until?: string }[] {
  const now = new Date();
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000).toISOString().slice(0, 10);
  const years: { value: string; label: string; since: string; until: string }[] = [];
  for (let y = now.getFullYear(); y >= 2025; y--) {
    years.push({ value: String(y), label: String(y), since: `${y}-01-01`, until: `${y + 1}-01-01` });
  }
  return [
    { value: "any", label: "Any time" },
    { value: "30d", label: "Last 30 days", since: daysAgo(30) },
    { value: "90d", label: "Last 3 months", since: daysAgo(90) },
    ...years,
  ];
}

interface OrdersPage {
  total: number;
  rows: OrderRow[];
  counts?: Record<string, number>;
}

/** "DGR-00030", "dgr30", "30" → "DGR-00030"; anything else is used as typed (upper case). */
function normaliseOrderNumber(raw: string): string {
  const v = raw.trim().toUpperCase().replace(/\s+/g, "");
  const m = /^(?:DGR-?)?(\d{1,8})$/.exec(v);
  return m ? `DGR-${m[1].padStart(5, "0")}` : v;
}

/** Open one order straight from its number (checks it belongs to this account first). */
function OrderLookup() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="w-full sm:w-auto"
      onSubmit={async (e) => {
        e.preventDefault();
        const number = normaliseOrderNumber(value);
        if (!number) return;
        setBusy(true);
        setError(null);
        try {
          await api("GET", `/api/account/orders/${encodeURIComponent(number)}`);
          router.push(`/account/orders/${encodeURIComponent(number)}`);
        } catch {
          setError(`We couldn't find order ${number} in your account.`);
          setBusy(false);
        }
      }}
    >
      <div className="flex h-10 items-center rounded-full border border-charcoal/20 bg-white pl-4 pr-1 focus-within:border-charcoal">
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Order number, e.g. DGR-00030"
          aria-label="Find an order by its number"
          className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none sm:w-60"
        />
        <button
          type="submit"
          disabled={busy || !value.trim()}
          className="h-8 shrink-0 rounded-full bg-charcoal px-4 text-[12.5px] font-semibold text-white disabled:opacity-40"
        >
          {busy ? "Opening…" : "Open order"}
        </button>
      </div>
      {error && (
        <p className="mt-1.5 text-[12.5px] text-terracotta" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** "Go to page [ 4 ] Go" next to the pager. */
function GoToPage({ pages, onGo }: { pages: number; onGo: (n: number) => void }) {
  const [value, setValue] = useState("");
  const n = Number(value);
  const ok = Number.isInteger(n) && n >= 1 && n <= pages;
  return (
    <form
      className="flex items-center gap-1.5 text-[13px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        onGo(n);
        setValue("");
      }}
    >
      <label htmlFor="orders-go-to" className="text-muted">
        Go to
      </label>
      <input
        id="orders-go-to"
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
        placeholder={`1–${pages}`}
        className="h-9 w-16 rounded-md border border-charcoal/25 px-2 text-center outline-none focus:border-charcoal"
      />
      <button
        type="submit"
        disabled={!ok}
        className="h-9 rounded-md border border-charcoal bg-charcoal px-3 text-white disabled:border-charcoal/25 disabled:bg-white disabled:text-charcoal/40"
      >
        Go
      </button>
    </form>
  );
}

function ordersUrl(status: string, period: string, page: number): string {
  const chosen = periodOptions().find((p) => p.value === period);
  const q = new URLSearchParams({
    limit: String(ORDERS_PER_PAGE),
    offset: String((page - 1) * ORDERS_PER_PAGE),
    status,
  });
  if (chosen?.since) q.set("since", chosen.since);
  if (chosen?.until) q.set("until", chosen.until);
  return `/api/account/orders?${q.toString()}`;
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: ORDERS_PER_PAGE }, (_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-xl border border-border bg-white">
          <div className="h-12 bg-sand/60" />
          <div className="flex gap-4 p-4">
            <div className="h-24 w-20 shrink-0 rounded bg-sand/70" />
            <div className="flex-1 space-y-2.5 py-1">
              <div className="h-3.5 w-2/5 rounded bg-sand/80" />
              <div className="h-3 w-3/5 rounded bg-sand/60" />
              <div className="h-3 w-1/4 rounded bg-sand/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function OrdersTab() {
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState("any");
  const [page, setPage] = useState(1);
  const [fetched, setFetched] = useState<OrdersPage | null>(null);
  const key = `${status}|${period}|${page}`;
  const url = ordersUrl(status, period, page);
  const cached = peekAccount<OrdersPage>(url);
  const data = cached ?? fetched;
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== key && !cached;
  const [error, setError] = useState<string | null>(null);
  const periods = periodOptions();
  const refreshTick = useRefreshTick();

  useEffect(() => {
    let alive = true;
    loadAccount<OrdersPage>(ordersUrl(status, period, page))
      .then((d) => alive && (setFetched(d), setError(null)))
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Couldn't load your orders."))
      .finally(() => alive && setLoadedKey(`${status}|${period}|${page}`));
    return () => {
      alive = false;
    };
  }, [status, period, page, refreshTick]);

  if (error && !data) return <p className="text-[13px] text-terracotta">{error}</p>;
  if (!data) return <OrdersSkeleton />;
  const noOrdersAtAll = (data.counts?.all ?? data.total) === 0 && status === "all" && period === "any";
  if (noOrdersAtAll) {
    return (
      <div className="border border-border bg-white/50 p-8 text-center">
        <p className="mb-2 font-serif text-[20px] tracking-[0.04em]">No orders yet</p>
        <p className="mb-6 text-[13px] text-muted">When you place an order, it will show up here.</p>
        <Link href="/collections/all" className={textAction}>
          Start shopping
        </Link>
      </div>
    );
  }
  const pages = Math.max(1, Math.ceil(data.total / ORDERS_PER_PAGE));
  const from = data.total === 0 ? 0 : (page - 1) * ORDERS_PER_PAGE + 1;
  const to = Math.min(page * ORDERS_PER_PAGE, data.total);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h2 className="pt-1.5 text-[18px] font-semibold">Your Orders</h2>
        <OrderLookup />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 lg:pb-0" role="tablist" aria-label="Order status">
          {ORDER_STATUS.map((o) => {
            const on = status === o.value;
            const count = data.counts?.[o.value];
            return (
              <button
                key={o.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setStatus(o.value);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-colors",
                  on
                    ? "border-charcoal bg-charcoal text-ivory"
                    : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
                )}
              >
                {o.label}
                {count !== undefined && (
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5",
                      on ? "bg-ivory/20 text-ivory" : "bg-charcoal/[0.07] text-charcoal"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
          <label className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-charcoal/20 bg-white pl-4 pr-3 text-[13px] hover:border-charcoal">
            <span className="text-muted">Placed:</span>
            <span className="font-semibold">{periods.find((p) => p.value === period)?.label}</span>
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
            <select
              aria-label="Placed in"
              className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setPage(1);
              }}
            >
              {periods.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <p className="text-[12.5px] text-muted" aria-live="polite">
            {data.total === 0 ? "No orders" : `Showing ${from}–${to} of ${data.total}`}
          </p>
        </div>
      </div>

      {data.rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-white/50 p-8 text-center text-[13px] text-muted">
          No orders match these filters.
        </div>
      ) : (
        <ul className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          {data.rows.map((order) => (
            <li key={order.number}>
              <OrderCard order={order} />
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
        <nav aria-label="Order pages" className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="h-9 rounded-md border border-charcoal/25 px-3 text-[13px] disabled:opacity-40"
          >
            ‹ Previous
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
            .map((n, i, list) => (
              <span key={n} className="flex items-center gap-1.5">
                {i > 0 && n - list[i - 1] > 1 && <span className="text-muted">…</span>}
                <button
                  type="button"
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => setPage(n)}
                  className={cn(
                    "h-9 min-w-9 rounded-md border px-2 text-[13px]",
                    n === page ? "border-charcoal bg-charcoal text-ivory" : "border-charcoal/25 hover:border-charcoal"
                  )}
                >
                  {n}
                </button>
              </span>
            ))}
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
            className="h-9 rounded-md border border-charcoal/25 px-3 text-[13px] disabled:opacity-40"
          >
            Next ›
          </button>
        </nav>
        {pages > 1 && <GoToPage pages={pages} onGo={setPage} />}
        </div>
      )}
    </div>
  );
}

function AddressesTab() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Address[]>("GET", "/api/account/addresses")
      .then(setAddresses)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load addresses."));
  }, []);
  useEffect(load, [load]);

  const save = async (address: AddressInput, { isDefault }: { isDefault: boolean }) => {
    setBusy(true);
    setError(null);
    try {
      const next =
        editing === "new"
          ? await api<Address[]>("POST", "/api/account/addresses", { address, isDefault })
          : await api<Address[]>("PATCH", `/api/account/addresses/${(editing as Address).id}`, { address, isDefault });
      setAddresses(next);
      setEditing(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save the address.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Remove this address?")) return;
    try {
      setAddresses(await api<Address[]>("DELETE", `/api/account/addresses/${id}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't remove the address.");
    }
  };

  const makeDefault = async (a: Address) => {
    try {
      const { id, isDefault: _ignored, ...address } = a;
      void _ignored;
      setAddresses(await api<Address[]>("PATCH", `/api/account/addresses/${id}`, { address, isDefault: true }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't update the address.");
    }
  };

  if (editing) {
    return (
      <div>
        <h2 className="mb-6 font-serif text-[22px] tracking-[0.04em]">{editing === "new" ? "Add an address" : "Edit address"}</h2>
        <AddressForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          busy={busy}
          error={error}
          onSubmit={save}
          onCancel={() => {
            setEditing(null);
            setError(null);
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-serif text-[22px] tracking-[0.04em]">Saved addresses</h2>
        <button type="button" className={`${btnOutline} h-10 px-5`} onClick={() => setEditing("new")}>
          Add address
        </button>
      </div>
      {error && <p className="mb-4 text-[13px] text-terracotta">{error}</p>}
      {!addresses ? (
        <Loader className="py-10" />
      ) : addresses.length === 0 ? (
        <p className="text-[13px] text-muted">No saved addresses yet. Addresses you use at checkout are saved here.</p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 border border-border bg-white/50 p-4">
              {a.isDefault && (
                <span className="self-start bg-beige px-2.5 py-1 text-[9.5px] font-bold uppercase leading-none tracking-[0.16em] text-charcoal">
                  Default
                </span>
              )}
              <AddressText address={a} />
              <div className="mt-auto flex flex-wrap gap-5">
                <button type="button" className={textAction} onClick={() => setEditing(a)}>
                  Edit
                </button>
                {!a.isDefault && (
                  <button type="button" className={textAction} onClick={() => void makeDefault(a)}>
                    Make default
                  </button>
                )}
                <button type="button" className={`${textAction} text-terracotta`} onClick={() => void remove(a.id)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProfileTab() {
  const customer = useAccountStore((s) => s.customer);
  const updateProfile = useAccountStore((s) => s.updateProfile);
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="max-w-3xl space-y-8">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (phone.trim() && !indianMobile(phone)) {
            setMessage(MOBILE_ERROR);
            return;
          }
          try {
            await updateProfile(name.trim(), phone.trim());
            setMessage("Saved.");
          } catch (err) {
            setMessage(err instanceof ApiError ? err.message : "Couldn't save.");
          }
        }}
        className="space-y-4"
      >
        <h2 className="font-serif text-[22px] tracking-[0.04em]">Profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>Name</span>
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className={fieldInput}
          />
        </label>
        <label className="block">
          <span className={fieldLabel}>Email</span>
          <input
            value={customer?.email ?? ""}
            readOnly
            aria-readonly="true"
            className={cn(fieldInput, "cursor-not-allowed bg-sand/50 text-charcoal/70")}
          />
          <span className="mt-1.5 block text-[11.5px] text-muted">
            Your sign-in email can&apos;t be changed here.
          </span>
        </label>
        <label className="block">
          <span className={fieldLabel}>Phone number (WhatsApp)</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={16}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98765 43210"
            className={fieldInput}
          />
          <span className="mt-1.5 block text-[11.5px] text-muted">
            Your sign-in code comes here too, along with your email.
          </span>
        </label>
        </div>
        {message && <p className="text-[13px]" role="status">{message}</p>}
        <button type="submit" className={`${btnPrimary} h-11 px-8`}>
          Save
        </button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="container-premium py-16 text-center text-[13px] text-muted">Loading your account…</div>}>
      <AccountPageInner />
    </Suspense>
  );
}
