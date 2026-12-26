import { store } from './cloud'
import { esc } from './content'
import { renderProjectsHTML, mountProjectsShowcase, destroyProjectsShowcase } from './projectsShowcase'
import { renderAchievementsHTML, mountAchievementsSpotlight, destroyAchievementsSpotlight } from './achievementsSpotlight'
import { renderInlineSectionBar } from './inlineEditor'

/* -------------------------------------------------------------------------- */
/*  Cross-Relationship Helpers (Genuine Published IDs Only)                   */
/* -------------------------------------------------------------------------- */

export function getRelatedLinks(records = store?.records || []) {
  const list = Array.isArray(records) ? records : []
  const pub = list.filter((r) => r && !r.hidden && (!r.status || r.status === 'published'))
  const projects = pub.filter((r) => r.section === 'projects' && String(r.title || '').trim())
  const achievements = pub.filter((r) => r.section === 'achievements' && String(r.title || '').trim() && !r.demoOnly)
  const projMap = new Map(projects.map((p) => [String(p.id), p]))
  const achMap = new Map(achievements.map((a) => [String(a.id), a]))
  const links = []
  for (const a of achievements) {
    const pid = String(a.relatedProjectId || '').trim()
    if (pid && projMap.has(pid)) {
      links.push({
        achievementId: String(a.id),
        achievementTitle: String(a.title),
        projectId: pid,
        projectTitle: String(projMap.get(pid).title),
      })
    }
  }
  for (const p of projects) {
    const aid = String(p.relatedAchievementId || '').trim()
    if (aid && achMap.has(aid) && !links.some((l) => l.projectId === String(p.id) && l.achievementId === aid)) {
      links.push({
        achievementId: aid,
        achievementTitle: String(achMap.get(aid).title),
        projectId: String(p.id),
        projectTitle: String(p.title),
      })
    }
  }
  return { projects, achievements, links }
}

/* -------------------------------------------------------------------------- */
/*  Public HTML Render                                                        */
/* -------------------------------------------------------------------------- */

export function renderShowcaseHTML() {
  const { projects, achievements, links } = getRelatedLinks()
  return `<div class="sh-root" id="sh-root">
    <section class="sh-hero" aria-labelledby="sh-title">
      <div class="sh-top-bar">
        <button type="button" class="back" data-back>← Return to Library</button>
        <span class="sh-mono-tag">STEM ECHELON / PROJECTS &amp; ACHIEVEMENTS / VOL. 03</span>
      </div>
      <div class="sh-hero-row">
        <div>
          <h1 id="sh-title" tabindex="-1">WHAT WE BUILD.<br>WHAT WE ACHIEVE.</h1>
          <p class="sh-sub">Explore the projects we create and the milestones we achieve, all in one place.</p>
        </div>
        <div class="sh-jump-row" role="navigation" aria-label="Showcase sections">
          <button type="button" class="sh-pill" id="sh-jump-projects">Projects</button>
          <button type="button" class="sh-pill" id="sh-jump-achievements">Achievements</button>
        </div>
      </div>
      ${renderInlineSectionBar(['projects', 'achievements'], 'showcase', 'Projects & Achievements')}

      ${
        links.length
          ? `<div class="sh-links">
              <span class="sh-mono-tag">CONNECTED WORK</span>
              <div class="sh-links-row">
                ${links
                  .map(
                    (l) => `<div class="sh-link-pair">
                      <span><strong>${esc(l.projectTitle)}</strong> → ${esc(l.achievementTitle)}</span>
                    </div>`,
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
    </section>

    <section class="sh-band" id="showcase-projects" aria-label="Projects">
      ${renderProjectsHTML({ embedded: true })}
    </section>

    <section class="sh-band sh-band--ach" id="showcase-achievements" aria-label="Achievements">
      ${renderAchievementsHTML({ embedded: true })}
    </section>

    <footer class="sh-foot">
      <button type="button" class="sh-pill" data-to="library">← Return to Library</button>
      <button type="button" class="sh-pill" data-page="stem">Explore STEM Universe ↗</button>
    </footer>
  </div>`
}

/* -------------------------------------------------------------------------- */
/*  Lifecycle                                                                 */
/* -------------------------------------------------------------------------- */

let cleanupFns = []

export function destroyShowcaseHub() {
  destroyProjectsShowcase()
  destroyAchievementsSpotlight()
  cleanupFns.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
  cleanupFns = []
  document.body.classList.remove('on-showcase')
}

export function mountShowcaseHub(initialSection = 'projects') {
  destroyShowcaseHub()
  const root = document.getElementById('sh-root')
  if (!root) return
  document.body.classList.add('on-showcase')

  const on = (el, evt, fn) => {
    if (!el) return
    el.addEventListener(evt, fn)
    cleanupFns.push(() => el.removeEventListener(evt, fn))
  }

  // Never show temporary demo achievements in Showcase production
  mountProjectsShowcase()
  mountAchievementsSpotlight()

  const goProjects = () => {
    history.replaceState(history.state, '', '#/showcase/projects')
    document.getElementById('showcase-projects')?.scrollIntoView({ behavior: 'smooth' })
  }
  const goAchievements = () => {
    history.replaceState(history.state, '', '#/showcase/achievements')
    document.getElementById('showcase-achievements')?.scrollIntoView({ behavior: 'smooth' })
  }
  on(document.getElementById('sh-jump-projects'), 'click', goProjects)
  on(document.getElementById('sh-jump-achievements'), 'click', goAchievements)

  if (initialSection === 'achievements') {
    const id = setTimeout(() => {
      document.getElementById('showcase-achievements')?.scrollIntoView({ behavior: 'auto' })
    }, 60)
    cleanupFns.push(() => clearTimeout(id))
  }
}
