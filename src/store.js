import { useEffect, useReducer } from 'react'
import { analyzeProfile } from './analyze'

// Separate key from the original Reality Check app: both can be served from the same site.
const KEY = 'reality-check-reviews:v1'

export const initialState = () => ({
  user: null, // { name, age, gender, showMe, id, secret, username }
  mine: null, // your profile: { source, photos, bio, prompts, job, interests, stats, version }
  history: [], // [{ version, score, at }] local scanner history
  submitted: null, // { localVersion, serverVersion, at } last version sent for review
  reviews: [], // reviews of your profile, from the server
  seen: [], // review ids you've looked at
  status: null, // { credits, boost_claimed, version, given, received } from the server
  tracker: { before: '', after: '' },
})

function reducer(s, a) {
  switch (a.type) {
    case 'onboard': // keeps an existing account (e.g. made from a friend's link)
      return { ...s, user: { ...(a.keep ? s.user : {}), ...a.user } }
    case 'account': // server account (id, secret, username) for this profile
      if (!s.user) return s
      return { ...s, user: { ...s.user, id: a.id, secret: a.secret, username: a.username } }
    case 'account-reset': {
      const { id, secret, ...rest } = s.user || {}
      return s.user ? { ...s, user: rest, reviews: [], status: null, submitted: null } : s
    }
    case 'set-username':
      return { ...s, user: { ...s.user, username: a.username } }
    case 'profile-save': {
      const version = (s.mine?.version || 0) + 1
      const mine = { ...a.profile, version }
      const { score } = analyzeProfile(mine)
      const tracker = !s.tracker.before && mine.stats?.perWeek ? { ...s.tracker, before: String(Math.max(1, Math.round(mine.stats.perWeek))) } : s.tracker
      return { ...s, mine, tracker, history: [...s.history, { version, score, at: Date.now() }] }
    }
    case 'submitted':
      return { ...s, submitted: { localVersion: s.mine?.version, serverVersion: a.version, at: Date.now() } }
    case 'reviews-set':
      return { ...s, reviews: a.reviews }
    case 'status-set':
      return { ...s, status: a.status }
    case 'reviews-seen':
      return { ...s, seen: [...new Set([...s.seen, ...a.ids])] }
    case 'review-removed':
      return { ...s, reviews: s.reviews.filter((r) => !a.ids.includes(r.id)) }
    case 'tracker':
      return { ...s, tracker: { ...s.tracker, ...a.tracker } }
    case 'reset-all':
      return initialState()
    default:
      return s
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...initialState(), ...JSON.parse(raw) }
  } catch {}
  return initialState()
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {}
  }, [state])
  return [state, dispatch]
}

export const unseenCount = (s) => s.reviews.filter((r) => !s.seen.includes(r.id)).length

export function timeAgo(t) {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}
