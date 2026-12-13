import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { reasonById, likeById, TIPS, TONES } from '../data'
import { api, errorText, refreshReviews, submitProfile, linkFor, LINK_PROMPT, storyImage, shareImage } from '../api'
import { timeAgo } from '../store'
import { Icon } from './ui'

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0)

export default function Results({ state, dispatch, notify, go }) {
  const { mine, submitted, reviews, status, user } = state
  const versions = useMemo(() => [...new Set([...(submitted ? [submitted.serverVersion] : []), ...reviews.map((r) => r.version)])].sort((a, b) => b - a), [reviews, submitted])
  const [ver, setVer] = useState(null)
  const [boost, setBoost] = useState(false)
  const [busy, setBusy] = useState(false)
  const v = ver ?? versions[0]
  const list = reviews.filter((r) => r.version === v)
  const edited = mine && submitted && mine.version !== submitted.localVersion

  useEffect(() => {
    if (reviews.length) dispatch({ type: 'reviews-seen', ids: reviews.map((r) => r.id) })
  }, [reviews.length])

  const send = async () => {
    setBusy(true)
    try {
      const version = await submitProfile(user, mine, dispatch)
      setVer(version)
      notify({ icon: '📬', text: 'Your profile is out for review.' })
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!mine) {
    return (
      <div className="results scroll">
        <Head />
        <div className="empty-card">
          <span className="empty-emoji">🪞</span>
          <h3>First, your profile</h3>
          <p className="muted">Import it from Tinder, Hinge or Bumble, or build one here. Then strangers and friends tell you if they'd swipe right, and why not.</p>
          <button className="btn btn-primary btn-block" onClick={() => go('profile')}>Add my profile</button>
        </div>
      </div>
    )
  }

  return (
    <div className="results scroll">
      <Head />

      {mine.sample && !submitted ? (
        <div className="empty-card">
          <span className="empty-emoji">🧪</span>
          <h3>That's the sample profile</h3>
          <p className="muted">It's only for trying the scanner, so it can't go to real people. Import or add your own profile to get reviews.</p>
          <button className="btn btn-primary btn-block" onClick={() => go('profile')}>Add my profile</button>
        </div>
      ) : !submitted ? (
        <div className="empty-card">
          <span className="empty-emoji">📬</span>
          <h3>Your profile isn't out yet</h3>
          <p className="muted">Send it out and it goes into the review queue and to your friend link. Strangers only ever see your first name and age.</p>
          <button className="btn btn-primary btn-block" onClick={send} disabled={busy}>{busy ? <span className="spinner" /> : 'Get honest reviews'}</button>
        </div>
      ) : (
        <>
          {edited && (
            <div className="rs-banner">
              <span>You've edited your profile since you sent it. Test the new version?</span>
              <button className="btn btn-sm btn-dark" onClick={send} disabled={busy}>{busy ? <span className="spinner" /> : 'Send v' + mine.version}</button>
            </div>
          )}

          {versions.length > 1 && (
            <div className="rs-versions">
              {versions.map((x) => (
                <button key={x} className={`chip ${x === v ? 'on' : ''}`} onClick={() => setVer(x)}>
                  Version {x} <small>{reviews.filter((r) => r.version === x).length}</small>
                </button>
              ))}
            </div>
          )}

          {list.length === 0 ? (
            <div className="empty-card">
              <span className="empty-emoji">⏳</span>
              <h3>In the queue</h3>
              <p className="muted">Reviews show up here as people swipe on you. We're new, so strangers can be slow. Your friends are the fastest way in.</p>
            </div>
          ) : (
            <Summary list={list} />
          )}
        </>
      )}

      <ShareCard user={user} mine={mine} notify={notify} disabled={!submitted} />

      {submitted && (
        <div className="rs-credits">
          <div>
            <b>🎟️ {status?.credits ?? '…'} stranger reviews still coming</b>
            <p className="muted small">Each review you give earns you one more. You've given {status?.given ?? 0}.</p>
          </div>
          <div className="rs-credit-actions">
            <button className="btn btn-sm btn-dark" onClick={() => go('review')}>Review others</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setBoost(true)}>Get reviews faster</button>
          </div>
        </div>
      )}

      {list.length > 0 && <Notes list={list} user={user} dispatch={dispatch} notify={notify} />}

      <AnimatePresence>{boost && <Boost state={state} dispatch={dispatch} notify={notify} onClose={() => setBoost(false)} />}</AnimatePresence>
    </div>
  )
}

