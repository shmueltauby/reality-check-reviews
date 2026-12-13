// Instant profile analysis. Runs fully in the browser: heuristics over the bio, prompts and photo stats.
// Real swiper feedback comes later via reality checks; this is the "first pass" doctor.

export const SOURCES = [
  { id: 'rc', label: 'Reality Check', prompts: 3, native: true },
  { id: 'hinge', label: 'Hinge', prompts: 3 },
  { id: 'tinder', label: 'Tinder', prompts: 0 },
  { id: 'bumble', label: 'Bumble', prompts: 2 },
  { id: 'other', label: 'Other app', prompts: 1 },
]

export const PROMPT_QUESTIONS = [
  'My simple pleasures',
  'A shower thought I recently had',
  'I\'m looking for',
  'Typical Sunday',
  'The way to win me over is',
  'Green flags I look for',
  'My most irrational fear',
  'I go crazy for',
  'Two truths and a lie',
  'We\'ll get along if',
]

export const PROMPT_HINTS = {
  'My simple pleasures': 'e.g. "Saturday farmers market, a flat white and a crossword I won\'t finish."',
  'A shower thought I recently had': 'e.g. "If you clean a vacuum, you become the vacuum."',
  "I'm looking for": 'e.g. "Someone who texts back and wants to rank every taco place in town with me."',
  'Typical Sunday': 'e.g. "Long run, big brunch, then losing at Scrabble to my grandma."',
  'The way to win me over is': 'e.g. "Pick a restaurant I\'ve never been to and order for both of us."',
  'Green flags I look for': 'e.g. "Nice to waiters, has one weird hobby, sends voice notes under 2 minutes."',
  'My most irrational fear': 'e.g. "Geese. They know what they did."',
  'I go crazy for': 'e.g. "A perfectly ripe mango and a jazz bar with 11 people in it."',
  'Two truths and a lie': 'e.g. "I\'ve met a president, I can juggle, I\'ve never seen Star Wars."',
  "We'll get along if": 'e.g. "You\'ll split dessert and argue about movie endings with me."',
}

export const INTERESTS = [
  ['Cooking', '🍳'], ['Hiking', '🥾'], ['Coffee', '☕'], ['Live music', '🎸'], ['Travel', '✈️'], ['Dogs', '🐶'],
  ['Running', '🏃'], ['Books', '📚'], ['Gaming', '🎮'], ['Art', '🎨'], ['Yoga', '🧘'], ['Wine', '🍷'],
  ['Film', '🎬'], ['Climbing', '🧗'], ['Board games', '🎲'], ['Photography', '📷'], ['Baking', '🥐'], ['Football', '⚽'],
]

// Specific, non-cliché lines per interest. Specifics + a question = the formula that gets replies.
const LINES = {
  Cooking: ['Currently perfecting a 48-hour ramen broth.', 'My shakshuka has ended at least 2 arguments.'],
  Hiking: ['Happiest at a summit with a sandwich I planned on Tuesday.', 'Hiked 6 waterfalls this year and ranked all of them.'],
  Coffee: ['Oat flat white, extra hot. Judge me.', 'I can find the best espresso within 1 km of anywhere.'],
  'Live music': ['Last gig: a jazz trio in a basement with 11 people. Life-changing.', 'Front row or nothing, then a 2am diner.'],
  Travel: ['Got lost in Lisbon for 3 days on purpose. Japan next.', 'I plan whole trips around one specific bakery.'],
  Dogs: ['My dog Biscuit has more friends than me and I\'m fine with it.', 'I will stop mid-sentence to say hi to your dog.'],
  Running: ['Training for my 2nd half marathon, mostly for the pancakes after.', 'Sunday 10k, then a very earned brunch.'],
  Books: ['Trying to read 30 books this year. Currently at 17 and panicking.', 'I\'ll lend you a book and ask about it every week.'],
  Gaming: ['Undefeated on Rainbow Road (citation needed).', 'Looking for a co-op partner who won\'t steal the last health pack.'],
  Art: ['I paint badly and frame it anyway.', 'Museum date? I\'ll do the audio-guide voices.'],
  Yoga: ['Can hold a headstand for 40 seconds. Cannot hold a grudge.', 'Sunrise yoga, then pastries. Balance.'],
  Wine: ['Natural wine fan who still can\'t pronounce half of them.', 'I\'ll pick the wine, you pick the playlist.'],
  Film: ['I log every movie on Letterboxd within an hour of watching it.', 'Will defend Paddington 2 as a perfect film.'],
  Climbing: ['Sending V4s and falling off V5s with total confidence.', 'Chalk on my hands, chalk on my couch.'],
  'Board games': ['I own 40 board games and teach the rules very patiently.', 'Catan night is sacred. Bring snacks, not alliances.'],
  Photography: ['I shoot on a 1987 film camera, so every photo is a surprise.', 'I\'ll take the good photos of you on our trips.'],
  Baking: ['My sourdough starter is named Doughvid and he\'s 3.', 'Friday cinnamon rolls are non-negotiable.'],
  Football: ['Season ticket holder, emotionally unstable on Saturdays.', 'Sunday league midfielder, mostly for the pub after.'],
}
const HOOKS = [
  'What\'s your most controversial food opinion?',
  'Best concert you\'ve ever been to?',
  'What does your perfect Saturday look like?',
  'What\'s the one spot in town I have to try?',
  'What\'s your go-to karaoke song?',
  'Pineapple on pizza: yes or absolutely not?',
]

