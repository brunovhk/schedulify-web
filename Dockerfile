# syntax=docker/dockerfile:1

# Build the Angular SPA.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Run the BFF, which also serves the built SPA. It only uses Node built-ins, so the image
# needs no node_modules.
FROM node:24-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4000
WORKDIR /app
COPY --from=build /app/dist/schedulify-web/browser ./dist/schedulify-web/browser
COPY server ./server
RUN rm -f server/*.test.ts
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/" || exit 1
CMD ["node", "server/main.ts"]
