import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

// Allows the chat preview hostname without hard-coding it in the repo.
const previewHosts = (process.env.PREVIEW_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

const apiProxy = {
  '/api': {
    target: process.env.ARCA_API_URL || 'http://127.0.0.1:8787',
    changeOrigin: false,
  },
};

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT || 3000),
    allowedHosts: previewHosts,
    proxy: apiProxy,
  },
  preview: {
    host: '0.0.0.0',
    port: Number(process.env.PORT || 3000),
    allowedHosts: previewHosts,
    proxy: apiProxy,
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: page('./index.html'),
        admin: page('./admin.html'),
        product: page('./product.html'),
        checkout: page('./checkout.html'),
        track: page('./track.html'),
        about: page('./about.html'),
        contact: page('./contact.html'),
        account: page('./account.html'),
      },
    },
  },
});