export function bioIdeas(interests = [], job = '', seed = 0) {
  const picks = (interests.length ? interests : ['Coffee', 'Travel', 'Cooking']).filter((i) => LINES[i])
  // Interleave so neighbouring lines come from different interests: A0 B0 C0 A1 B1 C1
  const L = []
  for (const idx of [0, 1]) for (const i of picks) L.push(LINES[i][idx])
  const key = (x) => [x % L.length, (x + 1) % L.length].sort().join()
  const used = new Set()
  const out = []
  let x = seed * 2
  for (let k = 0; k < 3; k++) {
    for (let t = 0; t < L.length && used.has(key(x)); t++) x++
    used.add(key(x))
    const lines = [...new Set([L[x % L.length], L[(x + 1) % L.length]])]
    if (job && k === 1) lines.unshift(`${job} by day.`)
    lines.push(HOOKS[(seed * 3 + k) % HOOKS.length])
    out.push(lines.join(' '))
    x += 2
  }
  return [...new Set(out)]
}

// Cliches people roll their eyes at, with a better direction.
const CLICHES = [
  [/love (to )?travel|wanderlust|travel(l)?ing the world/i, '"Love to travel"', 'Name the trip. "Got lost in Lisbon for 3 days on purpose — next up: Japan" gives people something to ask about.'],
  [/fluent in sarcasm|sarcas(m|tic)/i, '"Fluent in sarcasm"', 'Don\'t say it — show it. Write one actually funny line instead.'],
  [/partner in crime/i, '"Partner in crime"', 'Say what you\'d actually do together: "someone to split appetizers and argue about movie endings with".'],
  [/work hard,? play hard/i, '"Work hard, play hard"', 'Swap for one specific thing you do on a weekend.'],
  [/good vibes( only)?|positive vibes/i, '"Good vibes only"', 'Vague. Describe a moment that gives you good vibes.'],
  [/(love|like) to laugh|make me laugh/i, '"Love to laugh"', 'Everyone does. Show your humour with a joke or a weird fact.'],
  [/netflix|binge/i, '"Netflix"', 'Name the show and your hot take on it — that\'s a conversation starter.'],
  [/foodie/i, '"Foodie"', 'Name your go-to order or the best thing you\'ve cooked.'],
  [/adventur(e|ous)/i, '"Adventurous"', 'Prove it: what\'s the last adventure you actually went on?'],
  [/looking for my person|my other half/i, '"Looking for my person"', 'Fine, but add what your person is like — specifics attract the right people.'],
  [/don'?t take (life|myself) (too )?seriously/i, '"Don\'t take life too seriously"', 'Show it with something playful instead of stating it.'],
  [/living my best life|yolo/i, '"Living my best life"', 'Tell us what that actually looks like on a Tuesday.'],
]

const RED_FLAGS = [
  [/no drama/i, '"No drama"', 'Often reads as "has lots of drama". Say what you DO want: "someone easygoing who communicates".'],
  [/don'?t (message|text|swipe)|swipe left if|if you can'?t handle|not interested in/i, 'A "don\'t / swipe left if…" list', 'Rules up front feel defensive. Lead with what excites you instead.'],
  [/no hookups|not here for hookups|no ons/i, '"No hookups"', 'Flip it to what you\'re looking for: "Here for something real".'],
  [/\bmy ex\b|\bexes\b|\bex-(boyfriend|girlfriend|wife|husband)/i, 'Mentioning an ex', 'Keep your profile about you and your future, not your past.'],
  [/ghost/i, 'Talking about ghosting', 'Sounds burned. Keep the energy forward-looking.'],
  [/\b(6'|6 ?ft|6 ?foot|height)/i, 'Height-first bio', 'Height\'s fine to list, but don\'t lead with it — lead with personality.'],
]

const LAZY_ANSWERS = /^(ask me|just ask|idk|tbd|you|pizza|tacos|dogs?|travel(ing)?|the office|friends|food|sleep|lol|haha|netflix|coffee|wine|n\/a)\.?!?$/i

const clamp = (n, a, b) => Math.max(a, Math.min(b, n))

export function analyzeProfile(p) {
  const issues = []
  const wins = []
  const photos = p.photos || []
  const n = photos.length

  // ---- Photos (35)
  let photoScore = [0, 6, 13, 21, 28, 33, 35][Math.min(n, 6)]
  if (n === 0) issues.push({ area: 'photos', sev: 3, title: 'No photos', fix: 'Profiles without photos basically don\'t get swiped right. Add 4–6.' })
  else if (n < 4) issues.push({ area: 'photos', sev: 3, title: `Only ${n} photo${n > 1 ? 's' : ''}`, fix: 'Profiles with 4–6 photos get roughly twice the likes. Add a full-body shot and one doing something you love.' })
  else wins.push('Good number of photos')

  const dark = photos.map((ph, i) => ({ ...ph, i })).filter((ph) => ph.brightness != null && ph.brightness < 70)
  if (dark.length) {
    photoScore -= 4 * dark.length
    issues.push({ area: 'photos', sev: 2, title: `Photo ${dark.map((d) => d.i + 1).join(', ')} ${dark.length > 1 ? 'are' : 'is'} too dark`, fix: 'Dim photos read as low effort. Swap for daylight shots — window light or golden hour.' })
  }
  const small = photos.filter((ph) => ph.w && Math.min(ph.w, ph.h) < 500)
  if (small.length) {
    photoScore -= 3 * small.length
    issues.push({ area: 'photos', sev: 1, title: `${small.length} low-resolution photo${small.length > 1 ? 's' : ''}`, fix: 'Blurry or screenshot-of-a-screenshot photos lose likes. Upload the originals.' })
  }
  const similar = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const A = photos[a].avg, B = photos[b].avg
    if (A && B && Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]) < 18) similar.push([a + 1, b + 1])
  }
  if (similar.length) {
    photoScore -= 4
    issues.push({ area: 'photos', sev: 1, title: `Photos ${similar[0][0]} & ${similar[0][1]} look very similar`, fix: 'Same outfit, same lighting? Swap one for something different: a hobby shot, travel, or with friends (max one group pic).' })
  }
  if (n >= 1) issues.push({ area: 'photos', sev: 0, title: 'Your first photo does 80% of the work', fix: 'Make #1 a clear, smiling, solo shot — no sunglasses, no group, face visible.' })
  photoScore = clamp(photoScore, 0, 35)

  // ---- Bio (30)
  const bio = (p.bio || '').trim()
  let bioScore = 30
  const rewrites = []
  if (!bio) {
    bioScore = p.source === 'hinge' ? 22 : 4
    if (p.source !== 'hinge') issues.push({ area: 'bio', sev: 3, title: 'Empty bio', fix: 'An empty bio reads as "not that interested". Two specific lines beat nothing.' })
  } else {
    if (bio.length < 40) { bioScore -= 12; issues.push({ area: 'bio', sev: 2, title: 'Bio is very short', fix: 'Give people a hook: one specific detail + one question they can answer.' }) }
    if (bio.length > 420) { bioScore -= 6; issues.push({ area: 'bio', sev: 1, title: 'Bio is long', fix: 'Cut to the best 2–3 lines. Leave something for the conversation.' }) }
    for (const [re, label, fix] of CLICHES) if (re.test(bio)) { bioScore -= 4; rewrites.push({ label, fix }) }
    for (const [re, label, fix] of RED_FLAGS) if (re.test(bio)) { bioScore -= 7; issues.push({ area: 'bio', sev: 3, title: `Red flag: ${label}`, fix }) }
    const emojis = (bio.match(/\p{Extended_Pictographic}/gu) || []).length
    if (emojis > 6) { bioScore -= 4; issues.push({ area: 'bio', sev: 1, title: 'Lots of emoji', fix: 'A few is fun; a wall of emoji hides your personality.' }) }
    if (/\?/.test(bio)) wins.push('Bio asks a question — easy opener')
    else issues.push({ area: 'bio', sev: 1, title: 'No conversation hook', fix: 'End with a question or a playful challenge, e.g. "Convince me pineapple belongs on pizza."' })
    const specifics = (bio.match(/\d|\b[A-Z][a-z]{2,}\b/g) || []).length
    if (specifics >= 3) wins.push('Bio has specific details')
  }
  bioScore = clamp(bioScore, 0, 30)

  // ---- Prompts (25)
  const prompts = (p.prompts || []).filter((x) => x.a && x.a.trim())
  let promptScore = p.source === 'tinder' ? 18 : [4, 12, 19, 25][Math.min(prompts.length, 3)]
  if (p.source !== 'tinder' && prompts.length < 3) issues.push({ area: 'prompts', sev: 2, title: `${prompts.length}/3 prompts answered`, fix: 'Every empty prompt is a missed opener. Fill all three.' })
  prompts.forEach((pr, i) => {
    const a = pr.a.trim()
    if (LAZY_ANSWERS.test(a)) { promptScore -= 7; issues.push({ area: 'prompts', sev: 3, title: `Lazy answer: "${a}"`, fix: `"${pr.q}" deserves a mini story. What's the specific example?` }) }
    else if (a.length < 18) { promptScore -= 3; issues.push({ area: 'prompts', sev: 1, title: `Prompt ${i + 1} is thin`, fix: 'One more sentence with a specific detail gives people something to reply to.' }) }
    for (const [re, label, fix] of CLICHES) if (re.test(a)) { promptScore -= 2; rewrites.push({ label, fix }) }
  })
  promptScore = clamp(promptScore, 0, 25)

  // ---- Hooks (10): something to message about
  let hookScore = 4
  if (/\?/.test(bio) || prompts.some((x) => /\?/.test(x.a))) hookScore += 3
  if ((bio + prompts.map((x) => x.a).join(' ')).match(/\d|\b[A-Z][a-z]{3,}\b/g)?.length >= 3) hookScore += 3
  hookScore = clamp(hookScore, 0, 10)

  const score = Math.round(photoScore + bioScore + promptScore + hookScore)
  const uniqRewrites = rewrites.filter((r, i, arr) => arr.findIndex((x) => x.label === r.label) === i)
  if (uniqRewrites.length) {
    const n = uniqRewrites.length
    const shown = uniqRewrites.slice(0, 2).map((r) => r.label).join(', ')
    issues.push({
      area: 'bio',
      sev: n >= 2 ? 2 : 1,
      title: `${n} cliché${n > 1 ? 's' : ''}: ${shown}${n > 2 ? ` +${n - 2}` : ''}`,
      fix: uniqRewrites[0].fix,
      cliche: uniqRewrites[0].label,
    })
  }
  issues.sort((a, b) => b.sev - a.sev)

  const potential = clamp(Math.round((100 - score) * 1.4), 8, 140)
  return {
    score,
    parts: [
      { id: 'photos', label: 'Photos', score: photoScore, max: 35 },
      { id: 'bio', label: 'Bio', score: bioScore, max: 30 },
      { id: 'prompts', label: p.source === 'tinder' ? 'Details' : 'Prompts', score: promptScore, max: 25 },
      { id: 'hooks', label: 'Conversation hooks', score: hookScore, max: 10 },
    ],
    issues,
    wins,
    potential, // % more matches if top fixes applied
  }
}

// Downscale an uploaded image and measure brightness / average colour for the analyzer.
export function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const max = 520
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0, c.width, c.height)
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      let r = 0, g = 0, b = 0, k = 0
      for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; k++ }
      r /= k; g /= k; b /= k
      URL.revokeObjectURL(url)
      resolve({
        src: c.toDataURL('image/jpeg', 0.78),
        w: img.width,
        h: img.height,
        avg: [r, g, b].map(Math.round),
        brightness: Math.round(0.299 * r + 0.587 * g + 0.114 * b),
      })
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')) }
    img.src = url
  })
}
