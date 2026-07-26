# Changelog

## v9 — Question Cleanup + Single-Vote Simplification
- 🗑️ **Removed all binary ("Would You Rather" / A-or-B) questions** from
  the 7 long-form GuessWho categories. Each category was originally 75
  questions ending with ~15 binary-choice ones; trimmed to 60 fully
  open-ended questions each. Total question bank: 555 → **450**.
- 🗳️ **"Guess Who Answered?" voting simplified to one vote per person**
  (was multi-select in v8). Voting now uses the exact same
  select → confirm → lock-in pattern as "The Imposter" — pick one
  suspect, lock it in, can't change after confirming.
  - Server: `gw-vote` now takes a single `suspectId` instead of a
    `suspectIds[]` array; `checkAllVoted` tallies one vote per voter.
  - Client: new `selectGWVote`/`confirmGWVote` functions replace the old
    `toggleGWSuspect`/`confirmGWVotes`; vote cards use the same →-arrow
    style as Imposter voting instead of checkboxes.
  - The "overlap" mechanic is unaffected — if 2 players gave the same
    answer, votes can still split between them and BOTH end up tied as
    "accused"; accusing either one still counts as a correct catch.
    Verified via a dedicated E2E test (4 players, 2-2 vote split across
    both actual answerers → correctly resolved as crew win).
  - `.vote-checkbox` CSS kept (commented as currently unused) for a
    future mini-game that might want multi-select again.

**Verified end-to-end**: syntax-checked all 3 modified files, ran a
dedicated single-vote overlap test (confirmed exactly 1 vote per player,
overlap detection intact, a same-player double-vote attempt was silently
ignored), and re-ran the full Imposter regression test to confirm no
cross-game breakage.

---

## v8 — New Mini-Game: "Guess Who Answered?"
- 🤔 **New game mode**, selectable per-room from the lobby's Game Mode
  toggle (alongside "The Imposter"). Same room/lobby/players/scoring
  infrastructure — just a different phase flow.
