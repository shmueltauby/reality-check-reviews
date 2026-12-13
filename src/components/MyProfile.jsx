import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SOURCES, PROMPT_QUESTIONS, PROMPT_HINTS, INTERESTS, bioIdeas, analyzeProfile, readPhoto } from '../analyze'
import { Icon } from './ui'
import { readExport, dataInsights, IMPORTS } from '../importers'
import { submitProfile, errorText } from '../api'

const srcLabel = (id) => SOURCES.find((s) => s.id === id)?.label || 'your app'

export default function MyProfile({ state, dispatch, notify, go }) {
  const [editing, setEditing] = useState(!state.mine)
  const [analyzing, setAnalyzing] = useState(null)

  if (analyzing) {
    return (
      <Analyzing
        profile={analyzing}
        onDone={() => {
          dispatch({ type: 'profile-save', profile: analyzing })
          setAnalyzing(null)
          setEditing(false)
        }}
      />
    )
  }
  if (editing || !state.mine) {
    return (
      <ImportWizard
        initial={state.mine}
        onCancel={state.mine ? () => setEditing(false) : null}
        onSubmit={(p) => setAnalyzing(p)}
      />
    )
  }
  return <Report state={state} dispatch={dispatch} notify={notify} go={go} onPatch={() => setEditing(true)} />
}

/* ---------------------------------------------------------------- Import wizard */

const SAMPLE = {
  source: 'hinge',
  photoUrls: ['./sample/1.jpg', './sample/2.jpg'],
  bio: 'Love to travel, fluent in sarcasm and looking for my partner in crime. No drama please 🙏',
  prompts: [
    { q: 'My simple pleasures', a: 'Coffee' },
    { q: 'The way to win me over is', a: 'Ask me' },
    { q: 'Typical Sunday', a: '' },
  ],
}

