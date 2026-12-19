FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server.js game.js ./
COPY public ./public
COPY content ./content
USER node
EXPOSE 3000 3001
CMD ["node", "server.js"]
