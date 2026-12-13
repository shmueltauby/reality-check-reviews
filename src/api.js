// Server calls (Supabase) and sharing helpers for profile reviews.
//
// The publishable key is meant to ship in the browser: the tables can't be read directly,
// and every function checks the account's secret before reading or changing anything.
// Schema: supabase/migrations/.

const API = 'https://auhmomlvfkylfjopzyrf.supabase.co/rest/v1/rpc/'
const KEY = 'sb_publishable_uqd_qZHgqnLRLRZVGFNnUw_vcQaws0e'

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/
export const suggestUsername = (name) => `${(name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user'}${10 + Math.floor(Math.random() * 90)}`

async function rpc(fn, args) {
  let res
  try {
    res = await fetch(API + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
  } catch {
    throw new Error('offline')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.message || 'server_error')
  return data
}

const ERRORS = {
  username_taken: 'That username is taken. Try another one.',
  rate_limited: 'Slow down a little. Try again in a bit.',
  no_such_user: "This profile doesn't exist anymore.",
  not_signed_in: "Your account on this device couldn't be found.",
  offline: "You're offline. Check your connection and try again.",
  own_profile: "That's your own profile. Share the link with friends instead.",
  profile_updated: 'They just updated their profile. Reload to see the new version.',
  already_reviewed: 'You already reviewed this version.',
  sample_profile: "The sample profile can't go to real people. Add your own first.",
  no_longer_needed: 'This profile has all the reviews it asked for. On to the next one.',
}
export const errorText = (e) => ERRORS[e?.message] || 'Something went wrong. Try again.'

const auth = (u) => ({ p_id: u.id, p_secret: u.secret })

// What a reviewer sees. Your app stats and photo analysis stay on your device.
export const publicProfile = (mine) => ({
  source: mine.source,
  photos: mine.photos.map((p) => ({ src: p.src })),
  bio: mine.bio || '',
  prompts: (mine.prompts || []).filter((p) => p.a && p.a.trim()),
  job: mine.job || '',
  interests: mine.interests || [],
})

export const api = {
  createAccount: ({ name, username, age }) => rpc('create_account', { p_name: name.trim().slice(0, 20), p_username: username, p_age: Number(age) }),
  updateMe: (u) => rpc('update_me', { ...auth(u), p_name: u.name.trim().slice(0, 20), p_age: Number(u.age), p_gender: u.gender || null, p_show_me: u.showMe || 'all' }),
  setUsername: (u, username) => rpc('set_username', { ...auth(u), p_username: username }),
  saveProfile: (u, mine) => rpc('save_review_profile', { ...auth(u), p_data: publicProfile(mine), p_want: u.showMe || 'all' }),
  status: (u) => rpc('review_status', auth(u)),
  queue: (u) => rpc('next_to_review', { ...auth(u), p_limit: 3 }),
  profile: (username) => rpc('get_review_profile', { p_username: username }),
  review: (u, r) => rpc('submit_review', {
    ...auth(u), p_owner_username: r.username, p_version: r.version, p_source: r.source, p_verdict: r.verdict,
    p_reasons: r.reasons || [], p_likes: r.likes || [], p_note: r.note || null, p_tone: r.verdict === 'left' ? r.tone : null, p_anon: r.anon ?? true,
  }),
  async myReviews(u) {
    const rows = await rpc('my_reviews', auth(u))
    return rows.map((r) => ({ id: r.id, version: r.version, source: r.source, verdict: r.verdict, reasons: r.reasons, likes: r.likes, note: r.note, tone: r.tone, fromName: r.from_name, at: Date.parse(r.created_at) }))
  },
  block: (u, reviewId) => rpc('block_reviewer', { ...auth(u), p_review: reviewId }),
  claimBoost: (u) => rpc('claim_boost', auth(u)),
  deleteAccount: (u) => rpc('delete_my_account', auth(u)),
}

// Every profile gets a server account (no password: this device keeps a secret key).
let pending = null
export function ensureAccount(user, dispatch) {
  if (!user) return Promise.reject(new Error('not_signed_in'))
  if (user.secret) return Promise.resolve(user)
  if (pending) return pending
  pending = (async () => {
    let username = user.username && USERNAME_RE.test(user.username) ? user.username : suggestUsername(user.name)
    for (let i = 0; i < 6; i++) {
      try {
        const acc = await api.createAccount({ name: user.name, username, age: user.age })
        const full = { ...user, ...acc }
        dispatch({ type: 'account', ...acc })
        await api.updateMe(full).catch(() => {})
        return full
      } catch (e) {
        if (e.message !== 'username_taken') throw e
        username = suggestUsername(user.name)
      }
    }
    throw new Error('username_taken')
  })().finally(() => { pending = null })
  return pending
}

export const refreshReviews = () => window.dispatchEvent(new Event('rc-refresh'))

// Send your current profile out for review (strangers' queue + your friend link).
export async function submitProfile(user, mine, dispatch) {
  if (mine.sample) throw new Error('sample_profile')
  const u = await ensureAccount(user, dispatch)
  const { version } = await api.saveProfile(u, mine)
  dispatch({ type: 'submitted', version })
  refreshReviews()
  return version
}

// ---------------------------------------------------------------- your link

export const LINK_PROMPT = { id: 'swipe', text: 'Be honest: would you swipe right on me?', theme: ['#FF3D68', '#FF8A3D'] }
export const linkFor = (user) => `${location.origin}${location.pathname}#/u/${user.username}`
export function parseLink(hash = location.hash) {
  const m = hash.match(/^#\/u\/([^?/]+)/)
  return m ? { username: decodeURIComponent(m[1]).toLowerCase() } : null
}

// ---------------------------------------------------------------- story images (1080×1920)

const W = 1080
const H = 1920
const FONT = '"Bricolage Grotesque", "Inter", system-ui, sans-serif'

function wrap(g, text, max) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > max && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  return lines
}
function rr(g, x, y, w, h, r) {
  g.beginPath()
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h)
}
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src })

