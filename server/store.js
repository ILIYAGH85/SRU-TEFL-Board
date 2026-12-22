import { get, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
export class Fault extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function ensure(value, message = 'Invalid record', status = 400) {
  if (!value) throw new Fault(message, status)
}
export const stale = () => new Fault('Changed elsewhere. Reload before saving.', 409)
export const store = {
  async read(key) {
    const file = await get(key, { access: 'private', useCache: false })
    return file ? { data: await new Response(file.stream).json(), etag: file.blob.etag } : {}
  },
  async write(key, data, etag) {
    const text = JSON.stringify(data)
    ensure(Buffer.byteLength(text) < 3000000, 'Storage limit reached', 413)
    try {
      await put(key, text, {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ...(etag ? { ifMatch: etag } : {}),
      })
    } catch (e) {
      if (/Precondition|AlreadyExists|Conflict/.test(e.name)) throw stale()
      throw e
    }
  },
}
export const revision = () => randomUUID()
