import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-0.5 text-[11px] font-medium leading-tight transition-colors duration-[140ms] focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-selected text-primary",
        secondary:
          "border-border bg-surface-2 text-muted-foreground",
        destructive:
          "border-destructive/20 bg-destructive/12 text-destructive",
        success:
          "border-success/20 bg-success/12 text-success",
        warning:
          "border-warning/20 bg-warning/12 text-warning",
        info:
          "border-info/20 bg-info/12 text-info",
        lavender:
          "border-lavender/25 bg-lavender/15 text-primary",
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
