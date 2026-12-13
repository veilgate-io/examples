import { defineConfig } from 'vite';

// The page is served on :5173; tunnel and API calls are forwarded to the Spring server on :8080,
// so the browser sees one origin and no CORS setup is needed.
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/pq': 'http://localhost:8080',
      '/api': 'http://localhost:8080',
    },
  },
});
