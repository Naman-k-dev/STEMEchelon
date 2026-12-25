import { names, description, exhibits, shelf, num } from './data'
import * as cloud from './cloud'
const { store, cfg } = cloud
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';')
const url = (s) => {
  try {
    let u = new URL(s)
    if (u.protocol === 'https:') return esc(u.href)
  } catch {}
  return ''
}
const link = (u, t = 'Visit source') =>
  url(u)
    ? '<a class="line" target="_blank" rel="noopener noreferrer" href="' +
      url(u) +
      '">' +
      esc(t) +
      ' ↗</a>'
    : ''
const action = (id, t = names[id]) =>
  '<button class="line" data-page="' + id + '">' + t + ' ↗</button>'
const head = (t) => '<h3>' + t + '</h3>'
const fold = (title, inner, tag = '', open = false) =>
  `<details ${open ? 'open' : ''}><summary>${tag ? '<small>' + esc(tag) + '</small>' : ''}${esc(title)}</summary><div class="inside">${inner}</div></details>`
const tag = (t) => '<div class="micro"><i></i>' + esc(t) + '</div>'
const list = (ids) =>
  ids
    .map(
      (k, i) =>
        `<button data-page="${k}" class="listbtn" data-select="${i}"><small>${num(i + 1)}</small><span>${names[k]}<p>${description[k]}</p></span>↗</button>`,
    )
    .join('')
const empty = (t) => '<p class="empty">' + t + '</p>'
const sections = {
  events: 'Events',
  practice: 'Practice links',
  team: 'Team',
  weekly: 'Weekly news',
  announcements: 'Announcements',
  leaderboard: 'Leaderboard',
  edit: 'The Echelon Edit',
  community: 'Community stories',
  contact: 'Contact links',
  projects: 'Projects',
  blogs: 'Blogs',
  resources: 'Resources',
  opportunities: 'Opportunities',
  achievements: 'Achievements',
  gallery: 'Gallery',
}
const date = (d) =>
  d ? new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''
const field = (label, name, kind = 'text', extra = '') =>
  `<label>${label}<input name="${name}" type="${kind}" ${extra}></label>`
const options = (obj) =>
  Object.entries(obj)
    .map(([v, t]) => '<option value="' + esc(v) + '">' + esc(t) + '</option>')
    .join('')
const area = (label, name, max = 2400, required = '') =>
  `<label>${label}<textarea name="${name}" maxlength="${max}" rows="5" ${required}></textarea></label>`
export const data = (id) => store.records.filter((r) => r.section === id)
export const local = {
  read(k, f = []) {
    try {
      return JSON.parse(localStorage.getItem('stem.' + k)) ?? f
    } catch {
      return f
    }
  },
  put(k, v) {
    localStorage.setItem('stem.' + k, JSON.stringify(v))
  },
}
if (!cfg) {
  const rows = local.read('drafts', window.ECHELON_CONFIG?.entries || [])
  store.records = Array.isArray(rows) ? rows : []
}
const photo = (r) =>
  url(r.image)
    ? `<button class="photo" data-image="${url(r.image)}" data-title="${esc(r.title)}"><img loading="lazy" src="${url(r.image)}" alt="${esc(r.title)}"></button>`
    : ''
const body = (r) =>
  `${photo(r)}<p class="pre">${esc(r.body)}</p>${r.credits ? '<p>By ' + esc(r.credits) + '</p>' : ''}${r.tech ? '<small>' + esc(r.tech) + '</small>' : ''}${r.result ? '<p>Results · ' + esc(r.result) + '</p>' : ''}${link(r.link, { events: 'Event details & registration', achievements: 'Associated event', edit: 'Read publication', opportunities: 'Official listing' }[r.section])}`
const records = (k, blank = '', open = false) =>
  data(k)
    .map((r, i) =>
      fold(r.title, body(r), [r.category, date(r.date)].filter(Boolean).join(' · '), open && i === 0),
    )
    .join('') || (blank ? empty(blank) : '')
