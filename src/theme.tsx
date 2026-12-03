import { useEffect, useState } from 'react'
import { Toggle, ToggleIcon } from '@ui-sdk/react/toggle'
import { Moon, Sun } from 'lucide-react'

const key = 'next-round:theme'

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light')
}

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    const change = () => {
      try { if (localStorage.getItem(key)) return } catch { /* Follow the device preference. */ }
      applyTheme(scheme.matches)
      setDark(scheme.matches)
    }
    scheme.addEventListener('change', change)
    return () => scheme.removeEventListener('change', change)
  }, [])
  return <Toggle aria-label="Dark mode" title={dark ? 'Switch to light mode' : 'Switch to dark mode'} pressed={dark}
    onPressedChange={value => {
      setDark(value)
      applyTheme(value)
      try { localStorage.setItem(key, value ? 'dark' : 'light') } catch { /* The current tab still uses the chosen theme. */ }
    }} className="grid size-11 place-items-center rounded-lg text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-blue-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:focus-visible:outline-blue-300">
    <ToggleIcon>{dark ? <Sun size={17} /> : <Moon size={17} />}</ToggleIcon>
  </Toggle>
}
