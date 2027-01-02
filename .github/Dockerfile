# The image published as ghcr.io/albatany/albatab. To build it yourself, from the top of the repository:
# docker build -f .github/Dockerfile -t albatab .

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && rm -rf .next/cache && npm prune --omit=dev

FROM node:24-slim
LABEL org.opencontainers.image.source="https://github.com/Albatany/AlbaTab" \
      org.opencontainers.image.description="AlbaTab, a restaurant bill splitter by Albatany" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json /app/next.config.ts /app/LICENSE ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY --from=build --chown=node /app/.next ./.next
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start"]
