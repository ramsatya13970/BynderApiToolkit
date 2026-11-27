FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/frontend/package.json apps/frontend/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/analytics-domain/package.json packages/analytics-domain/package.json
COPY packages/bynder-client/package.json packages/bynder-client/package.json
RUN npm ci
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/backend apps/backend
RUN npm run build -w @bynder/shared-types \
  && npm run build -w @bynder/analytics-domain \
  && npm run build -w @bynder/bynder-client \
  && npm run build -w @bynder/backend

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/backend ./apps/backend
COPY --from=build /app/package.json ./
EXPOSE 3001
CMD ["node", "apps/backend/dist/server.js"]
