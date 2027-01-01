# syntax=docker/dockerfile:1
# Multi-arch build: docker buildx build --platform linux/amd64,linux/arm64 -t probe:local .
FROM mcr.microsoft.com/playwright:v1.52.0-noble AS runner

ARG TARGETPLATFORM
ARG NODE_VERSION=22

USER root
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && curl -fsSL "https://deb.nodesource.com/setup_${NODE_VERSION}.x" | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && corepack enable \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* turbo.json tsconfig.base.json ./
COPY packages ./packages
RUN pnpm install --frozen-lockfile=false && pnpm build

ENV PROBE_HOST=0.0.0.0
ENV PROBE_PORT=4310
EXPOSE 4310

ENTRYPOINT ["node", "packages/cli/dist/bin.js"]
CMD ["dashboard", "--no-open"]
