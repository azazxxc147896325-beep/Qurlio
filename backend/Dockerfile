FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY prisma ./prisma
RUN npm run generate && mkdir /app/keys && chown node:node /app/keys
COPY scripts/compose-roles.sql ./scripts/compose-roles.sql
COPY src ./src
USER node
CMD ["node", "src/server.js"]