async function drawHeader(g, { prompt, username, name, photo }, top) {
  const x = 90
  const w = W - 180
  g.font = `800 66px ${FONT}`
  const lines = wrap(g, prompt.text, w - 120)
  const h = 230 + lines.length * 78
  // card header: gradient
  const grad = g.createLinearGradient(x, top, x + w, top + h)
  grad.addColorStop(0, prompt.theme[0])
  grad.addColorStop(1, prompt.theme[1])
  g.save()
  rr(g, x, top, w, h, [56, 56, 0, 0]); g.fillStyle = grad; g.fill()
  g.restore()
  // avatar
  const ax = W / 2
  const ay = top + 95
  g.save()
  g.beginPath(); g.arc(ax, ay, 58, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill()
  const img = photo && (await loadImg(photo))
  g.beginPath(); g.arc(ax, ay, 52, 0, Math.PI * 2); g.clip()
  if (img) {
    const s = Math.min(img.width, img.height)
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, ax - 52, ay - 52, 104, 104)
  } else {
    g.fillStyle = prompt.theme[0]; g.fillRect(ax - 52, ay - 52, 104, 104)
    g.fillStyle = '#fff'; g.font = `800 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText((name || username || '?')[0].toUpperCase(), ax, ay + 2)
  }
  g.restore()
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.fillText(`@${username}`, ax, top + 200)
  g.fillStyle = '#fff'; g.font = `800 66px ${FONT}`
  lines.forEach((l, i) => g.fillText(l, ax, top + 290 + i * 78))
  return top + h
}

export async function storyImage({ prompt, username, name, photo, message }) {
  await document.fonts?.ready
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, prompt.theme[0])
  bg.addColorStop(1, prompt.theme[1])
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  // soft glow
  const glow = g.createRadialGradient(W * 0.8, H * 0.15, 0, W * 0.8, H * 0.15, 700)
  glow.addColorStop(0, 'rgba(255,255,255,0.25)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = glow
  g.fillRect(0, 0, W, H)

  const top = message ? 420 : 520
  const headerEnd = await drawHeader(g, { prompt, username, name, photo }, top)
  // white body
  g.font = `700 54px ${FONT}`
  const body = message ? wrap(g, message, W - 300) : ['would you swipe right?']
  const bodyH = message ? 120 + body.length * 68 : 170
  g.save()
  g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 50; g.shadowOffsetY = 18
  rr(g, 90, headerEnd, W - 180, bodyH, [0, 0, 56, 56]); g.fillStyle = '#fff'; g.fill()
  g.restore()
  g.textAlign = 'center'
  g.fillStyle = message ? '#1d1420' : 'rgba(29,20,32,0.35)'
  g.font = message ? `700 54px ${FONT}` : `600 46px ${FONT}`
  body.forEach((l, i) => g.fillText(l, W / 2, headerEnd + (message ? 95 : 100) + i * 68))

  // call to action + link-sticker spot
  const y = headerEnd + bodyH + 120
  g.fillStyle = '#fff'
  g.font = `800 56px ${FONT}`
  g.fillText(message ? 'be honest about mine 👇' : '👆 tap the link, be honest', W / 2, y)
  g.save()
  g.setLineDash([22, 18]); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,0.75)'
  rr(g, W / 2 - 260, y + 60, 520, 130, 65); g.stroke()
  g.restore()
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = `600 36px ${FONT}`
  g.fillText('add your link sticker here', W / 2, y + 138)

  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.font = `800 44px ${FONT}`
  g.fillText('reality check', W / 2, H - 110)
  return new Promise((res) => c.toBlob((b) => res(new File([b], message ? 'reality-check-reply.png' : 'reality-check-link.png', { type: 'image/png' })), 'image/png'))
}

// Share to the native share sheet (Instagram shows up there on phones); otherwise download.
export async function shareImage(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return 'downloaded'
}
