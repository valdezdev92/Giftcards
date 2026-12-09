FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/app/data PUBLIC_URL=https://instagra.click
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js suggestions.js history.js ./
COPY public ./public
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s CMD wget -q --spider http://127.0.0.1:3000/health || exit 1
CMD ["node","server.js"]
