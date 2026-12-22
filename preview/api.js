// Deliberately independent of the live handler, storage, secrets and messaging.
import { sample } from './fixture.js'
import { publicCalendar } from '../server/calendar.js'
export default function preview(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Robots-Tag', 'noindex')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Read-only preview' })
  const board = sample()
  if (new URL(req.url, 'https://preview.invalid').searchParams.get('calendar') === '1') {
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
    return res.end(publicCalendar(board))
  }
  return res.json(board)
}
