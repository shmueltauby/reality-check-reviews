// Reads official dating-app data exports (Tinder, Hinge, Bumble) entirely in the browser.
// Nothing is uploaded. We keep only what the profile report needs: photos, bio, job, interests,
// prompts and aggregate counts. Message text, contacts, email, IP and location are never stored.
//
// None of these apps document their export format and it changes over time, so every parser
// reads defensively: known file/field names first, then a keyword search through the JSON.
import { unzipSync, strFromU8 } from 'fflate'
import { readPhoto } from './analyze.js'

export const IMPORTS = {
  tinder: {
    label: 'Tinder',
    requestUrl: 'https://account.gotinder.com/data',
    requestLabel: 'Open Tinder\'s data page',
    helpUrl: 'https://www.help.tinder.com/hc/articles/115005626726-How-do-I-request-a-copy-of-my-personal-data',
    steps: [
      ['Request your data from Tinder', 'Log in to Tinder\'s “Download My Data” page and enter the email where you want the link.'],
      ['Download the zip from Tinder\'s email', 'It usually arrives within a few days. The link expires quickly, so grab it when it lands.'],
      ['Drop it here', 'The .zip as-is, or the .json file inside it plus your photos.'],
    ],
    gets: 'your photos, bio and your real swipe & match history',
    sample: './sample/tinder-data-sample.zip',
  },
  hinge: {
    label: 'Hinge',
    requestUrl: null,
    helpUrl: 'https://help.hinge.co/hc/en-us/search?query=download+my+data',
    steps: [
      ['Request your data in the Hinge app', 'Go to Settings → Download My Data and confirm the request.'],
      ['Download the zip Hinge sends you', 'Hinge emails a download link when it\'s ready. Save the zip before the link expires.'],
      ['Drop it here', 'The .zip as-is, or the .json files inside it (user, prompts, matches) plus your photos.'],
    ],
    gets: 'your photos, prompts and your real like & match history',
    sample: './sample/hinge-data-sample.zip',
  },
  bumble: {
    label: 'Bumble',
    requestUrl: null,
    helpUrl: 'https://support.bumble.com/hc/en-us/articles/28783199493917-Requesting-your-data',
    steps: [
      ['Ask Bumble for your data', 'Confirm your email in the Bumble app, then open Help / chat support from Settings and ask to “Request data”.'],
      ['Wait for Bumble\'s email', 'Bumble says it can take up to a month. Save the file when it arrives.'],
      ['Drop it here', 'The .zip or .json files Bumble sends, plus any photos.'],
    ],
    gets: 'your photos, bio, prompts and match totals',
    sample: './sample/bumble-data-sample.zip',
    bestEffort: true,
  },
}

const IMG = /\.(jpe?g|png|webp|gif)$/i
const MAX_IMG = 15 * 1024 * 1024
const DAY = 86400000
const str = (v) => (typeof v === 'string' ? v.trim() : '')
const arr = (v) => (Array.isArray(v) ? v : [])
const norm = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, '')
const base = (p) => p.split('/').pop().toLowerCase()
const mime = (p) => (/\.png$/i.test(p) ? 'image/png' : /\.webp$/i.test(p) ? 'image/webp' : /\.gif$/i.test(p) ? 'image/gif' : 'image/jpeg')
const junk = (p) => /(^|\/)__MACOSX\//.test(p) || base(p).startsWith('.')
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true })
const isTinder = (j) => j && typeof j === 'object' && !Array.isArray(j) && (j.Usage || (j.User && j.Messages !== undefined))
// Hinge's matches.json is a list of interactions carrying like / match arrays.
const looksHinge = (jsons) => jsons.some((f) => ['matches.json', 'match.json'].includes(base(f.path)) && Array.isArray(f.data) && f.data.some((x) => x && (Array.isArray(x.like) || Array.isArray(x.match))))

// Timestamps arrive as ISO strings, "YYYY-MM-DD HH:MM:SS", or epoch seconds/ms.
const toTime = (v) => {
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v
  if (typeof v !== 'string') return NaN
  const s = /^\d{4}-\d{2}-\d{2} \d/.test(v) ? v.replace(' ', 'T') : v
  return Date.parse(s)
}
const isoDay = (t) => new Date(t).toISOString().slice(0, 10)

