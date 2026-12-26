# Stage 1: build the page. node:*-slim, not alpine: the native part of
# Tailwind CSS v4 (@tailwindcss/oxide) needs glibc.
FROM node:24-slim AS builder
WORKDIR /app
# The lock file names each package with its hash, so a build takes the same
# packages as the tested one. `npm run lock` makes it for every platform.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# Stage 2: nginx serves the files and gives /api to studio-core.
FROM nginx:stable-alpine
# The packages of the base image with their last security fixes.
RUN apk upgrade --no-cache
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=0755 docker-entrypoint.sh /docker-entrypoint.sh
EXPOSE 80
ENTRYPOINT ["/docker-entrypoint.sh"]
