FROM node:20-slim

WORKDIR /app

COPY booking-service/package*.json ./
RUN npm install --omit=dev

COPY proto/ ./proto/

COPY booking-service/index.js ./
COPY booking-service/db.js ./

RUN mkdir -p /app/data

EXPOSE 50053
CMD ["node", "index.js"]