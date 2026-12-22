import { state as s, num, cal, esc, now, t } from './ui.js'
import { date, format, validSession } from './domain.js'

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
export const seal =
  '<svg class="seal" aria-hidden="true" viewBox="-52 -52 104 104" fill="none" stroke="currentColor">' +
  repeat(
    8,
    (i) => '<path transform="rotate(' + i * 45 + ')" d="M0 -48L12 -28L0 -12L-12 -28Z M0 -48V-12"/>',
  ) +
  '<circle r="6" fill="currentColor"/></svg>'
const shapes = [4, 8, 6, 3, 5, 7, 9, 10].map((n, k) =>
  repeat(
    n,
    (i) =>
      '<path transform="rotate(' +
      (360 * i) / n +
      ')" d="' +
      ([
        'M1 -1V-11Q10 -10 9 -2Z',
        'M0 -12L3 -6L0 -1L-3 -6Z',
        'M0 -11 Q9 -7 0 -1Q-9 -7 0 -11',
        'M0 -12L8 -2L0 -4L-8 -2Z',
      ][k] || 'M0 -12L3 -4L0 -2L-3 -4Z') +
      '"/>',
  ),
)
// Stable within an offering, independent of filters or admin sorting.
export const tone = (id) =>
  s.db.records.filter((x) => x.type === 'Course').findIndex((x) => x.id === id) % shapes.length
export function motif(id) {
  const i = tone(id)
  return i < 0
    ? ''
    : '<svg class="mot m' +
        i +
        '" viewBox="-12 -12 24 24" fill="currentColor" aria-hidden="true">' +
        shapes[i] +
        '</svg>'
}
export function weekday(d) {
  const name = format(d, cal(), s.lang, 'latn', { weekday: 'short' })
  return s.lang !== 'fa'
    ? name
    : '<span class="wideDay">' +
        name +
        '</span><span class="shortDay" aria-label="' +
        name +
        '">' +
        'یدسچپجش'[date(d).getUTCDay()] +
        '</span>'
}
const mins = (str) => Number(str.slice(0, 2)) * 60 + Number(str.slice(3, 5))
// Draw in local Tehran minutes. A date-only deadline stays in the list below.
// The graphic is a summary, with the same items available as ordinary links.
export function ribbon(sessions, deadlines) {
  const classes = sessions.filter(validSession)
  const points = deadlines.filter((x) => x.time).map((x) => mins(x.time))
  if (!classes.length && !points.length) return ''
  const at = mins(now().slice(11))
  const times = [at, ...points, ...classes.flatMap((x) => [mins(x.time), mins(x.end)])]
  const first = Math.floor(Math.min(...times) / 60) * 60
  const step = Math.max(60, Math.ceil((Math.max(...times) - first) / 300) * 60)
  const end = Math.min(1440, first + 5 * step)
  const start = Math.max(0, end - 5 * step)
  const pos = (m) => (100 * (m - start)) / (end - start)
  const ticks = repeat(6, (i) => {
    const minute = start + ((end - start) * i) / 5
    return (
      '<bdi>' +
      num(
        String(Math.floor(minute / 60)).padStart(2, '0') +
          (minute % 60 ? ':' + String(minute % 60).padStart(2, '0') : ''),
      ) +
      '</bdi>'
    )
  })
  const lanes = []
  const blocks = classes
    .map((x) => {
      let lane = lanes.findIndex((end) => end <= x.time)
      if (lane < 0) lane = lanes.length
      lanes[lane] = x.end
      const a = pos(mins(x.time)),
        b = pos(mins(x.end))
      return (
        '<rect x="' +
        a +
        '%" y="' +
        (lane * 30 + 1) +
        '" width="' +
        (b - a) +
        '%" height="28" rx="4" class="m' +
        tone(x.course) +
        '" fill="currentColor"/>' +
        (b - a >= 8
          ? '<g transform="translate(-8 ' +
            (lane * 30 + 7) +
            ')">' +
            motif(x.course).replace('<svg ', '<svg width="16" height="16" x="' + (a + b) / 2 + '%" ') +
            '</g>'
          : '')
      )
    })
    .join('')
  const height = Math.max(lanes.length, 1) * 30
  const pins = points
    .map(
      (x) =>
        '<rect x="' +
        pos(x) +
        '%" width="3" height="' +
        height +
        '"/><svg x="' +
        pos(x) +
        '%" width="16" height="16" y="7" overflow="visible"><path d="M1 0l8 8-8 8-8-8Z"/></svg>',
    )
    .join('')
  const mark = pos(at)
  return (
    '<div class="ruler" aria-hidden="true"><div class="ticks">' +
    ticks +
    '</div><svg class="railSvg" width="100%" height="' +
    (height + 37) +
    '"><rect width="100%" height="' +
    height +
    '" rx="5" fill="#ffffff25"/>' +
    blocks +
    '<g fill="#ffce74">' +
    pins +
    '<rect x="' +
    mark +
    '%" width="2" height="' +
    (height + 10) +
    '"/><svg x="' +
    Math.min(91, Math.max(9, mark)) +
    '%" y="' +
    (height + 9) +
    '" width="52" height="25" overflow="visible"><rect x="-26" width="52" height="24" rx="5"/><text x="0" y="17" text-anchor="middle" fill="#123e35">' +
    esc(num(now().slice(11))) +
    '</text></svg></g></svg></div>'
  )
}
export const welcome = (message, action) =>
  '<section class="welcome"><img src="/campus.svg" width="240" height="125" alt=""><div><h2>' +
  esc(t(message)) +
  '</h2>' +
  action +
  '</div></section>'
