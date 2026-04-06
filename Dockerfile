FROM oven/bun:1 AS base
WORKDIR /app

# Install dependencies
COPY package.json bun.lock* bun.lockb* ./
RUN bun install --frozen-lockfile || bun install

# Copy source
COPY . .

# Railway sets PORT env var
ENV NODE_ENV=production
EXPOSE 8080

CMD ["bun", "src/server.ts"]
