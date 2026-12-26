import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold ring-offset-background transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7898BA] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#142B4A] dark:bg-[#7898BA] text-[#FFFFFF] dark:text-[#09111C] shadow-[0_6px_18px_-4px_rgba(20,43,74,0.28)] hover:bg-[#0E1F36] dark:hover:bg-[#90AFCE]",
        destructive:
          "bg-[#C84B4B] text-[#FFFFFF] hover:bg-[#B33C3C] shadow-sm",
        outline:
          "border border-border bg-surface/80 backdrop-blur-md text-text-primary hover:bg-hover hover:border-[#7898BA]/50",
        secondary:
          "bg-surface-secondary text-text-primary border border-border backdrop-blur-md hover:bg-hover",
        ghost: "hover:bg-hover text-text-secondary hover:text-text-primary",
        link: "text-accent underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-9 px-3.5 text-xs",
        lg: "h-11 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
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
