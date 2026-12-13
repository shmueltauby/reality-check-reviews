import { useState } from 'react'
import { avatarUrl, faceFor } from '../data'

export function Logo({ size = 'md' }) {
  return (
    <span className={`logo logo-${size}`}>
      <span className="logo-mark">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <span className="logo-word">reality<span>check</span></span>
    </span>
  )
}

export function Avatar({ seed, grad, size = 48, style = 'notionists', className = '', ring, self, src }) {
  const [err, setErr] = useState(false)
  const photo = src || (!self && faceFor(seed))
  const bg = grad ? `linear-gradient(135deg, ${grad[0]}, ${grad[1]})` : 'linear-gradient(135deg,#f6d3dc,#fbe3cc)'
  return (
    <span
      className={`avatar ${ring ? 'avatar-ring' : ''} ${className}`}
      style={{ width: size, height: size, background: bg }}
    >
      {!err ? (
        <img src={photo || avatarUrl(seed, style)} alt="" draggable={false} onError={() => setErr(true)} className={photo ? 'is-photo' : ''} />
      ) : (
        <b style={{ fontSize: size * 0.4 }}>{seed?.[0]?.toUpperCase()}</b>
      )}
    </span>
  )
}

const paths = {
  x: <path d="M6 6l12 12M18 6L6 18" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />,
  star: <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8L3.6 9.6l5.8-.8z" />,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></>,
  flame: <path d="M12 21c-4 0-7-2.7-7-6.5 0-3 2-5 3.5-6.5.3 2 1.3 3 2.5 3.5C11 8 12 5 15 3c-.5 3 1 4.5 2.3 6.2C18.4 10.6 19 12.3 19 14.5 19 18.3 16 21 12 21z" />,
  inbox: <><path d="M4 13l2.5-7h11L20 13" /><path d="M4 13v5a1 1 0 001 1h14a1 1 0 001-1v-5h-5l-1 2h-4l-1-2z" /></>,
  chat: <path d="M5 18l-1.5 3L8 19.5A9 9 0 103 12c0 2.2.8 4.2 2 6z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  pin: <><path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></>,
  bag: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8a3 3 0 016 0" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  download: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M4 19h16" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  scan: <><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3" /><path d="M7 12h10" /></>,
}

export function Icon({ name, size = 22, stroke = 2.2, fill = 'none', className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}
