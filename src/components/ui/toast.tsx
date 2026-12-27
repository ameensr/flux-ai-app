import * as React from "react"
import * as ToastPrimitives from "@radix-ui/react-toast"
import { cva, type VariantProps } from "class-variance-authority"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

const ToastProvider = ToastPrimitives.Provider

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    className={cn(
      "fixed top-3.5 right-3.5 sm:top-4 sm:right-5 z-[100] flex max-h-screen w-auto max-w-[calc(100vw-28px)] sm:max-w-[328px] flex-col gap-2 pointer-events-none",
      className
    )}
    {...props}
  />
))
ToastViewport.displayName = ToastPrimitives.Viewport.displayName

const toastVariants = cva(
  "group pointer-events-auto relative flex w-fit min-w-[232px] max-w-full items-center gap-2.5 overflow-hidden rounded-[14px] border px-3 py-2.5 backdrop-blur-xl transition-all duration-200 data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-top-3",
  {
    variants: {
      variant: {
        default:
          "border-[#E5EAF0] bg-white/95 text-[#111827] shadow-[0_10px_24px_-8px_rgba(20,43,74,0.14),0_2px_6px_rgba(20,43,74,0.05)] dark:border-white/[0.1] dark:bg-[#111622]/95 dark:text-[#F1F5F9] dark:shadow-[0_14px_28px_-8px_rgba(0,0,0,0.6)]",
        destructive:
          "destructive group border-rose-200/80 bg-white/95 text-[#111827] shadow-[0_10px_24px_-8px_rgba(225,29,72,0.14),0_2px_6px_rgba(17,24,39,0.04)] dark:border-rose-500/25 dark:bg-[#181016]/95 dark:text-rose-50 dark:shadow-[0_14px_28px_-8px_rgba(0,0,0,0.6)]",
        success:
          "group border-[#E2ECE8] bg-white/95 text-[#111827] shadow-[0_10px_24px_-8px_rgba(20,43,74,0.13),0_2px_6px_rgba(16,185,129,0.06)] dark:border-emerald-500/25 dark:bg-[#0D1714]/95 dark:text-emerald-50 dark:shadow-[0_14px_28px_-8px_rgba(0,0,0,0.6)]",
        warning:
          "group border-amber-200/80 bg-white/95 text-[#111827] shadow-[0_10px_24px_-8px_rgba(217,119,6,0.13),0_2px_6px_rgba(17,24,39,0.04)] dark:border-amber-500/25 dark:bg-[#18140C]/95 dark:text-amber-50 dark:shadow-[0_14px_28px_-8px_rgba(0,0,0,0.6)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> &
  VariantProps<typeof toastVariants>
>(({ className, variant, children, ...props }, ref) => {
  return (
    <ToastPrimitives.Root
      ref={ref}
      className={cn(toastVariants({ variant }), className)}
      {...props}
    >
      {children}
    </ToastPrimitives.Root>
  )
})
Toast.displayName = ToastPrimitives.Root.displayName

const ToastAction = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Action
    ref={ref}
    className={cn(
      "inline-flex h-7 shrink-0 items-center justify-center rounded-lg border border-[#E5EAF0] dark:border-white/15 bg-slate-50 dark:bg-white/10 px-2.5 text-[11px] font-semibold text-[#142B4A] dark:text-slate-100 transition-colors hover:bg-slate-100 dark:hover:bg-white/15 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#7898BA] disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  />
))
ToastAction.displayName = ToastPrimitives.Action.displayName

const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Close
    ref={ref}
    className={cn(
      "shrink-0 rounded-lg p-1 text-slate-400 dark:text-slate-500 opacity-70 transition-all hover:opacity-100 hover:bg-slate-100/80 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white active:scale-90 focus:opacity-100 focus:outline-none cursor-pointer",
      className
    )}
    toast-close=""
    aria-label="Close notification"
    {...props}
  >
    <X className="h-3.5 w-3.5" />
  </ToastPrimitives.Close>
))
ToastClose.displayName = ToastPrimitives.Close.displayName

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn("text-[12.5px] font-semibold tracking-[-0.01em] leading-tight text-[#111827] dark:text-white", className)}
    {...props}
  />
))
ToastTitle.displayName = ToastPrimitives.Title.displayName

const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn("text-[11.5px] leading-[1.35] text-[#64748B] dark:text-slate-400", className)}
    {...props}
  />
))
ToastDescription.displayName = ToastPrimitives.Description.displayName

type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>

type ToastActionElement = React.ReactElement<typeof ToastAction>

export {
  type ToastProps,
  type ToastActionElement,
  ToastProvider,
  ToastViewport,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastClose,
  ToastAction,
}
