FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=ca if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi && npm ci --no-audit --no-fund
COPY build.mjs index.html ./
COPY src ./src
COPY web ./web
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0 PORT=3000 DATA_DIR=/data NODE_ENV=production
RUN mkdir /data && chown node:node /data
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY web/models.mjs ./web/
COPY package.json ./
COPY server ./server
RUN chmod -R a+rX /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=20s --timeout=5s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/health').then(r=>process.exit(+!r.ok)).catch(()=>process.exit(1))"]
CMD ["node","server/start.mjs"]
