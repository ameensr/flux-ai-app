import React from "react"
import { AlertCircle, AlertTriangle, Check, Info } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

const VARIANT_ICON = {
  success: {
    Icon: Check,
    badgeClass: "bg-emerald-500/12 text-emerald-600 ring-1 ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/25",
  },
  destructive: {
    Icon: AlertCircle,
    badgeClass: "bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-400/15 dark:text-rose-300 dark:ring-rose-400/25",
  },
  warning: {
    Icon: AlertTriangle,
    badgeClass: "bg-amber-500/12 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/25",
  },
  default: {
    Icon: Info,
    badgeClass: "bg-[#142B4A]/8 text-[#142B4A] ring-1 ring-[#142B4A]/15 dark:bg-[#7898BA]/18 dark:text-[#B7CEE5] dark:ring-[#7898BA]/25",
  },
} as const

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, variant = "default", ...props }) {
        const key = (variant ?? "default") as keyof typeof VARIANT_ICON
        const { Icon, badgeClass } = VARIANT_ICON[key] ?? VARIANT_ICON.default

        return (
          <Toast key={id} variant={variant} {...props}>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${badgeClass}`}
              aria-hidden="true"
            >
              <Icon className="h-3.5 w-3.5 stroke-[2.25]" />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5 pr-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
