import { initScene } from './scene'
import { names, shelf, description, exhibits, num } from './data'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const panel = $('#panel'),
  journey = $('#journey'),
  chapter = $('#chapter'),
  pin = $('#pin'),
  canvas = $('#scene'),
  overlay = $('#book-overlay')
let reduced = matchMedia('(prefers-reduced-motion:reduce)').matches,
  paused = reduced
if (location.search.includes('still')) paused = true
let state = {
  id: '',
  p: 0,
  t: 0,
  rot: 0,
  tilt: 0,
  value: 0.5,
  selection: 0,
  station: '',
  launch: 0,
  hover: '',
}
let render,
  progress = 0,
  dirty = true,
  lastTime = 0,
  active = '',
  drag,
  book = '',
  opener,
  timer,
  travelling = false
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
let theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
function applyTheme(mode, persist = false) {
  theme = mode === 'dark' ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  const meta = $('meta[name="theme-color"]')
  if (meta) meta.content = theme === 'light' ? '#ECEAE4' : '#111311'
  const btn = $('#theme-toggle')
  if (btn) {
    btn.setAttribute('aria-pressed', String(theme === 'dark'))
    btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark Carbon theme' : 'Switch to light Studio theme')
    btn.title = theme === 'light' ? 'Dark mode (Carbon)' : 'Light mode (Studio)'
  }
  if (persist) {
    try {
      localStorage.setItem('stem.theme', theme)
    } catch {}
  }
  render?.setTheme?.(theme)
  dispatchEvent(new CustomEvent('stem-theme-change', { detail: theme }))
  dirty = true
}
applyTheme(theme, false)
let buttons = {}
for (let key of ['events', 'station:stem', ...shelf]) {
  const el = document.createElement('button')
  el.hidden = true
  buttons[key] = el
  const isStation = key === 'events' || key === 'station:stem'
  const routeKey = key === 'station:stem' ? 'stem' : key
  if (isStation) el.dataset.station = routeKey
  else el.dataset.book = routeKey
  el.setAttribute(
    'aria-label',
    (!isStation ? 'Volume ' + num(shelf.indexOf(routeKey) + 1) + ' · ' : '') + names[routeKey],
  )
  el.title = names[routeKey]
  el.onpointerenter = el.onfocus = () => {
    state.hover = key
    dirty = true
  }
  el.onpointerleave = el.onblur = () => {
    state.hover = ''
    dirty = true
  }
  $('#targets').append(el)
}
function place(key, x, y, w, h) {
  const el = buttons[key]
  el.hidden = x == null
  if (!el.hidden)
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
}
const stops = { home: 0, mission: 0.24, lab: 0.56, library: 0.963 }
const domains = [
  ['stem/science', 'Science'],
  ['stem/technology', 'Technology'],
  ['stem/engineering', 'Engineering'],
  ['stem/mathematics', 'Mathematics'],
]
$('#domains').innerHTML = domains
  .map(([routeKey, lbl]) => '<button data-page="' + routeKey + '">' + lbl + ' ↗</button>')
  .join('')
