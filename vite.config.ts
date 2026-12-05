import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const basePath = process.env.NEXT_ROUND_BASE_PATH?.replace(/\/$/, '') ?? ''
const base = basePath + '/'
const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default defineConfig({
  base,
  plugins: [react(), tailwind(), VitePWA({
    injectRegister: null,
    registerType: 'prompt',
    manifest: {
      id: './',
      name: 'Next Round',
      short_name: 'Next Round',
      description: 'A private workspace for job search and interview prep.',
      start_url: './',
      scope: './',
      display: 'standalone',
      theme_color: '#1447e6',
      background_color: '#fafaf9',
      icons: [
        { src: 'icons/next-round-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icons/next-round-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    workbox: {
      clientsClaim: true,
      maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      globPatterns: ['index.html', 'assets/*.{js,css,woff2,wasm}', 'demo/*.sql'],
      navigateFallbackAllowlist: [new RegExp(`^${escapedBase}(?:\\?.*)?$`)],
    },
  })],
})
