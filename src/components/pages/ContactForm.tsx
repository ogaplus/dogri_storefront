"use client";

import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { fieldInput, fieldLabel } from "@/components/commerce/ui";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/account-store";

const TOPICS = [
  { value: "order", label: "An order I placed" },
  { value: "product", label: "A product" },
  { value: "sizing", label: "Size & fit" },
  { value: "bulk", label: "Bulk / wholesale" },
  { value: "feedback", label: "Feedback" },
  { value: "other", label: "Something else" },
];

/** Contact us form: lands in E-com Store → Contact requests. Signed-in shoppers get name/email filled. */
export function ContactForm() {
  const customer = useAccountStore((s) => s.customer);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    topic: "order",
    orderNumber: "",
    message: "",
    website: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const name = form.name || customer?.name || "";
  const email = form.email || customer?.email || "";
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/support/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: form.phone.trim() || undefined,
          topic: form.topic,
          orderNumber: form.topic === "order" ? form.orderNumber.trim() || undefined : undefined,
          message: form.message.trim(),
          sourcePath: "/pages/contact-us",
          website: form.website || undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { data?: { number?: string }; error?: { message?: string } }
        | null;
      if (!res.ok) throw new Error(json?.error?.message || "Couldn't send your message. Please try again.");
      setDone(json?.data?.number ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your message. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done !== null) {
    return (
      <div className="rounded-2xl border border-success/40 bg-success/5 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" strokeWidth={1.4} aria-hidden />
        <p className="mt-4 font-serif text-[22px] tracking-[0.03em]">Thank you, we&apos;ve got your message</p>
        <p className="mt-2 text-[13.5px] text-charcoal/80">
          {done ? `Your request number is ${done}. ` : ""}Our team usually replies within one working day.
        </p>
        <button
          type="button"
          onClick={() => {
            setDone(null);
            setForm((f) => ({ ...f, message: "", orderNumber: "" }));
          }}
          className="mt-6 text-[12px] font-semibold uppercase tracking-[0.18em] text-terracotta underline underline-offset-4"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-white p-6 shadow-[0_8px_30px_rgba(28,24,20,0.06)] md:p-8">
      <p className="kicker">Write to us</p>
      <p className="mt-2 font-serif text-[24px] tracking-[0.03em]">Send us a message</p>
      <p className="mt-1 text-[13px] text-muted">We reply by email, usually within one working day.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>Your name *</span>
          <input required maxLength={80} value={name} onChange={set("name")} className={fieldInput} autoComplete="name" />
        </label>
        <label className="block">
          <span className={fieldLabel}>Email *</span>
          <input required type="email" maxLength={254} value={email} onChange={set("email")} className={fieldInput} autoComplete="email" />
        </label>
        <label className="block">
          <span className={fieldLabel}>Phone (optional)</span>
          <input type="tel" maxLength={20} value={form.phone} onChange={set("phone")} className={fieldInput} autoComplete="tel" />
        </label>
        <label className="block">
          <span className={fieldLabel}>What is it about?</span>
          <select value={form.topic} onChange={set("topic")} className={fieldInput}>
            {TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {form.topic === "order" && (
          <label className="block sm:col-span-2">
            <span className={fieldLabel}>Order number (optional)</span>
            <input maxLength={20} placeholder="e.g. DGR-00012" value={form.orderNumber} onChange={set("orderNumber")} className={fieldInput} />
          </label>
        )}
        <label className="block sm:col-span-2">
          <span className={fieldLabel}>Message *</span>
          <textarea
            required
            minLength={5}
            maxLength={3000}
            rows={5}
            value={form.message}
            onChange={set("message")}
            className={cn(fieldInput, "h-auto resize-y py-3")}
          />
        </label>
        {/* Honeypot for bots: hidden from people and screen readers. */}
        <input
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          value={form.website}
          onChange={set("website")}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
          name="website"
        />
      </div>
      {error && (
        <p className="mt-4 text-[13px] text-terracotta" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ab3335] text-[15px] font-semibold text-white shadow-[0_2px_6px_rgba(171,51,53,0.35)] transition hover:bg-[#962a2c] disabled:opacity-60 sm:w-auto sm:px-10"
      >
        <Send className="h-4 w-4" aria-hidden /> {busy ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
