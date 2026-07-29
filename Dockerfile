# BIORING Web (Next.js standalone)
# Build:  bash deploy/build-and-push.sh
# Runtime API is set via API_BASE_URL in compose / Arcane (not baked).

FROM node:22-alpine AS builder

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Optional placeholder for SSG during image build only.
# Production traffic uses runtime API_BASE_URL from compose.
ARG API_BASE_URL=http://localhost:3000/api/v1
ENV API_BASE_URL=$API_BASE_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

RUN addgroup -S nextjs && adduser -S nextjs -G nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nextjs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
