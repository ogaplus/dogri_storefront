"use client";

import { forwardRef, useId, useState } from "react";
import { ChevronDown, CircleAlert } from "lucide-react";
import { countryName } from "@/components/account/AddressForm";
import { INDIA_STATES } from "@/lib/india-states";
import { cn } from "@/lib/utils";
import type { AddressInput } from "@/types/account";

/** Checkout field box: clean rounded inputs with the label inside (it shrinks once filled). */
const box =
  "peer block h-[48px] w-full rounded-[5px] border border-[#d9d9d9] bg-white px-3 pb-1.5 pt-[17px] text-[14px] text-charcoal outline-none transition-[border-color,box-shadow] focus:border-charcoal focus:shadow-[0_0_0_1px_var(--charcoal)] aria-[invalid=true]:border-terracotta aria-[invalid=true]:shadow-[0_0_0_1px_var(--terracotta)] disabled:bg-[#f5f5f5] disabled:text-muted";
const floatLabel =
  "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 truncate text-[14px] text-[#707070] transition-all duration-150 peer-focus:top-[13px] peer-focus:text-[11.5px] peer-[:not(:placeholder-shown)]:top-[13px] peer-[:not(:placeholder-shown)]:text-[11.5px]";

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <span role="alert" className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-terracotta">
      <CircleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
      {children}
    </span>
  );
}

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "placeholder"> & {
  label: string;
  error?: string;
  /** Something inside the box on the right (an icon or a small button). */
  trailing?: React.ReactNode;
  wrapClassName?: string;
};

/** Text input with a floating label. */
export const FloatInput = forwardRef<HTMLInputElement, InputProps>(function FloatInput(
  { label, error, trailing, wrapClassName, className, id, ...rest },
  ref
) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div data-field className={wrapClassName}>
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          placeholder=" "
          aria-invalid={error ? true : undefined}
          className={cn(box, trailing ? "pr-11" : undefined, className)}
          {...rest}
        />
        <label htmlFor={fieldId} className={cn(floatLabel, trailing ? "right-11" : "right-3")}>
          {label}
        </label>
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</span>}
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
});

/** Select with its label always shown small at the top of the box. */
export function FloatSelect({
  label,
  error,
  wrapClassName,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; wrapClassName?: string }) {
  const id = useId();
  return (
    <div data-field className={wrapClassName}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          className={cn(box, "cursor-pointer appearance-none pr-9")}
          {...rest}
        >
          {children}
        </select>
        <label htmlFor={id} className="pointer-events-none absolute left-3 top-[13px] -translate-y-1/2 text-[11.5px] text-[#707070]">
          {label}
        </label>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#707070]" aria-hidden />
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** Round radio dot / square tick used across checkout rows. */
export function Dot({ on, square = false }: { on: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-[18px] w-[18px] shrink-0 place-items-center border transition-colors",
        square ? "rounded-[4px]" : "rounded-full",
        on ? "border-terracotta bg-terracotta" : "border-[#c4c4c4] bg-white"
      )}
    >
      {on &&
        (square ? (
          <svg viewBox="0 0 12 12" className="h-3 w-3 text-white">
            <path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <span className="h-[7px] w-[7px] rounded-full bg-white" />
        ))}
    </span>
  );
}

/** Checkbox row ("Save this information for next time"). */
export function CheckRow({
  checked,
  onChange,
  children,
  className,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2.5 text-[13.5px]", className)}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <Dot on={checked} square />
      <span>{children}</span>
    </label>
  );
}

function splitName(full: string): [string, string] {
  const clean = full.trim().replace(/\s+/g, " ");
  const at = clean.indexOf(" ");
  return at === -1 ? [clean, ""] : [clean.slice(0, at), clean.slice(at + 1)];
}

function joinName(first: string, last: string): string {
  return [first.trim(), last.trim()].filter(Boolean).join(" ");
}

