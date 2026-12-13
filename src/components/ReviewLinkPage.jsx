import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api, ensureAccount, errorText, suggestUsername, USERNAME_RE, LINK_PROMPT } from '../api'
import ProfileCard from './ProfileCard'
import ReviewSheet from './ReviewSheet'
import { Logo } from './ui'

// What a friend sees when they tap your link: your profile, and "would you swipe right?"
export default function ReviewLinkPage({ link, state, dispatch, go }) {
  const { username } = link
  const me = state.user
  const isOwner = me?.username === username
  const [owner, setOwner] = useState(undefined) // undefined = loading, null = not found
  const [verdict, setVerdict] = useState(null)
  const [anon, setAnon] = useState(true)
  const [draft, setDraft] = useState(null) // the review waiting on sign-up
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [sent, setSent] = useState(null)

  const load = () => api.profile(username).then(setOwner).catch(() => setOwner(undefined))
  useEffect(() => { load() }, [username])

  const send = async (review, sender = me) => {
    if (!sender) return setDraft(review)
    setBusy(true)
    setErr(null)
    try {
      const from = await ensureAccount(sender, dispatch)
      await api.review(from, { ...review, username, version: owner.version, source: 'friend', anon })
      setSent({ anon, verdict: review.verdict })
      setVerdict(null)
    } catch (e) {
      if (e.message === 'profile_updated') load()
      setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const bg = { background: `linear-gradient(160deg, ${LINK_PROMPT.theme[0]}, ${LINK_PROMPT.theme[1]})` }

  if (owner === null) {
    return (
      <div className="al" style={bg}>
        <div className="al-inner al-sent">
          <a href="#/home" className="al-logo"><Logo size="sm" /></a>
          <span className="al-sent-emoji">🤷</span>
          <h2>Link not found</h2>
          <p>@{username} doesn't exist, changed their username, or hasn't sent a profile out yet.</p>
          <button className="al-own" onClick={() => go(me ? 'profile' : 'start')}>Get honest reviews of mine</button>
        </div>
      </div>
    )
  }

  return (
    <div className="al" style={bg}>
      <div className="al-inner">
        <a href="#/home" className="al-logo"><Logo size="sm" /></a>
        {isOwner && <div className="al-banner">👀 This is your link. Here's what your friends see.</div>}

        <AnimatePresence mode="wait">
          {sent ? (
            <motion.div key="sent" className="al-sent" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <span className="al-sent-emoji">{sent.verdict === 'right' ? '❤️' : '🙏'}</span>
              <h2>Sent!</h2>
              <p>{sent.anon ? `${owner.name} will never know it was you.` : `${owner.name} will see it's from you.`} Honest feedback is a real favour.</p>
              <button className="al-own" onClick={() => go(me?.secret && state.mine ? 'results' : me ? 'profile' : 'start')}>Now get honest reviews of yours</button>
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
              <h1 className="lp-title">{owner ? <>{owner.name} wants to know:</> : '…'}<br /><span>would you swipe right?</span></h1>
              <div className="lp-card">
                {owner === undefined ? <div className="rv-loading"><span className="spinner" /></div> : <ProfileCard data={owner.data} name={owner.name} age={owner.age} />}
              </div>
              <p className="lp-tip">Tap the sides of the card to see every photo and prompt.</p>
              {owner && !isOwner && (
                <div className="lp-actions">
                  <button className="lp-btn pass" onClick={() => setVerdict('left')}>✋ I'd pass</button>
                  <button className="lp-btn yes" onClick={() => setVerdict('right')}>❤️ I'd swipe right</button>
                </div>
              )}
              {isOwner && <button className="al-own" onClick={() => go('results')}>Back to my reviews</button>}
              {err && !verdict && <p className="al-warn">{err}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {verdict && owner && (
          <ReviewSheet
            key={verdict}
            name={owner.name}
            photo={owner.data.photos?.[0]?.src}
            verdict={verdict}
            busy={busy}
            error={err}
            onCancel={() => { setVerdict(null); setErr(null) }}
            onSubmit={(r) => send(r)}
          >
            <button className={`lp-anon ${anon ? 'on' : ''}`} onClick={() => setAnon(!anon)}>
              <span className="rt-switch"><i /></span>
              <span>
                <b>Stay anonymous</b>
                <small>{anon ? `${owner.name} won't see who sent it.` : `${owner.name} will see ${me ? me.name : 'your first name'}.`}</small>
              </span>
            </button>
          </ReviewSheet>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {draft && (
          <SignupSheet
            owner={owner.name}
            anon={anon}
            onClose={() => setDraft(null)}
            onDone={(user) => {
              dispatch({ type: 'onboard', user })
              dispatch({ type: 'account', id: user.id, secret: user.secret, username: user.username })
              const r = draft
              setDraft(null)
              send(r, user)
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function SignupSheet({ owner, anon, onClose, onDone }) {
  const [name, setName] = useState('')
  const [handle, setHandle] = useState('')
  const [age, setAge] = useState('')
  const suggested = useMemo(() => suggestUsername(name), [name])
  const username = handle || (name.trim().length >= 2 ? suggested : '')
  const ageN = parseInt(age, 10)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const ok = name.trim().length >= 2 && USERNAME_RE.test(username) && ageN >= 18 && ageN < 100 && !busy
  const submit = async (e) => {
    e.preventDefault()
    if (!ok) return
    setBusy(true)
    setErr(null)
    try {
      const acc = await api.createAccount({ name: name.trim(), username, age: ageN })
      onDone({ name: name.trim(), age: ageN, showMe: 'all', ...acc })
    } catch (e2) {
      setErr(errorText(e2))
      setBusy(false)
    }
  }
  return (
    <>
      <motion.div className="al-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className="al-sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
        <div className="sheet-grabber" />
        <h3>One quick step</h3>
        <p className="muted">Takes 10 seconds. Accounts keep reviews free of spam and trolls. {anon ? `You're anonymous, so ${owner} will never see who you are.` : `${owner} will see your first name.`}</p>
        <form onSubmit={submit}>
          <label className="field">
            <span>First name</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="e.g. Sam" />
          </label>
          <label className="field">
            <span>Username</span>
            <div className="al-handle"><i>@</i><input value={username} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20))} placeholder="yourname" /></div>
          </label>
          <label className="field">
            <span>Age</span>
            <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={2} placeholder="18+" />
          </label>
          {age && ageN < 18 && <p className="err">You need to be 18+ to use Reality Check.</p>}
          {err && <p className="err">{err}</p>}
          <button className="al-send" type="submit" disabled={!ok}>{busy ? 'Creating…' : 'Create account & send'}</button>
          <p className="al-fine center">No password: your account lives on this device. You also get your own link to share.</p>
        </form>
      </motion.div>
    </>
  )
}
