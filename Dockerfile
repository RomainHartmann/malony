# Node.js 26 "Lithium" (Active LTS). The patch version is pinned on purpose: bump it deliberately.
FROM node:26.14.0-alpine3.25 AS deps
WORKDIR /app
# Must match "packageManager" in package.json (Node 26 no longer bundles corepack).
RUN npm install -g pnpm@12.26.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Exact versions and integrity hashes from the committed lockfile; the build fails on any known vulnerability.
RUN pnpm install --frozen-lockfile --prod && pnpm audit --prod && pnpm audit signatures

FROM node:26.14.0-alpine3.25
ENV NODE_ENV=production
WORKDIR /app
# Nothing is installed at runtime: drop npm so the image only ships the bot's own dependencies.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The code stays read-only for the runtime user; only the data locations are writable.
RUN mkdir -p utils/db && touch utils/datas.json && chown node:node utils/db utils/datas.json
VOLUME ["/app/utils/db"]
USER node
CMD ["node", "index.js"]
