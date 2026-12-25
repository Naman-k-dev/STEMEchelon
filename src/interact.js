import * as cloud from './cloud'
import { esc, code, quiz, local, body, fold, url, photos, reading } from './content'
import { names } from './data'
const { store, cfg } = cloud
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const download = (file, text) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
function practice() {
  let a = [2, 5, 8, 12, 17, 23, 34, 41],
    l,
    r,
    n = 0,
    score = 0
  function show(m = -1) {
    $('#array').innerHTML = a
      .map(
        (x, i) =>
          '<span class="' + (i === m ? 'chosen' : i < l || i > r ? 'out' : '') + '">' + x + '</span>',
      )
      .join('')
  }
  $('#reset').onclick = () => {
    l = 0
    r = a.length - 1
    $('#dial').value = 3 / 7
    $('#dial').oninput()
    $('#step').disabled = false
    $('#trace').textContent = 'Search indices 0 through 7.'
    show()
  }
  $('#reset').onclick()
  $('#step').onclick = () => {
    const m = (l + r) >> 1
    if (a[m] === 23) {
      $('#trace').textContent = 'Found 23 at index ' + m + '.'
      $('#step').disabled = true
    } else {
      if (a[m] < 23) l = m + 1
      else r = m - 1
      $('#trace').textContent =
        'Checked ' + a[m] + '. Now search indices ' + l + ' through ' + r + '.'
    }
    show(m)
  }
  function question() {
    if (n === quiz.length) {
      $('#quiz').innerHTML =
        '<h3>' + score + ' / ' + n + '</h3><button class="line">Try again</button>'
      $('#quiz button').onclick = () => {
        score = n = 0
        question()
      }
      return
    }
    let [prompt, choices, correct, why] = quiz[n]
    $('#quiz').innerHTML =
      '<small>Question 0' +
      (n + 1) +
      '</small><p>' +
      prompt +
      '</p><div class="switches">' +
      choices.map((t) => '<button class="line">' + t + '</button>').join('') +
      '</div><p role="status"></p><button id="another" class="prime" hidden>Continue →</button>'
    all('#quiz .line').forEach(
      (b, i) =>
        (b.onclick = () => {
          all('#quiz .line').forEach((k, j) => {
            k.disabled = true
            k.classList.toggle('active', j === correct)
          })
          score += +(i === correct)
          $('#quiz [role]').textContent =
            (i === correct ? 'Correct. ' : 'Answer · ' + choices[correct] + '. ') + why
          $('#another').hidden = false
          $('#another').onclick = () => {
            n++
            question()
          }
        }),
    )
  }
  question()
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(code)
      $('#copy').textContent = 'Copied'
    } catch {
      let r = document.createRange()
      r.selectNodeContents($('#chapter pre'))
      getSelection().removeAllRanges()
      getSelection().addRange(r)
      $('#copy').textContent = 'Selected · press Ctrl or ⌘ + C'
    }
  }
  const c = $('#graph').getContext('2d')
  const drawGraph = () => {
    if (!$('#graph')?.isConnected) return
    const cs = getComputedStyle(document.documentElement)
    const gridCol = cs.getPropertyValue('--surface-2').trim() || '#30342e'
    const axisCol = cs.getPropertyValue('--text-2').trim() || '#b0b2a8'
    const lineCol = cs.getPropertyValue('--accent').trim() || '#f29b73'
    const m = +$('#slope').value
    $('#formula').textContent = 'y = ' + m + 'x'
    c.clearRect(0, 0, 640, 300)
    function line(x, y, X, Y, col, w) {
      c.strokeStyle = col
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(X, Y)
      c.stroke()
    }
    for (let i = -10; i <= 10; i++) {
      let col = i ? gridCol : axisCol
      line(320 + i * 32, 0, 320 + i * 32, 300, col, 1.6)
      line(0, 150 + i * 32, 640, 150 + i * 32, col, 1.6)
    }
    line(0, 150 + 320 * m, 640, 150 - 320 * m, lineCol, 4)
  }
  $('#slope').oninput = drawGraph
  addEventListener('stem-theme-change', drawGraph)
  drawGraph()
}
export function mount(id, { refresh, pop, notice, dial, select, animate }) {
  if (id === 'practice') practice()
  if (id === 'gallery') {
    let x
    const v = $('#view')
    v.ontouchstart = (e) => (x = e.touches[0].clientX)
    v.ontouchend = (e) => {
      const dx = e.changedTouches[0].clientX - x
      if (Math.abs(dx) > 30) {
        let b = $('#dial')
        b.value = +b.value - Math.sign(dx) / (photos().length - 1)
        b.oninput()
      }
    }
  }
  if ($('#period'))
    $('#period').onchange = $('#category').onchange = () => {
      all('[data-time]').forEach((el) => {
        let period = $('#period').value
        el.hidden =
          (period !== 'all' && +el.dataset.time > Date.now() !== (period === 'future')) ||
          !!($('#category').value && $('#category').value !== el.dataset.cat)
      })
      $('#blank').hidden = !!$('[data-time]:not([hidden])')
      select($('#category').selectedIndex)
    }
  if ($('#query')) {
    let filter = 'All'
    $('#query').oninput = () => {
      all('[data-resource]').forEach(
        (el) =>
          (el.hidden =
            (filter !== 'All' && filter !== el.dataset.resource) ||
            !el.textContent.toLowerCase().includes($('#query').value.toLowerCase())),
      )
      $('#blank').hidden = !!$('[data-resource]:not([hidden])')
    }
    all('[data-filter]').forEach(
      (b) =>
        (b.onclick = () => {
          filter = b.dataset.filter
          all('[data-filter]').forEach((k) => k.classList.toggle('active', b === k))
          $('#query').oninput()
        }),
    )
  }
  all('details').forEach(
    (el, i) =>
      (el.ontoggle = () => {
        if (el.open) select(i, new Date(Number(el.parentElement.dataset.time)).getMonth())
      }),
  )
  all('[data-select]').forEach(
    (el) => (el.onpointerenter = el.onfocus = () => select(+el.dataset.select)),
  )
  if ($('#poll')) {
    const show = (k) => {
      if (!k) return
      $('#choice').textContent = (cfg ? 'Vote sent · ' : 'Saved locally · ') + names[k]
      all('[data-vote]').forEach((b) => b.classList.toggle('active', b.dataset.vote === k))
    }
    if (!cfg) show(local.read('vote', ''))
    all('[data-vote]').forEach(
      (b) =>
        (b.onclick = async () => {
          try {
            let k = b.dataset.vote
            if (cfg) {
              await cloud.submit('Poll', names[k], '')
              all('[data-vote]').forEach((b) => (b.disabled = true))
            } else local.put('vote', k)
            show(k)
          } catch {
            notice('Could not save your vote.')
          }
        }),
    )
  }
  const form = $('#feedback')
  if (form) {
    form.oninput = () => {
      let n = form.elements.message.value.length
      $('#count').textContent = n + ' / 2400'
      dial(Math.min(1, n / 120))
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      const { message, email, kind } = Object.fromEntries(new FormData(form)),
        out = $('#feedback output')
      if (message.trim().length < 5) {
        out.textContent = 'Please enter at least five characters.'
        return
      }
      let send = $('#feedback button')
      send.disabled = true
      try {
        if (cfg) {
          out.textContent = 'Sending…'
          await cloud.submit(kind, message, email)
          out.textContent = 'Delivered to the club inbox.'
          form.reset()
          form.oninput()
        } else {
          download('STEM-message.txt', [kind, message, email].join('\n\n'))
          out.textContent = 'Draft prepared on this device. No message was sent.'
        }
      } catch {
        out.textContent = 'Delivery failed. Your message is still here.'
      } finally {
        send.disabled = false
      }
    }
  }
  if (id === 'admin') studio(refresh, notice, animate)
}
function studio(refresh, notice, animate) {
  const run = (fn) => async (e) => {
    e.preventDefault()
    try {
      await fn(e)
    } catch (err) {
      notice('Action failed · ' + err.message)
    }
  }
  if ($('#signin')) $('#signin').onclick = run(cloud.signin)
  if ($('#logout')) $('#logout').onclick = run(cloud.logout)
  let editor = $('#editor')
  if (!editor) return
  all('[data-stat]').forEach((el) => animate(el))
  let editing = ''
  const get = () => Object.fromEntries(new FormData(editor))
  editor.oninput = () => {
    let r = get()
    $('#preview').innerHTML = '<h4>' + esc(r.title || 'Entry title') + '</h4>' + body(r)
  }
  editor.onreset = () => {
    editing = ''
    setTimeout(() => {
      if (editor.isConnected) editor.oninput()
    }, 1)
  }
  editor.oninput()
  editor.onsubmit = run(async () => {
    let r = get()
    if (!r.title.trim()) return notice('Add a title.')
    if (['events', 'opportunities'].includes(r.section) && !r.date)
      return notice('Add a date and local time.')
    if (r.section === 'opportunities' && !r.link) return notice('Add an official source link.')
    if (r.section === 'gallery' && !r.image) return notice('Add an image URL.')
    if ([r.link, r.image].some((v) => v && !url(v))) return notice('Use secure https links.')
    if (r.date) r.date = new Date(r.date).toISOString()
    if (cfg) await cloud.save(editing, r)
    else {
      let next = [
        { ...r, id: editing || String(Date.now()) },
        ...store.records.filter((x) => x.id !== editing),
      ]
      local.put('drafts', next)
      store.records = next
    }
    refresh()
    notice(cfg ? 'Published' : 'Saved in this browser')
  })
  all('[data-edit]').forEach(
    (b) =>
      (b.onclick = () => {
        editing = b.dataset.edit
        let r = store.records.find((x) => x.id === editing)
        for (let el of editor.elements)
          if (el.name) {
            let val = r[el.name] || ''
            if (el.name === 'date' && val) {
              let d = new Date(val)
              val = new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
            }
            el.value = val
          }
        editor.oninput()
        editor.elements.title.focus()
      }),
  )
  all('[data-remove]').forEach(
    (b) =>
      (b.onclick = run(async () => {
        if (!confirm('Delete this entry?')) return
        let id = b.dataset.remove
        if (cfg) await cloud.remove(id)
        else {
          let next = store.records.filter((x) => x.id !== id)
          local.put('drafts', next)
          store.records = next
        }
        refresh()
        notice('Entry deleted')
      })),
  )
  $('#export').onclick = () => download('STEM-entries.json', JSON.stringify(store.records, null, 2))
  if ($('#access'))
    $('#access').onsubmit = run(async (e) => {
      let f = new FormData(e.target)
      if (confirm('Apply this access change?')) {
        await cloud.grant(f.get('uid'), f.get('role'), f.getAll('sections'))
        notice('Access updated')
      }
    })
  if ($('#inbox'))
    $('#inbox').onclick = run(async () => {
      $('#messages').innerHTML =
        (await cloud.inbox())
          .map((r) =>
            fold(
              r.kind,
              '<p class="pre">' + esc(r.message) + '</p><p>' + esc(r.email) + '</p>',
              r.created?.toDate().toLocaleString(),
            ),
          )
          .join('') || 'Inbox is empty.'
    })
}
export function viewer(b, id, pop) {
  let d = b.dataset
  if ('read' in d) {
    let r = reading(id)[+d.read]
    pop(
      '<article><small>' +
        esc(r.category || names[id]) +
        '</small><h2>' +
        esc(r.title) +
        '</h2>' +
        body(r) +
        '</article>',
      'reader',
    )
    return
  }
  let slides = d.image ? [[d.image, d.title]] : photos(),
    i = +d.slide || 0
  pop(
    '<div id="picture"></div>' +
      (slides.length > 1
        ? '<div class="switches"><button class="line" id="prev">← Previous</button><button id="forward" class="line">Next →</button></div>'
        : ''),
    'viewer',
  )
  function show(n) {
    i = (n + slides.length) % slides.length
    $('#picture').innerHTML =
      '<img src="' +
      slides[i][0] +
      '" alt="' +
      esc(slides[i][1]) +
      '"><p>' +
      esc(slides[i][1]) +
      '</p>'
  }
  show(i)
  if (slides.length > 1) {
    $('#prev').onclick = () => show(i - 1)
    $('#forward').onclick = () => show(i + 1)
    $('#panel').onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) show(i + (e.key === 'ArrowLeft' ? -1 : 1))
    }
    let x
    $('#picture').ontouchstart = (e) => (x = e.touches[0].clientX)
    $('#picture').ontouchend = (e) => {
      let dx = e.changedTouches[0].clientX - x
      if (Math.abs(dx) > 35) show(i - Math.sign(dx))
    }
  }
}
