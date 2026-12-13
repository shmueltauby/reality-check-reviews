import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useTransform, animate } from 'framer-motion'
import { INTERESTS } from '../analyze'
import { Icon } from './ui'

// Photo, prompt, photo, prompt… like a real dating profile.
export function slidesFor(data) {
  const photos = data.photos || []
  const proms = (data.prompts || []).filter((p) => p.a && p.a.trim())
  const out = []
  for (let k = 0; k < Math.max(photos.length, proms.length); k++) {
    if (photos[k]) out.push({ kind: 'photo', src: photos[k].src })
    if (proms[k]) out.push({ kind: 'prompt', q: proms[k].q, a: proms[k].a })
  }
  return out.length ? out : [{ kind: 'prompt', q: 'About me', a: data.bio || '…' }]
}

// A reviewable profile. With `swipeable`, drag it left/right or send `cmd` to fly it off.
export default function ProfileCard({ data, name, age, swipeable, cmd, onSwipe, className = '' }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-300, 300], [-14, 14])
  const likeO = useTransform(x, [30, 120], [0, 1])
  const nopeO = useTransform(x, [-120, -30], [1, 0])
  const [i, setI] = useState(0)
  const flying = useRef(false)
  const usedCmd = useRef(cmd)
  const slides = slidesFor(data)
  const cur = slides[Math.min(i, slides.length - 1)]
  const bg = cur.kind === 'photo' ? cur.src : [...slides.slice(0, i)].reverse().find((s) => s.kind === 'photo')?.src || data.photos?.[0]?.src

  const fly = async (dir) => {
    if (flying.current) return
    flying.current = true
    await animate(x, dir === 'left' ? -700 : 700, { duration: 0.32, ease: [0.4, 0, 1, 1] })
    onSwipe?.(dir)
  }
  useEffect(() => {
    if (!swipeable || !cmd || cmd === usedCmd.current) return
    usedCmd.current = cmd
    fly(cmd.dir)
  }, [cmd, swipeable])

  return (
    <motion.div
      className={`card review-card ${className}`}
      style={swipeable ? { x, rotate } : undefined}
      drag={swipeable ? 'x' : false}
      dragMomentum={false}
      onDragEnd={(_, info) => {
        if (info.offset.x > 110 || info.velocity.x > 650) fly('right')
        else if (info.offset.x < -110 || info.velocity.x < -650) fly('left')
        else animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 })
      }}
      onTap={(e) => {
        const r = e.target.closest('.card').getBoundingClientRect()
        const cx = e.clientX ?? e.changedTouches?.[0]?.clientX
        setI((n) => (cx - r.left > r.width / 2 ? Math.min(slides.length - 1, n + 1) : Math.max(0, n - 1)))
      }}
    >
      <div className="card-bars">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      {swipeable && (
        <>
          <motion.div className="stamp stamp-like" style={{ opacity: likeO }}>YES</motion.div>
          <motion.div className="stamp stamp-nope" style={{ opacity: nopeO }}>PASS</motion.div>
        </>
      )}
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
        <h3>{name} <span>{age || ''}</span></h3>
        {data.job && <div className="card-meta"><span><Icon name="bag" size={14} /> {data.job}</span></div>}
        {i === 0 && data.bio && <p className="card-bio">{data.bio}</p>}
        {i === 0 && data.interests?.length > 0 && (
          <div className="card-tags">{data.interests.map((t) => <em key={t}>{INTERESTS.find(([x]) => x === t)?.[1]} {t}</em>)}</div>
        )}
      </div>
    </motion.div>
  )
}
