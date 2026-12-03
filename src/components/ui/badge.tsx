import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 text-[11px] font-semibold leading-tight transition-colors duration-[120ms] focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary:
          "border-border bg-surface-2 text-secondary-foreground hover:bg-surface-3",
        destructive:
          "border-destructive/25 bg-destructive/15 text-destructive",
        success:
          "border-success/25 bg-success/15 text-success",
        warning:
          "border-warning/25 bg-warning/15 text-warning",
        info:
          "border-info/25 bg-info/15 text-info",
        lavender:
          "border-lavender/25 bg-lavender/15 text-lavender",
        outline: "border-border text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
