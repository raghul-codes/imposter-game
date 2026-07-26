# 🕵️ The Imposter Game — South Indian Edition

Real-time multiplayer party game. Everyone joins on their own phone.
No accounts, no ads, works on any browser.

> 🤖 **Working with an AI on this project?** Read `PROJECT_NOTES.md` first —
> it explains the architecture, file structure, and roadmap so any AI
> session (or you) can get up to speed in 2 minutes. `CHANGELOG.md` has
> the full version history.

---

## 📁 Project Structure

```
imposter-game/
├── server.js        Server: room logic, game state, scoring (both games)
├── words.js          Word bank for "The Imposter"
├── questions.js        Question bank for "Guess Who Answered?" (450 Qs)
├── public/
│   ├── index.html      Page structure
│   ├── style.css         All styling (theme variables at top)
│   └── game.js             All client-side game logic
├── package.json
├── Procfile            Railway/Render/Heroku
├── Dockerfile           Container deploy
├── PROJECT_NOTES.md      Architecture & AI handoff guide
└── CHANGELOG.md           Version history
```

---

## 🚀 Option A — Play Locally (Same WiFi)

### Requirements
- Node.js 16+ → https://nodejs.org (download LTS)

### Steps
```bash
# 1. Unzip the folder, open terminal inside it
npm install
node server.js
```

Terminal will print:
```
📱 This device : http://localhost:3000
🌐 Friends join: http://192.168.1.5:3000
```

Share the **WiFi link** with friends. Everyone must be on **same WiFi**.

---

## 🌐 Option B — Deploy Online (Play from Anywhere)

### Railway (Recommended — Free)
1. Push this folder to a GitHub repo
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Select your repo → it auto-detects Node.js and deploys
4. Click the generated URL (e.g. `https://imposter-game-xxx.railway.app`)
5. Share that URL with anyone — no WiFi restriction!

### Render (Also Free)
1. Push to GitHub
2. Go to https://render.com → New → Web Service
3. Connect your repo
4. Set:
   - **Build command**: `npm install`
   - **Start command**: `node server.js`
5. Deploy → share the URL

### Option C — Docker (any host)
```bash
docker build -t imposter-game .
docker run -p 3000:3000 imposter-game
```
Works on Railway, Render, Fly.io, a home server, or any VPS that runs Docker.

### ❌ Vercel / Netlify
These don't support persistent WebSockets — use Railway, Render, or Docker instead.

---

## 🔄 After Deploying — Can I Still Make Changes?

**Yes, anytime.** Once connected to GitHub, every `git push` auto-redeploys
in ~30 seconds with zero setup. Nothing is locked in after deploying.

---

## 🎮 How to Play

### 🕵️ The Imposter
1. One person **Creates Room** → gets a 4-letter code
2. Everyone else **Joins** with the code + their name (or taps a shared link!)
3. Host picks **Game Mode → 🕵️ The Imposter**, then sets: imposters,
   hint on/off, timer, categories, custom words → **Start Game**
4. Each player **taps their card privately** to see their role:
   - Players → see the secret word + category
   - Imposter → "YOU ARE THE IMPOSTER" + category (+ hint if enabled)
5. Host taps **Start Discussion** → timer starts now, phones go face-down
6. Host taps **Open Voting** → everyone selects a suspect then **locks in vote**
7. Result reveals automatically:
   - **Imposter Escaped** — wrong person voted out
   - **Imposter Caught** — correct vote, imposter couldn't guess the word
   - **Caught — But Escaped** — correct vote, but imposter guessed the
     word during the 65-second guessing phase (🤯 Plot Twist for everyone!)

### 🤔 Guess Who Answered?
1. Host picks **Game Mode → 🤔 Guess Who Answered?**, then picks question
   categories → **Start Game**
2. Everyone gets the SAME question privately and types their own answer
   (up to 150 characters) → **Lock In**
3. Once everyone's answered, ONE random answer is revealed to everyone —
   **no name attached**
4. Discuss who you think wrote it, then vote — pick ONE suspect and
   **lock in your vote** (same as Imposter voting)
5. Result reveals:
   - **BUSTED!** — you correctly accused someone who wrote that answer
     (if MULTIPLE people wrote the same answer, accusing ANY of them
     counts — even with one vote each, votes can split across the real
     answerers and still catch them!)
   - **THEY GOT AWAY!** — nobody accused was the actual answerer
6. Final screen also shows everyone's individual answers for the round

### Both games
Scores carry over between rounds AND between switching game modes —
check the 🏆 Leaderboard in the lobby.

---

## ⚙️ Settings

| Setting | Options | Default |
|---|---|---|
| Imposters | 1 / 2 / 3 | 1 |
| Imposter hint | Yes / No | Yes |
| Discussion timer | Off / 2 / 3 / 5 min | 3 min |
| Categories | Mix and match | Food + Places |
| Custom words | Free text, comma-separated | — |

## 📚 Content Banks

**The Imposter** — 150+ South Indian words across 10 categories:
🍛 Food · 📍 Places · 🎉 Festivals · 🐘 Animals · 🏏 Sports · 🏠 Daily Life ·
🎬 Movies · 🏏 Cricket · 🎭 Kollywood · 🌮 Street Food

**Guess Who Answered?** — 450 questions across 10 categories:
🦸 Hypotheticals · 🤪 Random & Silly · 🌍 Travel & Dreams (short-answer,
great for the "overlap" moment) and 🍕 Food & Drink · ⚔️ Anime ·
🎬 Movies & TV · 🎮 Gaming · 🎵 Music · 💕 Relationships & Dating ·
🎓 School & College (long-form, personal — 75 questions each)

---

## 🛠 Troubleshooting

**Friends can't connect locally?**
- Everyone on the same WiFi (not mobile data)
- Use the IP shown in terminal, not `localhost`
- Windows: run `ipconfig` in cmd → IPv4 Address
- Mac: System Settings → Network → WiFi → IP address

**Port already in use?**
```bash
PORT=4000 node server.js
```
(Windows CMD: `set PORT=4000 && node server.js`)
