import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api, errorText, refreshReviews } from '../api'
import ProfileCard from './ProfileCard'
import ReviewSheet from './ReviewSheet'
import { Icon, Logo } from './ui'

// Skip a profile and move on (rather than showing an error) for these.
const SKIP = ['profile_updated', 'no_longer_needed', 'already_reviewed', 'no_such_user']

export default function Review({ state, notify, go }) {
  const user = state.user
  const [queue, setQueue] = useState(null) // null = loading
  const [loadErr, setLoadErr] = useState(null)
  const [cmd, setCmd] = useState(null)
  const [sheet, setSheet] = useState(null) // 'left' | 'right'
  const [cardKey, setCardKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const top = queue?.[0]

  const load = async () => {
    if (!user?.secret) return
    setLoadErr(null)
    try {
      setQueue(await api.queue(user))
    } catch (e) {
      setLoadErr(errorText(e))
      setQueue([])
    }
  }
  useEffect(() => { load() }, [user?.secret])

  const next = () => {
    setSheet(null)
    setErr(null)
    setCardKey((k) => k + 1)
    setQueue((q) => {
      const rest = q.slice(1)
      if (rest.length === 0) load()
      return rest
    })
  }

  useEffect(() => {
    const onKey = (e) => {
      if (sheet || !top || ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'ArrowLeft') setCmd({ dir: 'left', k: Date.now() })
      if (e.key === 'ArrowRight') setCmd({ dir: 'right', k: Date.now() })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, top])

  const submit = async (r) => {
    setBusy(true)
    setErr(null)
    try {
      await api.review(user, { ...r, username: top.username, version: top.version, source: 'stranger' })
      notify({ icon: '🎟️', text: `Sent. You earned 1 review of your own profile.` })
      refreshReviews()
      next()
    } catch (e) {
      if (SKIP.includes(e.message)) {
        notify({ icon: '↪️', text: errorText(e) })
        next()
      } else setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const credits = state.status?.credits

  return (
    <div className="discover">
      <header className="app-header">
        <Logo size="sm" />
        <div className="header-chips">
          {credits != null && <span className="chip-stat karma" title="Reviews of your profile still to come from strangers">🎟️ {credits}</span>}
        </div>
      </header>
      <p className="rv-intro">Would you swipe right? Every review you give earns you one from a stranger.</p>

      <div className="deck">
        {!user?.secret || queue === null ? (
          <div className="rv-loading"><span className="spinner dark" /></div>
        ) : top ? (
          <div className="card-wrap" key={top.username + top.version + cardKey}>
            <ProfileCard data={top.data} name={top.name} age={top.age} swipeable cmd={cmd} onSwipe={(dir) => setSheet(dir)} />
          </div>
        ) : (
          <motion.div className="empty" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="empty-emoji">🌱</div>
            <h3>No profiles waiting right now</h3>
            <p className="muted">{loadErr || "You've reviewed everyone in the queue. We're new, so it's small. Friends are the fastest way to get honest reviews."}</p>
            <button className="btn btn-primary btn-block" onClick={() => go('results')}>Share my link with friends</button>
            <button className="btn btn-ghost btn-block" onClick={() => { setQueue(null); load() }}>Check again</button>
          </motion.div>
        )}
      </div>

      {top && !sheet && (
        <div className="actions">
          <button className="act act-nope" onClick={() => setCmd({ dir: 'left', k: Date.now() })} aria-label="I'd pass">
            <Icon name="x" size={30} stroke={3} />
          </button>
          <button className="act act-like" onClick={() => setCmd({ dir: 'right', k: Date.now() })} aria-label="I'd swipe right">
            <Icon name="heart" size={30} fill="currentColor" stroke={1.5} />
          </button>
        </div>
      )}

      <AnimatePresence>
        {sheet && top && (
          <ReviewSheet
            key={sheet + top.username}
            name={top.name}
            photo={top.data.photos?.[0]?.src}
            verdict={sheet}
            busy={busy}
            error={err}
            reward="+1 🎟️"
            onCancel={() => { setSheet(null); setErr(null); setCardKey((k) => k + 1) }}
            onSubmit={submit}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