- **Flow**: `gw-answer` (everyone answers the same question privately) →
  `gw-reveal` (one random answer shown anonymously to everyone) →
  `gw-discuss` (shared timer, same as Imposter's) → `gw-voting`
  (multi-select — vote for ANY NUMBER of suspects) → `gw-result`
- **Overlap handling**: if multiple players submit the exact same answer
  (case/whitespace-insensitive), ALL of them count as "the answerer(s)"
  for that round — accusing any one of them counts as correct
- **Outcomes**:
  - Crew correctly accuses an answerer → "BUSTED!" (green) → +1 pt to
    everyone except the answerer(s)
  - No accused player wrote the answer → "THEY GOT AWAY!" (purple,
    reuses `res-escaped` styling) → +2 pts to each answerer
- Result screen shows the question, revealed answer, who wrote it,
  full suspect tally, AND a recap of every player's answer (with the
  actual answerer's card highlighted 🎯)
- 📚 **555 new questions added across 7 new categories** (Anime, Movies
  & TV, Gaming, Music, Relationships & Dating, School & College, plus a
  much-expanded Food & Drink — 75 questions each). Old 10-question
  "food" and "popculture" categories were retired/replaced.
  Question bank now lives in `questions.js` (new file, same pattern as
  `words.js`)
- Two question "styles" now coexist by design: short-answer categories
  (hypothetical/random/travel, 10 each — great for the "wait, you ALSO
  said that?!" overlap moment) and long-form personal/opinion categories
  (the 7 new ones — more about recognizing someone's voice/opinions).
  Default question categories changed to the short-answer trio for a
  punchier first round.
- **UI changes to support longer answers**: answer input is now a
  `<textarea>` (was a single-line input capped at 40 chars) with a live
  character counter, max raised to 150 chars (server-enforced too).
  Revealed-answer displays (`.word-pill` → new `.answer-reveal`) and the
  "Everyone's Answers" recap (`.answer-row` → stacked card layout) now
  wrap long text instead of truncating/overflowing.
- Disconnect handling extended: if a player leaves mid-answer or
  mid-vote, the round re-checks whether the remaining players now
  constitute "everyone" so the game doesn't get stuck waiting on a
  player who's gone.

**Verified end-to-end**: syntax-checked all modified files, booted the
server, confirmed all GW element IDs render in served HTML, and ran a
full socket flow — settings switch to `guesswho`, question delivery from
a new long-form category, a 160-char answer correctly trimmed to 150,
duplicate-answer detection across two players, multi-select voting,
correct "BUSTED!" outcome + scoring, and an earlier separate test
confirming the "THEY GOT AWAY!" / answerer-escapes path and its scoring.

---

## v7 — Project Reorganization
- Split `public/index.html` (55KB single file) → `index.html` + `style.css` + `game.js`
- Split `server.js` (17KB) → `server.js` + `words.js`
- Added `PROJECT_NOTES.md` — architecture & AI-handoff guide
- Added `CHANGELOG.md` — this file
- Added `Dockerfile` + `.dockerignore` for container deployment
- **Verified end-to-end**: installed deps, syntax-checked both server
  files, booted the server, confirmed all 4 assets (index.html, style.css,
  game.js, socket.io client) return 200 OK, and ran a full
  create-room → join → start-game socket flow confirming correct
  word/hint/category delivery to host + 2 guests with the new
  `words.js` module.

No gameplay behavior changed in this version — purely structural.

---

## v6 — Feature Pack
- 📤 Share room via native share sheet / WhatsApp deep link / copy code
- 🏆 Persistent leaderboard across rounds (host can reset)
  - Imposter escapes → +2 pts/imposter
  - Crew catches imposter (no correct guess) → +1 pt/crew member
  - Imposter caught but guesses word → +2 pts/imposter
- ⏱ 65-second guessing countdown shown to imposter AND crew, with host
  "Skip Guessing Phase" button
- 🕐 Discussion timer now starts when host taps "Start Discussion" —
  previously started at round start, running out before discussion began
- 💡 All hints rewritten to be broad/category-level (e.g. "Indian dish",
  "Sports personality") — previous hints were specific enough that the
  imposter could deduce the exact word
- ✍️ Custom Words field — host can add comma-separated words (inside
  jokes, names) mixed into the round's word pool
- 🆕 3 new categories: Cricket (players), Kollywood (actors), Street Food
- 🎲 "Game Mode" selector stub in lobby settings — groundwork for future
  mini-games (see PROJECT_NOTES.md roadmap)

---

## v5 — Outcome Logic Fix
- **Bug fixed**: when an innocent player was voted out, the screen
  incorrectly showed "CREW WINS" even though the imposter was never caught
- Replaced binary win/lose with 3 correct outcomes:
  - Imposter Escaped (wrong person eliminated)
  - Imposter Caught (correct elimination, failed guess)
  - Caught — But Escaped (correct elimination, but correct guess →
    Plot Twist)

---

## v4 — Guessing Phase Isolation
- New dedicated "Guessing" screen between voting and result
- Imposter sees a guess input; crew sees an "Imposter is guessing…"
  waiting animation
- **Bug fixed**: previously the secret word was visible on the result
  screen WHILE the imposter was still typing their guess — imposter could
  just read their own answer off-screen. Word is now fully hidden from
  everyone until guessing resolves.
- Category is now shown to the imposter too (previously crew-only) — lets
  the imposter bluff more convincingly

---

## v3 — Plot Twist Overlay
- When the imposter is caught but then correctly guesses the secret word,
  a fullscreen "🤯 Plot Twist" overlay (with confetti) is broadcast to
  ALL players simultaneously, showing the word and who guessed it

---

## v2 — Phone & Deployment Polish
- Mobile-first sizing: 54px minimum button height, 16px input font (no
  iOS auto-zoom), `env(safe-area-inset-*)` padding for notched phones
- **Bug fixed**: the role-reveal card had a translucent colored border
  (red for imposter, blue for crew) visible even before tapping
  "reveal" — anyone glancing at the phone could tell who the imposter was.
  Replaced with a fully opaque cover card.
- Role is now hidden entirely during the discussion phase (phones go
  face-down) — previously the word remained visible on-screen
- **Bug fixed**: the "guess the word" last-chance prompt was shown to
  ALL players, not just the caught imposter
- Voting: added a "Lock in Vote" confirmation step — previously a single
  tap immediately submitted the vote with no way to undo a misclick
- Added `Procfile`, `engines` field, CORS config, and Railway/Render
  deployment docs in README

---

## v1 — Initial Build
- Converted the original base44.com prompt into a working Node.js +
  Socket.io implementation
- Core loop: create/join room (4-letter codes) → lobby with host
  settings → reveal → discuss → vote → result → play again
- 7 categories, 140+ South Indian words (Food, Places, Festivals,
  Animals, Sports, Daily Life, Movies)
- Settings: 1-3 imposters, hint on/off, discussion timer (off/2/3/5 min),
  category multi-select
- Host transfer on disconnect, duplicate-name prevention, 3-12 player
  range
