// Put numeric grid coordinates into the local presentation stylesheet. Never
// interpolate record text or inject style attributes under the strict CSP.
let gridRules = 0
export function alignWeek() {
  const sheet = document.querySelector('link[href="/almanac.css"]')?.sheet
  if (!sheet) return
  while (gridRules > 0) {
    sheet.deleteRule(sheet.cssRules.length - 1)
    gridRules--
  }
  for (const el of document.querySelectorAll('.proportional [data-track]')) {
    const { track, lane } = el.dataset
    const valid = /^\d+( \/ (span )?\d+)?$/
    if (!valid.test(track) || !valid.test(lane)) continue
    const cls = 'coord' + gridRules++
    for (const old of [...el.classList]) if (/^coord[0-9]+$/.test(old)) el.classList.remove(old)
    el.classList.add(cls)
    sheet.insertRule(
      '.proportional .' + cls + '{grid-row:' + track + ';grid-column:' + lane + '}',
      sheet.cssRules.length,
    )
  }
}
export function swipeDay(move) {
  let start
  const root = document.querySelector('main')
  root.addEventListener(
    'touchstart',
    (e) => {
      start =
        e.touches.length === 1 && e.target.closest('.weekAgenda,.daySelector') ? e.touches[0] : null
    },
    { passive: true },
  )
  root.addEventListener(
    'touchend',
    (e) => {
      if (!start) return
      const x = e.changedTouches[0].clientX - start.clientX,
        y = e.changedTouches[0].clientY - start.clientY
      start = null
      if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y))
        move(Math.sign(x) * (document.documentElement.dir === 'rtl' ? 1 : -1))
    },
    { passive: true },
  )
  root.addEventListener('touchcancel', () => {
    start = null
  })
}
