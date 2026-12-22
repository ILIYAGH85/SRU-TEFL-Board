// Outside the cached shell so older installations can reach the update path.
async function updateCalendar() {
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    await registration.update()
    const worker = registration.installing || registration.waiting || registration.active
    if (!worker) throw new Error('No worker')
    await new Promise((resolve, reject) => {
      function check() {
        if (worker.state === 'activated') resolve(true)
        if (worker.state === 'redundant') reject(new Error('Update failed'))
      }
      worker.addEventListener('statechange', check)
      check()
    })
  }
  location.replace('/#Calendar')
}
function failed() {
  document.querySelector('[role=status]').textContent =
    'Could not verify the update. Check your connection and reload to retry.'
}
const timeout = setTimeout(failed, 15000)
updateCalendar()
  .catch(failed)
  .finally(() => clearTimeout(timeout))