function steps(p) {
  let stage = p < 0.12 ? 'home' : p < 0.42 ? 'mission' : p < 0.76 ? 'lab' : 'library'
  let i = clamp(Math.floor((p - 0.12) / 0.075), 0, 3)
  if (stage !== active) {
    active = stage
    arrange(stage)
    all('.stop').forEach((el, j) => {
      const show = Object.keys(stops)[j] === stage
      el.inert = !show
      gsap.to(el, {
        autoAlpha: show ? 1 : 0,
        marginTop: show ? 0 : -20,
        duration: paused ? 0 : 0.28,
        delay: show && !paused ? 0.19 : 0,
        overwrite: true,
      })
    })
    all('nav button').forEach((el) =>
      el.classList.toggle('active', el.dataset.to === (stage === 'mission' ? 'home' : stage)),
    )
  }
  all('#domains button').forEach((el, j) => el.classList.toggle('active', j === i))
  $('#caption span').textContent =
    stage === 'home'
      ? 'Fig. 01   /   SE-01 Microprocessor'
      : stage === 'mission'
        ? p < 0.2
          ? '01a   /   Surface & pin array'
          : p < 0.34
            ? '01b   /   Exploded architecture'
            : '01c   /   Reassembly'
        : stage === 'lab'
          ? '02   /   Workstations'
          : '03   /   Select a spine'
  $('.room').style.transform = 'translateY(' + (4 - 8 * p) + '%) scale(' + (1 + p * 0.14) + ')'
}
function read() {
  if (state.id) {
    chapterScroll()
    dirty = true
    return
  }
  const maxHome = Math.max(1, $('#highlights').offsetTop - pin.offsetHeight)
  progress = clamp(scrollY / maxHome)
  const sp = $('#scroll-progress')
  if (sp) {
    const docMax = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    sp.style.transform = 'scaleX(' + clamp(scrollY / docMax) + ')'
  }
  steps(progress)
  dirty = true
  $('header').classList.toggle(
    'solid',
    scrollY > $('#highlights').offsetTop - pin.offsetHeight * 0.93,
  )
}
function frame(now) {
  const dt = Math.min(0.16, (now - lastTime) / 1000)
  lastTime = now
  if (!paused) state.t += dt
  if (!state.id && state.p !== progress) {
    state.p =
      paused || Math.abs(progress - state.p) < 0.0005
        ? progress
        : state.p + (progress - state.p) * (1 - Math.exp(-dt * 15))
    dirty = true
  }
  if (
    render &&
    state.id !== 'gallery' &&
    (!slow || now - lastDraw > 110) &&
    (!paused || dirty) &&
    !document.hidden &&
    !panel.open &&
    !book &&
    (state.id || scrollY < $('#highlights').offsetTop)
  ) {
    lastDraw = now
    render(state)
    dirty = false
  }
  requestAnimationFrame(frame)
}
import { content, highlights, bulletin, photos } from './content'
import { mount, viewer } from './interact'
import { start, cfg, store } from './cloud'
import { renderEventsHTML, mountEventEngine, destroyEventEngine } from './eventEngine'
import { renderAboutHTML, mountAboutTeam, destroyAboutTeam } from './aboutTeam'
import { renderEditHTML, mountEchelonEdit, destroyEchelonEdit } from './echelonEdit'
import { renderShowcaseHTML, mountShowcaseHub, destroyShowcaseHub } from './showcaseHub'
import { renderStemUniverseHTML, mountStemUniverse, destroyStemUniverse } from './stemUniverse'
import { renderContactHTML, mountContactPage, destroyContactPage } from './contactPage'
import { renderAdminHTML, mountAdminStudio, destroyAdminStudio } from './adminStudio'
import {
  initInlineEditor,
  syncInlineEditor,
  getSiteOverride,
  showInlineControls,
} from './inlineEditor'
let slow = false,
  lastDraw = 0,
  manual = false,
  flat = false,
  toast,
  loc = '',
  origin = '',
  savedY = 0

const label = (id) =>
  shelf.includes(id)
    ? 'Volume ' + num(shelf.indexOf(id) + 1)
    : id === 'admin'
      ? 'Management'
      : 'Lab station ' + (id === 'stem' ? '02' : '01')
