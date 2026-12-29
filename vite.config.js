import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * pdf.js loads its fonts and picture decoders by file name while it reads a PDF,
 * so they need fixed addresses: /pdfjs/<folder>/<file>
 */
const pdfFiles = () => {
  const root = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const files = ['wasm', 'standard_fonts', 'iccs'].flatMap((folder) =>
    fs.readdirSync(path.join(root, folder)).filter((name) => !name.startsWith('quickjs')).map((name) => `${folder}/${name}`))
  return {
    name: 'pdf-files',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const name = files.find((file) => `/${file}` === req.url.split('?')[0])
        if (!name) return next()
        const type = { '.wasm': 'application/wasm', '.js': 'text/javascript' }[path.extname(name)] || 'application/octet-stream'
        res.setHeader('Content-Type', type)
        fs.createReadStream(path.join(root, name)).pipe(res)
      })
    },
    generateBundle() {
      files.forEach((name) => this.emitFile({ type: 'asset', fileName: `pdfjs/${name}`, source: fs.readFileSync(path.join(root, name)) }))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pdfFiles()],
  worker: { format: 'es' },
})
