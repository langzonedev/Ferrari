import { defineConfig } from 'vite'

// GitHub Pages serves main directly. Keep one HTML document for both modes,
// point it at source in development and commit the production bundles.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    {
      name: 'prova-dev',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html
            .replace('./build/main.js', './src/main.js')
            .replace('<link rel="stylesheet" href="./build/main.css">', ''),
      },
    },
  ],
  build: {
    outDir: 'build',
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      input: 'src/main.js',
      output: {
        entryFileNames: 'main.js',
        assetFileNames: (file) =>
          file.names.some((name) => name.endsWith('.css')) ? 'main.css' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: { watch: { ignored: ['**/tmp/**', '**/docs/**', '**/tests/**', '**/build/**'] } },
})
