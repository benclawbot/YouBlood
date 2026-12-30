// Installation remains user-initiated. Browser menus are available even when
// no native prompt is offered, e.g. Safari and a new Chrome session.
export function platform(ua, touchPoints) {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'apple'
  if (/Android/i.test(ua)) return 'android'
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrom|Edg/.test(ua)) return 'safari'
  return 'desktop'
}

const instructions = {
  apple:'In Safari, tap <b>Share</b> and choose <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.',
  android:'Open this page in <b>Chrome</b>. Tap <b>⋮</b>, choose <b>Install and create shortcut</b> or <b>Add to Home screen</b>, then tap <b>Install</b>.',
  safari:'In Safari, open the <b>File</b> menu and choose <b>Add to Dock</b>. Confirm with <b>Add</b>.',
  desktop:'Open this page in Chrome or Edge and select the <b>Install</b> icon in the address bar. You can also find the install option in the browser menu.'
}

export function setupInstall({modal, panel, toast}) {
  const mode = matchMedia('(display-mode: standalone)')
  const device = platform(navigator.userAgent, navigator.maxTouchPoints)
  const controls = document.querySelectorAll('[data-install]')
  const offline = document.querySelector('#offline')
  let promptEvent, installing = false, installed = false
  let cacheMessage = 'Preparing offline access…'
  const standalone = () => installed || mode.matches || navigator.standalone === true
  const dialogOpen = () => panel.open && panel.querySelector('#installCard')

  function refresh() {
    for (const button of controls) {
      button.hidden = standalone()
      button.disabled = installing
    }
    if (!dialogOpen()) return
    if (standalone()) { panel.close(); return }
    panel.querySelector('#promptInstall').hidden = !promptEvent || installing
    panel.querySelector('#manual').hidden = Boolean(promptEvent) || installing
    panel.querySelector('#cacheState').textContent = cacheMessage
  }

  function guide() {
    document.body.classList.remove('open')
    if (standalone()) { toast('YouBlood is already installed.'); return }
    modal('Install YouBlood',
      '<section id="installCard"><div class="appPreview"><img src="/icons/icon-192.png" width="62" height="62" alt=""><div><b>YouBlood</b><span>Music &amp; video</span></div></div>'+
      '<p>Launch the player in its own window. Browse saved playlists and play local files offline. YouTube streaming needs an internet connection.</p>'+
      '<button class="primary" id="promptInstall" hidden>Install YouBlood</button>'+
      '<p id="manual">'+instructions[device]+'</p>'+
      '<p id="cacheState" role="status"></p></section>')
    panel.querySelector('#promptInstall').onclick = offer
    refresh()
  }

  async function offer() {
    if (installing || standalone()) return
    if (!promptEvent) { guide(); return }
    document.body.classList.remove('open')
    const current = promptEvent
    promptEvent = undefined
    installing = true
    refresh()
    try {
      await current.prompt()
      const choice = await current.userChoice
      if (choice.outcome === 'accepted' && dialogOpen()) panel.close()
    } catch {
      guide()
    } finally {
      installing = false
      refresh()
    }
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    promptEvent = e
    refresh()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    promptEvent = undefined
    refresh()
    toast('YouBlood installed')
  })
  mode.addEventListener('change', refresh)
  for (const button of controls) button.addEventListener('click', offer)
  function connection() { offline.hidden = navigator.onLine !== false }
  window.addEventListener('online', connection)
  window.addEventListener('offline', connection)
  connection()
  refresh()

  async function prepare() {
    try {
      if (!window.isSecureContext || !('serviceWorker' in navigator)) throw Error('Unavailable')
      const registration = await navigator.serviceWorker.register('/sw.js', {scope:'/', updateViaCache:'none'})
      const worker = registration.installing
      if (!registration.active && worker) {
        await new Promise((resolve, reject) => {
          function changed() {
            if (worker.state === 'redundant') reject(Error('Install failed'))
            else if (worker.state === 'activated') resolve()
            else return
            worker.removeEventListener('statechange', changed)
          }
          worker.addEventListener('statechange', changed)
          changed()
        })
      }
      await navigator.serviceWorker.ready
      cacheMessage = 'Ready for offline use'
    } catch {
      cacheMessage = 'Offline access is unavailable in this browser.'
    }
    refresh()
  }
  prepare()
  return guide
}
