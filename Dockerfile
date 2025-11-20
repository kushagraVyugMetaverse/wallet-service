FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY scripts ./scripts
RUN npm ci --production
COPY . .
RUN node scripts/link-models.js
EXPOSE 3001
CMD ["node","src/index.js"]
