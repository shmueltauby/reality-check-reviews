import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView } from 'framer-motion'
import { Logo, Avatar, Icon } from './ui'
import { REASONS } from '../data'

const fade = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
}

const FAQ = [
  ['Who reviews my profile?', 'Two groups. Strangers who are into people like you: you review their profiles, they review yours. And your friends, through a link you share to your Instagram Story or group chat.'],
  ['Do I have to give you my Tinder / Hinge / Bumble login?', 'Never. Drop in the official data file Tinder, Hinge or Bumble gives every user and we pull your photos and profile text from it, read on your device. Or add your photos and paste your text yourself. We never ask for a password.'],
  ['What do strangers see?', 'Your first name, your age and the profile you send out: photos, bio and prompts. Never your username, your app stats or anything else.'],
  ['Is it anonymous?', 'Strangers are always anonymous. Friends choose: stay anonymous, or show their name. Either way you can block someone, and you still won\'t learn who it was.'],
  ['What stops people being cruel?', 'Every pass needs a structured reason first, and every note goes through a kindness filter. Critique the profile, never the person. Honest is welcome. Mean gets blocked.'],
  ['How much does it cost?', 'Nothing while we\'re new. Every profile you review earns you a review of your own, and you start with 3 free. Friend reviews are unlimited.'],
  ['Can I delete my data?', 'Yes. One tap in the app removes your account, your photos and every review from our server.'],
]

const SCAN_DEMOS = [
  { name: 'Sam', app: 'Tinder', photos: ['./sample/1.jpg', './sample/2.jpg'], score: 42, after: 81, issues: [['critical', 'Only 2 photos'], ['critical', 'Red flag: “swipe left if…”'], ['costly', 'Photo 2 is too dark']] },
  { name: 'Jordan', app: 'Hinge', photos: ['./people/jordan-1.jpg'], score: 58, after: 86, issues: [['critical', 'Only 1 photo'], ['costly', 'Lazy answer: “Tacos”'], ['minor', 'No conversation hook']] },
  { name: 'Maya', app: 'Bumble', photos: ['./people/maya-1.jpg', './people/maya-2.jpg'], score: 71, after: 92, issues: [['costly', 'Add a full-body shot'], ['minor', 'Cliché: “good vibes only”'], ['tip', 'Your first photo does 80% of the work']] },
]
const SCAN_STEPS = ['Scanning your photos', 'Checking lighting & variety', 'Reading your bio for clichés', 'Rating your conversation hooks']
const SEV_CLASS = { critical: 'sev-3', costly: 'sev-2', minor: 'sev-1', tip: 'sev-0' }

