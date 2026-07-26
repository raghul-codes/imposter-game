# ── The Imposter Game — Container Build ──────────────────────────────
# Build:  docker build -t imposter-game .
# Run:    docker run -p 3000:3000 imposter-game
# Then visit http://localhost:3000

FROM node:20-alpine

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm install --omit=dev

# Copy the rest of the app
COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
