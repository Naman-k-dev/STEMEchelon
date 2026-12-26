import { store } from './cloud'
import { esc } from './content'
import { getContactOverride, showInlineControls } from './inlineEditor'

const DEFAULT_FORM_EMBED_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeUrXqckYYk7geGKMtM3sstNmAX6ukey7yvNYH1caQ4NrEbww/viewform?embedded=true'
const DEFAULT_FORM_URL =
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
  const ov = getContactOverride() || {}
  const customForm = safeHttps(ov.suggestionFormUrl || window.ECHELON_CONFIG?.suggestionFormUrl || '')
  const formUrl = customForm || DEFAULT_FORM_URL
  const embedUrl = customForm
    ? customForm.includes('embedded=true')
      ? customForm
      : `${customForm}${customForm.includes('?') ? '&' : '?'}embedded=true`
    : DEFAULT_FORM_EMBED_URL

  const heading = ov.heading || 'YOUR VOICE<br>MATTERS.'
  const lead = ov.lead || 'Share an idea, suggestion, or website feedback directly with our team.'
  const canEditContact = showInlineControls('contact', 'edit')
  const canAddContact = showInlineControls('contact', 'create')

  const contactLinks = (store?.records || []).filter(
    (r) =>
      r &&
      r.section === 'contact' &&
      r.id !== 'site-contact' &&
      !r.hidden &&
      (!r.status || r.status === 'published') &&
      String(r.title || '').trim(),
  )

  return `<div class="ct-root" id="ct-root">
    <div class="ct-layout">
      <!-- LEFT (40%): Concise Sticky Editorial Intro -->
      <section class="ct-left" aria-labelledby="ct-title">
        <button type="button" class="back" data-back>← Return to Library</button>
        <span class="ct-mono">CONTACT &amp; FEEDBACK</span>
        <h1 id="ct-title" tabindex="-1">${ov.heading ? esc(ov.heading) : heading}</h1>
        <p class="ct-lead">${esc(lead)}</p>
        ${ov.email ? `<p class="ct-note">Email: <a href="mailto:${esc(ov.email)}">${esc(ov.email)}</a></p>` : ''}
        <p class="ct-note">Submissions go straight to STEM Echelon through Google Forms. Name and email are optional.</p>
        ${
          canEditContact || canAddContact
            ? `<div class="ie-card-bar">
                ${canEditContact ? `<button type="button" class="ie-mini-btn" data-ie-edit-site="site-contact">Edit Contact Info</button>` : ''}
                ${canAddContact ? `<button type="button" class="ie-mini-btn" data-ie-add="contact">+ Add Link</button>` : ''}
              </div>`
            : ''
        }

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

        <a class="ct-fallback-link" href="${esc(formUrl)}" target="_blank" rel="noopener noreferrer">Open Form Directly ↗</a>
      </section>

      <!-- RIGHT (60%): Embedded Google Feedback Form (no outer card frame) -->
      <section class="ct-right" aria-label="Community feedback form">
        <iframe
          class="ct-iframe"
          src="${esc(embedUrl)}"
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
