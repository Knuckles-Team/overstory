import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import type React from 'react'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
          // Sonner's own tinted palette reads 4.35:1; the status tokens meet 4.5:1 in both modes.
          '--error-bg': 'var(--status-danger-surface)',
          '--error-text': 'var(--destructive)',
          '--error-border': 'var(--destructive)',
          '--warning-bg': 'var(--status-warning-surface)',
          '--warning-text': 'var(--status-warning)',
          '--warning-border': 'var(--status-warning)',
          '--success-bg': 'var(--status-success-surface)',
          '--success-text': 'var(--status-success)',
          '--success-border': 'var(--status-success)',
          '--info-bg': 'var(--status-info-surface)',
          '--info-text': 'var(--status-info)',
          '--info-border': 'var(--status-info)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