function ImportWizard({ initial, onSubmit, onCancel }) {
  const [step, setStep] = useState(initial ? 1 : 0)
  const [source, setSource] = useState(initial?.source || null)
  const [photos, setPhotos] = useState(initial?.photos || [])
  const [bio, setBio] = useState(initial?.bio || '')
  const [prompts, setPrompts] = useState(initial?.prompts || [])
  const [job, setJob] = useState(initial?.job || '')
  const [interests, setInterests] = useState(initial?.interests || [])
  const [ideaSeed, setIdeaSeed] = useState(null)
  const [stats, setStats] = useState(initial?.stats || null)
  const [sample, setSample] = useState(!!initial?.sample) // stock photos: never sent to real reviewers
  const [mode, setMode] = useState('manual') // apps with an export: 'file' (upload) | 'found' (summary) | 'manual'
  const [found, setFound] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const fileRef = useRef(null)
  const scroller = useRef(null)
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [step])

  const pickSource = (id) => {
    setSource(id)
    setMode(IMPORTS[id] && !initial ? 'file' : 'manual')
    if (!initial) {
      const n = SOURCES.find((s) => s.id === id).prompts
      setPrompts(PROMPT_QUESTIONS.slice(0, n).map((q) => ({ q, a: '' })))
    }
    setStep(1)
  }

  const addFiles = async (files) => {
    setErr('')
    const list = [...files].filter((f) => f.type.startsWith('image/')).slice(0, 6 - photos.length)
    if (!list.length) return
    setBusy(true)
    try {
      const read = await Promise.all(list.map(readPhoto))
      setPhotos((p) => [...p, ...read].slice(0, 6))
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  const useSample = async () => {
    setBusy(true)
    const read = await Promise.all(SAMPLE.photoUrls.map((u) => fetch(u).then((r) => r.blob()).then(readPhoto)))
    setSource(SAMPLE.source)
    setSample(true)
    setPhotos(read)
    setBio(SAMPLE.bio)
    setPrompts(SAMPLE.prompts)
    setBusy(false)
    setStep(2)
  }

  const label = srcLabel(source)
  const isNew = source === 'rc'
  const draft = { source, photos, bio, prompts, job, interests, ...(sample ? { sample: true } : {}) }
  const live = useMemo(() => analyzeProfile(draft), [source, photos, bio, prompts])
  const ideas = ideaSeed === null ? [] : bioIdeas(interests, job.trim(), ideaSeed)
  const toggleInterest = (t) => setInterests((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : xs.length < 5 ? [...xs, t] : xs))

  return (
    <div className="mine scroll" ref={scroller}>
      <div className="wiz-top">
        {(step > 0 || onCancel) && (
          <button className="icon-btn" onClick={() => (step > (initial ? 1 : 0) ? setStep(step - 1) : onCancel?.())} aria-label="Back">
            <Icon name="back" size={20} />
          </button>
        )}
        <div className="wiz-dots">{[0, 1, 2].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>
          {step === 0 && (
            <>
              <span className="eyebrow-sm brand">Get more matches</span>
              <h2 className="wiz-title">Let's build your profile</h2>
              <p className="muted">Start a fresh one here, or port the profile you already use. Either way we'll show you what's costing you matches.</p>
              <motion.button whileTap={{ scale: 0.98 }} className="fresh" onClick={() => pickSource('rc')}>
                <span className="fresh-icon"><Icon name="sparkle" size={22} /></span>
                <span className="fresh-text">
                  <b>Create a new profile</b>
                  <small>Built here with live coaching: bio ideas, prompt tips and a score that updates as you type.</small>
                </span>
                <Icon name="arrow" size={18} />
              </motion.button>
              <div className="or"><span>or port it from</span></div>
              <div className="source-grid">
                {SOURCES.filter((s) => !s.native).map((s) => (
                  <motion.button key={s.id} whileTap={{ scale: 0.97 }} className={`source ${source === s.id ? 'on' : ''}`} onClick={() => pickSource(s.id)}>
                    <span className={`source-mark src-${s.id}`}>{s.label[0]}</span>
                    <b>{s.label}</b>
                    {IMPORTS[s.id] && <em className="auto-tag">Auto-import</em>}
                  </motion.button>
                ))}
              </div>
              <div className="privacy">
                <Icon name="shield" size={18} />
                <span>We <b>never</b> ask for your dating app login. Your photos and text stay on this device until you send your profile out for review.</span>
              </div>
              <button className="btn btn-text btn-block" onClick={useSample} disabled={busy}>
                {busy ? <span className="spinner dark" /> : 'No profile handy? Try a sample one'}
              </button>
            </>
          )}

          {step === 1 && IMPORTS[source] && mode === 'file' && (
            <DataImport
              app={source}
              onFound={(res) => {
                setSample(!!res.sample)
                setPhotos(res.profile.photos)
                setBio(res.profile.bio)
                setJob(res.profile.job)
                setInterests(res.profile.interests)
                if (res.profile.prompts.length) setPrompts(res.profile.prompts)
                setStats(res.profile.stats)
                setFound(res)
                setMode('found')
              }}
              onManual={() => setMode('manual')}
            />
          )}

          {step === 1 && IMPORTS[source] && mode === 'found' && found && (
            <DataFound app={source} found={found} onContinue={() => setStep(2)} onEditPhotos={() => setMode('manual')} onRedo={() => setMode('file')} />
          )}

          {step === 1 && (!IMPORTS[source] || mode === 'manual') && (
            <>
              <span className="eyebrow-sm brand">{isNew ? 'New profile' : label} · Step 1 of 2</span>
              <h2 className="wiz-title">{isNew ? 'Add your best photos' : 'Add your photos'}</h2>
              <p className="muted">{isNew ? 'Lead with a clear, smiling solo shot. Then show your life: a hobby, a trip, a full-body pic.' : `Same order as on ${label}. Screenshots work too.`}</p>
              <div className="photo-grid">
                {Array.from({ length: 6 }).map((_, i) => {
                  const ph = photos[i]
                  return ph ? (
                    <motion.div key={ph.src.slice(-24) + i} className="ph" layout initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                      <img src={ph.src} alt="" />
                      {i === 0 && <span className="ph-main">Main</span>}
                      <button className="ph-x" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} aria-label="Remove photo"><Icon name="close" size={12} stroke={3} /></button>
                    </motion.div>
                  ) : (
                    <button key={'e' + i} className={`ph ph-empty ${i === photos.length ? 'next' : ''}`} onClick={() => fileRef.current?.click()} disabled={busy}>
                      {busy && i === photos.length ? <span className="spinner dark" /> : <Icon name="plus" size={22} />}
                    </button>
                  )
                })}
              </div>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
              {err && <p className="err">{err}</p>}
              <p className="hint"><Icon name="info" size={14} /> Tip: 4–6 photos get about 2× more likes than 1–3.</p>
              {IMPORTS[source] && (
                <button className="btn btn-text btn-block btn-sm import-switch" onClick={() => setMode('file')}>
                  <Icon name="download" size={15} /> Import from your {label} data file instead
                </button>
              )}
              <button className="btn btn-primary btn-block btn-lg" onClick={() => setStep(2)} disabled={!photos.length || busy}>
                Continue
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="live-score">
                <span>Live score</span>
                <motion.b key={live.score} initial={{ scale: 1.3 }} animate={{ scale: 1 }}>{live.score}</motion.b>
                <i><motion.span animate={{ width: `${live.score}%` }} /></i>
              </div>
              <span className="eyebrow-sm brand">{isNew ? 'New profile' : label} · Step 2 of 2</span>
              <h2 className="wiz-title">{isNew ? 'Make it yours' : 'Paste your words'}</h2>
              <p className="muted">{isNew ? 'Write like you talk. Specific beats clever, and a question gets replies.' : 'Copy your bio and prompt answers exactly as they are — typos and all.'}</p>
              <label className="field">
                <span>What you do <em className="opt">(optional)</em></span>
                <input value={job} maxLength={50} onChange={(e) => setJob(e.target.value)} placeholder="e.g. ICU nurse, pastry chef, PhD in sleep" />
              </label>
              <div className="field">
                <span>Interests <em className="opt">(pick up to 5 — {interests.length}/5)</em></span>
                <div className="interest-chips">
                  {INTERESTS.map(([t, e]) => (
                    <button key={t} type="button" className={`chip ${interests.includes(t) ? 'on' : ''}`} onClick={() => toggleInterest(t)}>
                      {e} {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="field-row">
                  Bio {source === 'hinge' && <em className="opt">(optional on Hinge)</em>}
                  <button type="button" className="idea-btn" onClick={() => setIdeaSeed((n) => (n === null ? 0 : n + 1))}>
                    <Icon name="sparkle" size={14} /> {ideaSeed === null ? 'Give me ideas' : 'More ideas'}
                  </button>
                </span>
                <AnimatePresence>
                  {ideas.length > 0 && (
                    <motion.div className="ideas" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                      {ideas.map((t) => (
                        <button type="button" key={t} className="idea" onClick={() => { setBio(t); setIdeaSeed(null) }}>
                          {t}<em>Use this</em>
                        </button>
                      ))}
                      <small className="ideas-note">Built from your interests{job.trim() ? ' and job' : ''}. Tweak it so it sounds like you.</small>
                    </motion.div>
                  )}
                </AnimatePresence>
                <textarea className="ta" rows={4} value={bio} maxLength={500} onChange={(e) => setBio(e.target.value)} placeholder={isNew ? 'Two or three specific lines about you, ending with a question…' : 'Paste your bio…'} />
                <small className="count">{bio.length}/500</small>
              </div>
              {prompts.map((pr, i) => (
                <div className="prompt-edit" key={i}>
                  <div className="prompt-edit-head">
                    <select value={pr.q} onChange={(e) => setPrompts(prompts.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))}>
                      {[...new Set([pr.q, ...PROMPT_QUESTIONS])].map((q) => <option key={q}>{q}</option>)}
                    </select>
                    <button className="ph-x static" onClick={() => setPrompts(prompts.filter((_, j) => j !== i))} aria-label="Remove prompt"><Icon name="close" size={12} stroke={3} /></button>
                  </div>
                  <textarea className="ta" rows={2} value={pr.a} maxLength={150} onChange={(e) => setPrompts(prompts.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} placeholder={PROMPT_HINTS[pr.q] || 'Your answer…'} />
                </div>
              ))}
              {prompts.length < 3 && (
                <button className="btn btn-ghost btn-block btn-sm add-prompt" onClick={() => setPrompts([...prompts, { q: PROMPT_QUESTIONS[prompts.length + 3], a: '' }])}>
                  <Icon name="plus" size={16} /> Add a prompt
                </button>
              )}
              <button
                className="btn btn-primary btn-block btn-lg"
                disabled={!photos.length}
                onClick={() => onSubmit({ source, photos, bio: bio.trim(), prompts, job: job.trim(), interests, stats, ...(sample ? { sample: true } : {}) })}
              >
                <Icon name="sparkle" size={18} /> {isNew && !initial ? 'Create my profile' : 'Run my reality check'}
              </button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ---------------------------------------------------------------- Data export import (Tinder / Hinge / Bumble) */

function DataImport({ app, onFound, onManual }) {
  const cfg = IMPORTS[app]
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)
  const ref = useRef(null)
  const run = async (files, isSample = false) => {
    if (!files?.length) return
    setErr('')
    setBusy(true)
    try {
      onFound({ ...(await readExport(app, [...files])), sample: isSample })
    } catch (e) {
      setErr(e.message || 'Something went wrong reading that file.')
    }
    setBusy(false)
  }
  const sample = async () => {
    const blob = await fetch(cfg.sample).then((r) => r.blob())
    run([new File([blob], cfg.sample.split('/').pop(), { type: 'application/zip' })], true)
  }
  return (
    <>
      <span className="eyebrow-sm brand">{cfg.label} · Auto-import</span>
      <h2 className="wiz-title">Import your {cfg.label} profile</h2>
      <p className="muted">{cfg.label} gives every user a copy of their data. Drop it here and we pull in {cfg.gets}.</p>
      <ol className="tx-steps">
        {cfg.steps.map(([t, d], i) => (
          <li key={t}>
            <b>{t}</b>
            <span>{d}</span>
            {i === 0 && (
              <div className="tx-links">
                {cfg.requestUrl && (
                  <a className="btn btn-sm btn-dark" href={cfg.requestUrl} target="_blank" rel="noopener noreferrer">{cfg.requestLabel} <Icon name="arrow" size={14} /></a>
                )}
                <a className="tx-help" href={cfg.helpUrl} target="_blank" rel="noopener noreferrer">{cfg.label}'s help page</a>
              </div>
            )}
          </li>
        ))}
      </ol>
      {cfg.bestEffort && (
        <p className="hint"><Icon name="info" size={14} /> {cfg.label} doesn't publish its export format, so we read what we can and you fill in the rest.</p>
      )}
      <button
        className={`dropzone ${drag ? 'drag' : ''}`}
        onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); run(e.dataTransfer.files) }}
        disabled={busy}
      >
        {busy ? (
          <><span className="spinner dark" /><b>Reading your {cfg.label} data…</b></>
        ) : (
          <><Icon name="download" size={26} /><b>Drop your {cfg.label} data here</b><small>or tap to choose the .zip</small></>
        )}
      </button>
      <input ref={ref} type="file" accept=".zip,.json,application/zip,application/json,image/*" multiple hidden onChange={(e) => { run(e.target.files); e.target.value = '' }} />
      {err && <p className="err">{err}</p>}
      <div className="privacy">
        <Icon name="shield" size={18} />
        <span>Read on your device. Your match totals never leave it. Only the photos and text you send out for review are shared. Your messages, matches' details, email and location are never read or stored.</span>
      </div>
      <button className="btn btn-text btn-block btn-sm" onClick={sample} disabled={busy}>Try it with a sample {cfg.label} export</button>
      <button className="btn btn-text btn-block btn-sm" onClick={onManual} disabled={busy}>Don't want to wait? Add photos & text manually</button>
    </>
  )
}

const likeWord = (app) => (app === 'tinder' ? 'right swipes' : 'likes sent')

function StatTiles({ s, app }) {
  return (
    <div className="found-stats">
      {s.likes != null && <div><b>{s.likes.toLocaleString()}</b><span>{likeWord(app)}</span></div>}
      <div><b>{s.matches.toLocaleString()}</b><span>matches</span></div>
      {s.likes ? <div><b>{((s.matches / s.likes) * 100).toFixed(1)}</b><span>per 100 {app === 'tinder' ? 'likes' : 'likes sent'}</span></div> : null}
      {s.threads > 0 && <div><b>{s.messaged}/{s.threads}</b><span>{app === 'bumble' ? 'had a conversation' : 'matches messaged'}</span></div>}
      {app === 'hinge' && s.likedYouFirst > 0 && <div><b>{s.likedYouFirst}</b><span>liked you first</span></div>}
      {app === 'hinge' && s.met > 0 && <div><b>{s.met}</b><span>you met</span></div>}
    </div>
  )
}

function DataFound({ app, found, onContinue, onEditPhotos, onRedo }) {
  const { profile: p, meta } = found
  const s = p.stats
  const label = IMPORTS[app].label
  return (
    <>
      <span className="eyebrow-sm brand">{label} · Imported</span>
      <h2 className="wiz-title">Got it{meta.name ? `, ${meta.name}` : ''} 👋</h2>
      <p className="muted">Here's what we pulled from your {label} data. You can edit anything in the next step.</p>
      <div className="found">
        <div className="found-row">
          <span className="found-k">Photos</span>
          {p.photos.length ? (
            <div className="found-photos">{p.photos.map((ph, i) => <img key={i} src={ph.src} alt="" />)}</div>
          ) : (
            <span className="found-v muted">None found{meta.skippedPhotos ? ` (${meta.skippedPhotos} in a format we can't read)` : ''}. Add them next.</span>
          )}
        </div>
        {(app !== 'hinge' || p.bio) && <div className="found-row"><span className="found-k">Bio</span><span className="found-v">{p.bio || <em className="muted">Not found, add it next</em>}</span></div>}
        {p.prompts.map((pr) => (
          <div className="found-row" key={pr.q}><span className="found-k">Prompt</span><span className="found-v"><small className="found-q">{pr.q}</small>{pr.a}</span></div>
        ))}
        {p.job && <div className="found-row"><span className="found-k">Job</span><span className="found-v">{p.job}</span></div>}
        {p.interests.length > 0 && <div className="found-row"><span className="found-k">Interests</span><span className="found-v">{p.interests.join(' · ')}</span></div>}
        {meta.school && <div className="found-row"><span className="found-k">School</span><span className="found-v">{meta.school}</span></div>}
      </div>
      {s && <StatTiles s={s} app={app} />}
      {s?.first && <p className="hint"><Icon name="info" size={14} /> Activity from {fmtDate(s.first)} to {fmtDate(s.last)}. We'll use it as your “before” match rate.</p>}
      <button className="btn btn-primary btn-block btn-lg" onClick={p.photos.length ? onContinue : onEditPhotos}>{p.photos.length ? 'Looks right, continue' : 'Add photos'}</button>
      <div className="found-actions">
        <button className="btn btn-text btn-sm" onClick={onEditPhotos}>Edit photos</button>
        <button className="btn btn-text btn-sm" onClick={onRedo}>Use a different file</button>
      </div>
    </>
  )
}

const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/* ---------------------------------------------------------------- Analyzing */

const STEPS = ['Scanning your photos', 'Checking lighting & variety', 'Reading your bio for clichés', 'Rating your conversation hooks', 'Building your report']

function Analyzing({ profile, onDone }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (i >= STEPS.length) {
      const t = setTimeout(onDone, 450)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setI(i + 1), 520)
    return () => clearTimeout(t)
  }, [i])
  return (
    <div className="analyzing">
      <div className="scan-stack">
        {profile.photos.slice(0, 3).reverse().map((ph, k, arr) => (
          <div key={k} className="scan-photo" style={{ transform: `rotate(${(k - (arr.length - 1)) * -6}deg) translateX(${(k - (arr.length - 1)) * -14}px)` }}>
            <img src={ph.src} alt="" />
          </div>
        ))}
        <motion.div className="scan-line" animate={{ top: ['6%', '90%', '6%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
      </div>
      <h3>Running your reality check…</h3>
      <ul className="scan-steps">
        {STEPS.map((s, k) => (
          <li key={s} className={k < i ? 'done' : k === i ? 'now' : ''}>
            <span className="scan-tick">{k < i ? <Icon name="check" size={12} stroke={3.5} /> : k === i ? <span className="spinner dark xs" /> : null}</span>
            {s}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------------------------------------------------------------- Report */

const grade = (s) => (s >= 85 ? ['Elite', 'good'] : s >= 70 ? ['Strong', 'good'] : s >= 50 ? ['Getting there', 'mid'] : ['Needs work', 'bad'])
const SEV = ['tip', 'minor', 'costly', 'critical']

function Report({ state, dispatch, notify, go, onPatch }) {
  const p = state.mine
  const r = useMemo(() => analyzeProfile(p), [p])
  const [g, tone] = grade(r.score)
  const first = state.history[0]?.score
  const delta = state.history.length > 1 ? r.score - first : 0
  const sent = state.submitted?.localVersion === p.version
  const myReviews = sent ? state.reviews.filter((x) => x.version === state.submitted.serverVersion).length : 0
  const [sending, setSending] = useState(false)
  const send = async () => {
    setSending(true)
    try {
      await submitProfile(state.user, p, dispatch)
      notify({ icon: '📬', text: 'Your profile is out for review.' })
      go('results')
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
      setSending(false)
    }
  }
  const label = srcLabel(p.source)
  const t = state.tracker
  const lift = t.before > 0 && t.after !== '' ? Math.round(((t.after - t.before) / t.before) * 100) : null
  const [preview, setPreview] = useState(false)

  return (
    <>
    <div className="mine scroll">
      <header className="mine-head">
        <div>
          <span className="eyebrow-sm">{p.source === 'rc' ? 'Your Reality Check profile' : p.stats ? `Imported from your ${label} data` : `Ported from ${label}`}</span>
          <h2>Profile report <span className="ver">v{p.version}</span></h2>
        </div>
        <div className="mine-actions">
          <button className="btn btn-sm btn-ghost" onClick={() => setPreview(true)}><Icon name="eye" size={14} /> Preview</button>
          <button className="btn btn-sm btn-dark" onClick={onPatch}><Icon name="edit" size={14} /> Patch it</button>
        </div>
      </header>

      <div className="strip">
        {p.photos.map((ph, i) => (
          <div key={i} className="strip-ph">
            <img src={ph.src} alt="" />
            {ph.brightness < 70 && <span className="strip-flag">Dark</span>}
          </div>
        ))}
      </div>

      <div className="score-hero">
        <BigRing value={r.score} />
        <div>
          <span className={`grade grade-${tone}`}>{g}</span>
          {delta !== 0 && <span className={`delta ${delta > 0 ? 'up' : 'down'}`}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta)} since v1</span>}
          <p>Fix the top 3 before you send it out. Then real people tell you what they actually think.</p>
        </div>
      </div>

      {p.stats && <DataStats stats={p.stats} app={p.source} />}

      {state.history.length > 1 && (
        <div className="versions">
          {state.history.map((h, i) => (
            <div key={h.version} className={`ver-pt ${i === state.history.length - 1 ? 'cur' : ''}`}>
              <b>{h.score}</b>
              <span>v{h.version}</span>
            </div>
          ))}
        </div>
      )}

      <div className="parts">
        {r.parts.map((pt, i) => (
          <div className="part" key={pt.id}>
            <div className="bar-label"><span>{pt.label}</span><b>{pt.score}/{pt.max}</b></div>
            <div className="bar"><motion.i initial={{ width: 0 }} animate={{ width: `${(pt.score / pt.max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.08 }} /></div>
          </div>
        ))}
      </div>

      <h4 className="list-title">What's costing you matches</h4>
      <div className="issues">
        {r.issues.slice(0, 8).map((it, i) => (
          <motion.div key={it.title} className={`issue sev-${it.sev}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
            <span className="sev-pill">{SEV[it.sev]}</span>
            <b>{it.title}</b>
            <p>{it.fix}</p>
          </motion.div>
        ))}
        {r.issues.length === 0 && <p className="muted small">Nothing major. Now let real people confirm it.</p>}
      </div>

      {r.wins.length > 0 && (
        <div className="wins">
          {r.wins.map((w) => <span key={w}><Icon name="check" size={14} stroke={3} /> {w}</span>)}
        </div>
      )}

      <div className="feedback-cta">
        <div className="fc-icon">👀</div>
        <div>
          <b>{sent ? `This version is out for review` : 'Now get the human truth'}</b>
          <p>{sent ? `${myReviews} review${myReviews === 1 ? '' : 's'} so far. More arrive as people swipe.` : `Strangers and friends say if they'd swipe right, and why not. You get your first 3 stranger reviews free.`}</p>
        </div>
        {p.sample ? (
          <p className="muted small">This is the sample profile, so it can't go to real people. Import or add your own to get reviews.</p>
        ) : sent ? (
          <button className="btn btn-primary btn-block" onClick={() => go('results')}>See my reviews</button>
        ) : (
          <button className="btn btn-primary btn-block" onClick={send} disabled={sending}>
            {sending ? <span className="spinner" /> : 'Get honest reviews'}
          </button>
        )}
      </div>

      <div className="tracker">
        <h4><Icon name="trend" size={16} /> Match tracker</h4>
        <p className="muted small">Matches per week on {label} — before and after your fixes.</p>
        <div className="tracker-row">
          <label><span>Before</span><input inputMode="numeric" value={t.before} onChange={(e) => dispatch({ type: 'tracker', tracker: { before: e.target.value.replace(/\D/g, '').slice(0, 3) } })} placeholder="e.g. 2" /></label>
          <Icon name="arrow" size={18} />
          <label><span>After</span><input inputMode="numeric" value={t.after} onChange={(e) => dispatch({ type: 'tracker', tracker: { after: e.target.value.replace(/\D/g, '').slice(0, 3) } })} placeholder="e.g. 7" /></label>
          {lift !== null && <span className={`lift ${lift >= 0 ? 'up' : 'down'}`}>{lift >= 0 ? '+' : ''}{lift}%</span>}
        </div>
      </div>
    </div>
    <AnimatePresence>
      {preview && <PreviewCard profile={p} user={state.user} onClose={() => setPreview(false)} onEdit={() => { setPreview(false); onPatch() }} />}
    </AnimatePresence>
    </>
  )
}

function DataStats({ stats: s, app }) {
  const max = Math.max(1, ...s.weekly)
  const insights = dataInsights(s)
  const label = IMPORTS[app]?.label || 'app'
  return (
    <div className="tx-card">
      <div className="tx-head">
        <h4>Your real {label} numbers</h4>
        {s.first && <span>{fmtDate(s.first)} – {fmtDate(s.last)}</span>}
      </div>
      <StatTiles s={s} app={app} />
      {s.first && (
        <>
          <div className="spark" aria-label="Matches per week, last 12 weeks of activity">
            {s.weekly.map((v, i) => (
              <motion.i key={i} initial={{ height: 0 }} animate={{ height: `${Math.max(4, (v / max) * 100)}%` }} transition={{ delay: i * 0.03 }} title={`${v} matches`} />
            ))}
          </div>
          <small className="spark-label">Matches per week · last 12 weeks of activity</small>
        </>
      )}
      {insights.length > 0 && (
        <div className="tx-insights">
          {insights.map((it) => (
            <div key={it.title} className={`issue sev-${it.sev}`}>
              <span className="sev-pill">From your data</span>
              <b>{it.title}</b>
              <p>{it.fix}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- Preview: your card, as swipers see it */

function PreviewCard({ profile, user, onClose, onEdit }) {
  const [i, setI] = useState(0)
  const proms = (profile.prompts || []).filter((x) => x.a && x.a.trim())
  const slides = []
  for (let k = 0; k < Math.max(profile.photos.length, proms.length); k++) {
    if (profile.photos[k]) slides.push({ kind: 'photo', src: profile.photos[k].src })
    if (proms[k]) slides.push({ kind: 'prompt', ...proms[k] })
  }
  const cur = slides[i]
  const bg = cur.kind === 'photo' ? cur.src : [...slides.slice(0, i)].reverse().find((x) => x.kind === 'photo')?.src || profile.photos[0]?.src
  const flip = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setI((n) => (e.clientX - r.left > r.width / 2 ? Math.min(slides.length - 1, n + 1) : Math.max(0, n - 1)))
  }
  return (
    <motion.div className="preview-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="preview-head">
        <span className="eyebrow-sm">How reviewers see you</span>
        <button className="icon-btn" onClick={onClose} aria-label="Close preview"><Icon name="close" size={18} /></button>
      </div>
      <motion.div className="card preview-card" initial={{ y: 30, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }} onClick={flip}>
        <div className="card-bars">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="card-slide">
          {bg && <img className={`card-photo ${cur.kind === 'prompt' ? 'card-photo-blur' : ''}`} src={bg} alt="" draggable={false} />}
          {cur.kind === 'prompt' && (
            <div className="card-prompt">
              <span>{cur.q}</span>
              <p>{cur.a}</p>
            </div>
          )}
        </div>
        <div className="card-info">
          <h3>{user?.name || 'You'} <span>{user?.age || ''}</span></h3>
          {profile.job && <div className="card-meta"><span><Icon name="bag" size={14} /> {profile.job}</span></div>}
          {i === 0 && profile.bio && <p className="card-bio">{profile.bio}</p>}
          {i === 0 && profile.interests?.length > 0 && (
            <div className="card-tags">{profile.interests.map((t) => <em key={t}>{INTERESTS.find(([x]) => x === t)?.[1]} {t}</em>)}</div>
          )}
        </div>
      </motion.div>
      <p className="preview-tip">Tap the sides to flip through, like a swiper would.</p>
      <div className="preview-actions">
        <button className="btn btn-ghost" onClick={onEdit}><Icon name="edit" size={16} /> Edit</button>
        <button className="btn btn-primary" onClick={onClose}>Looks good</button>
      </div>
    </motion.div>
  )
}

function BigRing({ value }) {
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <div className="ring big">
      <svg viewBox="0 0 100 100" width="108" height="108">
        <defs>
          <linearGradient id="rg2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF3D68" />
            <stop offset="1" stopColor="#FF8A3D" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} stroke="rgba(60,30,40,.08)" strokeWidth="9" fill="none" />
        <motion.circle cx="50" cy="50" r={r} stroke="url(#rg2)" strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (value / 100) * c }} transition={{ duration: 1.2, ease: 'easeOut' }} transform="rotate(-90 50 50)" />
      </svg>
      <b>{value}</b>
    </div>
  )
}
