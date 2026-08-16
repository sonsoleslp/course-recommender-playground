import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base ('./') so the build works when served from a project subpath
// like https://<user>.github.io/<repo>/. Output goes to docs/ so GitHub Pages
// can serve it directly from the main branch.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
  server: {
    port: 5174,
  },
})
