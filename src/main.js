import '@fontsource-variable/manrope/index.css'
import './style.css'
import {
  createElement,
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  MapPin,
  Clock3,
  Sunset,
  Sun,
  Moon,
  CloudRain,
  CloudSun,
  Play,
  UserRound,
  Globe2,
  ChevronLeft,
  ChevronRight,
  Check,
  Pause,
  Video,
  Eye,
  X,
  SkipForward,
  Footprints,
} from 'lucide'
import { people, portraits } from './actors'
import { prepare, createWalk } from './world'
import { audio } from './sound'
const icons = {
  settings: Settings,
  sound: Volume2,
  mute: VolumeX,
  expand: Maximize,
  shrink: Minimize,
  pin: MapPin,
  time: Clock3,
  sunset: Sunset,
  sun: Sun,
  moon: Moon,
  rain: CloudRain,
  cloud: CloudSun,
  play: Play,
  user: UserRound,
  globe: Globe2,
  left: ChevronLeft,
  right: ChevronRight,
  check: Check,
  pause: Pause,
  view: Video,
  eye: Eye,
  close: X,
  skip: SkipForward,
  run: Footprints,
}
const cities = [
  [
    'New York',
    'United States',
    '6:42 PM',
    'sunset',
    'Golden hour',
    'Brooklyn Bridge',
  ],
  ['Tokyo', 'Japan', '9:15 PM', 'moon', 'Neon night', 'Tokyo Tower'],
  ['Paris', 'France', '7:26 PM', 'sunset', 'Soft sunset', 'Eiffel Tower'],
  [
    'Dubai',
    'United Arab Emirates',
    '5:30 PM',
    'sun',
    'Desert sun',
    'Burj Khalifa',
  ],
  ['London', 'United Kingdom', '4:12 PM', 'rain', 'Light rain', 'Westminster'],
  ['Singapore', 'Singapore', '7:45 PM', 'moon', 'Blue hour', 'Marina Bay'],
]
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  click = (s, f) => ($(s).onclick = f)
const icon = (k) => createElement(icons[k], { 'aria-hidden': 'true' }).outerHTML
all('[data-icon]').forEach((b) => (b.innerHTML = icon(b.dataset.icon)))
let city = 0,
  walk = null,
  busy = false,
  intro = false,
  zen = false,
  dialog = $('dialog'),
  panel = $('#modal')
const prefs = {
  avatar: 0,
  quality: 'Auto',
  sensitivity: 1,
  fly: true,
  first: false,
}
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('roam-settings')))
} catch {}
function save() {
  try {
    localStorage.setItem('roam-settings', JSON.stringify(prefs))
  } catch {}
}
function select(i) {
  city = (i + 6) % 6
  const [name, nation, time, sky, mood] = cities[city]
  const scene = $('#scenery'),
    url = '/art/' + city + '.webp'
  if (scene.lastChild.getAttribute('src') !== url) {
    const img = new Image()
    img.src = url
    img.alt = ''
    img.onload = () => {
      if (url === '/art/' + city + '.webp') {
        scene.append(img)
        setTimeout(() => {
          while (scene.children.length > 2) scene.firstChild.remove()
        }, 700)
      }
    }
  }
  $('h1').textContent = name
  $('#country').textContent = nation
  $('#time').textContent = time
  $('#weather').innerHTML = icon(sky)
  $('#mood').textContent = mood
  $('#details').animate(
    [
      { opacity: 0.4, translate: '0 5px' },
      { opacity: 1, translate: 'none' },
    ],
    { duration: 330 },
  )
  all('.tile').forEach((b, n) =>
    b.setAttribute('aria-pressed', i === n || city === n),
  )
}
$('#cities').innerHTML = cities
  .map(
    ([name], n) =>
      `<button class="tile"><img src="/art/${n}-sm.webp" alt="">${icon('check')}<span>${name}</span></button>`,
  )
  .join('')
