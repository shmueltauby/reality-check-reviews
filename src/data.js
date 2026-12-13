
// AI-generated portraits (StyleGAN, thispersondoesnotexist.com). None of these people exist.
const PHOTO_NAMES = ['maya', 'priya', 'sofia', 'ava', 'zara', 'chloe', 'nina', 'jordan', 'leo', 'marcus', 'noah', 'eli', 'theo', 'riley', 'daniel', 'marisol', 'chris']
export const photoFor = (name) => {
  const k = String(name || '').toLowerCase()
  return PHOTO_NAMES.includes(k) ? `./people/${k}.jpg` : null
}

// Wider lifestyle shots (FLUX.1, AI-generated) where available; otherwise the square StyleGAN headshot.
// Square shots render "fit" (less zoomed) on cards; `face` is the crop used for small avatars.
export const PHOTO_SETS = {
  maya: ['./people/maya-1.jpg', './people/maya-2.jpg'],
  jordan: ['./people/jordan-1.jpg'],
}
export const photosFor = (p) => {
  const set = PHOTO_SETS[p.id]
  if (set?.length) return set.map((src) => ({ src }))
  return [{ src: photoFor(p.name), square: true }]
}
export const faceFor = (name) => {
  const k = String(name || '').toLowerCase()
  return PHOTO_SETS[k]?.length ? `./people/${k}-face.jpg` : photoFor(name)
}

export const avatarUrl = (seed, style = 'notionists') =>
  `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}`

export const REASONS = [
  { id: 'photos', emoji: '📸', label: 'Photos aren\'t doing it' },
  { id: 'bio-flag', emoji: '🚩', label: 'Bio red flag' },
  { id: 'bio-boring', emoji: '😴', label: 'Bio is kinda boring' },
  { id: 'spark', emoji: '✨', label: 'Just no spark' },
  { id: 'goals', emoji: '🧭', label: 'Different life goals' },
  { id: 'trying', emoji: '🙃', label: 'Trying too hard' },
  { id: 'generic', emoji: '🗣️', label: 'Prompts feel generic' },
  { id: 'lifestyle', emoji: '🍷', label: 'Lifestyle mismatch' },
]

export const reasonById = Object.fromEntries(REASONS.map((r) => [r.id, r]))

export const TONES = [
  { id: 'gentle', label: 'Gentle', emoji: '🫶' },
  { id: 'honest', label: 'Honest', emoji: '🎯' },
  { id: 'brutal', label: 'Brutal', emoji: '🌶️' },
]

// Words that turn honesty into cruelty. Reality checks are honest, not mean.
export const BLOCKLIST = ['ugly', 'fat', 'stupid', 'disgusting', 'gross', 'loser', 'idiot', 'hideous', 'retard', 'kill']

// What's working, for right swipes (optional, up to 3).
export const LIKES = [
  { id: 'smile', emoji: '😊', label: 'Great smile' },
  { id: 'photos', emoji: '📸', label: 'Strong photos' },
  { id: 'bio', emoji: '✍️', label: 'Fun bio' },
  { id: 'prompts', emoji: '💬', label: 'Easy to message' },
  { id: 'vibe', emoji: '✨', label: 'Great vibe' },
  { id: 'genuine', emoji: '🤝', label: 'Seems genuine' },
]
export const likeById = Object.fromEntries(LIKES.map((l) => [l.id, l]))

export const TIPS = {
  photos: 'Lead with a solo, well-lit photo where your face is clearly visible. Cut the group shots to one max.',
  'bio-flag': 'Swap negatives ("no drama", "don\'t message if…") for what you DO want. Positivity reads as confidence.',
  'bio-boring': 'Add one hyper-specific detail. "I make a mean lasagna" beats "I like food".',
  spark: 'Spark is chemistry — but a playful prompt gives people something to reply to.',
  goals: 'Being clear about goals filters out mismatches. That\'s a feature, not a bug.',
  trying: 'Dial it back 10%. Confidence is quiet. One flex per profile.',
  generic: 'Answer prompts with a story, not a slogan. Specific > clever.',
  lifestyle: 'Show your actual lifestyle honestly — the right people will lean in.',
}
