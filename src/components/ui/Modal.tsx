"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** A wide panel (up to 1000px), e.g. the size chart, instead of the narrow default. */
  wide?: boolean;
}

export function Modal({ open, onClose, title, children, className, wide }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Callers pass inline handlers: keep the latest one in a ref so the effect below only runs on open / close.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog overlay"
        tabIndex={-1}
        className="absolute inset-0 bg-charcoal/45"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "animate-fade-in relative z-10 max-h-[90vh] w-full overflow-y-auto border border-border bg-ivory outline-none",
          wide ? "max-w-[1000px]" : "max-w-lg",
          className
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          {title && <h3 className="display-title text-[19px]">{title}</h3>}
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ml-auto grid h-8 w-8 place-items-center transition-colors hover:text-terracotta"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={1.3} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