function NameFields({ value, onChange, error }: { value: string; onChange: (name: string) => void; error?: string }) {
  const [parts, setParts] = useState<[string, string]>(() => splitName(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (joinName(parts[0], parts[1]) !== value.trim().replace(/\s+/g, " ")) setParts(splitName(value));
  }
  const update = (next: [string, string]) => {
    setParts(next);
    onChange(joinName(next[0], next[1]));
  };
  return (
    <>
      <FloatInput
        label="First name"
        wrapClassName="sm:col-span-3"
        autoComplete="given-name"
        maxLength={40}
        value={parts[0]}
        onChange={(e) => update([e.target.value, parts[1]])}
        error={error}
      />
      <FloatInput
        label="Last name"
        wrapClassName="sm:col-span-3"
        autoComplete="family-name"
        maxLength={40}
        value={parts[1]}
        onChange={(e) => update([parts[0], e.target.value])}
      />
    </>
  );
}

export const EMPTY_ADDRESS: AddressInput = { name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

/**
 * The delivery / billing address as plain inline fields (no submit button): country, name,
 * address, apartment / landmark, city · state · PIN, phone. The parent validates and decides when
 * to show the errors.
 */
export function AddressFields({
  value,
  onChange,
  errors,
  countries,
  withPhone = true,
}: {
  value: AddressInput;
  onChange: (next: AddressInput) => void;
  errors: Partial<Record<keyof AddressInput, string>>;
  /** ISO codes outside India the store ships to: shows the Country picker. */
  countries?: string[];
  withPhone?: boolean;
}) {
  const abroad = Boolean(value.country && value.country !== "IN");
  const set = (key: keyof AddressInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...value, [key]: e.target.value });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      {countries && countries.length > 0 ? (
        <FloatSelect
          label="Country/Region"
          wrapClassName="sm:col-span-6"
          autoComplete="country"
          value={value.country ?? "IN"}
          onChange={(e) => onChange({ ...value, country: e.target.value === "IN" ? undefined : e.target.value, state: "" })}
        >
          <option value="IN">India</option>
          {[...countries]
            .sort((a, b) => countryName(a).localeCompare(countryName(b)))
            .map((code) => (
              <option key={code} value={code}>
                {countryName(code)}
              </option>
            ))}
        </FloatSelect>
      ) : (
        <FloatSelect label="Country/Region" wrapClassName="sm:col-span-6" value="IN" onChange={() => undefined}>
          <option value="IN">India</option>
        </FloatSelect>
      )}
      <NameFields value={value.name} onChange={(name) => onChange({ ...value, name })} error={errors.name} />
      <FloatInput
        label={abroad ? "Street address" : "Address (house no., building, street, area)"}
        wrapClassName="sm:col-span-6"
        autoComplete="address-line1"
        maxLength={200}
        value={value.line1}
        onChange={set("line1")}
        error={errors.line1}
      />
      <FloatInput
        label={abroad ? "Apartment, suite, etc. (optional)" : "Apartment, landmark, etc. (optional)"}
        wrapClassName="sm:col-span-6"
        autoComplete="address-line2"
        maxLength={200}
        value={value.line2}
        onChange={set("line2")}
      />
      <FloatInput
        label="City"
        wrapClassName="sm:col-span-2"
        autoComplete="address-level2"
        maxLength={80}
        value={value.city}
        onChange={set("city")}
        error={errors.city}
      />
      {abroad ? (
        <FloatInput
          label="State / region (optional)"
          wrapClassName="sm:col-span-2"
          autoComplete="address-level1"
          maxLength={80}
          value={value.state}
          onChange={set("state")}
        />
      ) : (
        <FloatSelect
          label="State"
          wrapClassName="sm:col-span-2"
          autoComplete="address-level1"
          value={value.state}
          onChange={set("state")}
          error={errors.state}
        >
          <option value="" disabled>
            Select
          </option>
          {INDIA_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </FloatSelect>
      )}
      <FloatInput
        label={abroad ? "Postal / ZIP code" : "PIN code"}
        wrapClassName="sm:col-span-2"
        inputMode={abroad ? "text" : "numeric"}
        autoComplete="postal-code"
        maxLength={abroad ? 12 : 6}
        value={value.pincode}
        onChange={set("pincode")}
        error={errors.pincode}
      />
      {withPhone && (
        <FloatInput
          label={abroad ? "Phone (with country code)" : "Phone"}
          wrapClassName="sm:col-span-6"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={16}
          value={value.phone}
          onChange={set("phone")}
          error={errors.phone}
          trailing={
            <span
              className="grid h-5 w-5 place-items-center rounded-full border border-[#9a9a9a] text-[11px] font-semibold text-[#707070]"
              title="In case we need to contact you about your order"
              aria-label="In case we need to contact you about your order"
            >
              ?
            </span>
          }
        />
      )}
    </div>
  );
}
