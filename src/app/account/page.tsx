"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, Package, User } from "lucide-react";
import { AddressForm, AddressText } from "@/components/account/AddressForm";
import { StatusPill } from "@/components/account/OrderStatus";
import { SignInForm } from "@/components/account/SignInForm";
import { PageHeading, btnOutline, btnPrimary, fieldInput, fieldLabel, textAction } from "@/components/commerce/ui";
import { ApiError, api } from "@/lib/account-api";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";
import type { Address, AddressInput, OrderRow } from "@/types/account";

type Tab = "orders" | "addresses" | "profile";
const TABS: { id: Tab; label: string; icon: typeof Package }[] = [
  { id: "orders", label: "Orders", icon: Package },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "profile", label: "Profile", icon: User },
];

function AccountPageInner() {
  const status = useAccountStore((s) => s.status);
  const customer = useAccountStore((s) => s.customer);
  const params = useSearchParams();
  const router = useRouter();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "orders") as Tab;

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
      <PageHeading title={`Hello${customer?.name ? `, ${customer.name.split(" ")[0]}` : ""}`}>
        {customer?.email}
      </PageHeading>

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
          {tab === "addresses" && <AddressesTab />}
          {tab === "profile" && <ProfileTab />}
        </section>
      </div>
    </div>
  );
}

function OrdersTab() {
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ total: number; rows: OrderRow[] }>("GET", "/api/account/orders?limit=50")
      .then((d) => setOrders(d.rows))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your orders."));
  }, []);

  if (error) return <p className="text-[13px] text-terracotta">{error}</p>;
  if (!orders) return <p className="text-[13px] text-muted">Loading orders…</p>;
  if (orders.length === 0) {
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
  return (
    <ul className="space-y-4">
      {orders.map((order) => (
        <li key={order.number}>
          <Link
            href={`/account/orders/${order.number}`}
            className="flex flex-col gap-4 border border-border bg-white/50 p-4 transition-colors hover:border-terracotta/60 sm:flex-row sm:items-center"
          >
            <div className="flex -space-x-3">
              {order.previews.slice(0, 3).map((p, i) =>
                p.imageUrl ? (
                  // Order photos are snapshots taken when the order was placed.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={p.imageUrl} alt={p.title} className="w-14 h-[74px] object-cover border-2 border-ivory bg-sand" />
                ) : (
                  <span key={i} className="w-14 h-[74px] bg-sand border-2 border-ivory" />
                )
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold tracking-[0.04em]">Order {order.number}</p>
              <p className="mt-0.5 text-[12px] text-muted">
                {formatDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                <StatusPill kind="order" status={order.fulfilmentStatus} />
                <StatusPill kind="payment" status={order.paymentStatus} />
              </div>
            </div>
            <p className="text-[14px] font-semibold">{formatPrice(order.total)}</p>
          </Link>
        </li>
      ))}
    </ul>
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
        <p className="text-[13px] text-muted">Loading…</p>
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
  const updateName = useAccountStore((s) => s.updateName);
  const signOut = useAccountStore((s) => s.signOut);
  const router = useRouter();
  const [name, setName] = useState(customer?.name ?? "");
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="max-w-md space-y-8">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await updateName(name.trim());
            setMessage("Saved.");
          } catch (err) {
            setMessage(err instanceof ApiError ? err.message : "Couldn't save.");
          }
        }}
        className="space-y-4"
      >
        <h2 className="font-serif text-[22px] tracking-[0.04em]">Profile</h2>
        <label className="block">
          <span className={fieldLabel}>Name</span>
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className={fieldInput}
          />
        </label>
        <p className="text-[13px]">
          Email: <span className="font-bold">{customer?.email}</span>
        </p>
        {message && <p className="text-[13px]" role="status">{message}</p>}
        <button type="submit" className={`${btnPrimary} h-11 px-8`}>
          Save
        </button>
      </form>
      <button
        type="button"
        className={`${btnOutline} h-11 px-8`}
        onClick={async () => {
          await signOut();
          router.push("/");
        }}
      >
        Sign out
      </button>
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
