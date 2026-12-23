import { BlobPreconditionFailedError, get, head, put } from '@vercel/blob'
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
// Preview has its own store under another prefix, so the SDK never picks it up in production.
export function auth(env = process.env) {
  const token = env.VERCEL_ENV && env.VERCEL_ENV !== 'production' && env.PREVIEWBLOB_READ_WRITE_TOKEN
  return token ? { token } : {}
}
// A private download can carry a weak HTTP tag while Blob's write API
// expects its strong storage tag. Never substitute a newer revision.
export async function writeTag(key, etag, metadata = head) {
  if (!etag?.startsWith('W/')) return etag
  const current = await metadata(key, auth())
  if (!current.etag || 'W/' + current.etag !== etag) throw stale()
  return current.etag
}
export const store = {
  async read(key) {
    const file = await get(key, { access: 'private', useCache: false, ...auth() })
    return file ? { data: await new Response(file.stream).json(), etag: file.blob.etag } : {}
  },
  async write(key, data, etag) {
    const text = JSON.stringify(data)
    ensure(Buffer.byteLength(text) < 3000000, 'Storage limit reached', 413)
    try {
      const ifMatch = await writeTag(key, etag)
      await put(key, text, {
        ...auth(),
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: !!ifMatch,
        ...(ifMatch ? { ifMatch } : {}),
      })
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || /AlreadyExists|Conflict/.test(e.name))
        throw stale()
      throw e
    }
  },
}
export const revision = () => randomUUID()
// A second guard: non-production keys stay apart even if a store is ever shared.
export function scoped(base, env) {
  if (!env.VERCEL_ENV || env.VERCEL_ENV === 'production') return base
  return {
    read: (key) => base.read('preview/' + key),
    write: (key, data, etag) => base.write('preview/' + key, data, etag),
  }
}
