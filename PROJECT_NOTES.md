# 🕵️ PROJECT_NOTES.md — Read This First

> **For:** Any AI assistant (Claude, Gemini, etc.) picking up this project
> **For:** The project owner, to understand what exists and what's next

This file exists because the owner is coordinating work across multiple AI
sessions/tools due to usage limits. **Read this fully before making changes.**
It will save you (and the owner) a lot of time re-explaining context.

---

## 1. What is this project?

**"The Imposter"** — a real-time multiplayer party game, similar to the
viral social-media "Imposter" / "Spy" games. Players join a room on their
phones over WiFi (or the internet, if deployed). Everyone gets a secret word
except the Imposter(s), who get nothing (or a vague hint). Players discuss,
then vote out who they think the Imposter is.

**Audience:** South Indian friend groups — all words/categories are chosen
to be instantly recognizable to that audience (food, places, festivals,
Kollywood actors, etc.)

**Tech stack:** Node.js + Express + Socket.io (backend), vanilla HTML/CSS/JS
(frontend, no framework). Deliberately framework-free so it's easy for any
AI or beginner to read top-to-bottom.

**Status as of this version:** Fully working, tested end-to-end, NOT yet
deployed to production. Owner is deciding when to deploy (Railway/Render
recommended — see README.md).

---

## 2. File Structure

```
imposter-game/
├── server.js          Express + Socket.io server — room state machine,
│                       all game logic (both games), scoring
├── words.js            Word bank for "The Imposter": categories, words,
│                         hints, pickWord()
├── questions.js         Question bank for "Guess Who Answered?": 450
│                          questions across 10 categories, pickQuestion()
├── package.json
├── Procfile             For Railway/Render/Heroku deployment
├── Dockerfile            Optional container deployment
├── .dockerignore
├── README.md             END-USER setup & deploy instructions
├── CHANGELOG.md           Version history (v1 → current)
├── PROJECT_NOTES.md        ← you are here
└── public/
    ├── index.html          Page structure/markup ONLY (no inline CSS/JS)
    ├── style.css            ALL styling — CSS variables at top for theming
    └── game.js               ALL client-side logic (both games)
```

**Why split this way?**
- `words.js` / `questions.js` are the files most likely to be edited often
  (add categories, fix hints/questions, tune for the friend group) —
  isolating them makes that safe and fast, and keeps `server.js` focused
  on game *logic* rather than *content*.
- `style.css` / `game.js` / `index.html` split lets you edit visuals, logic,
  or structure independently without scrolling a giant single-file mess.
- `server.js` only contains room/game state machine logic — much easier
  to reason about than a monolith.

---

## 3. Game Architecture — The Room State Machine

Everything revolves around a `room` object (server-side, in-memory, keyed
by a 4-letter code in the `rooms` dict in `server.js`).

### Room phases (`room.phase`)

```
lobby ──► reveal ──► discuss ──► voting ──► result
                                      │
                                      ├─(imposter caught)─► guessing ──► result
                                      └─(imposter escaped)──────────────► result
```

| Phase      | What happens | Who sees what |
|---|---|---|
| `lobby`    | Players join, host configures settings (imposters count, hint on/off, timer, categories, custom words) | Everyone sees player list + room code |
| `reveal`   | Server picks a word + assigns imposter(s). Each player gets a private `your-role` event | Each player taps their own opaque card to reveal — crew sees word+category, imposter sees "IMPOSTER" + category + optional hint |
| `discuss`  | Timer starts NOW (not at round start — this was a deliberate fix) | Role is HIDDEN on this screen (phones face-down) |
| `voting`   | Players select a suspect, then must tap "Lock in Vote" to confirm (prevents misclick changing votes) | Live vote-count progress bar |
| `guessing` | ONLY entered if the imposter was caught. 65-second countdown. | Imposter sees a guess input; crew sees "Imposter is guessing…" waiting screen. Word is hidden from EVERYONE here. |
| `result`   | Final reveal — one of 3 outcomes (see below) | Everyone sees word, imposter identity, vote tally, scores |

### The 3 possible outcomes (this was a major bug fix — don't regress it!)

1. **Imposter Escaped** (`res-escaped`, purple) — crew voted out an
   innocent player. Imposter(s) get +2 points each.
