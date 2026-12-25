import { store } from './cloud'
import { esc } from './content'

const FEEDBACK_FORM_EMBED_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeUrXqckYYk7geGKMtM3sstNmAX6ukey7yvNYH1caQ4NrEbww/viewform?embedded=true'
const FEEDBACK_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeUrXqckYYk7geGKMtM3sstNmAX6ukey7yvNYH1caQ4NrEbww/viewform'

function safeHttps(s) {
  if (!s || typeof s !== 'string') return ''
  try {
    const u = new URL(s.trim())
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

export function renderContactHTML() {
  const contactLinks = (store?.records || []).filter(
    (r) => r && r.section === 'contact' && !r.hidden && (!r.status || r.status === 'published') && String(r.title || '').trim(),
  )

  return `<div class="ct-root" id="ct-root">
    <div class="ct-layout">
      <!-- LEFT (40%): Concise Sticky Editorial Intro -->
      <section class="ct-left" aria-labelledby="ct-title">
        <button type="button" class="back" data-back>← Return to Library</button>
        <span class="ct-mono">CONTACT &amp; FEEDBACK</span>
        <h1 id="ct-title" tabindex="-1">YOUR VOICE<br>MATTERS.</h1>
        <p class="ct-lead">Share an idea, suggestion, or website feedback directly with our team.</p>
        <p class="ct-note">Submissions go straight to STEM Echelon through Google Forms. Name and email are optional.</p>

        ${
          contactLinks.length
            ? `<div class="ct-links">
                ${contactLinks
                  .map((r) => {
                    const href = safeHttps(r.link || r.url || '')
                    return href
                      ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(r.title)} ↗</a>`
                      : `<span>${esc(r.title)}</span>`
                  })
                  .join('')}
              </div>`
            : ''
        }

        <a class="ct-fallback-link" href="${FEEDBACK_FORM_URL}" target="_blank" rel="noopener noreferrer">Open Form Directly ↗</a>
      </section>

      <!-- RIGHT (60%): Embedded Google Feedback Form (no outer card frame) -->
      <section class="ct-right" aria-label="Community feedback form">
        <iframe
          class="ct-iframe"
          src="${FEEDBACK_FORM_EMBED_URL}"
          title="STEM Echelon Community Feedback Form"
          width="100%"
          height="1200"
          frameborder="0"
          loading="lazy"
        >Loading feedback form…</iframe>
      </section>
    </div>
  </div>`
}

export function destroyContactPage() {
  document.body.classList.remove('on-contact')
}

export function mountContactPage() {
  destroyContactPage()
  const root = document.getElementById('ct-root')
  if (!root) return
  document.body.classList.add('on-contact')
}
