import type { ComponentProps, ReactNode } from 'react'
import { Dialog as DialogRoot, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { ChevronDown, X, type LucideIcon } from 'lucide-react'

export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 dark:bg-blue-300 dark:text-blue-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 dark:hover:bg-blue-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 dark:focus-visible:outline-blue-400'
export const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-500 bg-white dark:bg-stone-900 px-4 py-2 text-sm font-semibold text-stone-800 dark:text-stone-200 transition hover:bg-stone-100 dark:hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 dark:focus-visible:outline-blue-400'
export const field = 'w-full rounded-lg border border-stone-500 bg-white dark:bg-stone-900 px-3 py-2.5 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-500 dark:placeholder:text-stone-400 focus:border-blue-900 focus:outline-2 focus:outline-blue-900/40 dark:focus:border-blue-400 dark:focus:outline-blue-400/60'
export const textAction = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-blue-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-blue-900 disabled:opacity-50 dark:text-blue-300 dark:focus-visible:outline-blue-300'
export const card = 'rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900'
export const muted = 'text-sm leading-relaxed text-stone-600 dark:text-stone-400'

export function Label({ title, children }: { title: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-semibold text-stone-800 dark:text-stone-200"><span>{title}</span>{children}</label>
}
export function Select({ className = field, children, ...props }: ComponentProps<'select'>) {
  return <span className="relative block min-w-0">
    <select {...props} className={className + ' appearance-none pr-10 forced-colors:appearance-auto forced-colors:pr-3'}>{children}</select>
    <ChevronDown aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-stone-600 dark:text-stone-400 forced-colors:hidden" />
  </span>
}
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>{action}</div>{children}</section>
}
export function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-stone-300 dark:border-stone-600 p-5 text-sm text-stone-600 dark:text-stone-400">{text}</p>
}
export function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-md bg-stone-100 dark:bg-stone-800 px-2 py-1 text-xs font-bold text-stone-700 dark:text-stone-300">{children}</span>
}
export function StatusPill({ status }: { status: string }) {
  const emphasized = ['Interviewing', 'Offer', 'Upcoming', 'Today', 'Work sample', 'Requirement covered'].includes(status)
  return <span className={'inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ' + (emphasized
    ? 'bg-blue-100 text-blue-950 dark:bg-blue-950 dark:text-blue-200'
    : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300')}>{status}</span>
}
export function IconBox({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-300"><Icon size={18} aria-hidden="true" /></span>
}
export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <DialogRoot open onOpenChange={open => { if (!open) onClose() }}>
    <DialogBackdrop className="fixed inset-0 z-40 bg-stone-950/60" />
    <DialogContent className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-11/12 max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-xl dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white px-5 pt-4 pb-2 dark:bg-stone-900 sm:px-7">
        <DialogTitle className="font-display text-xl font-bold tracking-tight">{title}</DialogTitle>
        <DialogClose aria-label="Close" className="grid size-9 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"><X size={21} /></DialogClose>
      </div>
      <div className="p-5 sm:p-7">{children}</div>
    </DialogContent>
  </DialogRoot>
}
