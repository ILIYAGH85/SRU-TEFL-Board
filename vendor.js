import { copyFile } from 'node:fs/promises'
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs', 'pdf.renderer.min.mjs'])
  await copyFile('node_modules/pdfjs-dist/build/' + file, 'public/' + file)
await copyFile('node_modules/pdfjs-dist/LICENSE', 'public/pdf-license.txt')
