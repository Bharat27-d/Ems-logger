# Multi-stage production Dockerfile for Google Cloud Run
FROM node:22-alpine AS builder

WORKDIR /app

# Copy root and package manifests
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/

# Install dependencies
RUN npm install

# Copy source files
COPY packages/shared/ ./packages/shared/
COPY apps/api/ ./apps/api/

# Build shared library and API server
RUN npm --workspace=packages/shared run build
RUN npm --workspace=apps/api run build

# Production runner stage
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Copy built artifacts and production dependencies
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/shared/dist ./packages/shared/dist
COPY apps/api/package.json ./apps/api/
COPY apps/api/dist ./apps/api/dist

RUN npm install --omit=dev

EXPOSE 8080

CMD ["node", "apps/api/dist/server.js"]
