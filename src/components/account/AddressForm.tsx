"use client";

import { useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import { btnOutline, btnPrimary, fieldInput, fieldLabel } from "@/components/commerce/ui";
import { INDIA_STATES } from "@/lib/india-states";
import { firstInvalidField, revealFieldError } from "@/lib/field-error";
import type { Address, AddressInput } from "@/types/account";
import { cn } from "@/lib/utils";

const EMPTY: AddressInput = { name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

const inputClass = fieldInput;

function validate(a: AddressInput): Partial<Record<keyof AddressInput, string>> {
  const errors: Partial<Record<keyof AddressInput, string>> = {};
  if (!a.name.trim()) errors.name = "Enter the recipient's name";
  if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(a.phone.replace(/\s+/g, ""))) errors.phone = "Enter a 10-digit mobile number";
  if (a.line1.trim().length < 5) errors.line1 = "Enter the house, street and area";
  if (!a.city.trim()) errors.city = "Enter the city";
  if (!a.state) errors.state = "Select the state";
  if (!/^[1-9][0-9]{5}$/.test(a.pincode.trim())) errors.pincode = "Enter a 6-digit PIN code";
  return errors;
}

/** Delivery address form used in checkout and in the account's address book. */
export function AddressForm({
  initial,
  submitLabel = "Save address",
  showDefault = true,
  showSave = false,
  busy = false,
  error,
  onSubmit,
  onCancel,
}: {
  initial?: Address | null;
  submitLabel?: string;
  showDefault?: boolean;
  /** Checkout: "Save this address to my account". */
  showSave?: boolean;
  busy?: boolean;
  error?: string | null;
  onSubmit: (address: AddressInput, options: { isDefault: boolean; save: boolean }) => void;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState<AddressInput>(
    initial
      ? {
          name: initial.name,
          phone: initial.phone,
          line1: initial.line1,
          line2: initial.line2,
          city: initial.city,
          state: initial.state,
          pincode: initial.pincode,
        }
      : EMPTY
  );
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [save, setSave] = useState(true);
  const [touched, setTouched] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = validate(value);
  const show = (key: keyof AddressInput) => (touched ? errors[key] : undefined);
  /** aria-invalid (painted red in globals.css) once the shopper has tried to submit. */
  const invalid = (key: keyof AddressInput) => (show(key) ? true : undefined);
  const set = (key: keyof AddressInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValue((v) => ({ ...v, [key]: e.target.value }));

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (Object.keys(errors).length > 0) {
          // Take the shopper to the first field that needs fixing (after React paints it red).
          requestAnimationFrame(() => revealFieldError(firstInvalidField(formRef.current)));
          return;
        }
        onSubmit(
          { ...value, name: value.name.trim(), line1: value.line1.trim(), line2: value.line2.trim(), city: value.city.trim(), pincode: value.pincode.trim(), phone: value.phone.trim() },
          { isDefault, save }
        );
      }}
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      <Field label="Full name" error={show("name")}>
        <input autoComplete="name" value={value.name} onChange={set("name")} aria-invalid={invalid("name")} className={inputClass} maxLength={80} />
      </Field>
      <Field label="Mobile number" error={show("phone")}>
        <input type="tel" inputMode="tel" autoComplete="tel" value={value.phone} onChange={set("phone")} aria-invalid={invalid("phone")} className={inputClass} maxLength={16} />
      </Field>
      <Field label="House no., building, street, area" error={show("line1")} wide>
        <input autoComplete="address-line1" value={value.line1} onChange={set("line1")} aria-invalid={invalid("line1")} className={inputClass} maxLength={200} />
      </Field>
      <Field label="Landmark (optional)" wide>
        <input autoComplete="address-line2" value={value.line2} onChange={set("line2")} className={inputClass} maxLength={200} />
      </Field>
      <Field label="City" error={show("city")}>
        <input autoComplete="address-level2" value={value.city} onChange={set("city")} aria-invalid={invalid("city")} className={inputClass} maxLength={80} />
      </Field>
      <Field label="State" error={show("state")}>
        <select autoComplete="address-level1" value={value.state} onChange={set("state")} aria-invalid={invalid("state")} className={inputClass}>
          <option value="" disabled>
            Select state
          </option>
          {INDIA_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>
      <Field label="PIN code" error={show("pincode")}>
        <input inputMode="numeric" autoComplete="postal-code" maxLength={6} value={value.pincode} onChange={set("pincode")} aria-invalid={invalid("pincode")} className={inputClass} />
      </Field>
      <div className="md:col-span-2 space-y-2">
        {showSave && (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-3.5 w-3.5 accent-terracotta" />
            Save this address to my account
          </label>
        )}
        {showDefault && (!showSave || save) && (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="h-3.5 w-3.5 accent-terracotta" />
            Make this my default address
          </label>
        )}
      </div>
      {error && (
        <p className="text-[13px] text-terracotta md:col-span-2" role="alert">
          {error}
        </p>
      )}
      <div className="md:col-span-2 flex flex-wrap gap-3">
        <button type="submit" className={`${btnPrimary} h-11 px-8`} disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className={`${btnOutline} h-11 px-8`} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  wide,
  children,
}: {
  label: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label data-field className={wide ? "md:col-span-2 block" : "block"}>
      <span className={cn(fieldLabel, error && "text-terracotta")}>{label}</span>
      {children}
      {error && (
        <span role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-terracotta">
          <CircleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
          {error}
        </span>
      )}
    </label>
  );
}

export function AddressText({ address }: { address: AddressInput }) {
  return (
    <span className="text-[13px] leading-relaxed">
      <span className="font-bold">{address.name}</span> · {address.phone}
      <br />
      {address.line1}
      {address.line2 ? `, ${address.line2}` : ""}
      <br />
      {address.city}, {address.state} {address.pincode}
    </span>
  );
}
