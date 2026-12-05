import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { Download, RefreshCw } from 'lucide-react'
import { card, muted, primary, secondary, StatusPill, textAction } from './ui'
import type { usePwa } from './use-pwa'

type Pwa = ReturnType<typeof usePwa>

export function AppUpdateButton({ pwa, editing }: { pwa: Pwa; editing: boolean }) {
  if (!pwa.updateAvailable) return null
  return <Popover>
    <PopoverTrigger type="button" aria-label="Update available" title="Update available"
      className={textAction + ' relative size-11 shrink-0 justify-center !p-0'}>
      <RefreshCw size={17} aria-hidden="true" />
      <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-blue-700 motion-safe:animate-pulse dark:bg-blue-300" />
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} className={card + ' z-30 w-72 max-w-[calc(100vw-1.5rem)] p-4 shadow-lg'}>
      <PopoverTitle className="font-display text-base font-semibold text-stone-950 dark:text-stone-50">Update available</PopoverTitle>
      <PopoverDescription className={'mt-1 ' + muted}>
        {editing ? 'Finish editing or saving before updating.' : 'Reload this tab to apply the update.'}
      </PopoverDescription>
      {pwa.updateError && <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-200">{pwa.updateError}</p>}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <PopoverClose type="button" className={textAction}>Later</PopoverClose>
        <button type="button" className={primary} disabled={editing || pwa.applyingUpdate} onClick={pwa.applyUpdate}>
          {pwa.applyingUpdate ? 'Updating…' : 'Reload to update'}
        </button>
      </div>
    </PopoverContent>
  </Popover>
}

export function AppInstallCard({ pwa }: { pwa: Pwa }) {
  if (!pwa.offlineReady && !pwa.canInstall) return null
  return <section className={card + ' p-5 sm:p-6'}>
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-display text-xl font-bold">App on this device</h2>
      {pwa.offlineReady && <StatusPill status="Available offline" />}
    </div>
    {pwa.canInstall && <button type="button" className={secondary + ' mt-3'} onClick={() => void pwa.install()}>
      <Download size={16} aria-hidden="true" /> Install Next Round
    </button>}
  </section>
}