function ScannerDemo() {
  const ref = useRef(null)
  const inView = useInView(ref, { amount: 0.35 })
  const [k, setK] = useState(0)
  const [step, setStep] = useState(0) // 0..SCAN_STEPS.length while scanning, then results
  const demo = SCAN_DEMOS[k]
  const scanning = step < SCAN_STEPS.length
  useEffect(() => {
    if (!inView) return
    const t = setTimeout(() => {
      if (scanning) setStep(step + 1)
      else { setStep(0); setK((k + 1) % SCAN_DEMOS.length) }
    }, scanning ? 700 : 4200)
    return () => clearTimeout(t)
  }, [inView, step, k, scanning])
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <div className="scanner-demo" ref={ref}>
      <div className="sd-head">
        <span className="sd-dot" />
        <b>Profile scan</b>
        <em>{demo.name} · from {demo.app}</em>
      </div>
      <div className="sd-body">
        <AnimatePresence mode="wait">
          {scanning ? (
            <motion.div key={`scan-${k}`} className="sd-scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="scan-stack">
                {demo.photos.slice(0, 3).reverse().map((src, i, a) => (
                  <div key={src} className="scan-photo" style={{ transform: `rotate(${(i - (a.length - 1)) * -6}deg) translateX(${(i - (a.length - 1)) * -14}px)` }}>
                    <img src={src} alt="" />
                  </div>
                ))}
                <motion.div className="scan-line" animate={{ top: ['6%', '90%', '6%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
              </div>
              <ul className="scan-steps">
                {SCAN_STEPS.map((s, i) => (
                  <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
                    <span className="scan-tick">{i < step ? <Icon name="check" size={12} stroke={3.5} /> : i === step ? <span className="spinner dark xs" /> : null}</span>
                    {s}
                  </li>
                ))}
              </ul>
            </motion.div>
          ) : (
            <motion.div key={`res-${k}`} className="sd-result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="sd-score">
                <div className="ring big">
                  <svg viewBox="0 0 100 100" width="104" height="104">
                    <defs>
                      <linearGradient id="sdg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#FF3D68" />
                        <stop offset="1" stopColor="#FF8A3D" />
                      </linearGradient>
                    </defs>
                    <circle cx="50" cy="50" r={r} stroke="rgba(60,30,40,.08)" strokeWidth="9" fill="none" />
                    <motion.circle cx="50" cy="50" r={r} stroke="url(#sdg)" strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c}
                      initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (demo.score / 100) * c }} transition={{ duration: 1, ease: 'easeOut' }} transform="rotate(-90 50 50)" />
                  </svg>
                  <b>{demo.score}</b>
                </div>
                <div>
                  <span className="sd-label">Profile score</span>
                  <p>Fix these 3 and {demo.name} could hit <b className="grad-text">{demo.after}</b></p>
                </div>
              </div>
              <div className="sd-issues">
                {demo.issues.map(([sev, t], i) => (
                  <motion.div key={t} className={`issue ${SEV_CLASS[sev]}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.18 }}>
                    <span className="sev-pill">{sev}</span>
                    <b>{t}</b>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="sd-dots">{SCAN_DEMOS.map((d, i) => <i key={d.name} className={i === k ? 'on' : ''} />)}</div>
    </div>
  )
}

export default function Landing({ onStart, onReview, hasUser }) {
  const [faq, setFaq] = useState(0)
  return (
    <div className="landing">
      <div className="bg-glow" />
      <nav className="nav">
        <Logo />
        <div className="nav-links">
          <a href="#how">How it works</a>
          <a href="#scanner">Scanner</a>
          <a href="#friends">Friends</a>
          <a href="#truth">Your results</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </div>
        <button className="btn btn-sm btn-dark" onClick={onStart}>{hasUser ? 'Open app' : 'Get reviewed'}</button>
      </nav>

      <header className="hero">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
          <span className="pill"><span className="dot-live" /> New · free while we're early</span>
          <h1>
            Find out why<br />
            <span className="grad-text">they swipe left.</span>
          </h1>
          <p className="hero-sub">
            Put your Tinder, Hinge or Bumble profile in front of real people and your friends. They say if they'd swipe right, and if not, exactly why. Fix it, test the new version, see the difference.
          </p>
          <div className="hero-ctas">
            <button className="btn btn-primary btn-lg" onClick={onStart}>
              Get honest reviews, free <Icon name="arrow" size={18} />
            </button>
            <button className="btn btn-ghost btn-lg" onClick={onReview}>Review others</button>
          </div>
          <div className="works-with">
            <span>Start fresh, or port from</span>
            {['Tinder', 'Hinge', 'Bumble', 'any app'].map((a) => <em key={a}>{a}</em>)}
          </div>
        </motion.div>

        <motion.div className="hero-visual" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
          <div className="mock-phone">
            <div className="mock-card mock-card-back" style={{ background: 'linear-gradient(160deg, #6B8CFF, #B36BFF)' }} />
            <div className="mock-card" style={{ background: 'linear-gradient(160deg, #FFB13D, #FF5E3D)' }}>
              <img src="./people/jordan-1.jpg" alt="" />
              <div className="mock-card-info">
                <b>Jordan, 30</b>
                <span>Line cook → aspiring food truck owner</span>
              </div>
              <div className="mock-stamp">PASS</div>
            </div>
            <div className="mock-sheet">
              <div className="mock-sheet-title">What's stopping you?</div>
              <div className="mock-chips">
                <span className="chip on">📸 Photos</span>
                <span className="chip">🚩 Bio red flag</span>
                <span className="chip on">🗣️ Prompts feel generic</span>
              </div>
              <div className="mock-note">“Only one photo and it's at night. Show me the food truck!”</div>
            </div>
          </div>
          <motion.div className="float float-1" animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity }}>
            <span>❤️</span> 4 of 10 would swipe right
          </motion.div>
          <motion.div className="float float-2" animate={{ y: [0, 10, 0] }} transition={{ duration: 5, repeat: Infinity }}>
            <span>📸</span> “All group photos”
          </motion.div>
          <motion.div className="float float-3" animate={{ y: [0, -8, 0] }} transition={{ duration: 4.5, repeat: Infinity }}>
            <span>🙋</span> 3 friends reviewed you
          </motion.div>
        </motion.div>
      </header>

      <div className="marquee">
        <div className="marquee-track">
          {[...REASONS, ...REASONS].map((r, i) => (
            <span key={i} className="marquee-item">{r.emoji} {r.label}</span>
          ))}
        </div>
      </div>

      <section id="how" className="section">
        <motion.div {...fade} className="section-head">
          <span className="eyebrow">How it works</span>
          <h2>Stop guessing why it's not working.</h2>
          <p>Three steps. Honest, never cruel.</p>
        </motion.div>
        <div className="steps">
          {[
            ['📲', 'Bring your profile', 'Import your Tinder, Hinge or Bumble data file, or add your photos and text. No logins, ever. The scanner flags the obvious stuff first.'],
            ['🧐', 'Strangers and friends review it', 'People who are into people like you say yes or pass, and every pass comes with a reason. Friends review you from a link on your Story.'],
            ['📈', 'Fix it and re-test', 'See the top reasons people pass and what is working. Fix your real profile, send the new version, compare.'],
          ].map(([e, t, d], i) => (
            <motion.div key={t} className="step" {...fade} transition={{ ...fade.transition, delay: i * 0.08 }}>
              <span className="step-num">0{i + 1}</span>
              <span className="step-emoji">{e}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="scanner" className="section split scanner-section">
        <motion.div {...fade} className="split-copy">
          <span className="eyebrow">The profile scanner</span>
          <h2>Your profile, x-rayed in seconds.</h2>
          <p>Import your Tinder, Hinge or Bumble data, or build a fresh profile here. The scanner checks every photo, line and prompt and flags the obvious problems before real people see it.</p>
          <ul className="checks">
            <li><Icon name="check" size={18} /> Dark, blurry and look-alike photos</li>
            <li><Icon name="check" size={18} /> Clichés, red flags and lazy prompt answers</li>
            <li><Icon name="check" size={18} /> Your real match rate from your app's data</li>
          </ul>
          <button className="btn btn-primary btn-lg" onClick={onStart}>Scan my profile, free <Icon name="arrow" size={18} /></button>
        </motion.div>
        <motion.div {...fade} transition={{ ...fade.transition, delay: 0.1 }}>
          <ScannerDemo />
        </motion.div>
      </section>

      <section id="friends" className="section split link-section">
        <motion.div {...fade} className="split-copy">
          <span className="eyebrow">Ask your friends</span>
          <h2>“Be honest: would you swipe right on me?”</h2>
          <p>Share one link to your Instagram Story or group chat. Friends see your profile exactly like a stranger would, swipe, and tell you why. They can stay anonymous, so they can actually be honest.</p>
          <ul className="checks">
            <li><Icon name="check" size={18} /> A ready-made Story image with a spot for the Link sticker</li>
            <li><Icon name="check" size={18} /> Friends choose: anonymous or named</li>
            <li><Icon name="check" size={18} /> Block anyone without learning who they are</li>
          </ul>
          <button className="btn btn-primary btn-lg" onClick={onStart}>Get my link <Icon name="arrow" size={18} /></button>
        </motion.div>
        <motion.div {...fade} transition={{ ...fade.transition, delay: 0.1 }} className="link-mock">
          <div className="link-phone">
            <div className="ml-card">
              <div className="ml-card-top" style={{ background: 'linear-gradient(135deg, #FF3D68, #FF8A3D)' }}>
                <span className="ml-avatar"><img src="./people/maya-face.jpg" alt="" /></span>
                <span className="ml-handle">@maya.designs</span>
                <h3>Be honest: would you swipe right on me?</h3>
              </div>
              <div className="ml-card-body"><span className="ml-placeholder">tap the link, be honest</span></div>
            </div>
            <div className="link-sticker">🔗 REALITYCHECK.LINK</div>
            <div className="link-arrows">↑ ↑ ↑</div>
          </div>
          <div className="link-inbox">
            {[['❤️', 'Would swipe right', 'A friend · 2m ago'], ['✋', 'Would pass: 📸 photos', 'A friend · 9m ago'], ['❤️', '“Your Lisbon story is so you”', 'Jordan (friend) · 1h ago']].map(([e, t, sub], i) => (
              <motion.div key={i} className="ml-row" initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.15 }}>
                <span className="ml-heart">{e}</span>
                <span className="ml-row-main"><b>{t}</b><small>{sub}</small></span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      <section id="truth" className="section split">
        <motion.div {...fade} className="split-copy">
          <span className="eyebrow">Your results</span>
          <h2>Somebody said something about you.</h2>
          <p>See how many would swipe right, the reasons people pass ranked by how often they come up, what's working, and every note, word for word.</p>
          <ul className="checks">
            <li><Icon name="check" size={18} /> Strangers vs. friends, side by side</li>
            <li><Icon name="check" size={18} /> The fix for your top reason</li>
            <li><Icon name="check" size={18} /> Compare versions after you change something</li>
          </ul>
          <button className="btn btn-primary" onClick={onStart}>Find out what they said <Icon name="arrow" size={18} /></button>
        </motion.div>
        <motion.div {...fade} className="report-mock">
          <div className="report-head">
            <span>Example results</span>
            <span className="tag-lime">12 reviews</span>
          </div>
          {[['📸 Photos', 43], ['🗣️ Generic prompts', 27], ['🚩 Bio red flag', 18], ['😴 Boring bio', 12]].map(([l, p], i) => (
            <div className="bar-row" key={l}>
              <div className="bar-label"><span>{l}</span><b>{p}%</b></div>
              <div className="bar"><motion.i initial={{ width: 0 }} whileInView={{ width: `${p}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 + i * 0.1 }} /></div>
            </div>
          ))}
          <div className="blur-notes">
            <div className="blur-note"><span>“Sunglasses in all five pics, I'd like to see your eyes before…”</span></div>
            <div className="blur-note"><span>“Your prompt answer was literally ask me. I'm asking why…”</span></div>
            
          </div>
        </motion.div>
      </section>

      <section className="section">
        <motion.div {...fade} className="section-head">
          <span className="eyebrow">An example</span>
          <h2>Same person. Better profile.</h2>
          <p>What a typical fix looks like: three changes, one re-test.</p>
        </motion.div>
        <div className="ba">
          <motion.div className="ba-card" {...fade}>
            <div className="ba-head"><span className="ver">v1</span><b>Score 46</b><em className="bad">2 of 10 would swipe right</em></div>
            <ul>
              <li className="x">2 photos — both with sunglasses</li>
              <li className="x">“Love to travel, fluent in sarcasm”</li>
              <li className="x">Prompt answer: “ask me”</li>
              <li className="x">“No drama please”</li>
            </ul>
          </motion.div>
          <motion.div className="ba-arrow" {...fade}><Icon name="arrow" size={28} /></motion.div>
          <motion.div className="ba-card good" {...fade} transition={{ ...fade.transition, delay: 0.1 }}>
            <div className="ba-head"><span className="ver">v2</span><b>Score 84</b><em className="good">6 of 10 would swipe right</em></div>
            <ul>
              <li>5 photos — clear smiling lead + a hobby shot</li>
              <li>“Got lost in Lisbon for 3 days on purpose. Japan next — tips?”</li>
              <li>A real story for “Typical Sunday”</li>
              <li>“Looking for someone easygoing who communicates”</li>
            </ul>
          </motion.div>
        </div>
      </section>

      <section id="pricing" className="section">
        <motion.div {...fade} className="section-head">
          <span className="eyebrow">Pricing</span>
          <h2>Give a review, get a review.</h2>
          <p>Free while we're early.</p>
        </motion.div>
        <div className="pricing">
          {[
            ['Give to get', 'Free', '', ['3 stranger reviews to start', '+1 review for every profile you review', 'Unlimited friend reviews from your link', 'Full results, every note'], true],
            ['Boost', 'Coming soon', '', ['Jump the queue', '10 stranger reviews within a day', 'Written summary of what to fix'], false],
          ].map(([name, price, per, features, popular], i) => (
            <motion.div key={name} className={`price-card ${popular ? 'popular' : ''}`} {...fade} transition={{ ...fade.transition, delay: i * 0.08 }}>
              <h3>{name}</h3>
              <div className="price"><b>{price}</b><span>{per}</span></div>
              <ul>{features.map((f) => <li key={f}><Icon name="check" size={16} /> {f}</li>)}</ul>
              {popular && <button className="btn btn-primary btn-block" onClick={onStart}>Start free</button>}
            </motion.div>
          ))}
        </div>
      </section>

      <section id="faq" className="section faq">
        <motion.div {...fade} className="section-head">
          <span className="eyebrow">FAQ</span>
          <h2>Questions, honestly answered.</h2>
        </motion.div>
        <div className="faq-list">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={`faq-item ${faq === i ? 'open' : ''}`} onClick={() => setFaq(faq === i ? -1 : i)}>
              <div className="faq-q">{q}<span>{faq === i ? '–' : '+'}</span></div>
              <motion.div className="faq-a" initial={false} animate={{ height: faq === i ? 'auto' : 0, opacity: faq === i ? 1 : 0 }}>
                <p>{a}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </section>

      <section className="section cta-final">
        <motion.div {...fade} className="cta-box">
          <h2>Ready for the honest version?</h2>
          <p>Find out why they swipe left, then fix it.</p>
          <button className="btn btn-light btn-lg" onClick={onStart}>Get honest reviews, free <Icon name="arrow" size={18} /></button>
        </motion.div>
      </section>

      <footer className="footer">
        <Logo size="sm" />
        <span>© {new Date().getFullYear()} Reality Check. Honest, not cruel. People shown on this page are AI-generated examples. Not affiliated with Tinder, Hinge or Bumble.</span>
      </footer>
    </div>
  )
}
