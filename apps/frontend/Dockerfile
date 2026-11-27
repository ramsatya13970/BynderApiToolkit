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
COPY packages/shared-types packages/shared-types
COPY apps/frontend apps/frontend
RUN npm run build -w @bynder/shared-types && npm run build -w @bynder/frontend

FROM nginx:1.27-alpine
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
