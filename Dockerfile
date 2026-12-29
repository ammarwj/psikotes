FROM node:24-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
WORKDIR /app
COPY package.json ./
COPY src ./src
# Volume baru mewarisi pemilik folder ini, jadi aplikasi bisa menulis tanpa akses root.
RUN mkdir -m 700 /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO /dev/null http://127.0.0.1:3000/
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
