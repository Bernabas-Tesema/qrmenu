import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

/** Serve admin/index.html for /admin/* and index.html for customer SPA routes */
function adminSpaFallback(): Plugin {
  const rewrite = (req: { url?: string }, includeCustomerFallback: boolean) => {
    const raw = req.url ?? ''
    const [pathname, query = ''] = raw.split('?')
    if (
      pathname === '/admin' ||
      pathname === '/admin/' ||
      (pathname.startsWith('/admin/') && !pathname.includes('.'))
    ) {
      req.url = '/admin/index.html' + (query ? `?${query}` : '')
      return
    }
    if (
      includeCustomerFallback &&
      !pathname.startsWith('/api/') &&
      !pathname.startsWith('/media/') &&
      !pathname.includes('.')
    ) {
      req.url = '/index.html' + (query ? `?${query}` : '')
    }
  }

  return {
    name: 'admin-spa-fallback',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewrite(req, false)
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewrite(req, true)
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), adminSpaFallback()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
      },
    },
  },
  preview: {
    allowedHosts: true,
  },
  server: {
    // Ensure /admin is not swallowed by the customer SPA fallback
    fs: { strict: true },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
})
