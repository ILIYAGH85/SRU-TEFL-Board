import { tone, motif } from './almanac.js'
import { esc, cal, num, t, state as s } from './ui.js'
import { span, format, today, clock } from './domain.js'
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
const hourLabel = (h) => num(String(h).padStart(2, '0') + ':00')
export function collisionLanes(items) {
  const ends = []
  return items.map((item) => {
    let lane = ends.findIndex((end) => end <= item.time)
    if (lane < 0) lane = ends.length
    ends[lane] = item.end
    return { item, lane }
  })
}
export function weekGrid(start, events) {
  const timed = events.filter((x) => x.time && x.end)
  if (!timed.length) return ''
  const days = span(start, 7)
  const first = Math.min(...timed.map((x) => Math.floor(minutes(x.time) / 60)))
  const last = Math.max(...timed.map((x) => Math.ceil(minutes(x.end) / 60)))
  const mark = (m) => 2 + m - first * 60
  let cells = ''
  for (let h = first; h <= last; h++)
    cells += '<bdi data-track="' + mark(h * 60) + '" data-lane="1">' + hourLabel(h) + '</bdi>'
  let col = 2
  for (const day of days) {
    const placed = collisionLanes(timed.filter((x) => x.date === day))
    const count = Math.max(1, ...placed.map((x) => x.lane + 1))
    const lane = col + ' / span ' + count
    cells +=
      '<strong ' +
      (day === today() ? 'aria-current="date" ' : '') +
      'data-track="1" data-lane="' +
      lane +
      '">' +
      num(format(day, cal(), s.lang, 'latn', { weekday: 'short', day: 'numeric', month: 'short' })) +
      '</strong><div class="tracks" data-track="2 / ' +
      mark(last * 60) +
      '" data-lane="' +
      lane +
      '"></div>'
    for (const { item: x, lane: i } of placed) {
      const track = mark(minutes(x.time)) + ' / ' + mark(minutes(x.end))
      cells +=
        '<a class="period m' +
        tone(x.course) +
        ' ' +
        (x.state === 'Cancelled' ? 'struck' : x.state === 'Uncertain' ? 'pending' : '') +
        '" data-track="' +
        track +
        '" data-lane="' +
        (col + i) +
        '" href="#record/' +
        esc(x.claimId || x.id) +
        '">' +
        motif(x.course) +
        '<bdi>' +
        num(x.time) +
        '</bdi> ' +
        esc(x.title) +
        '<small>' +
        t(x.state || 'Scheduled') +
        '</small></a>'
    }
    const time = clock().slice(11, 16)
    const m = minutes(time)
    if (day === today() && m >= first * 60 && m < last * 60)
      cells +=
        '<span class="timeLine" data-track="' +
        mark(m) +
        '" data-lane="' +
        lane +
        '"><span class="srOnly">' +
        t('Now') +
        ' · ' +
        num(time) +
        '</span></span>'
    col += count
  }
  return (
    '<div class="weekScroll" tabindex="0" role="region" aria-label="' +
    t('Timetable') +
    '"><div class="proportional">' +
    cells +
    '</div></div>'
  )
}