function Head() {
  return (
    <header className="rs-head">
      <span className="eyebrow-sm brand">Your reviews</span>
      <h2>Would they swipe right?</h2>
    </header>
  )
}

function Summary({ list }) {
  const right = list.filter((r) => r.verdict === 'right')
  const left = list.filter((r) => r.verdict === 'left')
  const by = (src) => list.filter((r) => r.source === src)
  const count = (rows, key) => {
    const m = {}
    rows.forEach((r) => r[key].forEach((id) => { m[id] = (m[id] || 0) + 1 }))
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }
  const reasons = count(left, 'reasons')
  const likes = count(right, 'likes')
  const share = pct(right.length, list.length)
  return (
    <>
      <div className="rs-hero">
        <div className="rs-big">
          <b className="grad-text">{share}%</b>
          <span>would swipe right</span>
        </div>
        <div className="rs-split">
          <span><b>{list.length}</b> review{list.length === 1 ? '' : 's'}</span>
          {['stranger', 'friend'].map((src) => by(src).length > 0 && (
            <span key={src}>{src === 'stranger' ? 'Strangers' : 'Friends'}: <b>{pct(by(src).filter((r) => r.verdict === 'right').length, by(src).length)}%</b> of {by(src).length}</span>
          ))}
        </div>
      </div>
      {list.length < 5 && <p className="hint"><Icon name="info" size={14} /> Early read. Patterns get reliable around 10 reviews.</p>}

      {reasons.length > 0 && (
        <div className="rs-block">
          <h4 className="list-title">Why they'd pass</h4>
          {reasons.map(([id, n], i) => (
            <div className="bar-row" key={id}>
              <div className="bar-label"><span>{reasonById[id]?.emoji} {reasonById[id]?.label || id}</span><b>{n} of {left.length}</b></div>
              <div className="bar"><motion.i initial={{ width: 0 }} animate={{ width: `${pct(n, left.length)}%` }} transition={{ duration: 0.7, delay: i * 0.06 }} /></div>
            </div>
          ))}
          {TIPS[reasons[0][0]] && (
            <div className="rs-fix"><b>Fix this first</b><p>{TIPS[reasons[0][0]]}</p></div>
          )}
        </div>
      )}

      {likes.length > 0 && (
        <div className="rs-block">
          <h4 className="list-title">What's working</h4>
          <div className="wins">{likes.map(([id, n]) => <span key={id}>{likeById[id]?.emoji} {likeById[id]?.label || id} · {n}</span>)}</div>
        </div>
      )}
    </>
  )
}

