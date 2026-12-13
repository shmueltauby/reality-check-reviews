import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { REASONS, LIKES, TONES, BLOCKLIST } from '../data'
import { Avatar, Icon } from './ui'

const PLACEHOLDERS = {
  left: {
    gentle: 'Say it kindly, e.g. "You seem lovely, the photos just don\'t show it yet."',
    honest: 'Be specific, e.g. "Couldn\'t tell which one was you in the photos."',
    brutal: 'Spicy but fair, e.g. "Three fish photos. We get it."',
  },
  right: 'What made you say yes? e.g. "The Lisbon story made me want to message you."',
}

export const flaggedWord = (t) => BLOCKLIST.find((w) => new RegExp(`\\b${w}`).test(t.toLowerCase()))

// Why you'd pass (a reason is required) or what's working (optional), plus an optional note.
export default function ReviewSheet({ name, photo, verdict, onSubmit, onCancel, busy, error, reward, children }) {
  const left = verdict === 'left'
  const [picked, setPicked] = useState([])
  const [tone, setTone] = useState('honest')
  const [note, setNote] = useState('')
  const [shake, setShake] = useState(0)
  const flagged = useMemo(() => flaggedWord(note), [note])
  const options = left ? REASONS : LIKES
  const toggle = (id) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length >= 3 ? xs : [...xs, id]))
  const ok = (!left || picked.length > 0) && !flagged && !busy

  const submit = () => {
    if (!ok) return setShake((s) => s + 1)
    onSubmit({ verdict, reasons: left ? picked : [], likes: left ? [] : picked, tone: left ? tone : null, note: note.trim() })
  }

  return (
    <>
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={busy ? undefined : onCancel} />
      <motion.div className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <Avatar self src={photo} seed={name} grad={['#FF3D68', '#FF8A3D']} size={52} />
          <div>
            <span className={`eyebrow-sm ${left ? '' : 'good-text'}`}>{left ? 'You would pass' : 'You would swipe right'}</span>
            <h3>{left ? `What's stopping you?` : `What's working for ${name}?`}</h3>
          </div>
        </div>
        <p className="sheet-sub">
          {left ? `Pick up to 3. Be honest about the profile, never cruel about the person.` : `Optional, up to 3. It tells ${name} what to keep.`}
        </p>

        <motion.div className="reason-grid" key={shake} animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : {}} transition={{ duration: 0.35 }}>
          {options.map((r) => (
            <motion.button key={r.id} whileTap={{ scale: 0.94 }} className={`chip chip-lg ${picked.includes(r.id) ? 'on' : ''}`} onClick={() => toggle(r.id)}>
              <span>{r.emoji}</span> {r.label}
            </motion.button>
          ))}
        </motion.div>

        {left && (
          <div className="tone-row">
            <span className="label">Honesty level</span>
            <div className="segmented">
              {TONES.map((t) => (
                <button key={t.id} className={tone === t.id ? 'on' : ''} onClick={() => setTone(t.id)}>
                  {t.emoji} {t.label}
                  {tone === t.id && <motion.i layoutId="tone-pill" className="seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={`note ${flagged ? 'note-bad' : ''}`}>
          <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder={left ? PLACEHOLDERS.left[tone] : PLACEHOLDERS.right} rows={2} />
          <div className="note-foot">
            <AnimatePresence mode="wait">
              {flagged ? (
                <motion.span key="bad" className="note-warn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Icon name="shield" size={14} /> Honest, not cruel. Rephrase that one.
                </motion.span>
              ) : (
                <motion.span key="ok" className="muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  Optional note · the most useful part
                </motion.span>
              )}
            </AnimatePresence>
            <span className={note.length > 180 ? 'warn' : 'muted'}>{note.length}/200</span>
          </div>
        </div>

        {children}
        {error && <p className="err">{error}</p>}

        <button className="btn btn-primary btn-block btn-lg" disabled={!ok} onClick={submit}>
          {busy ? <span className="spinner" /> : <><Icon name="send" size={18} /> Send review {reward && <span className="btn-badge">{reward}</span>}</>}
        </button>
        <button className="btn btn-text btn-block" onClick={onCancel} disabled={busy}>
          <Icon name="undo" size={16} /> Wait, go back
        </button>
      </motion.div>
    </>
  )
}
