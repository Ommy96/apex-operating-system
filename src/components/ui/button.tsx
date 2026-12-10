import * as React from "react"
import { Check, Loader2 } from "lucide-react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] text-[13px] font-medium ring-offset-background transition-[background-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-elevation-1",
        destructive:
          "bg-[var(--status-danger-bg)] border border-[var(--status-danger)]/30 text-[var(--status-danger)] hover:bg-[var(--status-danger)]/10",
        outline:
          "border border-border bg-card hover:bg-muted text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border",
        ghost: "hover:bg-muted hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        primary: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-elevation-1",
        success: "bg-success text-success-foreground hover:bg-success/90",
        warning: "bg-warning text-warning-foreground hover:bg-warning/90",
        accent: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-elevation-1",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-[8px] px-3 text-[12px]",
        lg: "h-10 rounded-[8px] px-6",
        xl: "h-11 rounded-[10px] px-8 text-sm",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean
  success?: boolean
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, success = false, disabled, children, onClick, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    const locked = React.useRef(false)
    React.useEffect(() => { if (!loading) locked.current = false }, [loading])
    const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
      if (loading || disabled || locked.current) { event.preventDefault(); return }
      if (onClick || event.currentTarget.type === "submit") {
        locked.current = true
        onClick?.(event)
        window.setTimeout(() => { locked.current = false }, 300)
      }
    }
    const content = asChild ? children : React.Children.map(children, child => {
      if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(child) && (typeof child.type !== "string" || child.type === "svg") && (loading || success)) {
        return <span className="relative inline-flex shrink-0"><span className="invisible inline-flex">{child}</span><span className="absolute inset-0 grid place-items-center" aria-hidden="true">{loading ? <Loader2 className="motion-safe:animate-spin" /> : <Check className="success-check" />}</span></span>
      }
      return child
    })
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        onClick={handleClick}
        {...props}
      >
        {asChild ? content : <>
          {content}
        </>}
      </Comp>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
