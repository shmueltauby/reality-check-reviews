import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, unseenCount } from './store'
import { api, ensureAccount, parseLink } from './api'
import Landing from './components/Landing'
import Onboarding from './components/Onboarding'
import Review from './components/Review'
import Results from './components/Results'
import Profile from './components/Profile'
import MyProfile from './components/MyProfile'
import ReviewLinkPage from './components/ReviewLinkPage'
import TabBar from './components/TabBar'
import { Logo } from './components/ui'

const getRoute = () => (location.hash.replace('#/', '') || 'home').split('?')[0]

export default function App() {
  const [state, dispatch] = useStore()
  const [route, setRoute] = useState(getRoute)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const on = () => setRoute(getRoute())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = useCallback((r) => {
    location.hash = `/${r}`
    window.scrollTo(0, 0)
  }, [])

  const notify = useCallback((t) => setToast({ ...t, k: Date.now() }), [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), toast.ms || 2800)
    return () => clearTimeout(id)
  }, [toast])

  // Make sure this profile has a server account, then keep your reviews and credits in sync.
  useEffect(() => {
    const u = state.user
    if (!u) return
    if (!u.secret) {
      ensureAccount(u, dispatch).catch(() => {})
      return
    }
    let seen = null
    let alive = true
    const pull = async () => {
      try {
        const [reviews, status] = await Promise.all([api.myReviews(u), api.status(u)])
        if (!alive) return
        const fresh = seen ? reviews.filter((r) => !seen.has(r.id)) : []
        if (fresh.length && !location.hash.startsWith('#/u/')) {
          const r = fresh[0]
          notify({ icon: r.verdict === 'right' ? '❤️' : '👀', text: `New review: ${r.source === 'friend' ? 'a friend' : 'a stranger'} ${r.verdict === 'right' ? 'would swipe right' : 'told you why they\'d pass'}`, to: 'results', ms: 3500 })
        }
        seen = new Set(reviews.map((r) => r.id))
        dispatch({ type: 'reviews-set', reviews })
        dispatch({ type: 'status-set', status })
      } catch (e) {
        // The server no longer knows this device's key: make a fresh account.
        if (e.message === 'not_signed_in') dispatch({ type: 'account-reset' })
      }
    }
    pull()
    const t = setInterval(pull, 20000)
    window.addEventListener('focus', pull)
    window.addEventListener('rc-refresh', pull)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('focus', pull)
      window.removeEventListener('rc-refresh', pull)
    }
  }, [!!state.user, state.user?.id, state.user?.secret])

  if (route.startsWith('u/')) {
    const link = parseLink()
    if (link) return <ReviewLinkPage link={link} state={state} dispatch={dispatch} go={go} />
  }

  const inApp = ['review', 'results', 'me', 'profile'].includes(route)
  // Accounts made from a friend's link haven't said who they are or who they're into yet.
  const needsOnboard = inApp && (!state.user || !state.user.gender)

  if (route === 'home' || (!inApp && route !== 'start')) {
    return <Landing onStart={() => go(state.user ? 'profile' : 'start')} onReview={() => go(state.user ? 'review' : 'start')} hasUser={!!state.user} />
  }

  if (route === 'start' || needsOnboard) {
    return (
      <Onboarding
        initial={state.user}
        onDone={(user) => {
          const keep = !!state.user?.secret
          dispatch({ type: 'onboard', user, keep })
          if (keep) api.updateMe({ ...state.user, ...user }).catch(() => {})
          go('profile')
        }}
        onBack={() => go('home')}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className="app-side">
        <a href="#/home" className="side-logo"><Logo /></a>
        <p className="side-copy">Find out why they swipe left. Put your dating profile in front of real people and your friends. They say if they'd swipe right, and if not, exactly why.</p>
        <div className="side-stats">
          <div><b>{state.reviews.length}</b><span>reviews of you</span></div>
          <div><b>{state.status?.given ?? 0}</b><span>reviews given</span></div>
          <div><b>{state.status?.credits ?? '…'}</b><span>still coming</span></div>
        </div>
        <p className="side-hint"><kbd>←</kbd> pass &nbsp; <kbd>→</kbd> swipe right</p>
      </aside>

      <main className="phone">
        <div className="phone-inner">
          <AnimatePresence mode="wait">
            <motion.div key={route} className="screen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              {route === 'review' && <Review state={state} notify={notify} go={go} />}
              {route === 'results' && <Results state={state} dispatch={dispatch} notify={notify} go={go} />}
              {route === 'profile' && <MyProfile state={state} dispatch={dispatch} notify={notify} go={go} />}
              {route === 'me' && <Profile state={state} dispatch={dispatch} go={go} notify={notify} />}
            </motion.div>
          </AnimatePresence>

          <TabBar route={route} go={go} badge={unseenCount(state)} />

          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.k}
                className="toast"
                initial={{ opacity: 0, y: -20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.96 }}
                onClick={() => {
                  if (toast.to) go(toast.to)
                  setToast(null)
                }}
              >
                <span className="toast-icon">{toast.icon}</span>
                <span>{toast.text}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
