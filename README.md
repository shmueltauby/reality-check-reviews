# Reality Check: Profile Reviews

Find out why they swipe left. Put your dating profile in front of real people and your friends. They say if they'd swipe right, and if they wouldn't, exactly why.

A spin-off of the Reality Check app, focused on one thing: honest reviews of your dating profile. There's no dating marketplace and no simulated activity. Every review comes from a real person.

## How it works

- **Bring your profile.** Import the official Tinder, Hinge or Bumble data file (read on your device), or add your photos and text. The scanner flags obvious problems first. The "try a sample" profile is for trying the scanner only and can never be sent to real people.
- **Strangers review it, give to get.** You start with 3 stranger reviews. Every profile you review earns you one more. You only review, and are reviewed by, people of the gender you're into. Strangers are always anonymous.
- **Friends review it from your link.** `#/u/<username>` shows your profile with "would you swipe right?". Friends need a quick account (no password) and choose whether to stay anonymous. Opening your own link shows a preview.
- **Every pass needs a reason.** Right swipes can say what's working. Notes go through a kindness filter.
- **Results:** share who'd swipe right, strangers vs friends, top pass reasons with a fix, what's working, every note, and a Block button. Edit your profile and send a new version to compare.
- **Get reviews faster** is a fake door: it shows prices, says plainly that payments aren't live, and offers 5 free reviews once.
- **Delete my account** removes the profile, photos and every review from the server.

## Backend

Same Supabase project as the original app (`reality-check`, free tier). Schema: [`supabase/migrations/`](supabase/migrations/), the reviews part is `20261213_profile_reviews.sql`.

- No table can be read or written directly from the browser (RLS on, no policies, privileges revoked). The app only calls security-definer functions over `/rest/v1/rpc/`, and each checks the device's account key (only its SHA-256 hash is stored).
- Functions: `create_account`, `update_me`, `set_username`, `save_review_profile`, `review_status`, `next_to_review`, `get_review_profile`, `submit_review`, `my_reviews`, `block_reviewer`, `claim_boost`, `delete_my_account`.
- A stranger review moves one credit from the profile owner to the reviewer. Profiles with no credits left drop out of the queue. Saving a changed profile bumps its version, and reviews of an old version are refused.
- Strangers are anonymous no matter what the client sends. `my_reviews` never returns a reviewer id. Blocked reviewers' reviews are hidden and new ones dropped silently.
- Limits: 60 reviews per hour, 3 reasons, 200-character notes, profile data under 2 MB, 18+.
- The publishable key in `src/api.js` is meant to be public.

## Run locally
```bash
npm install
npm run dev
```

Built with React, Vite and Framer Motion. State is saved in your browser under `reality-check-reviews:v1`, separate from the original app. Faces on the landing page are AI-generated examples.

`npm run deploy` publishes `dist/` to the `gh-pages` branch of `github.com/shmueltauby/reality-check-reviews`, which doesn't exist yet.
