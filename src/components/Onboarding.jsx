import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Logo, Icon, Avatar } from './ui'

const GENDER = [
  ['w', 'Woman', '👩'],
  ['m', 'Man', '👨'],
  ['x', 'Nonbinary', '🧑'],
]

const SHOW = [
  ['w', 'Women', '👩'],
  ['m', 'Men', '👨'],
  ['all', 'Everyone', '🌈'],
]

export default function Onboarding({ onDone, onBack, initial }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState(initial?.name || '')
  const [age, setAge] = useState(initial?.age ? String(initial.age) : '')
  const [gender, setGender] = useState(null)
  const [showMe, setShowMe] = useState(null)
  const [pledge, setPledge] = useState([false, false, false])

  const ageN = parseInt(age, 10)
  const can = [name.trim().length >= 2 && ageN >= 18 && ageN < 100, !!gender && !!showMe, pledge.every(Boolean)][step]

  const next = () => {
    if (!can) return
    if (step < 2) setStep(step + 1)
    else onDone({ name: name.trim(), age: ageN, gender, showMe })
  }

  return (
    <div className="onboard">
      <div className="bg-glow" />
      <div className="onboard-card">
        <div className="onboard-top">
          <button className="icon-btn" onClick={() => (step ? setStep(step - 1) : onBack())} aria-label="Back">
            <Icon name="back" size={20} />
          </button>
          <Logo size="sm" />
          <span className="onboard-step">{step + 1}/3</span>
        </div>
        <div className="progress"><motion.i animate={{ width: `${((step + 1) / 3) * 100}%` }} /></div>

        <form onSubmit={(e) => { e.preventDefault(); next() }}>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }} className="onboard-body">
              {step === 0 && (
                <>
                  <h2>First things first.</h2>
                  <p className="muted">What should people call you?</p>
                  <div className="onboard-avatar"><Avatar self seed={name || 'you'} grad={['#FF3D68', '#FF8A3D']} size={88} /></div>
                  <label className="field">
                    <span>First name</span>
                    <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex" maxLength={20} />
                  </label>
                  <label className="field">
                    <span>Age</span>
                    <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} placeholder="18+" inputMode="numeric" maxLength={2} />
                  </label>
                  {age && ageN < 18 && <p className="err">You need to be 18+ to use Reality Check.</p>}
                </>
              )}
              {step === 1 && (
                <>
                  <h2>A bit about you</h2>
                  <p className="muted">People you're into review your profile, and you review theirs. That's what makes the feedback useful.</p>
                  <span className="ob-label">I'm a</span>
                  <div className="options options-row">
                    {GENDER.map(([id, l, e]) => (
                      <button type="button" key={id} className={`option ${gender === id ? 'on' : ''}`} onClick={() => setGender(id)}>
                        <span className="option-emoji">{e}</span>
                        <span>{l}</span>
                      </button>
                    ))}
                  </div>
                  <span className="ob-label">I'm into</span>
                  <div className="options">
                    {SHOW.map(([id, l, e]) => (
                      <button type="button" key={id} className={`option ${showMe === id ? 'on' : ''}`} onClick={() => setShowMe(id)}>
                        <span className="option-emoji">{e}</span>
                        <span>{l}</span>
                        <span className="option-check">{showMe === id && <Icon name="check" size={16} stroke={3} />}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <h2>The Honesty Pledge.</h2>
                  <p className="muted">Honest reviews only work if everyone plays fair.</p>
                  <div className="pledges">
                    {[
                      ['🎯', 'I\'ll be honest', 'Every pass gets a real reason.'],
                      ['🫶', 'I won\'t be cruel', 'Critique the profile, never the person.'],
                      ['🔒', 'What I see stays here', 'No screenshots, no call-outs.'],
                    ].map(([e, t, d], i) => (
                      <button
                        type="button"
                        key={t}
                        className={`pledge ${pledge[i] ? 'on' : ''}`}
                        onClick={() => setPledge(pledge.map((p, j) => (j === i ? !p : p)))}
                      >
                        <span className="pledge-emoji">{e}</span>
                        <span className="pledge-text"><b>{t}</b><small>{d}</small></span>
                        <span className="tick">{pledge[i] && <Icon name="check" size={14} stroke={3.5} />}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!can}>
            {step < 2 ? 'Continue' : 'I promise — let me in'}
          </button>
        </form>
      </div>
    </div>
  )
}
