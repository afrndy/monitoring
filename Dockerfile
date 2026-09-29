# ---------------------------------------------------
# Stage 1: Build Frontend, Server, and Native Modules
# ---------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install build tools for compiling native node addons (better-sqlite3, ssh2)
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

# Remove development dependencies to keep production footprint minimal
RUN npm prune --omit=dev && npm cache clean --force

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

# Copy production node_modules with pre-compiled native binaries from builder stage
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Copy compiled production artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/db.seed.json* ./db.seed.json

# Ensure runtime directories exist
RUN mkdir -p /app/backups /app/data

# Expose HTTP & WebSocket port
EXPOSE 3000

# Healthcheck probe to verify server availability
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/system/health || exit 1

CMD ["node", "dist/server.cjs"]
