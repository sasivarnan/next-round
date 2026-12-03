import { useEffect, useRef } from 'react'
import { driver } from 'driver.js'

export function useWelcomeTour(ready: boolean, requested: number) {
  const lastStarted = useRef(0)
  useEffect(() => {
    if (!ready || requested <= lastStarted.current) return
    lastStarted.current = requested
    const tour = driver({
      animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      disableActiveInteraction: true,
      showProgress: true,
      doneBtnText: 'Done',
      steps: [
        { element: '#tour-prep', popover: { title: 'Make a prep plan', description: 'Check off what you finish today.' } },
        { element: '#tour-log', popover: { title: 'Log your practice', description: 'Capture what went well and what you’ll try next.' } },
        { element: () => Array.from(document.querySelectorAll('[data-tour=graph], #tour-menu')).find(el => el.getClientRects().length > 0) ?? document.body, popover: { title: 'Explore your graph', description: 'Open Graph from the workspace navigation.' } },
      ],
      onPopoverRender({ wrapper, title, description, progress, nextButton, previousButton, closeButton }) {
        wrapper.classList.add('rounded-xl', 'border', 'border-stone-200', 'bg-white', 'p-4', 'text-stone-950', 'dark:border-stone-700', 'dark:bg-stone-900', 'dark:text-stone-100')
        title.classList.add('font-display', 'text-base', 'font-bold')
        description.classList.add('text-sm', 'text-stone-700', 'dark:text-stone-300')
        progress.classList.add('text-xs', 'text-stone-600', 'dark:text-stone-400')
        nextButton.classList.add('rounded-md', 'border-blue-700', 'bg-blue-700', 'px-3', 'py-1.5', 'text-white', 'text-shadow-none')
        previousButton.classList.add('rounded-md', 'border-stone-300', 'bg-white', 'px-3', 'py-1.5', 'text-stone-800', 'text-shadow-none', 'dark:border-stone-600', 'dark:bg-stone-800', 'dark:text-stone-100')
        closeButton.classList.add('text-stone-700', 'dark:text-stone-300')
      },
    })
    const frame = requestAnimationFrame(() => tour.drive())
    return () => {
      cancelAnimationFrame(frame)
      if (tour.isActive()) tour.destroy()
    }
  }, [ready, requested])
}