2. **Imposter Caught** (`res-caught`, red) — correct player voted out,
   AND imposter failed/skipped the guess. Crew gets +1 point each.
3. **Caught — But Escaped** (`res-twist`, gold) — correct player voted
   out, BUT imposter then guessed the secret word correctly during the
   `guessing` phase. Triggers a fullscreen "Plot Twist" overlay shown to
   ALL players simultaneously before the result screen. Imposter(s) get
   +2 points each.

**⚠️ Common regression to avoid:** Do NOT let the word leak to anyone
during the `guessing` phase. It's intentionally withheld from `game-result`
when `wasImposter===true` until either (a) imposter guesses (correct or
not) or (b) the 65s timeout / host skip fires.

---

## 3b. Game Architecture — "Guess Who Answered?" (gameType: 'guesswho')

A SECOND game living in the same room/lobby. Selected via the lobby's
"Game Mode" toggle (`r.settings.gameType`). All `start-game` /
`start-discussion` / `start-voting` handlers in `server.js` branch on
`gameType` at the top — look for `if(r.settings.gameType==='guesswho')`.

### Phase flow

```
lobby ──► gw-answer ──► gw-reveal ──► gw-discuss ──► gw-voting ──► gw-result
```

| Phase        | What happens | Who sees what |
|---|---|---|
| `gw-answer`  | Server picks ONE question (from `questions.js`, filtered by `settings.questionCategories`) and broadcasts it to everyone via `gw-game-started` | Every player privately types an answer (textarea, max 150 chars) and taps "Lock In" |
| `gw-reveal`  | Once `Object.keys(r.answers).length === r.players.length`, server picks ONE random submitted answer and broadcasts it via `gw-question-revealed` — **no name attached** | Everyone sees the question + the anonymous revealed answer |
| `gw-discuss` | Timer starts now (same pattern as Imposter's discuss phase) | Same question + answer shown again for reference while discussing |
| `gw-voting`  | **One vote per person** — each player picks exactly ONE suspect (can't vote self), then locks in via `gw-vote` (same select → confirm → lock-in pattern as Imposter voting) | Standard vote cards with a → arrow, "Lock in Vote" confirms |
| `gw-result`  | Once everyone has voted, server tallies and resolves the outcome | Full reveal: question, answer, who actually wrote it, suspect tally, AND everyone's individual answers (`gwres-allanswers`) |

### The "overlap" mechanic (core to this game)

If 2+ players submit the SAME answer (case/whitespace-insensitive
comparison via `norm()` in `checkAllAnswered`), ALL of them become
`r.actualAnswererIds` for that round. This is the "wait, you ALSO said
Spiderman?!" moment the owner specifically designed this game around.

Voting is **one vote per person** (`gw-vote` takes a single `suspectId`,
mirrors Imposter's vote/confirm/lock-in pattern exactly — was multi-select
in v8, simplified in v9). Even with single-vote, the overlap mechanic
still pays off: votes can split across the actual answerers (e.g. 2
people vote Karthik, 2 vote Priya, both of whom said "Dosa") and BOTH
end up tied as "accused" — accusing EITHER ONE of the actual answerers
counts as a correct catch. See `checkAllVoted`'s tie-handling.

### The 2 possible outcomes

1. **"BUSTED!"** (`res-free`, green) — at least one of the highest-voted
   accused players is an actual answerer → crew wins → +1 pt to everyone
   EXCEPT the answerer(s)
2. **"THEY GOT AWAY!"** (`res-escaped`, purple — reused from Imposter's
   styling) — none of the accused are actual answerers → answerer(s)
   escape → +2 pts to each answerer

Tie-handling: `checkAllVoted` takes ALL players tied for the max vote
count as "accused" (not just one) — multiple people can be accused.

### Two question "styles" (by design, not a bug)

- **Short-answer** (`hypothetical`, `random`, `travel` — 10 each): "Name
  your favorite superhero" → answers like "Spiderman". Designed to
  produce the overlap mechanic above. **This is the default category
  selection** (`questionCategories: ['hypothetical','random','travel']`).
- **Long-form/personal** (`food`, `anime`, `movies`, `gaming`, `music`,
  `relationships`, `school` — 60 each, 420 total, 450 grand total):
  opinion/personal questions where answers are usually unique. "Guess Who
  Answered?" becomes about recognizing someone's voice/opinions rather
  than literal overlap.

⚠️ **All "Would You Rather" / binary (A-or-B) questions were deliberately
removed in v9** — each long-form category originally shipped with 75
questions (last 15 of which were binary-choice), trimmed to 60. If you
add new questions to these categories, keep them open-ended — avoid
"X or Y, which are you?" phrasing; that style was intentionally excluded.

If you add more questions, keep the short-answer vs. long-form distinction
in mind — don't write short-answer-style questions into the long-form
categories or vice versa without considering which mechanic you're
optimizing for.

---

## 4. Key Conventions

- **CSS variables** at the top of `style.css` (`:root { --pri: ...; --acc: ...; }`)
  control the entire theme. Change these, not individual color values, to
  re-theme the app.
- **Client state** lives in one global object `S` at the top of `game.js`.
  Don't create parallel state — extend `S`.
- **Socket events** are kebab-case verbs: `create-room`, `start-game`,
  `phase-change`, `vote`, `guess-result`, `scores-update`, etc.
- **`safe(r)`** in `server.js` strips secret data (the word, imposter IDs)
  before broadcasting room state — never broadcast the raw `room` object.
- **Mobile-first**: minimum 54px button height, 16px input font-size (iOS
  zoom-prevention), `env(safe-area-inset-*)` padding for notched phones.
  Keep new UI consistent with this.
- **Opaque reveal pattern**: the role-reveal card uses a fully opaque
  `.rv-cover` div on top of the real content, removed only on tap. This
  was a deliberate fix for color-bleed (red border visible before reveal).
  If you add more "private info" screens, reuse this pattern.
- **Single-vote pattern** (both games use this): select a candidate
  (`.vote-card`, highlighted via `.sel`) → confirm box appears showing
  who you picked → tap "Lock in Vote" → submits one ID, cards freeze.
  Imposter uses `selectVote`/`confirmVote`; GuessWho uses
  `selectGWVote`/`confirmGWVote` — same pattern, separate state
  (`S.selectedVote` vs `S.gwSelectedSuspect`) since they're different games.
- **Multi-select voting pattern (currently UNUSED, kept for reuse)**:
  GuessWho originally let voters pick multiple suspects via a
  `.vote-checkbox` circle that fills solid on select — simplified back
  to single-vote in v9 per owner request. The CSS (`.vote-checkbox` in
  `style.css`) is still there, commented as unused, if a future mini-game
  wants "pick N of M" voting again.
- **Long-text display pattern**: `.answer-reveal` (gold, left-aligned,
  wraps) for a single highlighted piece of text, and `.answer-row`
  (stacked name+text card, `.is-answerer` modifier for highlighting) for
  a list of per-player text. Prefer these over `.word-pill` (small,
  centered, NOT for wrapping) whenever the content could exceed ~15
  characters.

---

## 5. Scoring System

### "The Imposter"
| Outcome | Who scores | Points |
|---|---|---|
| Imposter escapes | Each imposter | +2 |
| Imposter caught, fails/skips guess | Each crew member | +1 |
| Imposter caught, guesses word correctly | Each imposter | +2 |

### "Guess Who Answered?"
| Outcome | Who scores | Points |
|---|---|---|
| Crew busts the answerer(s) | Everyone EXCEPT the answerer(s) | +1 |
| Answerer(s) get away | Each actual answerer | +2 |

Both games share the SAME `room.scores` object and 🏆 Leaderboard in the
lobby — scores persist across rounds AND across switching game modes.
Host can reset via the Reset button.

---

## 6. Roadmap — Mini-Games

Two games now live in this codebase: **"The Imposter"** (`gameType:
'imposter'`) and **"Guess Who Answered?"** (`gameType: 'guesswho'`,
added in v8). The lobby's "Game Mode" toggle (`#tg-gamemode`) switches
between them; `r.settings.gameType` drives all branching in `server.js`.

**"Guess Who Answered?" is a good template to copy** for the next
mini-game — it demonstrates the full pattern: its own phase names
(`gw-*`), its own settings sub-panel (`#gm-guesswho-settings`), its own
screens (`s-gw-*`), its own render functions (`renderGW*` in `game.js`),
its own content file (`questions.js`), and its own scoring rules — all
while sharing the lobby, player list, leaderboard, and timer
infrastructure.

### To add a new mini-game:
1. Add a new value to `settings.gameType` (e.g. `'mostlikely'`)
2. Add it as a new button in `#tg-gamemode` (`setGameMode('mostlikely',this)`)
3. Add a new settings sub-panel `#gm-mostlikely-settings` (toggle
   visibility in `setGameMode` + `syncLobbySettingsUI`, same as
   `#gm-guesswho-settings`)
4. Add new screen(s) to `index.html` (follow the `<div id="s-xxx" class="screen ...">` pattern)
5. Add render/handler functions to `game.js` — keep them in their own
   clearly-commented section (mirror the "GUESS WHO ANSWERED?" sections)
6. Add corresponding socket handlers to `server.js` — branch on
   `r.settings.gameType` where `start-game` / phase logic differs.
   Consider extracting heavily-divergent logic into a separate file
   (e.g. `mostlikely.js`, following the `words.js`/`questions.js`
   pattern) if it grows large — `server.js` would `require` and delegate.
7. If it needs its own content bank, create a new top-level file
   (`<name>.js`) rather than bloating `server.js` — see `words.js` and
   `questions.js` for the pattern (data + label map + a `pick*()` helper,
   `module.exports`).

### Remaining game ideas that fit this infrastructure well:
- **Most Likely To** — host shows a prompt ("Most likely to fall asleep in
  class"), everyone votes for a player, results shown as a "ranking"
- **Two Truths and a Lie** — each player submits 3 statements privately,
  others guess which is the lie (could reuse GuessWho's textarea +
  single-vote patterns almost directly)
- **Spy variant** — like Imposter but with locations instead of words,
  imposter must ask questions to figure out the location

None of these are built yet — this is a menu for the next session, not a
commitment.

---

## 7. Local Testing (verified working)

```bash
cd imposter-game
npm install
node server.js
```
Visit `http://localhost:3000`. Open multiple tabs/devices on the same
WiFi to simulate multiple players.

**This exact split was tested end-to-end** (create room → join → start
game → role assignment with correct words/hints/categories) before being
packaged in v7. v8 added a second full end-to-end test for "Guess Who
Answered?" covering both outcomes, the overlap mechanic, and the 150-char
answer trim. v9 re-verified the overlap mechanic still works correctly
under single-vote-per-person, plus confirmed double-vote attempts are
silently rejected. See CHANGELOG.md for details.

---

## 8. Deployment Status

**Not yet deployed.** Recommended path: Railway or Render (both free tier,
both support WebSockets — required for Socket.io). Vercel/Netlify will
NOT work (serverless, no persistent WebSocket connections).

A `Dockerfile` is included for container-based deployment as an
alternative (Railway/Render/Fly.io/etc. all support Docker deploys too).

Once deployed via GitHub integration, every `git push` auto-redeploys —
changes can be made freely after deployment, nothing is locked in.

---

## 9. Instructions for the Next AI Session

1. Read this file fully (you just did 👍)
2. Check `CHANGELOG.md` for the full version history — don't re-explain
   already-solved problems back to the owner
3. The owner communicates casually ("broo", "lol", "idk") but understands
   the app well by now — give direct, concrete answers, skip over-explaining
4. **Always re-zip the FULL project** after making changes and provide a
   fresh download — the owner works from the zip, not individual files
5. Before packaging, if possible: `node -c server.js && node -c words.js`
   (syntax check) and ideally boot the server + curl test like this
   session did — catches breakage before the owner has to debug it
6. Keep the file structure intact (don't re-merge things into single
   files) unless the owner asks
7. **Category maps must stay in sync across files** — this bit us once
   already (a stale `popculture` entry lingered in `game.js` after
   `questions.js` was rewritten). Whenever you add/rename/remove a
   category:
   - For word categories (Imposter): `words.js` → `CAT_LABELS` AND
     `public/game.js` → `const CATS = {...}`
   - For question categories (GuessWho): `questions.js` →
     `QUESTION_CAT_LABELS` AND `public/game.js` → `const QCATS = {...}`
   Mismatched keys won't crash anything (the UI just won't show a chip
   for it, or the chip won't toggle a real category) but will silently
   confuse the host — always grep for the constant name across both
   files after editing either content file.