const topics = ['science', 'technology', 'engineering', 'mathematics']
const path = ['projects', 'blogs', 'resources', 'opportunities']
export function highlights() {
  const items = ['weekly', 'announcements', 'events', 'achievements']
    .map((k) =>
      k === 'events'
        ? data(k)
            .filter((r) => Date.parse(r.date) > Date.now())
            .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]
        : data(k)[0],
    )
    .filter(Boolean)
  return (
    tag('Club highlights') +
    head('Around Echelon') +
    (items.map((r) => fold(r.title, body(r), sections[r.section], true)).join('') ||
      list(['stem', 'events'])) +
    '<div class="row">' +
    action('contact') +
    action('admin') +
    '<button class="line" data-to="home">Back to top ↑</button></div>'
  )
}
export function bulletin() {
  let next = data('events')
    .filter((r) => Date.parse(r.date) > Date.now())
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]
  return [next, data('weekly')[0], data('achievements')[0]]
    .filter(Boolean)
    .map((r) => sections[r.section] + '  /  ' + r.title)
    .concat('View club highlights ↓')
}
function timeline(id) {
  let entries = data(id).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  return (
    head(id === 'events' ? 'Club calendar' : 'Open calls') +
    `<div class="switches"><select aria-label="Period" id="period">${options({ all: 'All dates', future: 'Upcoming', past: 'Past' })}</select><select aria-label="Category" id="category">${options({ '': 'All categories', ...Object.fromEntries(entries.filter((r) => r.category).map((r) => [r.category, r.category])) })}</select></div><div class="timeline">${entries.map((r) => `<div data-time="${Date.parse(r.date)}" data-cat="${esc(r.category || '')}">${fold(r.title, '<small data-clock="' + Date.parse(r.date) + '"></small>' + body(r), [r.category, date(r.date)].filter(Boolean).join(' · '))}</div>`).join('')}</div><p id="blank" class="empty" ${entries.length ? 'hidden' : ''}>${entries.length ? 'No dates match those filters.' : id === 'events' ? 'The club hasn’t posted any event dates yet. Try a challenge while you wait.' : 'No verified deadlines have been published yet. Check the learning archive for ways to prepare.'}</p>` +
    action(id === 'events' ? 'stem' : 'contact')
  )
}
export const code = `function find(a, target) {
  let l = 0, r = a.length - 1
  while (l <= r) {
    const m = (l + r) >> 1
    if (a[m] === target) return m
    if (a[m] < target) l = m + 1
    else r = m - 1
  }
  return -1
}`
export const quiz = [
  [
    'What is the largest number of comparisons needed to search 7 sorted items by repeatedly checking the middle item?',
    ['2', '3', '7'],
    1,
    'Each check discards the middle and at least half the remaining candidates. The sizes go from 7 to 3 to 1 to 0.',
  ],
  [
    'A pendulum’s length quadruples. What happens to its small-angle period?',
    ['It doubles', 'It quadruples', 'It halves'],
    0,
    'The period is proportional to the square root of length. √4 = 2.',
  ],
  [
    'Which number is 1011 in binary?',
    ['9', '10', '11'],
    2,
    'The active places have weights 8, 2 and 1. Their sum is 11.',
  ],
]
function practice() {
  return (
    head('Run a binary search') +
    '<p>The target is 23. Check the middle value of this sorted array, then discard the half that cannot contain 23.</p><div id="array"></div><p id="trace" role="status"></p><div class="row"><button class="prime" id="step">Next step →</button><button class="line" id="reset">Reset</button></div>' +
    fold(
      'See the JavaScript',
      '<pre>' + esc(code) + '</pre><button class="line" id="copy">Copy code</button>',
    ) +
    head('Three quick questions') +
    '<div id="quiz"></div>' +
    head('Plot a function') +
    '<p>Change the slope of a straight line through the origin.</p><canvas id="graph" width="640" height="300"></canvas><label id="formula" for="slope"></label><input type="range" id="slope" min="-3" max="3" value="1" step=".1">' +
    records('practice') +
    head('Leaderboard') +
    records(
      'leaderboard',
      'Official scores will appear here once published. Your practice score stays on this device.',
    )
  )
}
const library = [
  [
    'Science',
    'PhET simulations',
    'Explore mechanics, waves and electricity with interactive experiments.',
    'https://phet.colorado.edu/',
  ],
  [
    'Technology',
    'MDN Web Docs',
    'Look up a JavaScript method or work through the web development curriculum.',
    'https://developer.mozilla.org/en-US/',
  ],
  [
    'Engineering',
    'Arduino documentation',
    'Compare boards and find wiring examples for sensors and actuators.',
    'https://docs.arduino.cc/',
  ],
  [
    'Mathematics',
    'Desmos graphing calculator',
    'Plot two functions and use sliders to examine their intersections.',
    'https://www.desmos.com/calculator',
  ],
  [
    'Technology',
    'Python tutorial',
    'Work through functions, control flow and data structures.',
    'https://docs.python.org/3/tutorial/',
  ],
].map(([category, title, body, link]) => ({ category, title, body, link }))
function resources() {
  const all = [...data('resources'), ...library]
  return (
    head('Reference drawers') +
    field(
      'Search the archive',
      'query',
      'search',
      'id="query" placeholder="Try circuits or Python"',
    ) +
    '<div class="switches" id="filters">' +
    ['All', ...new Set(all.map((r) => r.category || 'General'))]
      .map(
        (t, i) =>
          `<button class="line ${!i ? 'active' : ''}" data-filter="${esc(t)}" data-select="${i}">${esc(t)}</button>`,
      )
      .join('') +
    '</div>' +
    all
      .map(
        (r) =>
          `<div data-resource="${esc(r.category || 'General')}">${fold(r.title, body(r), r.category || 'General')}</div>`,
      )
      .join('') +
    '<p id="blank" hidden>No matching resources.</p>'
  )
}
export function photos() {
  return data('gallery')
    .filter((r) => url(r.image))
    .map((r) => [url(r.image), r.title])
    .concat([
      ['assets/laboratory.webp', 'Inside the lab · architectural render'],
      ['assets/stem-echelon-emblem.svg', 'STEM Echelon · orbital badge'],
    ])
}
export const articles = [
  {
    title: 'Where do two waves go when they cancel?',
    category: 'Wave mechanics',
    body: 'Imagine two ripples crossing on a tray of water. At one instant a crest meets a trough of equal size. The water at that point sits at its original height. Has the wave disappeared?\n\nFor small ripples, displacements add. The surface keeps moving even when the heights sum to zero. The waves pass through each other and keep travelling.\n\nThe mesh shows two waves crossing at right angles. Set the phase to 180°. At points where x equals y, the two sine terms are opposites. Look along the diagonal and find the line that stays level.',
  },
  {
    title: 'How to time a pendulum with a phone',
    category: 'Experiment design',
    body: 'Film the bob as it passes a mark in the middle of the swing. Find a frame where it crosses to the right, then count ten more crossings in that same direction. Divide the elapsed time by ten.\n\nTiming one cycle puts all the uncertainty of your two frame choices into a single measurement. With ten cycles, that same uncertainty is shared across ten periods.\n\nChange the string length and repeat. Plot the square of your measured period against length. A straight line through the origin is the prediction for a small swing and a light string.',
  },
]
export const reading = (id) => (id === 'blogs' ? [...data('blogs'), ...articles] : data('edit'))
const archive = (id) =>
  head(id === 'edit' ? 'Issue archive' : 'Field notes') +
  (reading(id)
    .map(
      (r, i) =>
        `<button class="issue" data-read="${i}">${url(r.image) ? '<img src="' + url(r.image) + '" alt="">' : '<span>' + num(i + 1) + '</span>'}<span><small>${esc(r.category || date(r.date))}</small>${esc(r.title)}</span>↗</button>`,
    )
    .join('') ||
    empty(
      'No issues have been published yet. The archive will collect every release and its reading link.',
    )) +
  action(id === 'edit' ? 'blogs' : 'edit')
