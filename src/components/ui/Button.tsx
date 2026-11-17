import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "dark";
type Size = "sm" | "md" | "lg";

interface CommonProps {
  children?: ReactNode;
  className?: string;
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

/** Square, flat buttons in dusty maroon. Colour changes on hover only: nothing lifts or glows. */
const variants: Record<Variant, string> = {
  primary:
    "bg-terracotta text-ivory border border-terracotta hover:bg-terracotta-dark hover:border-terracotta-dark",
  secondary: "bg-wine text-ivory border border-wine hover:bg-wine-deep hover:border-wine-deep",
  outline:
    "bg-transparent text-charcoal border border-charcoal/70 hover:bg-charcoal hover:border-charcoal hover:text-ivory",
  ghost: "bg-transparent text-charcoal border border-transparent hover:text-terracotta",
  dark: "bg-forest text-ivory border border-forest hover:bg-wine hover:border-wine",
};

const sizes: Record<Size, string> = {
  sm: "px-4 py-2 text-[11px] tracking-[0.18em]",
  md: "px-7 py-3 text-[12px] tracking-[0.2em]",
  lg: "px-9 py-3.5 text-[12.5px] tracking-[0.22em]",
};

const base =
  "inline-flex items-center justify-center gap-2 text-center font-bold uppercase leading-tight transition-colors duration-300 ease-out btn-press disabled:cursor-not-allowed disabled:opacity-50";

interface ButtonProps
  extends CommonProps,
    ButtonHTMLAttributes<HTMLButtonElement> {
  href?: undefined;
}

interface LinkButtonProps extends CommonProps {
  href: string;
}

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  fullWidth,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        base,
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  children,
  className,
  variant = "primary",
  size = "md",
  fullWidth,
  href,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={cn(
        base,
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className
      )}
    >
      {children}
    </Link>
  );
}
