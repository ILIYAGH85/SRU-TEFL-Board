import { modal, field, button, esc, t, row, toast, $ } from './ui.js'
import { personal, update, accountKey } from './personal.js'
import { norm } from './domain.js'

async function offlineFile(id, mode, file) {
  const key = accountKey() + ':' + id
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('tefl-reader', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('documents')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('documents', mode === 'read' ? 'readonly' : 'readwrite')
      const store = tx.objectStore('documents')
      const req =
        mode === 'read' ? store.get(key) : mode === 'delete' ? store.delete(key) : store.put(file, key)
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
export async function reader(id) {
  modal(
    'Local PDF',
    '<label>' +
      esc(t('Choose an authorized PDF · 25 MB maximum')) +
      '<input id="localPDF" type="file" accept="application/pdf"></label><p id="pdfStatus" role="status"></p><div id="reader"></div>',
  )
  let loader,
    pdf,
    number,
    zoom = 1,
    rendering = false
  const status = $('#pdfStatus'),
    target = $('#reader')
  $('dialog').addEventListener('close', () => loader?.destroy(), { once: true })
  async function draw(n) {
    if (rendering || !pdf || !target.isConnected) return
    rendering = true
    try {
      number = Math.min(pdf.numPages, Math.max(1, Number(n) || 1))
      const page = await pdf.getPage(number)
      const scale =
        (Math.min(2, window.devicePixelRatio || 1) * Math.min(1200, target.clientWidth * zoom)) /
        page.getViewport({ scale: 1 }).width
      const viewport = page.getViewport({ scale })
      if (viewport.width * viewport.height > 16000000) throw Error('Page too large')
      const canvas = target.querySelector('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      canvas.dataset.zoom = String(zoom)
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
      target.querySelector('[name=page]').value = number
      status.textContent = number + ' / ' + pdf.numPages
      update(id, { page: String(number) })
      const progress = document.querySelector('[data-form=progress] [name=page]')
      if (progress) progress.value = number
    } catch {
      status.textContent = t('Unable to display this page')
    } finally {
      rendering = false
    }
  }
  async function open(file) {
    try {
      if (!file || file.size > 25000000 || !(await file.slice(0, 5).text()).startsWith('%PDF-'))
        throw Error()
      status.textContent = t('Loading PDF')
      const moduleURL = '/pdf.min.mjs'
      const lib = await import(moduleURL)
      lib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
      await loader?.destroy()
      const load = (loader = lib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        enableXfa: false,
        useWasm: false,
        disableFontFace: true,
      }))
      load.onPassword = () => {
        load.destroy()
        status.textContent = t('Cannot open PDF')
      }
      pdf = await load.promise
      if (!target.isConnected) {
        await loader.destroy()
        return
      }
      target.innerHTML =
        row(
          button('Previous', 'pdfPrev', '', 'icononly', 'ChevronLeft') +
            button('Next', 'pdfNext', '', 'icononly', 'ChevronRight'),
          button('Zoom', 'zoom') + button('Fullscreen', 'full'),
        ) +
        field('page', personal(id).page) +
        field('findPDF', '', null, 'Search') +
        button('Find next', 'findPdf') +
        '<div class="paper"><canvas></canvas></div>' +
        button('Save offline', 'keepPdf') +
        button('Remove offline copy', 'forgetPdf')
      target.querySelector('[name=page]').onchange = (e) => draw(e.target.value)
      target.onclick = async (e) => {
        const a = e.target.closest('button')?.dataset.act
        if (!a) return
        e.stopPropagation()
        try {
          if (a === 'pdfPrev') await draw(number - 1)
          if (a === 'pdfNext') await draw(number + 1)
          if (a === 'zoom') {
            zoom = zoom === 1 ? 1.5 : zoom === 1.5 ? 2 : 1
            await draw(number)
          }
          if (a === 'full') {
            if (document.fullscreenElement) await document.exitFullscreen()
            else await target.querySelector('.paper').requestFullscreen()
          }
          if (a === 'keepPdf') {
            const cache = await caches.open('tefl-reader-assets-v1')
            await cache.addAll(['/pdf.min.mjs', '/pdf.worker.min.mjs', '/pdf.renderer.min.mjs'])
            await offlineFile(id, 'write', file)
            status.textContent = t('Saved')
          }
          if (a === 'forgetPdf') {
            await offlineFile(id, 'delete')
            status.textContent = t('Removed')
          }
          if (a === 'findPdf') {
            const text = norm(target.querySelector('[name=findPDF]').value)
            if (!text) return
            for (let i = 0; i < pdf.numPages && target.isConnected; i++) {
              const n = ((number + i) % pdf.numPages) + 1
              const page = await pdf.getPage(n)
              if (norm((await page.getTextContent()).items.map((x) => x.str).join(' ')).includes(text)) {
                await draw(n)
                return
              }
            }
            status.textContent = t('No matching results')
          }
        } catch {
          status.textContent = t('Unavailable')
        }
      }
      await draw(personal(id).page)
    } catch {
      status.textContent = t('Cannot open PDF')
    }
  }
  $('#localPDF').onchange = (e) => open(e.target.files[0])
  try {
    const saved = await offlineFile(id, 'read')
    if (saved) await open(saved)
  } catch {
    toast('Storage unavailable')
  }
}
