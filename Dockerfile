# API image. Build from the repo root: docker build -t onplot-api .

# Stage 1: install every package and compile TypeScript into dist/
FROM node:22-alpine AS build
RUN npm install -g pnpm@10.34.5
WORKDIR /app
# Package files first, so Docker can reuse the install step when only code changes
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "@onplot/api..."
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @onplot/api build

# Stage 2: only the packages the API needs at runtime
FROM node:22-alpine AS deps
RUN npm install -g pnpm@10.34.5
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --prod --filter "@onplot/api..."

# Stage 3: what actually runs
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=deps /app/node_modules /app/node_modules
COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/api/drizzle ./drizzle
COPY apps/api/package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