// Breadth-first walk so shallow (profile-level) keys win over deeply nested ones.
function walk(root, visit, max = 40000) {
  const q = [root]
  for (let i = 0, n = 0; i < q.length && n < max; i++, n++) {
    const v = q[i]
    if (Array.isArray(v)) for (const x of v) { if (x && typeof x === 'object') q.push(x) }
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (visit(k, x, v) === false) return
        if (x && typeof x === 'object') q.push(x)
      }
    }
  }
}
function findValue(roots, keys, test = (v) => typeof v === 'string' && v.trim()) {
  const want = new Set(keys.map(norm))
  let found
  for (const r of roots) {
    walk(r, (k, v) => { if (want.has(norm(k)) && test(v)) { found = v; return false } })
    if (found !== undefined) return found
  }
}
const findString = (roots, keys) => str(findValue(roots, keys) || '')
function findList(roots, keys) {
  const v = findValue(roots, keys, (x) => Array.isArray(x) && x.length > 0)
  return arr(v).map((i) => (typeof i === 'string' ? i.trim() : str(i?.name) || str(i?.value) || str(i?.title))).filter(Boolean)
}
const textOf = (v) => (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.map(textOf).filter(Boolean).join(', ') : str(v?.name) || str(v?.value) || '')

// ---------------------------------------------------------------- file collection

async function collect(fileList) {
  const jsons = []
  const images = []
  for (const f of fileList) {
    const name = f.name.toLowerCase()
    if (name.endsWith('.zip')) {
      let entries
      try {
        entries = unzipSync(new Uint8Array(await f.arrayBuffer()), {
          filter: (e) => !junk(e.name) && (/\.json$/i.test(e.name) || (IMG.test(e.name) && e.originalSize < MAX_IMG)),
        })
      } catch {
        throw new Error('That zip file looks damaged. Try downloading it from the app\'s email again.')
      }
      for (const [path, data] of Object.entries(entries)) {
        if (/\.json$/i.test(path)) {
          try { jsons.push({ path, data: JSON.parse(strFromU8(data)) }) } catch {}
        } else images.push({ path, blob: new Blob([data], { type: mime(path) }) })
      }
    } else if (name.endsWith('.json')) {
      try { jsons.push({ path: f.name, data: JSON.parse(await f.text()) }) } catch {}
    } else if (IMG.test(name)) {
      images.push({ path: f.name, blob: f })
    }
  }
  return { jsons, images }
}

async function readPhotos(images, prefer) {
  // Prefer images from a media/photos folder (Hinge also ships verification selfies elsewhere).
  const pick = images.filter((i) => prefer.test(i.path))
  const list = (pick.length ? pick : images).sort((a, b) => natural(a.path, b.path))
  const read = await Promise.allSettled(list.slice(0, 10).map((im) => readPhoto(im.blob)))
  const photos = read.filter((r) => r.status === 'fulfilled').map((r) => r.value).slice(0, 6)
  return { photos, skipped: list.length - photos.length }
}

const wrongApp = (app, jsons) => {
  if (app !== 'tinder' && jsons.some((f) => isTinder(f.data))) return 'This looks like a Tinder export. Go back and pick Tinder instead.'
  if (app !== 'hinge' && looksHinge(jsons) && !jsons.some((f) => isTinder(f.data))) return 'This looks like a Hinge export. Go back and pick Hinge instead.'
  return null
}

