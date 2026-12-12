FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/data/events.db

EXPOSE 4000

CMD ["npm", "start"]
