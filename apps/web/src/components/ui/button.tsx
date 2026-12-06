import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/utils/index"

const buttonVariants = cva(
  // Nút viên thuốc kiểu apple.com: bo tròn hoàn toàn, phẳng, không bóng; nhấn thì thu nhỏ nhẹ.
  "inline-flex cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-sm font-normal tracking-[-0.01em] outline-none transition-[background-color,color,box-shadow,transform,filter] duration-200 ease-apple active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-primary-500/25 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-gradient-brand text-white shadow-[0_6px_18px_-8px_rgba(0,113,227,0.7)] hover:brightness-110 hover:shadow-[0_10px_24px_-10px_rgba(0,113,227,0.85)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive/25",
        // compat Button "default" (nút thường) dùng biến thể này: nền trắng, viền mảnh, chữ đen.
        outline:
          "bg-surface-raised text-ink-primary shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] hover:bg-[#F5F5F7] dark:bg-white/[0.08] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)] dark:hover:bg-white/[0.14]",
        secondary:
          "bg-[#E8E8ED] text-ink-primary hover:bg-[#DCDCE1] dark:bg-white/[0.12] dark:hover:bg-white/[0.18]",
        ghost: "text-ink-primary hover:bg-black/[0.05] dark:hover:bg-white/[0.08]",
        link: "h-auto rounded-none px-0 text-primary-700 hover:underline underline-offset-4 active:scale-100 dark:text-primary-400",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-[13px]",
        lg: "h-12 px-7 text-[17px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
        "icon-lg": "h-12 w-12",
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
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
