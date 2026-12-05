import { useEffect, useRef, useState } from 'react'

type InstallPrompt = Event & { prompt: () => Promise<unknown> }

export function usePwa() {
  const registration = useRef<ServiceWorkerRegistration>(undefined)
  const requestedWorker = useRef<ServiceWorker>(undefined)
  const updateTimeout = useRef<number>(undefined)
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt>()
  const [offlineReady, setOfflineReady] = useState(false)
  const [updateWaiting, setUpdateWaiting] = useState(false)
  const [reloadNeeded, setReloadNeeded] = useState(false)
  const [applyingUpdate, setApplyingUpdate] = useState(false)
  const [updateError, setUpdateError] = useState('')

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

    const workers = navigator.serviceWorker
    let currentController = workers.controller
    let installingWorker: ServiceWorker | null = null
    let mounted = true

    function showWaitingUpdate() {
      setUpdateWaiting(Boolean(registration.current?.waiting))
    }

    function observeInstallingWorker() {
      installingWorker?.removeEventListener('statechange', showWaitingUpdate)
      installingWorker = registration.current?.installing ?? null
      installingWorker?.addEventListener('statechange', showWaitingUpdate)
      showWaitingUpdate()
    }

    function handleControllerChange() {
      const newController = workers.controller
      if (newController && newController === requestedWorker.current) {
        clearTimeout(updateTimeout.current)
        location.reload()
        return
      }
      if (currentController && newController && newController !== currentController) setReloadNeeded(true)
      currentController = newController
      showWaitingUpdate()
    }

    function checkForUpdate() {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void registration.current?.update().catch(() => undefined)
      }
    }

    function rememberInstallPrompt(event: Event) {
      event.preventDefault()
      setInstallPrompt(event as InstallPrompt)
    }

    function clearInstallPrompt() { setInstallPrompt(undefined) }

    workers.addEventListener('controllerchange', handleControllerChange)
    document.addEventListener('visibilitychange', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
    window.addEventListener('beforeinstallprompt', rememberInstallPrompt)
    window.addEventListener('appinstalled', clearInstallPrompt)
    const base = import.meta.env.BASE_URL
    void workers.register(base + 'sw.js', { scope: base, updateViaCache: 'none' }).then(registered => {
      if (!mounted) return
      registration.current = registered
      registered.addEventListener('updatefound', observeInstallingWorker)
      observeInstallingWorker()
      return workers.ready.then(() => { if (mounted) setOfflineReady(true) })
    }).catch(() => undefined)

    return () => {
      mounted = false
      clearTimeout(updateTimeout.current)
      registration.current?.removeEventListener('updatefound', observeInstallingWorker)
      installingWorker?.removeEventListener('statechange', showWaitingUpdate)
      workers.removeEventListener('controllerchange', handleControllerChange)
      document.removeEventListener('visibilitychange', checkForUpdate)
      window.removeEventListener('online', checkForUpdate)
      window.removeEventListener('beforeinstallprompt', rememberInstallPrompt)
      window.removeEventListener('appinstalled', clearInstallPrompt)
      registration.current = undefined
    }
  }, [])

  function applyUpdate() {
    if (requestedWorker.current) return
    const waitingWorker = registration.current?.waiting
    if (!waitingWorker) {
      if (reloadNeeded) location.reload()
      return
    }

    function showUpdateError() {
      clearTimeout(updateTimeout.current)
      requestedWorker.current = undefined
      setApplyingUpdate(false)
      setUpdateError('The update could not finish. Try again.')
    }

    requestedWorker.current = waitingWorker
    setApplyingUpdate(true)
    setUpdateError('')
    updateTimeout.current = window.setTimeout(showUpdateError, 15_000)
    try { waitingWorker.postMessage({ type: 'SKIP_WAITING' }) }
    catch { showUpdateError() }
  }

  async function install() {
    if (!installPrompt) return
    setInstallPrompt(undefined)
    try { await installPrompt.prompt() }
    catch { setInstallPrompt(installPrompt) }
  }

  return { offlineReady, canInstall: Boolean(installPrompt), install,
    updateAvailable: updateWaiting || reloadNeeded, applyingUpdate, updateError, applyUpdate }
}
