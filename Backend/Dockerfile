# Health Saathi API. Build from the Backend folder:  docker build -t healthsaathi-api .
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies first so this layer is cached between code changes.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Run as the unprivileged "node" user, never root.
USER node
EXPOSE 5000

# The host (Render, Railway, Docker) restarts the container when this fails.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-5000}/api/health" > /dev/null || exit 1

CMD ["node", "server.js"]
