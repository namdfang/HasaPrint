import * as React from "react"

import { cn } from "@/utils/index"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-lg border border-transparent bg-surface-raised px-3 py-2 text-base shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow] file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-ink-tertiary hover:shadow-field-hover focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