function notice(msg) {
  clearTimeout(toast)
  $('#notice').textContent = msg
  toast = setTimeout(() => ($('#notice').textContent = ''), 4100)
}
function ping() {}
function pop(html, cls = 'index') {
  panel.className = cls
  panel.onkeydown = null
  panel.innerHTML =
    '<div class="top"><small>STEM Echelon / ' +
    cls +
    '</small><button class="line" id="close">Close ×</button></div>' +
    html
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
panel.onclose = () => {
  dirty = true
}
function index() {
  const keys = ['home', 'lab', 'events', 'library', ...shelf, 'admin']
  const labelFor = (k) => names[k] || { home: 'Overview', lab: 'The Lab', library: 'Library', admin: 'Admin Studio' }[k] || k
  pop(
    '<label class="idx-search"><input id="find" type="search" placeholder="Find a section…" aria-label="Find a section" autocomplete="off"></label>' +
      '<div class="directory" role="list">' +
      keys
        .map((k) => {
          const isBook = shelf.includes(k)
          const attr = k in stops ? 'data-to' : isBook ? 'data-book' : 'data-page'
          const marker = isBook ? num(shelf.indexOf(k) + 1) : '↗'
          return (
            '<button type="button" role="listitem" ' +
            attr +
            '="' +
            k +
            '">' +
            '<span class="idx-num">' +
            marker +
            '</span>' +
            '<span class="idx-title">' +
            labelFor(k) +
            '</span>' +
            '<span class="idx-arrow" aria-hidden="true">→</span>' +
            '</button>'
          )
        })
        .join('') +
      '</div><p id="none" class="idx-empty" hidden>No matching pages found.</p>',
  )
  $('#find').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase()
    all('.directory button').forEach(
      (b) => (b.hidden = q ? !b.textContent.toLowerCase().includes(q) : false),
    )
    $('#none').hidden = !!$('.directory button:not([hidden])')
  }
  if (innerWidth > 720) $('#find').focus()
}
function shut() {
  clearTimeout(timer)
  if (!book) return
  book = ''
  overlay.className = 'book-overlay'
  overlay.setAttribute('aria-hidden', 'true')
  document.body.classList.remove('has-overlay')
  journey.inert = chapter.inert = $('header').inert = false
  opener?.focus({ preventScroll: true })
  dirty = true
}
function unfold(id) {
  if (book || travelling) return
  opener = document.activeElement
  book = id
  const serial = num(shelf.indexOf(id) + 1)
  $('#cover-number').textContent = 'Volume ' + serial
  $('#reverse-number').textContent = serial
  $('#cover-title').textContent =
    $('#reverse-title').textContent =
    $('#portal-name').textContent =
      names[id]
  $('#reverse-description').textContent = description[id]
  $('#overlay-instruction span:nth-child(2)').textContent = 'Volume ' + serial
  overlay.classList.add('is-visible')
  overlay.setAttribute('aria-hidden', 'false')
  document.body.classList.add('has-overlay')
  journey.inert = chapter.inert = $('header').inert = true
  let rect = buttons[id].getBoundingClientRect()
  if (!paused)
    gsap.fromTo(
      '.book-spread',
      {
        x: rect.width ? rect.x - innerWidth * 0.64 : 0,
        y: rect.width ? rect.y - innerHeight * 0.36 : 55,
        scale: 0.32,
        rotationY: -74,
      },
      { x: 0, y: 0, scale: 1, rotationY: 0, duration: 0.63, ease: 'power3.out', overwrite: true },
    )
  $('#overlay-close').focus({ preventScroll: true })
  timer = setTimeout(
    () => {
      overlay.classList.add('is-unfolded')
      $('#portal').focus({ preventScroll: true })
      ping(340)
    },
    paused ? 0 : 500,
  )
}
function enter() {
  if (!book || overlay.classList.contains('is-entering')) return
  clearTimeout(timer)
  overlay.classList.add('is-entering')
  timer = setTimeout(
    () => {
      let k = book
      shut()
      route(k)
    },
    paused ? 0 : 560,
  )
}
function motion() {
  document.body.classList.toggle('paused', paused)
  all('#motion,#rest').forEach((el) => {
    el.textContent = paused ? 'Play' : 'II'
    el.title = paused ? 'Resume motion' : 'Pause motion'
    el.setAttribute('aria-label', el.title)
  })
}
function updateHome() {
  const escText = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const homeOv = getSiteOverride('site-home')
  if (homeOv) {
    const h1 = $('#welcome h1')
    const p = $('#welcome p')
    const micro = $('#welcome .micro')
    const cta = $('#welcome .prime')
    if (h1 && homeOv.headline) h1.textContent = homeOv.headline
    if (p && homeOv.intro) p.textContent = homeOv.intro
    if (micro && homeOv.featuredMessage) micro.innerHTML = '<i></i> ' + escText(homeOv.featuredMessage)
    if (cta && homeOv.ctaLabel) cta.textContent = homeOv.ctaLabel
  }
  const labOv = getSiteOverride('site-lab')
  if (labOv?.featuredNote) {
    const lp = $('#lab p')
    if (lp) lp.textContent = labOv.featuredNote
  }
  const libOv = getSiteOverride('site-library')
  if (libOv?.intro) {
    const libp = $('#library p')
    if (libp) libp.textContent = libOv.intro
  }

  // Inject permission-gated inline Edit pills on Home / Lab / Library when Edit Mode is ON
  const attachSitePill = (sel, docId, label, mod) => {
    const host = $(sel)
    if (!host) return
    host.querySelector('.ie-site-pill')?.remove()
    if (!showInlineControls(mod, 'edit')) return
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'ie-mini-btn ie-site-pill'
    b.dataset.ieEditSite = docId
    b.textContent = label
    host.appendChild(b)
  }
  attachSitePill('#welcome', 'site-home', 'Edit Homepage Copy', 'homepage')
  attachSitePill('#lab', 'site-lab', 'Edit Lab Copy', 'clubInfo')
  attachSitePill('#library', 'site-library', 'Edit Library Copy', 'clubInfo')

  $('#highlights').innerHTML = highlights()
  let a = bulletin()
  $('#bulletin').textContent = a[0]
  state.message = a.length > 1 ? a[0] : ''
  dirty = true
  document.body.classList.toggle('preview', !cfg && !!store.records.length)
}
function seconds() {
  const t = Date.now()
  all('[data-clock]').forEach((el) => {
    let s = Math.floor((+el.dataset.clock - t) / 1000)
    el.textContent =
      s < 0
        ? 'Date passed'
        : Math.floor(s / 86400) +
          'd ' +
          num(Math.floor(s / 3600) % 24) +
          'h ' +
          num(Math.floor(s / 60) % 60) +
          'm ' +
          num(s % 60) +
          's remaining'
  })
}
setInterval(seconds, 1000)
setInterval(() => {
  if (!paused) {
    let a = bulletin()
    let k = Math.floor(Date.now() / 5800) % a.length
    $('#bulletin').textContent = a[k]
    state.message = k < a.length - 1 ? a[k] : ''
  }
}, 5800)
const defaultDial = {
  science: 3 / 7,
  engineering: 0.1,
  edit: 0.1,
  mathematics: 0.4,
  technology: 1,
  practice: 3 / 7,
  blogs: 0,
  explore: 0,
  gallery: 0,
  events: new Date().getMonth() / 11,
  opportunities: new Date().getMonth() / 11,
}
function dial(v) {
  let k = state.id
  if (k === 'technology') v = Math.round(v)
  state.value = v
  dirty = true
  $('#dial').value = v
  let L = 0.25 + v * 1.75,
    K = 2 + 5 * v
  $('#reading').textContent =
    {
      science: L.toFixed(2) + ' m  /  T ≈ ' + (Math.PI * 2 * Math.sqrt(L / 9.81)).toFixed(2) + ' s',
      mathematics: 'k = ' + K.toFixed(2) + '  /  λ = ' + ((Math.PI * 2) / K).toFixed(2),
      technology: v ? '1 · LED on' : '0 · LED off',
      engineering: Math.round(v * 100) + '% assembled',
      blogs: Math.round(360 * v) + '°',
      practice: 'Index ' + Math.round(v * 7),
    }[k] || Math.round(v * 100) + '%'
  if (k === 'technology') $('#logic').textContent = 'input = ' + v + '\nLED = ' + (v ? 'HIGH' : 'LOW')
  if (['projects', 'admin'].includes(k)) state.rot = (v - 0.5) * Math.PI * 2
  if (k === 'gallery') {
    let prints = all('.print'),
      n = Math.round(v * (prints.length - 1))
    $('#reading').textContent = num(n + 1) + ' / ' + num(prints.length)
    prints.forEach((el, i) => {
      const j = i - n
      el.style.transform =
        'translateX(' +
        j * 63 +
        '%) translateZ(' +
        -Math.abs(j) * 170 +
        'px) rotateY(' +
        -j * 38 +
        'deg)'
      el.style.opacity = j === 0 ? '1' : Math.abs(j) === 1 ? '.42' : '0'
      el.tabIndex = j === 0 ? 0 : -1
      el.style.pointerEvents = j === 0 ? 'auto' : 'none'
    })
  }
  if (k === 'events' || k === 'opportunities') {
    state.value = Math.round(v * 11) / 12
    $('#reading').textContent = new Date(2026, Math.round(v * 11), 1).toLocaleString('en', {
      month: 'long',
    })
  }
  if (k === 'explore') {
    state.selection = Math.round(v * 3)
    $('#reading').textContent = ['Projects', 'Blogs', 'Resources', 'Opportunities'][state.selection]
  }
}
function chapterScroll() {
  if (state.id === 'events' || state.id === 'about' || state.id === 'edit' || state.id === 'showcase' || state.id === 'stem' || state.id === 'contact' || state.id === 'admin') return
  const s = (state.scroll = clamp(
    scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight),
  ))
  $('#progress').style.transform = 'scaleX(' + s + ')'
}
function destroyAllChapters() {
  destroyEventEngine()
  destroyAboutTeam()
  destroyEchelonEdit()
  destroyShowcaseHub()
  destroyStemUniverse()
  destroyContactPage()
  destroyAdminStudio()
}
function page(id, sub = '') {
  destroyAllChapters()
  state.id = id
  manual = false
  state.selection = state.rot = state.tilt = state.scroll = 0
  if (id === 'events') {
    chapter.innerHTML = renderEventsHTML()
    mountEventEngine()
    return
  }
  if (id === 'about') {
    chapter.innerHTML = renderAboutHTML()
    mountAboutTeam()
    return
  }
  if (id === 'edit') {
    chapter.innerHTML = renderEditHTML()
    mountEchelonEdit()
    return
  }
  if (id === 'showcase') {
    chapter.innerHTML = renderShowcaseHTML()
    mountShowcaseHub(sub || 'projects')
    return
  }
  if (id === 'stem') {
    chapter.innerHTML = renderStemUniverseHTML(sub || 'science')
    mountStemUniverse(sub || 'science')
    return
  }
  if (id === 'contact') {
    chapter.innerHTML = renderContactHTML()
    mountContactPage()
    return
  }
  if (id === 'admin') {
    chapter.innerHTML = renderAdminHTML()
    mountAdminStudio()
    return
  }
  let i = shelf.indexOf(id),
    next = i >= 0 ? shelf[(i + 1) % shelf.length] : 'events'
  let title =
    {
      science: 'Length',
      technology: 'Switch',
      blogs: 'Phase',
      engineering: 'Assembly',
      mathematics: 'Wave number',
      edit: 'Cover',
      practice: 'Array position',
      resources: 'Drawer',
      about: 'Assembly',
      admin: 'Rotate',
      projects: 'Rotate',
      events: 'Month',
      opportunities: 'Month',
    }[id] || 'Explore'
  chapter.innerHTML = `<div id="progress"></div><div class="spread"><div class="intro"><div class="pair"><button class="back" data-back>← Return</button><small>${label(id)}</small></div><h1 tabindex="-1">${names[id]}</h1><p>${description[id]}</p></div>
 <aside><div class="pair"><small>${exhibits[id]}</small><button id="rest">II</button></div><div id="view"></div><div class="control"><div class="pair"><label for="dial">${title}</label><output id="reading"></output></div><input type="range" id="dial" min="0" max="1" step="${id === 'technology' ? 1 : 0.001}"></div></aside>
 <div class="copy">${content(id)}<div class="row end"><button data-back class="line">← Return</button><button class="prime" data-page="${next}">${names[next]} →</button></div></div></div>`
  $('#view').append(canvas)
  if (id === 'gallery') {
    $('#view').className = 'prints'
    $('#view').insertAdjacentHTML(
      'beforeend',
      photos()
        .map(
          ([url], i) =>
            '<button class="print" aria-label="Enlarge print ' +
            (i + 1) +
            '" data-slide="' +
            i +
            '"><img src="' +
            url +
            '" alt=""></button>',
        )
        .join(''),
    )
  } else if (flat) $('#view').classList.add('orb')
  $('#dial').oninput = (e) => {
    manual = true
    dial(+$('#dial').value)
  }
  dial(defaultDial[id] ?? 0.5)
  motion()
  seconds()
  mount(id, {
    refresh,
    pop,
    notice,
    dial,
    select: (i, month) => {
      if (id === 'explore') dial(Math.min(3, i) / 3)
      else if (['events', 'opportunities'].includes(id)) {
        if (Number.isFinite(month)) dial(month / 11)
      } else state.selection = i
      dirty = true
    },
    animate: (el) => {
      if (!paused)
        gsap.fromTo(
          el,
          { textContent: 0 },
          { textContent: +el.dataset.stat, duration: 0.8, snap: { textContent: 1 } },
        )
    },
  })
}
let reveals = []
function reveal() {
  reveals.forEach((t) => {
    t.scrollTrigger?.kill()
    t.kill()
  })
  reveals = []
  if (paused || !state.id) return
  all('.copy > *, .intro, aside').forEach((el, i) => {
    let t = gsap.fromTo(
      el,
      {
        opacity: 0.12,
        y: el.matches('.issue,.photo') ? 48 : 22,
        rotationX: el.matches('details,.photo,.issue') ? 12 : 0,
      },
      {
        y: 0,
        opacity: 1,
        rotationX: 0,
        ease: 'power2.out',
        duration: 0.55,
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 99%', once: true },
      },
    )
    reveals.push(t)
    if (el.matches('.photo'))
      reveals.push(
        gsap.fromTo(
          el.querySelector('img'),
          { yPercent: -5, scale: 1.12 },
          {
            yPercent: 5,
            scale: 1.12,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.22 },
          },
        ),
      )
  })
}
function refresh() {
  updateHome()
  syncInlineEditor(state.id || 'home')
  if (state.id && !$('#feedback textarea')?.value) {
    let y = scrollY
    page(state.id)
    scrollTo(0, y)
    read()
    reveal()
  }
}
function destination(key) {
  return key === 'highlights'
    ? $('#highlights').offsetTop - 60
    : (stops[key] || 0) * ($('#highlights').offsetTop - pin.offsetHeight)
}
function parseRouteKey(raw) {
  const clean = String(raw || '').replace(/^#\/?/, '').trim()
  const [head, sub = ''] = clean.split('/')
  const legacy = {
    community: 'about',
    explore: 'about',
    blogs: 'edit',
    opportunities: 'contact',
    gallery: 'showcase/achievements',
    resources: 'stem/science',
    practice: 'stem/technology',
    science: 'stem/science',
    technology: 'stem/technology',
    engineering: 'stem/engineering',
    mathematics: 'stem/mathematics',
    projects: 'showcase/projects',
    achievements: 'showcase/achievements',
  }
  if (legacy[head]) {
    const [lh, ls = ''] = legacy[head].split('/')
    return { id: lh, sub: ls }
  }
  if (Object.hasOwn(description, head) || Object.hasOwn(stops, head) || head === 'highlights') {
    return { id: head, sub }
  }
  return { id: 'home', sub: '' }
}
function switchTo(k, y) {
  const parsed = parseRouteKey(k)
  const id = Object.hasOwn(description, parsed.id) ? parsed.id : ''
  const sub = parsed.sub || ''
  loc = id && sub ? id + '/' + sub : id || parsed.id
  journey.hidden = !!id
  chapter.hidden = !id
  document.body.classList.toggle('in-chapter', !!id)
  state.id = id
  $('header').classList.toggle('solid', !!id)
  state.launch = state.rot = state.tilt = 0
  state.station = state.hover = ''
  if (id) {
    all('nav button').forEach((el) => el.classList.toggle('active', el.dataset.page === id))
    page(id, sub)
    scrollTo(0, y || 0)
    $('#chapter h1')?.focus({ preventScroll: true })
  } else {
    destroyAllChapters()
    pin.insertBefore(canvas, $('.mist'))
    chapter.innerHTML = ''
    active = ''
    scrollTo(0, y ?? destination(parsed.id))
    read()
    state.p = progress
  }
  syncInlineEditor(id || parsed.id || 'home')
  document.title = (id ? names[id] + ' · ' : '') + 'STEM Echelon'
  read()
  reveal()
  dirty = true
}
function route(k, y, historyMove = false, instant = false) {
  if (travelling && !historyMove) return
  if (panel.open) panel.close()
  if (book) shut()
  if (!historyMove) {
    history.replaceState({ k: loc, y: scrollY, origin, savedY }, '')
    if (!state.id && Object.hasOwn(description, k)) {
      origin = active
      savedY = scrollY
    }
    history.pushState({ k, y, origin, savedY }, '', '#/' + k)
  }
  if (!state.id && !Object.hasOwn(description, k) && !historyMove) {
    loc = k
    scrollTo({ top: y ?? destination(k), behavior: paused || instant ? 'instant' : 'smooth' })
    return
  }
  gsap.killTweensOf('#curtain')
  if (paused || instant || historyMove) {
    gsap.set('#curtain', { yPercent: 0, y: '102%' })
    travelling = false
    switchTo(k, y)
    return
  }
  travelling = true
  gsap.fromTo(
    '#curtain',
    { y: '102%' },
    {
      y: '0%',
      duration: 0.28,
      ease: 'power2.in',
      onComplete: () => {
        switchTo(k, y)
        travelling = false
        gsap.to('#curtain', { y: '-102%', duration: 0.43, ease: 'power2.out' })
      },
    },
  )
}
function station(k) {
  if (travelling) return
  if (paused || flat) return route(k)
  travelling = true
  state.station = k
  gsap.to(state, {
    launch: 1,
    duration: 0.69,
    ease: 'power3.inOut',
    onComplete: () => {
      travelling = false
      route(k)
    },
  })
}
function fallback() {
  flat = true
  render = null
  document.body.classList.add('flat')
  if (state.id && state.id !== 'gallery') $('#view').classList.add('orb')
  arrange(active)
}
function arrange(stage) {
  if (!flat) return
  $('#targets').className = stage
  for (let [key, el] of Object.entries(buttons)) {
    const isStation = key === 'events' || key === 'station:stem'
    const routeKey = key === 'station:stem' ? 'stem' : key
    const i = isStation ? -1 : shelf.indexOf(routeKey)
    el.hidden = stage !== (isStation ? 'lab' : 'library')
    el.removeAttribute('style')
    el.textContent = (isStation ? '' : num(i + 1) + '  ') + names[routeKey]
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('button,[data-close]')
  if (!b) {
    if (e.target === panel) {
      let r = panel.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        panel.close()
    }
    return
  }
  let d = b.dataset
  ping()
  if ('to' in d) route(d.to)
  else if ('page' in d) route(d.page)
  else if ('book' in d) {
    panel.close()
    unfold(d.book)
  } else if ('station' in d) station(d.station)
  else if ('close' in d || b.id === 'overlay-close') shut()
  else if ('back' in d)
    route(origin || (shelf.includes(state.id) ? 'library' : 'lab'), origin ? savedY : undefined)
  else if ('read' in d || 'slide' in d || 'image' in d) viewer(b, state.id, pop)
  else
    switch (b.id) {
      case 'portal':
        enter()
        break
      case 'menu':
      case 'browse':
        index()
        break
      case 'close':
        panel.close()
        break
      case 'theme-toggle':
        applyTheme(theme === 'light' ? 'dark' : 'light', true)
        break
      case 'rest':
        paused = !paused
        motion()
        dirty = true
        reveal()
        if (paused)
          all('.copy>*,aside,.intro').forEach((el) => {
            el.style.opacity = '1'
            el.style.transform = 'none'
          })
        break
      case 'bulletin':
        route('highlights')
        break
    }
})
addEventListener('keydown', (e) => {
  if (panel.open) return
  if (book) {
    if (e.key === 'Escape') shut()
    if (e.key === 'Tab') {
      e.preventDefault()
      ;(document.activeElement === $('#portal') ? $('#overlay-close') : $('#portal')).focus()
    }
    return
  }
})
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY, state.rot, state.tilt]
}
canvas.onlostpointercapture = () => (drag = null)
addEventListener('pointermove', (e) => {
  if (drag) {
    state.rot = drag[2] + (e.clientX - drag[0]) * 0.012
    state.tilt = clamp(drag[3] + (e.clientY - drag[1]) * 0.008, -0.72, 0.72)
    dirty = true
  } else if (!state.id && !paused && !book && e.pointerType === 'mouse') {
    state.rot = (e.clientX / innerWidth - 0.5) * 0.2
    state.tilt = (e.clientY / innerHeight - 0.5) * 0.095
  }
  if (!state.id) state.rot = clamp(state.rot, -1.35, 1.35)
})
history.scrollRestoration = 'manual'
function fromHash() {
  const p = parseRouteKey(location.hash)
  return p.sub ? p.id + '/' + p.sub : p.id
}
addEventListener('popstate', (e) => {
  gsap.killTweensOf(state)
  origin = e.state?.origin || ''
  savedY = e.state?.savedY || 0
  route(fromHash(), e.state?.y, true)
})
addEventListener('scroll', read, { passive: true })
addEventListener('resize', read)
let initial = fromHash()
motion()
updateHome()
switchTo(initial)
initInlineEditor({ refresh, route })
chapter.addEventListener('ie-force-refresh', () => refresh())
requestAnimationFrame(frame)
start(refresh).catch(() => notice('Club data unavailable. Please check the connection.'))
canvas.addEventListener('webglcontextlost', fallback)
document.fonts.ready
  .then(async () => {
    if (location.search.includes('flat')) return fallback()
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) return fallback()
    slow =
      gl.getExtension('WEBGL_debug_renderer_info') &&
      /SwiftShader|llvmpipe/.test(gl.getParameter(37446))
    render = await initScene(canvas, place, theme)
    dirty = true
  })
  .catch((e) => {
    console.warn(e)
    fallback()
  })
