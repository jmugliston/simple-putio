import { defineConfig } from 'wxt'
import tailwindcss from '@tailwindcss/vite'

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  imports: false,
  browser: 'chrome',
  manifestVersion: 3,
  dev: {
    server: {
      // Use IPv4 explicitly: Windows resolves "localhost" to ::1 first, which
      // isn't forwarded from WSL, so the dev extension can't reach the server.
      origin: '127.0.0.1',
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'simple put.io',
    description: 'Send download links directly to Put.io.',
    minimum_chrome_version: '120',
    action: {
      default_title: 'simple put.io',
    },
    permissions: [
      'alarms',
      'contextMenus',
      'downloads',
      'identity',
      'notifications',
      'storage',
    ],
    host_permissions: ['https://api.put.io/*'],
  },
  zip: {
    artifactTemplate: 'simple-putio-v{{version}}-{{browser}}.zip',
  },
})
