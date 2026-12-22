import { SignJWT, jwtVerify } from 'jose'
import { compare, hash } from 'bcryptjs'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { ensure } from './store.js'
const attempts = new Map()
export function throttle(key) {
  const now = Date.now()
  if (attempts.size > 5000) attempts.clear()
  const recent = (attempts.get(key) || []).filter((t) => now - t < 60000)
  ensure(recent.length < 12, 'Try again later', 429)
  attempts.set(key, [...recent, now])
}
export const matches = (a, b) =>
  typeof a === 'string' &&
  !!b &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b))
export async function register(db, name, password) {
  ensure(
    typeof name === 'string' &&
      /^[a-z0-9_-]{4,32}$/.test(name) &&
      !['admin', 'guest'].includes(name) &&
      !db.users.some((x) => x.name === name) &&
      typeof password === 'string' &&
      password.length >= 12 &&
      Buffer.byteLength(password) <= 72,
    'Choose a unique lowercase username and a 12–72 byte password',
  )
  db.users.push({
    name,
    hash: await hash(password, 12),
    role: 'Student',
    courses: [],
    morg: false,
    epoch: randomUUID(),
  })
}
const root = () => ({ name: 'admin', role: 'Superadmin', morg: true, courses: [], epoch: 'root' })
export async function login(db, name, password, config) {
  const user = name === 'admin' ? root() : db.users.find((x) => x.name === name)
  ensure(
    user &&
      !user.disabled &&
      typeof password === 'string' &&
      (name === 'admin'
        ? matches(password, config.admin)
        : Buffer.byteLength(password) <= 72 && (await compare(password, user.hash))),
    'Invalid login',
    401,
  )
  return new SignJWT({ epoch: user.epoch })
    .setSubject(name)
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(config.origin)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(config.key)
}
export async function identity(db, cookies, config) {
  const token = cookies
    ?.split(/; */)
    .find((v) => v.startsWith('__Host-tefl='))
    ?.slice(12)
  if (token)
    try {
      const { payload } = await jwtVerify(token, config.key, {
        algorithms: ['HS256'],
        audience: config.origin,
      })
      const user = payload.sub === 'admin' ? root() : db.users.find((x) => x.name === payload.sub)
      if (user && !user.disabled && user.epoch === payload.epoch) {
        const safe = { ...user }
        delete safe.hash
        delete safe.epoch
        return safe
      }
    } catch {
      /* Missing or expired session stays anonymous. */
    }
  return { role: 'Guest', courses: [], morg: false }
}
