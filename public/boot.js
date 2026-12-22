// Independent of the module tree. Preserve the requested hash on retry.
const splash = document.querySelector('#boot')
splash.querySelector('a').href = location.href
function showFailure() {
  if (splash.isConnected)
    splash.querySelector('p').textContent =
      'The board could not load. Check your connection and retry. · بارگذاری انجام نشد. اتصال خود را بررسی کنید.'
}
window.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLScriptElement || e instanceof ErrorEvent) showFailure()
  },
  true,
)
setTimeout(showFailure, 12000)
splash.querySelector('a').addEventListener('click', (event) => {
  event.preventDefault()
  location.reload()
})
