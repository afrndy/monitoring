# ---------------------------------------------------
# Stage 1: Build Frontend and Server
# ---------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install build tools for native modules if needed
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Install all dependencies (including devDependencies)
COPY package*.json ./
RUN npm ci

# Copy full source code
COPY . .

# Build Vite frontend & bundle backend via esbuild
RUN npm run build

# ---------------------------------------------------
# Stage 2: Production Runtime
# ---------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Install runtime utilities:
# - iputils-ping: Full ICMP ping with millisecond precision & standard flags
# - curl: Container healthcheck probe
RUN apt-get update && apt-get install -y --no-install-recommends \
    iputils-ping \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled production artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/db.json ./db.json

# Ensure runtime directories exist
RUN mkdir -p /app/backups /app/data

# Expose HTTP & WebSocket port
EXPOSE 3000

# Healthcheck probe to verify server availability
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/system/health || exit 1

CMD ["node", "dist/server.cjs"]
