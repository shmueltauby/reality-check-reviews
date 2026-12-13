import { motion } from 'framer-motion'
import { Icon } from './ui'

const TABS = [
  ['review', 'Review', 'flame'],
  ['results', 'My reviews', 'inbox'],
  ['profile', 'My Profile', 'scan'],
  ['me', 'Me', 'user'],
]

export default function TabBar({ route, go, badge }) {
  return (
    <nav className="tabbar">
      {TABS.map(([id, label, icon]) => {
        const on = route === id
        const count = id === 'results' ? badge : 0
        const solid = on && !['inbox', 'scan'].includes(icon)
        return (
          <button key={id} className={`tab ${on ? 'on' : ''}`} onClick={() => go(id)}>
            {on && <motion.span layoutId="tab-glow" className="tab-glow" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="tab-icon">
              <Icon name={icon} size={22} fill={solid ? 'currentColor' : 'none'} stroke={solid ? 0 : 2} />
              {count > 0 && <motion.em key={count} initial={{ scale: 0 }} animate={{ scale: 1 }}>{count}</motion.em>}
            </span>
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