function feedback() {
  const formUrl = url(window.ECHELON_CONFIG?.suggestionFormUrl || '')
  const formBtn = formUrl
    ? `<a class="prime" target="_blank" rel="noopener noreferrer" href="${formUrl}">Open Suggestion Form ↗</a>`
    : ''
  const cats = {
    'General Suggestion': 'General Suggestion',
    'Event Idea': 'Event Idea',
    'Project Idea': 'Project Idea',
    'The Echelon Edit': 'The Echelon Edit',
    'Learning or Practice Hub': 'Learning or Practice Hub',
    'Website Feedback': 'Website Feedback',
    Other: 'Other',
  }
  return `${
    formUrl
      ? `<div class="row">${formBtn}</div><p>Prefer writing directly? Use the Google Form above for anonymous or attributed suggestions.</p>`
      : ''
  }<form id="feedback"><label>Category<select name="kind">${options(cats)}</select></label>${field('Name or email for a reply (optional)', 'email', 'text', 'maxlength="240" autocomplete="email" placeholder="Leave blank to stay anonymous"')}${area('Your suggestion or message', 'message', 2400, 'required minlength="5"')}<small id="count">0 / 2400</small><p>${
    cfg
      ? 'Leave the contact field blank to send anonymously to the club inbox.'
      : formUrl
        ? 'No Firebase inbox is connected in this preview. Local drafts download to your device and are not sent automatically.'
        : 'Offline preview: no live inbox or Google Form URL is configured yet. Saving prepares a local draft file on your device — it is NOT delivered.'
  }</p><button class="prime">${cfg ? 'Send suggestion' : 'Download draft'} ↓</button><output role="status"></output></form>`
}
function admin() {
  if (cfg && !store.role)
    return (
      head('Staff access') +
      (store.uid
        ? '<p>Share your user ID with a club administrator to request access.</p><pre>' +
          esc(store.uid) +
          '</pre><button class="line" id="logout">Sign out</button>'
        : '<button id="signin" class="prime">Sign in with Google</button>')
    )
  const allowed = Object.fromEntries(
    Object.entries(sections).filter(
      ([k]) => store.role?.role !== 'editor' || store.role.sections?.includes(k),
    ),
  )
  const mine = store.records.filter((r) => Object.hasOwn(allowed, r.section))
  return (
    (cfg
      ? '<div class="row">' +
        tag(store.role.role) +
        '<button class="line" id="logout">Sign out</button></div>'
      : empty(
          'Local preview · Entries stay in this browser. Use export to keep a copy. Only a connected club account can publish online.',
        )) +
    `
 <div class="stats">${[
   [mine.length, 'Entries'],
   [new Set(mine.map((r) => r.section)).size, 'Sections'],
   [mine.filter((r) => Date.parse(r.date) > Date.now()).length, 'Upcoming'],
 ]
   .map(([n, l]) => '<span><strong data-stat="' + n + '">' + n + '</strong>' + l + '</span>')
   .join('')}</div>
 <form id="editor"><h3>Content editor</h3><label>Section<select name="section" required>${options(allowed)}</select></label>
 ${field('Title or member name', 'title', 'text', 'required maxlength="110"')}${field('Category or role', 'category')}${area('Description or article', 'body', 30000)}
 ${field('Start or deadline (local time)', 'date', 'datetime-local')}${field('Destination, registration or PDF link', 'link', 'url', 'placeholder="https://"')}${field('Image URL', 'image', 'url', 'placeholder="https://"')}${field('Contributors', 'credits')}${field('Technologies', 'tech')}${field('Results or score', 'result')}
 <small>Preview</small><div id="preview"></div><div class="row"><button class="prime">${cfg ? 'Publish entry' : 'Save locally'}</button><button type="reset" class="line">Clear</button></div><output role="status"></output></form>
 ${head('Manage entries')}${mine.map((r) => `<div class="manage"><small>${esc(sections[r.section])}</small><p>${esc(r.title)}</p><div class="switches"><button class="line" data-edit="${esc(r.id)}">Edit</button><button class="line" data-remove="${esc(r.id)}">Delete</button></div></div>`).join('')}<button id="export" class="line">Export JSON ↓</button>
 ${['admin', 'super'].includes(store.role?.role) ? '<button class="line" id="inbox">Read inbox</button><div id="messages"></div>' : ''}
 ${store.role?.role === 'super' ? `<form id="access">${head('Access control')}${field('Google user ID', 'uid', 'text', 'required pattern="[a-zA-Z0-9_-]{1,128}"')}<label>Role<select name="role">${options({ editor: 'Editor', admin: 'Admin', '': 'Revoke access' })}</select></label><label>Editor sections<select name="sections" multiple>${options(sections)}</select></label><button class="prime">Apply permissions</button></form>` : ''}`
  )
}
export function content(id) {
  switch (id) {
    case 'admin':
      return admin()
    case 'about':
      return (
        head('One question, four disciplines') +
        '<p>How would you build a clock from a swinging weight? Measure a period, read a sensor, construct a rigid frame and turn the readings into time. Each part of the problem belongs to a different discipline.</p>' +
        list(topics) +
        head('Meet the team') +
        records('team', 'Team profiles are awaiting publication.', true) +
        action('contact', 'Get involved')
      )
    case 'events':
    case 'opportunities':
      return timeline(id)
    case 'practice':
      return practice()
    case 'explore':
      return (
        head('Choose your next stop') +
        list(path) +
        head('Explore by subject') +
        '<div class="row">' +
        topics.map((k) => action(k)).join('') +
        '</div>'
      )
    case 'edit':
    case 'blogs':
      return archive(id)
    case 'contact':
      return (
        records('contact', '', true) +
        tag('Suggestion box') +
        head('HAVE AN IDEA?') +
        '<p><strong>Help shape what STEM Echelon does next.</strong></p>' +
        '<p>Suggest an event, a project, a topic for The Echelon Edit, a learning activity, or an improvement to the club.</p>' +
        feedback()
      )
    case 'science':
      return (
        head('Time a swing') +
        '<pre>T ≈ 2π √(L / g)\ng = 9.81 m/s²</pre><p>Drag the length control. The weighted bob takes longer to return to its starting point as the cable gets longer. The model uses the small-angle approximation with no drag.</p>' +
        fold(
          'What happens if you double the mass?',
          '<p>The ideal period stays the same. Gravity pulls twice as hard, but twice the mass also takes twice the force to accelerate.</p>',
        ) +
        head('Try a measurement') +
        '<p>Set the length to 1 metre. Predict the time for ten swings, then measure a real pendulum with a stopwatch. Compare your value with about 20 seconds.</p>' +
        action('blogs', 'Read the timing guide')
      )
    case 'technology':
      return (
        head('Follow one bit') +
        '<pre>switch → digital input\n       → processor → LED</pre><p>Toggle the input. A high value makes the controller light the indicator. The moving point marks the signal path in this simplified model.</p><pre id="logic"></pre>' +
        fold(
          'Why use a pull-down resistor?',
          '<p>An open input can drift between states. A pull-down connects it weakly to ground, giving the circuit a defined low state while the switch is open.</p>',
        ) +
        action('practice')
      )
    case 'engineering':
      return (
        head('Design for motion') +
        '<p>Separate the nested frames with the assembly control. Each pair of bearings permits rotation about one axis. The next frame carries a different axis.</p>' +
        fold(
          '01   /   Frame and bearings',
          '<p>A stiff frame keeps both ends of a shaft aligned. Check the bores before fitting bearings to avoid binding.</p>',
          '',
          true,
        ) +
        fold(
          '02   /   Electronics and motors',
          '<p>A robot can use an inertial sensor to detect tilt. A controller compares that angle to a target and drives the joint motor to reduce the error.</p>',
        ) +
        fold(
          '03   /   Test the design',
          '<p>Rotate each axis through its entire travel. Watch for collisions and make sure the cables have enough slack. Two aligned axes can remove one independent direction of motion.</p>',
        ) +
        action('projects')
      )
    case 'mathematics':
      return (
        head('A radial wave') +
        '<pre>r = √(x² + y²)\nz = 0.57 cos(kr − t)\nλ = 2π / k</pre><p>Every point the same distance from the centre has the same height. Increase the wave number k to bring the circular crests closer together.</p>' +
        fold(
          'Puzzle · What changes when k doubles?',
          '<p>The spacing between neighbouring peaks halves. The maximum height remains 0.57 because the amplitude is unchanged.</p>',
        ) +
        action('practice', 'Plot a line')
      )
    case 'projects':
      return (
        head('Prototype exhibition') +
        records('projects') +
        fold(
          'The orbital instrument',
          '<p>Drag to inspect the homepage mechanism. Three nested rings turn about different axes. A shader draws the moving meridians on the core. The metal catches light from a virtual room.</p><small>Website exhibit · Blender / WebGL / Three.js</small>' +
            action('engineering', 'Separate the rings'),
          'Design study',
          true,
        ) +
        action('contact', 'Share a project')
      )
    case 'resources':
      return resources()
    case 'achievements':
      return (
        head('Honours register') +
        records(
          'achievements',
          'Member names and results will appear here after the club verifies them.',
        ) +
        list(['events', 'contact'])
      )
    case 'gallery':
      return (
        head('On display') +
        photos()
          .map(
            ([u, t], i) =>
              `<button class="photo" data-slide="${i}"><img loading="lazy" width="1200" height="800" src="${u}" alt="${esc(t)}"><span>${esc(t)} ↗</span></button>`,
          )
          .join('')
      )
  }
}
export { body, fold, url }
