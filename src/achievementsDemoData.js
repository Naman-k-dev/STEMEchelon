/**
 * TEMPORARY LOCAL DEMO DATA FOR #/achievements (THE ECHELON SPOTLIGHT).
 *
 * Disabled by default. Activated ONLY when BOTH conditions hold:
 *   1. window.ECHELON_DEMO_ACHIEVEMENTS === true
 *   2. Running in a local development context (localhost / 127.0.0.1 / [::1] / file:)
 *
 * Never written to cloud.store.records, Firebase, or localStorage.
 */

export function isLocalDevContext() {
  if (typeof window === 'undefined' || !window.location) return false
  const host = String(window.location.hostname || '').toLowerCase()
  const proto = String(window.location.protocol || '').toLowerCase()
  return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

export function isDemoAchievementsEnabled() {
  if (typeof window === 'undefined') return false
  return window.ECHELON_DEMO_ACHIEVEMENTS === true && isLocalDevContext()
}

export const DEMO_ACHIEVEMENTS = [
  {
    id: 'demo-achievement-01',
    section: 'achievements',
    title: 'Robotics Innovation Challenge',
    achievementDate: '2026-11-15',
    result: 'First Place — DEMO ONLY',
    category: 'Robotics / Engineering',
    eventName: 'Demo Engineering Showcase',
    teamName: 'Demo Robotics Team',
    coverUrl: 'assets/achievements/demo-robotics.webp',
    description:
      'A temporary achievement record created to test the STEM Echelon slideshow, timeline, image presentation, and achievement detail viewer.',
    featured: true,
    status: 'published',
    hidden: false,
    demoOnly: true,
  },
  {
    id: 'demo-achievement-02',
    section: 'achievements',
    title: 'Student Coding Hackathon',
    achievementDate: '2026-09-08',
    result: 'Finalist — DEMO ONLY',
    category: 'Technology / Programming',
    eventName: 'Demo Software Sprint',
    teamName: 'Demo Development Team',
    coverUrl: 'assets/achievements/demo-coding.webp',
    description:
      'A temporary coding achievement created to test timeline ordering, cinematic transitions, creator information, and detailed achievement interactions.',
    featured: true,
    status: 'published',
    hidden: false,
    demoOnly: true,
  },
  {
    id: 'demo-achievement-03',
    section: 'achievements',
    title: 'Science & Innovation Exhibition',
    achievementDate: '2025-12-20',
    result: 'Special Recognition — DEMO ONLY',
    category: 'Science / Research',
    eventName: 'Demo Annual Exhibition',
    teamName: 'Demo Science Team',
    coverUrl: 'assets/achievements/demo-science.webp',
    description:
      'A temporary science achievement used to verify historical milestone rendering, year navigation, slideshow controls, and image previews.',
    featured: true,
    status: 'published',
    hidden: false,
    demoOnly: true,
  },
]
