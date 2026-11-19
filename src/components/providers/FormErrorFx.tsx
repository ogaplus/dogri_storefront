"use client";

import { useEffect } from "react";
import { revealFieldError } from "@/lib/field-error";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Site-wide help for forms that use the browser's own checks (required, type="email"...): when a
 * submit is blocked, the first bad field turns red (data-invalid, styled in globals.css), the
 * page scrolls it into the middle of the screen, focuses it and shakes it. The red clears as
 * soon as the value becomes valid. Forms that validate in code use revealFieldError directly.
 */
export function FormErrorFx() {
  useEffect(() => {
    let revealedForm: HTMLFormElement | null = null;
    let resetTimer = 0;

    const onInvalid = (event: Event) => {
      const field = event.target as Field;
      if (!("validity" in field)) return;
      field.setAttribute("data-invalid", "true");
      // Submitting fires "invalid" on every bad field: point at the first one only.
      const form = field.form;
      if (form && form === revealedForm) return;
      revealedForm = form;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => (revealedForm = null), 300);
      revealFieldError(field);
    };

    const onInput = (event: Event) => {
      const field = event.target as Field;
      if (field.getAttribute?.("data-invalid") === "true" && field.checkValidity()) field.removeAttribute("data-invalid");
    };

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      window.clearTimeout(resetTimer);
    };
  }, []);
  return null;
}
