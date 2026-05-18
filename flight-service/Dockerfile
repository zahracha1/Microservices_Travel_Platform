FROM node:20-slim

RUN apt-get update && apt-get install -y \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY flight-service/package*.json ./
RUN npm install --omit=dev

COPY proto/ ./proto/

COPY flight-service/index.js ./
COPY flight-service/database.js ./

RUN mkdir -p /app/data

EXPOSE 50052
CMD ["node", "index.js"]