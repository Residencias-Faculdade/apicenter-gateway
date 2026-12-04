FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --no-audit --no-fund
COPY server.js ./
EXPOSE 4000
CMD ["node", "server.js"]