all('.tile').forEach((b, i) => (b.onclick = () => select(i)))
select(0)
click('#prev', () => select(city - 1))
click('#next', () => select(city + 1))
function volume() {
  all('.audio').forEach((b) => {
    b.innerHTML = icon(audio.on ? 'sound' : 'mute')
    b.title = audio.on ? 'Mute sound' : 'Turn on sound'
    b.setAttribute('aria-label', b.title)
    b.onclick = () => {
      audio.toggle()
      volume()
    }
  })
}
volume()
if (!document.fullscreenEnabled) $('.fullscreen').hidden = true
click('.fullscreen', () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen(),
)
document.onfullscreenchange = () => {
  $('.fullscreen').innerHTML = icon(
    document.fullscreenElement ? 'shrink' : 'expand',
  )
  $('.fullscreen').ariaLabel = document.fullscreenElement
    ? 'Exit full screen'
    : 'Full screen'
}
let preview
function endPreview() {
  preview?.abort()
  preview = null
}
function modal(title, html) {
  endPreview()
  walk?.pause(true)
  panel.innerHTML = `<h2>${title}</h2>` + html
  if (!dialog.open) dialog.showModal()
}
function close() {
  endPreview()
  dialog.close()
  walk?.pause(false)
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    close()
}
click('#close', close)
click('#character', async () => {
  modal(
    'Choose a character',
    `<div class="gaits" role="group" aria-label="Animation preview"><button aria-pressed="true">Portrait</button><button aria-pressed="false">Walk</button><button aria-pressed="false">Run</button></div><div class="options">${people.map(([name], i) => `<button aria-pressed="${prefs.avatar === i}"><canvas width="260" height="320"></canvas>${name}</button>`).join('')}</div><button class="primary">Confirm</button>`,
  )
  let choice = prefs.avatar
  all('.options button').forEach(
    (b, i) =>
      (b.onclick = () => {
        choice = i
        all('.options button').forEach((c) =>
          c.setAttribute('aria-pressed', b === c),
        )
      }),
  )
  click('#modal .primary', () => {
    prefs.avatar = choice
    save()
    close()
  })
  try {
    preview = new AbortController()
    await portraits(panel, preview.signal)
  } catch (err) {
    console.error(err)
    if (dialog.open && panel.querySelector('.options')) unavailable()
  }
})
function view() {
  $('#viewMode').innerHTML = icon('view') + (prefs.first ? 'FPP' : 'TPP')
  $('#viewMode').title = 'Switch camera (V)'
}
function switchView() {
  prefs.first = !prefs.first
  save()
  view()
}
click('#viewMode', switchView)
view()
function settings() {
  modal(
    'Settings',
    `<label class="row">Graphics quality<select id="quality">${['Auto', 'Low', 'High'].map((q) => `<option ${prefs.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
 <label class="row">Look sensitivity<input id="sensitivity" type="range" min=".3" max="2" step=".1" value="${prefs.sensitivity}"></label>
 <label class="row">First-person view<input type="checkbox" id="first" ${prefs.first ? 'checked' : ''}></label>
 <label class="row">Cinematic intro<input type="checkbox" id="fly" ${prefs.fly ? 'checked' : ''}></label>
 <label class="row">Music & ambience<input type="checkbox" id="sound" ${audio.on ? 'checked' : ''}></label>
 <button class="primary">Done</button>`,
  )
  for (const k of ['quality', 'sensitivity', 'first', 'fly', 'sound'])
    $('#' + k).oninput = (e) => {
      if (k === 'sound') {
        audio.toggle()
        volume()
        return
      }
      prefs[k] =
        e.target.type === 'checkbox'
          ? e.target.checked
          : k === 'sensitivity'
            ? +e.target.value
            : e.target.value
      save()
      view()
      walk?.resize()
    }
  click('#modal .primary', close)
}
all('.settings').forEach((b) => (b.onclick = settings))
function toggleZen() {
  zen = !zen
  $('#hud').hidden = zen
  $('#unhide').hidden = !zen
}
click('#unhide', toggleZen)
function pause() {
  modal(
    cities[city][0],
    `<p>Use WASD or the arrow keys to move. Drag to look around. Hold Shift to run and press Space to jump. On touchscreens, use the joystick and tap the footprints to run.</p>
 <p>V changes view · M opens the map · H hides controls</p>
 <button class="primary" id="resume">Resume walk</button><button class="glass" id="reset">Return to starting point</button><button class="glass" id="exit">Choose another city</button>`,
  )
  click('#resume', close)
  click('#reset', () => {
    walk.reset()
    close()
  })
  click('#exit', leave)
}
click('#pause', pause)
function leave() {
  close()
  walk?.destroy()
  walk = null
  zen = false
  intro = false
  busy = false
  $('#intro').hidden =
    $('#game').hidden =
    $('#hud').hidden =
    $('#unhide').hidden =
      true
  $('#home').hidden = false
}
const routes = [
  [
    ['Broadway', -462, -306, 0.58],
    ['Wall Street', -625, 228, 2.26],
  ],
  [
    ['Roppongi-dori', -1374, -602, 1.08],
    ['Sotobori-dori', -683, -1487, 2.18],
  ],
  [
    ['Avenue Kléber', -312, -967, 0.44],
    ['Champs-Élysées', 553, -1451, 1.9],
  ],
  [
    ['Sheikh Zayed Road', -762, -200, 0.52],
    ['Downtown', 388, -616, 2.1],
  ],
  [
    ['Piccadilly Circus', -710, -1027, 1.65],
    ['Victoria Street', -888, 399, 1.24],
  ],
  [
    ['Raffles Place', -1022, -117, 2.9],
    ['The Esplanade', -539, -628, 1.39],
  ],
]
function map() {
  modal(
    cities[city][0],
    `<canvas id="bigmap" width="900" height="900"></canvas><p>4 km × 4 km · North is up. Tap a street to travel there.</p><div class="routes">${routes[city].map(([name]) => `<button class="glass">${name}</button>`).join('')}</div>`,
  )
  all('.routes button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (walk.teleport(...routes[city][i].slice(1))) close()
      }),
  )
  const c = $('#bigmap')
  walk.drawMap(c, true)
  c.onclick = (e) => {
    const r = c.getBoundingClientRect()
    if (
      walk.teleport(
        ((e.clientX - r.left) / r.width) * 4000 - 2000,
        ((e.clientY - r.top) / r.height) * 4000 - 2000,
      )
    )
      close()
    else $('#modal p').textContent = 'Choose a spot on land closer to a street.'
  }
}
click('#map', map)
function finish() {
  if (!walk) return
  intro = false
  $('#intro').hidden = true
  $('#hud').hidden = false
  $('#tips').style.opacity = 1
  const current = walk
  setTimeout(() => {
    if (current === walk) $('#tips').style.opacity = 0
  }, 10000)
}
click('#skip', () => walk?.skip())
function unavailable() {
  leave()
  modal(
    '3D graphics unavailable',
    '<p>Roamlight needs WebGL 2. Enable hardware acceleration or open the game in a compatible browser.</p>',
  )
}
async function start() {
  if (busy || walk) return
  busy = true
  const button = $('#start'),
    old = button.innerHTML
  button.innerHTML = 'Loading city…'
  button.disabled = true
  const id = city
  try {
    if (!$('#view').getContext('webgl2', { antialias: true, alpha: false }))
      return unavailable()
    const [res] = await Promise.all([
      fetch('/maps/' + id + '.bin'),
      prepare(id, (n) => {
        button.textContent = 'Loading ' + n + '%'
      }),
    ])
    if (!res.ok) throw Error('Map did not load')
    const data = await new Response(
      res.body.pipeThrough(new DecompressionStream('gzip')),
    ).json()
    if (city !== id || dialog.open) return
    $('#game').hidden = false
    $('#home').hidden = true
    intro = true
    $('#intro').hidden = !prefs.fly
    $('#introText').textContent = cities[id][0]
    $('#location b').textContent = cities[id][0]
    $('#location small').textContent = cities[id][5]
    walk = createWalk(data, id, prefs, finish, audio)
  } catch (e) {
    console.error(e)
    leave()
    modal(
      'Couldn’t open this city',
      '<p>Check your connection and try again in a current browser.</p>',
    )
  } finally {
    busy = false
    button.disabled = false
    button.innerHTML = old
  }
}
click('#start', start)
window.addEventListener('keydown', (e) => {
  if (dialog.open || busy || e.repeat) return
  const k = e.key.toLowerCase()
  if (!walk) {
    if (k === 'arrowleft' || k === 'arrowright') {
      e.preventDefault()
      select(city + (k === 'arrowleft' ? -1 : 1))
    }
    if (k === 'enter' && document.activeElement === document.body) start()
  } else if (intro) {
    if (['escape', ' ', 'enter'].includes(k)) walk.skip()
  } else if (k === 'escape') {
    e.preventDefault()
    pause()
  } else if (k === 'v') switchView()
  else if (k === 'm') map()
  else if (k === 'h') toggleZen()
  else if (k === ' ') e.preventDefault()
})
window.addEventListener('resize', () => walk?.resize())
document.addEventListener('visibilitychange', () => {
  if (document.hidden && walk && !intro && !dialog.open) pause()
  audio.visibility()
})
