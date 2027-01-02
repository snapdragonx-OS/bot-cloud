FROM node:26-bookworm-slim AS build

WORKDIR /app

COPY . .

RUN npm ci --include=dev \
    && npm run build

FROM node:26-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build /app /app

EXPOSE 3000

CMD ["npm", "run", "start", "-w", "@bot-cloud/api"]