function Notes({ list, user, dispatch, notify }) {
  const block = async (r) => {
    if (!confirm('Block this reviewer? Their reviews disappear and they can\'t review you again. You still won\'t see who it was.')) return
    try {
      await api.block(user, r.id)
      refreshReviews()
      notify({ icon: '🚫', text: 'Blocked. Their reviews are gone.' })
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
    }
  }
  return (
    <div className="rs-block">
      <h4 className="list-title">Every review</h4>
      <div className="rs-notes">
        {list.map((r) => {
          const tags = r.verdict === 'left' ? r.reasons.map((id) => reasonById[id]) : r.likes.map((id) => likeById[id])
          const tone = TONES.find((t) => t.id === r.tone)
          return (
            <div key={r.id} className={`rs-note ${r.verdict}`}>
              <div className="rs-note-top">
                <span className={`rs-verdict ${r.verdict}`}>{r.verdict === 'right' ? '❤️ Would swipe right' : '✋ Would pass'}</span>
                <small>{r.source === 'stranger' ? 'Stranger' : r.fromName ? `${r.fromName} (friend)` : 'A friend'}{tone ? ` · ${tone.emoji} ${tone.label}` : ''} · {timeAgo(r.at)}</small>
              </div>
              {tags.length > 0 && <div className="rs-tags">{tags.filter(Boolean).map((t) => <em key={t.id}>{t.emoji} {t.label}</em>)}</div>}
              {r.note && <p>“{r.note}”</p>}
              <button className="rs-block-btn" onClick={() => block(r)}>Block</button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ShareCard({ user, mine, notify, disabled }) {
  const [busy, setBusy] = useState(false)
  const [how, setHow] = useState(false)
  if (!user?.username) return null
  const link = linkFor(user)
  const copy = async () => {
    try { await navigator.clipboard.writeText(link) } catch {}
    notify({ icon: '🔗', text: 'Link copied. Paste it into an Instagram Link sticker or a group chat.' })
  }
  const share = async () => {
    setBusy(true)
    try { await navigator.clipboard.writeText(link) } catch {}
    const file = await storyImage({ prompt: LINK_PROMPT, username: user.username, name: user.name, photo: mine?.photos?.[0]?.src })
    const res = await shareImage(file)
    setBusy(false)
    if (res === 'downloaded') notify({ icon: '📲', text: 'Story image saved and link copied. Post it with a Link sticker.' })
    else if (res === 'shared') notify({ icon: '🔗', text: 'Link copied. Add it with a Link sticker on your Story.' })
  }
  return (
    <div className={`rs-share ${disabled ? 'off' : ''}`}>
      <div className="rs-share-top">
        <span className="rs-share-emoji">🙋</span>
        <div>
          <b>Ask your friends</b>
          <p className="muted small">They see your profile and swipe. They can stay anonymous.</p>
        </div>
      </div>
      {disabled ? (
        <p className="muted small">Send your profile out first, then share your link.</p>
      ) : (
        <>
          <div className="ml-url"><span>{link.replace(/^https?:\/\//, '')}</span></div>
          <div className="rs-share-btns">
            <button className="btn btn-ghost" onClick={copy}><Icon name="send" size={16} /> Copy link</button>
            <button className="btn ml-share" onClick={share} disabled={busy}>{busy ? <span className="spinner" /> : <><Icon name="download" size={16} /> Share to Story</>}</button>
          </div>
          <button className="ml-howto-btn" onClick={() => setHow(!how)}>How do I add the link on Instagram? <span>{how ? '−' : '+'}</span></button>
          <AnimatePresence>
            {how && (
              <motion.ol className="ml-howto" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                <li>Tap <b>Share to Story</b>. On your phone pick Instagram → Story. On a computer the image downloads; post it from your phone.</li>
                <li>Your link is already copied. In the story editor tap the <b>sticker</b> icon, then <b>Link</b>, and paste it.</li>
                <li>Drop the sticker on the dashed spot and post.</li>
              </motion.ol>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  )
}

// Payments aren't built. This shows the offer, says so plainly, and gives a one-time free boost.
function Boost({ state, dispatch, notify, onClose }) {
  const [stage, setStage] = useState('offer')
  const [busy, setBusy] = useState(false)
  const claimed = state.status?.boost_claimed
  const claim = async () => {
    setBusy(true)
    try {
      await api.claimBoost(state.user)
      refreshReviews()
      notify({ icon: '🎟️', text: '5 extra stranger reviews added.' })
      onClose()
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
        <div className="sheet-grabber" />
        <button className="icon-btn sheet-close" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        {stage === 'offer' ? (
          <>
            <h3 className="boost-title">Get reviews faster</h3>
            <p className="muted">Jump the queue so more strangers see you first.</p>
            <div className="pw-plans">
              {[['10 reviews', 'within a day', '$4.99'], ['30 reviews', 'within a day, plus a written summary', '$9.99']].map(([t, d, p]) => (
                <button key={t} className="pw-plan" onClick={() => setStage('soon')}>
                  <span className="pw-plan-main"><b>{t}</b><small>{d}</small></span>
                  <span className="pw-price"><b>{p}</b></span>
                </button>
              ))}
            </div>
            <p className="fine">Reviewing others is always free, and earns you reviews.</p>
          </>
        ) : (
          <>
            <h3 className="boost-title">Payments aren't live yet</h3>
            <p className="muted">Thanks for wanting in. Nothing was charged.</p>
            {claimed ? (
              <p className="muted small">You've already used your free boost. Reviewing others earns more.</p>
            ) : (
              <button className="btn btn-primary btn-block btn-lg" onClick={claim} disabled={busy}>{busy ? <span className="spinner" /> : 'Take 5 free reviews instead'}</button>
            )}
            <button className="btn btn-text btn-block" onClick={onClose}>Close</button>
          </>
        )}
      </motion.div>
    </>
  )
}