export async function readExport(app, fileList) {
  const { jsons, images } = await collect([...fileList])
  if (!jsons.length && !images.length) throw new Error(`Couldn't find any ${IMPORTS[app].label} data in that file. Upload the .zip they emailed you, or the .json files inside it.`)
  const mismatch = wrongApp(app, jsons)
  if (mismatch) throw new Error(mismatch)
  const parsed = PARSERS[app](jsons)
  const { photos, skipped } = await readPhotos(images, /(^|\/)(media|photos?|images?|pictures?)\//i)
  if (!photos.length && !parsed.found) {
    throw new Error(`Couldn't read ${IMPORTS[app].label} profile data from that file. Try the .zip exactly as it was emailed to you.`)
  }
  return {
    profile: { source: app, photos, bio: parsed.bio || '', job: parsed.job || '', interests: (parsed.interests || []).slice(0, 5), prompts: parsed.prompts || [], stats: parsed.stats || null },
    meta: { name: parsed.name || '', age: parsed.age || null, school: parsed.school || '', skippedPhotos: skipped },
  }
}

// ---------------------------------------------------------------- shared stats

// events: [{ like?, match?, messaged? , t }] with t = time of the match (ms) when known.
function weeklyFrom(times, lastT) {
  const weekly = Array.from({ length: 12 }, () => 0)
  for (const t of times) {
    const w = Math.floor((lastT - t) / (7 * DAY))
    if (w >= 0 && w < 12) weekly[11 - w]++
  }
  return weekly
}
const perWeekOf = (weekly, firstT, lastT) => {
  const activeWeeks = Math.max(1, Math.min(8, Math.ceil((lastT - firstT) / (7 * DAY)) || 1))
  return Math.round((weekly.slice(-8).reduce((a, b) => a + b, 0) / activeWeeks) * 10) / 10
}

// ---------------------------------------------------------------- Tinder

function parseTinder(jsons) {
  const json = jsons.map((f) => f.data).find(isTinder)
  if (!json) throw new Error('Couldn\'t find Tinder data in that file. Upload the .zip Tinder emailed you, or the .json file inside it.')
  const U = json.User || {}
  const jobs = arr(U.jobs)
    .map((j) => {
      const title = str(j?.title?.name) || str(j?.title)
      const company = str(j?.company?.name) || str(j?.company)
      return title && company ? `${title} at ${company}` : title || company
    })
    .filter(Boolean)
  const birth = U.birth_date || U.birthDate
  return {
    found: true,
    bio: str(U.bio),
    job: jobs[0] || '',
    interests: arr(U.user_interests || U.interests || U.selected_interests).map((i) => str(i?.name) || str(i)).filter(Boolean),
    name: str(U.name) || str(U.full_name).split(' ')[0] || '',
    age: birth && !isNaN(new Date(birth)) ? Math.floor((Date.now() - new Date(birth)) / 3.15576e10) : null,
    school: str(arr(U.schools)[0]?.name),
    stats: tinderStats(json),
  }
}

// Daily counts keyed by date ("2024-03-01": 12), present only for days with activity.
function tinderStats(json) {
  const U = json.Usage || {}
  const series = (k) => (U[k] && typeof U[k] === 'object' && !Array.isArray(U[k]) ? U[k] : {})
  const sum = (k) => Object.values(series(k)).reduce((a, b) => a + (Number(b) || 0), 0)
  const days = new Set()
  for (const k of ['swipes_likes', 'swipes_passes', 'matches', 'app_opens']) for (const d of Object.keys(series(k))) if (!isNaN(Date.parse(d))) days.add(d)
  if (!days.size) return null
  const sorted = [...days].sort()
  const firstT = Date.parse(sorted[0])
  const lastT = Date.parse(sorted[sorted.length - 1])
  const weekly = Array.from({ length: 12 }, () => 0)
  for (const [d, v] of Object.entries(series('matches'))) {
    const w = Math.floor((lastT - Date.parse(d)) / (7 * DAY))
    if (w >= 0 && w < 12) weekly[11 - w] += Number(v) || 0
  }
  const threads = arr(json.Messages)
  return {
    app: 'tinder',
    likes: sum('swipes_likes'),
    passes: sum('swipes_passes'),
    matches: sum('matches'),
    first: sorted[0],
    last: sorted[sorted.length - 1],
    weekly,
    perWeek: perWeekOf(weekly, firstT, lastT),
    threads: threads.length,
    messaged: threads.filter((t) => arr(t?.messages).length > 0).length,
  }
}

// ---------------------------------------------------------------- Hinge
// Community-observed layout: user.json, prompts.json, matches.json, media.json (+ a media/ folder).
// matches.json is a list of interactions, one per person, with optional arrays:
// like (you liked them, maybe with a comment), match, chats (messages you sent), block (removed), we_met.

function parseHinge(jsons) {
  const byName = (n) => jsons.find((f) => base(f.path) === n)?.data
  const user = byName('user.json') || {}
  const profileRoots = [user.profile || user, user]
  const title = findString(profileRoots, ['job_title', 'jobtitle', 'job', 'occupation'])
  const work = textOf(findValue(profileRoots, ['workplaces', 'workplace', 'company', 'employer'], (v) => textOf(v)))
  const prompts = hingePrompts(byName('prompts.json') ?? findValue(jsons.map((f) => f.data), ['prompts'], (v) => Array.isArray(v)))
  const matches = byName('matches.json') ?? byName('match.json')
  const age = findValue(profileRoots, ['age'], (v) => Number(v) > 17 && Number(v) < 100)
  const name = findString(profileRoots, ['first_name', 'firstname', 'name'])
  return {
    found: !!(name || title || prompts.length || Array.isArray(matches)),
    bio: '', // Hinge has no free-text bio: prompts do that job
    job: title && work ? `${title} at ${work}` : title || work,
    interests: [],
    prompts,
    name,
    age: age ? Number(age) : null,
    school: textOf(findValue(profileRoots, ['schools', 'school', 'education', 'education_attained'], (v) => textOf(v))),
    stats: hingeStats(matches),
  }
}

function hingePrompts(list) {
  const items = arr(list)
    .filter((p) => p && typeof p === 'object')
    .filter((p) => !p.type || /text/i.test(String(p.type)))
    .map((p) => ({
      q: str(p.prompt) || str(p.question) || str(p.prompt_text) || str(p.title),
      a: str(p.text) || str(p.answer) || str(p.response) || str(p.answer_text),
      t: toTime(p.user_updated || p.updated || p.created || p.created_at),
    }))
    .filter((p) => p.q && p.a)
  // The export can include prompts you've since replaced: keep the 3 most recent.
  items.sort((a, b) => (b.t || 0) - (a.t || 0))
  return items.slice(0, 3).map(({ q, a }) => ({ q, a }))
}

function hingeStats(matches) {
  const list = arr(matches).filter((m) => m && typeof m === 'object')
  if (!list.length) return null
  const has = (m, k) => arr(m[k]).length > 0
  const firstTime = (m, k) => toTime(arr(m[k])[0]?.timestamp ?? arr(m[k])[0]?.time ?? arr(m[k])[0]?.created)
  const times = []
  for (const m of list) for (const k of ['like', 'match', 'chats', 'block', 'we_met']) for (const e of arr(m[k])) { const t = toTime(e?.timestamp ?? e?.time ?? e?.created); if (!isNaN(t)) times.push(t) }
  if (!times.length) return null
  const firstT = Math.min(...times)
  const lastT = Math.max(...times)
  const matched = list.filter((m) => has(m, 'match'))
  const likes = list.filter((m) => has(m, 'like'))
  const weekly = weeklyFrom(matched.map((m) => firstTime(m, 'match')).filter((t) => !isNaN(t)), lastT)
  return {
    app: 'hinge',
    likes: likes.length,
    passes: null,
    matches: matched.length,
    first: isoDay(firstT),
    last: isoDay(lastT),
    weekly,
    perWeek: perWeekOf(weekly, firstT, lastT),
    threads: matched.length,
    messaged: matched.filter((m) => has(m, 'chats')).length,
    commented: likes.filter((m) => arr(m.like).some((l) => str(l?.comment))).length,
    likedYouFirst: matched.filter((m) => !has(m, 'like')).length,
    met: list.filter((m) => arr(m.we_met).some((w) => w?.did_meet_subject === true || /^yes$/i.test(String(w?.did_meet_subject)))).length,
  }
}

// ---------------------------------------------------------------- Bumble (best effort: format undocumented)

function parseBumble(jsons) {
  // Profile-ish files first; never pull profile fields out of message/chat files.
  const score = (p) => (/profile|user|account|me\b/i.test(p) ? 0 : /message|chat|conversation/i.test(p) ? 2 : 1)
  const files = [...jsons].sort((a, b) => score(a.path) - score(b.path))
  const profileRoots = files.filter((f) => score(f.path) < 2).map((f) => f.data)
  const bio = findString(profileRoots, ['about_me', 'aboutme', 'about', 'bio', 'profile_text', 'description'])
  const title = findString(profileRoots, ['job_title', 'jobtitle', 'occupation', 'job', 'work'])
  const company = findString(profileRoots, ['company', 'employer', 'workplace'])
  const prompts = arr(findValue(profileRoots, ['prompts', 'profile_prompts', 'questions'], (v) => Array.isArray(v)))
    .map((p) => ({ q: str(p?.question) || str(p?.prompt) || str(p?.title), a: str(p?.answer) || str(p?.text) || str(p?.response) }))
    .filter((p) => p.q && p.a)
    .slice(0, 3)
  const name = findString(profileRoots, ['first_name', 'firstname', 'name'])
  const age = findValue(profileRoots, ['age'], (v) => Number(v) > 17 && Number(v) < 100)
  return {
    found: !!(bio || title || name || prompts.length),
    bio,
    job: title && company ? `${title} at ${company}` : title || company,
    interests: findList(profileRoots, ['interests', 'interest_badges', 'badges', 'hobbies']),
    prompts,
    name,
    age: age ? Number(age) : null,
    school: textOf(findValue(profileRoots, ['education', 'school', 'schools'], (v) => textOf(v))),
    stats: genericStats(jsons.map((f) => f.data), 'bumble'),
  }
}

// Looks for a list of matches/conversations and counts how many you messaged.
function genericStats(roots, app) {
  const list = arr(findValue(roots, ['matches', 'conversations', 'connections'], (v) => Array.isArray(v) && v.some((x) => x && typeof x === 'object')))
  if (!list.length) return null
  const timeKeys = ['matched_at', 'match_date', 'matchdate', 'created_at', 'created', 'date', 'timestamp']
  const times = list.map((m) => toTime(timeKeys.map((k) => m?.[k]).find((v) => v != null))).filter((t) => !isNaN(t))
  // Sender fields aren't known, so this counts matches that had any conversation at all.
  const messaged = list.filter((m) => Object.entries(m || {}).some(([k, v]) => /message|chat/i.test(k) && Array.isArray(v) && v.length > 0)).length
  const firstT = times.length ? Math.min(...times) : NaN
  const lastT = times.length ? Math.max(...times) : NaN
  const weekly = times.length ? weeklyFrom(times, lastT) : Array.from({ length: 12 }, () => 0)
  return {
    app,
    likes: null,
    passes: null,
    matches: list.length,
    first: times.length ? isoDay(firstT) : null,
    last: times.length ? isoDay(lastT) : null,
    weekly,
    perWeek: times.length ? perWeekOf(weekly, firstT, lastT) : 0,
    threads: list.length,
    messaged,
  }
}

const PARSERS = { tinder: parseTinder, hinge: parseHinge, bumble: parseBumble }

// ---------------------------------------------------------------- insights from the user's own numbers

export function dataInsights(s) {
  if (!s) return []
  const out = []
  if (s.passes != null) {
    const swipes = s.likes + s.passes
    const right = swipes ? s.likes / swipes : 0
    if (swipes >= 50 && right >= 0.7) {
      out.push({ sev: 2, title: `You swipe right on ${Math.round(right * 100)}% of profiles`, fix: 'Liking almost everyone gets you matches you don\'t care about and won\'t message. Be pickier and put that time into your photos.' })
    }
  }
  if (s.threads >= 3 && s.threads - s.messaged >= Math.ceil(s.threads * 0.3)) {
    const n = s.threads - s.messaged
    out.push(s.app === 'bumble'
      ? { sev: 2, title: `${n} of your ${s.threads} matches never became a conversation`, fix: 'On Bumble the clock is ticking. Reply fast, and if you\'re the one opening, mention something specific from their profile.' }
      : { sev: 2, title: `You never messaged ${n} of your ${s.threads} matches`, fix: 'Matches go cold fast. Send an opener within a day that mentions something from their profile.' })
  }
  if (s.app === 'hinge' && s.likes >= 10 && s.commented / s.likes < 0.3) {
    out.push({ sev: 1, title: `Only ${Math.round((s.commented / s.likes) * 100)}% of your likes had a comment`, fix: 'A comment about their photo or prompt gives them something to reply to. A plain like is easy to scroll past.' })
  }
  const recent = s.weekly.slice(-4).reduce((a, b) => a + b, 0)
  const before = s.weekly.slice(-8, -4).reduce((a, b) => a + b, 0)
  if (before >= 4 && recent < before * 0.7) {
    out.push({ sev: 1, title: `Your matches dropped ${Math.round((1 - recent / before) * 100)}% in your last 4 weeks`, fix: 'A stale profile slows down. Swap your first photo and refresh your words, then compare the next 4 weeks.' })
  }
  if (s.likes >= 50 && s.matches / s.likes < 0.03) {
    out.push({ sev: 2, title: `${((s.matches / s.likes) * 100).toFixed(1)} matches per 100 ${s.app === 'tinder' ? 'right swipes' : 'likes'}`, fix: 'Your likes aren\'t converting. That points at the profile, not the volume. Start with the top fixes above.' })
  }
  return out
}
