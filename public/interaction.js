// A single highlighted surface is animated between selected controls. All text and
// pointer targets remain on the stationary elements. The old velocity survives reversal.
const springs = new Map()
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let losses = 0,
  until = 0
export function enhanceSelection() {
  const root = document.documentElement
  for (const selector of ['.workTabs', '.switcher', '.bottom', '.tabs']) {
    const previous = springs.get(selector)
    if (previous) cancelAnimationFrame(previous.frame)
    springs.delete(selector)
    const selected = document.querySelector(
      selector + ' :is([aria-pressed=true],[aria-current=page],.selected)',
    )
    if (
      !selected ||
      !selected.offsetWidth ||
      previous?.page !== location.pathname ||
      reduce.matches ||
      root.classList.contains('still') ||
      document.hidden ||
      performance.now() < until
    ) {
      if (selected)
        springs.set(selector, {
          x: selected.getBoundingClientRect().left,
          v: 0,
          page: location.pathname,
        })
      continue
    }
    const target = selected.getBoundingClientRect().left
    if (Math.abs(previous.x - target) < 1) {
      springs.set(selector, { x: target, v: 0, page: location.pathname })
      continue
    }
    const el = document.createElement('i')
    el.className = 'capsule'
    el.setAttribute('aria-hidden', 'true')
    selected.prepend(el)
    const state = { x: previous.x, v: previous.v, page: location.pathname, frame: 0 }
    springs.set(selector, state)
    let start = performance.now(),
      last = start
    function step(time) {
      const dt = Math.max(0.001, Math.min(0.032, (time - last) / 1000))
      losses = time - last > 44 ? losses + 1 : Math.max(0, losses - 1)
      if (losses > 4) {
        until = time + 30000
        losses = 0
      }
      last = time
      state.v += (320 * (target - state.x) - 32 * state.v) * dt
      state.x += state.v * dt
      if (
        time - start > 340 ||
        time < until ||
        document.hidden ||
        reduce.matches ||
        !el.isConnected ||
        root.classList.contains('still')
      ) {
        el.remove()
        state.x = target
        state.v = 0
        return
      }
      el.style.transform =
        'translateX(' +
        (state.x - target) +
        'px) scaleX(' +
        (1 + Math.min(0.09, Math.abs(state.v) / 12000)) +
        ')'
      state.frame = requestAnimationFrame(step)
    }
    step(start)
  }
}
export function alignWeek() {
  const grid = document.querySelector('.proportional')
  if (!grid) return
  grid.querySelectorAll('[data-track]').forEach((el) => {
    el.style.gridRow = el.dataset.track
    el.style.gridColumn = el.dataset.lane
  })
}
