import { useId } from 'react';
import { cn } from "@/lib/utils";
import { PRODUCT_NAME } from "@/config/brand";

interface ApexLogoProps {
  className?: string;
  variant?: "full" | "mark";
  /** Tailwind text color class applied to the wordmark (default: text-foreground). */
  wordmarkClassName?: string;
}

/** Official ApexOS nested open chevrons and semibold wordmark. */
export function ApexLogo({ className, variant = "full", wordmarkClassName }: ApexLogoProps) {
  const gradientId = `apex-${useId().replace(/:/g, '')}`;
  const Mark = (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="h-7 w-7 shrink-0">
      <defs>
        <linearGradient id={gradientId} x1="16" y1="2" x2="16" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--apex-logo-top)" />
          <stop offset="1" stopColor="var(--apex-logo-bottom)" />
        </linearGradient>
      </defs>
      <path d="M16 2 L31 30 H26.6 L16 10.4 L5.4 30 H1 Z" fill={`url(#${gradientId})`} />
      <path d="M16 13.2 L25.4 30 H21.4 L16 19.8 L10.6 30 H6.6 Z" fill={`url(#${gradientId})`} />
    </svg>
  );

  if (variant === "mark") {
    return <span className={cn("inline-flex items-center", className)} aria-label={PRODUCT_NAME}>{Mark}</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)} aria-label={PRODUCT_NAME}>
      {Mark}
      <span className={cn("text-[15px] font-semibold leading-none tracking-tight", wordmarkClassName ?? "text-foreground")}>
        {PRODUCT_NAME}
      </span>
    </span>
  );
}

export default ApexLogo;
